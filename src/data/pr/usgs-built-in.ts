/**
 * The built-in USGS earthquake copy (data/current/usgs-earthquakes.json), in its
 * own module: only the earthquake panel loads it, never the alert strip.
 */
import usgs from "../../../data/current/usgs-earthquakes.json";
import type { UsgsSnapshot } from "./current";

export const USGS_SNAPSHOT = usgs as unknown as UsgsSnapshot;
