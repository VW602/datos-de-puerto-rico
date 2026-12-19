import { useMemo, useState } from "react";
import { entryById } from "@/data/pr/directory";
import { groupLabel, prMetricById, type PrMetricId } from "@/data/pr/metrics";
import type { HomeView } from "@/data/pr/views";
import {
  DARK_ISLAND_ONLY_FILL,
  darkColorForValue,
  domain,
  medianOf,
} from "@/data/scale";
import type { Locale } from "@/i18n/locale";
import { EXPLORER_MESSAGES } from "@/i18n/messages/explorer";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { pagePath } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { AlertStrip } from "./AlertStrip";
import { DEFAULT_PLACE, topicsFor } from "./home-model";
import { DarkLegend, HeroMap, LegendClasses } from "./HeroMap";
import { PeriodPill } from "./period";
import { RankingCard, type RankRow } from "./RankingCard";
import { SearchBox } from "./SearchBox";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { Telemetry } from "./Telemetry";

export function HomePage({
  locale,
  view,
  initialMetric,
}: {
  locale: Locale;
  view: HomeView;
  initialMetric?: PrMetricId;
}) {
  const t = V2_MESSAGES[locale];
  const missingWords = EXPLORER_MESSAGES[locale].missing;
  const start = initialMetric && view.metrics.some((m) => m.id === initialMetric) ? initialMetric : view.defaultMetric;
  const [metricId, setMetricId] = useState<PrMetricId>(start);
  const [topic, setTopic] = useState<string>(start === "poverty" || start === "traffic" ? start : view.metrics.find((m) => m.id === start)!.group);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_PLACE);
  const topics = useMemo(() => topicsFor(view, locale), [view, locale]);

  const data = view.metrics.find((m) => m.id === metricId)!;
  const metric = prMetricById(metricId, locale);
  const island = data.island;

  const { rows, min, max, median, missing } = useMemo(() => {
    const published: RankRow[] = [];
    view.ids.forEach((id, index) => {
      const value = data.values[index];
      if (value == null) return;
      const entry = entryById(id)!;
      published.push({ id, name: entry.name, slug: entry.slug, value });
    });
    published.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "es"));
    const values = published.map((row) => row.value);
    const range = domain(values, metric.scale);
    return { rows: published, ...range, median: medianOf(values), missing: view.ids.length - published.length };
  }, [view, data, metric.scale]);

  const fills = useMemo(() => {
    const out: Record<string, string> = {};
    view.ids.forEach((id, index) => {
      out[id] = island != null ? DARK_ISLAND_ONLY_FILL : darkColorForValue(data.values[index], min, max, metric.scale, metric.signed);
    });
    return out;
  }, [view, data, island, min, max, metric]);

  const selected = entryById(selectedId)!;
  const selectedValue = data.values[view.ids.indexOf(selectedId)];
  const rankIndex = rows.findIndex((row) => row.id === selectedId);
  const valueText =
    island != null ? metric.format(island) : selectedValue == null ? missingWords.not_published.short : metric.format(selectedValue);
  const rankText = island == null && rankIndex >= 0 ? t.map.rank(rankIndex + 1, rows.length) : "";
  const groupMetrics = view.metrics.filter((m) => m.group === data.group);

  return (
    <>
      <SiteHeader locale={locale} page={{ kind: "home" }} />
      <main id="contenido" className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-4">
        <h1 className="sr-only">{SITE_NAME}</h1>
        <div id="alertas" className="scroll-mt-20">
          <AlertStrip locale={locale} />
        </div>
        <SearchBox locale={locale} />

        <nav aria-label={t.topics.label} className="chip-scroll -mx-4 flex gap-2 overflow-x-auto px-4">
          {topics.map((item) => {
            const active = item.key === topic;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTopic(item.key);
                  setMetricId(item.metric);
                }}
                className={`flex min-h-10 shrink-0 items-center rounded-full px-4 text-[14px] font-semibold ${active ? "bg-obsidian text-white" : "border border-card-line bg-card text-ink-2 hover:text-ink"}`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-w-0 flex-col gap-4">
            <section aria-labelledby="medida" className="obsidian p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div className="min-w-0">
                  <p className="text-[12px] font-bold tracking-[0.08em] text-on-dark-2 uppercase">
                    {groupLabel(data.group, locale)}
                  </p>
                  <h2 id="medida" className="display mt-0.5 text-[24px] leading-tight font-extrabold md:text-[30px]">
                    {metric.label}
                  </h2>
                </div>
                <PeriodPill period={data.period} locale={locale} tone="dark" />
              </div>
              {groupMetrics.length > 1 && (
                <div role="group" aria-label={t.topics.measures} className="chip-scroll -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1">
                  {groupMetrics.map((item) => {
                    const active = item.id === metricId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setMetricId(item.id)}
                        className={`flex min-h-9 shrink-0 items-center rounded-full px-3 text-[12.5px] font-semibold ${active ? "bg-white text-obsidian" : "bg-white/8 text-on-dark-2 hover:text-on-dark"}`}
                      >
                        {prMetricById(item.id, locale).label}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mt-3">
                <HeroMap
                  locale={locale}
                  fills={fills}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  label={t.map.label(metric.label, `${selected.name}, ${valueText}`)}
                />
              </div>
              <div className="mt-2">
                {island != null ? (
                  <p className="text-[13px] text-on-dark-2">{t.map.islandOnly(metric.format(island))}</p>
                ) : (
                  <DarkLegend
                    min={metric.formatTick(min)}
                    max={metric.formatTick(max)}
                    label={t.map.legend(metric.label, metric.format(min), metric.format(max))}
                    extra={
                      <LegendClasses
                        labels={{ noData: t.map.noData, zero: t.map.zero, negative: t.map.negative }}
                        counts={{
                          noData: missing,
                          zero: metric.signed ? rows.filter((row) => row.value === 0).length : 0,
                          negative: metric.signed ? rows.filter((row) => row.value < 0).length : 0,
                        }}
                      />
                    }
                  />
                )}
              </div>
              <div className="glass mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl px-4 py-3">
                <p className="min-w-0 text-[15px] font-bold tabular" aria-live="polite">
                  {t.map.dock(selected.name, valueText, rankText)}
                </p>
                <a
                  href={pagePath(locale, { kind: "profile", slug: selected.slug })}
                  className="flex min-h-11 shrink-0 items-center text-[14px] font-bold text-cyan"
                >
                  {t.map.viewProfile}
                </a>
              </div>
            </section>
            <Telemetry locale={locale} />
          </div>
          {island != null ? (
            <section aria-labelledby="los78" className="card p-5">
              <h2 id="los78" className="display text-[20px] font-bold text-ink">
                {t.ranking.title}
              </h2>
              <p className="mt-2 text-[14px] text-ink-2">{t.map.islandOnly(metric.format(island))}</p>
            </section>
          ) : (
            <RankingCard
              locale={locale}
              metric={metric}
              rows={rows}
              min={min}
              max={max}
              median={median}
              scale={metric.scale}
              selectedId={selectedId}
              missing={missing}
            />
          )}
        </div>
      </main>
      <SiteFooter locale={locale} attribution={view.attribution[locale]} />
    </>
  );
}
