# Datos de Puerto Rico

**Live site:** <https://datos.tn242.com> (Spanish at `/`, English at `/en/`).

A map of public data for the 78 municipalities (municipios) of Puerto Rico. Every
figure says where it comes from, which period it covers and what is missing from it.

## Why I built it

Looking up data about Puerto Rico usually means ten open tabs: a PDF report here, a
spreadsheet there, a Census table you have to decode. The information exists, but it
is scattered, and it is rarely possible to put one town next to another.

I built this to keep all of that in one place, starting with the municipalities,
without losing track of where each number comes from. If a figure can't be traced
back to its official source, it doesn't go in.

## What you can explore today

- **A map of the 78 municipalities.** Pick a measure and each town is colored by its
  value. You can zoom, pan, and pick a municipality on the map or in the list.
- **33 measures** in seven groups:
  - **People:** population, women, under 18, 65 and over, median age and disability.
  - **Household:** household and per capita income, poverty, rent, home value,
    vacant housing units, overcrowding, housing without complete plumbing,
    households without a car, without a computer or without internet, and nutrition
    assistance (PAN).
  - **Work:** monthly unemployment (BLS), 5-year average unemployment (Census),
    high school and bachelor's degree.
  - **Health:** people without health insurance and traffic deaths.
  - **Recovery and disasters:** FEMA Public Assistance (federal share obligated and
    projects), approved household assistance and mitigation, for all disasters or a
    single one, with each disaster's list of projects.
  - **Federal funds:** federal obligations, reported outlays and awards for the
    latest fiscal year, only what can be attributed to the municipality.
  - **Island-wide:** adult obesity and physical inactivity, which are only
    published for Puerto Rico as a whole.
- **One profile per municipality** with the figure, its place among the 78, the
  margin of error when the Census publishes one, the age pyramid and the other
  measures in the group. For monthly unemployment it also shows the previous month,
  the same month a year earlier, a 24-month line and the labor force.
- **"¿De dónde sale este dato?"** ("Where does this figure come from?") on every
  profile: the agency, the period, how it is calculated, what is missing, when the
  official copy was downloaded, the citation and the link to the original source.

## Now in Puerto Rico

At the top of the page: the active NWS alerts for Puerto Rico and the region's recent
earthquakes from USGS, with the time of the last copy and how old it is. If the copy
is old or the source did not answer, the page says so instead of saying that nothing
is happening. To refresh it: `npm run data:live:update` (needs network; it can run
on a schedule without changes). It is not an alert system.

**Water now:** the latest readings from USGS stations (discharge and gage height on
rivers and channels, rainfall, and reservoir elevation), each with the time it was
measured, whether it is provisional and whether that reading is still recent (one
station can have several readings, and they are counted separately). These are
measurements, not flood or drought warnings, and there is no reservoir fill
percentage. To refresh them: `npm run data:water:update`.

**Sea now:** the water level at NOAA CO-OPS tide stations in Puerto Rico (feet above
MLLW, marked provisional when NOAA marks it that way), the next predicted high and
low tide, and coastal weather in San Juan. It opens from the "Mar" ("Sea") pill. To
refresh it: `npm run data:coast:update`.

## Current data

When the page opens, the browser asks the site's own `/live/*` routes for alerts,
earthquakes, water and coast; it never calls NWS, USGS or NOAA directly. An update
job queries the official sources, validates the data and publishes the copies to
Cloudflare Workers KV. The site's server serves the KV copy if it is valid and newer
than the copy bundled with the deployment (`data/current/`); otherwise it uses the
bundled copy. Every copy keeps the time it was retrieved, and the site says how old
it is:

| State | What it means |
| --- | --- |
| **Up to date** (`CURRENT`) | The copy is recent: NWS alerts up to 30 minutes; USGS earthquakes up to 30 minutes; water up to 60 minutes. |
| **Aging** (`AGING`) | Still usable to talk about "now", but some time has passed: alerts up to 60 minutes; earthquakes and water up to 3 hours. |
| **Stale** (`STALE`) | Too old to talk about "now". The site says "No se pudo confirmar…" ("Could not confirm…") and shows the last saved copy with its time. |
| **No data** (`UNAVAILABLE`) | No good copy is stored. |

If an update fails, **the last good copy is kept** and the failed attempt is
recorded; it is never replaced by an empty copy, and a failure is never treated as
"nothing is happening". Each water reading also has its own freshness, based on the
time the station measured it.

## Where the data comes from

| Source | What it provides |
| --- | --- |
| U.S. Census Bureau, American Community Survey 2019–2023 and 2020–2024 (5-year) | Almost all measures by municipality |
| U.S. Census Bureau, TIGER/Line® 2024 | Municipality boundaries on the map |
| NHTSA, Fatality Analysis Reporting System (FARS) 2022–2023 | Traffic deaths |
| CDC, Behavioral Risk Factor Surveillance System (BRFSS) 2023 | Obesity and physical inactivity, island-wide |
| U.S. Bureau of Labor Statistics (BLS), Local Area Unemployment Statistics (LAUS) | Monthly unemployment by municipality, labor force, employed and unemployed people |
| Federal Emergency Management Agency (FEMA), OpenFEMA | Disaster declarations, Public Assistance, household assistance and mitigation |
| U.S. Department of the Treasury, USAspending.gov | Federal obligations, outlays and awards by place of performance |

Each source is described in [DATA_SOURCES.md](DATA_SOURCES.md), and its terms of use
are in [DATA_LICENSES.md](DATA_LICENSES.md).

### How the data is handled

- **Missing is not zero.** If the source did not publish a figure for a
  municipality, that town stays uncolored. A missing value is never shown as 0.
- **Sorting is not grading.** The list goes from highest to lowest, but the site
  never says which town is "better" or "worse".
- **Census estimates come from a survey** and have a margin of error. The project
  stores the official margin next to each estimate and shows it on the profile when
  the Census publishes one for that figure.
- **Everything can be rebuilt.** The Census data, the map boundaries and monthly
  unemployment come from official copies stored in the repository, with their
  SHA-256. The scripts regenerate them without internet and always produce the same
  bytes.
- **The map measures come from files in the repository.** The "Ahora en Puerto Rico"
  ("Now in Puerto Rico") section loads the current-data copies from the site's own
  server, with Cloudflare Workers KV and the bundled copy as a fallback.

## Running it locally

You need Node.js 22.12 or newer.

```bash
npm ci
npm run dev
```

Open <http://localhost:8080>.

| Command | What it does |
| --- | --- |
| `npm run check` | Typecheck, lint, data checks, tests and build, in that order |
| `npm test` | Tests (Vitest) |
| `npm run build` | Builds the site and its server into `.output/`, without downloading anything |
| `npm run data:check` | Checks that the generated data matches what the stored official copies produce |
| `npm run data:generate` | Regenerates the Census data, the map, BLS unemployment and the public registry, without network |
| `npm run data:census:update` | Downloads the official Census copy again (needs network) |
| `npm run data:geo:update` | Downloads the TIGER/Line 2024 boundaries again (needs network) |
| `npm run data:live:update` | Fetches active NWS alerts and recent USGS earthquakes (needs network; if a source fails, the last good copy is kept) |
| `npm run data:water:update` | Fetches water readings from USGS stations in Puerto Rico (needs network; if it fails, the last good copy is kept) |
| `npm run data:fema:update` | Fetches recovery data from the OpenFEMA API again (needs network; can be resumed) |
| `npm run data:usaspending:update` | Fetches federal funds from the official USAspending API again (needs network; can be resumed) |
| `npm run data:bls:update` | Fetches monthly unemployment from the official BLS API again (needs network) |

How current data is refreshed and how the site is deployed in production (GitHub
Actions and Cloudflare): [docs/OPERATIONS.md](docs/OPERATIONS.md).

### Updating the Census data or the map

1. Change the release in `scripts/census/releases.ts` or in `scripts/geo/source.ts`.
2. Run `npm run data:census:update` or `npm run data:geo:update`. It only connects
   to `www2.census.gov`.
3. Run `npm run data:census:generate -- --allow-changes` or
   `npm run data:geo:generate -- --allow-changes` and review the change.
4. Run `npm run data:registry:generate` and `npm run check`.

No Census API key is needed. Details are in [data/README.md](data/README.md).

### Updating monthly unemployment (BLS)

1. Run `npm run data:bls:update`. It only connects to `api.bls.gov` and makes 13
   requests; without a key, the BLS API allows few requests per day. With a free key
   in the `BLS_API_KEY` variable it uses version 2 (the key is not stored).
2. Run `npm run data:bls:generate -- --allow-changes` and review the change. The new
   month is picked automatically: it is the latest one BLS publishes for every series.
3. Run `npm run data:registry:generate` and `npm run check`.

### Updating recovery data (FEMA)

1. Run `npm run data:fema:update`. It only connects to `www.fema.gov/api/open`, one
   request at a time. If OpenFEMA updated a dataset since the last staging copy, the
   staging copy is discarded and downloaded again. `data/source/fema/` (a public
   extract; the exact responses stay in `.cache/`) is only replaced once the full
   copy passes every check.
2. Run `npm run data:fema:generate -- --allow-changes` and review the change.
3. Run `npm run data:registry:generate` and `npm run check`.

Using the API means accepting the [OpenFEMA terms](https://www.fema.gov/about/openfema/terms-conditions).

### Updating federal funds (USAspending)

1. Run `npm run data:usaspending:update`. It only connects to
   `api.usaspending.gov`, one request at a time with pauses (about 450 requests,
   15–30 minutes). If it is interrupted, run it again: it continues where it left
   off, using the responses saved in `.cache/`. `data/raw/usaspending/` is only
   replaced once the full copy passes every check.
2. Run `npm run data:usaspending:generate -- --allow-changes` and review the change.
3. Run `npm run data:registry:generate` and `npm run check`.

Using the BLS API means accepting its
[terms of service](https://www.bls.gov/developers/termsOfService.htm).

## How it is built

- **TanStack Start** (React 19 and Vite) with **Tailwind CSS**.
- The map is drawn with **d3-geo** on SVG. Zooming and panning only change the view;
  the boundary coordinates never change. On phones there is a whole-island view
  linked to a zoomed-in map, with search, zoom in and zoom out buttons, and
  "Toda la isla" ("Whole island").
- No database, no accounts and no cookies of its own.
- Two interface languages: Spanish at `/` and English at `/en/`. The strings live
  in `src/i18n/messages/`.

```
src/components/explorer/   map and municipality profile
src/data/pr/               measures, data rules and tests
scripts/census/            Census pipeline (download, generation, checks)
scripts/geo/               map boundaries from TIGER/Line 2024
scripts/registry/          generates the public part of the source registry
data/raw/                  stored official copies + manifest.json (SHA-256)
data/normalized/           estimates and margins of error (generated)
data/generated/            what the site reads (generated)
data/registry/             one entry per source, with its evidence
```

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Limitations

- ACS estimates cover five years and have a margin of error. In small towns that
  margin can be large.
- Percentages that the project calculates by adding several Census rows do not have
  their own margin of error; the profile only shows the margin when the Census
  publishes one for that figure.
- Traffic deaths use the 2019–2023 population for deaths in 2022 and 2023.
- Obesity and physical inactivity only exist for the island as a whole.
- The map boundaries are for statistical purposes and are not legal descriptions of
  land. They include coastal waters.

## How to help

Read [CONTRIBUTING.md](CONTRIBUTING.md). These help a lot:

- correcting a figure that does not match its official source;
- finding official sources with clear terms of use;
- improving accessibility, the text or the map.

**See a bad figure?** Open an issue with the municipality, the figure you see, the
figure from the official source and the link to that source. Without a source, no
number is changed.

## Neutrality

The site shows data; it does not campaign. It does not grade municipalities,
governments or people, and it does not draw conclusions for the reader. If something
sounds like an opinion, that is a bug and can be reported.

## Privacy

- No accounts and no forms.
- No analytics or trackers, and no tracking cookies.
- The site does not collect or send data about the people who use it.
- The browser requests current data from the site's own server, hosted on
  Cloudflare; it makes no direct calls to NWS or USGS. The data update job is what
  queries those agencies.
- Today the site stores nothing in your browser: no cookies and no `localStorage`.
  If it ever stores something, it will only be screen state (for example, the
  selected measure), in `localStorage`, and it will stay on your device.

## Security

To report a security problem, follow [SECURITY.md](SECURITY.md). Please do not
report it in a public issue.

## License

The **code** is under the MIT license ([LICENSE](LICENSE)).

The **fonts** Newsreader and Source Sans 3 are under the SIL Open Font License 1.1.
The site serves them itself (`@fontsource` packages), without requesting anything
from Google Fonts.

The **data** is not mine. It belongs to the agencies that publish it and follows
their own terms, which are in [DATA_LICENSES.md](DATA_LICENSES.md). The MIT license
does not cover the data. If you reuse it, cite the original source.

## No affiliation

This is an independent project. It is not affiliated with the government of Puerto
Rico, the Census Bureau, NHTSA, CDC, BLS, the Department of the Treasury, FEMA, NWS,
USGS or any other agency, and none of them endorses or certifies it. This product
uses the Federal Emergency Management Agency's OpenFEMA API, but is not endorsed by
FEMA.
