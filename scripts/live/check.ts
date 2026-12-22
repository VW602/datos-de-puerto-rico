/**
 * CURRENT DATA CHECK (offline): validates data/current/*.json. Part of
 * `npm run data:check`.
 *
 *   npm run data:live:check
 *
 * Fails on a broken snapshot (schema, hashes, timestamps, duplicate IDs,
 * ranges, coordinates, alert lifecycle, freshness metadata). An OLD snapshot
 * is not broken: it is reported with its freshness state, and the site shows
 * it as stale. If the exact response is still in the local cache, it also
 * checks that normalizing it again gives the same data.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { freshness } from "../../src/data/pr/currentModel.ts";
import {
  contentHash,
  inRegion,
  normalizeNws,
  normalizeUsgs,
  sha256,
  type NwsData,
  type Snapshot,
  type UsgsData,
} from "./normalize.ts";
import {
  FRESHNESS,
  LIVE_SCHEMA_VERSION,
  NWS,
  NWS_DESCRIPTION_MAX,
  NWS_FIELDS,
  NWS_INSTRUCTION_MAX,
  NWS_OUTPUT,
  NWS_SEVERITIES,
  RAW_CACHE_DIR,
  REGION,
  USGS,
  USGS_FIELDS,
  USGS_OUTPUT,
} from "./source.ts";

/** Clock skew allowed between a source's timestamps and our retrieval time. */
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

function validateCommon<T>(
  s: Snapshot<T>,
  source: typeof NWS | typeof USGS,
  fresh: { currentMinutes: number; staleMinutes: number },
  list: unknown[],
  name: string,
): number | null {
  if (s.schemaVersion !== LIVE_SCHEMA_VERSION) fail(`${name}: schema version ${s.schemaVersion}`);
  if (JSON.stringify(s.source) !== JSON.stringify(source))
    fail(`${name}: source differs from the declared one`);
  if (JSON.stringify(s.freshness) !== JSON.stringify(fresh))
    fail(`${name}: freshness thresholds differ from the documented ones`);
  if (s.contentSha256 !== contentHash(s.data)) fail(`${name}: the content SHA-256 does not match`);
  const retrieved = t(s.retrievedAt, `${name} retrievedAt`);
  const attempted = t(s.lastAttempt.at, `${name} lastAttempt`);
  if (retrieved === null) {
    // Never retrieved: nothing may pose as data.
    if (list.length !== 0 || s.raw !== null || s.lastAttempt.ok)
      fail(`${name}: no good copy but has data`);
    return null;
  }
  if (!s.raw || !/^[0-9a-f]{64}$/.test(s.raw.sha256) || s.raw.bytes <= 0)
    fail(`${name}: the SHA-256 of the original response is missing`);
  if (attempted! < retrieved) fail(`${name}: the last attempt is older than the last good copy`);
  if (s.lastAttempt.ok && attempted !== retrieved)
    fail(`${name}: successful attempt with a time different from the copy`);
  if (!s.lastAttempt.ok && !s.lastAttempt.error) fail(`${name}: failed attempt without a reason`);
  const updated = t(s.sourceUpdatedAt, `${name} sourceUpdatedAt`);
  if (updated !== null && updated > retrieved + SKEW_MS)
    fail(`${name}: the source reports an update time in the future`);
  return retrieved;
}

export function validateNws(s: Snapshot<NwsData>, municipioIds: Set<string>): void {
  const retrieved = validateCommon(s, NWS, FRESHNESS.nws, s.data.alerts, "NWS");
  const ids = new Set<string>();
  for (const a of s.data.alerts) {
    const where = `NWS ${a.id}`;
    if (Object.keys(a).join() !== NWS_FIELDS.join()) fail(`${where}: fields outside the allowlist`);
    if (ids.has(a.id)) fail(`${where}: duplicate alert`);
    ids.add(a.id);
    if (!(NWS_SEVERITIES as readonly string[]).includes(a.severity))
      fail(`${where}: severity ${a.severity}`);
    const effective = t(a.effective, `${where} effective`);
    const expires = t(a.expires, `${where} expires`);
    const onset = t(a.onset, `${where} onset`);
    const ends = t(a.ends, `${where} ends`);
    if (effective !== null && expires !== null && expires < effective)
      fail(`${where}: expires before taking effect`);
    if (onset !== null && ends !== null && ends < onset) fail(`${where}: ends before it starts`);
    if (retrieved !== null && effective !== null && effective > retrieved + SKEW_MS)
      fail(`${where}: takes effect after it was retrieved`);
    // Municipios only from official SAME geocodes.
    const fromSame = [
      ...new Set(
        a.same
          .map((c) => /^072(\d{3})$/.exec(c))
          .filter((m) => m && m[1] !== "000")
          .map((m) => `72${m![1]}`)
          .filter((f) => municipioIds.has(f)),
      ),
    ].sort();
    if (JSON.stringify(fromSame) !== JSON.stringify(a.municipios))
      fail(`${where}: municipios that do not come from the SAME codes`);
    const geo = a.municipios.length
      ? "MUNICIPIOS"
      : a.same.includes("072000")
        ? "PUERTO_RICO"
        : "NWS_ZONE";
    if (a.geography !== geo) fail(`${where}: inconsistent geography`);
    if (a.description && a.description.length > NWS_DESCRIPTION_MAX + 1)
      fail(`${where}: description longer than the allowed excerpt`);
    if (a.instruction && a.instruction.length > NWS_INSTRUCTION_MAX + 1)
      fail(`${where}: instruction longer than the allowed excerpt`);
  }
}

export function validateUsgs(s: Snapshot<UsgsData>): void {
  const retrieved = validateCommon(s, USGS, FRESHNESS.usgs, s.data.events, "USGS");
  if (
    !s.region ||
    s.region.minLat !== REGION.minLat ||
    s.region.maxLat !== REGION.maxLat ||
    s.region.minLon !== REGION.minLon ||
    s.region.maxLon !== REGION.maxLon
  )
    fail("USGS: region differs from the documented one");
  if (s.data.windowHours !== 168) fail("USGS: window other than 7 days");
  const ids = new Set<string>();
  let previous = Infinity;
  for (const e of s.data.events) {
    const where = `USGS ${e.id}`;
    if (Object.keys(e).join() !== USGS_FIELDS.join())
      fail(`${where}: fields outside the allowlist`);
    if (ids.has(e.id)) fail(`${where}: duplicate event`);
    ids.add(e.id);
    if (
      !Number.isFinite(e.latitude) ||
      !Number.isFinite(e.longitude) ||
      !inRegion(e.latitude, e.longitude)
    )
      fail(`${where}: outside the region`);
    if (e.mag !== null && (!Number.isFinite(e.mag) || e.mag < -2 || e.mag > 10))
      fail(`${where}: magnitude out of range`);
    if (e.depthKm !== null && (e.depthKm < -10 || e.depthKm > 800))
      fail(`${where}: depth out of range`);
    if (e.tsunami !== null && e.tsunami !== 0 && e.tsunami !== 1)
      fail(`${where}: invalid tsunami flag`);
    const time = t(e.time, `${where} time`)!;
    const updated = t(e.updated, `${where} updated`);
    if (retrieved !== null && time > retrieved + SKEW_MS)
      fail(`${where}: earthquake in the future`);
    if (retrieved !== null && time < retrieved - (168 + 24) * 3600_000)
      fail(`${where}: outside the 7-day window`);
    if (updated !== null && updated < time) fail(`${where}: updated before it occurred`);
    if (time > previous) fail(`${where}: the list is not ordered from newest to oldest`);
    previous = time;
  }
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
  const census = JSON.parse(
    readFileSync(join(root, "data/generated/census-municipios.json"), "utf8"),
  ) as { municipios: Record<string, unknown> };
  const municipioIds = new Set(Object.keys(census.municipios));
  const now = new Date();
  const nws = JSON.parse(readFileSync(join(root, NWS_OUTPUT), "utf8")) as Snapshot<NwsData>;
  const usgs = JSON.parse(readFileSync(join(root, USGS_OUTPUT), "utf8")) as Snapshot<UsgsData>;
  try {
    validateNws(nws, municipioIds);
    validateUsgs(usgs);
    // When the exact responses are still in the local cache, normalizing them again must give the same data.
    for (const [name, snap, again] of [
      ["nws-alerts-pr", nws, (raw: string) => ({ alerts: normalizeNws(raw, municipioIds).alerts })],
      [
        "usgs-all-week",
        usgs,
        (raw: string) => {
          const n = normalizeUsgs(raw);
          return { windowHours: 168, worldCount: n.worldCount, events: n.events };
        },
      ],
    ] as const) {
      const path = join(root, RAW_CACHE_DIR, `${name}.json`);
      if (!existsSync(path) || !snap.raw) continue;
      const raw = readFileSync(path, "utf8");
      if (sha256(raw) !== snap.raw.sha256) continue; // a newer local response; not this snapshot's
      if (JSON.stringify(again(raw)) !== JSON.stringify(snap.data))
        throw new Error(
          `${name}: normalizing the original response again does not give the same result`,
        );
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
  const fn = freshness(nws.retrievedAt, now, nws.freshness);
  const fu = freshness(usgs.retrievedAt, now, usgs.freshness);
  console.log(
    `Current data valid. NWS: ${fn} (${nws.data.alerts.length} alerts, retrieved ${nws.retrievedAt ?? "never"}). USGS: ${fu} (${usgs.data.events.length} earthquakes, retrieved ${usgs.retrievedAt ?? "never"}).`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
