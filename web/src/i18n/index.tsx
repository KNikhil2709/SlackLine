import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { LEVELS } from "../lib/levels";
import type { RiskLevel } from "../lib/types";
import { en, type Key } from "./en";
import { hi, hiLevels } from "./hi";

type Lang = "en" | "hi";
type Ctx = {
  lang: Lang;
  toggle: () => void;
  t: (k: Key) => string;
  level: (l: RiskLevel) => { word: string; label: string; explain: string };
};

const I18n = createContext<Ctx | null>(null);
const KEY = "slackline.lang";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem(KEY) === "hi" ? "hi" : "en";
    } catch {
      return "en";
    }
  });
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const t = useCallback((k: Key): string => (lang === "hi" ? hi[k] ?? en[k] : en[k]), [lang]);
  const level = useCallback((l: RiskLevel) => (lang === "hi" ? hiLevels[l] : LEVELS[l]), [lang]);
  const value = useMemo(() => ({ lang, toggle: () => setLang((x) => (x === "en" ? "hi" : "en")), t, level }), [lang, t, level]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export function useI18n() {
  const v = useContext(I18n);
  if (!v) throw new Error("useI18n outside provider");
  return v;
}
