import { ChevronDown, ExternalLink, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";
import { NWS_SNAPSHOT, alertsStatus, type Alert, type AlertsStatus } from "@/data/pr/current";
import { prTime } from "@/data/pr/currentModel";
import { LIVE_ROUTES, isNwsSnapshot } from "@/data/pr/liveData";
import type { Locale } from "@/i18n/locale";
import { NOW_MESSAGES } from "@/i18n/messages/now";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { NWS_SAN_JUAN, alertEventName, alertWhere } from "./alert-text";
import { useLiveSnapshot, useNow } from "./live";

const ORDER: Alert["severity"][] = ["Extreme", "Severe", "Moderate", "Minor", "Unknown"];

/**
 * NWS alerts as one compact, collapsible strip. Its height is reserved
 * (52px) while the live copy is checked, so nothing below moves when it
 * arrives. A stale copy says it cannot confirm; it never reads as "no alerts".
 */
export function AlertStrip({ locale }: { locale: Locale }) {
  const { snapshot, settled } = useLiveSnapshot(NWS_SNAPSHOT, LIVE_ROUTES.nws, isNwsSnapshot);
  const now = useNow();
  const status = settled && now ? alertsStatus(snapshot, now) : null;
  return <AlertStripView locale={locale} status={status} hasCopy={Boolean(snapshot.retrievedAt)} />;
}

/**
 * The strip for one known state: null while the copy is checked, then the
 * alerts status (ACTIVE, NONE or UNCONFIRMED) from the usual freshness rules.
 */
export function AlertStripView({
  locale,
  status,
  hasCopy,
  initialOpen = false,
}: {
  locale: Locale;
  status: AlertsStatus | null;
  hasCopy: boolean;
  initialOpen?: boolean;
}) {
  const t = V2_MESSAGES[locale].alerts;
  const severityWord = NOW_MESSAGES[locale].alerts.severity;
  const [open, setOpen] = useState(initialOpen);
  const id = useId();
  const active = status?.kind === "ACTIVE" ? status.alerts : [];
  const highest = ORDER.find((s) => active.some((a) => a.severity === s));
  const serious = highest === "Extreme" || highest === "Severe";

  let line: string;
  if (!status) line = t.checking;
  else if (status.kind === "UNCONFIRMED") line = hasCopy ? t.unconfirmed : t.noCopy;
  else if (status.kind === "NONE") line = t.none;
  else line = t.active(active.length, severityWord[highest ?? "Unknown"]);

  const tone = !status
    ? "border-card-line bg-card text-ink-3"
    : status.kind === "ACTIVE"
      ? serious
        ? "border-coral/40 bg-[#FFF1F3] text-ink"
        : "border-amber/40 bg-[#FFF8EB] text-ink"
      : status.kind === "UNCONFIRMED"
        ? "border-line bg-card text-ink-2"
        : "border-card-line bg-card text-ink-2";

  return (
    <section aria-label={t.region} className="min-h-[52px]">
      <div className={`flex min-h-[52px] items-center gap-3 rounded-2xl border px-4 ${tone}`}>
        <span
          aria-hidden="true"
          className={`flex size-7 shrink-0 items-center justify-center rounded-full ${status?.kind === "ACTIVE" ? (serious ? "bg-coral text-white" : "bg-amber text-ink") : "bg-chip text-ink-3"}`}
        >
          <TriangleAlert className="size-4" />
        </span>
        {/* One row in every state: up to two 18px lines fit the reserved 52px, so the
            strip keeps its height when the live check settles (no layout shift). */}
        <p className="min-w-0 flex-1 py-2 text-[14px] leading-[18px] font-semibold" role="status">
          {line}
        </p>
        {status?.kind === "UNCONFIRMED" && (
          <a
            href={NWS_SAN_JUAN}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 shrink-0 items-center gap-1 text-[13px] font-bold text-blue"
          >
            {t.officialShort}
            <span className="sr-only"> — {t.officialName}</span>
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        )}
        {active.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            onClick={() => setOpen((value) => !value)}
            className="flex min-h-11 shrink-0 items-center gap-1 text-[13px] font-bold text-blue"
          >
            {open ? t.hide : t.show}
            <ChevronDown className={`size-4 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        )}
      </div>
      <div id={`${id}-list`} hidden={!open}>
        {open && (
          <ul className="mt-2 flex flex-col gap-2">
            {active.map((alert) => (
              <li key={alert.id} className="card flex flex-col gap-1 px-4 py-3">
                <p className="flex flex-wrap items-center gap-2 text-[14px] font-bold text-ink">
                  <span lang={locale === "en" ? "en" : undefined}>{alertEventName(alert, locale)}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${alert.severity === "Extreme" || alert.severity === "Severe" ? "bg-coral text-white" : alert.severity === "Moderate" ? "bg-amber text-ink" : "bg-chip text-ink-2"}`}
                  >
                    {NOW_MESSAGES[locale].alerts.severityLabel} {severityWord[alert.severity]}
                  </span>
                </p>
                <p className="text-[13px] text-ink-2">
                  <span className="text-ink-3">{t.where} </span>
                  {alertWhere(alert, locale)}
                  {(alert.ends ?? alert.expires) && (
                    <span className="tabular"> · {t.until(prTime(alert.ends ?? alert.expires, true, locale))}</span>
                  )}
                </p>
              </li>
            ))}
            <li>
              <a
                href={NWS_SAN_JUAN}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center text-[13px] font-bold text-blue"
              >
                {t.official}
              </a>
            </li>
          </ul>
        )}
      </div>
    </section>
  );
}
