import { describe, expect, it } from "vitest";
import { assessRisk, evaluate, transferMinutes, type RiskState } from "../services/risk/assessRisk.js";
import { service, snapshot, time } from "./connection.js";
import type { ConnectionStatus } from "../shared/types.js";

const assess = (poll: ConnectionStatus) => assessRisk(poll, Date.parse(poll.checkedAt));

describe("assessRisk", () => {
  it.each([
    ["1", "1", 2], ["1a", "1A ", 2], ["1", "2", 5], ["5", "1", 8],
    [null, "1", 10], ["", null, 10],
  ] as const)("estimates the transfer from %s to %s", (from, to, expected) => {
    expect(transferMinutes(from, to)).toBe(expected);
  });

  it("recalculates when a platform changes or the onward train is delayed", () => {
    const poll = snapshot(0, 17);
    expect(assess(poll)).toMatchObject({ level: "AT_RISK", slackMinutes: 5 });
    poll.connection.platform = "1";
    expect(assess(poll)).toMatchObject({ level: "OK", slackMinutes: 11, nextService: null });
    poll.connection.platform = null;
    expect(assess(poll).slackMinutes).toBe(3);
    poll.connection.departs = time(40);
    expect(assess(poll).level).toBe("OK");
  });

  it("uses feed age, not the latest poll time", () => {
    expect(assess(snapshot(5, 16, 0))).toMatchObject({ level: "OK", slackMinutes: 6 });
    expect(assess(snapshot(6, 16, 0))).toMatchObject({ level: "AT_RISK", slackMinutes: 3 });
    expect(assess(snapshot(15, 16, 0)).level).toBe("AT_RISK");
    expect(assess(snapshot(16, 20, 0))).toMatchObject({
      level: "UNKNOWN", nextService: null, slackMinutes: null,
    });
    expect(assess(snapshot(0, 16, 1)).level).toBe("UNKNOWN");
  });

  it.each([null, "invalid", "2026-12-20T18:14:00", time(-1)])("rejects unreliable ETA %s", eta => {
    const poll = snapshot(0, 17);
    poll.incoming.expectedArrival = eta;
    expect(assess(poll).level).toBe("UNKNOWN");
  });

  it("requires evidence before declaring a miss", () => {
    expect(assess(snapshot(1, 32))).toMatchObject({ level: "AT_RISK", slackMinutes: -10 });
    const poll = snapshot(33, 32);
    expect(assess(poll).level).toBe("UNKNOWN");
    poll.connection.departedAt = time(30);
    expect(assess(poll).level).toBe("UNKNOWN");
    poll.incoming.arrivedAt = time(32);
    expect(assess(poll)).toMatchObject({ level: "MISSED", nextService: { trainNo: "A" } });
  });

  it("can confirm a cancellation without guessing an alternative", () => {
    const poll = snapshot(0, 25);
    poll.incoming.expectedArrival = null;
    poll.connection.cancelled = true;
    expect(assess(poll)).toMatchObject({ level: "MISSED", slackMinutes: null, nextService: null });
  });

  it("finds the earliest reachable later train using its own platform, route and status", () => {
    const poll = snapshot(0, 32);
    poll.alternatives = [
      service("later", 45), { ...service("wrong", 35), to: "BCT" },
      { ...service("cancelled", 36), cancelled: true },
      service("too far", 36), service("reachable", 37, "2"),
    ];
    expect(assess(poll).nextService).toEqual({ trainNo: "reachable", departs: time(37) });
    poll.alternatives = [service("too far", 36)];
    expect(assess(poll).nextService).toBeNull();
  });

  it("handles overnight connections across time zones", () => {
    const poll = snapshot(0, 15);
    poll.incoming.expectedArrival = "2026-12-20T23:55:00+05:30";
    poll.connection.departs = "2026-12-20T18:35:00Z";
    expect(assess(poll).slackMinutes).toBe(2);
  });
});

describe("warning history", () => {
  const decide = (s: ConnectionStatus, prev?: RiskState) => evaluate(s, prev, Date.parse(s.checkedAt));
  const first = decide(snapshot(0, 19))!;

  it("ignores duplicate polls, reversed polls and regressing reports", () => {
    expect(first.notify).toBe(true);
    expect(decide(snapshot(0, 19), first.state)).toBeNull();
    expect(decide(snapshot(-1, 19), first.state)).toBeNull();
    expect(decide(snapshot(1, 10, -1), first.state)).toMatchObject({
      notify: false, state: { level: "UNKNOWN", warned: true },
    });
  });

  it("stays quiet through jitter, feed loss and repeated polls of the same recovery", () => {
    let prev = first.state;
    for (const s of [snapshot(1, 16), snapshot(2, 18), snapshot(3, 10), snapshot(5, 10, 3),
                     snapshot(6, 18), snapshot(22, 25, 6), snapshot(23, 31)]) {
      const decision = decide(s, prev)!;
      expect(decision.notify).toBe(false);
      prev = decision.state;
    }
  });

  it("rearms after sustained recovery and always escalates a confirmed miss once", () => {
    const safe = decide(snapshot(1, 14), first.state)!;
    const recovered = decide(snapshot(3, 14), safe.state)!;
    expect(recovered.state.warned).toBe(false);
    const relapse = decide(snapshot(4, 18), recovered.state)!;
    expect(relapse.notify).toBe(true);
    const poll = snapshot(5, 20);
    poll.connection.cancelled = true;
    const missed = decide(poll, relapse.state)!;
    expect(missed.notify).toBe(true);
    expect(decide(snapshot(6, 20), missed.state)).toBeNull();
  });
});
