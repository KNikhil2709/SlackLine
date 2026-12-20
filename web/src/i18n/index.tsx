import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { RiskLevel } from "../lib/types";
import { en, type Key } from "./en";
import { byCode, DEFAULT_LANG, LANGUAGES, type Language } from "./languages";

export type Strings = Partial<Record<Key, string>>;
type Vars = Record<string, string | number>;
type Ctx = {
  lang: Language;
  setLang: (code: string) => void;
  t: (k: Key, vars?: Vars) => string;
  level: (l: RiskLevel) => { word: string; label: string; explain: string };
};

const loaders = import.meta.glob<{ default: Strings }>("./locales/*.ts");
const I18n = createContext<Ctx | null>(null);
const KEY = "slackline.lang";

function initialLang(): string {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  return DEFAULT_LANG;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [code, setCode] = useState(initialLang);
  const [strings, setStrings] = useState<Strings>({});
  const lang = byCode(code);

  useEffect(() => {
    let live = true;
    const load = loaders[`./locales/${code}.ts`];
    if (!load) setStrings({});
    else void load().then((m) => live && setStrings(m.default)).catch(() => live && setStrings({}));
    document.documentElement.lang = code;
    document.documentElement.dir = lang.rtl ? "rtl" : "ltr";
    document.documentElement.dataset.script = lang.script;
    try {
      localStorage.setItem(KEY, code);
    } catch {
      /* ignore */
    }
    return () => {
      live = false;
    };
  }, [code, lang.rtl, lang.script]);

  // Missing translations fall back to English
  const t = useCallback((k: Key, vars?: Vars) => {
    const s = strings[k] ?? en[k];
    return vars ? s.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : s;
  }, [strings]);
  const level = useCallback((l: RiskLevel) => ({
    word: t(`lvl.${l}.word` as Key), label: t(`lvl.${l}.label` as Key), explain: t(`lvl.${l}.explain` as Key),
  }), [t]);
  const value = useMemo(() => ({ lang, setLang: setCode, t, level }), [lang, t, level]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export function useI18n() {
  const v = useContext(I18n);
  if (!v) throw new Error("useI18n outside provider");
  return v;
}
