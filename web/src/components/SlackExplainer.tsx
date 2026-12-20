import { useId, useState } from "react";
import { illustrate } from "../lib/slack";

const START = 8; // the strip starts at 18:08 and ends at 18:46
const SPAN = 38;
const pct = (min: number) => `${Math.min(Math.max(((min - START) / SPAN) * 100, 0), 100)}%`;
const clock = (min: number) => `18:${String(min).padStart(2, "0")}`;

/** Interactive: drag the delay and watch the time to spare shrink. An example, never live data. */
export function SlackExplainer({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [delay, setDelay] = useState(0);
  const [stale, setStale] = useState(false);
  const id = useId();
  const r = illustrate(delay, stale);
  const walkEnd = r.arrival + r.walk;
  const marginEnd = walkEnd + r.margin;
  const over = r.slack < 0;
  const word = r.level === "OK" ? "SAFE" : "AT RISK";

  return (
    <div className={tone === "dark" ? "board p-6 sm:p-8" : "rounded-md border border-line bg-surface p-6 sm:p-8"} data-level={r.level}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="eyebrow">Example · not live data</div>
        <div className="code text-sm">Connection leaves 18:30 · walk 8 min</div>
      </div>

      <div className="relative mt-8 h-[128px] select-none" aria-hidden="true">
        {/* time axis */}
        <div className="absolute inset-x-0 bottom-9 h-px bg-current opacity-30" />
        {/* scheduled arrival ghost */}
        {delay >= 6 && (
          <>
            <div className="absolute bottom-9 top-6 border-l border-dashed border-current opacity-40" style={{ left: pct(14) }} />
            <div className="code absolute top-0 -translate-x-1/2 text-[0.68rem] opacity-60" style={{ left: pct(14) }}>due 18:14</div>
          </>
        )}
        {/* walk */}
        <div className="hatch absolute bottom-9 h-9 border border-current/50" style={{ left: pct(r.arrival), width: `calc(${pct(walkEnd)} - ${pct(r.arrival)})`, color: "var(--muted)" }} />
        {/* margin */}
        {r.margin > 0 && (
          <div className="hatch absolute bottom-9 h-9 border border-[var(--amber)]" style={{ left: pct(walkEnd), width: `calc(${pct(marginEnd)} - ${pct(walkEnd)})`, color: "var(--amber)" }} />
        )}
        {/* spare or overshoot */}
        {!over && (
          <div className="absolute bottom-9 h-9" style={{ left: pct(marginEnd), width: `calc(${pct(30)} - ${pct(marginEnd)})`, background: "color-mix(in srgb, var(--safe) 70%, transparent)" }} />
        )}
        {/* actual arrival */}
        <div className="absolute bottom-9 top-6 border-l-2 border-current" style={{ left: pct(r.arrival) }} />
        <div className="code absolute top-0 -translate-x-1/2 whitespace-nowrap text-[0.72rem] font-medium" style={{ left: `clamp(14%, ${pct(r.arrival)}, 86%)`, ...(delay >= 6 && delay <= 10 ? { top: "-1.1rem" } : {}) }}>
          Train 1 {clock(r.arrival)}
        </div>
        {/* departure */}
        <div className="absolute bottom-6 top-12 w-[3px] -translate-x-1/2" style={{ left: pct(30), background: "var(--red)" }} />
        <div className="code absolute bottom-0 -translate-x-1/2 whitespace-nowrap text-[0.72rem] font-medium" style={{ left: pct(30) }}>Train 2 leaves 18:30</div>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <div className="space-y-5">
          <div>
            <label htmlFor={`${id}-d`} className="field-label flex justify-between">
              <span>How late is Train 1?</span>
              <span className="code">+{delay} min</span>
            </label>
            <input id={`${id}-d`} type="range" min={0} max={30} value={delay} onChange={(e) => setDelay(Number(e.target.value))} />
          </div>
          <label className="flex cursor-pointer items-start gap-3 text-[0.98rem]">
            <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--amber)]" checked={stale} onChange={(e) => setStale(e.target.checked)} />
            <span>The latest update is more than 5 minutes old <span className="text-muted">(adds a 3 min safety margin)</span></span>
          </label>
        </div>
        <div role="status" aria-live="polite" className="rounded-sm border border-current/20 p-4">
          <div className="eyebrow">Time to spare</div>
          <div className="code mt-1 text-[2.2rem] leading-none text-[var(--lv)]">
            {r.slack > 0 ? "+" : r.slack < 0 ? "−" : ""}{Math.abs(r.slack)} <span className="text-base text-muted">min</span>
          </div>
          <div className="display mt-2 text-3xl text-[var(--lv)]">{word}</div>
          <p className="mt-2 text-sm text-muted">
            {over
              ? "Train 1 would arrive after the walk time runs out. SlackLine still says AT RISK until it's confirmed gone."
              : `${30 - r.arrival} − ${r.walk} walk${r.margin ? ` − ${r.margin} margin` : ""} = ${r.slack}. Above 5 is safe.`}
          </p>
        </div>
      </div>
    </div>
  );
}
