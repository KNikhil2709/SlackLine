import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { BatchWriteCommand, DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import type { RiskEvent } from "../../shared/types.js";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const reply = (statusCode: number, body?: unknown): APIGatewayProxyStructuredResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: body === undefined ? "" : JSON.stringify(body),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Every item stored under this trip, across all result pages
async function itemsFor(tripId: string) {
  const items: Record<string, any>[] = [];
  let start: Record<string, any> | undefined;
  do {
    const page = await db.send(new QueryCommand({
      TableName: process.env.TABLE_NAME,
      KeyConditionExpression: "pk = :pk",
      ExpressionAttributeValues: { ":pk": `TRIP#${tripId}` },
      ConsistentRead: true,
      ExclusiveStartKey: start,
    }));
    items.push(...(page.Items ?? []));
    start = page.LastEvaluatedKey;
  } while (start);
  return items;
}

export async function handler(event: APIGatewayProxyEventV2) {
  const method = event.requestContext.http.method;
  if (method !== "GET" && method !== "DELETE") return reply(405, { error: "Method not allowed" });

  const tripId = event.pathParameters?.id ?? "";
  if (!UUID.test(tripId)) return reply(404, { error: "Trip not found" });

  const items = await itemsFor(tripId);
  const meta = items.find((i) => i.sk === "META");
  if (!meta) return reply(404, { error: "Trip not found" });

  if (method === "GET") {
    // Person 2 saves the latest RiskEvent under sk = "RISK"
    const saved = items.find((i) => i.sk === "RISK") as (RiskEvent & Record<string, unknown>) | undefined;
    const risk = {
      level: saved?.level ?? "UNKNOWN",
      slackMinutes: saved?.slackMinutes ?? null,
      nextService: saved?.nextService ?? null,
    };
    // email and userId are deliberately left out
    return reply(200, { tripId, date: meta.date, legs: meta.legs, risk });
  }

  for (let i = 0; i < items.length; i += 25) {
    let pending: any = {
      [process.env.TABLE_NAME!]: items.slice(i, i + 25).map(({ pk, sk }) => ({ DeleteRequest: { Key: { pk, sk } } })),
    };
    for (let attempt = 0; pending && Object.keys(pending).length; attempt++) {
      if (attempt === 5) throw new Error("Could not delete all trip items");
      if (attempt) await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
      pending = (await db.send(new BatchWriteCommand({ RequestItems: pending }))).UnprocessedItems;
    }
  }
  return reply(204);
}
