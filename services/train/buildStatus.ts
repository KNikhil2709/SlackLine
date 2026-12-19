import type { ConnectionStatus, Service, Trip } from "../../shared/types.js";
import { stopAt, type TrainRun } from "./feed.js";
import { toIst } from "./ist.js";

const iso = (t: number | null | undefined) => (t == null ? null : toIst(t));

export function serviceFrom(run: TrainRun | null, trainNo: string, from: string, to: string, now: number): Service | null {
  if (!run) return null;
  const board = stopAt(run, from);
  const alight = stopAt(run, to);
  const departs = board?.expectedDeparture ?? board?.scheduledDeparture ?? null;
  if (departs === null) {
    return run.stops.length ? { trainNo, from, to, departs: toIst(now), platform: null, cancelled: true } : null;
  }
  const service: Service = { trainNo, from, to, departs: toIst(departs), platform: board?.platform ?? null };
  // A missing destination stop is not a cancellation, only an explicit one is
  if (run.cancelled || board?.cancelled || alight?.cancelled) service.cancelled = true;
  const left = board?.actualDeparture;
  if (left != null && left <= now) service.departedAt = toIst(left);
  return service;
}

// On a feed failure, reuse the last good data so lastUpdated ages
export function buildStatus(args: {
  trip: Pick<Trip, "tripId" | "legs">;
  incoming: TrainRun | null;
  connection: TrainRun | null;
  alternatives: TrainRun[];
  now: number;
  previous?: ConnectionStatus;
}): ConnectionStatus | null {
  const { trip, incoming, connection, alternatives, now, previous } = args;
  const [first, second] = trip.legs;
  const checkedAt = new Date(now).toISOString();

  let incomingPart: ConnectionStatus["incoming"] | null = previous?.incoming ?? null;
  const stop = incoming && stopAt(incoming, first.to);
  if (incoming && stop) {
    const fresh: ConnectionStatus["incoming"] = {
      tripId: trip.tripId,
      trainNo: first.trainNo,
      expectedArrival: iso(stop.expectedArrival ?? stop.scheduledArrival),
      platform: stop.platform,
      lastUpdated: toIst(incoming.reportedAt),
    };
    if (stop.actualArrival !== null && stop.actualArrival <= now) fresh.arrivedAt = toIst(stop.actualArrival);
    // Ignore out-of-order responses
    const older = previous && Date.parse(fresh.lastUpdated) < Date.parse(previous.incoming.lastUpdated);
    if (!older) incomingPart = fresh;
    // A confirmed arrival is never lost
    if (incomingPart && !incomingPart.arrivedAt && previous?.incoming.arrivedAt) {
      incomingPart = { ...incomingPart, arrivedAt: previous.incoming.arrivedAt };
    }
  } else if (incoming && !stop && !previous) {
    incomingPart = {
      tripId: trip.tripId, trainNo: first.trainNo, expectedArrival: null,
      platform: null, lastUpdated: toIst(incoming.reportedAt),
    };
  }

  const connectionPart = serviceFrom(connection, second.trainNo, second.from, second.to, now)
    ?? previous?.connection ?? null;
  if (connectionPart && previous?.connection.departedAt && !connectionPart.departedAt) {
    connectionPart.departedAt = previous.connection.departedAt;
  }

  // Write nothing rather than a fake snapshot
  if (!incomingPart || !connectionPart) return null;

  const alts = alternatives
    .filter((r) => r.trainNo !== second.trainNo)
    .map((r) => serviceFrom(r, r.trainNo, second.from, second.to, now))
    .filter((s): s is Service => s !== null && !s.cancelled);

  return {
    checkedAt,
    incoming: incomingPart,
    connection: connectionPart,
    alternatives: alts.length || !previous ? alts : previous.alternatives,
  };
}
