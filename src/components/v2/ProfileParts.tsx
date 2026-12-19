import { ChevronDown, Share2 } from "lucide-react";
import { Suspense, lazy, useId, useRef, useState, type ReactNode } from "react";
import type { PrMetric, PrMetricId } from "@/data/pr/metrics";
import type { ProfileMetric } from "@/data/pr/views";
import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { fetchProvenanceHtml } from "@/server/data-fns";
import { deltaText, figureText } from "./figures";
import { PeriodPill } from "./period";

// Detail panels with their own data load only when opened.
const LausTrend = lazy(() => import("@/components/explorer/LausTrend").then((m) => ({ default: m.LausTrend })));
const FundsMunicipio = lazy(() =>
  import("@/components/explorer/FundsDetail").then((m) => ({ default: m.FundsMunicipio })),
);
const FemaMunicipio = lazy(() =>
  import("@/components/explorer/FemaDetail").then((m) => ({ default: m.FemaMunicipio })),
);

const FUNDS: PrMetricId[] = ["fedObligations", "fedOutlays", "fedAwards"];
const FEMA: PrMetricId[] = ["femaPaObligated", "femaPaProjects", "femaIhpApproved", "femaHmaObligated"];

/**
 * Where the municipio sits between the lowest and highest published values,
 * with the PR median as a tick. Text says the same thing for screen readers.
 */
export function RangeTrack({
  metric,
  data,
  locale,
}: {
  metric: PrMetric;
  data: ProfileMetric;
  locale: Locale;
}) {
  const t = V2_MESSAGES[locale].profile;
  if (data.value == null || data.max === data.min) return null;
  const at = (v: number) => `${Math.min(100, Math.max(0, ((v - data.min) / (data.max - data.min)) * 100))}%`;
  return (
    <div className="mt-5">
      <p className="text-[12px] font-semibold text-on-dark-2">{t.range}</p>
      <p className="sr-only">
        {t.rangeLabel(metric.format(data.min), metric.format(data.value), metric.format(data.median), metric.format(data.max))}
      </p>
      <div aria-hidden="true" className="relative mt-3 h-2 rounded-full bg-white/12">
        <span className="absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded bg-on-dark-2" style={{ left: at(data.median) }} />
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-cyan shadow-[0_0_0_4px_rgb(56_189_248_/_0.25)]"
          style={{ left: at(data.value) }}
        />
      </div>
      <div aria-hidden="true" className="mt-2 flex justify-between text-[12px] text-on-dark-2 tabular">
        <span>{metric.format(data.min)}</span>
        <span>{metric.format(data.max)}</span>
      </div>
    </div>
  );
}

/** The Obsidian headline card: value, difference from the PR median, range, rank and median tiles. */
export function KpiCard({
  metric,
  data,
  locale,
  label,
}: {
  metric: PrMetric;
  data: ProfileMetric;
  locale: Locale;
  label: string;
}) {
  const t = V2_MESSAGES[locale].profile;
  const delta = data.value != null ? data.value - data.median : null;
  const atMedian = delta != null && Math.abs(delta) < 0.05;
  return (
    <section aria-labelledby="kpi" className="obsidian p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id="kpi" className="text-[13px] font-bold tracking-[0.06em] text-on-dark-2 uppercase">
          {label}
        </h2>
        <PeriodPill period={data.period} locale={locale} tone="dark" />
      </div>
      <p className="display mt-2 text-[52px] leading-none font-extrabold md:text-[64px]">{figureText(metric, data, locale)}</p>
      {delta != null && (
        <p className="glass mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-on-dark">
          <span aria-hidden="true">{atMedian ? "＝" : delta > 0 ? "▲" : "▼"}</span>
          {atMedian ? t.atMedian : t.delta(deltaText(metric, delta, locale))}
        </p>
      )}
      <RangeTrack metric={metric} data={data} locale={locale} />
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="glass rounded-2xl px-4 py-3">
          <p className="text-[12px] font-semibold text-on-dark-2">{t.rankTile}</p>
          <p className="display mt-1 text-[22px] font-bold">{data.rank ? t.rankOf(data.rank, data.of) : t.notRanked}</p>
        </div>
        <div className="glass rounded-2xl px-4 py-3">
          <p className="text-[12px] font-semibold text-on-dark-2">{t.medianTile}</p>
          <p className="display mt-1 text-[22px] font-bold">{data.of > 0 ? metric.format(data.median) : "—"}</p>
        </div>
      </div>
    </section>
  );
}

/** A disclosure whose content renders (and loads) only when it opens. */
function Drawer({ label, onOpen, children }: { label: string; onOpen?: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          if (!open) onOpen?.();
          setOpen(!open);
        }}
        className="flex min-h-11 items-center gap-1 text-left text-[13px] font-semibold text-blue"
      >
        <ChevronDown className={`size-4 shrink-0 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        {label}
      </button>
      <div id={id} hidden={!open}>
        {open && children}
      </div>
    </div>
  );
}

/**
 * "¿De dónde sale este dato?": the site's source panel for this measure,
 * rendered on the server when the reader opens it (its data stays there).
 */
export function ProvenanceDrawer({ metric, place, locale }: { metric: PrMetricId; place: string; locale: Locale }) {
  const t = V2_MESSAGES[locale].profile;
  const busy = useRef(false);
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => {
    if (html || busy.current) return;
    busy.current = true;
    setFailed(false);
    fetchProvenanceHtml({ data: { metric, place, locale } })
      .then(setHtml)
      .catch(() => setFailed(true))
      .finally(() => {
        busy.current = false;
      });
  };
  return (
    <Drawer label={t.provenance} onOpen={load}>
      {failed ? (
        <p className="py-2 text-[13px] text-ink-2">
          {t.loadFailed}{" "}
          <button type="button" onClick={load} className="font-semibold text-blue underline">
            ↻
          </button>
        </p>
      ) : html ? (
        <div className="provenance mt-1 rounded-xl bg-chip p-3 text-[13px]" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="py-2 text-[13px] text-ink-3">{t.loading}</p>
      )}
    </Drawer>
  );
}

/** Extra detail some measures have (BLS monthly trend, USAspending and FEMA breakdowns), loaded on demand. */
export function DetailDrawer({ metric, place, name, locale }: { metric: PrMetricId; place: string; name: string; locale: Locale }) {
  const t = V2_MESSAGES[locale].profile;
  const loading = <p className="py-2 text-[13px] text-ink-3">{t.loading}</p>;
  if (metric === "unemploymentMonthly")
    return (
      <Drawer label={t.detail.laus}>
        <Suspense fallback={loading}>
          <LausTrend id={place} name={name} />
        </Suspense>
      </Drawer>
    );
  if (FUNDS[0] === metric)
    return (
      <Drawer label={t.detail.funds}>
        <Suspense fallback={loading}>
          <FundsMunicipio id={place} />
        </Suspense>
      </Drawer>
    );
  if (FEMA[0] === metric)
    return (
      <Drawer label={t.detail.fema}>
        <Suspense fallback={loading}>
          <FemaMunicipio id={place} name={name} disaster="all" />
        </Suspense>
      </Drawer>
    );
  return null;
}

/** One measure in a list: label, value (± margin), period, rank, and its source drawer. */
export function MetricRow({
  metric,
  data,
  place,
  name,
  locale,
}: {
  metric: PrMetric;
  data: ProfileMetric;
  place: string;
  name: string;
  locale: Locale;
}) {
  const t = V2_MESSAGES[locale].profile;
  const moe = data.moe != null && data.value != null ? metric.format(data.moe) : null;
  return (
    <li className="border-t border-line py-3 first:border-t-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="min-w-0 text-[14px] font-semibold text-ink">{metric.label}</p>
        <p className="text-[15px] font-bold text-ink tabular">
          {figureText(metric, data, locale)}
          {moe && (
            <span className="ml-1 text-[12px] font-medium text-ink-3">
              <span aria-hidden="true">{t.moe(moe)}</span>
              <span className="sr-only">, {t.moeLong(moe)}</span>
            </span>
          )}
        </p>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <PeriodPill period={data.period} locale={locale} />
        {data.rank != null && <span className="text-[12px] font-semibold text-ink-3 tabular">{t.rankOf(data.rank, data.of)}</span>}
      </div>
      <ProvenanceDrawer metric={metric.id} place={place} locale={locale} />
      <DetailDrawer metric={metric.id} place={place} name={name} locale={locale} />
    </li>
  );
}

/** Share the page (system share sheet), or copy its address when sharing is not available. */
export function ShareButton({ locale, title, text }: { locale: Locale; title: string; text: string }) {
  const t = V2_MESSAGES[locale].profile;
  const [note, setNote] = useState("");
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote(t.copied);
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        setNote(t.copied);
      } catch {
        setNote(t.shareFailed);
      }
    }
    window.setTimeout(() => setNote(""), 2500);
  };
  return (
    <div className="flex items-center gap-2">
      <span className="text-[12px] font-semibold text-ink-3" aria-live="polite">
        {note}
      </span>
      <button
        type="button"
        onClick={share}
        className="flex min-h-10 items-center gap-1.5 rounded-full bg-blue px-4 text-[13px] font-bold text-white hover:bg-[#1D4ED8]"
      >
        <Share2 className="size-4" aria-hidden="true" />
        {t.share}
      </button>
    </div>
  );
}
