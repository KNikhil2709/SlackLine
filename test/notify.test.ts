import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { GetCommand, DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler } from "../services/notify/handler.js";
import { buildMessage } from "../services/notify/message.js";

process.env.TABLE_NAME = "trips";
process.env.TOPIC_ARN = "arn:aws:sns:ap-south-1:1:alerts";

const legs = [
  { trainNo: "12951", from: "MMCT", to: "NDLS" },
  { trainNo: "12004", from: "NDLS", to: "LKO" },
];
const meta = { pk: "TRIP#t1", sk: "META", userId: "u1", legs };
const alertRow = {
  pk: "TRIP#t1", sk: "ALERT#t1:1", level: "AT_RISK", slackMinutes: 3,
  nextService: { trainNo: "12230", departs: "2026-12-20T18:45:00+05:30" },
};
const record = (sk = "ALERT#t1:1", seq = "1") => ({
  dynamodb: { SequenceNumber: seq, NewImage: { pk: { S: "TRIP#t1" }, sk: { S: sk } } },
});
const run = (...records: object[]) => handler({ Records: records } as never);

let rows: Record<string, object | undefined>;
let claimError: unknown;
let publishError: unknown;
const dbSend = vi.spyOn(DynamoDBDocumentClient.prototype, "send");
const snsSend = vi.spyOn(SNSClient.prototype, "send");
const markedSent = () => updates().some((u) => u.input.UpdateExpression?.includes("delivery = :sent"));
const updates = () => dbSend.mock.calls.map(([c]) => c).filter((c) => c instanceof UpdateCommand) as UpdateCommand[];

beforeEach(() => {
  rows = { META: meta, "ALERT#t1:1": { ...alertRow } };
  claimError = undefined; publishError = undefined;
  dbSend.mockReset(); snsSend.mockReset();
  dbSend.mockImplementation((async (cmd: unknown) => {
    if (cmd instanceof GetCommand) return { Item: rows[cmd.input.Key!.sk] };
    if (claimError && (cmd as UpdateCommand).input.UpdateExpression?.includes(":pending")) throw claimError;
    return {};
  }) as never);
  snsSend.mockImplementation((async () => {
    if (publishError) throw publishError;
    return {};
  }) as never);
});

const published = () => snsSend.mock.calls.map(([c]) => c).filter((c) => c instanceof PublishCommand) as PublishCommand[];

describe("notify handler", () => {
  it("sends one email, tagged with the user id, then marks it SENT", async () => {
    const res = await run(record());
    expect(res.batchItemFailures).toEqual([]);
    expect(published()).toHaveLength(1);
    expect(published()[0].input.MessageAttributes?.userId.StringValue).toBe("u1");
    expect(markedSent()).toBe(true);
  });
  it("sends nothing when the alert was already SENT", async () => {
    rows["ALERT#t1:1"] = { ...alertRow, delivery: "SENT" };
    await run(record());
    expect(published()).toHaveLength(0);
  });
  it("sends nothing when another copy claimed it first", async () => {
    claimError = new ConditionalCheckFailedException({ message: "x", $metadata: {} });
    const res = await run(record());
    expect(res.batchItemFailures).toEqual([]);
    expect(published()).toHaveLength(0);
  });
  it("sends nothing for a cancelled trip", async () => {
    rows = {};
    await run(record());
    expect(published()).toHaveLength(0);
  });
  it("ignores rows that are not alerts", async () => {
    await run(record("RISK"));
    expect(dbSend).not.toHaveBeenCalled();
  });
  it("reports a failure and leaves the alert PENDING when SNS fails, so it is retried", async () => {
    publishError = new Error("sns down");
    const res = await run(record("ALERT#t1:1", "1"), record("ALERT#t1:2", "2"));
    expect(res.batchItemFailures.map((f) => f.itemIdentifier)).toEqual(["1", "2"]);
    expect(markedSent()).toBe(false);
  });
  it("retries a PENDING alert", async () => {
    rows["ALERT#t1:1"] = { ...alertRow, delivery: "PENDING", attempts: 1 };
    await run(record());
    expect(published()).toHaveLength(1);
  });
});

describe("buildMessage", () => {
  it("names the next train in IST", () => {
    const m = buildMessage(alertRow as never, legs);
    expect(m.body).toContain("12230");
    expect(m.body).toContain("6:45 pm");
    expect(m.subject).toContain("12004");
  });
  it("handles no next service", () => {
    const m = buildMessage({ ...alertRow, nextService: null } as never, legs);
    expect(m.body).toContain("could not find a later train");
  });
  it("words MISSED differently", () => {
    expect(buildMessage({ ...alertRow, level: "MISSED" } as never, legs).subject).toContain("missed");
  });
  it("keeps the subject on one line and under 100 characters", () => {
    const long = [legs[0], { ...legs[1], trainNo: "A\nB".repeat(80) }];
    const { subject } = buildMessage(alertRow as never, long);
    expect(subject).not.toMatch(/\n/);
    expect(subject.length).toBeLessThanOrEqual(100);
  });
});
