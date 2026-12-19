/**
 * DATA GENERATE (offline): writes src/data/pr/live-built-in.generated.json,
 * the retrieval time and freshness thresholds of each built-in live copy
 * (data/current/*.json). The live strip falls back to these when
 * /live/status.json does not answer, without bundling the readings themselves.
 *
 *   node scripts/live/built-in-status.ts           write
 *   node scripts/live/built-in-status.ts --check   fail if the committed file differs
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const BUILT_IN_STATUS_OUTPUT = "src/data/pr/live-built-in.generated.json";

export function buildBuiltInStatus(root = ROOT): string {
  const read = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8"));
  const nws = read("data/current/nws.json");
  const quakes = read("data/current/usgs-earthquakes.json");
  const water = read("data/current/usgs-water.json");
  const coast = read("data/current/noaa-coast.json");
  const status = {
    generated: "GENERADO por scripts/live/built-in-status.ts desde data/current. NO EDITAR A MANO.",
    nws: { retrievedAt: nws.retrievedAt, freshness: nws.freshness },
    earthquakes: { retrievedAt: quakes.retrievedAt, freshness: quakes.freshness },
    water: { retrievedAt: water.retrievedAt, freshness: water.sourceFreshness },
    coast: { retrievedAt: coast.retrievedAt, freshness: coast.sourceFreshness },
  };
  return `${JSON.stringify(status, null, 2)}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const content = buildBuiltInStatus();
  const target = join(ROOT, BUILT_IN_STATUS_OUTPUT);
  const current = existsSync(target) ? readFileSync(target, "utf8") : null;
  if (current === content) console.log("Sin cambios.");
  else if (process.argv.includes("--check")) {
    console.error(`Desactualizado: ${BUILT_IN_STATUS_OUTPUT} (corre node scripts/live/built-in-status.ts)`);
    process.exit(1);
  } else {
    writeFileSync(target, content);
    console.log(`Escrito ${BUILT_IN_STATUS_OUTPUT}.`);
  }
}
