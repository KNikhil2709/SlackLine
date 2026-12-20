import { Delete, X } from "lucide-react";
import { useI18n } from "../i18n";
import { keyboardFor, showKey } from "../lib/keyboards";

type Props = { onKey: (ch: string) => void; onDelete: () => void; onClose: () => void };

export function IndicKeyboard({ onKey, onDelete, onClose }: Props) {
  const { lang, t } = useI18n();
  const rows = keyboardFor(lang.script);
  if (!rows) return null;
  const key = "grid h-10 min-w-10 place-items-center rounded border border-line bg-surface px-2 text-lg hover:bg-fog active:translate-y-px";
  return (
    <div className="kb-sheet border-t border-line bg-bg p-3" lang={lang.code} dir={lang.rtl ? "rtl" : "ltr"} role="group" aria-label={t("kb.open")}>
      {rows.map((r) => (
        <div key={r.label} className="mx-auto mb-1.5 flex max-w-4xl flex-wrap justify-center gap-1">
          {r.keys.map((k) => (
            <button key={k} type="button" className={key} onMouseDown={(e) => e.preventDefault()} onClick={() => onKey(k)}>{showKey(k)}</button>
          ))}
        </div>
      ))}
      <div className="mx-auto flex max-w-4xl gap-1">
        <button type="button" className={`${key} flex-1 text-sm`} onMouseDown={(e) => e.preventDefault()} onClick={() => onKey(" ")}>{t("kb.space")}</button>
        <button type="button" className={key} aria-label={t("kb.del")} onMouseDown={(e) => e.preventDefault()} onClick={onDelete}><Delete size={18} /></button>
        <button type="button" className={key} aria-label={t("kb.close")} onClick={onClose}><X size={18} /></button>
      </div>
    </div>
  );
}
