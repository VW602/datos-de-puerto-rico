/**
 * COAST CHECK (offline): validates data/current/noaa-coast.json. Part of
 * `npm run data:check`.
 *
 *   npm run data:coast:check
 *
 * Fails on a broken snapshot: schema, hashes, timestamps, station IDs,
 * coordinates, units of the requests, values that do not match their
 * published text, quality flags, tide order. An OLD snapshot is not broken:
 * it is reported with its freshness, and the site shows it as old.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { freshness } from "../../src/data/pr/currentModel.ts";
import { contentHash, countReadings, type CoastSnapshot } from "./normalize.ts";
import {
  COAST,
  COAST_FRESHNESS,
  COAST_OUTPUT,
  COAST_SCHEMA_VERSION,
  DATA_API,
  KNOWN_STATIONS,
  PR_BOX,
  READING_FRESHNESS,
  STATIONS_URL,
  stationUrl,
} from "./source.ts";

const SKEW_MS = 10 * 60_000;
const NUMBER = /^-?\d+(\.\d+)?$/;
const fail = (message: string): never => {
  throw new Error(message);
};
const t = (iso: string | null, where: string) => {
  if (iso === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(iso) || Number.isNaN(Date.parse(iso)))
    fail(`${where}: date is not UTC ISO (${iso})`);
  return Date.parse(iso);
};
const valueOk = (value: unknown, text: unknown) =>
  typeof value === "number" && typeof text === "string" && NUMBER.test(text) && Number(text) === value;

export function validateCoast(s: CoastSnapshot): void {
  if (s.schemaVersion !== COAST_SCHEMA_VERSION) fail(`coast: schema version ${s.schemaVersion}`);
  if (JSON.stringify(s.source) !== JSON.stringify(COAST)) fail("coast: source differs from the declared one");
  if (
    s.sourceFreshness.currentMinutes !== COAST_FRESHNESS.currentMinutes ||
    s.sourceFreshness.staleMinutes !== COAST_FRESHNESS.staleMinutes
  )
    fail("coast: freshness thresholds differ from the documented ones");
  if (
    s.readingFreshness.currentMinutes !== READING_FRESHNESS.currentMinutes ||
    s.readingFreshness.staleMinutes !== READING_FRESHNESS.staleMinutes
  )
    fail("coast: per-reading freshness thresholds differ from the documented ones");
  if (s.contentSha256 !== contentHash(s.data)) fail("coast: the content SHA-256 does not match");
  const retrieved = t(s.retrievedAt, "mar retrievedAt");
  const attempted = t(s.lastAttempt.at, "mar lastAttempt")!;
  const stations = s.data.stations;
  if (retrieved === null) {
    if (stations.length || s.data.weather.length || s.lastAttempt.ok || s.provenance.requests.length)
      fail("coast: no good copy but has data");
    return;
  }
  if (attempted < retrieved) fail("coast: the last attempt is older than the last good copy");
  if (s.lastAttempt.ok && attempted !== retrieved) fail("coast: successful attempt with a different time");
  if (!s.lastAttempt.ok && !s.lastAttempt.error) fail("coast: failed attempt without a reason");
  if (!s.provenance.requests.some((r) => r.name === "stations" && r.url === STATIONS_URL && r.required))
    fail("coast: the station list is missing");
  for (const r of s.provenance.requests)
    if (
      !/^[0-9a-f]{64}$/.test(r.sha256) ||
      r.bytes <= 0 ||
      !(r.url.startsWith(DATA_API) || r.url === STATIONS_URL)
    )
      fail(`coast: request ${r.name} without a valid fingerprint`);

  const ids = new Set<string>();
  for (const st of stations) {
    const where = `coast ${st.id}`;
    if (!/^\d{7}$/.test(st.id)) fail(`${where}: invalid station ID`);
    if (ids.has(st.id)) fail(`${where}: duplicate station`);
    ids.add(st.id);
    if (!s.provenance.requests.some((r) => r.name === "water_level" && r.station === st.id && r.required))
      fail(`${where}: the water level request is missing`);
    if (st.url !== stationUrl(st.id)) fail(`${where}: link differs from the official one`);
    if (
      st.latitude !== null &&
      st.longitude !== null &&
      (!(st.latitude >= PR_BOX.minLat && st.latitude <= PR_BOX.maxLat) ||
        !(st.longitude >= PR_BOX.minLon && st.longitude <= PR_BOX.maxLon))
    )
      fail(`${where}: coordenadas fuera de Puerto Rico`);
    const wl = st.waterLevel;
    if (wl === null) {
      if (!st.waterLevelNote) fail(`${where}: no level and no reason`);
    } else {
      if (st.waterLevelNote !== null) fail(`${where}: level with a missing-reason`);
      if (!valueOk(wl.value, wl.valueText)) fail(`${where}: the level is not the published one`);
      const at = t(wl.observedAt, `${where} observedAt`)!;
      if (at > retrieved + SKEW_MS) fail(`${where}: observation in the future`);
      const expected = wl.qualityFlag === "p" ? "provisional" : wl.qualityFlag === "v" ? "verified" : null;
      if (wl.quality !== expected) fail(`${where}: quality differs from the NOAA flag`);
    }
    if (st.tides !== null) {
      if (!st.tides.length) fail(`${where}: empty tides (must be null)`);
      let prev = -Infinity;
      for (const tide of st.tides) {
        const at = t(tide.at, `${where} marea`)!;
        if (at <= prev) fail(`${where}: mareas fuera de orden`);
        prev = at;
        if (tide.type !== "H" && tide.type !== "L") fail(`${where}: invalid tide type`);
        if (!valueOk(tide.value, tide.valueText)) fail(`${where}: the tide is not the published one`);
      }
    }
  }
  for (const id of Object.keys(KNOWN_STATIONS)) if (!ids.has(id)) fail(`coast: missing station ${id}`);
  if (!stations.some((st) => st.waterLevel)) fail("coast: no station with a water level");
  for (const w of s.data.weather) {
    if (!ids.has(w.stationId)) fail(`coast: weather from an unknown station ${w.stationId}`);
    for (const r of [w.airTemperatureF, w.waterTemperatureF, w.airPressureMb])
      if (r && !valueOk(r.value, r.valueText)) fail(`coast ${w.stationId}: weather with a value different from the published one`);
    if (w.wind && w.wind.speedKnots !== null && !valueOk(w.wind.speedKnots, w.wind.speedText))
      fail(`coast ${w.stationId}: wind different from the published one`);
  }
  if (
    JSON.stringify(countReadings(stations, new Date(retrieved))) !== JSON.stringify(s.readingFreshness.atRetrieval)
  )
    fail("coast: per-reading freshness counts do not match");
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
  const s = JSON.parse(readFileSync(join(root, COAST_OUTPUT), "utf8")) as CoastSnapshot;
  try {
    validateCoast(s);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
  const f = freshness(s.retrievedAt, new Date(), s.sourceFreshness);
  const c = s.readingFreshness.atRetrieval;
  console.log(
    `Coast valid. Source: ${f} (retrieved ${s.retrievedAt ?? "never"}). Stations: ${s.data.stations.length}; at retrieval, recent readings ${c.CURRENT}, a few hours old ${c.AGING}, no recent data ${c.STALE}, no level ${c.NO_DATA}.`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
