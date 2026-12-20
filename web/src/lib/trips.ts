import type { Leg } from "./types";

export type SavedTrip = {
  tripId: string;
  date: string;
  legs: Leg[];
  emailHint: string; // masked, e.g. s•••••••@gmail.com. The full address is never stored here.
  createdAt: string;
};

const KEY = "slackline.trips.v1";

export function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "";
  return `${name[0]}${"•".repeat(Math.min(Math.max(name.length - 1, 3), 7))}@${domain}`;
}

export function loadTrips(): SavedTrip[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? (raw as SavedTrip[]) : [];
  } catch {
    return [];
  }
}

function save(trips: SavedTrip[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(trips));
  } catch {
    /* storage unavailable: the app still works, trips just are not remembered */
  }
}

export function rememberTrip(trip: SavedTrip) {
  save([trip, ...loadTrips().filter((t) => t.tripId !== trip.tripId)].slice(0, 20));
}

export function forgetTrip(tripId: string) {
  save(loadTrips().filter((t) => t.tripId !== tripId));
}
