import { useId, useState } from "react";
import type { PrMetric } from "@/data/pr/metrics";
import { normalize, valueClass, type ScaleKind } from "@/data/scale";
import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { pagePath } from "@/lib/seo";

export type RankRow = { id: string; name: string; slug: string; value: number };

const FIRST = 10;

/**
 * The 78 municipios for one measure, highest to lowest, as links to their
 * pages. A descriptive order, not a score. Zero and net-negative amounts get
 * no bar (never the shortest positive bar). The full list is in the page
 * from the start; only the first rows show until "Ver los 78".
 */
export function RankingCard({
  locale,
  metric,
  rows,
  min,
  max,
  median,
  scale,
  selectedId,
  missing,
  title,
  heading = "h2",
}: {
  locale: Locale;
  metric: PrMetric;
  rows: RankRow[];
  min: number;
  max: number;
  median: number;
  scale: ScaleKind;
  selectedId: string | null;
  missing: number;
  title?: string;
  heading?: "h2" | "h3";
}) {
  const t = V2_MESSAGES[locale].ranking;
  const [all, setAll] = useState(false);
  const id = useId();
  const Heading = heading;
  return (
    <section aria-labelledby={`${id}-title`} className="card p-5">
      <Heading id={`${id}-title`} className="display text-[20px] font-bold text-ink">
        {title ?? t.title}
      </Heading>
      <p className="mt-0.5 text-[13px] text-ink-3">
        {t.sorted(metric.label)} · {t.median(metric.format(median))}
      </p>
      <ol id={`${id}-list`} className="mt-4 flex flex-col">
        {rows.map((row, index) => {
          const cls = valueClass(row.value);
          const width = cls === "POSITIVE" ? Math.max(4, normalize(row.value, min, max, scale) * 100) : 0;
          const current = row.id === selectedId;
          return (
            <li key={row.id} hidden={!all && index >= FIRST && !current}>
              <a
                href={pagePath(locale, { kind: "profile", slug: row.slug })}
                aria-current={current ? "true" : undefined}
                className={`grid min-h-11 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-xl px-2 py-1.5 hover:bg-chip ${current ? "bg-chip ring-1 ring-blue" : ""}`}
              >
                <span className="text-[12px] font-semibold text-ink-2 tabular">#{index + 1}</span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-[14px] font-semibold text-ink">{row.name}</span>
                  <span aria-hidden="true" className="h-1.5 rounded-full bg-chip">
                    {width > 0 && <span className="block h-full rounded-full bg-blue" style={{ width: `${width}%` }} />}
                  </span>
                </span>
                <span className="text-[14px] font-semibold text-ink tabular">{metric.format(row.value)}</span>
              </a>
            </li>
          );
        })}
      </ol>
      {missing > 0 && <p className="mt-3 text-[13px] text-ink-3">{t.missing(missing)}</p>}
      {rows.length > FIRST && (
        <button
          type="button"
          aria-expanded={all}
          aria-controls={`${id}-list`}
          onClick={() => setAll((value) => !value)}
          className="mt-3 flex min-h-11 w-full items-center justify-center rounded-xl border border-line text-[14px] font-bold text-blue hover:bg-chip"
        >
          {all ? t.showLess : t.showAll}
        </button>
      )}
    </section>
  );
}
