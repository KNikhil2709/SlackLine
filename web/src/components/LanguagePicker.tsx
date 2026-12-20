import { Languages } from "lucide-react";
import { useI18n } from "../i18n";
import { LANGUAGES } from "../i18n/languages";

export function LanguagePicker() {
  const { lang, setLang, t } = useI18n();
  return (
    <label className="relative flex h-11 items-center gap-1.5 rounded px-2 hover:bg-fog">
      <Languages size={18} aria-hidden />
      <span className="sr-only">{t("lang.choose")}</span>
      <select
        value={lang.code}
        onChange={(e) => setLang(e.target.value)}
        className="lang-select max-w-[8.5rem] cursor-pointer appearance-none bg-transparent pe-1 text-sm font-medium outline-none"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code} dir={l.rtl ? "rtl" : "ltr"}>
            {l.code === "en" ? l.native : `${l.native} · ${l.english}`}
          </option>
        ))}
      </select>
    </label>
  );
}
