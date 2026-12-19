// npm run feed:dry-run -- <inTrain> <changeStation> <outTrain> <outTo> [YYYY-MM-DD]   (needs RAILRADAR_KEY)
import { evaluate } from "../services/risk/assessRisk.js";
import type { FeedClient } from "../services/train/feed.js";
import { istDate, toIst } from "../services/train/ist.js";
import { pollTrip, type PollState } from "../services/train/pollTrain.js";
import { railRadarFeed } from "../services/train/railradar.js";

const [inTrain, change, outTrain, outTo, date = istDate(Date.now())] = process.argv.slice(2);
const key = process.env.RAILRADAR_KEY;
if (!inTrain || !change || !outTrain || !outTo || !key) {
  console.error("Usage: RAILRADAR_KEY=... npm run feed:dry-run -- <inTrain> <changeStation> <outTrain> <outTo> [YYYY-MM-DD]");
  process.exit(1);
}
let calls = 0;
const live = railRadarFeed(key);
const counted: FeedClient = {
  getRun: (...a) => { calls++; return live.getRun(...a); },
  listServices: (...a) => { calls++; return live.listServices(...a); },
};
const legs = [
  { trainNo: inTrain, from: "?", to: change.toUpperCase() },
  { trainNo: outTrain, from: change.toUpperCase(), to: outTo.toUpperCase() },
];
let poll: PollState | undefined;
let next = 0;
const now = Date.now();
const res = await pollTrip("dry-run", {
  store: {
    load: async (tripId) => ({ meta: { tripId, date, legs, ttl: now / 1000 + 86400 * 3 }, poll }),
    saveStatus: async () => {},
    savePoll: async (_id, p) => { poll = p; },
  },
  book: async (_id, at) => { next = at; },
  feedFor: () => counted, mode: "live", now: () => now,
});
console.log(`API calls used: ${calls}`);
if (!("status" in res)) { console.log("Stopped:", res.stopped); process.exit(0); }
if (res.errors.length) console.log("Feed errors:", res.errors);
if (!res.status) { console.log("No STATUS written (a train had no run that day). Check numbers, station and date."); process.exit(0); }
console.log("\nSTATUS row your code would write:\n" + JSON.stringify(res.status, null, 2));
const out = evaluate(res.status, undefined, now);
console.log("\nRisk engine says:", out?.state.level, "|", out?.state.reason, "| slack", out?.state.slackMinutes, "min",
  out?.state.nextService ? `| next ${out.state.nextService.trainNo}` : "");
if (next) console.log("Next poll booked for", toIst(next));
