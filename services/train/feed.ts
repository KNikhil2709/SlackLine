import {
  addDays, delayMinutes, istDate, MINUTE, nearTo, platformOf, reportedAt, routeDay, scheduledAt, stationCode,
} from "./ist.js";

export type RawStop = {
  station: string;
  day?: number | string;
  schArr?: string;
  schDep?: string;
  expArr?: string;
  expDep?: string;
  actArr?: string;
  actDep?: string;
  delay?: string | number;
  platform?: string | number;
  cancelled?: boolean;
};

export type RawRun = {
  trainNo: string;
  startDate: string;
  status?: string;
  lastUpdated?: string | number;
  stops: RawStop[];
};

export type StopRun = {
  station: string;
  scheduledArrival: number | null;
  scheduledDeparture: number | null;
  expectedArrival: number | null;
  expectedDeparture: number | null;
  actualArrival: number | null;   // confirmed only
  actualDeparture: number | null; // confirmed only
  platform: string | null;
  cancelled: boolean;
};

export type TrainRun = {
  trainNo: string;
  startDate: string;
  cancelled: boolean;
  reportedAt: number;
  stops: StopRun[];
};

export type FeedClient = {
  getRun(trainNo: string, startDate: string, now: number): Promise<RawRun | null>;
  listServices(from: string, to: string, date: string, now: number, after?: number): Promise<string[]>;
};

export class FeedError extends Error {
  constructor(message: string, readonly retryable = true) {
    super(message);
  }
}

const MAX_DELAY_MIN = 36 * 60;
const CLOCK_SKEW_MIN = 2;

export function normalizeRun(raw: RawRun, now: number): TrainRun {
  const status = String(raw.status ?? "").toLowerCase();
  const reported = reportedAt(raw.lastUpdated, now);
  const runCancelled = /cancel/.test(status) && !/partial/.test(status);

  const stops = (raw.stops ?? []).map((s): StopRun => {
    const day = routeDay(s.day);
    const schArr = scheduledAt(raw.startDate, day, s.schArr);
    const schDep = scheduledAt(raw.startDate, day, s.schDep);
    const anchor = schArr ?? schDep;
    const delay = delayMinutes(s.delay);
    const plus = (t: number | null) => (t !== null && delay !== null ? t + delay * MINUTE : null);

    const near = (v: unknown) => (anchor === null ? null : nearTo(anchor, v));
    let expArr = near(s.expArr) ?? plus(schArr);
    let expDep = near(s.expDep) ?? plus(schDep);
    let actArr = near(s.actArr);
    let actDep = near(s.actDep);

    const sane = (t: number | null, base: number | null) =>
      t !== null && base !== null && Math.abs(t - base) > MAX_DELAY_MIN * MINUTE ? null : t;
    expArr = sane(expArr, schArr);
    expDep = sane(expDep, schDep);
    actArr = sane(actArr, schArr);
    actDep = sane(actDep, schDep);
    const future = (t: number | null) => (t !== null && t > now + CLOCK_SKEW_MIN * MINUTE ? null : t);
    actArr = future(actArr);
    actDep = future(actDep);
    if (actArr !== null && actDep !== null && actDep < actArr) actDep = null;
    if (expDep !== null && expArr !== null && expDep < expArr) expDep = expArr;

    return {
      station: stationCode(s.station),
      scheduledArrival: schArr,
      scheduledDeparture: schDep,
      expectedArrival: actArr ?? expArr,
      expectedDeparture: actDep ?? expDep,
      actualArrival: actArr,
      actualDeparture: actDep,
      platform: platformOf(s.platform),
      cancelled: runCancelled || s.cancelled === true,
    };
  });

  return {
    trainNo: String(raw.trainNo).trim().toUpperCase(),
    startDate: raw.startDate,
    cancelled: runCancelled,
    reportedAt: reported === null ? now : Math.min(reported, now),
    stops,
  };
}

// Stations in the same city count as one (12004 ends at LJN, trips say LKO)
const CITY_GROUPS = [
  ["NDLS", "DLI", "NZM", "ANVT", "DEE", "DSA", "DEC"],         // Delhi
  ["LKO", "LJN", "LC", "ASH"],                                  // Lucknow
  ["MMCT", "BCT", "CSMT", "ST.CSMT", "LTT", "BDTS", "DR", "DDR"], // Mumbai
  ["HWH", "SDAH", "KOAA", "SHM", "SRC"],                        // Kolkata
  ["MAS", "MS", "MSB", "TBM"],                                  // Chennai
  ["SBC", "YPR", "SMVB", "BNC", "KJM"],                         // Bengaluru
  ["SC", "HYB", "KCG", "LPI", "CHZ"],                           // Hyderabad
  ["PUNE", "SVJR", "HDP"],                                      // Pune
  ["ADI", "SBT", "SBIB"],                                       // Ahmedabad
  ["CNB", "CPA", "GOY"],                                        // Kanpur
  ["PRYJ", "ALD", "PCOI", "PRRB"],                              // Prayagraj
  ["BSB", "BCY", "BSBS", "MUV"],                                // Varanasi
  ["JP", "GADJ", "DPA"],                                        // Jaipur
  ["PNBE", "RJPB", "PPTA"],                                     // Patna
];
const cityOf = new Map(CITY_GROUPS.flatMap((g, i) => g.map((c) => [c, i] as const)));

export const sameCity = (a: string, b: string) =>
  a === b || (cityOf.has(a) && cityOf.get(a) === cityOf.get(b));

export const stopAt = (run: TrainRun, station: string) =>
  run.stops.find((s) => s.station === station) ?? run.stops.find((s) => sameCity(s.station, station));

// Overnight trains start up to 2 days before reaching the transfer station
export async function findRun(
  feed: FeedClient, trainNo: string, station: string, date: string, now: number,
  kind: "arrival" | "departure", knownStart?: string,
): Promise<TrainRun | null> {
  let diverted: TrainRun | null = null;
  const starts = knownStart ? [knownStart] : [0, 1, 2].map((back) => addDays(date, -back));
  for (const start of starts) {
    const raw = await feed.getRun(trainNo, start, now);
    if (!raw) continue;
    const run = normalizeRun(raw, now);
    const stop = stopAt(run, station);
    const when = kind === "arrival" ? stop?.scheduledArrival : stop?.scheduledDeparture;
    if (when != null && istDate(when) === date) return run;
    if (!stop && run.stops.length && !diverted) diverted = run;
  }
  return diverted;
}
