import { Duration, Stack } from "aws-cdk-lib";
import { Alarm, ComparisonOperator, TreatMissingData } from "aws-cdk-lib/aws-cloudwatch";
import type { Table } from "aws-cdk-lib/aws-dynamodb";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { FilterCriteria, FilterRule, Runtime, StartingPosition } from "aws-cdk-lib/aws-lambda";
import { DynamoEventSource, SqsDlq } from "aws-cdk-lib/aws-lambda-event-sources";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { Topic } from "aws-cdk-lib/aws-sns";
import { Queue } from "aws-cdk-lib/aws-sqs";

// Alerts (Person 3): send an email for each new ALERT# row
export function addNotify(stack: Stack, table: Table, createTrip: NodejsFunction) {
  const topic = new Topic(stack, "Alerts", { displayName: "SlackLine alerts" });

  // `-c sender=you@example.com` switches alerts to branded HTML email through Amazon SES.
  // The sender address must be verified in SES. Without it, alerts go through SNS as plain text.
  const sender = stack.node.tryGetContext("sender") as string | undefined;
  const webUrl = stack.node.tryGetContext("webUrl") as string | undefined;

  const notify = new NodejsFunction(stack, "Notify", {
    entry: "services/notify/handler.ts",
    runtime: Runtime.NODEJS_22_X,
    timeout: Duration.seconds(30),
    environment: {
      TABLE_NAME: table.tableName, TOPIC_ARN: topic.topicArn,
      ...(sender ? { SENDER_EMAIL: sender } : {}), ...(webUrl ? { WEB_URL: webUrl } : {}),
    },
  });
  table.grantReadWriteData(notify);
  topic.grantPublish(notify);

  const failed = new Queue(stack, "NotifyFailures", { retentionPeriod: Duration.days(4) });
  notify.addEventSource(new DynamoEventSource(table, {
    startingPosition: StartingPosition.LATEST,
    filters: [FilterCriteria.filter({
      eventName: FilterRule.isEqual("INSERT"),
      dynamodb: { NewImage: { sk: { S: FilterRule.beginsWith("ALERT#") } } },
    })],
    batchSize: 10,
    reportBatchItemFailures: true,
    retryAttempts: 5,
    onFailure: new SqsDlq(failed),
  }));
  new Alarm(stack, "NotifyDlqAlarm", {
    alarmDescription: "An alert could not be delivered",
    metric: failed.metricApproximateNumberOfMessagesVisible({ period: Duration.minutes(5) }),
    threshold: 1, evaluationPeriods: 1,
    comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    treatMissingData: TreatMissingData.NOT_BREACHING,
  });

  // createTrip subscribes the traveller's email to the topic
  createTrip.addEnvironment("TOPIC_ARN", topic.topicArn);
  createTrip.addToRolePolicy(new PolicyStatement({ actions: ["sns:Subscribe"], resources: [topic.topicArn] }));
  if (sender) {
    const identities = `arn:aws:ses:${stack.region}:${stack.account}:identity/*`;
    createTrip.addEnvironment("SENDER_EMAIL", sender);
    createTrip.addToRolePolicy(new PolicyStatement({ actions: ["ses:CreateEmailIdentity", "ses:GetEmailIdentity"], resources: [identities] }));
    notify.addToRolePolicy(new PolicyStatement({ actions: ["ses:SendEmail"], resources: [identities] }));
  }
  return { topic, notify };
}
