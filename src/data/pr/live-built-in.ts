/**
 * When each built-in live copy was retrieved, and its freshness thresholds:
 * the fallback for the live strip when /live/status.json does not answer.
 * Generated from data/current (scripts/live/built-in-status.ts), so only
 * these few fields reach the browser, never the readings.
 */
import status from "./live-built-in.generated.json";
import type { Thresholds } from "./currentModel";

export type BuiltInSource = { retrievedAt: string | null; freshness: Thresholds };

export const BUILT_IN_STATUS: { nws: BuiltInSource; earthquakes: BuiltInSource; water: BuiltInSource; coast: BuiltInSource } = {
  nws: status.nws,
  earthquakes: status.earthquakes,
  water: status.water,
  coast: status.coast,
};
