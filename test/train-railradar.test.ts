import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { evaluate } from "../services/risk/assessRisk.js";
import { buildStatus, serviceFrom } from "../services/train/buildStatus.js";
import { pollTrip } from "../services/train/pollTrain.js";
import { toIst } from "../services/train/ist.js";
import { FeedError, normalizeRun, stopAt } from "../services/train/feed.js";
import { betweenTrains, mapRailRadar, railRadarFeed } from "../services/train/railradar.js";

const NOW = Date.parse("2026-12-20T18:10:00+05:30");

// Real response recorded with `npm run feed:record -- 12951` on 19 Dec 2026, 19:51 IST,
// while 12951 (Mumbai Central - New Delhi Tejas Rajdhani) was near Surat.
const recorded = JSON.parse(readFileSync(new URL("./fixtures/railradar-12951-2026-12-19.json", import.meta.url), "utf8"));
const REC_NOW = Date.parse(recorded.meta.timestamp);

describe("RailRadar mapping (real recorded response)", () => {
  const raw = mapRailRadar("12951", "2026-12-19", recorded.data)!;
  const run = normalizeRun(raw, REC_NOW);
  const at = (code: string) => stopAt(run, code)!;
  const iso = (t: number | null) => (t === null ? null : toIst(t));

  it("reads all 220 route points and the feed time", () => {
    expect(run.stops).toHaveLength(220);
    expect(run.startDate).toBe("2026-12-19");
    expect(toIst(run.reportedAt)).toBe("2026-12-19T19:50:36+05:30");
    expect(run.cancelled).toBe(false);
  });

  it("gives New Delhi tomorrow's 08:32 arrival, predicted 33 min late, platform 3", () => {
    expect(iso(at("NDLS").scheduledArrival)).toBe("2026-12-20T08:32:00+05:30");
    expect(iso(at("NDLS").expectedArrival)).toBe("2026-12-20T09:05:00+05:30");
    expect(at("NDLS").platform).toBe("3");
  });

  it("does not treat RailRadar's predicted 'actual' times as confirmed", () => {
    expect(at("NDLS").actualArrival).toBeNull();
    expect(at("ST").actualArrival).toBeNull(); // Surat: upcoming, predicted 20:03
    expect(iso(at("ST").expectedArrival)).toBe("2026-12-19T20:03:00+05:30");
  });

  it("keeps confirmed times for stops the train has passed", () => {
    expect(iso(at("BVI").actualArrival)).toBe("2026-12-19T17:33:11+05:30");
    expect(iso(at("BVI").actualDeparture)).toBe("2026-12-19T17:39:18+05:30");
    expect(iso(at("MMCT").actualDeparture)).toBe("2026-12-19T17:07:53+05:30");
  });

  it("feeds a valid incoming-train status for a transfer at New Delhi", () => {
    const status = buildStatus({
      trip: { tripId: "t", legs: [{ trainNo: "12951", from: "MMCT", to: "NDLS" }, { trainNo: "12004", from: "NDLS", to: "LKO" }] },
      incoming: run, connection: null, alternatives: [], now: REC_NOW,
      previous: undefined,
    });
    expect(status).toBeNull(); // no connection data yet: write nothing fake
  });

  it("returns null when there is no route", () => {
    expect(mapRailRadar("1", "2026-12-20", { status: "Not started" })).toBeNull();
  });
});

describe("RailRadar client errors", () => {
  afterEach(() => vi.unstubAllGlobals());
  const respond = (status: number, body: unknown = {}) =>
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it("treats a bad key as not worth retrying", async () => {
    respond(401);
    await expect(railRadarFeed("k").getRun("12951", "2026-12-19", NOW))
      .rejects.toMatchObject({ retryable: false });
  });

  it("turns rate limits and timeouts into feed errors", async () => {
    respond(429);
    await expect(railRadarFeed("k").getRun("1", "2026-12-20", NOW)).rejects.toBeInstanceOf(FeedError);
    vi.stubGlobal("fetch", vi.fn(async () => { throw Object.assign(new Error("t"), { name: "TimeoutError" }); }));
    await expect(railRadarFeed("k").getRun("1", "2026-12-20", NOW)).rejects.toThrow("TimeoutError");
  });

  it("treats 404 as no run that day", async () => {
    respond(404);
    expect(await railRadarFeed("k").getRun("1", "2026-12-20", NOW)).toBeNull();
  });

  it("sends the key and the journey date", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, data: { route: [] } })));
    vi.stubGlobal("fetch", fetchMock);
    await railRadarFeed("secret-key").getRun("12951", "2026-12-19", NOW);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.railradar.in/v1/trains/12951/live?journeyDate=2026-12-19");
    expect((init.headers as Record<string, string>).Authorization).toBe("secret-key");
  });
});

// Real responses recorded on 19 Dec 2026 ~19:58 IST for a trip on 20 Dec.
const conn = JSON.parse(readFileSync(new URL("./fixtures/railradar-12004-2026-12-20.json", import.meta.url), "utf8"));
const between = JSON.parse(readFileSync(new URL("./fixtures/railradar-between-NDLS-LKO.json", import.meta.url), "utf8"));

describe("real connection and next-train data", () => {
  it("12004 ends at Lucknow Junction (LJN), which still counts as Lucknow, and is not cancelled", () => {
    const run = normalizeRun(mapRailRadar("12004", "2026-12-20", conn.data)!, REC_NOW);
    expect(stopAt(run, "LKO")?.station).toBe("LJN");
    const service = serviceFrom(run, "12004", "NDLS", "LKO", REC_NOW)!;
    expect(service).toMatchObject({ departs: "2026-12-20T06:10:00+05:30", platform: "9" });
    expect(service.cancelled).toBeUndefined();
    expect(service.departedAt).toBeUndefined(); // not started yet
  });

  it("lists only later trains that run on that weekday, earliest first", () => {
    const sunday = "2026-12-20";
    const all = betweenTrains(between.data, sunday);
    expect(all).toContain("20506");    // Rajdhani runs Thu, Sun
    expect(all).not.toContain("20504"); // runs Mon-Wed, Fri, Sat
    expect(all).not.toContain("04204"); // Tuesdays only
    const after = betweenTrains(between.data, sunday, Date.parse("2026-12-20T12:00:00+05:30"));
    expect(after[0]).toBe("12420");     // Gomti Express 12:55
    expect(after).not.toContain("15128"); // 11:35, too early
  });

  it("end to end on recorded data: pollTrain -> STATUS -> risk engine", async () => {
    const run12951 = mapRailRadar("12951", "2026-12-19", recorded.data)!;
    const run12004 = mapRailRadar("12004", "2026-12-20", conn.data)!;
    const feed = {
      async getRun(trainNo: string, start: string) {
        if (trainNo === "12951" && start === "2026-12-19") return run12951;
        if (trainNo === "12004" && start === "2026-12-20") return run12004;
        return null;
      },
      async listServices(_f: string, _t: string, date: string, _n: number, after?: number) {
        return betweenTrains(between.data, date, after);
      },
    };
    let saved: any;
    const res = await pollTrip("t", {
      store: {
        load: async (tripId) => ({ meta: { tripId, date: "2026-12-20", ttl: REC_NOW / 1000 + 9e5,
          legs: [{ trainNo: "12951", from: "MMCT", to: "NDLS" }, { trainNo: "12004", from: "NDLS", to: "LKO" }] } }),
        saveStatus: async (_i, s) => { saved = s; }, savePoll: async () => {},
      },
      book: async () => {}, feedFor: () => feed, mode: "live", now: () => REC_NOW,
    });
    expect(res && "status" in res && res.errors).toEqual([]);
    expect(saved.incoming).toMatchObject({ expectedArrival: "2026-12-20T09:05:00+05:30", platform: "3" });
    expect(saved.connection.cancelled).toBeUndefined();
    const out = evaluate(saved, undefined, REC_NOW)!;
    // 12004 leaves 06:10, before 12951 reaches Delhi at 09:05: a real at-risk transfer
    expect(out.state.level).toBe("AT_RISK");
    expect(out.notify).toBe(true);
  });
});
