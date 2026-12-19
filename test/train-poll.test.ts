import { describe, expect, it } from "vitest";
import type { ConnectionStatus } from "../shared/types.js";
import { evaluate, type RiskState } from "../services/risk/assessRisk.js";
import { FeedError, type FeedClient } from "../services/train/feed.js";
import { pollTrip, type PollState, type Store } from "../services/train/pollTrain.js";
import { replayFeed, scenarios } from "../services/train/replay.js";
import { firstPollAt, nextPollAt } from "../services/train/schedule.js";
import { scheduleName } from "../services/train/scheduler.js";

const scenario = scenarios["fog-ndls"];
const base = Date.parse(scenario.base);
const at = (minute: number) => base + minute * 60_000;

function memoryStore(date = scenario.trip.date) {
  const rows: { status?: ConnectionStatus; poll?: PollState; risk?: RiskState; written: ConnectionStatus[] } = { written: [] };
  const store: Store = {
    async load(tripId) {
      return {
        meta: { tripId, date, legs: scenario.trip.legs, ttl: Date.parse(`${date}T00:00:00Z`) / 1000 + 7 * 86400 },
        status: rows.status, riskLevel: rows.risk?.level, poll: rows.poll && { ...rows.poll },
      };
    },
    async saveStatus(_id, status) { rows.status = status; rows.written.push(status); },
    async savePoll(_id, poll) { rows.poll = { ...poll }; },
  };
  return { rows, store };
}

/** Runs the scenario minute by minute through pollTrain AND the team's risk engine. */
async function play(feed: (p: PollState) => FeedClient, start: number, minutes: number, date?: string) {
  const { rows, store } = memoryStore(date);
  const booked: number[] = [];
  const timeline: { minute: number; level: string; notify: boolean; next: string | null; stale: boolean }[] = [];
  for (let m = 0; m <= minutes; m++) {
    const now = start + m * 60_000;
    const res = await pollTrip("t1", { store, book: async (_id, t) => { booked.push(t); }, feedFor: feed, mode: "replay", now: () => now });
    if (!("status" in res) || !res.status) {
      if (res.stopped) break;
      continue;
    }
    const out = evaluate(res.status, rows.risk, now);
    if (!out) continue;
    rows.risk = out.state;
    timeline.push({
      minute: m, level: out.state.level, notify: out.notify,
      next: out.state.nextService?.trainNo ?? null, stale: res.errors.length > 0,
    });
    if (res.stopped) break;
  }
  return { rows, booked, timeline };
}

describe("fog scenario end to end (pollTrain -> STATUS -> risk engine)", () => {
  it("warns once with a next train, survives a feed timeout, then reports the miss and stops", async () => {
    const { rows, timeline } = await play(() => replayFeed(scenario), at(0), 45);

    expect(timeline[0]).toMatchObject({ level: "OK", notify: false });
    const alerts = timeline.filter((t) => t.notify);
    expect(alerts.map((a) => a.level)).toEqual(["AT_RISK", "MISSED"]);
    expect(alerts[0]).toMatchObject({ minute: 5, next: "12230" });
    expect(alerts[1].minute).toBe(34);

    // Timeout at minute 8: STATUS still written, checkedAt moves, lastUpdated does not
    const timeoutPoll = rows.written.find((s) => s.checkedAt === new Date(at(8)).toISOString())!;
    expect(timeoutPoll.incoming.lastUpdated).toBe("2026-12-20T18:05:00+05:30");
    expect(timeline.find((t) => t.minute === 8)?.stale).toBe(true);

    // After MISSED the poller stops booking itself
    expect(rows.poll?.stopped).toBeTruthy();
    expect(timeline.at(-1)?.level).toBe("MISSED");
  });

  it("every STATUS row matches the contract the risk engine checks", async () => {
    const { rows } = await play(() => replayFeed(scenario), at(0), 40);
    for (const s of rows.written) {
      expect(s.checkedAt).toMatch(/Z$/);
      expect(s.incoming).toMatchObject({ tripId: "t1", trainNo: "12951" });
      expect(s.connection).toMatchObject({ trainNo: "12004", from: "NDLS", to: "LKO" });
      expect(s.alternatives.every((a) => a.from === "NDLS" && a.to === "LKO")).toBe(true);
    }
  });

  it("plays the same story when anchored to any real time (live demo mode)", async () => {
    const start = Date.parse("2027-01-03T09:17:00+05:30");
    // Demo rule: create the trip with today's date (IST)
    const { timeline } = await play((p) => replayFeed(scenario, p.startedAt), start, 45, "2027-01-03");
    expect(timeline.filter((t) => t.notify).map((a) => [a.level, a.minute])).toEqual([["AT_RISK", 5], ["MISSED", 34]]);
  });

  it("writes nothing fake when the feed is down from the start, and retries soon", async () => {
    const down: FeedClient = {
      async getRun() { throw new FeedError("timeout"); },
      async listServices() { throw new FeedError("timeout"); },
    };
    const { rows, store } = memoryStore();
    let next = 0;
    const res = await pollTrip("t1", { store, book: async (_i, t) => { next = t; }, feedFor: () => down, mode: "live", now: () => at(0) });
    expect("status" in res && res.status).toBeNull();
    expect(rows.written).toHaveLength(0);
    expect(next - at(0)).toBe(2 * 60_000);
    expect(rows.poll?.failures).toBe(1);
  });
});

describe("poll cadence", () => {
  const status = (arrMin: number): ConnectionStatus => ({
    checkedAt: new Date(at(0)).toISOString(),
    incoming: { tripId: "t", trainNo: "1", expectedArrival: new Date(at(arrMin)).toISOString(), platform: null, lastUpdated: new Date(at(0)).toISOString() },
    connection: { trainNo: "2", from: "A", to: "B", departs: new Date(at(arrMin + 30)).toISOString(), platform: null },
    alternatives: [],
  });
  const gap = (arrMin: number) => (nextPollAt({ now: at(0), status: status(arrMin), mode: "live", failed: false }) - at(0)) / 60_000;

  it("polls more often as the transfer nears, to save the API budget", () => {
    expect(gap(30)).toBe(2);
    expect(gap(120)).toBe(10);
    expect(gap(300)).toBe(30);
    expect(gap(600)).toBe(600 - 180); // sleep until 3 hours before
  });

  it("starts the day before travel at 06:00 IST, or now if sooner", () => {
    expect(new Date(firstPollAt("2027-01-10", at(0))).toISOString()).toBe("2027-01-09T00:30:00.000Z");
    expect(firstPollAt("2026-12-20", at(0))).toBe(at(1));
  });

  it("names schedules so a retried poll cannot book twice", () => {
    expect(scheduleName("abc", at(0) + 5_000)).toBe(scheduleName("abc", at(0) + 40_000));
    expect(scheduleName("x".repeat(36), at(0)).length).toBeLessThanOrEqual(64);
  });
});
