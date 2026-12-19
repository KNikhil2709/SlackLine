import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { ApiError, getTrip } from "../lib/api";
import { prettyDate } from "../lib/format";
import { isLevel } from "../lib/levels";
import { forgetTrip, loadTrips, type SavedTrip } from "../lib/trips";
import type { RiskLevel } from "../lib/types";

type Row = { trip: SavedTrip; state: "loading" | "gone" | "error" | RiskLevel };

export default function MyTrips() {
  const { t, level } = useI18n();
  const loc = useLocation();
  const cancelled = (loc.state as { cancelled?: boolean } | null)?.cancelled;
  const [rows, setRows] = useState<Row[]>(() => loadTrips().map((trip) => ({ trip, state: "loading" })));

  useEffect(() => {
    let live = true;
    rows.forEach(({ trip }) => {
      getTrip(trip.tripId).then(
        (d) => live && setRows((r) => r.map((x) => (x.trip.tripId === trip.tripId ? { ...x, state: isLevel(d.risk?.level) ? d.risk.level : "UNKNOWN" } : x))),
        (e) => live && setRows((r) => r.map((x) => (x.trip.tripId === trip.tripId ? { ...x, state: e instanceof ApiError && e.status === 404 ? "gone" : "error" } : x))),
      );
    });
    return () => {
      live = false;
    };
    // run once on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remove = (id: string) => {
    forgetTrip(id);
    setRows((r) => r.filter((x) => x.trip.tripId !== id));
  };

  return (
    <div className="mx-auto max-w-4xl px-5 pt-14">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">{t("trips.title")}</h1>
          <p className="mt-3 max-w-[34rem] text-muted">{t("trips.sub")}</p>
        </div>
        <Link to="/plan" className="btn btn-primary btn-small"><Plus size={18} aria-hidden /> {t("nav.cta")}</Link>
      </div>

      {cancelled && <p role="status" className="mt-8 border-l-4 border-safe bg-surface p-4 font-medium">Trip cancelled. SlackLine has stopped watching it.</p>}

      {rows.length === 0 ? (
        <div className="mt-14 border-t-2 border-dashed border-line pt-12">
          <h2 className="display text-[2rem]">{t("trips.emptyTitle")}</h2>
          <p className="mt-3 max-w-[30rem] text-muted">{t("trips.emptyBody")}</p>
          <Link to="/plan" className="btn btn-primary mt-7">{t("nav.cta")}</Link>
        </div>
      ) : (
        <ul className="m-0 mt-10 list-none space-y-4 p-0">
          {rows.map(({ trip, state }) => {
            const [a, b] = trip.legs;
            const known = state !== "loading" && state !== "gone" && state !== "error";
            return (
              <li key={trip.tripId} className="board p-5 sm:p-6" data-level={known ? state : "UNKNOWN"}>
                <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
                  <div className="min-w-0">
                    <div className="eyebrow !text-board-muted">{prettyDate(trip.date)}</div>
                    <div className="code mt-1.5 text-[1.35rem] font-medium">{a?.from} → {a?.to} → {b?.to}</div>
                    <div className="code mt-1 text-xs text-board-muted">{a?.trainNo} · {b?.trainNo} · {trip.emailHint}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    {state === "loading" ? (
                      <span className="skeleton h-6 w-24" aria-label={t("trips.checking")} />
                    ) : known ? (
                      <span className="flex items-center gap-2.5 text-[var(--lv)]"><span className="lamp" /><span className="code font-medium tracking-[0.1em]">{level(state).word}</span></span>
                    ) : (
                      <span className="code text-sm text-board-muted">{state === "gone" ? t("trips.gone") : "Can't check now"}</span>
                    )}
                  </div>
                </div>
                <div className="board-row mt-4 flex flex-wrap gap-3 pt-4">
                  {state !== "gone" && <Link to={`/trip/${trip.tripId}`} className="btn btn-light btn-small">{t("trips.open")}</Link>}
                  <button type="button" className="btn btn-light btn-small !border-transparent !text-board-muted" onClick={() => remove(trip.tripId)}>{t("trips.remove")}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
