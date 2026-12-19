import { PR_METRIC_IDS, type PrMetricId } from "@/data/pr/metrics";

/**
 * What the home page reads from its query string. `metric` opens the map on a
 * known measure (anything else is dropped). `place` is the old address of a
 * municipio (/?place=72065): the route answers it with a 301 to the municipio
 * page, or a 404 when it is not one of the 78. It is kept raw here so an
 * invalid id can be told apart from no id at all.
 */
export type HomeSearch = { metric?: PrMetricId; place?: string };

const METRIC_IDS = new Set<string>(PR_METRIC_IDS);

/** A query value as text. The router can read "72097" as the number 72097; ids are text here. */
const asText = (value: unknown): string | null =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : null;

export function validateHomeSearch(raw: Record<string, unknown>): HomeSearch {
  const out: HomeSearch = {};
  const metric = asText(raw.metric);
  const place = asText(raw.place);
  if (metric && METRIC_IDS.has(metric)) out.metric = metric as PrMetricId;
  if (place !== null) out.place = place;
  return out;
}
