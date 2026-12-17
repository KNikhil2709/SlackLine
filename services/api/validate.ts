import type { Leg } from "../../shared/types.js";

export type TripInput = { email: string; date: string; legs: Leg[] };
export type Result = { ok: true; value: TripInput } | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function validateTrip(body: unknown, today: string): Result {
  if (typeof body !== "object" || body === null) return fail("Body must be a JSON object");
  const { email, date, legs } = body as Record<string, unknown>;

  const mail = text(email).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return fail("Enter a valid email");

  const day = text(date);
  const parsed = new Date(`${day}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day)
    return fail("Date must be a real date in YYYY-MM-DD form");
  if (day < today) return fail("Date is in the past");

  if (!Array.isArray(legs) || legs.length !== 2) return fail("Enter exactly two legs");
  const clean: Leg[] = legs.map((l) => ({
    trainNo: text(l?.trainNo).toUpperCase(),
    from: text(l?.from).toUpperCase(),
    to: text(l?.to).toUpperCase(),
  }));
  if (clean.some((l) => !l.trainNo || !l.from || !l.to)) return fail("Each leg needs trainNo, from and to");
  if (clean.some((l) => l.from === l.to)) return fail("A leg cannot start and end at the same station");
  if (clean[0].to !== clean[1].from) return fail("The second leg must start where the first one ends");

  return { ok: true, value: { email: mail, date: day, legs: clean } };
}
