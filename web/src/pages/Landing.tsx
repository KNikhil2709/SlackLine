import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { DataAge } from "../components/DataAge";
import { FogScene } from "../components/FogScene";
import { SlackExplainer } from "../components/SlackExplainer";
import { useI18n } from "../i18n";
import type { Key } from "../i18n/en";

function Lamp({ level, word }: { level: string; word: string }) {
  return (
    <li className="flex items-center gap-2.5" data-level={level}>
      <span className="lamp" />
      <span className="code text-[0.78rem] tracking-[0.14em]">{word}</span>
    </li>
  );
}

const STEPS: { n: string; title: Key; body: Key }[] = [
  { n: "1", title: "land.step1", body: "land.step1b" },
  { n: "2", title: "land.step2", body: "land.step2b" },
  { n: "3", title: "land.step3", body: "land.step3b" },
];

export default function Landing() {
  const { t, level } = useI18n();
  return (
    <>
      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-[#0a1510] text-[#efe9d8]">
        <FogScene />
        {/* scrim keeps the text readable over the lit fog band */}
        <div className="absolute inset-0 md:hidden" style={{ background: "linear-gradient(to top, rgba(10,21,16,.94) 0%, rgba(10,21,16,.8) 50%, rgba(10,21,16,0) 80%)" }} aria-hidden />
        <div className="absolute inset-0 hidden md:block" style={{ background: "linear-gradient(90deg, rgba(10,21,16,.82) 0%, rgba(10,21,16,.55) 42%, rgba(10,21,16,0) 68%)" }} aria-hidden />
        <div className="relative mx-auto flex min-h-[min(86dvh,780px)] max-w-6xl flex-col justify-end px-5 pb-8 pt-24 sm:pt-32">
          <p className="eyebrow !text-[#c8d3c9]">{t("hero.eyebrow")}</p>
          <h1 className="display mt-5 max-w-[15ch] text-[clamp(2.9rem,9.2vw,6.6rem)]">{t("hero.title")}</h1>
          <p className="mt-6 max-w-[34rem] text-[1.15rem] text-[#dbe3da]">{t("hero.sub")}</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link to="/plan" className="btn btn-primary">
              {t("hero.cta")} <ArrowRight size={20} aria-hidden />
            </Link>
            <Link to="/how" className="btn btn-light">{t("hero.cta2")}</Link>
          </div>
          <ul className="m-0 mt-14 flex list-none flex-wrap gap-x-8 gap-y-3 border-t border-dashed border-[#efe9d8]/25 p-0 pt-5" aria-label={t("land.statusMeans")}>
            <Lamp level="OK" word={level("OK").word} />
            <Lamp level="AT_RISK" word={level("AT_RISK").word} />
            <Lamp level="MISSED" word={level("MISSED").word} />
            <Lamp level="UNKNOWN" word={level("UNKNOWN").word} />
          </ul>
        </div>
      </section>

      {/* THE PROBLEM */}
      <section className="mx-auto mt-24 grid max-w-6xl gap-12 px-5 lg:grid-cols-[1fr_1.15fr] lg:items-start">
        <div>
          <p className="eyebrow">{t("land.problem")}</p>
          <h2 className="display mt-4 text-[clamp(2.2rem,5vw,3.6rem)]">{t("land.problemTitle")}</h2>
          <p className="mt-6 max-w-[34rem] text-muted">
            {t("land.problemBody")}
          </p>
          <p className="mt-4 max-w-[34rem]"><strong>{t("land.dragB")}</strong>{t("land.drag")}</p>
        </div>
        <SlackExplainer />
      </section>

      {/* HOW IT WORKS: a line with three stops */}
      <section className="mx-auto mt-28 max-w-6xl px-5" aria-labelledby="how-h">
        <p className="eyebrow">{t("land.how")}</p>
        <h2 id="how-h" className="display mt-4 text-[clamp(2rem,4.4vw,3.2rem)]">{t("land.howTitle")}</h2>
        <ol className="relative m-0 mt-12 grid list-none gap-10 p-0 md:grid-cols-3 md:gap-8">
          <div className="absolute left-[19px] top-3 hidden h-px w-[calc(100%-38px)] border-t-2 border-dashed border-line md:block" aria-hidden />
          <div className="absolute bottom-3 left-[19px] top-3 w-px border-l-2 border-dashed border-line md:hidden" aria-hidden />
          {STEPS.map((s) => (
            <li key={s.n} className="relative pl-14 md:pl-0 md:pt-14">
              <span className="code absolute left-0 top-0 grid h-10 w-10 place-items-center rounded-full border-2 border-ink bg-bg text-lg font-medium">{s.n}</span>
              <h3 className="display m-0 text-[1.7rem]">{t(s.title)}</h3>
              <p className="mt-3 text-muted">{t(s.body)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* WHY FOG */}
      <section className="mt-28 bg-fog">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="eyebrow">{t("land.why")}</p>
            <h2 className="display mt-4 text-[clamp(2rem,4.4vw,3.2rem)]">{t("land.whyTitle")}</h2>
            <p className="mt-6 max-w-[34rem] text-muted">
              {t("land.whyBody")}
            </p>
          </div>
          <DataAge />
        </div>
      </section>

      {/* FEATURES: two plain rows */}
      <section className="mx-auto mt-28 grid max-w-6xl gap-16 px-5 lg:grid-cols-2">
        <div className="border-t-2 border-ink pt-6">
          <span className="code text-sm text-muted">01</span>
          <h3 className="display mt-3 text-[2rem]">{t("land.f1")}</h3>
          <p className="mt-4 text-muted">{t("land.f1b")}</p>
        </div>
        <div className="border-t-2 border-ink pt-6">
          <span className="code text-sm text-muted">02</span>
          <h3 className="display mt-3 text-[2rem]">{t("land.f2")}</h3>
          <p className="mt-4 text-muted">{t("land.f2b")}</p>
          <figure className="m-0 mt-6 rounded-sm border border-line bg-surface p-5">
            <figcaption className="eyebrow mb-3">{t("land.example")}</figcaption>
            <div className="code text-[0.86rem] font-medium">{t("land.exSubject")}</div>
            <p className="mt-3 text-[0.95rem]">{t("land.exBody")}</p>
            <p className="mt-3 text-[0.95rem]">{t("land.exNext")}</p>
          </figure>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <div className="board flex flex-col items-start gap-8 p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="eyebrow !text-board-muted">{t("hero.philosophy")}</p>
            <h2 className="display mt-3 max-w-[18ch] text-[clamp(2.2rem,5vw,3.6rem)]">{t("land.final")}</h2>
          </div>
          <Link to="/plan" className="btn btn-primary shrink-0">
            {t("nav.cta")} <ArrowRight size={20} aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}
