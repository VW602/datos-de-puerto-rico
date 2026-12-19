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
    fail(`${where}: fecha no es UTC ISO (${iso})`);
  return Date.parse(iso);
};
const valueOk = (value: unknown, text: unknown) =>
  typeof value === "number" && typeof text === "string" && NUMBER.test(text) && Number(text) === value;

export function validateCoast(s: CoastSnapshot): void {
  if (s.schemaVersion !== COAST_SCHEMA_VERSION) fail(`mar: versión de esquema ${s.schemaVersion}`);
  if (JSON.stringify(s.source) !== JSON.stringify(COAST)) fail("mar: fuente distinta de la declarada");
  if (
    s.sourceFreshness.currentMinutes !== COAST_FRESHNESS.currentMinutes ||
    s.sourceFreshness.staleMinutes !== COAST_FRESHNESS.staleMinutes
  )
    fail("mar: umbrales de frescura distintos de los documentados");
  if (
    s.readingFreshness.currentMinutes !== READING_FRESHNESS.currentMinutes ||
    s.readingFreshness.staleMinutes !== READING_FRESHNESS.staleMinutes
  )
    fail("mar: umbrales de frescura por lectura distintos de los documentados");
  if (s.contentSha256 !== contentHash(s.data)) fail("mar: el SHA-256 del contenido no coincide");
  const retrieved = t(s.retrievedAt, "mar retrievedAt");
  const attempted = t(s.lastAttempt.at, "mar lastAttempt")!;
  const stations = s.data.stations;
  if (retrieved === null) {
    if (stations.length || s.data.weather.length || s.lastAttempt.ok || s.provenance.requests.length)
      fail("mar: sin copia buena pero con datos");
    return;
  }
  if (attempted < retrieved) fail("mar: el último intento es anterior a la última copia buena");
  if (s.lastAttempt.ok && attempted !== retrieved) fail("mar: intento exitoso con hora distinta");
  if (!s.lastAttempt.ok && !s.lastAttempt.error) fail("mar: intento fallido sin razón");
  if (!s.provenance.requests.some((r) => r.name === "stations" && r.url === STATIONS_URL && r.required))
    fail("mar: falta la lista de estaciones");
  for (const r of s.provenance.requests)
    if (
      !/^[0-9a-f]{64}$/.test(r.sha256) ||
      r.bytes <= 0 ||
      !(r.url.startsWith(DATA_API) || r.url === STATIONS_URL)
    )
      fail(`mar: solicitud ${r.name} sin huella válida`);

  const ids = new Set<string>();
  for (const st of stations) {
    const where = `mar ${st.id}`;
    if (!/^\d{7}$/.test(st.id)) fail(`${where}: ID de estación inválido`);
    if (ids.has(st.id)) fail(`${where}: estación repetida`);
    ids.add(st.id);
    if (!s.provenance.requests.some((r) => r.name === "water_level" && r.station === st.id && r.required))
      fail(`${where}: falta la solicitud de nivel de agua`);
    if (st.url !== stationUrl(st.id)) fail(`${where}: enlace distinto del oficial`);
    if (
      st.latitude !== null &&
      st.longitude !== null &&
      (!(st.latitude >= PR_BOX.minLat && st.latitude <= PR_BOX.maxLat) ||
        !(st.longitude >= PR_BOX.minLon && st.longitude <= PR_BOX.maxLon))
    )
      fail(`${where}: coordenadas fuera de Puerto Rico`);
    const wl = st.waterLevel;
    if (wl === null) {
      if (!st.waterLevelNote) fail(`${where}: sin nivel y sin razón`);
    } else {
      if (st.waterLevelNote !== null) fail(`${where}: nivel con razón de ausencia`);
      if (!valueOk(wl.value, wl.valueText)) fail(`${where}: el nivel no es el publicado`);
      const at = t(wl.observedAt, `${where} observedAt`)!;
      if (at > retrieved + SKEW_MS) fail(`${where}: observación en el futuro`);
      const expected = wl.qualityFlag === "p" ? "provisional" : wl.qualityFlag === "v" ? "verified" : null;
      if (wl.quality !== expected) fail(`${where}: calidad distinta de la bandera de NOAA`);
    }
    if (st.tides !== null) {
      if (!st.tides.length) fail(`${where}: mareas vacías (debe ser null)`);
      let prev = -Infinity;
      for (const tide of st.tides) {
        const at = t(tide.at, `${where} marea`)!;
        if (at <= prev) fail(`${where}: mareas fuera de orden`);
        prev = at;
        if (tide.type !== "H" && tide.type !== "L") fail(`${where}: tipo de marea inválido`);
        if (!valueOk(tide.value, tide.valueText)) fail(`${where}: la marea no es la publicada`);
      }
    }
  }
  for (const id of Object.keys(KNOWN_STATIONS)) if (!ids.has(id)) fail(`mar: falta la estación ${id}`);
  if (!stations.some((st) => st.waterLevel)) fail("mar: ninguna estación con nivel de agua");
  for (const w of s.data.weather) {
    if (!ids.has(w.stationId)) fail(`mar: clima de estación desconocida ${w.stationId}`);
    for (const r of [w.airTemperatureF, w.waterTemperatureF, w.airPressureMb])
      if (r && !valueOk(r.value, r.valueText)) fail(`mar ${w.stationId}: clima con valor distinto del publicado`);
    if (w.wind && w.wind.speedKnots !== null && !valueOk(w.wind.speedKnots, w.wind.speedText))
      fail(`mar ${w.stationId}: viento distinto del publicado`);
  }
  if (
    JSON.stringify(countReadings(stations, new Date(retrieved))) !== JSON.stringify(s.readingFreshness.atRetrieval)
  )
    fail("mar: conteos de frescura por lectura no coinciden");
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
    `Mar válido. Fuente: ${f} (obtenido ${s.retrievedAt ?? "nunca"}). Estaciones: ${s.data.stations.length}; al obtener, lecturas recientes ${c.CURRENT}, de hace unas horas ${c.AGING}, sin dato reciente ${c.STALE}, sin nivel ${c.NO_DATA}.`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
