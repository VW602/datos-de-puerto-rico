/**
 * Coast now: NOAA Center for Operational Oceanographic Products and Services
 * (CO-OPS) tide and water level stations in Puerto Rico, through the CO-OPS
 * Data API (api.tidesandcurrents.noaa.gov). Shared by update (network) and
 * check (offline).
 *
 * Architecture, as for alerts, earthquakes and water: source, updater,
 * validated snapshot (data/current/noaa-coast.json), /live/coast.json. The
 * browser never calls NOAA and the build never fetches. Exact responses stay
 * in the git-ignored cache (.cache/live/raw).
 */

export const COAST_SCHEMA_VERSION = 1;
export const COAST_OUTPUT = "data/current/noaa-coast.json";
export const COAST_RAW_PREFIX = "noaa-coast";

export const DATA_API = "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter";
export const METADATA_API = "https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi";
export const STATIONS_URL = `${METADATA_API}/stations.json?type=waterlevels`;

export const COAST = {
  agency: "NOAA National Ocean Service, Center for Operational Oceanographic Products and Services (CO-OPS)",
  service: "NOAA CO-OPS Data API (datagetter) and Metadata API (stations)",
  endpoint: DATA_API,
  metadata: STATIONS_URL,
  docs: "https://api.tidesandcurrents.noaa.gov/api/prod/",
  terms: "https://oceanservice.noaa.gov/disclaimer.html",
  web: "https://tidesandcurrents.noaa.gov/",
  attribution:
    "Fuente: NOAA, National Ocean Service, Center for Operational Oceanographic Products and Services (CO-OPS). Datos de dominio público; NOAA no respalda este sitio. Las lecturas recientes son provisionales y pueden revisarse.",
} as const;

/** Official station page. */
export const stationUrl = (id: string) => `https://tidesandcurrents.noaa.gov/stationhome.html?id=${id}`;

/**
 * Stations always listed, even if the metadata list ever leaves them out:
 * the five Puerto Rico stations that reported water levels on 2026-12-19.
 */
export const KNOWN_STATIONS: Record<string, string> = {
  "9755371": "San Juan, La Puntilla, San Juan Bay",
  "9752235": "Culebra",
  "9752695": "Esperanza, Vieques Island",
  "9759394": "Mayaguez",
  "9759938": "Mona Island",
};

/** Stations asked for coastal weather (air and water temperature, wind, pressure), where offered. */
export const WEATHER_STATIONS = ["9755371"];
export const WEATHER_PRODUCTS = ["air_temperature", "water_temperature", "wind", "air_pressure"] as const;
export type WeatherProduct = (typeof WEATHER_PRODUCTS)[number];

/** Snapshot freshness (minutes since the last successful retrieval). The refresh runs every 15 minutes. */
export const COAST_FRESHNESS = { currentMinutes: 30, staleMinutes: 60 } as const;

/**
 * Reading freshness, per reading, by the reading's own observation time:
 * CO-OPS publishes a water level every 6 minutes. Recent up to 1 hour, aging
 * up to 3 hours, stale after that.
 */
export const READING_FRESHNESS = { currentMinutes: 60, staleMinutes: 180 } as const;

/** Puerto Rico and its islands (Mona, Vieques, Culebra), for coordinate checks. */
export const PR_BOX = { minLat: 17.8, maxLat: 18.6, minLon: -68.0, maxLon: -65.1 } as const;

/** Hours of tide predictions requested, from 00:00 AST today, so the next tide is covered past midnight. */
export const PREDICTION_HOURS = 48;

export const waterLevelUrl = (id: string) =>
  `${DATA_API}?station=${id}&product=water_level&datum=MLLW&units=english&time_zone=gmt&date=latest&format=json&application=datos.tn242.com`;

export const predictionsUrl = (id: string, beginDate: string) =>
  `${DATA_API}?station=${id}&product=predictions&datum=MLLW&interval=hilo&units=english&time_zone=gmt&begin_date=${beginDate}&range=${PREDICTION_HOURS}&format=json&application=datos.tn242.com`;

export const weatherUrl = (id: string, product: WeatherProduct) =>
  `${DATA_API}?station=${id}&product=${product}&units=english&time_zone=gmt&date=latest&format=json&application=datos.tn242.com`;

/** YYYYMMDD of the Puerto Rico (AST, UTC-4, no daylight saving) day of an instant. */
export function astDay(iso: string): string {
  return new Date(Date.parse(iso) - 4 * 3600_000).toISOString().slice(0, 10).replace(/-/g, "");
}
