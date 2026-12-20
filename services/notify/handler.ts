import { ConditionalCheckFailedException, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import type { DynamoDBBatchResponse, DynamoDBRecord, DynamoDBStreamEvent } from "aws-lambda";
import { buildEmail, buildMessage } from "./message.js";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sns = new SNSClient({});
const ses = new SESv2Client({});

async function deliver(pk: string, sk: string) {
  const table = process.env.TABLE_NAME;

  // Read the current rows, not the stream copy, so a cancelled trip sends nothing
  const [alert, meta] = await Promise.all([
    db.send(new GetCommand({ TableName: table, Key: { pk, sk }, ConsistentRead: true })),
    db.send(new GetCommand({ TableName: table, Key: { pk, sk: "META" }, ConsistentRead: true })),
  ]);
  if (!alert.Item || !meta.Item) return "skipped";
  if (alert.Item.delivery === "SENT") return "duplicate";

  // Claim the alert. If it is already SENT, or the trip was just cancelled, this fails and we stop.
  try {
    await db.send(new UpdateCommand({
      TableName: table, Key: { pk, sk },
      UpdateExpression: "SET delivery = :pending ADD attempts :one",
      ConditionExpression: "attribute_exists(pk) AND (attribute_not_exists(delivery) OR delivery <> :sent)",
      ExpressionAttributeValues: { ":pending": "PENDING", ":sent": "SENT", ":one": 1 },
    }));
  } catch (e) {
    if (e instanceof ConditionalCheckFailedException) return "duplicate";
    throw e;
  }

  if (process.env.SENDER_EMAIL) {
    // Branded HTML email through SES, sent straight to the address the trip was created with
    const base = process.env.WEB_URL?.replace(/\/$/, "");
    const tripUrl = base ? `${base}/trip/${String(pk).replace("TRIP#", "")}` : undefined;
    const { subject, text, html } = buildEmail(alert.Item as never, meta.Item.legs, tripUrl);
    await ses.send(new SendEmailCommand({
      FromEmailAddress: `SlackLine Alerts <${process.env.SENDER_EMAIL}>`,
      Destination: { ToAddresses: [String(meta.Item.email)] },
      Content: { Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: { Text: { Data: text, Charset: "UTF-8" }, Html: { Data: html, Charset: "UTF-8" } },
      } },
    }));
  } else {
    const { subject, body } = buildMessage(alert.Item as never, meta.Item.legs);
    await sns.send(new PublishCommand({
      TopicArn: process.env.TOPIC_ARN,
      Subject: subject,
      Message: body,
      // Each email address subscribes with a filter on userId, so people only get their own alerts
      MessageAttributes: { userId: { DataType: "String", StringValue: String(meta.Item.userId) } },
    }));
  }

  await db.send(new UpdateCommand({
    TableName: table, Key: { pk, sk },
    UpdateExpression: "SET delivery = :sent, sentAt = :now",
    ConditionExpression: "attribute_exists(pk)",
    ExpressionAttributeValues: { ":sent": "SENT", ":now": new Date().toISOString() },
  })).catch((e) => {
    // The email already went out. A trip cancelled in this instant is fine.
    if (!(e instanceof ConditionalCheckFailedException)) throw e;
  });
  return "sent";
}

export async function handler(event: DynamoDBStreamEvent): Promise<DynamoDBBatchResponse> {
  const failures: DynamoDBBatchResponse["batchItemFailures"] = [];
  for (const record of event.Records as DynamoDBRecord[]) {
    const image = record.dynamodb?.NewImage;
    const pk = image?.pk?.S;
    const sk = image?.sk?.S;
    if (!pk?.startsWith("TRIP#") || !sk?.startsWith("ALERT#")) continue;
    try {
      console.log(JSON.stringify({ msg: "alert", sk, result: await deliver(pk, sk) }));
    } catch (e) {
      console.error("notify failed", sk, e);
      // Report this record and everything after it, so order is kept and the rest are retried
      failures.push({ itemIdentifier: record.dynamodb!.SequenceNumber! });
      break;
    }
  }
  if (failures.length) {
    const start = event.Records.findIndex((r) => r.dynamodb?.SequenceNumber === failures[0].itemIdentifier);
    return { batchItemFailures: event.Records.slice(start).map((r) => ({ itemIdentifier: r.dynamodb!.SequenceNumber! })) };
  }
  return { batchItemFailures: [] };
}
