# Data licenses

**The software and the data have different licenses.**

- The **code** in this repository (scripts, components, tests, configuration) is
  under the MIT license. See [LICENSE](LICENSE).
- The **data** belongs to the agencies that publish it. The MIT license does
  **not** cover it. Each source keeps its own terms, summarized below with a link to
  the official evidence.

This version only includes U.S. federal government sources whose terms are written
down and allow redistributing the data. No dataset from the government of Puerto
Rico is included, because its redistribution rights are not yet confirmed in
writing.

This is not legal advice. If you plan to reuse the data, read each source's terms.

## Summary

| Source | What is in the repository | Terms | What it asks for |
| --- | --- | --- | --- |
| Census, ACS 2019–2023 and 2020–2024 | Copy of the Puerto Rico rows of the Summary File (`data/raw/census`), normalized estimates and generated measures | U.S. federal government work, no U.S. copyright (17 U.S.C. §105) | Cite the Census Bureau as the source; do not suggest that the Census Bureau endorses the project |
| Census, TIGER/Line® 2024 | The 78 municipalities from the national county file (`data/raw/geo`) and their simplified version | U.S. federal government work, no U.S. copyright (17 U.S.C. §105) | Cite the Census Bureau; show the TIGER/Line® trademark notice in a visible place; state that the boundaries are for statistical purposes |
| NHTSA, FARS 2022–2023 | Deaths by municipality and the calculated rate (`src/data/pr/municipios.json`) | U.S. Public Domain label on data.gov | Cite NHTSA (good practice) |
| CDC, BRFSS 2023 | Three island-wide percentages (`src/data/pr/layers.ts`) | "Public Domain" license on data.cdc.gov | Cite CDC |
| NWS (NOAA) | Normalized active alerts, with short excerpts (`data/current/nws.json`) | Public domain (NWS disclaimer) | Do not claim it as your own; do not suggest NWS/NOAA endorsement; do not modify it and present it as official (excerpts are marked as excerpts) |
| USGS | Normalized earthquakes in the region (`data/current/usgs-earthquakes.json`) | U.S. public domain | Credit the U.S. Geological Survey; do not use its identifier |
| NOAA CO-OPS | Normalized water level, tide predictions and coastal weather from stations (`data/current/noaa-coast.json`) | U.S. federal government work, public domain | Credit NOAA; do not use its logo |
| USGS (Water Data for the Nation) | Normalized water readings from stations (`data/current/usgs-water.json`, `usgs-water-series.json`) | U.S. public domain | Credit the U.S. Geological Survey; warn that provisional data may be revised; do not use its identifier |
| FEMA, OpenFEMA | A public extract of the API responses, with only the fields the site uses (`data/source/fema`; not the original response), and the generated totals and projects (`data/generated/fema-pr.json`, `data/generated/fema-projects/`) | OpenFEMA terms and conditions | Cite the dataset with its version and retrieval date; include FEMA's notice verbatim; do not use FEMA or DHS logos; do not re-identify people |
| Treasury, USAspending | The API responses as received (`data/raw/usaspending`) and the generated totals (`data/generated/usaspending-pr.json`) | Open data according to the USAspending About page, subject to the Dun & Bradstreet limitation | Cite USAspending.gov with the access date; do not disseminate entity names or addresses in bulk (the project does not store them) |
| BLS, LAUS | The API responses as received (`data/raw/bls/laus`) and the generated monthly series (`data/generated/bls-laus.json`) | Public domain, according to the BLS copyright page; API terms of service | Cite BLS; state the date the data was retrieved; include the BLS notice verbatim; do not use the BLS emblem or logo |

## Census: American Community Survey

- **Evidence:** the TIGER/Line 2024 technical documentation (ch. 1) says that U.S.
  federal government works have no copyright and asks users to cite the Census
  Bureau. The project does not use the Census API; if it did, its
  [terms](https://www.census.gov/data/developers/about/terms-of-service.html) ask
  to state that the product uses the API but is not endorsed or certified by the
  Census Bureau.
- **Citation the site uses:** "Fuente: U.S. Census Bureau, American Community Survey
  (Puerto Rico Community Survey), estimados de 5 años. Este proyecto usa datos del
  Censo, pero el Censo no lo respalda ni lo certifica."

## Census: TIGER/Line® 2024

- **Evidence:** [TIGER/Line 2024 technical documentation](https://www2.census.gov/geo/pdfs/maps-data/data/tiger/tgrshp2024/TGRSHP2024_TechDoc.pdf),
  ch. 1.
- **Notice:** TIGER/Line® is a registered trademark of the U.S. Census Bureau. The
  notice appears in the footer of the site's home page.
- The boundaries are for statistical purposes. They are not legal descriptions of
  land.

## NHTSA: FARS

- **Evidence:** the [FARS page on data.gov](https://catalog.data.gov/dataset/fatality-analysis-reporting-system-fars)
  publishes the dataset with the U.S. Public Domain label.
- **Citation the site uses:** "Fuente: NHTSA, Fatality Analysis Reporting System
  (FARS), archivos de Puerto Rico 2022 y 2023."

## CDC: BRFSS

- **Evidence:** the metadata of the [dataset on data.cdc.gov](https://data.cdc.gov/Behavioral-Risk-Factors/Behavioral-Risk-Factor-Surveillance-System-BRFSS-P/dttw-5yxu)
  lists the license as "Public Domain".
- **Citation the site uses:** "Fuente: CDC, Behavioral Risk Factor Surveillance
  System 2023."

## BLS: LAUS

- **Evidence:** the [BLS copyright page](https://www.bls.gov/opub/copyright-information.htm)
  says that what BLS publishes is in the public domain and can be used without
  permission, citing BLS as the source; the BLS emblem is a registered trademark.
  The [API terms of service](https://www.bls.gov/developers/termsOfService.htm)
  (modified August 30, 2023) ask to cite the date the data was retrieved, include
  the notice below, not modify or misrepresent the content while attributing it to
  BLS, and not use the logo. Read on October 6, 2026 (local time).
- **Notice (verbatim):** "BLS.gov cannot vouch for the data or analyses derived
  from these data after the data have been retrieved from BLS.gov." It is in the
  citation, in "¿De dónde sale este dato?" and in `data/generated/bls-laus.json`.
- **Retrieval date:** October 7, 2026 (UTC), in `data/raw/bls/laus/manifest.json`
  and on the site.
- **Citation the site uses:** "Fuente: U.S. Bureau of Labor Statistics, Local Area
  Unemployment Statistics (LAUS), datos mensuales sin ajuste estacional."

## USAspending (Department of the Treasury)

- **Evidence:** the [About page of USAspending.gov](https://www.usaspending.gov/about),
  *Licensing* section, read on October 6, 2026: the site's data may be copied,
  adapted, redistributed or used for commercial or non-commercial purposes, subject
  to the [Dun & Bradstreet data use limitation](https://www.usaspending.gov/db_info).
- **The D&B limitation** covers the name, address, city, state, country, county and
  ZIP of entities: it asks for attribution to D&B and prohibits disseminating them
  in bulk. It also prohibits extracting website content with robots. This project
  uses the official API and **does not store or publish recipient names, addresses
  or identifiers**: only amounts aggregated by municipality, agency and program,
  and CDBG award numbers.
- **Citation the site uses:** "Fuente: USAspending.gov, U.S. Department of the
  Treasury, Bureau of the Fiscal Service, https://www.usaspending.gov.", with the
  retrieval date.
- **No affiliation:** the Treasury does not endorse this project.

## FEMA: OpenFEMA

- **Evidence:** the [OpenFEMA terms and conditions](https://www.fema.gov/about/openfema/terms-conditions)
  (updated January 22, 2025; read on October 7, 2026). The API data has no controls
  on its use. They ask to:
  - cite the endpoint with its version, and the date and time of retrieval;
  - state verbatim: "This product uses the Federal Emergency Management Agency's
    OpenFEMA API, but is not endorsed by FEMA. The Federal Government or FEMA
    cannot vouch for the data or analyses derived from these data after the data
    have been retrieved from the Agency's website(s).";
  - not use FEMA or DHS logos or seals without written permission;
  - not modify or misrepresent the content, and keep stating that it comes from
    FEMA;
  - not re-identify or try to re-identify people, or publish data that could
    identify them.
- **Noted risk:** FEMA may ask for the data to stop being used and for copies to be
  destroyed. In a public repository that cannot be fully undone; if FEMA asked, the
  project would remove the data. That is why the stored copy covers only Puerto
  Rico and, for households, has no city or ZIP code.
- **Citation the site uses:** "Fuente: Federal Emergency Management Agency (FEMA),
  OpenFEMA", with the dataset, version, retrieval date and the notice above.

## NWS and USGS (Now in Puerto Rico)

- **NWS:** the [disclaimer](https://www.weather.gov/disclaimer) says the information
  is in the public domain and may be used for any lawful purpose, without claiming
  it as your own, without suggesting NWS/NOAA endorsement, and without modifying it
  and presenting it as official material. The
  [API documentation](https://www.weather.gov/documentation/services-web-api) asks
  for a User-Agent that identifies the application and for no more than one retry
  per minute. Read on October 7, 2026.
- **USGS:** the [copyrights and credits page](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits)
  says USGS data is in the public domain and asks to credit the U.S. Geological
  Survey; its identifier is a registered trademark. Read on October 7, 2026.
- **USGS, water:** the same page (read on October 10, 2026) covers the water data.
  The [provisional data statement](https://waterdata.usgs.gov/provisional-data-statement/)
  says provisional data may be revised and has not received final USGS approval; the
  site says so next to the readings. All published series are from USGS. The
  [keys page](https://api.waterdata.usgs.gov/docs/ogcapi/keys/) explains that a key
  gives higher limits; the project does not need one.

- **NOAA CO-OPS, coast:** CO-OPS is part of the National Ocean Service, a U.S.
  federal agency, and its data is a federal government work in the public domain.
  The [National Ocean Service disclaimer](https://oceanservice.noaa.gov/disclaimer.html)
  asks to credit NOAA when its data is used; the site cites NOAA/NOS/CO-OPS and
  does not use its logo. Checked on December 19, 2026.

## If you propose a new source

A source is included only when its terms allow, in writing, showing and
redistributing the data. Being from the government is not enough. See
[CONTRIBUTING.md](CONTRIBUTING.md#data).
