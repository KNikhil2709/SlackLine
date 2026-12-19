import { ArnFormat, Duration, Stack } from "aws-cdk-lib";
import { Alarm, ComparisonOperator, Metric, TreatMissingData } from "aws-cdk-lib/aws-cloudwatch";
import type { Table } from "aws-cdk-lib/aws-dynamodb";
import { PolicyStatement, Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { FilterCriteria, FilterRule, Runtime, StartingPosition } from "aws-cdk-lib/aws-lambda";
import { DynamoEventSource, SqsDlq } from "aws-cdk-lib/aws-lambda-event-sources";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { CfnScheduleGroup } from "aws-cdk-lib/aws-scheduler";
import { Secret } from "aws-cdk-lib/aws-secretsmanager";
import { Queue } from "aws-cdk-lib/aws-sqs";

// Train data (Person 1). Live data: cdk deploy -c feed=railradar (default: replay)
export function addTrainData(stack: Stack, table: Table) {
  const provider = stack.node.tryGetContext("feed") === "railradar" ? "railradar" : "replay";
  const groupName = `${stack.stackName}-polls`;
  const group = new CfnScheduleGroup(stack, "PollGroup", { name: groupName });

  const dlq = new Queue(stack, "PollDeadLetters", { retentionPeriod: Duration.days(4) });
  const secret = new Secret(stack, "FeedKey", {
    secretName: `${stack.stackName}-FeedKey`,
    description: "RailRadar API key for live Indian Railways data",
  });

  const logs = (id: string) => new LogGroup(stack, `${id}Logs`, { retention: RetentionDays.TWO_WEEKS });
  const common = { runtime: Runtime.NODEJS_22_X };

  const pollName = `${stack.stackName}-PollTrain`;
  const pollTrain = new NodejsFunction(stack, "PollTrain", {
    ...common,
    functionName: pollName,
    logGroup: logs("PollTrain"),
    entry: "services/train/handler.ts",
    handler: "poll",
    timeout: Duration.seconds(30),
    environment: {
      TABLE_NAME: table.tableName,
      FEED_PROVIDER: provider,
      REPLAY_SCENARIO: "fog-ndls",
      FEED_SECRET_ARN: secret.secretArn,
      SCHEDULE_GROUP: groupName,
      DLQ_ARN: dlq.queueArn,
    },
  });
  table.grantReadWriteData(pollTrain);
  secret.grantRead(pollTrain);

  const schedulerRole = new Role(stack, "SchedulerRole", {
    assumedBy: new ServicePrincipal("scheduler.amazonaws.com"),
  });
  pollTrain.grantInvoke(schedulerRole);
  dlq.grantSendMessages(schedulerRole);

  const scheduleArn = stack.formatArn({ service: "scheduler", resource: "schedule", resourceName: `${groupName}/*` });
  const canBook = new PolicyStatement({ actions: ["scheduler:CreateSchedule"], resources: [scheduleArn] });
  const canPass = new PolicyStatement({ actions: ["iam:PassRole"], resources: [schedulerRole.roleArn] });
  pollTrain.addToRolePolicy(canBook);
  pollTrain.addToRolePolicy(canPass);
  pollTrain.addEnvironment("SCHEDULER_ROLE_ARN", schedulerRole.roleArn);
  // Built from the fixed name to avoid a circular reference
  pollTrain.addEnvironment("POLL_FUNCTION_ARN",
    stack.formatArn({ service: "lambda", resource: "function", resourceName: pollName, arnFormat: ArnFormat.COLON_RESOURCE_NAME }));

  const onTripCreated = new NodejsFunction(stack, "OnTripCreated", {
    ...common,
    entry: "services/train/handler.ts",
    handler: "onTripCreated",
    logGroup: logs("OnTripCreated"),
    timeout: Duration.seconds(15),
    environment: {
      FEED_PROVIDER: provider,
      SCHEDULE_GROUP: groupName,
      POLL_FUNCTION_ARN: pollTrain.functionArn,
      SCHEDULER_ROLE_ARN: schedulerRole.roleArn,
      DLQ_ARN: dlq.queueArn,
    },
  });
  onTripCreated.addToRolePolicy(canBook);
  onTripCreated.addToRolePolicy(canPass);
  const streamFailures = new Queue(stack, "TripStreamFailures", { retentionPeriod: Duration.days(4) });
  onTripCreated.addEventSource(new DynamoEventSource(table, {
    startingPosition: StartingPosition.LATEST,
    filters: [FilterCriteria.filter({ eventName: FilterRule.isEqual("INSERT"), dynamodb: { NewImage: { sk: { S: FilterRule.isEqual("META") } } } })],
    batchSize: 10,
    retryAttempts: 3,
    onFailure: new SqsDlq(streamFailures),
  }));
  group.node.addDependency(table);

  const metric = (name: string, stat = "Sum") => new Metric({
    namespace: "FogMode/TrainData", metricName: name, dimensionsMap: { Provider: provider },
    statistic: stat, period: Duration.minutes(5),
  });
  new Alarm(stack, "FeedErrorsAlarm", {
    alarmDescription: "Train feed failing repeatedly",
    metric: metric("FeedErrors"), threshold: 5, evaluationPeriods: 2,
    comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    treatMissingData: TreatMissingData.NOT_BREACHING,
  });
  new Alarm(stack, "FeedStaleAlarm", {
    alarmDescription: "Arrival estimates older than 15 minutes",
    metric: metric("FeedStaleMinutes", "Maximum"), threshold: 15, evaluationPeriods: 3,
    comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
    treatMissingData: TreatMissingData.NOT_BREACHING,
  });
  for (const [id, queue] of [["PollDlqAlarm", dlq], ["StreamDlqAlarm", streamFailures]] as const) {
    new Alarm(stack, id, {
      alarmDescription: "Messages in a dead-letter queue",
      metric: queue.metricApproximateNumberOfMessagesVisible({ period: Duration.minutes(5) }),
      threshold: 1, evaluationPeriods: 1,
      comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: TreatMissingData.NOT_BREACHING,
    });
  }
  pollTrain.metricErrors({ period: Duration.minutes(5) }).createAlarm(stack, "PollTrainErrorsAlarm", {
    threshold: 3, evaluationPeriods: 1, treatMissingData: TreatMissingData.NOT_BREACHING,
  });

  return { pollTrain, onTripCreated, dlq };
}
