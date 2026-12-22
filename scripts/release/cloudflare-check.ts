/**
 * Smoke check of a Cloudflare build (`npm run build:cloudflare`), without
 * deploying or contacting Cloudflare: the preset, the Worker config, the
 * static files, the security headers for static files, and no Node-only
 * modules beyond what `nodejs_compat` provides.
 *
 *   npm run check:cloudflare
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LIVE_KV } from "../../src/lib/live-kv.ts";
import { HSTS, SECURITY_HEADERS } from "../../src/lib/security-headers.ts";

const OUT = fileURLToPath(new URL("../../.output/", import.meta.url));
/** Modules the Workers runtime provides under nodejs_compat and the bundle may import. */
const ALLOWED_NODE = new Set([
  "async_hooks",
  "buffer",
  "process",
  "stream",
  "events",
  "util",
  "crypto",
]);

/** Pinned in vite.config.ts; a build must never pick up the build machine's date. */
const COMPATIBILITY_DATE = "2026-10-08";
const WORKER_NAME = "datos-de-puerto-rico";

const problems: string[] = [];
const fail = (message: string) => problems.push(message);
const read = (p: string) => readFileSync(join(OUT, p), "utf8");
const files = (dir: string): string[] =>
  readdirSync(join(OUT, dir)).flatMap((name) => {
    const p = join(dir, name);
    return statSync(join(OUT, p)).isDirectory() ? files(p) : [p];
  });

if (!existsSync(join(OUT, "nitro.json"))) {
  console.error("No .output/nitro.json. Run this first: npm run build:cloudflare");
  process.exit(1);
}
const nitro = JSON.parse(read("nitro.json")) as { preset: string; serverEntry: string };
if (nitro.preset !== "cloudflare-module") {
  console.error(
    `The output is for preset ${nitro.preset}, not cloudflare-module. Run: npm run build:cloudflare`,
  );
  process.exit(1);
}

const wrangler = JSON.parse(read("server/wrangler.json")) as {
  name: string;
  compatibility_date: string;
  main: string;
  assets?: { directory: string; binding: string };
  compatibility_flags?: string[];
  kv_namespaces?: { binding: string; id: string; preview_id?: string }[];
  triggers?: { crons?: string[] } | null;
  workers_dev?: boolean;
  preview_urls?: boolean;
};
if (wrangler.main !== "index.mjs" || !existsSync(join(OUT, "server/index.mjs")))
  fail("missing Worker server/index.mjs");
if (wrangler.name !== WORKER_NAME) fail(`Worker name ${wrangler.name}, not ${WORKER_NAME}`);
if (wrangler.compatibility_date !== COMPATIBILITY_DATE)
  fail(`compatibility date ${wrangler.compatibility_date}, not ${COMPATIBILITY_DATE}`);
if (wrangler.assets?.directory !== "../public") fail("static files do not point to public/");
if (!wrangler.compatibility_flags?.includes("nodejs_compat")) fail("missing nodejs_compat");
// Live data: read-only KV binding, production and preview namespaces.
const kv = wrangler.kv_namespaces?.find((n) => n.binding === LIVE_KV.binding);
if (!kv) fail(`missing KV ${LIVE_KV.binding}`);
else {
  if (kv.id !== LIVE_KV.id) fail(`${LIVE_KV.binding} does not point to datos-live (${kv.id})`);
  if (kv.preview_id !== LIVE_KV.previewId) fail(`${LIVE_KV.binding} without the preview namespace`);
}
// Only the custom domain serves the site: no workers.dev address, no preview URLs.
if (wrangler.workers_dev !== false) fail("workers_dev is not off");
if (wrangler.preview_urls !== false) fail("preview_urls is not off");
// No Cron Triggers: the site never refreshes data by itself.
if ((wrangler.triggers?.crons ?? []).length > 0)
  fail(`Cron Triggers on the Worker: ${wrangler.triggers!.crons!.join(", ")}`);

for (const p of ["public/favicon.svg", "public/robots.txt"])
  if (!existsSync(join(OUT, p))) fail(`missing ${p}`);
const assets = readdirSync(join(OUT, "public/assets"));
for (const lazy of ["usgs-water-", "usgs-water-series-"])
  if (!assets.some((f) => f.startsWith(lazy) && f.endsWith(".js")))
    fail(`missing chunk ${lazy}*.js`);

// Static files skip the Worker on Cloudflare: their headers come from _headers.
const headers = read("public/_headers");
const all = headers.slice(headers.indexOf("\n/*\n"));
for (const [name, value] of Object.entries(SECURITY_HEADERS))
  if (!headers.includes("\n/*\n") || !all.includes(`  ${name}: ${value}`))
    fail(`_headers does not apply ${name} site-wide`);
// HSTS, first step: this host only, short, never preload (see src/lib/security-headers.ts).
if (/includeSubDomains|preload/i.test(headers)) fail("HSTS with includeSubDomains or preload");
if (!all.includes(`  Strict-Transport-Security: ${HSTS}`)) fail("HSTS missing from _headers");

for (const file of files("server").filter((f) => /\.m?js$/.test(f))) {
  for (const m of read(file).matchAll(/(?:from|import\(|require\()\s*["']node:([a-z_/]+)["']/g))
    if (!ALLOWED_NODE.has(m[1]!)) fail(`${file} uses node:${m[1]}`);
}

if (problems.length) {
  console.error(`Cloudflare: ${problems.length} problem(s)\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(
  `Cloudflare OK: preset ${nitro.preset}, ${assets.length} files in assets/, headers in _headers.`,
);
