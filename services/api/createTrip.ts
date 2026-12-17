import { createHash, randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import type { Trip } from "../../shared/types.js";
import { validateTrip } from "./validate.js";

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

  return reply(201, { tripId: trip.tripId });
}
