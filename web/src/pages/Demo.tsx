import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { JourneyTimeline } from "../components/JourneyTimeline";
import { StatusBoard } from "../components/StatusBoard";
import { useI18n } from "../i18n";
import { DEMO_DEPARTURE, DEMO_FRAMES, DEMO_LEGS } from "../lib/demoScript";

export default function Demo() {
  const { t } = useI18n();
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const f = DEMO_FRAMES[i];
  const last = i === DEMO_FRAMES.length - 1;

  useEffect(() => {
    if (!playing) return;
    if (last) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setI((x) => x + 1), 2800);
    return () => clearTimeout(id);
  }, [playing, i, last]);

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10">
      {/* Unmissable: this is never live data */}
      <div role="note" className="hatch flex flex-wrap items-center justify-between gap-2 border-2 border-dashed border-[var(--amber)] px-4 py-3 text-[var(--amber)]">
        <strong className="code tracking-[0.14em]">{t("demo.badge")}</strong>
        <span className="text-sm text-ink">Scripted fog scenario. Real trips use live data.</span>
      </div>

      <h1 className="display mt-10 text-[clamp(2.4rem,6vw,4.2rem)]">{t("demo.title")}</h1>
      <p className="mt-3 text-muted">{t("demo.sub")}</p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        <div>
          <StatusBoard
            demo
            level={f.level}
            slack={f.slack}
            next={f.next}
            meta={`${t("demo.time")} ${f.clock}`}
            footer={
              <div className="board-row mt-6 grid gap-1 pt-4 text-sm text-board-muted">
                <div className="code">TRAIN 1 ETA {f.eta} · connection leaves {DEMO_DEPARTURE}</div>
                <div className="code">DATA: {f.feed}</div>
              </div>
            }
          />
          <p className="mt-6 min-h-[3.2rem] max-w-[40rem] text-[1.08rem]" aria-live="polite">{f.story}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary btn-small" onClick={() => { if (last) setI(0); setPlaying((p) => !p); }}>
              {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />} {playing ? t("demo.pause") : t("demo.play")}
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => { setPlaying(false); setI(0); }}>
              <RotateCcw size={18} aria-hidden /> {t("demo.restart")}
            </button>
          </div>

          <div className="mt-6">
            <label htmlFor="scrub" className="field-label flex justify-between"><span>{t("demo.time")}</span><span className="code">{f.clock}</span></label>
            <input id="scrub" type="range" min={0} max={DEMO_FRAMES.length - 1} value={i} onChange={(e) => { setPlaying(false); setI(Number(e.target.value)); }} aria-valuetext={`${f.clock}, ${f.level}`} />
            <div className="code flex justify-between text-[0.68rem] text-muted">
              <span>{DEMO_FRAMES[0].clock}</span><span>{DEMO_FRAMES[DEMO_FRAMES.length - 1].clock}</span>
            </div>
          </div>
        </div>

        <div className="rounded-md border border-line bg-surface p-6">
          <div className="eyebrow mb-5">Example journey</div>
          <JourneyTimeline legs={DEMO_LEGS} level={f.level} />
        </div>
      </div>
    </div>
  );
}
