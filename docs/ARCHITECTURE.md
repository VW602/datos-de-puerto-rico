# Architecture

How the site is built, how it is deployed and where it can grow without being
rewritten.

## Today

```
Browser ──► TanStack Start (React, SSR)
             │
             ├─ src/data/pr/municipios.json     traffic deaths (FARS)
             ├─ src/data/pr/layers.ts           island-wide figures (BRFSS)
             └─ data/generated/*.json           Census measures, map boundaries,
                                                BLS monthly unemployment and public
                                                registry (generated)

Before publishing, outside the site:
   www2.census.gov ─► scripts/census ─► data/raw/census → data/normalized → data/generated
   www2.census.gov ─► scripts/geo    ─► data/raw/geo → data/generated/municipios.geometry.json
   api.bls.gov     ─► scripts/bls    ─► data/raw/bls/laus → data/generated/bls-laus.json
   api.weather.gov, earthquake.usgs.gov ─► scripts/live ─► .cache/live/raw (local)
                                       → data/current/nws.json, usgs-earthquakes.json
   api.waterdata.usgs.gov (OGC API V1) ─► scripts/water ─► .cache/live/raw (local)
                                       → data/current/usgs-water.json, usgs-water-series.json
   www.fema.gov/api/open ─► scripts/fema ─► .cache (resumable; exact responses, local) → data/source/fema (public extract)
                                       → data/generated/fema-pr.json + fema-projects/<disaster>.json
   api.usaspending.gov ─► scripts/usaspending ─► .cache (resumable) → data/raw/usaspending
                                              → data/generated/usaspending-pr.json
   data/registry   ─► scripts/registry ─► data/generated/sources.public.json
```

- **Routes** (`src/routes/`): the Spanish home page at `/` and the English one at
  `/en/`, a page for each municipio at `/municipio/$slug` (Spanish) and
  `/en/municipality/$slug` (English), and the sources page at `/fuentes`
  (Spanish) and `/en/sources` (English). The server also answers read-only
  `/live/*` requests (`src/server/live-route.ts`). The main explorer component
  is `src/components/explorer/PuertoRicoApp.tsx`.
- **Data rules** in `src/data/pr/`, separate from the components and with tests:
  - `ranking.ts`: sorts from highest to lowest and leaves out missing values.
  - `missing.ts`: why a value is missing and how to say it, never as 0.
  - `sources.ts`: joins each measure with its entry in the **public** registry
    (`data/generated/sources.public.json`). The full registry
    (`sources.internal.ts`) is only for tests and tooling.
  - `laus.ts`: reads `data/generated/bls-laus.json` (BLS monthly unemployment):
    the latest month, the previous one, the same month a year earlier and the
    24-month line. The site never calls the BLS API; a test checks this.
  - `funds.ts`: reads `data/generated/usaspending-pr.json` (federal funds). The
    map only uses what is attributable to a municipality; uncertain amounts, those
    for all of Puerto Rico and those with no municipality are shown separately and
    add up to the total.
  - `fema.ts`: reads `data/generated/fema-pr.json` (recovery by program and
    disaster). Each disaster's projects are separate files that Vite splits into
    their own chunk and that load only when the table is opened. It does not import
    `funds.ts`: FEMA and USAspending are never added together (there is a test).
  - `current.ts` and `currentModel.ts`: "Ahora en Puerto Rico" ("Now in Puerto
    Rico"). They read the copies in `data/current/`; freshness (up to date, aging,
    stale, no data) is calculated in the browser from the copy's time. "No alerts"
    is only said with an up-to-date or aging copy. Times are shown in Puerto Rico
    time.
  - `water.ts` and `waterModel.ts`: "Agua ahora" ("Water now"). They load the
    water copies only when needed (Vite splits them into their own chunk). Two
    different freshness values: the copy's (the same as above) and each reading's
    (series), by the time of its own observation. Stations (sites) and readings
    (series) are counted separately: one station can have several. No risk
    categories or fill percentages.
  - `places.ts`: builds each municipality from the generated Census measures (with
    their margin of error) and the FARS data.
  - `public.ts`: the publication boundary. The measures, groups, initial measure
    and data people see come from here, according to the registry. A measure
    without a publishable source in the registry is left out.
- **The map:**
  - `src/data/pr/geo.ts` projects the TIGER/Line geometry once into a fixed
    space. Zooming and panning only change the `viewBox`; no coordinate changes.
    It also resolves taps: if a tap lands near several municipalities, it returns
    the candidates in a fixed order so the person can choose.
  - `src/components/explorer/AtlasMap.tsx` draws the map in three uses: the
    desktop strip, the whole-island view and the zoomed-in phone map (linked by the
    view rectangle).
  - Colors and type: the tokens are in `src/styles.css`; the Arena → Añil scale
    and the "sin dato" ("no data") pattern are in `src/data/scale.ts`. A test
    prevents "sin dato" from becoming a flat gray.
- **The public registry fails closed.** `scripts/registry/public.ts` refuses to
  generate the registry if any source is not ready: verified provenance,
  `publicStatus` `PUBLIC_READY` and written redistribution rights.
- **No database, no accounts, no cookies of its own.**

## Languages

The site is in Spanish at `/` (default) and in English at `/en/`. The address
decides the language; there is no cookie, no storage, and no detection by browser or
location. Both languages use the same data and the same `/live/*` routes: only the
text changes.

- All interface text is in `src/i18n/messages/`, one file per topic, with Spanish
  and English side by side. TypeScript requires the same keys in both.
- The English text of the source registry is in `src/i18n/messages/registry.ts`,
  with a fingerprint of the Spanish it translates: if the registry changes, a test
  fails until the English is reviewed.
- The ES | EN switch carries the view (measure, municipality, disaster and tab) to
  the other address in the query; the page reads it once and returns to the clean
  address.
- To add text: write it in the topic's catalog, in both languages, and use it from
  the component. `src/i18n/i18n.test.tsx` fails if Spanish is left on the English
  page or if an English string is a copy of the Spanish one.

## Deployment

The site queries no service when the page opens: everything comes from files in the
repository. It has no server functions of its own. Nitro builds the server that
renders the pages (SSR) for the platform chosen with `NITRO_PRESET`.

| Platform | Status | How |
| --- | --- | --- |
| Own Node (VPS, Docker, Render, Fly) | Default | `npm run build` and `node .output/server/index.mjs` |
| Vercel | Builds with `NITRO_PRESET=vercel`; untested | Serverless function + static files |
| Netlify | Builds with `NITRO_PRESET=netlify`; untested | Netlify Functions |
| Cloudflare Workers (deployed platform) | `npm run build:cloudflare` builds; this is where the site runs, as the Worker `datos-de-puerto-rico` at `datos.tn242.com`. `npm run check:cloudflare` checks the output | Worker + static files |
| GitHub Pages (static only) | Not configured yet | The site could be 100% static with TanStack Start prerendering |

Security headers on every response (`src/lib/security-headers.ts`):
`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
`Permissions-Policy: camera=(), microphone=(), geolocation=()` and
`Content-Security-Policy: frame-ancestors 'none'`. Pages get them from a Nitro
*hook* (`src/server/security-headers.ts`), including error pages and the 404;
static files get them from a route rule that on Cloudflare becomes `_headers`.
No HSTS until the domain has real HTTPS, and no script CSP for now (hydration uses
inline scripts).

### Domain

- **Intended:** `datos.tn242.com`. This is the address used by the canonical link,
  `og:url` and the update scripts' `User-Agent`.
- **Published (LIVE):** `https://datos.tn242.com/`. The "Deploy application"
  workflow deploys the Worker and then checks that the home page answers 200
  (`docs/OPERATIONS.md`).

Pending steps:

1. Try a preview deployment on Cloudflare with the output of
   `npm run build:cloudflare`.
2. At the domain's DNS provider, create a `CNAME` record for `datos` pointing to
   the target the platform indicates.
3. Add `datos.tn242.com` as a custom domain on the platform and wait for the HTTPS
   certificate.
4. Create the share image (`og:image`, which does not exist yet) and check that the
   site's links work with the final domain.

## Where it can grow: data

The Census and the map boundaries already follow this path. Each new source should
go through the same one:

```
Official source
   ↓  connector         one script per source (download, no transformation)
Raw copy                data/raw/<source>/  + SHA-256 and download date
   ↓  validation        schema, range, 78 municipalities, null ≠ 0
   ↓  normalization     FIPS ids, names, units, period
Canonical model         data/normalized/<topic>/
   ↓  generation        what the site needs
Public artifact         data/generated/
   ↓
Website
```

Principles:

- **Connectors run before publishing**, not when someone opens the page.
- **The raw copy is stored** with its date and SHA-256, if the source's terms allow
  it, so it can be shown where each number came from.
- **A failed validation publishes nothing.**
- **The source registry decides.** No dataset goes in without its entry in
  `data/registry/sources.json` and without written terms of use.

### Is a database needed?

| Scale | What is enough |
| --- | --- |
| Today: 78 municipalities, 25 measures | JSON in the repository |
| Dozens of topics, several years per measure | JSON generated per topic and per municipality, loaded per page |
| Very detailed data (hundreds of MB) | SQLite or DuckDB **in the generation step**; the site keeps serving generated files |
| Free-form searches that cannot be pregenerated | A managed database, only then |

## Where it can grow: municipalities and topics

The municipality should be the entry point, with addresses like
`/municipios/ponce`. To get there:

- a stable `slug` per municipality (`mayaguez`, `las-marias`), stored, not
  computed on the fly;
- splitting the municipality profile (today `Detail` inside `PuertoRicoApp.tsx`)
  into its own component;
- each topic adding its own section to the profile.

Rule: **no navigation is added for a topic that does not exist.** No "Coming soon"
pages. A topic appears when it has verified data with clear terms.

## Where does this figure come from?

Each measure points to a registry entry. The interface does not read the registry
directly; it uses `provenanceForMetric(id)` (`src/data/pr/sources.ts`), which
returns the agency, period, original link, download date, methodology, missing
data, citation and whether there is a margin of error.

## Neutrality

- Sorting from highest to lowest is descriptive. The site does not say which end is
  better.
- A test (`sources.test.ts`) checks that no measure uses words that grade.
