export type RiskLevel = "OK" | "AT_RISK" | "MISSED" | "UNKNOWN";

export type Leg = { trainNo: string; from: string; to: string };

export type NextService = { trainNo: string; departs: string };

/** What GET /trips/:id returns. Nothing more is invented on the client. */
export type TripView = {
  tripId: string;
  date: string;
  legs: Leg[];
  risk: { level: RiskLevel; slackMinutes: number | null; nextService: NextService | null };
};

export type CreateTripInput = { email: string; date: string; legs: Leg[] };

export type CreateTripResult = {
  tripId: string;
  emailSubscribed: boolean;
  confirmEmailRequired: boolean;
};
