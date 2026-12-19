export const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function istDate(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(ms));
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

export function toIst(ms: number): string {
  const shifted = new Date(ms + 330 * MINUTE).toISOString().slice(0, 19);
  return `${shifted}+05:30`;
}

export function clockMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const m = value.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

export function routeDay(value: unknown): number {
  const n = typeof value === "number" ? value : Number(String(value ?? "1").replace(/day/i, "").trim());
  return Number.isInteger(n) && n >= 1 && n <= 7 ? n : 1;
}

const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

export function isoTime(value: unknown): number | null {
  if (typeof value !== "string" || !ISO_WITH_ZONE.test(value.trim())) return null;
  const t = Date.parse(value.trim());
  return Number.isNaN(t) ? null : t;
}

export function scheduledAt(startDate: string, day: number, hhmm: unknown): number | null {
  const iso = isoTime(hhmm);
  if (iso !== null) return iso;
  const mins = clockMinutes(hhmm);
  if (mins === null) return null;
  return Date.parse(`${startDate}T00:00:00+05:30`) + (day - 1) * DAY + mins * MINUTE;
}

// "HH:MM" goes on the day nearest the anchor (due 23:50, expected 00:40 -> next day)
export function nearTo(anchor: number, hhmm: unknown): number | null {
  const iso = isoTime(hhmm);
  if (iso !== null) return iso;
  const mins = clockMinutes(hhmm);
  if (mins === null) return null;
  const base = Date.parse(`${istDate(anchor)}T00:00:00+05:30`) + mins * MINUTE;
  return [base - DAY, base, base + DAY].reduce((a, b) => (Math.abs(b - anchor) < Math.abs(a - anchor) ? b : a));
}

// Minutes late (negative = early); null if unknown
export function delayMinutes(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : null;
  if (typeof value !== "string") return null;
  const s = value.trim().toLowerCase();
  if (!s || s === "-" || s === "--" || s === "n/a") return null;
  if (/right\s*time|on\s*time|no\s*delay/.test(s)) return 0;
  const sign = /before|early|ahead/.test(s) || s.startsWith("-") ? -1 : 1;
  const clock = s.match(/(\d{1,2}):(\d{2})/);
  if (clock) return sign * (Number(clock[1]) * 60 + Number(clock[2]));
  const hours = s.match(/(\d+)\s*(?:h|hr|hrs|hour|hours)\b/);
  const mins = s.match(/(\d+)\s*(?:m|min|mins|minute|minutes)\b/);
  if (hours || mins) return sign * (Number(hours?.[1] ?? 0) * 60 + Number(mins?.[1] ?? 0));
  const bare = s.match(/^-?\s*(\d+)$/);
  return bare ? sign * Number(bare[1]) : null;
}

export function platformOf(value: unknown): string | null {
  if (typeof value === "number") return value > 0 ? String(value) : null;
  if (typeof value !== "string") return null;
  const s = value.trim().toUpperCase().replace(/^(PF|PLATFORM|PLAT|P\.?F\.?)\s*(NO\.?)?\s*/, "");
  if (!s || /^[-?*]+$/.test(s) || s === "0" || s === "N/A" || s === "NA") return null;
  return /^[0-9]{1,2}[A-Z]?$/.test(s) ? s : null;
}

export function stationCode(value: unknown): string {
  const s = String(value ?? "").trim().toUpperCase();
  const inBrackets = s.match(/\(([A-Z]{1,5})\)\s*$/);
  return inBrackets ? inBrackets[1] : s.replace(/\s+/g, "");
}

// ISO, "19-Dec-2026 18:42", "19-12-2026 18:42" (IST) or bare "18:42"
export function reportedAt(value: unknown, now: number): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d\d:?\d\d)$/.test(s)) {
    const t = Date.parse(s);
    return Number.isNaN(t) ? null : t;
  }
  const m = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3}|\d{1,2})[-/ ](\d{4})[ ,T]+(\d{1,2}:\d{2})/);
  if (m) {
    const month = /\d/.test(m[2]) ? Number(m[2]) : MONTHS.indexOf(m[2].toLowerCase()) + 1;
    if (month < 1 || month > 12) return null;
    const date = `${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return scheduledAt(date, 1, m[4]);
  }
  return nearTo(now, s);
}
