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
