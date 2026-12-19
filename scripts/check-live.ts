// npm run feed:check -- <trainNo> <stationCode> [YYYY-MM-DD]   (needs RAILRADAR_KEY)
import { findRun, stopAt } from "../services/train/feed.js";
import { istDate, toIst } from "../services/train/ist.js";
import { railRadarFeed } from "../services/train/railradar.js";

const [trainNo, station, date = istDate(Date.now())] = process.argv.slice(2);
const key = process.env.RAILRADAR_KEY;
if (!trainNo || !station || !key) {
  console.error("Usage: RAILRADAR_KEY=... npm run feed:check -- <trainNo> <stationCode> [YYYY-MM-DD]");
  process.exit(1);
}
const now = Date.now();
const at = (t: number | null | undefined) => (t == null ? "—" : toIst(t).slice(0, 16).replace("T", " "));
for (const kind of ["arrival", "departure"] as const) {
  const run = await findRun(railRadarFeed(key), trainNo, station.toUpperCase(), date, now, kind);
  const stop = run && stopAt(run, station.toUpperCase());
  if (!run || !stop) { console.log(`${kind}: no run of ${trainNo} at ${station} on ${date}`); continue; }
  console.log(`Train ${trainNo}, started ${run.startDate}, feed updated ${at(run.reportedAt)}${run.cancelled ? ", CANCELLED" : ""}`);
  console.log(`  ${station.toUpperCase()} scheduled arr ${at(stop.scheduledArrival)} dep ${at(stop.scheduledDeparture)}`);
  console.log(`  expected  arr ${at(stop.expectedArrival)} dep ${at(stop.expectedDeparture)}`);
  console.log(`  confirmed arr ${at(stop.actualArrival)} dep ${at(stop.actualDeparture)}   platform ${stop.platform ?? "not yet known"}`);
  break;
}
