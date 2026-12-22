# Operations

How current data is kept up to date and how the site is deployed
(`https://datos.tn242.com/`). Required monthly cost: $0 (Cloudflare and GitHub
free plans).

## Current data: the clock, the job and the store

```
Cloudflare Cron (datos-scheduler Worker)
  → GitHub workflow_dispatch of "Live data → KV"
  → update, normalize and validate with the repository scripts
  → Workers KV (datos-live)
  → site routes /live/*.json
```

- **The clock** is the `datos-scheduler` Worker (`infra/datos-scheduler/`). It
  only asks GitHub to run "Live data → KV": every 15 minutes (NWS alerts, USGS
  earthquakes and NOAA CO-OPS coast) and at minute 7 of every hour (USGS water only:
  alerts and earthquakes were refreshed 7 minutes earlier). It has no routes,
  `workers.dev` is off and it neither reads nor writes data. GitHub cron is not
  used: in a test of about 45 hours, an hourly cron ran only 7 times.
- **The job** is the "Live data → KV" workflow (`live-kv.yml`). No `npm ci`, no
  build and no deploy. It publishes a source only if the copy was retrieved in that
  run, passes the usual validators and the site's read checks, and is newer than
  the one KV stores. Water (copy and series) goes in a single value.
- **The store** is Workers KV (`live:nws`, `live:earthquakes`, `live:water`,
  `live:coast`, and `status:<source>` with the source's status). The site serves
  the KV value if it is valid and newer than the copy bundled with the site;
  otherwise, the bundled copy. `status:<source>` is written on every failure and
  on every change of state, not on every repeated success (free KV allows 1,000
  writes a day): `since` says how long the state has lasted; on a failure,
  `lastAttemptAt` and `lastSuccess` (the copy KV keeps serving). Every attempt is
  in the run log on GitHub.

**Fails closed.** If a source does not update or does not validate, or KV fails,
nothing is written for that source: the good data stays in KV and the site says how
old it is. GitHub sends an email when the workflow fails. In addition, a daily
watchdog (`watchdog.yml`) reads `/live/status.json` and fails if any source goes
past its "stale" limit.

To refresh by hand: Actions → "Live data → KV" → Run workflow (`target`:
`production`; `sources`: `all` for all four sources, or one of them).

## GitHub Actions workflows

| Workflow | When | What it does | Approval |
| --- | --- | --- | --- |
| `CI` (`ci.yml`) | Every pull request and push to `main` | `npm run check`, Cloudflare build and its check | No |
| `Live data → KV` (`live-kv.yml`) | By `datos-scheduler` and by hand | Current data → KV, no deploy | No |
| `Deploy application` (`deploy.yml`) | By hand | Builds and deploys the site Worker | Yes (`preview` environment) |
| `Slow data (review branch)` (`slow.yml`) | By hand | BLS, FEMA and/or USAspending → branch `data/slow-<run>` for review | Yes (`slow-data` environment) |
| `Watchdog` (`watchdog.yml`) | Once a day (13:17 UTC) and by hand | Reads `/live/status.json`; fails if data is stale | No |

Anything that deploys or pushes branches needs approval, so the clock's token
(which can trigger workflows) cannot deploy on its own.

## Census and TIGER/Line (by hand, once a year)

They are not automated. The Census Bureau publishes the 5-year ACS every December;
TIGER/Line, one edition a year.

1. On a new branch, change the release in `scripts/census/releases.ts` or in
   `scripts/geo/source.ts`.
2. `npm run data:census:update` or `npm run data:geo:update` (only
   `www2.census.gov`).
3. `npm run data:census:generate -- --allow-changes` or
   `npm run data:geo:generate -- --allow-changes`, and review the change.
4. `npm run data:registry:generate` and `npm run check`.
5. Pull request; `CI` has to pass.

## Cloudflare

- Worker `datos-de-puerto-rico` at `datos.tn242.com`, deployed by "Deploy
  application" from the output of `npm run build:cloudflare`. Compatibility date
  pinned to `2026-10-08`; `npm run check:cloudflare` checks it, and also requires
  the `LIVE_DATA` KV and no Cron Trigger on this Worker.
- The site Worker only answers at `datos.tn242.com`: `workers_dev` and
  `preview_urls` are off in `vite.config.ts` (and `check:cloudflare` requires
  it).
- Worker `datos-scheduler`: two Cron Triggers, no routes and no `workers.dev`.
- The `/live/*` routes are cached for 60 seconds in Cloudflare's cache (Cache
  API). Cloudflare applies the zone's "Browser Cache TTL" (4 hours by default) to
  what comes out of that cache; the Worker sets `max-age=60` again on every
  response, so the browser does not keep current data for hours.
- HSTS: `max-age=86400`, this domain only (no `includeSubDomains`) and no
  `preload`. The Worker sends it, so `tn242.com` and `www` do not change. To
  raise it: one week (`604800`), then six months (`15552000`), each step after
  confirming everything is still on HTTPS.
- The share image (`public/og.png`, 1200×630) is the outlines of the 78
  municipalities from `data/generated/municipios.geometry.json` and the site name,
  with no figures; it works the same in Spanish and English.
- No analytics: a zone configuration rule turns off RUM for `datos.tn242.com`.

## Secrets (names only)

| Name | Where | What for |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | `preview` environment | Deploy the site Worker (*Workers Scripts: Edit*) |
| `CLOUDFLARE_KV_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | `live-data` environment | Write to KV (*Workers KV Storage: Edit*) |
| `GITHUB_DISPATCH_TOKEN` | `datos-scheduler` Worker secret | Trigger "Live data → KV" (fine-grained GitHub token, this repository only, *Actions: Read and write*) |
| `BLS_API_KEY` (optional) | Repository | Free BLS key for the v2 API |

The environments only accept runs from `main`. Rotating the clock token: create a
new one, in `infra/datos-scheduler/` run
`npx wrangler secret put GITHUB_DISPATCH_TOKEN --config ./wrangler.jsonc`, confirm
the next run and revoke the previous one. `--config` is required: without it,
Wrangler finds the site's generated configuration in `.wrangler/` at the root.
