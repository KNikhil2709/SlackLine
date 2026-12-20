const TZ = "Asia/Kolkata";

const time = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const timeSec = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const day = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });

export const istTime = (iso: string | Date) => {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return Number.isNaN(d.getTime()) ? "—" : time.format(d);
};
export const istTimeSec = (d: Date) => timeSec.format(d);

/** "Sun, 20 Dec" from a YYYY-MM-DD string, without time-zone drift. */
export const prettyDate = (ymd: string, lang = "en") => {
  const d = new Date(`${ymd}T12:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return ymd;
  if (lang === "en") return day.format(d);
  try {
    return new Intl.DateTimeFormat(`${lang}-IN`, { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(d);
  } catch {
    return day.format(d);
  }
};

/** Today's date in India as YYYY-MM-DD. */
export const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());

/** Minutes until an ISO time; negative once it has passed. */
export const minutesUntil = (iso: string, now = Date.now()) => {
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : Math.round((t - now) / 60000);
};

export function humanMinutes(m: number) {
  const a = Math.abs(m);
  if (a < 60) return `${a} min`;
  const h = Math.floor(a / 60);
  const r = a % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}
