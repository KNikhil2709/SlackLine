import { evaluate, type RiskState } from "../services/risk/assessRisk.js";
import { snapshot, time } from "./connection.js";

const missed = snapshot(33, 32, 32);
missed.incoming.arrivedAt = time(32);
missed.connection.departedAt = time(30);

const polls = [
  snapshot(0, 14),   // 8 minutes to spare after walking
  snapshot(6, 14, 0), // no new feed data, add a 3 minute uncertainty margin
  snapshot(7, 22),
  snapshot(23, 22, 7),
  snapshot(24, 32),
  missed,
];
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", {
  timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit",
});

console.log("Fog Mode | NDLS, platform 1 to 6 | connection at 18:30 IST | simulated");
let previous: RiskState | undefined;
for (const poll of polls) {
  const result = evaluate(poll, previous, Date.parse(poll.checkedAt));
  if (!result) continue;
  const { state, notify } = result;
  previous = state;
  const next = state.nextService;
  console.log([
    clock(state.checkedAt), state.level.padEnd(7),
    "slack " + (state.slackMinutes ?? "?") + " min",
    notify ? "ALERT" : "quiet",
    next ? "next " + next.trainNo + " at " + clock(next.departs) : "—",
    state.reason,
  ].join(" | "));
}
