export type Leg = { trainNo: string; from: string; to: string };

export type Trip = {
  tripId: string;
  userId: string;
  date: string; // YYYY-MM-DD
  legs: Leg[];
};

export type TrainStatus = {
  tripId: string;
  trainNo: string;
  expectedArrival: string | null; // null = unknown
  platform: string | null;
  lastUpdated: string; // ISO time
};

export type RiskEvent = {
  eventId: string;
  tripId: string;
  level: "OK" | "AT_RISK" | "MISSED" | "UNKNOWN";
  slackMinutes: number | null;
  nextService: { trainNo: string; departs: string } | null;
};

// Person 1 writes one complete snapshot per poll, including on a feed timeout.
export type Service = {
  trainNo: string;
  from: string;
  to: string;
  departs: string; // best available departure, ISO timestamp with timezone
  platform: string | null;
  cancelled?: boolean;
  departedAt?: string; // confirmed departure only
};

export type ConnectionStatus = {
  checkedAt: string; // poll time, advances even if lastUpdated does not
  incoming: TrainStatus & { arrivedAt?: string }; // confirmed arrival only
  connection: Service;
  alternatives: Service[];
};
