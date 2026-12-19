import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DynamoDBRecord } from "aws-lambda";
import { TransactGetCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { handler } from "../services/risk/handler.js";
import { snapshot, time } from "./connection.js";

const send = vi.hoisted(() => vi.fn());
vi.mock("@aws-sdk/lib-dynamodb", async importOriginal => ({
  ...await importOriginal<typeof import("@aws-sdk/lib-dynamodb")>(),
  DynamoDBDocumentClient: { from: () => ({ send }) },
}));

const pk = "TRIP#demo";
const record = (sk: string): DynamoDBRecord => ({
  eventName: "MODIFY", dynamodb: { NewImage: { pk: { S: pk }, sk: { S: sk } } },
});
const event = { Records: [record("STATUS"), record("STATUS")] };
const ttl = Date.parse(time(1440)) / 1000;
const meta = { ttl, legs: [
  { trainNo: "12951", from: "MMCT", to: "NDLS" },
  { trainNo: "12004", from: "NDLS", to: "LKO" },
] };
const rows = (trip: unknown, status: unknown, risk?: unknown) => ({
  Responses: [trip, status, risk].map(Item => ({ Item })),
});

describe("risk stream handler", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(time(0)));
    send.mockReset();
  });
  afterEach(() => { vi.useRealTimers(); });

  it("ignores trip, risk, alert and delete events", async () => {
    await handler({ Records: [record("RISK"), record("ALERT#1"), record("META"), { eventName: "REMOVE" }] });
    expect(send).not.toHaveBeenCalled();
  });

  it("writes a guarded state and alert together and ignores a retry", async () => {
    const status = snapshot(0, 18);
    send.mockResolvedValueOnce(rows(meta, status));
    await handler(event);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0]).toBeInstanceOf(TransactGetCommand);
    const write: TransactWriteCommand = send.mock.calls[1][0];
    expect(write).toBeInstanceOf(TransactWriteCommand);
    const ops = write.input.TransactItems!;
    expect(ops).toHaveLength(4);
    expect(ops[0].ConditionCheck?.Key).toEqual({ pk, sk: "META" });
    expect(ops[1].ConditionCheck?.ExpressionAttributeValues).toEqual({ ":check": time(0) });
    const risk = ops[2].Put!.Item!;
    expect(risk).toMatchObject({ pk, sk: "RISK", ttl, level: "AT_RISK", warned: true });
    expect(ops[3].Put).toMatchObject({
      Item: { ...risk, sk: "ALERT#" + risk.eventId },
      ConditionExpression: "attribute_not_exists(pk)",
    });
    send.mockResolvedValueOnce(rows(meta, status, risk));
    await handler(event);
    expect(send).toHaveBeenCalledTimes(3);
    vi.setSystemTime(new Date(time(1)));
    send.mockResolvedValueOnce(rows(meta, snapshot(1, 21), risk));
    await handler(event);
    const update: TransactWriteCommand = send.mock.calls[4][0];
    expect(update.input.TransactItems).toHaveLength(3);
    expect(update.input.TransactItems![2].Put?.ExpressionAttributeValues).toEqual({ ":previous": time(0) });
  });

  it("skips deleted, expired and unrelated trips", async () => {
    const wrong = snapshot(0, 18);
    wrong.connection.to = "XYZ";
    send.mockResolvedValueOnce(rows(undefined, snapshot(0, 18)))
      .mockResolvedValueOnce(rows({ ...meta, ttl: 1 }, snapshot(0, 18)))
      .mockResolvedValueOnce(rows(meta, wrong));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await handler(event);
      await handler(event);
      await handler(event);
      expect(send).toHaveBeenCalledTimes(3);
      expect(warn).toHaveBeenCalledOnce();
    } finally {
      warn.mockRestore();
    }
  });

  it("propagates a failed transaction for stream retry", async () => {
    send.mockResolvedValueOnce(rows(meta, snapshot(0, 18))).mockRejectedValueOnce(new Error("conflict"));
    await expect(handler(event)).rejects.toThrow("conflict");
  });
});
