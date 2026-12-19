/**
 * COAST UPDATE (needs network): latest NOAA CO-OPS water levels, tide
 * predictions and coastal weather for Puerto Rico, written to the validated
 * snapshot data/current/noaa-coast.json.
 *
 *   npm run data:coast:update
 *
 * Requests, with an honest User-Agent, a timeout and at most one retry a
 * minute later:
 *   REQUIRED station list (metadata API), Puerto Rico stations
 *   REQUIRED latest water_level (MLLW, feet) for each station
 *   OPTIONAL high/low tide predictions for 48 hours from 00:00 AST today
 *   OPTIONAL coastal weather at San Juan (air and water temperature, wind,
 *            barometric pressure)
 * A REQUIRED failure keeps the last known good snapshot and records the
 * attempt (exit 1); it never becomes zero stations or a water level of 0.
 * A station that answers "no data" is kept with a null reading. An OPTIONAL
 * failure leaves tides or weather null. The site build never runs this.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { USER_AGENT } from "../live/source.ts";
import { atomicWrite, fetchOnce } from "../live/update.ts";
import { RAW_CACHE_DIR } from "../live/source.ts";
import { validateCoast } from "./check.ts";
import {
  coastSnapshot,
  normalizeCoast,
  prStations,
  recordCoastFailure,
  sha256,
  stableCoastJson,
  type CoastRaw,
  type CoastSnapshot,
  type RequestRecord,
} from "./normalize.ts";
import {
  COAST_OUTPUT,
  COAST_RAW_PREFIX,
  STATIONS_URL,
  WEATHER_PRODUCTS,
  WEATHER_STATIONS,
  astDay,
  predictionsUrl,
  waterLevelUrl,
  weatherUrl,
} from "./source.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");

async function get(
  name: string,
  station: string | null,
  url: string,
  required: boolean,
  records: RequestRecord[],
): Promise<string> {
  const fetched = await getJson(url);
  const file = `${COAST_RAW_PREFIX}-${name}${station ? `-${station}` : ""}.json`;
  atomicWrite(join(ROOT, RAW_CACHE_DIR, file), fetched.text);
  records.push({
    name,
    station,
    url,
    sha256: sha256(fetched.text),
    bytes: Buffer.byteLength(fetched.text),
    required,
  });
  return fetched.text;
}

/**
 * One GET. CO-OPS answers some "no data" cases with HTTP 400 and a JSON
 * {"error": {"message": ...}} body (for example "There is no MLLW for the
 * station"). That body is an answer about the station, not an outage, so it is
 * returned as is and the station keeps a null reading. Anything else goes
 * through the shared fetch (timeout, one retry a minute later).
 */
async function getJson(url: string): Promise<{ text: string }> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  if (response && response.status === 400) {
    const text = await response.text();
    const body = JSON.parse(text) as { error?: { message?: unknown } };
    if (typeof body?.error?.message === "string") return { text };
  }
  const fetched = await fetchOnce(url, "application/json", { etag: null, text: null });
  JSON.parse(fetched.text);
  return fetched;
}

function readSnapshot(): CoastSnapshot | null {
  const path = join(ROOT, COAST_OUTPUT);
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as CoastSnapshot) : null;
}

async function main() {
  const previous = readSnapshot();
  const started = new Date().toISOString();
  const records: RequestRecord[] = [];
  try {
    const raw: CoastRaw = { stations: "", waterLevel: {}, predictions: {}, weather: {} };
    raw.stations = await get("stations", null, STATIONS_URL, true, records);
    const stations = prStations(raw.stations);
    if (!stations.length) throw new Error("coast: la lista no trae estaciones de Puerto Rico");
    for (const s of stations) raw.waterLevel[s.id] = await get("water_level", s.id, waterLevelUrl(s.id), true, records);
    const retrievedAt = new Date().toISOString();
    const day = astDay(retrievedAt);
    for (const s of stations) {
      try {
        raw.predictions[s.id] = await get("predictions", s.id, predictionsUrl(s.id, day), false, records);
      } catch (error) {
        console.error(`predictions ${s.id} (opcional) falló: ${error instanceof Error ? error.message : error}`);
      }
    }
    for (const id of WEATHER_STATIONS) {
      raw.weather[id] = {};
      for (const product of WEATHER_PRODUCTS) {
        try {
          raw.weather[id][product] = await get(product, id, weatherUrl(id, product), false, records);
        } catch (error) {
          console.error(`${product} ${id} (opcional) falló: ${error instanceof Error ? error.message : error}`);
        }
      }
    }
    const data = normalizeCoast(raw, retrievedAt);
    if (!data.stations.some((s) => s.waterLevel))
      throw new Error("coast: ninguna estación de Puerto Rico publicó un nivel de agua");
    const snapshot = coastSnapshot({
      retrievedAt,
      lastAttempt: { at: retrievedAt, ok: true, error: null },
      requests: records,
      predictionsFrom: day,
      data,
    });
    validateCoast(snapshot);
    atomicWrite(join(ROOT, COAST_OUTPUT), stableCoastJson(snapshot));
    const withLevel = data.stations.filter((s) => s.waterLevel);
    console.log(
      `mar: ${data.stations.length} estaciones de PR, ${withLevel.length} con nivel de agua (${withLevel
        .map((s) => `${s.id} ${s.waterLevel!.valueText} ft ${s.waterLevel!.observedAt}`)
        .join("; ")}); con mareas: ${data.stations.filter((s) => s.tides).length}; clima costero: ${
        data.weather.length
      }; ${retrievedAt}`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const failed = recordCoastFailure(previous, { at: started, ok: false, error: message.slice(0, 200) });
    atomicWrite(join(ROOT, COAST_OUTPUT), stableCoastJson(failed));
    console.error(
      `mar: falló (${message}). Se conserva la última copia buena${previous?.retrievedAt ? ` del ${previous.retrievedAt}` : " (no hay ninguna)"}.`,
    );
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
