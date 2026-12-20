import type { RiskLevel } from "./types";

// A scripted winter-fog scenario. It is SIMULATED and mirrors the replay data used by the
// backend demo (12951 into New Delhi, change to 12004 for Lucknow at 18:30). Never live data.
export type DemoFrame = {
  clock: string; // wall-clock time in the scenario
  eta: string; // the estimate for train 1 reaching the interchange
  feed: string; // how fresh the data behind this frame is
  level: RiskLevel;
  slack: number | null;
  next: { trainNo: string; departs: string } | null;
  story: string;
};

export const DEMO_LEGS = [
  { trainNo: "12951", from: "MMCT", to: "NDLS" },
  { trainNo: "12004", from: "NDLS", to: "LKO" },
];
export const DEMO_DEPARTURE = "18:30";

export const DEMO_FRAMES: DemoFrame[] = [
  { clock: "18:00", eta: "18:14", feed: "updated 1 min ago", level: "OK", slack: 6, next: null,
    story: "Train 1 is due at 18:14. Your connection leaves at 18:30. Enough time, for now." },
  { clock: "18:03", eta: "18:14", feed: "updated 1 min ago", level: "OK", slack: 8, next: null,
    story: "The feed confirms platform 1. Walking to your next platform is a short change." },
  { clock: "18:05", eta: "18:18", feed: "updated just now", level: "AT_RISK", slack: 4,
    next: { trainNo: "12230", departs: "18:45" },
    story: "Fog slows Train 1: now due 18:18. Slack drops under 5 minutes, so SlackLine sends one alert with the 18:45 train." },
  { clock: "18:08", eta: "18:18", feed: "feed timed out · reusing 18:05", level: "AT_RISK", slack: 4,
    next: { trainNo: "12230", departs: "18:45" },
    story: "The feed times out. SlackLine keeps the last good reading and does not repeat the alert." },
  { clock: "18:11", eta: "18:18", feed: "feed timed out · reusing 18:05", level: "AT_RISK", slack: 1,
    next: { trainNo: "12230", departs: "18:45" },
    story: "Old data means extra safety margin. Slack shrinks even though the estimate hasn't changed." },
  { clock: "18:15", eta: "18:33", feed: "updated 2 min ago", level: "AT_RISK", slack: -11,
    next: { trainNo: "12230", departs: "18:45" },
    story: "A fresh update: Train 1 is now due at 18:33, after your connection's 18:30 departure." },
  { clock: "18:30", eta: "18:33", feed: "estimate now stale", level: "UNKNOWN", slack: null, next: null,
    story: "Departure time passes with no confirmation. SlackLine says UNKNOWN rather than guess." },
  { clock: "18:34", eta: "18:33", feed: "updated just now", level: "MISSED", slack: -11,
    next: { trainNo: "12230", departs: "18:45" },
    story: "Train 2 is confirmed gone. One final alert says MISSED and names the 18:45 service." },
];
