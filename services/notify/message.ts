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

// ---- HTML email (sent through Amazon SES) ----

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildEmail(alert: Alert, legs: Leg[], tripUrl?: string) {
  const { subject, body } = buildMessage(alert, legs);
  const connection = legs[1];
  const route = connection ? `${esc(connection.from)} → ${esc(connection.to)}` : "your connection";
  const missed = alert.level === "MISSED";
  const accent = missed ? "#b3261e" : "#b26a00";
  const headline = missed ? "You have likely missed your connection" : "Your connection is at risk";
  const slack = alert.slackMinutes === null || alert.slackMinutes === undefined ? null : alert.slackMinutes;
  const departs = alert.nextService ? ist(alert.nextService.departs) : null;

  const slackBlock = !missed && slack !== null
    ? `<tr><td style="padding:0 32px 8px"><div style="font:700 44px/1 'Courier New',monospace;color:${accent}">${esc(slack)} min</div>
       <div style="font:14px/1.5 Arial,sans-serif;color:#5b6660;margin-top:6px">to spare after walking between platforms</div></td></tr>`
    : "";
  const nextBlock = alert.nextService && departs
    ? `<tr><td style="padding:16px 32px 0"><div style="background:#eef3ee;border-left:4px solid #1f4d3a;padding:14px 16px;font:16px/1.5 Arial,sans-serif;color:#1c2321">
         <strong>Next option</strong><br>Train ${esc(alert.nextService.trainNo)}, leaving at ${esc(departs)} IST</div></td></tr>`
    : `<tr><td style="padding:16px 32px 0"><div style="background:#eef3ee;border-left:4px solid #1f4d3a;padding:14px 16px;font:16px/1.5 Arial,sans-serif;color:#1c2321">
         We could not find a later train you can reliably catch. Please check with the station enquiry counter.</div></td></tr>`;
  const button = tripUrl
    ? `<tr><td style="padding:24px 32px 0"><a href="${esc(tripUrl)}" style="display:inline-block;background:#1f4d3a;color:#fff;text-decoration:none;font:600 16px Arial,sans-serif;padding:13px 22px;border-radius:6px">Open live status</a></td></tr>`
    : "";

  const html = `<!doctype html><html><body style="margin:0;background:#f4f1ea">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="background:#1f4d3a;padding:18px 32px;font:700 20px Georgia,serif;color:#f4f1ea">SlackLine</td></tr>
<tr><td style="height:5px;background:${accent};font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:28px 32px 6px"><div style="font:700 12px Arial,sans-serif;letter-spacing:.12em;color:${accent}">${missed ? "MISSED" : "AT RISK"}</div>
<h1 style="margin:8px 0 6px;font:600 26px/1.25 Georgia,serif;color:#1c2321">${headline}</h1>
<p style="margin:0;font:16px/1.5 Arial,sans-serif;color:#5b6660">Train ${esc(connection?.trainNo ?? "")}, ${route}</p></td></tr>
<tr><td style="height:18px"></td></tr>
${slackBlock}${nextBlock}${button}
<tr><td style="padding:28px 32px 28px"><p style="margin:0;font:13px/1.6 Arial,sans-serif;color:#5b6660">Train data can be late or patchy. Treat this as a warning, not a guarantee. You are receiving this because you set up a SlackLine trip with this email address.</p></td></tr>
</table></td></tr></table></body></html>`;

  return { subject, text: tripUrl ? `${body}\n\nLive status: ${tripUrl}` : body, html };
}
