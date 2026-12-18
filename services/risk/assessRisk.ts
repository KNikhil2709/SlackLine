import type { ConnectionStatus, RiskEvent, Service } from "../../shared/types.js";

const minute = 60_000;
export const policy = {
  freshMinutes: 5,
  staleMinutes: 15,
  uncertaintyMinutes: 3,
  warnMinutes: 5,
  clearMinutes: 8,
  recoveryMinutes: 2,
};

function timestamp(value?: string | null): number {
  if (typeof value !== "string" || !/T.*(?:Z|[+-]\d\d:\d\d)$/.test(value)) return NaN;
  return Date.parse(value);
}

// Hackathon estimates. Replace with station walking-time data when available.
export function transferMinutes(from: string | null, to: string | null): number {
  const a = from?.trim().toUpperCase();
  const b = to?.trim().toUpperCase();
  if (!a || !b || a === "?" || b === "?") return 10;
  if (a === b) return 2;
  if (/^\d+$/.test(a) && /^\d+$/.test(b) && Math.abs(Number(a) - Number(b)) === 1) return 5;
  return 8;
}

type Assessment = Pick<RiskEvent, "level" | "slackMinutes" | "nextService"> & {
  reason: string;
  transferMinutes: number;
  uncertaintyMinutes: number;
};

function nextService(status: ConnectionStatus, arrival: number, buffer: number, now: number) {
  const { incoming, connection, alternatives } = status;
  let best: Service | undefined;
  let earliest = Infinity;
  for (const service of alternatives) {
    if (service.cancelled || service.departedAt || !service.trainNo ||
        service.from !== connection.from || service.to !== connection.to) continue;
    const departure = timestamp(service.departs);
    const ready = arrival + (transferMinutes(incoming.platform, service.platform) + buffer) * minute;
    if (departure > now && departure > timestamp(connection.departs) &&
        departure >= ready && departure < earliest) {
      earliest = departure;
      best = service;
    }
  }
  return best ? { trainNo: best.trainNo, departs: best.departs } : null;
}

export function assessRisk(status: ConnectionStatus, now: number, lastFeedAt?: string | null): Assessment {
  const { incoming, connection } = status;
  const walk = transferMinutes(incoming.platform, connection.platform);
  const unknown = (reason: string): Assessment => ({
    level: "UNKNOWN", reason, slackMinutes: null, nextService: null,
    transferMinutes: walk, uncertaintyMinutes: 0,
  });

  const departure = timestamp(connection.departs);
  const arrived = timestamp(incoming.arrivedAt);
  const departed = timestamp(connection.departedAt);
  if (!Number.isFinite(departure) ||
      (incoming.arrivedAt != null && !(arrived <= now)) ||
      (connection.departedAt != null && !(departed <= now))) {
    return unknown("Invalid service time");
  }

  // A forecast alone cannot prove the traveller missed the connection.
  const cancelled = connection.cancelled === true;
  const confirmed = Number.isFinite(arrived);
  const missed = cancelled || (confirmed && Number.isFinite(departed) && arrived >= departed);
  if (!missed && (Number.isFinite(departed) || departure <= now)) {
    return unknown("Departure passed without a confirmed miss");
  }

  const feedTime = timestamp(incoming.lastUpdated);
  const age = (now - feedTime) / minute;
  const regressed = feedTime < timestamp(lastFeedAt);
  const eta = timestamp(incoming.expectedArrival);
  const usable = confirmed || (!regressed && age >= 0 && age <= policy.staleMinutes && eta >= now);
  if (!usable && !cancelled) return unknown("Arrival estimate missing, outdated or invalid");

  const arrival = confirmed ? arrived : eta;
  const buffer = !confirmed && usable && age > policy.freshMinutes ? policy.uncertaintyMinutes : 0;
  const end = Number.isFinite(departed) ? departed : departure;
  const slack = Math.floor((end - arrival) / minute) - walk - buffer;
  const level = missed ? "MISSED" : slack <= policy.warnMinutes ? "AT_RISK" : "OK";
  const reason = cancelled ? "Connecting service cancelled"
    : missed ? "Connection departed before or at arrival"
    : level === "OK" ? "Enough transfer time"
    : buffer ? "Tight transfer with an aging estimate" : "Tight transfer";

  return {
    level, reason, slackMinutes: cancelled ? null : slack, transferMinutes: walk, uncertaintyMinutes: buffer,
    nextService: level === "OK" || !usable ? null : nextService(status, arrival, buffer, now),
  };
}

export type RiskState = RiskEvent & Assessment & {
  checkedAt: string;
  lastFeedAt: string | null;
  warned: boolean;
  safeSince: string | null;
};

export function evaluate(status: ConnectionStatus, previous: RiskState | undefined, now: number) {
  const { checkedAt, incoming: { tripId } } = status;
  const check = timestamp(checkedAt);
  if (!Number.isFinite(check) || check > now || previous?.level === "MISSED" ||
      (previous && check <= timestamp(previous.checkedAt))) return null;

  const assessment = assessRisk(status, now, previous?.lastFeedAt);
  const feedTime = timestamp(status.incoming.lastUpdated);
  const priorFeed = previous?.lastFeedAt ?? null;
  const advances = feedTime <= now && (!priorFeed || feedTime > timestamp(priorFeed));
  const lastFeedAt = advances ? status.incoming.lastUpdated : priorFeed;

  // A transient recovery or feed outage must not restart the warning cycle.
  const safe = assessment.level === "OK" && (assessment.slackMinutes ?? 0) >= policy.clearMinutes
    && assessment.uncertaintyMinutes === 0;
  const safeSince = safe ? previous?.safeSince ?? lastFeedAt : null;
  const recovered = safeSince !== null &&
    timestamp(lastFeedAt) - timestamp(safeSince) >= policy.recoveryMinutes * minute;
  const notify = assessment.level === "MISSED" ||
    (assessment.level === "AT_RISK" && !previous?.warned);
  const state: RiskState = {
    eventId: `${tripId}:${checkedAt}`, tripId, checkedAt, ...assessment,
    lastFeedAt, safeSince, warned: notify || (!!previous?.warned && !recovered),
  };
  return { state, notify };
}
