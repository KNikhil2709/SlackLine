import { App, CfnOutput, Duration, RemovalPolicy, Stack } from "aws-cdk-lib";
import { CorsHttpMethod, HttpApi, HttpMethod } from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { AttributeType, BillingMode, StreamViewType, Table } from "aws-cdk-lib/aws-dynamodb";
import { DynamoEventSource } from "aws-cdk-lib/aws-lambda-event-sources";
import { FilterCriteria, FilterRule, Runtime, StartingPosition } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { addNotify } from "./notify.js";
import { addTrainData } from "./trainData.js";
import { addWeb } from "./web.js";

const app = new App();
// `-c stage=yourname` deploys a separate copy for testing in a shared account
const stage = app.node.tryGetContext("stage");
const stack = new Stack(app, stage ? `MissedConnection-${stage}` : "MissedConnection");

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

const assessRisk = new NodejsFunction(stack, "AssessRisk", {
  entry: "services/risk/handler.ts",
  runtime: Runtime.NODEJS_22_X,
  environment: { TABLE_NAME: table.tableName },
  timeout: Duration.seconds(30),
});
table.grant(assessRisk, "dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:ConditionCheckItem");
assessRisk.addEventSource(new DynamoEventSource(table, {
  startingPosition: StartingPosition.TRIM_HORIZON,
  filters: [FilterCriteria.filter({
    dynamodb: { NewImage: { sk: { S: FilterRule.isEqual("STATUS") } } },
  })],
  batchSize: 10,
  bisectBatchOnError: true,
  retryAttempts: 5,
}));

addTrainData(stack, table); // Person 1: train data
const { notify } = addNotify(stack, table, createTrip); // Person 3: alerts

// The web app calls this API from the browser, so it needs CORS. "*" is fine for a hackathon demo
// (there are no cookies or logins). Before going public, list your real site's address instead.
const api = new HttpApi(stack, "Api", {
  corsPreflight: {
    allowOrigins: ["*"],
    allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.DELETE, CorsHttpMethod.OPTIONS],
    allowHeaders: ["content-type"],
    maxAge: Duration.days(1),
  },
});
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

// Person 3: the website. Served from CloudFront, which also forwards /api/* to the API above.
const site = addWeb(stack, api);
if (site) notify.addEnvironment("WEB_URL", `https://${site.distributionDomainName}`); // link in alert emails
