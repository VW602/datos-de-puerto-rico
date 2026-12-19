import { METRIC_GROUPS, groupLabel, type MetricGroup, type PrMetricId } from "@/data/pr/metrics";
import type { HomeView } from "@/data/pr/views";
import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";

/** Municipio selected on the map card before the reader picks one (Hatillo). */
export const DEFAULT_PLACE = "72065";

type Topic = { key: string; label: string; metric: PrMetricId };

/**
 * Topic pills: two single measures people look for first (poverty, traffic)
 * and the measure groups in their usual order. A group pill opens its first
 * measure; the row under the pills switches between that group's measures.
 */
export function topicsFor(view: HomeView, locale: Locale): Topic[] {
  const t = V2_MESSAGES[locale].topics;
  // Groups in their usual order (Gente, Hogar, Trabajo, …), only those with a public measure.
  const groups: MetricGroup[] = METRIC_GROUPS.filter((group) => view.metrics.some((metric) => metric.group === group));
  const has = (id: PrMetricId) => view.metrics.some((metric) => metric.id === id);
  const out: Topic[] = [];
  if (has("poverty")) out.push({ key: "poverty", label: t.poverty, metric: "poverty" });
  for (const group of groups) {
    const first = view.metrics.find((metric) => metric.group === group)!;
    out.push({ key: group, label: groupLabel(group, locale), metric: first.id });
    if (group === "Salud" && has("traffic")) out.push({ key: "traffic", label: t.traffic, metric: "traffic" });
  }
  return out;
}

/** Quick picks under the search box (FIPS ids): San Juan, Bayamón, Ponce, Mayagüez, Hatillo. */
export const QUICK_PICKS = ["72127", "72021", "72113", "72097", "72065"];
