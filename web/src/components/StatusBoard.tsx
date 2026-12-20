import { AlertTriangle, CheckCircle2, CircleHelp, TrainFront, XOctagon } from "lucide-react";
import type { ReactNode } from "react";
import { humanMinutes, istTime, minutesUntil } from "../lib/format";
import type { NextService, RiskLevel } from "../lib/types";
import { useI18n } from "../i18n";
import { en } from "../i18n/en";
import { useNow } from "./hooks";
import { ListenButton } from "./ListenButton";
import { SlackGauge } from "./SlackGauge";

const ICON = { OK: CheckCircle2, AT_RISK: AlertTriangle, MISSED: XOctagon, UNKNOWN: CircleHelp } as const;

function signed(n: number) {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0";
}

function NextRow({ next, demo, level }: { next: NextService | null; demo?: boolean; level: RiskLevel }) {
  const { t } = useI18n();
  const now = useNow();
  if (!next) {
    if (level === "OK") return null;
    return (
      <div className="board-row mt-6 pt-5">
        <div className="eyebrow !text-board-muted">{t("status.next")}</div>
        <p className="mt-2 max-w-prose text-board-ink/90">{t("status.nextNone")}</p>
      </div>
    );
  }
  const mins = demo ? null : minutesUntil(next.departs, now);
  const when = demo ? next.departs : istTime(next.departs);
  return (
    <div className="board-row mt-6 pt-5">
      <div className="eyebrow !text-board-muted">{t("status.next")}</div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="flex items-center gap-3">
          <TrainFront aria-hidden className="h-6 w-6 text-board-muted" />
          <span className="code text-[2rem] font-medium leading-none">{next.trainNo}</span>
        </div>
        <div className="text-right">
          <div className="eyebrow !text-board-muted">{t("status.departs")}</div>
          <div className="code text-[2rem] font-medium leading-none">
            {when} <span className="text-base text-board-muted">IST</span>
          </div>
        </div>
      </div>
      {mins !== null && (
        <p className="code mt-3 text-sm text-board-muted">
          {mins > 0 ? `${t("status.leavesIn")} ${humanMinutes(mins)}` : t("status.departed")}
        </p>
      )}
    </div>
  );
}

type Props = {
  level: RiskLevel;
  slack: number | null;
  next: NextService | null;
  demo?: boolean;
  /** Small line top-right of the board, e.g. when it was last checked. */
  meta?: ReactNode;
  /** Extra detail rows (demo shows the feed state here). */
  footer?: ReactNode;
};

/** The centrepiece: a platform departure board for one connection. */
export function StatusBoard({ level, slack, next, demo, meta, footer }: Props) {
  const { level: lv, t } = useI18n();
  const m = lv(level);
  const Icon = ICON[level];
  return (
    <section className="board p-6 sm:p-9" data-level={level} aria-labelledby="status-word">
      <div className="flex items-center justify-between gap-4">
        <div className="eyebrow !text-board-muted">{demo ? t("demo.badge") : t("status.board")}</div>
        <div className="code text-xs text-board-muted">{meta}</div>
      </div>

      <div role="status" aria-live="polite" className="mt-5">
        <div className="flex items-center gap-4 text-[var(--lv)]">
          <Icon aria-hidden className="h-[clamp(2.4rem,8vw,4rem)] w-[clamp(2.4rem,8vw,4rem)] shrink-0" strokeWidth={1.6} />
          <h2 id="status-word" className="display m-0 text-[clamp(3rem,13vw,6.4rem)]" style={{ fontWeight: 640 }}>
            {m.word}
          </h2>
        </div>
        <p className="mt-4 max-w-[34rem] text-[1.08rem] text-board-ink/90">{m.explain}</p>
      </div>
      <ListenButton className="mt-5" parts={[
        { key: "say.status", vars: { label: m.label, explain: m.explain },
          enVars: { label: en[`lvl.${level}.label`], explain: en[`lvl.${level}.explain`] } },
        ...(slack === null ? [] : [{ key: "say.slack" as const, vars: { n: slack } }]),
        ...(next ? [{ key: "say.next" as const, vars: { train: next.trainNo, time: demo ? next.departs : istTime(next.departs) } }] : []),
      ]} />

      <div className="board-row mt-7 pt-5">
        <div className="eyebrow !text-board-muted">{t("status.slack")}</div>
        <div className="mt-1 flex items-baseline gap-3">
          <span className="code text-[clamp(2.6rem,9vw,4rem)] font-medium leading-none text-[var(--lv)]">{slack === null ? "—" : signed(slack)}</span>
          <span className="code text-lg text-board-muted">{t("status.slackUnit")}</span>
        </div>
        <SlackGauge slack={slack} />
      </div>

      <NextRow next={next} demo={demo} level={level} />
      {footer}
    </section>
  );
}
