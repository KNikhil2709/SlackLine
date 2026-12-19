// npm run demo:feed
import type { ConnectionStatus } from "../shared/types.js";
import { evaluate, type RiskState } from "../services/risk/assessRisk.js";
import { pollTrip, type PollState, type Store } from "../services/train/pollTrain.js";
import { replayFeed, scenarios } from "../services/train/replay.js";

const scenario = scenarios["fog-ndls"];
const base = Date.parse(scenario.base);
let status: ConnectionStatus | undefined;
let poll: PollState | undefined;
let risk: RiskState | undefined;
const store: Store = {
  load: async (tripId) => ({
    meta: { tripId, date: scenario.trip.date, legs: scenario.trip.legs, ttl: base / 1000 + 7 * 86400 },
    status, riskLevel: risk?.level, poll,
  }),
  saveStatus: async (_id, s) => { status = s; },
  savePoll: async (_id, p) => { poll = { ...p }; },
};
const clock = (iso?: string | null) => iso
  ? new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })
  : "--:--";

console.log("Fog Mode | 12951 into New Delhi, change to 12004 for Lucknow at 18:30 | replayed Indian feed data\n");
console.log("time  | feed                         | ETA   PF | risk    | slack | alert");
for (let m = 0; m <= 40; m++) {
  const now = base + m * 60_000;
  const res = await pollTrip("demo", { store, book: async () => {}, feedFor: () => replayFeed(scenario), mode: "replay", now: () => now });
  if (!("status" in res) || !res.status) continue;
  const out = evaluate(res.status, risk, now);
  if (!out) continue;
  risk = out.state;
  const s = res.status;
  const feed = res.errors.length ? `TIMEOUT, reusing ${clock(s.incoming.lastUpdated)}` : `updated ${clock(s.incoming.lastUpdated)}`;
  if (out.notify || m % 3 === 0 || res.errors.length || res.stopped) {
    console.log([
      clock(s.checkedAt), feed.padEnd(28),
      `${clock(s.incoming.arrivedAt ?? s.incoming.expectedArrival)} ${(s.incoming.platform ?? "?").padStart(2)}`,
      out.state.level.padEnd(7), String(out.state.slackMinutes ?? "?").padStart(5),
      out.notify ? `ALERT${out.state.nextService ? ` -> take ${out.state.nextService.trainNo} at ${clock(out.state.nextService.departs)}` : ""}` : "",
    ].join(" | "));
  }
  if (res.stopped) { console.log(`\nPolling stopped: ${res.stopped}`); break; }
}
