import { Link } from "react-router-dom";
import { DataAge } from "../components/DataAge";
import { SlackExplainer } from "../components/SlackExplainer";
import { useI18n } from "../i18n";
import type { RiskLevel } from "../lib/types";

const WALK = [
  ["Same platform", "2 min"],
  ["Neighbouring platform", "5 min"],
  ["Any other platform", "8 min"],
  ["Platform not known yet", "10 min"],
];
const ORDER: RiskLevel[] = ["OK", "AT_RISK", "MISSED", "UNKNOWN"];
const WHEN: Record<RiskLevel, string> = {
  OK: "More than 5 minutes to spare after walking and any safety margin.",
  AT_RISK: "5 minutes or less to spare, including when the arrival is later than the departure. You get one alert.",
  MISSED: "Only when Train 2 is cancelled or confirmed gone. SlackLine doesn't guess. You get a final alert.",
  UNKNOWN: "The update is too old, missing or inconsistent, or the departure has passed without proof. No alert is sent for this.",
};

function Section({ n, title, open, children }: { n: string; title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-t-2 border-ink py-2">
      <summary className="flex cursor-pointer list-none items-baseline gap-5 py-5 [&::-webkit-details-marker]:hidden">
        <span className="code text-sm text-muted">{n}</span>
        <h2 className="display m-0 flex-1 text-[clamp(1.6rem,3.6vw,2.4rem)]">{title}</h2>
        <span className="code text-2xl text-muted transition-transform group-open:rotate-45" aria-hidden>+</span>
      </summary>
      <div className="pb-10 pl-0 sm:pl-12">{children}</div>
    </details>
  );
}

export default function How() {
  const { level } = useI18n();
  return (
    <div className="mx-auto max-w-4xl px-5 pt-14">
      <p className="eyebrow">How SlackLine decides</p>
      <h1 className="display mt-4 text-[clamp(2.4rem,6vw,4.4rem)]">A connection is a bet on two clocks.</h1>
      <p className="mt-5 max-w-[38rem] text-muted">Here is exactly what SlackLine weighs, and where it refuses to guess.</p>

      <div className="mt-12">
        <Section n="01" title="Slack is the time you really have" open>
          <p className="mb-4 max-w-[38rem]">Slack is the gap between Train 1 arriving and Train 2 leaving, minus the time it takes to walk between platforms, minus a safety margin when the data is old.</p>
          <p className="code mb-6 inline-block rounded-sm border border-line bg-surface px-3 py-2 text-[0.9rem]">slack = (departure − arrival) − walk − margin</p>
          <SlackExplainer />
        </Section>

        <Section n="02" title="Walking between platforms takes time">
          <p className="max-w-[38rem] text-muted">SlackLine uses an estimate that depends on whether you change on the same platform, a neighbouring one or a far one. These are rough planning numbers, not measured for your station.</p>
          <dl className="m-0 mt-6 max-w-md">
            {WALK.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-dashed border-line py-3">
                <dt>{k}</dt>
                <dd className="code m-0 font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section n="03" title="Old data needs a margin">
          <p className="mb-6 max-w-[38rem] text-muted">Fog slows down and interrupts train updates. The older the latest update, the less SlackLine trusts it.</p>
          <DataAge />
        </Section>

        <Section n="04" title="Why a connection moves between states">
          <ul className="m-0 list-none p-0">
            {ORDER.map((l) => (
              <li key={l} data-level={l} className="grid grid-cols-[1.2rem_1fr] gap-x-4 border-b border-dashed border-line py-5">
                <span className="lamp mt-2" />
                <div>
                  <div className="code font-medium tracking-[0.1em]">{level(l).word}</div>
                  <p className="mt-1 text-muted">{WHEN[l]}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-[38rem] text-muted">To avoid spamming you, SlackLine warns once and stays quiet through small changes. It only re-arms after the connection has been clearly safe for a while.</p>
        </Section>

        <Section n="05" title="What SlackLine can't do">
          <ul className="m-0 max-w-[38rem] space-y-3 pl-5 text-muted">
            <li>It can be wrong. It reads public train data that is sometimes late or missing.</li>
            <li>It doesn't show live train positions or book tickets.</li>
            <li>Alerts go by email, and only after you confirm the subscription.</li>
            <li>There are no accounts. Your trip link is the only way back to your status page.</li>
          </ul>
        </Section>
        <div className="border-t-2 border-ink" />
      </div>

      <div className="mt-12 flex flex-col gap-3 sm:flex-row">
        <Link to="/plan" className="btn btn-primary">Check my connection</Link>
        <Link to="/demo" className="btn btn-ghost">Watch the demo</Link>
      </div>
    </div>
  );
}
