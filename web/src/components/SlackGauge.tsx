import { useI18n } from "../i18n";
const MIN = -15;
const MAX = 15;

/** Where the time to spare sits: no time, tight, or comfortable. */
export function SlackGauge({ slack }: { slack: number | null }) {
  const { t } = useI18n();
  const pct = (m: number) => ((Math.min(Math.max(m, MIN), MAX) - MIN) / (MAX - MIN)) * 100;
  return (
    <div className="mt-4">
      <div className="relative h-3.5 overflow-hidden rounded-sm" role="img" aria-label={slack === null ? t("gauge.none") : t("gauge.spare", { n: slack })}>
        <div className="absolute inset-y-0 left-0" style={{ width: `${pct(0)}%`, background: "color-mix(in srgb, var(--red) 55%, transparent)" }} />
        <div className="absolute inset-y-0" style={{ left: `${pct(0)}%`, width: `${pct(5) - pct(0)}%`, background: "color-mix(in srgb, var(--amber) 60%, transparent)" }} />
        <div className="absolute inset-y-0 right-0" style={{ left: `${pct(5)}%`, background: "color-mix(in srgb, var(--safe) 55%, transparent)" }} />
        {slack === null && <div className="hatch absolute inset-0 bg-[var(--board)] text-board-muted opacity-90" />}
      </div>
      <div className="relative mt-0 h-5">
        {slack !== null && (
          <span
            className="absolute top-0 -translate-x-1/2 text-board-ink"
            style={{ left: `${pct(slack)}%` }}
            aria-hidden="true"
          >
            <svg width="14" height="10" viewBox="0 0 14 10"><path d="M7 0 14 10H0Z" fill="currentColor" /></svg>
          </span>
        )}
      </div>
      <div className="code relative -mt-1 flex justify-between text-[0.68rem] text-board-muted">
        <span>−15</span>
        <span>0</span>
        <span>5</span>
        <span>+15 min</span>
      </div>
    </div>
  );
}
