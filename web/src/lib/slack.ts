import type { RiskLevel } from "./types";

// The same rules as the risk engine, used only for the illustrations.
// slack = minutes from arrival to departure - walk - uncertainty margin
export const POLICY = { warnAtOrBelow: 5, staleAfterMin: 5, staleMargin: 3, unknownAfterMin: 15 };

export function illustrate(delay: number, stale: boolean) {
  const arrival = 14 + delay; // scheduled 18:14
  const walk = 8;
  const margin = stale ? POLICY.staleMargin : 0;
  const slack = 30 - arrival - walk - margin;
  const level: RiskLevel = slack > POLICY.warnAtOrBelow ? "OK" : "AT_RISK";
  return { arrival, walk, margin, slack, level };
}
