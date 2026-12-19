/**
 * What each page needs, pre-sliced on the server. The home page gets one
 * value per municipio per public measure (no margins, no sources); a
 * municipio page gets only that municipio, the island ranges and medians, and
 * one ranking (its headline measure). Neither ships the Census, FEMA,
 * USAspending or BLS files to the browser.
 *
 * Pure functions over the same data the rest of the site uses: the public
 * boundary (toPublicPlaces) and the data layers apply exactly as before, so a
 * value hidden or missing elsewhere is hidden or missing here, never 0.
 */
import { FUNDS_FY } from "./funds";
import { LAUS_LATEST, isPreliminary } from "./laus";
import { applyLayers, islandStat } from "./layers";
import { metricGroup, type MetricGroup, type PrMetricId } from "./metrics";
import { missingReason, type MissingReason } from "./missing";
import { municipios, type AgeBand } from "./places";
import { shortPeriod } from "./present";
import { DEFAULT_METRIC_ID, PUBLIC_METRICS, toPublicPlaces } from "./public";
import { rankByMetric } from "./ranking";
import { PUBLIC_SOURCES, publicSourceById, publicSourceForMetric } from "./sources";
import { DIRECTORY, entryById } from "./directory";

/**
 * The exact period of a figure, as data, so each language words it itself:
 * "ACS 2020–2024", "agosto 2026 · BLS (preliminar)", "Año fiscal 2026".
 */
export type Period =
  | { kind: "acs"; years: string }
  | { kind: "bls"; month: string; preliminary: boolean }
  | { kind: "fars"; years: string }
  | { kind: "brfss"; year: string }
  | { kind: "usaspending"; fy: number }
  | { kind: "fema" }
  | { kind: "other"; text: string };

export function periodForMetric(id: PrMetricId): Period {
  const record = publicSourceForMetric(id);
  const dataset = record?.datasetId ?? "";
  const period = record ? shortPeriod(record.reportingPeriod) : "";
  if (dataset.startsWith("acs-")) return { kind: "acs", years: period };
  if (dataset.startsWith("bls-")) return { kind: "bls", month: LAUS_LATEST, preliminary: isPreliminary(LAUS_LATEST) };
  if (dataset.startsWith("nhtsa-fars")) return { kind: "fars", years: period };
  if (dataset.startsWith("cdc-brfss")) return { kind: "brfss", year: period };
  if (dataset.startsWith("usaspending")) return { kind: "usaspending", fy: FUNDS_FY };
  if (dataset.startsWith("openfema")) return { kind: "fema" };
  return { kind: "other", text: period };
}

/** The same key for two figures means the same source vintage (used for the "mixed periods" note). */
export const periodKey = (period: Period): string => JSON.stringify(period);

const PLACES = toPublicPlaces(applyLayers(municipios));
const PLACE_BY_ID = new Map(PLACES.map((place) => [place.id, place]));

export type HomeMetric = {
  id: PrMetricId;
  group: MetricGroup;
  /** One value per municipio, in DIRECTORY order; null is missing, never 0. */
  values: (number | null)[];
  /** Island-wide figure for measures with no municipio values (CDC BRFSS); null otherwise. */
  island: number | null;
  period: Period;
};

export type HomeView = {
  /** FIPS ids in DIRECTORY order: the order of every values array. */
  ids: string[];
  metrics: HomeMetric[];
  /** Measure shown first. */
  defaultMetric: PrMetricId;
  /** TIGER/Line notice the map needs on the page, in each language. */
  attribution: { es: string; en: string };
  /** Freshest date of the published data (YYYY-MM-DD). */
  modified: string;
};

export function homeView(): HomeView {
  return {
    ids: DIRECTORY.map((entry) => entry.id),
    metrics: PUBLIC_METRICS.map((metric) => ({
      id: metric.id,
      group: metricGroup(metric.id),
      values: DIRECTORY.map((entry) => PLACE_BY_ID.get(entry.id)?.values[metric.id] ?? null),
      island: islandStat(metric.id)?.value ?? null,
      period: periodForMetric(metric.id),
    })),
    defaultMetric: DEFAULT_METRIC_ID,
    attribution: {
      es: publicSourceById("geometria-municipios", "es")?.attribution ?? "",
      en: publicSourceById("geometria-municipios", "en")?.attribution ?? "",
    },
    modified: dataModified(),
  };
}

export type ProfileMetric = {
  value: number | null;
  /** Official 90% margin of error when the figure is a single published estimate. */
  moe: number | null;
  /** Place among the municipios with a value, highest first; null when missing. */
  rank: number | null;
  /** How many municipios have a value. */
  of: number;
  /** Lowest, highest and median of the published municipio values. */
  min: number;
  max: number;
  median: number;
  island: number | null;
  period: Period;
  /** Why the value is missing, when it is. */
  missing: MissingReason | null;
};

export type ProfileView = {
  id: string;
  name: string;
  slug: string;
  group: Record<string, MetricGroup>;
  metrics: Partial<Record<PrMetricId, ProfileMetric>>;
  /** Census sex and age (ACS), for the "Gente" breakdown. */
  people: { male: number; female: number; ages: AgeBand[] };
  /** The headline measure and all 78 values for it, ranked: the "Los 78" tab. */
  headline: {
    id: PrMetricId;
    ranking: { id: string; name: string; slug: string; value: number }[];
    missing: number;
  };
  /** Datasets behind this page's figures, in registry order (the "Fuentes" tab). */
  datasets: string[];
  /** Their registry text in each language, for the "Fuentes" tab. */
  sources: Record<"es" | "en", SourceSummary[]>;
  /** Freshest date of the published data (YYYY-MM-DD). */
  modified: string;
};

export type SourceSummary = {
  datasetId: string;
  title: string;
  agency: string;
  period: string;
  url: string | null;
  retrievedAt: string | null;
};

export function sourceSummaries(datasetIds: string[], locale: "es" | "en"): SourceSummary[] {
  return datasetIds
    .map((datasetId) => publicSourceById(datasetId, locale))
    .filter((record): record is NonNullable<typeof record> => Boolean(record))
    .map((record) => ({
      datasetId: record.datasetId,
      title: record.title,
      agency: record.sourceAgency,
      period: record.reportingPeriod,
      url: record.sourceURL,
      retrievedAt: record.retrievedAt,
    }));
}

const RANKINGS = new Map(
  PUBLIC_METRICS.map((metric) => [metric.id, rankByMetric(PLACES, metric.id, metric.scale)]),
);

export function profileView(id: string): ProfileView | null {
  const place = PLACE_BY_ID.get(id);
  const entry = entryById(id);
  if (!place || !entry) return null;
  const metrics: ProfileView["metrics"] = {};
  const group: ProfileView["group"] = {};
  for (const metric of PUBLIC_METRICS) {
    const ranking = RANKINGS.get(metric.id)!;
    const published = ranking.ranked.map((p) => p.values[metric.id] as number);
    const value = place.values[metric.id];
    const index = ranking.ranked.findIndex((p) => p.id === id);
    const island = islandStat(metric.id)?.value ?? null;
    group[metric.id] = metricGroup(metric.id);
    metrics[metric.id] = {
      value,
      moe: place.moe[metric.id] ?? null,
      rank: index >= 0 ? index + 1 : null,
      of: ranking.ranked.length,
      min: published.length ? Math.min(...published) : 0,
      max: published.length ? Math.max(...published) : 0,
      median: ranking.median,
      island,
      period: periodForMetric(metric.id),
      missing: value == null && island == null ? missingReason(metric.id, id) : null,
    };
  }
  const headline = RANKINGS.get(DEFAULT_METRIC_ID)!;
  const used = new Set(PUBLIC_METRICS.map((metric) => publicSourceForMetric(metric.id)?.datasetId));
  const datasets = PUBLIC_SOURCES.filter((record) => used.has(record.datasetId)).map((record) => record.datasetId);
  return {
    id,
    name: place.name,
    slug: entry.slug,
    group,
    metrics,
    people: { male: place.male, female: place.female, ages: place.ages },
    headline: {
      id: DEFAULT_METRIC_ID,
      ranking: headline.ranked.map((p) => ({
        id: p.id,
        name: p.name,
        slug: entryById(p.id)!.slug,
        value: p.values[DEFAULT_METRIC_ID] as number,
      })),
      missing: PLACES.length - headline.ranked.length,
    },
    datasets,
    sources: { es: sourceSummaries(datasets, "es"), en: sourceSummaries(datasets, "en") },
    modified: dataModified(),
  };
}

/** Freshest date the published data carries (YYYY-MM-DD), for sitemaps and Dataset dateModified. */
export function dataModified(): string {
  const dates = PUBLIC_SOURCES.map((record) => record.retrievedAt).filter((d): d is string => Boolean(d));
  return dates.sort().at(-1)?.slice(0, 10) ?? "2026-01-01";
}
