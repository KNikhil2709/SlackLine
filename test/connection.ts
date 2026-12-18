import type { ConnectionStatus, Service } from "../shared/types.js";

// Fictional services. Offsets are relative to 18:00 IST.
export const time = (offset: number) =>
  new Date(Date.parse("2026-12-20T18:00:00+05:30") + offset * 60_000).toISOString();

export function service(trainNo: string, offset: number, platform = "6"): Service {
  return { trainNo, from: "NDLS", to: "LKO", departs: time(offset), platform };
}

export function snapshot(check: number, eta: number, updated = check): ConnectionStatus {
  return {
    checkedAt: time(check),
    incoming: {
      tripId: "demo", trainNo: "12951", expectedArrival: time(eta),
      platform: "1", lastUpdated: time(updated),
    },
    connection: service("12004", 30),
    alternatives: [service("B", 60), service("A", 45)],
  };
}
