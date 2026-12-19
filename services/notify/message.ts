import type { RiskEvent } from "../../shared/types.js";

type Alert = Pick<RiskEvent, "level" | "slackMinutes" | "nextService"> & { reason?: string };
type Leg = { trainNo: string; from: string; to: string };

const ist = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true, day: "numeric", month: "short",
  }).format(d).replace(/\s+/g, " ");
};

// One line, plain text: SNS email subjects cannot contain line breaks and stop at 100 characters
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").slice(0, 100);

export function buildMessage(alert: Alert, legs: Leg[]) {
  const connection = legs[1];
  const route = connection ? `${connection.from} → ${connection.to}` : "your connection";
  const next = alert.nextService && ist(alert.nextService.departs)
    ? `Next option: train ${alert.nextService.trainNo}, leaving at ${ist(alert.nextService.departs)} IST.`
    : "We could not find a later train that you can reliably catch. Check with the station.";

  if (alert.level === "MISSED") {
    return {
      subject: oneLine(`SlackLine: you have likely missed train ${connection?.trainNo ?? ""}`.trim()),
      body: [`Your connection (train ${connection?.trainNo}, ${route}) has probably gone or been cancelled.`, next].join("\n\n"),
    };
  }
  const slack = alert.slackMinutes === null ? "unknown" : `${alert.slackMinutes} min`;
  return {
    subject: oneLine(`SlackLine: connection at risk, train ${connection?.trainNo ?? ""}`.trim()),
    body: [
      `Your connection (train ${connection?.trainNo}, ${route}) is at risk. Time to spare after walking: ${slack}.`,
      next,
      "Train data can be late or patchy. Treat this as a warning, not a guarantee.",
    ].join("\n\n"),
  };
}
