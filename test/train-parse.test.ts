import { describe, expect, it } from "vitest";
import { findRun, normalizeRun, stopAt, type FeedClient, type RawRun } from "../services/train/feed.js";
import {
  delayMinutes, nearTo, platformOf, reportedAt, scheduledAt, stationCode, toIst,
} from "../services/train/ist.js";

const ist = (s: string) => Date.parse(`${s}+05:30`);
const NOW = ist("2026-12-20T18:10:00");

describe("Indian feed text", () => {
  it.each([
    ["RIGHT TIME", 0], ["On Time", 0], ["Delayed by 1 Hr 12 Min", 72], ["Delayed by 0 Hr 4 Min", 4],
    ["1h 12m", 72], ["01:12", 72], ["72 min", 72], ["72", 72], [72, 72],
    ["Before 5 Min", -5], ["-5", -5], ["--", null], ["", null], ["soon", null],
  ])("delay %j -> %j", (text, minutes) => expect(delayMinutes(text)).toBe(minutes));

  it.each([
    ["PF 6", "6"], ["Platform 12", "12"], ["6", "6"], [6, "6"], ["1A", "1A"],
    ["--", null], ["-", null], ["", null], ["0", null], ["?", null], ["N/A", null], [undefined, null],
  ])("platform %j -> %j", (text, platform) => expect(platformOf(text)).toBe(platform));

  it("reads station codes from names", () => {
    expect(stationCode("New Delhi (NDLS)")).toBe("NDLS");
    expect(stationCode(" ndls ")).toBe("NDLS");
    expect(stationCode("Lucknow NR (LKO)")).toBe("LKO");
  });

  it("places route days on the calendar in IST", () => {
    expect(toIst(scheduledAt("2026-12-19", 2, "08:32")!)).toBe("2026-12-20T08:32:00+05:30");
    expect(toIst(scheduledAt("2026-12-20", 1, "23:55")!)).toBe("2026-12-20T23:55:00+05:30");
  });

  it("puts an expected time that crosses midnight on the next day", () => {
    const due = ist("2026-12-20T23:50:00");
    expect(toIst(nearTo(due, "00:40")!)).toBe("2026-12-21T00:40:00+05:30");
    expect(toIst(nearTo(ist("2026-12-21T00:10:00"), "23:55")!)).toBe("2026-12-20T23:55:00+05:30");
  });

  it("reads Indian last-updated formats", () => {
    expect(toIst(reportedAt("20-Dec-2026 17:59", NOW)!)).toBe("2026-12-20T17:59:00+05:30");
    expect(toIst(reportedAt("20-12-2026 17:59", NOW)!)).toBe("2026-12-20T17:59:00+05:30");
    expect(toIst(reportedAt("17:59", NOW)!)).toBe("2026-12-20T17:59:00+05:30");
    expect(reportedAt("2026-12-20T12:29:00Z", NOW)).toBe(ist("2026-12-20T17:59:00"));
    expect(reportedAt("yesterday", NOW)).toBeNull();
  });
});

const rajdhani = (ndls: Record<string, unknown>, extra: Partial<RawRun> = {}): RawRun => ({
  trainNo: "12951", startDate: "2026-12-19", status: "Running", lastUpdated: "20-Dec-2026 18:05",
  stops: [
    { station: "Mumbai Central (MMCT)", day: 1, schDep: "17:00", actDep: "17:02" },
    { station: "New Delhi (NDLS)", day: "Day 2", schArr: "18:14", ...ndls },
  ],
  ...extra,
});

describe("normalizeRun", () => {
  it("turns delay text into an expected arrival on day 2", () => {
    const stop = stopAt(normalizeRun(rajdhani({ delay: "Delayed by 0 Hr 4 Min", platform: "PF 1" }), NOW), "NDLS")!;
    expect(toIst(stop.expectedArrival!)).toBe("2026-12-20T18:18:00+05:30");
    expect(stop.platform).toBe("1");
    expect(stop.actualArrival).toBeNull();
  });

  it("prefers an explicit expected time over the delay text", () => {
    const stop = stopAt(normalizeRun(rajdhani({ expArr: "18:33", delay: "4 min" }), NOW), "NDLS")!;
    expect(toIst(stop.expectedArrival!)).toBe("2026-12-20T18:33:00+05:30");
  });

  it("handles heavy fog delays of many hours", () => {
    const stop = stopAt(normalizeRun(rajdhani({ delay: "Delayed by 9 Hr 40 Min" }), NOW), "NDLS")!;
    expect(toIst(stop.expectedArrival!)).toBe("2026-12-21T03:54:00+05:30");
  });

  it("drops an 'actual' arrival that is still in the future", () => {
    const stop = stopAt(normalizeRun(rajdhani({ actArr: "18:40" }), NOW), "NDLS")!;
    expect(stop.actualArrival).toBeNull();
  });

  it("drops absurd values instead of trusting them", () => {
    const stop = stopAt(normalizeRun(rajdhani({ delay: "Delayed by 99 Hr 0 Min" }), NOW), "NDLS")!;
    expect(stop.expectedArrival).toBeNull();
  });

  it("never reports news from the future", () => {
    const run = normalizeRun(rajdhani({}, { lastUpdated: "20-Dec-2026 19:00" }), NOW);
    expect(run.reportedAt).toBe(NOW);
  });

  it("marks a fully cancelled train, not a partially cancelled one", () => {
    expect(normalizeRun(rajdhani({}, { status: "CANCELLED" }), NOW).cancelled).toBe(true);
    expect(normalizeRun(rajdhani({}, { status: "Partially Cancelled" }), NOW).cancelled).toBe(false);
  });
});

describe("findRun", () => {
  const feed: FeedClient = {
    async getRun(trainNo, startDate) {
      return startDate === "2026-12-19" ? rajdhani({ delay: "RIGHT TIME" }) : null;
    },
    async listServices() { return []; },
  };

  it("finds an overnight train that started the day before the transfer", async () => {
    const run = await findRun(feed, "12951", "NDLS", "2026-12-20", NOW, "arrival");
    expect(run?.startDate).toBe("2026-12-19");
  });

  it("returns null when no run reaches the station that day", async () => {
    expect(await findRun(feed, "12951", "NDLS", "2026-12-25", NOW, "arrival")).toBeNull();
  });
});
