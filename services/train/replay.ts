import { FeedError, type FeedClient, type RawRun, type RawStop } from "./feed.js";
import { addDays, clockMinutes, MINUTE, reportedAt, routeDay, toIst } from "./ist.js";
import fogNdls from "./scenarios/fog-ndls.json" with { type: "json" };

type RawFrameRun = Omit<RawRun, "trainNo" | "startDate"> | "timeout";
export type Scenario = {
  name: string;
  base: string;
  starts?: Record<string, string>;
  route: { from: string; to: string; services: string[] };
  trip: { date: string; legs: { trainNo: string; from: string; to: string }[] };
  frames: { minute: number; runs: Record<string, RawFrameRun> }[];
};

export const scenarios: Record<string, Scenario> = { "fog-ndls": fogNdls as Scenario };

const hhmm = (mins: number) => {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

export function shiftRun(run: RawRun, delta: number, now: number): RawRun {
  if (delta === 0) return run;
  const days = Math.floor(delta / 1440);
  const rest = delta - days * 1440;
  const shiftStop = (s: RawStop): RawStop => {
    const day = routeDay(s.day);
    const base = clockMinutes(s.schArr ?? s.schDep) ?? 0;
    const carry = base + rest >= 1440 ? 1 : 0;
    const move = (v?: string) => {
      const m = clockMinutes(v);
      return m === null ? v : hhmm(m + rest);
    };
    return {
      ...s, day: day + carry, schArr: move(s.schArr), schDep: move(s.schDep),
      expArr: move(s.expArr), expDep: move(s.expDep), actArr: move(s.actArr), actDep: move(s.actDep),
    };
  };
  const stops = run.stops.map(shiftStop);
  const firstDay = routeDay(stops[0]?.day);
  const reported = reportedAt(run.lastUpdated, now);
  return {
    ...run,
    startDate: addDays(run.startDate, days + (firstDay - 1)),
    lastUpdated: reported === null ? run.lastUpdated : toIst(reported + delta * MINUTE),
    stops: stops.map((s) => ({ ...s, day: routeDay(s.day) - (firstDay - 1) })),
  };
}

// Plays a scenario as a live feed. `anchor` moves minute 0 to a real time (deployed demo).
export function replayFeed(scenario: Scenario, anchor?: number): FeedClient {
  const base = Date.parse(scenario.base);
  const delta = anchor === undefined ? 0 : Math.round((anchor - base) / MINUTE);
  const tripDate = scenario.trip.date;

  const latest = (trainNo: string, now: number) => {
    const elapsed = (now - (base + delta * MINUTE)) / MINUTE;
    let found: RawFrameRun | undefined;
    for (const f of scenario.frames) if (f.minute <= elapsed && f.runs[trainNo]) found = f.runs[trainNo];
    return found;
  };

  return {
    async getRun(trainNo, startDate, now) {
      const run = latest(trainNo, now);
      if (run === undefined) return null;
      if (run === "timeout") throw new FeedError(`replay: ${trainNo} timed out`);
      const recordedStart = scenario.starts?.[trainNo] ?? tripDate;
      const shifted = shiftRun({ ...run, trainNo, startDate: recordedStart }, delta, now);
      return shifted.startDate === startDate ? shifted : null;
    },
    async listServices(from, to) {
      const r = scenario.route;
      return r.from === from && r.to === to ? r.services : [];
    },
  };
}
