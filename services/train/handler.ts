import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, TransactGetCommand } from "@aws-sdk/lib-dynamodb";
import { GetSecretValueCommand, SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import type { DynamoDBStreamEvent } from "aws-lambda";
import type { ConnectionStatus } from "../../shared/types.js";
import type { FeedClient } from "./feed.js";
import { emf, pollTrip, type PollState, type Store } from "./pollTrain.js";
import { railRadarFeed } from "./railradar.js";
import { replayFeed, scenarios } from "./replay.js";
import { firstPollAt } from "./schedule.js";
import { eventBridgeBooker } from "./scheduler.js";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const table = process.env.TABLE_NAME;
const mode = process.env.FEED_PROVIDER === "railradar" ? "live" : "replay";
const book = eventBridgeBooker();

export const dynamoStore: Store = {
  async load(tripId) {
    const pk = `TRIP#${tripId}`;
    const get = (sk: string) => ({ Get: { TableName: table, Key: { pk, sk } } });
    const { Responses } = await db.send(new TransactGetCommand({
      TransactItems: [get("META"), get("STATUS"), get("RISK"), get("POLL")],
    }));
    const [meta, status, risk, poll] = (Responses ?? []).map((r) => r.Item);
    return {
      meta: meta && { tripId, legs: meta.legs, date: meta.date, ttl: meta.ttl },
      status: status as ConnectionStatus | undefined,
      riskLevel: risk?.level,
      poll: poll as PollState | undefined,
    };
  },
  async saveStatus(tripId, status, ttl) {
    // An older poll must not overwrite a newer one
    await db.send(new PutCommand({
      TableName: table,
      Item: { pk: `TRIP#${tripId}`, sk: "STATUS", ttl, ...status },
      ConditionExpression: "attribute_not_exists(pk) OR checkedAt < :c",
      ExpressionAttributeValues: { ":c": status.checkedAt },
    })).catch((err) => {
      if (err.name !== "ConditionalCheckFailedException") throw err;
    });
  },
  async savePoll(tripId, poll, ttl) {
    await db.send(new PutCommand({ TableName: table, Item: { pk: `TRIP#${tripId}`, sk: "POLL", ttl, ...poll } }));
  },
};

let apiKey: Promise<string> | undefined;
async function liveFeed(): Promise<FeedClient> {
  apiKey ??= new SecretsManagerClient({})
    .send(new GetSecretValueCommand({ SecretId: process.env.FEED_SECRET_ARN }))
    .then((r) => r.SecretString ?? "");
  return railRadarFeed(await apiKey);
}

export async function poll(event: { tripId?: string }) {
  if (!event?.tripId) throw new Error("Missing tripId");
  const live = mode === "live" ? await liveFeed() : undefined;
  const scenario = scenarios[process.env.REPLAY_SCENARIO ?? "fog-ndls"];
  const result = await pollTrip(event.tripId, {
    store: dynamoStore,
    book,
    mode,
    now: Date.now,
    feedFor: (p) => live ?? replayFeed(scenario, p.startedAt),
  });
  console.log(JSON.stringify(emf("FogMode/TrainData", result.metrics, { Provider: mode })));
  console.log(JSON.stringify({ tripId: result.tripId, errors: "errors" in result ? result.errors : [], stopped: result.stopped }));
  return { tripId: result.tripId, stopped: result.stopped ?? null };
}

export async function onTripCreated(event: DynamoDBStreamEvent) {
  for (const record of event.Records) {
    if (record.eventName !== "INSERT") continue;
    const image = record.dynamodb?.NewImage;
    const tripId = image?.tripId?.S;
    const date = image?.date?.S;
    if (image?.sk?.S !== "META" || !tripId || !date) continue;
    const at = mode === "replay" ? Date.now() + 60_000 : firstPollAt(date, Date.now());
    await book(tripId, at);
  }
}
