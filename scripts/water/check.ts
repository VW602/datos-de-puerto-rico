/**
 * WATER CHECK (offline): validates data/current/usgs-water.json and its
 * 24-hour series file. Part of `npm run data:check`.
 *
 *   npm run data:water:check
 *
 * Fails on a broken snapshot: schema, hashes, timestamps, site IDs,
 * coordinates, parameter codes, units, statistics, duplicate series, future
 * observations, values that do not match their published text, trends and
 * rain totals that do not follow from the series. An OLD snapshot is not
 * broken: it is reported with its freshness, and the site shows it as old.
 * If the exact responses are still in the local cache, normalizing them
 * again must give the same data.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { freshness } from "../../src/data/pr/currentModel.ts";
import { RAW_CACHE_DIR } from "../live/source.ts";
import {
  buildData,
  contentHash,
  countSeriesStates,
  normalizeWater,
  sha256,
  type SeriesFile,
  type WaterRaw,
  type WaterSnapshot,
} from "./normalize.ts";
import {
  ACTIVE_DAYS,
  ELEVATION_PREFERENCE,
  OBSERVATION_FIELDS,
  PARAMETER_BY_CODE,
  PR_BOX,
  RAIN_MAX_GAP_MINUTES,
  RESERVOIR_SITE_TYPES,
  RIVER_SITE_TYPES,
  SERIES_HOURS,
  STATION_FIELDS,
  SERIES_FRESHNESS,
  TREND_HOURS,
  WATER,
  WATER_FRESHNESS,
  WATER_OUTPUT,
  WATER_RAW_PREFIX,
  WATER_SCHEMA_VERSION,
  WATER_SERIES_OUTPUT,
  siteUrl,
} from "./source.ts";

const SKEW_MS = 5 * 60_000;
const fail = (message: string): never => {
  throw new Error(message);
};
const t = (iso: string | null, where: string) => {
  if (iso === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(iso) || Number.isNaN(Date.parse(iso)))
    fail(`${where}: date is not UTC ISO (${iso})`);
  return Date.parse(iso);
};
const NUMBER = /^-?\d+(\.\d+)?$/;

export function validateWater(
  s: WaterSnapshot,
  series: SeriesFile | null,
  municipioIds: Set<string>,
): void {
  if (s.schemaVersion !== WATER_SCHEMA_VERSION) fail(`water: schema version ${s.schemaVersion}`);
  if (JSON.stringify(s.source) !== JSON.stringify(WATER))
    fail("water: source differs from the declared one");
  if (JSON.stringify(s.sourceFreshness) !== JSON.stringify(WATER_FRESHNESS))
    fail("water: source freshness thresholds differ from the documented ones");
  if (
    s.seriesFreshness.currentMinutes !== SERIES_FRESHNESS.currentMinutes ||
    s.seriesFreshness.staleMinutes !== SERIES_FRESHNESS.staleMinutes
  )
    fail("water: per-series freshness thresholds differ from the documented ones");
  if (
    s.rules.activeDays !== ACTIVE_DAYS ||
    s.rules.trendHours !== TREND_HOURS ||
    s.rules.seriesHours !== SERIES_HOURS ||
    s.rules.rainMaxGapMinutes !== RAIN_MAX_GAP_MINUTES ||
    s.rules.elevationPreference.join() !== ELEVATION_PREFERENCE.join() ||
    s.rules.riverSiteTypes.join() !== RIVER_SITE_TYPES.join() ||
    s.rules.reservoirSiteTypes.join() !== RESERVOIR_SITE_TYPES.join()
  )
    fail("water: rules differ from the documented ones");
  if (s.contentSha256 !== contentHash(s.data)) fail("water: the content SHA-256 does not match");
  const retrieved = t(s.retrievedAt, "water retrievedAt");
  const attempted = t(s.lastAttempt.at, "water lastAttempt")!;
  const { stations } = s.data.siteInventory;
  const obs = s.data.observations;
  if (retrieved === null) {
    if (stations.length || obs.length || s.lastAttempt.ok || s.provenance.requests.length)
      fail("water: no good copy but has data");
    if (series && Object.keys(series.series).length) fail("water: series without a good copy");
    return;
  }
  if (attempted < retrieved) fail("water: the last attempt is older than the last good copy");
  if (s.lastAttempt.ok && attempted !== retrieved)
    fail("water: successful attempt with a different time");
  if (!s.lastAttempt.ok && !s.lastAttempt.error) fail("water: failed attempt without a reason");
  for (const name of ["latest", "locations", "meta"])
    if (!s.provenance.requests.some((r) => r.name === name && r.required))
      fail(`water: missing required request ${name}`);
  for (const r of s.provenance.requests)
    if (!/^[0-9a-f]{64}$/.test(r.sha256) || r.bytes <= 0 || !r.url.startsWith(WATER.endpoint))
      fail(`water: request ${r.name} without a valid fingerprint`);
  if ((s.provenance.series === "OK") !== s.provenance.requests.some((r) => r.name === "continuous"))
    fail("water: inconsistent series state");

  // Stations.
  const stationIds = new Set<string>();
  for (const st of stations) {
    const where = `water ${st.id}`;
    if (Object.keys(st).join() !== STATION_FIELDS.join()) fail(`${where}: fields outside the list`);
    if (!/^USGS-\d{8,15}$/.test(st.id)) fail(`${where}: invalid site ID`);
    if (stationIds.has(st.id)) fail(`${where}: duplicate station`);
    stationIds.add(st.id);
    if (
      !(st.latitude >= PR_BOX.minLat && st.latitude <= PR_BOX.maxLat) ||
      !(st.longitude >= PR_BOX.minLon && st.longitude <= PR_BOX.maxLon)
    )
      fail(`${where}: coordenadas fuera de Puerto Rico`);
    if (st.municipio !== null && !municipioIds.has(st.municipio))
      fail(`${where}: invalid municipio`);
    if (st.url !== siteUrl(st.id)) fail(`${where}: link differs from the official one`);
  }

  // Observations.
  const tsids = new Set<string>();
  const pairs = new Set<string>();
  const used = new Set<string>();
  for (const o of obs) {
    const where = `water ${o.stationId} ${o.parameterCode}`;
    if (Object.keys(o).join() !== OBSERVATION_FIELDS.join())
      fail(`${where}: fields outside the list`);
    const spec =
      PARAMETER_BY_CODE.get(o.parameterCode) ?? fail(`${where}: parameter not in the list`);
    if (!stationIds.has(o.stationId)) fail(`${where}: unknown station`);
    used.add(o.stationId);
    if (tsids.has(o.timeSeriesId)) fail(`${where}: duplicate series`);
    tsids.add(o.timeSeriesId);
    const pair = `${o.stationId}|${spec.kind === "RESERVOIR_ELEVATION" ? "ELEV" : o.parameterCode}`;
    if (pairs.has(pair)) fail(`${where}: two series of the same parameter at the station`);
    pairs.add(pair);
    if (
      o.kind !== spec.kind ||
      o.unit !== spec.unit ||
      o.statisticId !== spec.statisticId ||
      o.computation !== spec.computation ||
      o.datum !== spec.datum
    )
      fail(`${where}: unit, statistic or computation differs from the official one`);
    const st = stations.find((x) => x.id === o.stationId)!;
    const expectedView =
      spec.kind === "PRECIPITATION"
        ? "LLUVIA"
        : RESERVOIR_SITE_TYPES.includes(st.siteTypeCode) && spec.kind !== "DISCHARGE"
          ? "EMBALSES"
          : RIVER_SITE_TYPES.includes(st.siteTypeCode) && spec.kind !== "RESERVOIR_ELEVATION"
            ? "RIOS"
            : null;
    if (o.view !== expectedView) fail(`${where}: view inconsistent with the site type`);
    const observed = t(o.observedAt, `${where} observedAt`)!;
    if (observed > retrieved + SKEW_MS) fail(`${where}: observation in the future`);
    if (observed < retrieved - ACTIVE_DAYS * 86400_000) fail(`${where}: inactive series published`);
    if ((o.value === null) !== (o.valueText === null))
      fail(`${where}: value and text do not match`);
    if (o.valueText !== null && (!NUMBER.test(o.valueText) || Number(o.valueText) !== o.value))
      fail(`${where}: the value is not the published one`);
    if (o.approval !== "Provisional" && o.approval !== "Approved")
      fail(`${where}: invalid approval`);
    const negative = o.value !== null && o.value < 0;
    if (spec.kind === "PRECIPITATION" && negative !== o.flags.includes("NEGATIVE_PRECIPITATION"))
      fail(`${where}: negative rainfall not flagged for review`);
    if (spec.kind === "DISCHARGE" && negative !== o.flags.includes("NEGATIVE_DISCHARGE"))
      fail(`${where}: negative discharge not flagged for review`);
    if (o.trend) {
      if (spec.kind === "PRECIPITATION") fail(`${where}: tendencia en lluvia`);
      if (o.trend.hours !== TREND_HOURS) fail(`${where}: intervalo de tendencia distinto`);
      if (t(o.trend.fromAt, `${where} trend`)! !== observed - TREND_HOURS * 3600_000)
        fail(`${where}: trend with an invalid start time`);
      const delta = Number(o.trend.deltaText);
      const direction = delta > 0 ? "UP" : delta < 0 ? "DOWN" : "SAME";
      if (direction !== o.trend.direction) fail(`${where}: inconsistent trend direction`);
      const d = Math.max(
        ...[o.valueText ?? "", o.trend.fromValueText].map((x) => (x.split(".")[1] ?? "").length),
      );
      if (Math.abs(Number(o.valueText) - Number(o.trend.fromValueText) - delta) > 10 ** -d / 2)
        fail(`${where}: change does not match the values`);
    }
    if (o.rain24h) {
      if (spec.kind !== "PRECIPITATION") fail(`${where}: 24 h rainfall on another parameter`);
      if (o.rain24h.to !== o.observedAt)
        fail(`${where}: rainfall window does not end at the observation`);
      if (t(o.rain24h.from, `${where} rain`)! !== observed - 86400_000)
        fail(`${where}: rainfall window is not 24 h`);
      if (o.rain24h.complete !== (o.rain24h.totalText !== null))
        fail(`${where}: total without full coverage`);
    }
    if (s.provenance.series === "UNAVAILABLE" && (o.trend || o.rain24h))
      fail(`${where}: trend without series`);
  }
  for (const id of stationIds) if (!used.has(id)) fail(`water ${id}: station without observations`);
  const byView = { RIOS: 0, LLUVIA: 0, EMBALSES: 0 };
  for (const v of Object.keys(byView) as (keyof typeof byView)[])
    byView[v] = new Set(obs.filter((o) => o.view === v).map((o) => o.stationId)).size;
  if (JSON.stringify(byView) !== JSON.stringify(s.data.siteInventory.byView))
    fail("water: the inventory by view does not match");
  if (
    JSON.stringify(countSeriesStates(obs, new Date(s.retrievedAt!))) !==
    JSON.stringify(s.seriesFreshness.atRetrieval)
  )
    fail("water: per-series freshness counts do not match");
  for (const e of s.data.exclusions.listed)
    if (obs.some((o) => e.timeSeriesIds.includes(o.timeSeriesId)))
      fail(`water ${e.stationId}: series excluded but published`);

  // Series file.
  if (!series) fail("water: the series file is missing");
  if (series!.schemaVersion !== WATER_SCHEMA_VERSION || series!.hours !== SERIES_HOURS)
    fail("water: series file with a different schema");
  if (series!.retrievedAt !== s.retrievedAt || series!.snapshotContentSha256 !== s.contentSha256)
    fail("water: the series file does not correspond to this copy");
  if (series!.contentSha256 !== contentHash(series!.series))
    fail("water: series SHA-256 does not match");
  const lastHour = Math.floor(retrieved / 3600_000) * 3600_000;
  for (const [tsid, sr] of Object.entries(series!.series)) {
    const o =
      obs.find((x) => x.timeSeriesId === tsid) ??
      fail(`water: series ${tsid} without an observation`);
    if (sr.kind !== (o.kind === "PRECIPITATION" ? "SUM" : "SAMPLE"))
      fail(`water ${tsid}: series type`);
    if (sr.values.length !== SERIES_HOURS) fail(`water ${tsid}: series of a different length`);
    if (t(sr.start, `water ${tsid} start`)! !== lastHour - (SERIES_HOURS - 1) * 3600_000)
      fail(`water ${tsid}: series with an invalid start`);
    if (sr.values.some((v) => v !== null && !Number.isFinite(v)))
      fail(`water ${tsid}: invalid value`);
  }
}

function readRawPages(s: WaterSnapshot, root: string): WaterRaw | null {
  const out: WaterRaw = { latest: [], meta: [], locations: [], continuous: null };
  for (const r of s.provenance.requests) {
    const path = join(root, RAW_CACHE_DIR, `${WATER_RAW_PREFIX}-${r.name}-${r.page}.json`);
    if (!existsSync(path)) return null;
    const text = readFileSync(path, "utf8");
    if (sha256(text) !== r.sha256) return null; // a newer local response; not this snapshot's
    const features = (JSON.parse(text) as { features: WaterRaw["latest"] }).features;
    if (r.name === "continuous") out.continuous = [...(out.continuous ?? []), ...features];
    else out[r.name].push(...features);
  }
  return out;
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
  const census = JSON.parse(
    readFileSync(join(root, "data/generated/census-municipios.json"), "utf8"),
  ) as { municipios: Record<string, unknown> };
  const municipioIds = new Set(Object.keys(census.municipios));
  const s = JSON.parse(readFileSync(join(root, WATER_OUTPUT), "utf8")) as WaterSnapshot;
  const seriesPath = join(root, WATER_SERIES_OUTPUT);
  const series = existsSync(seriesPath)
    ? (JSON.parse(readFileSync(seriesPath, "utf8")) as SeriesFile)
    : null;
  try {
    validateWater(s, series, municipioIds);
    const raw = s.retrievedAt ? readRawPages(s, root) : null;
    if (raw) {
      const again = normalizeWater(raw, s.retrievedAt!, municipioIds);
      if (JSON.stringify(buildData(again)) !== JSON.stringify(s.data))
        throw new Error(
          "water: normalizing the original responses again does not give the same result",
        );
      if (series && contentHash(again.series ?? {}) !== series.contentSha256)
        throw new Error("water: the series are not reproduced from the original responses");
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
  const f = freshness(s.retrievedAt, new Date(), s.sourceFreshness);
  const c = s.seriesFreshness.atRetrieval;
  const st = s.data.siteInventory.byView;
  const fmt = (v: keyof typeof c) =>
    `${v} ${st[v]} stations, ${c[v].CURRENT + c[v].AGING}/${c[v].CURRENT + c[v].AGING + c[v].STALE + c[v].NO_DATA} mediciones`;
  console.log(
    `Water valid. Source: ${f} (retrieved ${s.retrievedAt ?? "never"}). At retrieval, measurements (series) with recent data: ${fmt("RIOS")}; ${fmt("LLUVIA")}; ${fmt("EMBALSES")}. 24 h series: ${s.provenance.series}.`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
