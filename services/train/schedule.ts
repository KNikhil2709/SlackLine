import type { ConnectionStatus } from "../../shared/types.js";
import { MINUTE } from "./ist.js";

export const pollPolicy = {
  replayMinutes: 1,
  nearMinutes: 2,
  midMinutes: 10,
  farMinutes: 30,
  wakeHoursBefore: 3,
  errorMinutes: 2,
  doneAfterMinutes: 20,
  maxPolls: 150,
};

function keyTime(status: ConnectionStatus): number {
  const times = [status.incoming.expectedArrival, status.connection.departs]
    .map((t) => (t ? Date.parse(t) : NaN))
    .filter(Number.isFinite);
  return times.length ? Math.min(...times) : NaN;
}

export function finished(status: ConnectionStatus | undefined, now: number): boolean {
  if (!status) return false;
  const { incoming, connection } = status;
  if (incoming.arrivedAt && connection.departedAt) return true;
  if (connection.cancelled && incoming.arrivedAt) return true;
  const departs = Date.parse(connection.departedAt ?? connection.departs);
  return Number.isFinite(departs) && now > departs + pollPolicy.doneAfterMinutes * MINUTE;
}

export function nextPollAt(args: {
  now: number; status?: ConnectionStatus; mode: "replay" | "live"; failed: boolean;
}): number {
  const { now, status, mode, failed } = args;
  const p = pollPolicy;
  if (mode === "replay") return now + p.replayMinutes * MINUTE;
  if (failed) return now + p.errorMinutes * MINUTE;
  const key = status ? keyTime(status) : NaN;
  if (!Number.isFinite(key)) return now + p.midMinutes * MINUTE;
  const away = (key - now) / MINUTE;
  if (away > 6 * 60) return key - p.wakeHoursBefore * 60 * MINUTE;
  if (away > 180) return now + p.farMinutes * MINUTE;
  if (away > 60) return now + p.midMinutes * MINUTE;
  return now + p.nearMinutes * MINUTE;
}

// First poll: now, or the day before travel at 06:00 IST
export function firstPollAt(tripDate: string, now: number): number {
  const dayBefore = Date.parse(`${tripDate}T06:00:00+05:30`) - 24 * 60 * MINUTE;
  return Math.max(now + MINUTE, dayBefore);
}
