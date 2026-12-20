import { TrainFront } from "lucide-react";
import { nativeName } from "../lib/stationNames";
import { stationName } from "../lib/stations";
import type { Leg, RiskLevel } from "../lib/types";
import { useI18n } from "../i18n";

function Station({ code, big, label }: { code: string; big?: boolean; label?: string }) {
  const { lang } = useI18n();
  const name = nativeName(code, lang.script) ?? stationName(code);
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className={`code ${big ? "text-[1.7rem]" : "text-xl"} font-medium leading-none`}>{code}</span>
        {label && <span className="eyebrow !text-[0.68rem] !tracking-[0.14em] text-ink">{label}</span>}
      </div>
      {name && <div className="mt-1 text-sm text-muted">{name}</div>}
    </div>
  );
}

function Node({ big }: { big?: boolean }) {
  return big ? (
    <span className="mx-auto mt-0.5 block h-[22px] w-[22px] rounded-full border-[4px] border-board bg-[var(--lv,var(--forest))] shadow-[0_0_0_4px_color-mix(in_srgb,var(--lv,var(--forest))_30%,transparent)]" />
  ) : (
    <span className="mx-auto mt-1 block h-[14px] w-[14px] rounded-full border-[3px] border-[var(--forest)] bg-bg" />
  );
}

/** A route drawn as track: origin, the interchange (the one that matters), destination. */
export function JourneyTimeline({ legs, level }: { legs: Leg[]; level?: RiskLevel }) {
  const { t } = useI18n();
  const [a, b] = legs;
  if (!a || !b) return null;
  return (
    <ol className="m-0 list-none p-0" data-level={level} aria-label={t("status.journey")}>
      <li className="grid grid-cols-[28px_1fr] gap-x-4">
        <Node />
        <Station code={a.from} />
      </li>
      <li className="grid grid-cols-[28px_1fr] gap-x-4" aria-hidden={false}>
        <div className="rail mx-auto min-h-[78px]" data-active="true" style={{ ["--lv" as string]: "var(--forest)" }} />
        <div className="flex items-center py-3">
          <span className="code rounded-sm border border-line bg-surface px-2 py-1 text-[0.8rem]"><TrainFront size={14} aria-label={t("plan.train")} className="me-1 inline align-[-2px]" />{a.trainNo}</span>
        </div>
      </li>
      <li className="grid grid-cols-[28px_1fr] gap-x-4">
        <Node big />
        <Station code={a.to} big label={t("status.changeHere")} />
      </li>
      <li className="grid grid-cols-[28px_1fr] gap-x-4">
        <div className="rail mx-auto min-h-[78px]" data-active="true" />
        <div className="flex items-center py-3">
          <span className="code rounded-sm border border-line bg-surface px-2 py-1 text-[0.8rem]"><TrainFront size={14} aria-label={t("plan.train")} className="me-1 inline align-[-2px]" />{b.trainNo}</span>
        </div>
      </li>
      <li className="grid grid-cols-[28px_1fr] gap-x-4">
        <Node />
        <Station code={b.to} />
      </li>
    </ol>
  );
}
