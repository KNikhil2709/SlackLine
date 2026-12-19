import { useId } from "react";
import { STATION_OPTIONS, stationName } from "../lib/stations";

type Props = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  error?: string;
  placeholder?: string;
};

export function StationField({ label, value, onChange, onBlur, error, placeholder }: Props) {
  const id = useId();
  const name = stationName(value);
  const unknown = !error && value.trim().length >= 2 && !name;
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
        {error ? <p className="field-error">{error}</p> : name ? <p className="field-hint">{name}</p> : unknown ? <p className="field-hint">Not in our suggestions. Double-check the code.</p> : null}
      </div>
    </div>
  );
}
