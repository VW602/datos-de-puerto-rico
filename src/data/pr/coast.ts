/**
 * Coast now ("Mar ahora"): the validated NOAA CO-OPS snapshot written by
 * scripts/coast/update.ts. The site never calls NOAA. Loaded on demand, when
 * the reader opens the coast pill, so it stays out of the initial bundle.
 */
import type { CoastSnapshot, CoastStation, Tide, Weather } from "../../../scripts/coast/normalize.ts";
import { freshness, type Freshness } from "./currentModel";
import { LIVE_ROUTES, isCoastSnapshot, readLiveRoute } from "./liveData";

export type { CoastSnapshot, CoastStation, Tide, Weather };

/** The same-origin /live/coast.json route (newest valid copy), or the built-in copy if that fails. */
export const loadCoast = async (): Promise<CoastSnapshot> =>
  (await readLiveRoute(LIVE_ROUTES.coast, isCoastSnapshot)) ??
  import("../../../data/current/noaa-coast.json").then((m) => m.default as unknown as CoastSnapshot);

export const coastFreshness = (s: CoastSnapshot, now: Date): Freshness =>
  freshness(s.retrievedAt, now, s.sourceFreshness);

export type ReadingState = "CURRENT" | "AGING" | "STALE" | "NO_DATA";

/** One reading's state by its own observation time. */
export function readingState(observedAt: string | null, now: Date, t: { currentMinutes: number; staleMinutes: number }): ReadingState {
  if (!observedAt) return "NO_DATA";
  const age = (now.getTime() - Date.parse(observedAt)) / 60000;
  if (!Number.isFinite(age)) return "NO_DATA";
  if (age <= t.currentMinutes) return "CURRENT";
  if (age <= t.staleMinutes) return "AGING";
  return "STALE";
}

/** Stations with a published water level, in the order NOAA lists them (by station ID). */
export const reportingStations = (s: CoastSnapshot) => s.data.stations.filter((st) => st.waterLevel !== null);

/** Stations NOAA lists for Puerto Rico with no recent water level. */
export const silentStations = (s: CoastSnapshot) => s.data.stations.filter((st) => st.waterLevel === null);

/** The next predicted high and the next predicted low strictly after `at`, or null if not in the saved predictions. */
export function nextTides(tides: Tide[] | null, at: Date): { high: Tide | null; low: Tide | null } {
  if (!tides) return { high: null, low: null };
  const later = tides.filter((x) => Date.parse(x.at) > at.getTime());
  return {
    high: later.find((x) => x.type === "H") ?? null,
    low: later.find((x) => x.type === "L") ?? null,
  };
}
