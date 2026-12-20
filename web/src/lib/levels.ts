import type { RiskLevel } from "./types";

export type LevelMeta = {
  word: string; // the big word on the board
  label: string;
  /** One honest sentence about what this state means. */
  explain: string;
};

export const LEVELS: Record<RiskLevel, LevelMeta> = {
  OK: {
    word: "SAFE",
    label: "Connection safe",
    explain: "As of the last check, you have enough time to change trains.",
  },
  AT_RISK: {
    word: "AT RISK",
    label: "Connection at risk",
    explain: "The time you have to change trains is running short. Be ready to take the next service.",
  },
  MISSED: {
    word: "MISSED",
    label: "Connection missed",
    explain: "Your connecting train has probably left or been cancelled.",
  },
  UNKNOWN: {
    word: "UNKNOWN",
    label: "Can't tell yet",
    explain: "The train data is too old or incomplete to judge. Don't assume the connection is safe.",
  },
};

export const isLevel = (v: unknown): v is RiskLevel => v === "OK" || v === "AT_RISK" || v === "MISSED" || v === "UNKNOWN";
