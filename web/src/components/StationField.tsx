import { Keyboard, Search } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useI18n } from "../i18n";
import type { Key } from "../i18n/en";
import { keyboardFor } from "../lib/keyboards";
import { nativeName, searchStations } from "../lib/stationNames";
import { STATION_OPTIONS, STATIONS, stationName } from "../lib/stations";
import { IndicKeyboard } from "./IndicKeyboard";

type Props = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  error?: string;
  placeholder?: string;
};

export function StationField({ label, value, onChange, onBlur, error, placeholder }: Props) {
  const { t, lang } = useI18n();
  const id = useId();
  const [query, setQuery] = useState("");
  const [kbOpen, setKbOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const name = stationName(value);
  const local = value ? nativeName(value, lang.script) : undefined;
  const unknown = !error && value.trim().length >= 2 && !name;
  const hits = searchStations(query, STATIONS);
  const hasKeyboard = keyboardFor(lang.script) !== null;

  const pick = (code: string) => {
    onChange(code);
    setQuery("");
    setKbOpen(false);
  };
  const type = (ch: string) => {
    setQuery((q) => q + ch);
    searchRef.current?.focus();
  };

  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <input
        id={id}
        className="field code"
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5))}
        onBlur={onBlur}
        list={`${id}-list`}
        placeholder={placeholder}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        inputMode="text"
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-msg`}
      />
      <datalist id={`${id}-list`}>
        {STATION_OPTIONS.map((s) => (
          <option key={s.code} value={s.code}>{s.name}</option>
        ))}
      </datalist>
      <div id={`${id}-msg`}>
        {error ? <p className="field-error">{t(error as Key)}</p>
          : name ? <p className="field-hint">{name}{local && local !== name ? ` · ${local}` : ""}</p>
          : unknown ? <p className="field-hint">{t("station.unknown")}</p> : null}
      </div>

      <div className="mt-2 flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search size={16} aria-hidden className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 opacity-60" />
          <input
            ref={searchRef}
            type="search"
            className="field !h-10 !ps-8 text-[0.95rem]"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("station.search")}
            aria-label={`${label}: ${t("station.search")}`}
            lang={lang.code}
            dir="auto"
            autoComplete="off"
          />
        </div>
        {hasKeyboard && (
          <button type="button" onClick={() => setKbOpen((o) => !o)} aria-expanded={kbOpen}
            aria-label={kbOpen ? t("kb.close") : t("kb.open")}
            className="grid h-10 w-10 place-items-center rounded border border-line hover:bg-fog">
            <Keyboard size={18} aria-hidden />
          </button>
        )}
      </div>
      {hits.length > 0 && (
        <ul className="m-0 mt-1.5 flex list-none flex-wrap gap-1.5 p-0">
          {hits.map((code) => (
            <li key={code}>
              <button type="button" onClick={() => pick(code)}
                className="rounded border border-line bg-surface px-2.5 py-1 text-sm hover:bg-fog">
                <span className="code font-medium">{code}</span>{" "}
                <span>{nativeName(code, lang.script) ?? STATIONS[code]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {kbOpen && (
        <IndicKeyboard onKey={type} onDelete={() => setQuery((q) => [...q].slice(0, -1).join(""))} onClose={() => setKbOpen(false)} />
      )}
    </div>
  );
}
