/** How the municipio pages word a figure and its difference from the median. Descriptive only. */
import type { PrMetric } from "@/data/pr/metrics";
import type { ProfileMetric } from "@/data/pr/views";
import type { Locale } from "@/i18n/locale";
import { EXPLORER_MESSAGES } from "@/i18n/messages/explorer";

const isPercent = (metric: PrMetric) => metric.format(1).endsWith("%");

/** Signed difference from the median, always with the number; percentages in points. Descriptive only. */
export function deltaText(metric: PrMetric, delta: number, locale: Locale): string {
  const pts = EXPLORER_MESSAGES[locale].delta.points;
  const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
  const abs = Math.abs(delta);
  return isPercent(metric) ? `${sign}${abs.toFixed(1)} ${pts}` : `${sign}${metric.format(abs)}`;
}

/** A figure as text: the value, the island figure, or why it is missing (never 0 for missing). */
export function figureText(metric: PrMetric, data: ProfileMetric, locale: Locale): string {
  if (data.value != null) return metric.format(data.value);
  if (data.island != null) return metric.format(data.island);
  return EXPLORER_MESSAGES[locale].missing[data.missing ?? "not_published"].short;
}
