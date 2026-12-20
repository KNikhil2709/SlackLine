import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { DataAge } from "../components/DataAge";
import { FogScene } from "../components/FogScene";
import { SlackExplainer } from "../components/SlackExplainer";
import { useI18n } from "../i18n";

function Lamp({ level, word }: { level: string; word: string }) {
  return (
    <li className="flex items-center gap-2.5" data-level={level}>
      <span className="lamp" />
      <span className="code text-[0.78rem] tracking-[0.14em]">{word}</span>
    </li>
  );
}

const STEPS = [
  { n: "1", title: "Enter your journey", body: "Both trains, the date, and where you change. Takes about a minute." },
  { n: "2", title: "SlackLine watches the change", body: "It keeps checking train 1's arrival and train 2's departure, and works out how much time you really have." },
  { n: "3", title: "You hear before it's too late", body: "If the connection becomes risky, you get one email with the next train you can take." },
];

export default function Landing() {
  const { t } = useI18n();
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
          <ul className="m-0 mt-14 flex list-none flex-wrap gap-x-8 gap-y-3 border-t border-dashed border-[#efe9d8]/25 p-0 pt-5" aria-label="What each status means">
            <Lamp level="OK" word="SAFE" />
            <Lamp level="AT_RISK" word="AT RISK" />
            <Lamp level="MISSED" word="MISSED" />
            <Lamp level="UNKNOWN" word="UNKNOWN" />
          </ul>
        </div>
      </section>

      {/* THE PROBLEM */}
      <section className="mx-auto mt-24 grid max-w-6xl gap-12 px-5 lg:grid-cols-[1fr_1.15fr] lg:items-start">
        <div>
          <p className="eyebrow">The problem</p>
          <h2 className="display mt-4 text-[clamp(2.2rem,5vw,3.6rem)]">Fog doesn't just delay one train. It decides whether the next one is still there.</h2>
          <p className="mt-6 max-w-[34rem] text-muted">
            Changing trains looks simple on a ticket: arrive at 18:14, leave at 18:30. But the platform change takes time, and in winter the first train's arrival keeps sliding. Most people only learn the connection is gone when they're already standing on the platform.
          </p>
          <p className="mt-4 max-w-[34rem]"><strong>Drag the delay</strong> and see how quickly sixteen minutes disappears.</p>
        </div>
        <SlackExplainer />
      </section>

      {/* HOW IT WORKS: a line with three stops */}
      <section className="mx-auto mt-28 max-w-6xl px-5" aria-labelledby="how-h">
        <p className="eyebrow">How it works</p>
        <h2 id="how-h" className="display mt-4 text-[clamp(2rem,4.4vw,3.2rem)]">Three stops, nothing to install.</h2>
        <ol className="relative m-0 mt-12 grid list-none gap-10 p-0 md:grid-cols-3 md:gap-8">
          <div className="absolute left-[19px] top-3 hidden h-px w-[calc(100%-38px)] border-t-2 border-dashed border-line md:block" aria-hidden />
          <div className="absolute bottom-3 left-[19px] top-3 w-px border-l-2 border-dashed border-line md:hidden" aria-hidden />
          {STEPS.map((s) => (
            <li key={s.n} className="relative pl-14 md:pl-0 md:pt-14">
              <span className="code absolute left-0 top-0 grid h-10 w-10 place-items-center rounded-full border-2 border-ink bg-bg text-lg font-medium">{s.n}</span>
              <h3 className="display m-0 text-[1.7rem]">{s.title}</h3>
              <p className="mt-3 text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* WHY FOG */}
      <section className="mt-28 bg-fog">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="eyebrow">Why fog makes it unpredictable</p>
            <h2 className="display mt-4 text-[clamp(2rem,4.4vw,3.2rem)]">An old estimate is a guess. SlackLine treats it like one.</h2>
            <p className="mt-6 max-w-[34rem] text-muted">
              In fog, update feeds slow down, time out and repeat themselves. So SlackLine doesn't only look at the estimate. It looks at how old it is, and adds a safety margin as the data ages. If the data is too old, it says it doesn't know, instead of pretending you're safe.
            </p>
          </div>
          <DataAge />
        </div>
      </section>

      {/* FEATURES: two plain rows */}
      <section className="mx-auto mt-28 grid max-w-6xl gap-16 px-5 lg:grid-cols-2">
        <div className="border-t-2 border-ink pt-6">
          <span className="code text-sm text-muted">01</span>
          <h3 className="display mt-3 text-[2rem]">Monitoring without watching</h3>
          <p className="mt-4 text-muted">Once you set up a trip, SlackLine keeps checking by itself, more often as the change gets closer, and stops when your journey is done. You can put your phone away.</p>
        </div>
        <div className="border-t-2 border-ink pt-6">
          <span className="code text-sm text-muted">02</span>
          <h3 className="display mt-3 text-[2rem]">An alert that gives you options</h3>
          <p className="mt-4 text-muted">The email doesn't just say you're late. It names the next train you can reasonably catch, so you can decide what to do while you're still on the move.</p>
          <figure className="m-0 mt-6 rounded-sm border border-line bg-surface p-5">
            <figcaption className="eyebrow mb-3">Example alert</figcaption>
            <div className="code text-[0.86rem] font-medium">SlackLine: connection at risk, train 12004</div>
            <p className="mt-3 text-[0.95rem]">Your connection (train 12004, NDLS → LKO) is at risk. Time to spare after walking: 4 min.</p>
            <p className="mt-3 text-[0.95rem]">Next option: train 12230, leaving at 6:45 pm IST.</p>
          </figure>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <div className="board flex flex-col items-start gap-8 p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="eyebrow !text-board-muted">{t("hero.philosophy")}</p>
            <h2 className="display mt-3 max-w-[18ch] text-[clamp(2.2rem,5vw,3.6rem)]">Know your options before the platform announces them.</h2>
          </div>
          <Link to="/plan" className="btn btn-primary shrink-0">
            {t("nav.cta")} <ArrowRight size={20} aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}
