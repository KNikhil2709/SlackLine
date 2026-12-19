// npm run feed:record -- <trainNo> [YYYY-MM-DD]  |  between <from> <to>   (needs RAILRADAR_KEY)
import { mkdirSync, writeFileSync } from "node:fs";
import { istDate } from "../services/train/ist.js";

const args = process.argv.slice(2);
const between = args[0] === "between";
const [trainNo, date = istDate(Date.now())] = between ? [`${args[1]}-${args[2]}`] : args;
const key = process.env.RAILRADAR_KEY;
if (!trainNo || !key) {
  console.error("Usage: RAILRADAR_KEY=... npm run feed:record -- <trainNo> [YYYY-MM-DD]");
  process.exit(1);
}
const url = between
  ? `https://api.railradar.in/v1/trains/between/${args[1]}/${args[2]}`
  : `https://api.railradar.in/v1/trains/${trainNo}/live?journeyDate=${date}`;
const res = await fetch(url, {
  headers: { Authorization: key, accept: "application/json" },
});
const body = await res.text();
mkdirSync("test/fixtures", { recursive: true });
const file = between ? `test/fixtures/railradar-between-${trainNo}.json` : `test/fixtures/railradar-${trainNo}-${date}.json`;
writeFileSync(file, body);
console.log(`HTTP ${res.status}, saved ${body.length} bytes to ${file}`);
