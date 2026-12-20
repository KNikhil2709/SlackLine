import { POLICY } from "../lib/slack";

/** How SlackLine treats the age of a train update. Matches the risk engine's current rules. */
export function DataAge() {
  const seg = (w: string, color: string, title: string, body: string) => (
    <div style={{ width: w }} className="min-w-0">
      <div className="h-3.5" style={{ background: color }} />
      <div className="code mt-2 text-[0.8rem] font-medium">{title}</div>
      <div className="mt-0.5 text-[0.86rem] text-muted">{body}</div>
    </div>
  );
  return (
    <div>
      <div className="eyebrow mb-3">Age of the latest update →</div>
      <div className="flex gap-1">
        {seg("22%", "var(--safe)", `0–${POLICY.staleAfterMin} min`, "Fresh. Used as is.")}
        {seg("44%", "var(--amber)", `${POLICY.staleAfterMin}–${POLICY.unknownAfterMin} min`, `Ageing. Adds a ${POLICY.staleMargin}-minute safety margin.`)}
        {seg("34%", "var(--unknown)", `over ${POLICY.unknownAfterMin} min`, "Too old. SlackLine says UNKNOWN.")}
      </div>
    </div>
  );
}
