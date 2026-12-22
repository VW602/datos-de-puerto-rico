# Data sources

Where each figure on the site comes from, which period it covers and what is
missing from it. The machine-readable version is in
[`data/registry/sources.json`](data/registry/sources.json). The terms of use of
each source are in [DATA_LICENSES.md](DATA_LICENSES.md).

## Summary

| Source | What it covers | Period | Level | Verified |
| --- | --- | --- | --- | --- |
| Census, ACS 5-year | Population, age, income, plumbing | 2019–2023 | Municipality | 78/78 |
| Census, ACS 5-year | Poverty, health insurance, employment, school, housing, households | 2020–2024 | Municipality | 78/78 |
| Census, TIGER/Line® | Boundaries of the 78 municipalities | 2024 edition | Municipality | 78/78 |
| NHTSA, FARS | Traffic deaths | 2022–2023 | Municipality | 78/78 |
| CDC, BRFSS | Obesity and physical inactivity | 2023 | Whole island | Yes |
| BLS, LAUS | Monthly unemployment, labor force, employment | Monthly (Jan 2024 – Aug 2026) | Municipality | 78/78 |
| NWS (NOAA) | Active alerts for Puerto Rico | The latest update (the site shows the time and age) | Municipality by SAME code; otherwise NWS zone | Yes |
| USGS | Earthquakes in the Puerto Rico region | Last 7 days up to the latest update | Points (not municipalities) | Yes |
| USGS (Water Data for the Nation) | Water now: discharge, gage height, rainfall and reservoir elevation at stations | Latest value of each station and the previous 24 hours | Points (stations); municipality only as location | Yes |
| FEMA, OpenFEMA | Declarations, Public Assistance, household assistance, mitigation | All disasters with records for Puerto Rico | Municipality, with geographic states | 78/78 |
| Treasury, USAspending | Federal obligations, outlays and awards | Federal fiscal year 2026 (and 4 earlier ones) | Municipality, with four geographic states | 78/78 |

**Verified** means the official publication was taken and the site's figures were
reproduced, municipality by municipality. The verification was done on October 1,
2026.

## Rules

- **Missing is not zero.** If a source does not publish a figure for a
  municipality, the site leaves it empty. A zero only appears when the source
  publishes a zero.
- **A source is included only with written terms** that allow showing and
  redistributing its data. Being from the government is not enough.
- **The site queries no service when it opens.** Everything comes from files in the
  repository.

## How Census data reaches the site

1. `npm run data:census:update` downloads the official Census files (Table-Based
   Summary File) and stores, unchanged, the 78 Puerto Rico rows of each table, with
   a SHA-256 that makes it possible to check that they did not change.
2. `npm run data:census:generate`, without internet, checks those codes, makes sure
   the 78 municipalities are there and nothing else, turns the Census special codes
   into missing values (never into 0), stores every margin of error and calculates
   the measures.
3. `npm run data:check` fails if what the site uses does not match what the stored
   copy produces.

The technical details are in [data/README.md](data/README.md).

---

### Census: population, age, income and plumbing (ACS 2019–2023)

- **What it is:** how many people live in each municipality, how many are women,
  under 18 or 65 and over, median household income, per capita income, housing
  units without complete plumbing, and the age pyramid.
- **Who publishes it:** the U.S. Census Bureau, through the American Community
  Survey (in Puerto Rico, the Puerto Rico Community Survey).
- **Period:** 5-year estimate, 2019–2023. Dollars are adjusted to 2023.
- **How we use it:** we copy the values from the official tables and calculate some
  percentages. Each measure says which variable it comes from (for example, median
  income = `B19013_001E`); the full list is in the registry's `fieldMap`.
- **Without complete plumbing:** comes from table B25047. It is the percentage of
  **all** housing units, including vacant ones, that the Census counts as "lacking
  complete plumbing facilities": they lack at least one of those facilities, not
  necessarily all of them.
- **Margin of error:** stored next to each estimate. The profile shows it when the
  Census publishes one for that figure (for example, median income). Percentages
  calculated by the project do not have their own margin.
- **Source:** [ACS 2019–2023 Summary File](https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/).

### Census: poverty, employment, education, housing and households (ACS 2020–2024)

- **What it is:** poverty, no health insurance, unemployment, high school,
  bachelor's degree, no internet, disability, median rent, home value, median age,
  nutrition assistance (PAN), vacant housing units, households without a car,
  without a computer, and overcrowding.
- **Who publishes it:** the U.S. Census Bureau.
- **Period:** 5-year estimate, 2020–2024. Dollars are adjusted to 2024.
- **How we use it:** we calculate a percentage with each table's universe. For
  example, poverty is measured over the people for whom poverty status is
  determined, and health insurance and disability over the civilian
  noninstitutionalized population.
- **Note:** in Maricao and Culebra unemployment is 0. That is the published estimate
  (0, with a margin of ±15 people), not a missing value. In Puerto Rico, the ACS
  SNAP question captures PAN.
- **Source:** [ACS 2020–2024 Summary File](https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/).

### Census: boundaries of the 78 municipalities (TIGER/Line® 2024)

- **What it is:** the outline of each municipality drawn on the map.
- **Who publishes it:** the U.S. Census Bureau, in the TIGER/Line® 2024 files for
  counties and equivalents (`tl_2024_us_county.zip`).
- **How we use it:** from the national file, the 78 municipalities of Puerto Rico
  are stored unchanged, with a SHA-256. They are then simplified so the map loads
  quickly: each border between two municipalities is simplified only once, so
  neighbors share exactly the same line, with no gaps or overlaps. The tolerance is
  about 11 meters and coordinates are stored with about 1.1 meters of precision. No
  municipality changes more than 0.06% of its area.
- **Islands:** all of them are kept. According to TIGER/Line, Mona and Desecheo are
  part of Mayagüez, and that is how they appear. Culebra and Vieques are drawn with
  their coastal waters.
- **Limitations:** the boundaries are for statistical purposes and are not legal
  descriptions of land. They include coastal waters, so the coast on the map does
  not follow the shoreline exactly.
- **Source:** [TIGER/Line 2024, counties](https://www2.census.gov/geo/tiger/TIGER2024/COUNTY/tl_2024_us_county.zip).

### NHTSA: traffic deaths (FARS 2022–2023)

- **What it is:** deaths in crashes per 100,000 residents, average of 2022 and
  2023, and the total deaths over the two years.
- **Who publishes it:** the National Highway Traffic Safety Administration (NHTSA),
  in its FARS system. Puerto Rico is published in files separate from the national
  ones.
- **How we use it:** we add the deaths of 2022 (271 island-wide) and 2023 (307),
  and divide by 2 and by the ACS 2019–2023 population.
- **Zeros:** Maricao, Sabana Grande, Guayanilla, Culebra and Las Marías have 0. FARS
  records every fatal crash, so these are real zeros.
- **Limitations:** the population (2019–2023) is not from the same period as the
  deaths (2022–2023).
- **Source:** [FARS 2023, Puerto Rico](https://static.nhtsa.gov/nhtsa/downloads/FARS/2023/Puerto%20Rico/FARS2023PuertoRicoCSV.zip)
  and [2022](https://static.nhtsa.gov/nhtsa/downloads/FARS/2022/Puerto%20Rico/FARS2022PuertoRicoCSV.zip).

### CDC: obesity and physical inactivity (BRFSS 2023)

- **What it is:** a single percentage of adults for the whole island. Obesity
  36.0%, leisure-time physical inactivity 52.1%.
- **Who publishes it:** CDC, in the
  [BRFSS dataset](https://data.cdc.gov/Behavioral-Risk-Factors/Behavioral-Risk-Factor-Surveillance-System-BRFSS-P/dttw-5yxu).
- **Limitations:** there is no figure by municipality. The map paints the whole
  island one color and says so.

### BLS: monthly unemployment (LAUS)

- **What it is:** each municipality's unemployment rate, month by month: the
  percentage of the labor force that has no job and is looking for one. Also the
  labor force, employed and unemployed people. Also the series for Puerto Rico as a
  whole, for comparison.
- **Who publishes it:** the U.S. Bureau of Labor Statistics (BLS), in its
  [Local Area Unemployment Statistics](https://www.bls.gov/lau/) (LAUS) program.
- **How we use it:** each not seasonally adjusted LAUS series is requested from the
  [official public API](https://api.bls.gov/publicAPI/v1/timeseries/data/): `LAUCN`
  + municipality FIPS code + eight zeros + the measure (03 rate, 04 unemployed,
  05 employed, 06 labor force). Puerto Rico as a whole is `LAUST720000000000003`.
  The responses are stored as received in `data/raw/bls/laus/` with their SHA-256.
  The site shows the values as BLS publishes them; the differences with the
  previous month and with the same month a year earlier are a subtraction done by
  the project.
- **Which month is shown:** the latest one BLS publishes for all 316 series
  (4 measures × Puerto Rico and 78 municipalities). It is not fixed in the code: if
  one series has a month the others don't, generation fails. Today: August 2026.
- **Preliminary:** BLS marks the most recent month as preliminary (footnote "P") and
  revises it the following month. The site says "Preliminar" ("Preliminary") next to
  the figure.
- **Revisions:** every year, early in the year, BLS revises the months of recent
  years. When updating, the project replaces the whole copy.
- **Stored history:** since January of the year before last (today, January 2024):
  just enough for the previous month, the 12-month change and a 24-month line.
- **Missing data:** if BLS does not publish a value, or publishes it as text, it
  stays empty with its reason. It never becomes 0. In the current copy none is
  missing.
- **Limitations:** these are model estimates, not a count, and BLS does not publish
  a margin of error by municipality. Not seasonally adjusted: to see the trend, it
  is better to compare with the same month a year earlier. The Census rate (ACS,
  5-year) measures something else over another period and does not have to match.
- **Notice required by the API terms:** "BLS.gov cannot vouch for the data or
  analyses derived from these data after the data have been retrieved from
  BLS.gov."

### USAspending: federal funds

- **What it is:** the federal money USAspending records in Puerto Rico in a federal
  fiscal year (October 1 to September 30): obligations, reported outlays and number
  of awards. Today: FY 2026, with FY 2022–2026 for comparison. USAspending data as
  of October 7, 2026; copy retrieved on October 7, 2026.
- **Who publishes it:** the U.S. Department of the Treasury (Bureau of the Fiscal
  Service), at [USAspending.gov](https://www.usaspending.gov/), with data reported
  by agencies (contracts in FPDS, assistance in FABS, accounts in File C).
- **How we use it:** only the [official API](https://api.usaspending.gov/docs/endpoints),
  never the website. About 450 requests, one at a time and with pauses; each
  response is stored as received in `data/raw/usaspending/` with its SHA-256, the
  exact request and the time. The fingerprint of the request plan is kept in the
  manifest.
- **What is added up, at what level, over what period and with which field:**
  - *Obligations:* `federal_action_obligation` of each transaction of a prime
    award with an action date inside the fiscal year, by primary place of
    performance. Level: transaction. There can be negatives (deobligations); they
    are kept.
  - *Outlays:* `total_outlays`, the cumulative payments agencies report for each
    award with activity in the year. Level: award. They cover the whole life of the
    award, so they are **never added to or subtracted from** transaction
    obligations. They are compared with the total obligation of those same awards.
    Reported through August 31, 2026.
  - *Awards:* number of prime awards with activity in the year.
- **Obligated is not spent.** Obligated: the federal government committed to pay.
  Outlaid: the agency reports that it paid. Neither says that the recipient spent
  it. USAspending does not publish "allocated" or "spent" by municipality, and the
  site does not calculate them.
- **Place, not headquarters.** The primary place of performance is used, never the
  address of whoever receives the money. Each dollar falls into one of four states:

  | State | What goes in | On the map? |
  | --- | --- | --- |
  | Attributable to a municipality | Contracts with a municipality (FPDS: where the work is done) and assistance to individuals with a municipality (FABS business type P) | Yes |
  | Recorded in a municipality, uncertain | Other assistance with a municipality: it is reported by the recipient and may be an office that serves the whole island | No |
  | All of Puerto Rico | Assistance for Puerto Rico with no municipality (in FABS, the place format for Puerto Rico with no county is "State-wide") | No |
  | No municipality recorded | Contracts in Puerto Rico with no municipality | No |

  The four add up to the Puerto Rico total for each year (tested, with a tolerance
  of one cent plus half a cent per amount added). Nothing is reassigned by
  concentration or by headquarters: what is uncertain stays uncertain.
- **San Juan.** USAspending records $13.45 billion in San Juan in FY 2026, but only
  $1.81 billion is attributable to the municipality. The rest includes programs
  administered for the whole island from offices in San Juan (for example Medicare,
  Title I and FEMA Public Assistance). The site shows the two figures separately and
  paints only the attributable one.
- **No double counting.** The generator checks that each breakdown adds up to its
  part: award types add up to the Puerto Rico total and to each municipality's
  total; programs add up to assistance; agencies add up to contracts; municipalities
  plus the row with no municipality add up to Puerto Rico at award level. A repeated
  page or municipality makes generation fail.
- **Missing data:** if USAspending records nothing for a municipality, it stays
  empty with its reason. An unreported outlay stays empty, not $0. A $0 only
  appears when the source adds up to $0.
- **Signed amounts.** A year's obligations can be negative: there were more
  deobligations and adjustments than new obligations. The site shows it with its
  sign (−$1.2 millones), never as $0 or as the lowest positive value. On the map,
  positive values use the Arena → Añil scale; $0 has its dot pattern; a net
  negative has its horizontal line pattern; and missing values have the "sin dato"
  ("no data") hatching. In "Los 78, de mayor a menor" ("The 78, highest to
  lowest"), $0 and negatives go at the end, in their own area. None of these
  patterns means "better" or "worse". Outlays can also carry negative adjustments
  and are treated the same way.
- **History FY 2022–2026.** In each municipality's funds detail, a table shows the
  attributable amount for each fiscal year, the change from the previous year and,
  in its own column, what is recorded as uncertain (they are never added). Two
  years and another municipality can be compared with the same measure, the same
  source and the same copy; these are absolute amounts, with no population or
  inflation adjustment, and they do not form a ranking. The change is calculated in
  cents. The percentage only appears when the base year is positive and the final
  year is not negative; if the base year is $0 or negative, or the final year is a
  net deobligation, the amount is given and the reason there is no percentage is
  stated. A real change smaller than 0.1% is written that way, not as 0.0%, and an
  amount or change smaller than $1 keeps its cents. A missing value is not compared
  and is shown as "dato no disponible" ("data not available"). Only amounts in
  exact cents of up to $1 trillion are compared; anything else is rejected instead
  of rounded. FY 2026 is marked with the days between its close and the copy (7):
  it closed shortly before the copy was retrieved and its figures may have changed
  since. All amounts are nominal.
- **CDBG-DR.** HUD's CDBG-DR and CDBG-MIT grants to Puerto Rico show the difference:
  B-18-DP-72-0002: obligated $8.29 billion, outlaid $644.3 million, B-18-DP-72-0001: obligated $8.22 billion, outlaid $4.10 billion, B-18-DE-72-0001: obligated $1.93 billion, outlaid $171.3 million.
- **Recipients:** the project stores no names, addresses or identifiers of whoever
  receives the money (see the Dun & Bradstreet limitation in DATA_LICENSES.md).
- **There is no per-person figure.** These are nominal dollars. Dividing by
  population requires choosing a population source and period, and that has not
  been done.
- **Limitations:** the fiscal year that just closed can keep growing for weeks
  afterwards (agencies report late; Defense, 90 days). Uncertain assistance
  includes money that is local (for example, grants to a municipality): the site
  prefers not to assign it rather than assign it wrong. Contracts use the place
  that FPDS records as where the work is done; if a contract reports an office, the
  site cannot detect it.

### FEMA: recovery and disasters (OpenFEMA)

- **What it is:** what FEMA publishes on OpenFEMA about Puerto Rico's disasters,
  split by program: declarations, Public Assistance (projects), household
  assistance from the Individuals and Households Program (IHP) and Hazard
  Mitigation Assistance (HMA). The site can show all disasters together or a single
  one. The disaster list comes from the source; it is not fixed in the code.
- **Who publishes it:** the Federal Emergency Management Agency (FEMA), on
  [OpenFEMA](https://www.fema.gov/about/openfema/data-sets).
- **Pinned versions:** DisasterDeclarationsSummaries v2 (FEMA updated it on October 8, 2026); PublicAssistanceFundedProjectsDetails v2 (FEMA updated it on October 6, 2026); HazardMitigationAssistanceProjects v4 (FEMA updated it on August 31, 2026); HousingAssistanceOwners v2 (FEMA updated it on October 7, 2026); HousingAssistanceRenters v2 (FEMA updated it on October 7, 2026). Copy retrieved on October 8, 2026.
- **How we use it:** only the OpenFEMA API, never web pages. Each dataset is
  requested in full for Puerto Rico, in pages of 10,000 with a stable order, and the
  records received are checked to be exactly the number OpenFEMA says there are.
  The exact API responses stay only in the local copy (`.cache/fema/raw`, outside
  the repository). The repository stores a **public extract**
  (`data/source/fema/`): the same records and values, but only with the fields on
  an allowlist (`scripts/fema/extract.ts`). It is not the original response; the
  manifest stores the SHA-256 of the original response next to the extract's.
- **What each amount means (they are never the same thing):**
  - *Estimated project cost* (`projectAmount`, Public Assistance): estimated total
    cost, without administrative costs. It is not the obligated amount.
  - *Federal share obligated* (`federalShareObligated`): the federal share FEMA
    obligated for the approved project. This is the map figure.
  - *Total obligated* (`totalObligated`): the federal share plus the
    administrative costs of the recipient and subrecipient.
  - *Amount approved under IHP* (`totalApprovedIhpAmount`): what FEMA approved
    under IHP, owners plus renters. It is not what was paid. *Approved applicants*
    are `approvedForFemaAssistance`; *valid registrations*
    (`validRegistrations`) are accepted registrations, not approvals.
  - *Mitigation* (`federalShareObligated` of HMA): federal share obligated,
    without administrative costs.
  - OpenFEMA does not publish what was **spent** in these datasets, and the site
    never says "spent".
- **Place.** The municipality FEMA indicates is used, by name and code at the same
  time:

  | State | What goes in | On the map? |
  | --- | --- | --- |
  | In a municipality | Mitigation: the project's main municipality. Households: the municipality of the registrations. Name and code match | Yes |
  | Applicant located in a municipality | Public Assistance: FEMA records the municipality of the applicant, not necessarily where the work is | Yes, as "by applicant municipality" |
  | Several municipalities, uncertain | A mitigation project with several municipalities, or a name and code that do not match | No |
  | All of Puerto Rico | FEMA says "Statewide" (or "PUERTO RICO" / "ISLANDWIDE" in a mitigation project's municipalities) | No |
  | No municipality | FEMA indicates no municipality | No |

  The states add up to the Puerto Rico total of each measure and each disaster
  (tested). A measure never mixes "in a municipality" with "applicant located in"
  (tested).
- **"Statewide" with the San Juan code.** In Public Assistance, most "Statewide"
  projects carry county code 127, which is San Juan. The site uses the name: those
  projects belong to all of Puerto Rico and are never assigned to San Juan or split
  among municipalities. Of $39.04 billion obligated across all disasters,
  $30.39 billion is "Statewide" and $8.65 billion is in a municipality.
- **Public Assistance: the municipality is the applicant's.** In this dataset, the
  `county` field is the location of the applicant, not necessarily where the work
  is. That is why the site never calls it "the municipality's money" or "projects
  in" the municipality: it says "from applicants located in". Map decision: the
  Public Assistance map is kept, named "by applicant municipality", because it says
  exactly what the source supports (who was obligated money, by where they are) and
  removing it would hide the data; the profile and the table repeat the
  clarification. The site infers nothing from addresses: it does not use the
  applicants dataset, which includes them.
- **Project status.** The PublicAssistanceProjectsStatus dataset appears in the
  OpenFEMA catalog, but its API and files returned "404" when this pipeline was
  built. So the site does not publish its own project status: it shows the process
  step (`projectProcessStep`) as FEMA writes it, in English.
- **Unusual disasters.** Some Puerto Rico household records are under disasters
  declared for another state (4337, 1561): they are shown with their number and no
  title. Mitigation projects from programs that do not depend on a disaster (PDM,
  FMA) go separately, even though their system gives them a number (9008, 9082).
- **Missing data:** an amount FEMA leaves empty is not added and is counted; it
  never becomes $0. Negative adjustments are kept with their sign.
- **Privacy:** for households, only the rows FEMA already publishes aggregated are
  used, and they are requested **without city or ZIP code**. The site only shows
  totals by municipality and disaster. No property-level or household-level data,
  and no names, are used. The free-text titles of Public Assistance projects
  (`applicationTitle`) are not published, because they sometimes name families
  next to a road or kilometer marker; the table shows FEMA's damage category.
- **FEMA is not added to USAspending.** They are two official publications that may
  count the same money. CDBG-DR grants are from HUD, not FEMA, and stay under
  "Fondos federales" ("Federal funds").
- **Limitations:** the Public Assistance municipality is the applicant's according
  to FEMA, not necessarily the exact site of the work; the site says so. A
  municipality being in a declaration does not mean every resident received help.

### Now in Puerto Rico: NWS alerts and USGS earthquakes

- **What it is:** a strip at the top of the page with the active alerts from the
  National Weather Service (NWS) for Puerto Rico and the region's recent
  earthquakes from USGS. It is not an alert system: for official warnings in time,
  use NOAA Weather Radio, weather.gov and local authorities.
- **It does not say "live".** The site shows the latest copy saved by
  `npm run data:live:update`, with its time in Puerto Rico time (AST, UTC−4, no
  daylight saving) and its age. The page never calls NWS or USGS, and building the
  site requests no data.
- **Freshness, by source:** NWS up to date up to 30 minutes, aging up to 60, stale
  after that (it issues short-duration warnings at any time). USGS up to date up to
  30 minutes, aging up to 3 hours, stale after that (its feed changes every minute,
  but the Puerto Rico Seismic Network locates and reviews with a delay). With no
  good copy: "sin datos" ("no data").
- **None ≠ failure ≠ old copy.** "No hay alertas activas del NWS" ("There are no
  active NWS alerts") or "el USGS no registra eventos" ("USGS records no events")
  is only said with an up-to-date or aging copy. If the copy is stale or the source
  did not answer, the site says "No se pudo confirmar el estado actual" ("The
  current status could not be confirmed") and shows the last saved copy with its
  time. If an update fails, the last good copy is kept and the failed attempt is
  recorded.
- **NWS alerts:** `https://api.weather.gov/alerts/active?area=PR`. The official
  fields are stored, plus a short excerpt (600 characters of description, 400 of
  instructions), marked as an excerpt, with the link to the full alert. Severity
  uses the NWS terms (Extreme, Severe, Moderate, Minor, Unknown) with their
  translation; the site does not invent a danger score or rank municipalities by
  risk. An alert is linked to a municipality **only** through its official SAME
  codes (072 + municipality FIPS); 072000 is all of Puerto Rico; marine zones and
  others without a municipality code stay as "NWS zone". It is never inferred from
  the prose.
- **USGS earthquakes:** the official 7-day feed with all magnitudes
  (`all_week.geojson`, which USGS asks automated applications to use), filtered to
  the region **17°N–20°N, 69°W–63.5°W**: the Puerto Rico Trench to the north, the
  Mona Passage to the west, the Anegada Passage to the east and the Caribbean to
  the south. **No magnitude threshold.** The 24-hour and 7-day windows are measured
  from the time of the copy. Earthquakes are points (latitude, longitude, depth) on
  their own map; they are not turned into municipality values. An empty value (for
  example, the magnitude) stays empty, never 0.
- **USGS tsunami flag:** USGS sets it to 1 for large earthquakes in the ocean;
  according to USGS, it does not indicate that a tsunami happened or will happen.
  The site shows it as a flag, never as a warning. Tsunami warnings are issued by
  NOAA and would appear among the official alerts.
- **Copies:** the exact responses stay in `.cache/live/raw` (outside the
  repository). The repository stores `data/current/nws.json` and
  `data/current/usgs-earthquakes.json`: only allowed fields, with the SHA-256 of
  the original response, the retrieval time, the source time and the last attempt.

### Now in Puerto Rico › Water now: USGS stations

- **What it is:** the latest readings from USGS stations in Puerto Rico: rivers and
  channels (discharge and gage height), rainfall, and reservoirs or lakes (water
  elevation or gage height). **They are not flood warnings** and do not say whether
  there is a drought, how much drinking water there is, whether a dam is safe or
  whether to evacuate. The official warnings are the NWS alerts.
- **API:** the modernized USGS APIs, *Water Data OGC APIs*, version 1
  (`https://api.waterdata.usgs.gov/ogcapi/v1/collections`; documentation at
  `https://api.waterdata.usgs.gov/docs/ogcapi/`). USGS says they replace
  WaterServices (`waterservices.usgs.gov`, including the old instantaneous values
  service), which USGS is decommissioning from November 16, 2026 and retiring on
  February 22, 2027. V1 was announced on September 4, 2026; requests to V0 will be
  redirected to V1 in mid-2027. The API accepts a key for higher limits; without a
  key, this project makes about 6 requests per update (more if the API splits a
  response into pages) with a User-Agent that identifies it, a timeout and at most
  one retry a minute later (also on HTTP 429).
- **Requests:** required `latest-continuous` (latest value of each series with
  `state_code=72`), `monitoring-locations` (site name, type and municipality, by
  ID) and `time-series-metadata` (statistic and computation of each series);
  optional `continuous` (24 hours). If a required one fails, the last good copy is
  kept and the attempt is recorded; "0 stations", "0 rainfall" or "0 discharge" is
  never published. If the optional one fails, the current values are published
  without series or trends.
- **What each number means** (official USGS parameter catalog):
  - Discharge, 00060: cubic feet per second (ft³/s), instantaneous value (statistic
    00011). Shown in the published unit, without conversion.
  - Gage height, 00065: feet, instantaneous. It is the water level at the gage
    above its own reference point; **it is not the river depth or a flood level**.
  - Rainfall, 00045: inches, in 15-minute increments (computation "Decumulated"):
    each value is the rain since the previous record, not a running total. The
    24-hour total (up to each station's latest observation) is given only if the
    increments cover the whole window with no gaps longer than 30 minutes and no
    empty values. Stations are not added together or ranked against each other.
  - Reservoir elevation: above PRVD02 (72379 feet, 72380 meters), above local mean
    sea level (72375, 72376) or above NGVD 29 (62614, 62616). Only one is shown per
    reservoir: PRVD02 in feet first. **There is no fill percentage:** USGS does not
    publish capacity here and the site does not calculate it.
  - Out of scope: groundwater, river surface elevation (72365, different from gage
    height), gates and water quality.
- **Series selection:** one per site and parameter. Series with no observations in
  30 days are not published (discontinued or offline). If two active series of the
  same parameter remain, the site excludes it with its reason and does not pick one
  (in October 2026, Lago Guerrero published two elevation series "in feet" with
  124.11 and 407.19; 124.11 m is 407.19 ft). Discharge and height count for rivers,
  channels and ditches; elevation and height for reservoirs; rainfall for any site
  type. Exclusions are counted by reason in the copy, and ambiguous ones are listed.
- **Station ≠ reading.** A station is a physical USGS site (a site ID, a point on
  the map). A reading is a data series at that station (discharge, gage height,
  rainfall or elevation). A station can have several: one with discharge and gage
  height is 1 station and 2 readings. The site counts the two separately
  ("108 estaciones monitoreadas con 210 mediciones", "108 monitored stations with
  210 readings"), the map puts one point per station and the table groups readings
  under their station.
- **Measurement time ≠ retrieval time.** Each value carries the time the station
  measured it. **Freshness per reading** (by that series' time, not by station, so
  a recent reading does not hide an old or empty one at the same station): recent up
  to 2 hours, a few hours old up to 6, then "sin dato reciente" ("no recent data");
  with no published value, "sin dato" ("no data"). **Copy freshness** (the same as
  alerts and earthquakes): up to date up to 60 minutes, aging up to 3 hours, stale
  after that, no data if it was never retrieved.
- **Zero ≠ missing.** A measured 0 is 0 (a dry channel with the DRY qualifier). A
  value USGS does not publish (for example, with the discharge rating under
  development, RATINGDEV) is "sin dato" ("no data"). A negative value is published
  as is and flagged for review; it is never clipped.
- **Provisional data:** "Provisional" or "Aprobado" ("Approved") is shown as USGS
  marks it, with the warning "Datos provisionales sujetos a revisión por el USGS"
  ("Provisional data subject to revision by USGS"), linked to its statement.
- **Trend:** "subiendo" ("rising"), "bajando" ("falling") or "sin cambio" ("no
  change") only as the exact difference between the latest value and the one from
  3 hours earlier in the same series, with the published precision. No
  "improving", "worsening", "normal" or "high".
- **Geography:** stations are points on their own map; each view uses its shape
  (circle, diamond, square), filled or hollow depending on freshness, and an x for
  no data; size does not indicate the value and scales are never shared between
  measures. A municipality without a station does not have "0". The municipality
  comes from the county code in the USGS metadata and reads "Estación ubicada en …"
  ("Station located in …"), never the municipality's conditions.
- **Copies:** the exact responses stay in `.cache/live/raw`. The repository stores
  `data/current/usgs-water.json` (stations, latest value of each series,
  exclusions, SHA-256 fingerprints of each response) and
  `data/current/usgs-water-series.json` (24 hourly values per series). The page
  loads both files only when needed, outside the initial bundle.

### Now in Puerto Rico › Sea now: NOAA CO-OPS stations

- **Source:** NOAA, National Ocean Service, Center for Operational Oceanographic
  Products and Services (CO-OPS), through its data API
  (`https://api.tidesandcurrents.noaa.gov/api/prod/datagetter`) and its metadata
  API (list of water level stations). No key. Documentation:
  <https://api.tidesandcurrents.noaa.gov/api/prod/>.
- **Stations:** those the metadata list marks with state PR (13 on December 19,
  2026). That day, five published a recent water level: San Juan, La Puntilla
  (`9755371`), Culebra (`9752235`), Esperanza, Vieques (`9752695`), Mayagüez
  (`9759394`) and Isla de Mona (`9759938`). The others answer that there is no
  MLLW or no data; they stay with a null level and NOAA's reason, never 0, and the
  site names them as stations without a recent level.
- **What is stored:** the latest water level (feet above MLLW) with its time and
  NOAA's quality flag (`q=p` provisional, `q=v` verified); the 48-hour high and
  low tide predictions from 00:00 AST; and in San Juan the air and water
  temperature (°F), wind (knots and direction) and barometric pressure (mb), when
  NOAA publishes them.
- **Freshness:** the copy is refreshed every 15 minutes, together with alerts and
  earthquakes: up to date up to 30 minutes, aging up to 60, stale after that. Each
  reading, by its own time: recent up to 1 hour, a few hours old up to 3, then no
  recent reading.
- **Failures:** if the station list or some station's level fails because of a
  network or server error, or if no station publishes a level, the last good copy
  is kept and the attempt is recorded. Predictions and weather are optional: if
  they fail, they stay null.
- **Update:** `npm run data:coast:update`. **Check:** `npm run data:coast:check`.
- **Rights:** U.S. federal government work, public domain; see
  [DATA_LICENSES.md](DATA_LICENSES.md).

---

## How a new source is added

See [CONTRIBUTING.md](CONTRIBUTING.md#data). Every new source needs an official
link, agency, period, geographic level, written terms of use and the
transformation. "I found it online" is not a source.
