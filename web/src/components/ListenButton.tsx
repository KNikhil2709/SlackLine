import { Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "../i18n";
import { en, type Key } from "../i18n/en";
import { speak, speechSupported, stopSpeaking } from "../lib/speech";

type Vars = Record<string, string | number>;
// enVars: the same values in English, for the English fallback
type Part = { key: Key; vars?: Vars; enVars?: Vars };

export function ListenButton({ parts, className = "" }: { parts: Part[]; className?: string }) {
  const { t, lang } = useI18n();
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => {
    stopSpeaking();
    setPlaying(false);
    setNote("");
  }, [lang.code]);
  if (!speechSupported()) return null;

  const fill = (s: string, vars?: Vars) =>
    vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;

  async function play() {
    if (playing) {
      stopSpeaking();
      setPlaying(false);
      return;
    }
    setNote("");
    const done = () => setPlaying(false);
    setPlaying(true);
    const local = parts.map((p) => t(p.key, p.vars)).join(" ");
    if (await speak(local, lang.voices, done)) return;
    setNote(t("listen.none"));
    const english = parts.map((p) => fill(en[p.key], p.enVars ?? p.vars)).join(" ");
    if (!(await speak(english, ["en-IN", "en-GB", "en-US", "en"], done))) done();
  }

  return (
    <div className={className}>
      <button type="button" onClick={() => void play()} aria-pressed={playing}
        className="inline-flex h-11 items-center gap-2 rounded border border-current/30 px-3 text-sm font-semibold hover:bg-white/10">
        {playing ? <Square size={16} aria-hidden /> : <Volume2 size={18} aria-hidden />}
        {playing ? t("listen.stop") : t("listen.play")}
      </button>
      {note && <p role="status" className="mt-2 text-sm opacity-80">{note}</p>}
    </div>
  );
}
