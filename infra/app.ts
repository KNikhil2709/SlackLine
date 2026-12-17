import { App, CfnOutput, RemovalPolicy, Stack } from "aws-cdk-lib";
import { HttpApi, HttpMethod } from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { AttributeType, BillingMode, StreamViewType, Table } from "aws-cdk-lib/aws-dynamodb";
import { Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";

const app = new App();
const stack = new Stack(app, "MissedConnection");

const table = new Table(stack, "Trips", {
  partitionKey: { name: "pk", type: AttributeType.STRING },
  sortKey: { name: "sk", type: AttributeType.STRING },
  billingMode: BillingMode.PAY_PER_REQUEST,
  timeToLiveAttribute: "ttl",
  stream: StreamViewType.NEW_AND_OLD_IMAGES, // Person 1 can react to new trips
  removalPolicy: RemovalPolicy.DESTROY, // dev only
});

const createTrip = new NodejsFunction(stack, "CreateTrip", {
  entry: "services/api/createTrip.ts",
  runtime: Runtime.NODEJS_22_X,
  environment: { TABLE_NAME: table.tableName },
});
table.grantWriteData(createTrip);

const api = new HttpApi(stack, "Api");
api.addRoutes({
  path: "/trips",
  methods: [HttpMethod.POST],
  integration: new HttpLambdaIntegration("CreateTripIntegration", createTrip),
});

const trip = new NodejsFunction(stack, "Trip", {
  entry: "services/api/trip.ts",
  runtime: Runtime.NODEJS_22_X,
  environment: { TABLE_NAME: table.tableName },
});
table.grantReadWriteData(trip);
api.addRoutes({
  path: "/trips/{id}",
  methods: [HttpMethod.GET, HttpMethod.DELETE],
  integration: new HttpLambdaIntegration("TripIntegration", trip),
});

new CfnOutput(stack, "ApiUrl", { value: api.apiEndpoint });
