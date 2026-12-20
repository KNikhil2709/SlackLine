import { RefreshCw, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { JourneyTimeline } from "../components/JourneyTimeline";
import { StatusBoard } from "../components/StatusBoard";
import { useI18n } from "../i18n";
import { ApiError, cancelTrip, getTrip } from "../lib/api";
import { istTimeSec, prettyDate } from "../lib/format";
import { isLevel } from "../lib/levels";
import { forgetTrip } from "../lib/trips";
import type { TripView } from "../lib/types";

const REFRESH_MS = 45_000;

function Skeleton() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-14" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-4 w-40" />
      <div className="skeleton mt-4 h-12 w-[min(28rem,90%)]" />
      <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="skeleton h-[26rem]" />
        <div className="skeleton h-[26rem]" />
      </div>
    </div>
  );
}

function Notice({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-20">
      <XCircle aria-hidden size={40} strokeWidth={1.4} className="text-muted" />
      <h1 className="display mt-5 text-[clamp(2rem,5vw,3rem)]">{title}</h1>
      <p className="mt-4 text-muted">{body}</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">{children}</div>
    </div>
  );
}

export default function TripStatus() {
  const { id = "" } = useParams();
  const { t, level: lv } = useI18n();
  const nav = useNavigate();
  const [trip, setTrip] = useState<TripView | null>(null);
  const [problem, setProblem] = useState<"none" | "notfound" | "network">("none");
  const [checked, setChecked] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [askCancel, setAskCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const alive = useRef(true);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await getTrip(id);
      if (!alive.current) return;
      setTrip(data);
      setProblem("none");
      setChecked(new Date());
    } catch (e) {
      if (!alive.current) return;
      if (e instanceof ApiError && e.status === 404) {
        setTrip(null);
        setProblem("notfound");
      } else if (!trip) {
        setProblem("network"); // keep showing the last good data if we already have some
      }
    } finally {
      if (alive.current) setRefreshing(false);
    }
  }, [id, trip]);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (problem === "notfound") return;
    const tick = () => document.visibilityState === "visible" && void load();
    const timer = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load, problem]);

  async function doCancel() {
    setCancelling(true);
    setCancelError(null);
    try {
      await cancelTrip(id);
      forgetTrip(id);
      nav("/trips", { state: { cancelled: true } });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        forgetTrip(id);
        nav("/trips", { state: { cancelled: true } });
        return;
      }
      setCancelError("Couldn't cancel right now. Your trip is still active. Try again.");
      setCancelling(false);
    }
  }

  if (problem === "notfound")
    return (
      <Notice title={t("status.notFound")} body={t("status.notFoundBody")}>
        <Link to="/plan" className="btn btn-primary">{t("nav.cta")}</Link>
        <Link to="/trips" className="btn btn-ghost">{t("nav.trips")}</Link>
      </Notice>
    );
  if (!trip && problem === "network")
    return (
      <Notice title={t("status.error")} body={t("status.errorBody")}>
        <button type="button" className="btn btn-primary" onClick={() => void load()}>{t("status.retry")}</button>
      </Notice>
    );
  if (!trip) return <Skeleton />;

  const level = isLevel(trip.risk?.level) ? trip.risk.level : "UNKNOWN";
  const [a, b] = trip.legs;
  const route = a && b ? `${a.from} → ${a.to} → ${b.to}` : "";

  return (
    <div className="mx-auto max-w-6xl px-5 pt-12" data-level={level}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">{prettyDate(trip.date)} · India time</p>
          <h1 className="code mt-3 text-[clamp(1.5rem,4.6vw,2.4rem)] font-medium">{route}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => void load()} disabled={refreshing}>
            <RefreshCw size={18} aria-hidden className={refreshing ? "animate-spin" : ""} />
            {refreshing ? t("status.refreshing") : t("status.refresh")}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setAskCancel(true)}>{t("status.cancel")}</button>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        <StatusBoard
          level={level}
          slack={trip.risk.slackMinutes ?? null}
          next={trip.risk.nextService ?? null}
          meta={checked ? `${t("status.checked")} ${istTimeSec(checked)} IST` : null}
          footer={
            <div className="board-row mt-6 flex items-center gap-3 pt-4 text-board-muted">
              <svg width="22" height="22" viewBox="0 0 36 36" aria-hidden="true">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--board-line)" strokeWidth="3" />
                <circle key={checked?.getTime()} className="countdown-ring" cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="100" pathLength="100" />
              </svg>
              <span className="code text-xs">{t("status.auto")}</span>
            </div>
          }
        />

        <aside className="space-y-8" aria-label="Journey details">
          <div className="rounded-md border border-line bg-surface p-6">
            <div className="eyebrow mb-5">{t("status.journey")}</div>
            <JourneyTimeline legs={trip.legs} level={level} />
          </div>
          <details className="group rounded-md border border-line bg-surface p-5">
            <summary className="cursor-pointer text-[1.02rem] font-semibold">{t("status.why")}</summary>
            <p className="mt-3 text-muted">{lv(level).explain}</p>
            <p className="mt-3 text-muted">SlackLine compares when train 1 is expected at the change station with when train 2 leaves, then subtracts platform walking time and a safety margin when the data is old.</p>
            <Link to="/how" className="mt-3 inline-block font-semibold">How it works →</Link>
          </details>
        </aside>
      </div>

      <p className="mt-10 max-w-[44rem] text-sm text-muted">
        Train data can be late or wrong. "{lv(level).label}" is a warning based on the latest reading, not a promise. Trip <span className="code break-all">{trip.tripId}</span>
      </p>

      <ConfirmDialog
        open={askCancel}
        title={t("status.cancelTitle")}
        body={t("status.cancelBody")}
        confirmLabel={cancelling ? t("status.cancelling") : t("status.cancelConfirm")}
        keepLabel={t("status.cancelKeep")}
        busy={cancelling}
        error={cancelError}
        onConfirm={() => void doCancel()}
        onClose={() => !cancelling && setAskCancel(false)}
      />
    </div>
  );
}
