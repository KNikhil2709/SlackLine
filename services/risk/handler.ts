import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, TransactGetCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import type { DynamoDBStreamEvent } from "aws-lambda";
import type { ConnectionStatus, Service, Trip } from "../../shared/types.js";
import { evaluate, type RiskState } from "./assessRisk.js";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const table = process.env.TABLE_NAME;

function matchesTrip(status: ConnectionStatus, legs: Trip["legs"], pk: string) {
  const { incoming, connection, alternatives } = status;
  const validPlatform = (p: unknown) => p === null || typeof p === "string";
  const validService = (s: Service) => typeof s?.trainNo === "string" && validPlatform(s.platform);
  return legs?.length === 2 && pk === `TRIP#${incoming?.tripId}` &&
    incoming.trainNo === legs[0].trainNo && validPlatform(incoming.platform) &&
    validService(connection) && connection.trainNo === legs[1].trainNo &&
    connection.from === legs[1].from && connection.to === legs[1].to &&
    Array.isArray(alternatives) && alternatives.every(validService);
}

async function processTrip(pk: string) {
  const key = (sk: string) => ({ TableName: table, Key: { pk, sk } });
  // Coalesce queued polls and retries. Read one consistent view of this trip.
  const { Responses } = await db.send(new TransactGetCommand({
    TransactItems: [
      { Get: { ...key("META"), ProjectionExpression: "legs, #ttl", ExpressionAttributeNames: { "#ttl": "ttl" } } },
      { Get: key("STATUS") },
      { Get: key("RISK") },
    ],
  }));
  const meta = Responses?.[0].Item;
  const status = Responses?.[1].Item as ConnectionStatus | undefined;
  const previous = Responses?.[2].Item as RiskState | undefined;
  const now = Date.now();
  if (!meta || !(meta.ttl > now / 1000) || !status) return;
  if (!matchesTrip(status, meta.legs, pk)) {
    console.warn("Invalid or mismatched STATUS row", pk);
    return;
  }
  const decision = evaluate(status, previous, now);
  if (!decision) return;

  const { state, notify } = decision;
  const item = { pk, ttl: meta.ttl, ...state };
  // Never publish a decision for a replaced poll or a deleted trip. A concurrent
  // writer invalidates the transaction and Lambda retries against the new state.
  await db.send(new TransactWriteCommand({
    TransactItems: [
      { ConditionCheck: { ...key("META"), ConditionExpression: "attribute_exists(pk)" } },
      { ConditionCheck: {
        ...key("STATUS"), ConditionExpression: "checkedAt = :check",
        ExpressionAttributeValues: { ":check": state.checkedAt },
      } },
      { Put: {
        TableName: table, Item: { ...item, sk: "RISK" },
        ...(previous ? {
          ConditionExpression: "checkedAt = :previous",
          ExpressionAttributeValues: { ":previous": previous.checkedAt },
        } : { ConditionExpression: "attribute_not_exists(pk)" }),
      } },
      ...(notify ? [{ Put: {
        TableName: table, Item: { ...item, sk: `ALERT#${state.eventId}` },
        ConditionExpression: "attribute_not_exists(pk)",
      } }] : []),
    ],
  }));
}

export async function handler(event: DynamoDBStreamEvent) {
  const trips = new Set<string>();
  for (const record of event.Records) {
    const image = record.dynamodb?.NewImage;
    const pk = image?.pk?.S;
    if (image?.sk?.S === "STATUS" && pk?.startsWith("TRIP#")) trips.add(pk);
  }
  for (const pk of trips) await processTrip(pk);
}
