import { BatchWriteCommand, DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handler } from "../services/api/trip.js";

process.env.TABLE_NAME = "trips";
const id = "11111111-2222-3333-4444-555555555555";
const meta = { pk: `TRIP#${id}`, sk: "META", date: "2026-12-20", legs: [], email: "a@example.com" };
let items: object[] = [];
const send = vi.spyOn(DynamoDBDocumentClient.prototype, "send").mockImplementation(async (cmd: unknown) =>
  (cmd instanceof QueryCommand ? { Items: items } : {}) as never);

const call = (method: string, tripId = id) =>
  handler({ requestContext: { http: { method } }, pathParameters: { id: tripId } } as never);

describe("trip handler", () => {
  beforeEach(() => { items = [meta]; send.mockClear(); });

  it("shows UNKNOWN before any risk is saved, without the email", async () => {
    const res = await call("GET");
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body!).risk.level).toBe("UNKNOWN");
    expect(res.body).not.toContain("example.com");
  });
  it("shows the saved risk", async () => {
    items = [meta, { sk: "RISK", level: "AT_RISK", slackMinutes: 3 }];
    expect(JSON.parse((await call("GET")).body!).risk.level).toBe("AT_RISK");
  });
  it("returns 404 for a missing trip", async () => {
    items = [];
    expect((await call("GET")).statusCode).toBe(404);
  });
  it("returns 404 for a bad id without touching the database", async () => {
    expect((await call("GET", "nope")).statusCode).toBe(404);
    expect(send).not.toHaveBeenCalled();
  });
  it("deletes the trip", async () => {
    expect((await call("DELETE")).statusCode).toBe(204);
    expect(send.mock.calls.some(([c]) => c instanceof BatchWriteCommand)).toBe(true);
  });
});
