# data/

How each figure travels from its official source to the site, and the record of
where everything comes from.

| Folder | Written by | What goes in it |
| --- | --- | --- |
| `registry/` | By hand | `sources.json`: one entry per source, with the full evidence (terms of use, notes). The site only loads the public part (`generated/sources.public.json`). |
| `schemas/` | By hand | JSON schema of a registry entry. |
| `raw/census/` | `npm run data:census:update` | Official Census copy: header and the 78 Puerto Rico rows of each table, not one byte changed, plus `manifest.json` with links, download date (UTC) and SHA-256. |
| `normalized/census/` | `npm run data:census:generate` | Every estimate and margin of error in the copy, by municipality. Census special codes stay as `null` with their reason. **Generated: do not edit by hand.** |
| `raw/geo/` | `npm run data:geo:update` | Official copy of the boundaries: the 78 municipalities from TIGER/Line 2024, with coordinates and attributes as published, plus `manifest.json` (link, size and SHA-256 of the national ZIP and of each file inside it, UTC download date, coordinate system). |
| `raw/bls/laus/` | `npm run data:bls:update` | Responses from the official BLS API (LAUS), byte for byte: 13 batches of 25 series or fewer, plus `manifest.json` with the requests, retrieval date (UTC), terms and the SHA-256 of each batch. |
| `raw/usaspending/` | `npm run data:usaspending:update` | Responses from the official USAspending API, byte for byte, plus `manifest.json` with each exact request, the time, the SHA-256, the plan fingerprint and the USAspending update date. |
| `source/fema/` | `npm run data:fema:update` | **Public extract** of the OpenFEMA API responses (pinned versions): the same records and values, only with the fields on the allowlist (`scripts/fema/extract.ts`), without free-text titles, names, addresses or contact data. It is not the original response. `manifest.json` stores each exact request, the time, the OpenFEMA total, the SHA-256 of the original response (kept only in `.cache/fema/raw`, outside the repository) and the extract's. |
| `current/` | `npm run data:live:update` | Current copies: `nws.json` (active NWS alerts) and `usgs-earthquakes.json` (earthquakes in the region, 7 days). Only allowed fields, with the SHA-256 of the original response (which stays in `.cache/live/raw`), the retrieval time, the source time, the last attempt and the freshness thresholds. `npm run data:live:check` validates them; an old copy is not an error, but the site shows it as stale. Also `usgs-water.json` (USGS water stations: latest value of each series, with its measurement time, provisional status and qualifiers) and `usgs-water-series.json` (24 hours, one value per hour), from `npm run data:water:update`; `npm run data:water:check` validates them. |
| `generated/` | `npm run data:generate` | What the site reads: `census-municipios.json` (Census measures with their margin of error), `municipios.geometry.json` (map boundaries), `bls-laus.json` (BLS monthly unemployment), `usaspending-pr.json` (federal funds), `fema-pr.json` and `fema-projects/` (recovery; projects are loaded per disaster, only when requested) and `sources.public.json` (the public part of the registry). **Generated: do not edit by hand.** |

## Census data

```
www2.census.gov (Table-Based Summary File)
   ↓  npm run data:census:update      download, SHA-256 of the full file, keep only Puerto Rico
data/raw/census/                      + manifest.json
   ↓  npm run data:census:generate    check SHA-256, 78 municipalities, special codes → null
data/normalized/census/               estimates and margins of error
   ↓                                  formulas in scripts/census/formulas.ts
data/generated/census-municipios.json
   ↓
site (src/data/pr/places.ts)
```

- `npm run build` downloads **nothing**. It uses what is in the repository.
- `generate` does not use the network. If the stored copy did not change, it
  produces the same bytes; if the values would change, it refuses to overwrite
  without `--allow-changes`.
- `npm run data:check` fails if any generated file does not match what the stored
  copy produces.

### Updating to a new Census release

1. Change the release in `scripts/census/releases.ts` (and the measure labels and
   the registry).
2. `npm run data:census:update` (needs network; only contacts `www2.census.gov`).
3. `npm run data:census:generate -- --allow-changes` and review the diff.
4. `npm run data:registry:generate` and `npm run check`.

No Census API key is needed.

## Map boundaries

```
www2.census.gov/geo/tiger/TIGER2024/COUNTY/tl_2024_us_county.zip  (fixed edition)
   ↓  npm run data:geo:update     SHA-256 of the ZIP, read .dbf and .shp, keep only STATEFP = 72
data/raw/geo/tiger-2024/          78 unsimplified municipalities + manifest.json
   ↓  npm run data:geo:generate   no network; check SHA-256, 78 municipalities and Census names
data/generated/municipios.geometry.json
   ↓
site (src/data/pr/geo.ts → src/components/explorer/AtlasMap.tsx)
```

- **Simplification:** Douglas–Peucker applied only once to each border between two
  municipalities (cutting at the points where three or more meet), so neighbors
  share the same line. Fixed tolerance of 0.0001 degrees (about 11 m), coordinates
  to 5 decimals (about 1.1 m). Islands that touch nobody (Mona and Desecheo) are
  simplified as closed rings; they are never dropped.
- **Checks:** 78 municipalities, GEOID and name matching the Census, no crossing
  borders, no segment shared by more than two municipalities, no municipality with
  more than 1% area change. If anything fails, nothing is written.
- **Same bytes every time:** the order is by GEOID and there are no dates inside
  the generated file. `npm run data:check` fails if the file does not match what
  the stored copy produces.
- **Attribution:** the Census Bureau asks to be cited and to show the TIGER/Line®
  trademark notice on the first page; the notice is in the site footer.
- **Changing edition:** edit `scripts/geo/source.ts`, run `data:geo:update` and
  `data:geo:generate -- --allow-changes`, and review the change.

## Monthly unemployment (BLS LAUS)

- **From:** the BLS public API, version 1, no key
  (`https://api.bls.gov/publicAPI/v1/timeseries/data/`). With `BLS_API_KEY` it
  uses version 2; the key is not written to any file.
- **What is requested:** 316 not seasonally adjusted series (rate, unemployed,
  employed and labor force for Puerto Rico and the 78 municipalities), from January
  of the year before last to the current year. The municipalities and their FIPS
  codes come from `generated/census-municipios.json`.
- **`data:bls:update`** stores nothing if a series is missing or if the API does
  not respond `REQUEST_SUCCEEDED`. There is no fallback provider.
- **`data:bls:generate`** (no network) checks the SHA-256 of each batch, the 78
  municipalities, that each series matches its FIPS, the months (M01–M12; M13 is
  the annual average and is skipped), the ranges, that employed + unemployed =
  labor force, and that all series end in the same month. If anything does not add
  up, it fails. What BLS marks "P" goes into `preliminary`. A missing value stays
  `null` with its reason in `missing`.
- **`--check`** (part of `npm run data:check`) fails if `bls-laus.json` is not
  exactly what the stored copy produces.

## Federal funds (USAspending)

- **From:** the official USAspending API (`https://api.usaspending.gov/api/v2/`),
  no key. Never the website.
- **`data:usaspending:update`** (with network) can be resumed. Each good response
  is saved in `.cache/usaspending/` (ignored by git) with its canonical request,
  its SHA-256 and the time. On a rerun, it reuses a response only if the request is
  identical, the plan fingerprint is the same and USAspending has not updated since;
  otherwise it discards the staging copy and says so. Pause of 1.2–1.6 s between
  requests, 90 s timeout, up to 7 attempts with exponential backoff (and
  `Retry-After`) only for network failures, 408, 429 and 5xx. If it gives up, it
  stops without losing what was saved. Only when all responses are in does it
  assemble the copy separately, run it through the full generator and install it in
  one go.
- **`data:usaspending:generate`** (no network) checks the SHA-256 of each file,
  that every request in the plan is there (and the fingerprint), that each period
  is a full fiscal year, the 78 municipalities by code and name, finite amounts,
  and that each breakdown adds up to its part (see DATA_SOURCES.md). If anything
  does not add up, it fails.
- **`--check`** (part of `npm run data:check`) fails if `usaspending-pr.json`
  is not exactly what the stored copy produces.

## Recovery and disasters (OpenFEMA)

- **`data:fema:update`** (with network) works like the USAspending one: staging
  copy in `.cache/fema/`, resumable, pauses, retries with exponential backoff and
  `Retry-After`, and all or nothing. It first requests each dataset's catalog
  entry; if any was updated since the staging copy, it discards it.
- **`data:fema:generate`** (no network) checks the SHA-256, the plan, that each
  dataset is complete, the disaster identifiers (DR/EM-number-PR), the 78
  municipalities, the amounts, the dates, unique projects and registrations, that
  household records carry no fine-grained location fields, and that the four
  geographic states add up to the total of each measure and disaster.

## The rest

Two small sources are stored by hand in `src/data/pr/`, checked against their
official publication:

- `municipios.json`: FARS (NHTSA) traffic deaths 2022–2023 by municipality and the
  rate per 100,000 residents.
- `layers.ts`: CDC BRFSS 2023 obesity and physical inactivity percentages, which
  only exist for the whole island.

See [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md#where-it-can-grow-data).
