import { ArrowRight, Inbox, MailCheck, Route } from "lucide-react";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { JourneyTimeline } from "../components/JourneyTimeline";
import { StationField } from "../components/StationField";
import { useI18n } from "../i18n";
import type { Key } from "../i18n/en";
import { ApiError, createTrip } from "../lib/api";
import { prettyDate, todayIST } from "../lib/format";
import { maskEmail, rememberTrip } from "../lib/trips";
import type { CreateTripResult } from "../lib/types";
import { toPayload, validateForm, type FormErrors, type FormValues } from "../lib/validate";

const EMPTY: FormValues = { email: "", date: todayIST(), train1: "", from1: "", to1: "", train2: "", to2: "" };

function Confirm({ email, result }: { email: string; result: CreateTripResult }) {
  const { t } = useI18n();
  // An address AWS has already verified needs no confirmation step
  const needsConfirm = result.confirmEmailRequired !== false;
  const steps = [
    ...(needsConfirm ? [
      { icon: Inbox, title: t("confirm.s1"), body: t("confirm.s1b") },
      { icon: MailCheck, title: t("confirm.s2"), body: t("confirm.s2b") },
    ] : []),
    { icon: Route, title: t("confirm.s3"), body: t("confirm.s3b") },
  ];
  return (
    <div className="mx-auto max-w-3xl px-5 pt-14">
      <p className="eyebrow">{t("plan.saved")}</p>
      <h1 className="display mt-4 text-[clamp(2.2rem,6vw,4rem)]">{needsConfirm ? t("confirm.title") : t("confirm.titleReady")}</h1>
      <p className="mt-5 text-lg">
        {needsConfirm ? (
          <>We sent a confirmation request to <strong className="code break-all text-[1.02rem]">{email}</strong>. {t("confirm.lead")}</>
        ) : (
          <>{t("confirm.leadReady")} <strong className="code break-all text-[1.02rem]">{email}</strong>.</>
        )}
      </p>

      {!result.emailSubscribed && (
        <p role="alert" className="mt-6 border-l-4 border-signal-red bg-surface p-4 font-medium">{t("confirm.failed")}</p>
      )}

      <ol className="m-0 mt-10 list-none space-y-0 p-0">
        {steps.map((s, i) => (
          <li key={i} className="grid grid-cols-[44px_1fr] gap-x-5 border-t border-dashed border-line py-6 first:border-t-0">
            <span className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink"><s.icon size={20} aria-hidden /></span>
            <div>
              <h2 className="m-0 text-[1.25rem] font-semibold">{i + 1}. {s.title}</h2>
              <p className="mt-1 text-muted">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link to={`/trip/${result.tripId}`} className="btn btn-primary">{t("confirm.open")} <ArrowRight size={20} aria-hidden /></Link>
        <Link to="/trips" className="btn btn-ghost">{t("nav.trips")}</Link>
      </div>
    </div>
  );
}

export default function Plan() {
  const { t, lang } = useI18n();
  const [v, setV] = useState<FormValues>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<keyof FormValues, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [done, setDone] = useState<{ email: string; result: CreateTripResult } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const errors = useMemo(() => validateForm(v), [v]);
  const shown: FormErrors = {};
  (Object.keys(errors) as (keyof FormValues)[]).forEach((k) => {
    if (submitted || touched[k]) shown[k] = errors[k];
  });

  const set = (k: keyof FormValues) => (val: string) => setV((s) => ({ ...s, [k]: val }));
  const blur = (k: keyof FormValues) => () => setTouched((s) => ({ ...s, [k]: true }));
  const digits = (val: string) => val.replace(/\D/g, "").slice(0, 5);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setApiError(null);
    const first = (Object.keys(errors) as (keyof FormValues)[])[0];
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"], [data-field="${first}"] input`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const payload = toPayload(v);
      const result = await createTrip(payload);
      rememberTrip({ tripId: result.tripId, date: payload.date, legs: payload.legs, emailHint: maskEmail(payload.email), createdAt: new Date().toISOString() });
      setDone({ email: payload.email, result });
    } catch (err) {
      setApiError(
        err instanceof ApiError && err.status === 0
          ? t("plan.errNet")
          : err instanceof ApiError
            ? err.message
            : t("plan.errAny"),
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) return <Confirm email={done.email} result={done.result} />;

  const previewLegs = [
    { trainNo: v.train1 || "·····", from: v.from1 || "···", to: v.to1 || "···" },
    { trainNo: v.train2 || "·····", from: v.to1 || "···", to: v.to2 || "···" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-5 pt-14">
      <p className="eyebrow">{t("plan.step")}</p>
      <h1 className="display mt-4 text-[clamp(2.4rem,6vw,4.2rem)]">{t("plan.title")}</h1>
      <p className="mt-4 max-w-[36rem] text-muted">{t("plan.sub")}</p>

      <div className="mt-12 grid gap-14 lg:grid-cols-[1.35fr_1fr]">
        <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-10">
          <fieldset className="grid gap-6 border-0 p-0 sm:grid-cols-2">
            <legend className="sr-only">{t("plan.legend")}</legend>
            <div>
              <label htmlFor="email" className="field-label">{t("plan.email")}</label>
              <input id="email" name="email" type="email" inputMode="email" autoComplete="email" className="field" value={v.email}
                onChange={(e) => set("email")(e.target.value)} onBlur={blur("email")} aria-invalid={shown.email ? true : undefined} aria-describedby="email-msg" />
              <div id="email-msg">{shown.email ? <p className="field-error">{t(shown.email as Key)}</p> : <p className="field-hint">{t("plan.emailHint")}</p>}</div>
            </div>
            <div>
              <label htmlFor="date" className="field-label">{t("plan.date")}</label>
              <input id="date" name="date" type="date" min={todayIST()} className="field" value={v.date}
                onChange={(e) => set("date")(e.target.value)} onBlur={blur("date")} aria-invalid={shown.date ? true : undefined} aria-describedby="date-msg" />
              <div id="date-msg">{shown.date ? <p className="field-error">{t(shown.date as Key)}</p> : v.date ? <p className="field-hint">{t("plan.indiaTime", { date: prettyDate(v.date, lang.code) })}</p> : null}</div>
            </div>
          </fieldset>

          {/* Train 1 */}
          <fieldset className="border-0 p-0">
            <legend className="mb-4 flex items-center gap-3 p-0"><span className="code rounded-sm bg-board px-2.5 py-1 text-sm text-board-ink">{t("plan.leg1")}</span></legend>
            <div className="grid gap-6 sm:grid-cols-3">
              <div>
                <label htmlFor="train1" className="field-label">{t("plan.train")}</label>
                <input id="train1" name="train1" className="field code" inputMode="numeric" autoComplete="off" placeholder="12951" value={v.train1}
                  onChange={(e) => set("train1")(digits(e.target.value))} onBlur={blur("train1")} aria-invalid={shown.train1 ? true : undefined} aria-describedby="train1-msg" />
                <div id="train1-msg">{shown.train1 && <p className="field-error">{t(shown.train1 as Key)}</p>}</div>
              </div>
              <div data-field="from1"><StationField label={t("plan.from")} placeholder="MMCT" value={v.from1} onChange={set("from1")} onBlur={blur("from1")} error={shown.from1} /></div>
              <div data-field="to1"><StationField label={t("plan.to")} placeholder="NDLS" value={v.to1} onChange={set("to1")} onBlur={blur("to1")} error={shown.to1} /></div>
            </div>
          </fieldset>

          {/* the join */}
          <div className="flex items-center gap-4" aria-live="polite">
            <div className="h-px flex-1 border-t-2 border-dashed border-line" />
            <div className="code text-center text-sm">
              <span className="eyebrow block">{t("plan.transfer")}</span>
              <span className="text-lg font-medium">{v.to1 || "···"}</span>
            </div>
            <div className="h-px flex-1 border-t-2 border-dashed border-line" />
          </div>

          {/* Train 2 */}
          <fieldset className="border-0 p-0">
            <legend className="mb-4 flex items-center gap-3 p-0"><span className="code rounded-sm bg-board px-2.5 py-1 text-sm text-board-ink">{t("plan.leg2")}</span></legend>
            <div className="grid gap-6 sm:grid-cols-3">
              <div>
                <label htmlFor="train2" className="field-label">{t("plan.train")}</label>
                <input id="train2" name="train2" className="field code" inputMode="numeric" autoComplete="off" placeholder="12004" value={v.train2}
                  onChange={(e) => set("train2")(digits(e.target.value))} onBlur={blur("train2")} aria-invalid={shown.train2 ? true : undefined} aria-describedby="train2-msg" />
                <div id="train2-msg">{shown.train2 && <p className="field-error">{t(shown.train2 as Key)}</p>}</div>
              </div>
              <div>
                <span className="field-label">{t("plan.from")}</span>
                <div className="field code flex items-center opacity-80" aria-label={`Boards at ${v.to1 || "the change station"}`}>{v.to1 || "···"}</div>
                <p className="field-hint">{t("plan.sameAs")}</p>
              </div>
              <div data-field="to2"><StationField label={t("plan.to")} placeholder="LKO" value={v.to2} onChange={set("to2")} onBlur={blur("to2")} error={shown.to2} /></div>
            </div>
          </fieldset>

          {apiError && <p role="alert" className="border-l-4 border-signal-red bg-surface p-4 font-medium">{apiError}</p>}

          <div className="flex flex-col items-start gap-3">
            <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={busy}>
              {busy ? t("plan.submitting") : t("plan.submit")} {!busy && <ArrowRight size={20} aria-hidden />}
            </button>
            <p className="field-hint max-w-[30rem]">{t("plan.codeHint")}. Station names appear once you type a known code.</p>
          </div>
        </form>

        <aside className="lg:sticky lg:top-8 lg:self-start" aria-label={t("plan.preview")}>
          <div className="rounded-md border border-line bg-surface p-6">
            <div className="eyebrow mb-5">{t("status.journey")}{v.date ? ` · ${prettyDate(v.date, lang.code)}` : ""}</div>
            <JourneyTimeline legs={previewLegs} />
            <p className="mt-5 border-t border-dashed border-line pt-4 text-sm text-muted">{t("plan.watches")} <span className="code">{v.to1 || "···"}</span>{t("plan.watches2")}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
