/**
 * CO-OPS responses to the coast snapshot. Pure: no network, no file system.
 *
 * A missing reading is null, never 0. A station that NOAA lists for Puerto
 * Rico but that returns no recent water level stays in the snapshot with
 * `waterLevel: null` and the reason NOAA gave, so it is shown as "no reading"
 * instead of disappearing or reading as 0. NOAA's quality flag is kept as
 * published (q=p provisional, q=v verified).
 */
import { contentHash, sha256 } from "../live/normalize.ts";
import {
  COAST,
  COAST_FRESHNESS,
  COAST_SCHEMA_VERSION,
  KNOWN_STATIONS,
  READING_FRESHNESS,
  WEATHER_PRODUCTS,
  WEATHER_STATIONS,
  stationUrl,
  type WeatherProduct,
} from "./source.ts";

export { contentHash, sha256 };

export type Attempt = { at: string; ok: boolean; error: string | null };

export type RequestRecord = {
  name: string;
  station: string | null;
  url: string;
  sha256: string;
  bytes: number;
  required: boolean;
};

export type Quality = "provisional" | "verified" | null;

export type WaterLevel = {
  observedAt: string;
  value: number;
  valueText: string;
  quality: Quality;
  qualityFlag: string | null;
  flags: string | null;
};

export type Tide = { at: string; type: "H" | "L"; value: number; valueText: string };

export type Reading = { observedAt: string; value: number; valueText: string };

export type Wind = {
  observedAt: string;
  speedKnots: number | null;
  speedText: string | null;
  gustKnots: number | null;
  gustText: string | null;
  directionDeg: number | null;
  directionCardinal: string | null;
};

export type Weather = {
  stationId: string;
  airTemperatureF: Reading | null;
  waterTemperatureF: Reading | null;
  wind: Wind | null;
  airPressureMb: Reading | null;
};

export type CoastStation = {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  url: string;
  waterLevel: WaterLevel | null;
  /** Why there is no water level, as NOAA said it. Null when there is a reading. */
  waterLevelNote: string | null;
  tides: Tide[] | null;
};

export type CoastData = { stations: CoastStation[]; weather: Weather[] };

export type CoastSnapshot = {
  schemaVersion: number;
  source: typeof COAST;
  generated: string;
  retrievedAt: string | null;
  lastAttempt: Attempt;
  sourceFreshness: { currentMinutes: number; staleMinutes: number };
  readingFreshness: {
    currentMinutes: number;
    staleMinutes: number;
    basis: string;
    atRetrieval: Record<"CURRENT" | "AGING" | "STALE" | "NO_DATA", number>;
  };
  contentSha256: string;
  provenance: { requests: RequestRecord[]; predictionsFrom: string | null };
  data: CoastData;
};

export const READING_BASIS =
  "Por lectura, no por copia: minutos desde la hora en que la estación midió el nivel (no desde la obtención). Sin nivel publicado: NO_DATA.";

const GENERATED = "GENERADO por scripts/coast/update.ts. NO EDITAR A MANO.";

/** Raw responses, as text, keyed by request. */
export type CoastRaw = {
  stations: string;
  waterLevel: Record<string, string>;
  predictions: Record<string, string>;
  weather: Record<string, Partial<Record<WeatherProduct, string>>>;
};

const NUMBER = /^-?\d+(\.\d+)?$/;

/** "2026-12-19 15:42" in GMT to "2026-12-19T15:42:00.000Z". Null if not that shape. */
export function coopsTime(t: unknown): string | null {
  if (typeof t !== "string" || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(t)) return null;
  const iso = `${t.replace(" ", "T")}:00.000Z`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

function num(v: unknown): { value: number; text: string } | null {
  if (typeof v !== "string") return null;
  const text = v.trim();
  if (!NUMBER.test(text)) return null;
  return { value: Number(text), text };
}

function parse(text: string | undefined): Record<string, unknown> | null {
  if (text === undefined) return null;
  try {
    const v = JSON.parse(text) as unknown;
    return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const errorOf = (v: Record<string, unknown> | null): string | null => {
  const e = v?.error;
  if (typeof e === "object" && e !== null && typeof (e as { message?: unknown }).message === "string")
    return (e as { message: string }).message.trim();
  return null;
};

export type MetaStation = { id: string; name: string; latitude: number | null; longitude: number | null };

/** Puerto Rico stations in the metadata list (state PR), plus the known five. */
export function prStations(metadataText: string): MetaStation[] {
  const meta = parse(metadataText);
  if (!meta || !Array.isArray(meta.stations)) throw new Error("coast: la lista de estaciones no tiene stations");
  const out = new Map<string, MetaStation>();
  for (const s of meta.stations as Record<string, unknown>[]) {
    if (s.state !== "PR" || typeof s.id !== "string") continue;
    const lat = typeof s.lat === "number" ? s.lat : null;
    const lon = typeof s.lng === "number" ? s.lng : null;
    out.set(s.id, { id: s.id, name: typeof s.name === "string" ? s.name : s.id, latitude: lat, longitude: lon });
  }
  for (const [id, name] of Object.entries(KNOWN_STATIONS))
    if (!out.has(id)) out.set(id, { id, name, latitude: null, longitude: null });
  return [...out.values()].sort((a, b) => a.id.localeCompare(b.id));
}

export function parseWaterLevel(text: string | undefined): { level: WaterLevel | null; note: string | null } {
  const v = parse(text);
  if (!v) return { level: null, note: "sin respuesta" };
  const err = errorOf(v);
  if (err) return { level: null, note: err };
  const row = Array.isArray(v.data) ? (v.data[0] as Record<string, unknown> | undefined) : undefined;
  if (!row) return { level: null, note: "sin dato" };
  const at = coopsTime(row.t);
  const n = num(row.v);
  if (!at || !n) return { level: null, note: "sin dato" };
  const q = typeof row.q === "string" ? row.q : null;
  return {
    level: {
      observedAt: at,
      value: n.value,
      valueText: n.text,
      quality: q === "p" ? "provisional" : q === "v" ? "verified" : null,
      qualityFlag: q,
      flags: typeof row.f === "string" ? row.f : null,
    },
    note: null,
  };
}

export function parsePredictions(text: string | undefined): Tide[] | null {
  const v = parse(text);
  if (!v || errorOf(v) || !Array.isArray(v.predictions)) return null;
  const out: Tide[] = [];
  for (const p of v.predictions as Record<string, unknown>[]) {
    const at = coopsTime(p.t);
    const n = num(p.v);
    if (!at || !n || (p.type !== "H" && p.type !== "L")) continue;
    out.push({ at, type: p.type, value: n.value, valueText: n.text });
  }
  return out.length ? out.sort((a, b) => a.at.localeCompare(b.at)) : null;
}

function parseReading(text: string | undefined): Reading | null {
  const v = parse(text);
  if (!v || errorOf(v) || !Array.isArray(v.data)) return null;
  const row = v.data[0] as Record<string, unknown> | undefined;
  const at = coopsTime(row?.t);
  const n = num(row?.v);
  return at && n ? { observedAt: at, value: n.value, valueText: n.text } : null;
}

function parseWind(text: string | undefined): Wind | null {
  const v = parse(text);
  if (!v || errorOf(v) || !Array.isArray(v.data)) return null;
  const row = v.data[0] as Record<string, unknown> | undefined;
  const at = coopsTime(row?.t);
  if (!at) return null;
  const s = num(row?.s);
  const g = num(row?.g);
  const d = num(row?.d);
  if (!s && !g) return null;
  return {
    observedAt: at,
    speedKnots: s?.value ?? null,
    speedText: s?.text ?? null,
    gustKnots: g?.value ?? null,
    gustText: g?.text ?? null,
    directionDeg: d?.value ?? null,
    directionCardinal: typeof row?.dr === "string" && row.dr.trim() ? row.dr.trim() : null,
  };
}

export function readingState(
  observedAt: string | null,
  now: Date,
): "CURRENT" | "AGING" | "STALE" | "NO_DATA" {
  if (!observedAt) return "NO_DATA";
  const age = (now.getTime() - Date.parse(observedAt)) / 60000;
  if (!Number.isFinite(age)) return "NO_DATA";
  if (age <= READING_FRESHNESS.currentMinutes) return "CURRENT";
  if (age <= READING_FRESHNESS.staleMinutes) return "AGING";
  return "STALE";
}

export function countReadings(stations: CoastStation[], at: Date) {
  const c = { CURRENT: 0, AGING: 0, STALE: 0, NO_DATA: 0 };
  for (const s of stations) c[readingState(s.waterLevel?.observedAt ?? null, at)] += 1;
  return c;
}

export function normalizeCoast(raw: CoastRaw, retrievedAt: string): CoastData {
  const stations: CoastStation[] = prStations(raw.stations).map((m) => {
    const { level, note } = parseWaterLevel(raw.waterLevel[m.id]);
    return {
      id: m.id,
      name: m.name,
      latitude: m.latitude,
      longitude: m.longitude,
      url: stationUrl(m.id),
      waterLevel: level,
      waterLevelNote: level ? null : note,
      tides: parsePredictions(raw.predictions[m.id]),
    };
  });
  const weather: Weather[] = [];
  for (const id of WEATHER_STATIONS) {
    const w = raw.weather[id] ?? {};
    const entry: Weather = {
      stationId: id,
      airTemperatureF: parseReading(w.air_temperature),
      waterTemperatureF: parseReading(w.water_temperature),
      wind: parseWind(w.wind),
      airPressureMb: parseReading(w.air_pressure),
    };
    if (entry.airTemperatureF || entry.waterTemperatureF || entry.wind || entry.airPressureMb) weather.push(entry);
  }
  void WEATHER_PRODUCTS;
  void retrievedAt;
  return { stations, weather };
}

export function coastSnapshot(args: {
  retrievedAt: string | null;
  lastAttempt: Attempt;
  requests: RequestRecord[];
  predictionsFrom: string | null;
  data: CoastData;
}): CoastSnapshot {
  return {
    schemaVersion: COAST_SCHEMA_VERSION,
    source: { ...COAST },
    generated: GENERATED,
    retrievedAt: args.retrievedAt,
    lastAttempt: args.lastAttempt,
    sourceFreshness: { ...COAST_FRESHNESS },
    readingFreshness: {
      ...READING_FRESHNESS,
      basis: READING_BASIS,
      atRetrieval: countReadings(args.data.stations, new Date(args.retrievedAt ?? 0)),
    },
    contentSha256: contentHash(args.data),
    provenance: { requests: args.requests, predictionsFrom: args.predictionsFrom },
    data: args.data,
  };
}

const EMPTY: CoastData = { stations: [], weather: [] };

/** A failed attempt keeps the last good copy and records the attempt. */
export function recordCoastFailure(previous: CoastSnapshot | null, attempt: Attempt): CoastSnapshot {
  if (previous && previous.retrievedAt)
    return coastSnapshot({
      retrievedAt: previous.retrievedAt,
      lastAttempt: attempt,
      requests: previous.provenance.requests,
      predictionsFrom: previous.provenance.predictionsFrom,
      data: previous.data,
    });
  return coastSnapshot({ retrievedAt: null, lastAttempt: attempt, requests: [], predictionsFrom: null, data: EMPTY });
}

export function stableCoastJson(s: CoastSnapshot): string {
  const { data, ...rest } = s;
  const rows = (list: unknown[]) =>
    list.length === 0 ? "[]" : `[\n${list.map((r) => "  " + JSON.stringify(r)).join(",\n")}\n ]`;
  const head = JSON.stringify(
    { ...rest, data: { stations: "@@STATIONS@@", weather: "@@WEATHER@@" } },
    null,
    1,
  );
  return (
    head.replace('"@@STATIONS@@"', rows(data.stations)).replace('"@@WEATHER@@"', rows(data.weather)) + "\n"
  );
}
