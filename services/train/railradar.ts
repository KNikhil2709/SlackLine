import { FeedError, type FeedClient, type RawRun, type RawStop } from "./feed.js";
import { scheduledAt } from "./ist.js";

// Live Indian Railways data from RailRadar (https://railradar.in/docs)

const pick = (o: Record<string, unknown> | undefined, ...keys: string[]) => {
  for (const k of keys) if (o?.[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
};
const str = (v: unknown) => (v === undefined ? undefined : String(v));

// RailRadar puts predictions in actualArrival/actualDeparture for stops not yet
// reached. Only the stop status ("departed", "at-station") confirms a time.
export function mapRailRadar(trainNo: string, startDate: string, data: Record<string, unknown>): RawRun | null {
  const route = pick(data, "route", "stations", "stops") as Record<string, unknown>[] | undefined;
  if (!Array.isArray(route) || route.length === 0) return null;
  const exceptions = (pick(data, "exceptions") as Record<string, unknown>[] | undefined) ?? [];
  const cancelledAt = new Set(exceptions
    .filter((e) => /cancel|divert|skip/i.test(String(pick(e, "type", "kind", "reason") ?? "")))
    .map((e) => String(pick(e, "stationCode", "station") ?? "")));

  const stops: RawStop[] = route.map((s) => {
    const status = String(s.status ?? "").toLowerCase();
    const reached = status === "departed" || status === "at-station";
    const left = status === "departed";
    const arr = str(pick(s, "actualArrival"));
    const dep = str(pick(s, "actualDeparture"));
    const code = String(pick(s, "stationCode", "code") ?? "");
    return {
      station: code,
      day: pick(s, "arrivalDay", "departureDay", "day") as number | undefined,
      schArr: str(pick(s, "scheduledArrival")),
      schDep: str(pick(s, "scheduledDeparture")),
      actArr: reached ? arr : undefined,
      expArr: reached ? undefined : arr,
      actDep: left ? dep : undefined,
      expDep: left ? undefined : dep,
      delay: pick(s, "delayArrival", "delayDeparture") as number | undefined,
      platform: pick(s, "platform") as string | undefined,
      cancelled: s.isCancelled === true || cancelledAt.has(code),
    };
  });
  return {
    trainNo,
    startDate: String(pick(data, "startDate") ?? startDate).slice(0, 10),
    status: str(pick(data, "status")),
    lastUpdated: pick(data, "lastUpdatedAt", "lastUpdated") as string | undefined,
    stops,
  };
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

// Trains running that weekday that leave at or after `after`, earliest first
export function betweenTrains(data: Record<string, unknown> | null, date: string, after?: number): string[] {
  const trains = (data?.trains ?? []) as Record<string, any>[];
  if (!Array.isArray(trains)) return [];
  const weekday = WEEKDAYS[new Date(`${date}T12:00:00+05:30`).getUTCDay()];
  return trains
    .map((t) => ({
      number: String(t?.train?.number ?? ""),
      runs: Array.isArray(t?.train?.runDays) ? t.train.runDays.map((d: string) => d.toLowerCase()) : WEEKDAYS,
      departs: scheduledAt(date, 1, t?.from?.departure),
    }))
    .filter((t) => t.number && t.runs.includes(weekday) && t.departs !== null && (after === undefined || t.departs >= after))
    .sort((a, b) => a.departs! - b.departs!)
    .map((t) => t.number);
}

export function railRadarFeed(apiKey: string, opts: { baseUrl?: string; timeoutMs?: number } = {}): FeedClient {
  const baseUrl = opts.baseUrl ?? "https://api.railradar.in";
  const timeoutMs = opts.timeoutMs ?? 4000;

  async function get(path: string): Promise<Record<string, unknown> | null> {
    let res: Response;
    try {
      res = await fetch(baseUrl + path, {
        headers: { Authorization: apiKey, accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new FeedError(`railradar: ${(err as Error).name}`);
    }
    if (res.status === 404) return null;
    if (res.status === 401 || res.status === 403) throw new FeedError("railradar: bad API key", false);
    if (res.status === 429) throw new FeedError("railradar: rate limited");
    if (!res.ok) throw new FeedError(`railradar: HTTP ${res.status}`);
    const body = (await res.json().catch(() => null)) as { success?: boolean; data?: Record<string, unknown> } | null;
    if (!body?.success || !body.data) throw new FeedError("railradar: unsuccessful response");
    return body.data;
  }

  return {
    async getRun(trainNo, startDate) {
      const q = new URLSearchParams({ journeyDate: startDate });
      const data = await get(`/v1/trains/${encodeURIComponent(trainNo)}/live?${q}`);
      const run = data ? mapRailRadar(trainNo, startDate, data) : null;
      return run && run.startDate === startDate ? run : null;
    },
    async listServices(from, to, date, _now, after) {
      const data = await get(`/v1/trains/between/${encodeURIComponent(from)}/${encodeURIComponent(to)}`);
      return betweenTrains(data, date, after);
    },
  };
}
