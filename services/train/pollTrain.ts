import type { ConnectionStatus, Trip } from "../../shared/types.js";
import { buildStatus } from "./buildStatus.js";
import { FeedError, findRun, stopAt, type FeedClient, type TrainRun } from "./feed.js";
import { MINUTE } from "./ist.js";
import { finished, nextPollAt, pollPolicy } from "./schedule.js";
import type { Booker } from "./scheduler.js";

export type PollState = {
  startedAt: number;
  polls: number;
  failures: number;
  altTrains?: string[];
  altCachedAt?: number;
  starts?: Record<string, string>; // cached start dates save API calls
  stopped?: string;
};

export type TripRows = {
  meta?: Pick<Trip, "tripId" | "legs" | "date"> & { ttl: number };
  status?: ConnectionStatus;
  riskLevel?: string;
  poll?: PollState;
};

export type Store = {
  load(tripId: string): Promise<TripRows>;
  saveStatus(tripId: string, status: ConnectionStatus, ttl: number): Promise<void>;
  savePoll(tripId: string, poll: PollState, ttl: number): Promise<void>;
};

export type Metrics = Record<string, number>;

export type Deps = {
  store: Store;
  book: Booker;
  feedFor(poll: PollState): FeedClient;
  mode: "replay" | "live";
  now(): number;
  log?(line: Record<string, unknown>): void;
};

const ALT_CACHE_MINUTES = 30;
const MAX_ALTERNATIVES = { replay: 3, live: 2 }; // RailRadar free plan: 500 calls a month

async function attempt<T>(fn: () => Promise<T>, errors: string[]): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    errors.push(err instanceof FeedError ? err.message : `unexpected: ${(err as Error).message}`);
    if (!(err instanceof FeedError)) console.error(err);
    return null;
  }
}

export async function pollTrip(tripId: string, deps: Deps) {
  const now = deps.now();
  const { meta, status: previous, riskLevel, poll: savedPoll } = await deps.store.load(tripId);
  const poll: PollState = savedPoll ?? { startedAt: now, polls: 0, failures: 0 };

  const stop = async (reason: string) => {
    if (meta && !poll.stopped) await deps.store.savePoll(tripId, { ...poll, stopped: reason }, meta.ttl);
    return { tripId, stopped: reason, metrics: { Stopped: 1 } as Metrics };
  };
  if (!meta || meta.ttl <= now / 1000) return { tripId, stopped: "trip deleted or expired", metrics: { Stopped: 1 } };
  if (poll.stopped) return { tripId, stopped: poll.stopped, metrics: {} };
  if (riskLevel === "MISSED") return stop("connection missed, alert sent");
  if (finished(previous, now)) return stop("transfer complete");
  if (poll.polls >= pollPolicy.maxPolls) return stop("poll budget used");

  const [first, second] = meta.legs;
  const feed = deps.feedFor(poll);
  const errors: string[] = [];
  const started = Date.now();
  const starts = (poll.starts ??= {});
  const find = async (trainNo: string, station: string, kind: "arrival" | "departure") => {
    const run = await findRun(feed, trainNo, station, meta.date, now, kind, starts[trainNo]);
    if (run) starts[trainNo] = run.startDate;
    return run;
  };

  const [incoming, connection] = await Promise.all([
    attempt(() => find(first.trainNo, first.to, "arrival"), errors),
    attempt(() => find(second.trainNo, second.from, "departure"), errors),
  ]);

  if (!poll.altTrains || now - (poll.altCachedAt ?? 0) > ALT_CACHE_MINUTES * MINUTE) {
    const after = connection ? stopAt(connection, second.from)?.scheduledDeparture ?? undefined : undefined;
    const list = await attempt(() => feed.listServices(second.from, second.to, meta.date, now, after), errors);
    if (list) {
      poll.altTrains = list.filter((t) => t !== second.trainNo).slice(0, MAX_ALTERNATIVES[deps.mode]);
      // Without the connection time the list may hold earlier trains: refresh next poll
      poll.altCachedAt = after !== undefined ? now : 0;
    }
  }
  const alternatives = (await Promise.all((poll.altTrains ?? []).map((t) =>
    attempt(() => find(t, second.from, "departure"), errors),
  ))).filter((r): r is TrainRun => r !== null);

  const latencyMs = Date.now() - started;
  const status = buildStatus({ trip: { tripId, legs: meta.legs }, incoming, connection, alternatives, now, previous });
  const feedFailed = incoming === null || connection === null;

  if (status) await deps.store.saveStatus(tripId, status, meta.ttl);
  poll.polls += 1;
  poll.failures = feedFailed ? poll.failures + 1 : 0;

  const done = finished(status ?? previous, now);
  if (done) poll.stopped = "transfer complete";
  await deps.store.savePoll(tripId, poll, meta.ttl);
  if (!done) await deps.book(tripId, nextPollAt({ now, status: status ?? previous, mode: deps.mode, failed: feedFailed }));

  const staleMinutes = status ? Math.max(0, (now - Date.parse(status.incoming.lastUpdated)) / MINUTE) : -1;
  const metrics: Metrics = {
    Polls: 1,
    FeedErrors: errors.length,
    FeedLatencyMs: latencyMs,
    StatusWritten: status ? 1 : 0,
    ...(staleMinutes >= 0 ? { FeedStaleMinutes: Math.round(staleMinutes) } : {}),
    ...(done ? { Stopped: 1 } : {}),
  };
  return { tripId, status, errors, metrics, stopped: done ? "transfer complete" : undefined };
}

// CloudWatch Embedded Metric Format: metrics from one log line
export function emf(namespace: string, metrics: Metrics, dims: Record<string, string>) {
  return {
    _aws: {
      Timestamp: Date.now(),
      CloudWatchMetrics: [{
        Namespace: namespace,
        Dimensions: [Object.keys(dims)],
        Metrics: Object.keys(metrics).map((Name) => ({ Name, Unit: Name.endsWith("Ms") ? "Milliseconds" : "Count" })),
      }],
    },
    ...dims,
    ...metrics,
  };
}

