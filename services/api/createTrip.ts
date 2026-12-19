import { SNSClient, SubscribeCommand } from "@aws-sdk/client-sns";
import { CreateEmailIdentityCommand, GetEmailIdentityCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { createHash, randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import type { Trip } from "../../shared/types.js";
import { validateTrip } from "./validate.js";

const sns = new SNSClient({});
const ses = new SESv2Client({});
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const reply = (statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export async function handler(event: APIGatewayProxyEventV2) {
  let body: unknown;
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body ?? "", "base64").toString() : event.body;
    body = JSON.parse(raw ?? "");
  } catch {
    return reply(400, { error: "Body must be valid JSON" });
  }

  // "Today" in India, so early-morning trips are not rejected
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const result = validateTrip(body, today);
  if (!result.ok) return reply(400, { error: result.error });

  const { email, date, legs } = result.value;
  const trip: Trip = {
    tripId: randomUUID(),
    userId: createHash("sha256").update(email).digest("hex").slice(0, 16),
    date,
    legs,
  };
  // Delete the record a week after the travel date
  const ttl = Math.floor(Date.parse(`${date}T00:00:00Z`) / 1000) + 7 * 86400;

  await db.send(new PutCommand({
    TableName: process.env.TABLE_NAME,
    Item: { pk: `TRIP#${trip.tripId}`, sk: "META", ...trip, email, ttl },
    ConditionExpression: "attribute_not_exists(pk)",
  }));

  let emailSubscribed = true;
  let confirmEmailRequired = true;
  try {
    if (process.env.SENDER_EMAIL) {
      // SES: make sure AWS has verified the address. A new address gets a one-time verification email.
      try {
        await ses.send(new CreateEmailIdentityCommand({ EmailIdentity: email }));
      } catch (e) {
        if ((e as Error).name !== "AlreadyExistsException") throw e;
        const id = await ses.send(new GetEmailIdentityCommand({ EmailIdentity: email }));
        confirmEmailRequired = !id.VerifiedForSendingStatus;
      }
    } else {
      // SNS: one subscription per email address, filtered to that person's alerts. They must click
      // the confirmation email from AWS before anything is delivered. Repeat calls are harmless.
      await sns.send(new SubscribeCommand({
        TopicArn: process.env.TOPIC_ARN,
        Protocol: "email",
        Endpoint: email,
        Attributes: { FilterPolicy: JSON.stringify({ userId: [trip.userId] }) },
      }));
    }
  } catch (e) {
    console.error("email setup failed", e);
    emailSubscribed = false;
  }

  return reply(201, { tripId: trip.tripId, emailSubscribed, confirmEmailRequired });
}
