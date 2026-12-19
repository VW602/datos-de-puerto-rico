import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { freshness } from "../../src/data/pr/currentModel.ts";
import { LIVE_KEYS, LIVE_ROUTES, isCoastSnapshot } from "../../src/data/pr/liveData.ts";
import { nextTides, readingState, reportingStations, silentStations, type CoastSnapshot } from "../../src/data/pr/coast.ts";
import { handleLive, type BuiltIn } from "../../src/server/liveRead.ts";
import { validateCoast } from "./check.ts";
import {
  coastSnapshot,
  coopsTime,
  normalizeCoast,
  parsePredictions,
  parseWaterLevel,
  prStations,
  recordCoastFailure,
  stableCoastJson,
  type CoastRaw,
} from "./normalize.ts";
import { COAST_FRESHNESS, astDay, predictionsUrl } from "./source.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const published = JSON.parse(read("data/current/noaa-coast.json")) as CoastSnapshot;

const stationsMeta = JSON.stringify({
  stations: [
    { id: "9755371", name: "San Juan, La Puntilla, San Juan Bay", state: "PR", lat: 18.4589, lng: -66.1164 },
    { id: "9752235", name: "Culebra", state: "PR", lat: 18.3009, lng: -65.3025 },
    { id: "9752695", name: "Esperanza, Vieques Island", state: "PR", lat: 18.0939, lng: -65.4714 },
    { id: "9759394", name: "Mayaguez", state: "PR", lat: 18.2188, lng: -67.1624 },
    { id: "9759938", name: "Mona Island", state: "PR", lat: 18.0893, lng: -67.9382 },
    { id: "9752621", name: "Isabel Segunda, Vieques Island", state: "PR", lat: 18.1525, lng: -65.4438 },
    { id: "8518750", name: "The Battery", state: "NY", lat: 40.7, lng: -74.0 },
  ],
});
const wl = (id: string, v: string, q = "p") =>
  JSON.stringify({ metadata: { id }, data: [{ t: "2026-12-19 15:48", v, s: "0.062", f: "0,0,0,0", q }] });
const noMllw = (id: string) => JSON.stringify({ error: { message: `There is no MLLW for the station: ${id}` } });
const preds = JSON.stringify({
  predictions: [
    { t: "2026-12-19 14:58", v: "0.597", type: "L" },
    { t: "2026-12-19 19:52", v: "1.011", type: "H" },
    { t: "2026-12-20 02:26", v: "-0.131", type: "L" },
  ],
});

function raw(overrides: Partial<CoastRaw> = {}): CoastRaw {
  return {
    stations: stationsMeta,
    waterLevel: {
      "9755371": wl("9755371", "1.316"),
      "9752235": wl("9752235", "0.000"),
      "9752695": wl("9752695", "1.309", "v"),
      "9759394": wl("9759394", ""),
      "9759938": wl("9759938", "1.250"),
      "9752621": noMllw("9752621"),
    },
    predictions: { "9755371": preds },
    weather: {
      "9755371": {
        air_temperature: JSON.stringify({ data: [{ t: "2026-12-19 15:48", v: "83.5" }] }),
        wind: JSON.stringify({ data: [{ t: "2026-12-19 15:48", s: "7.39", d: "113.0", dr: "ESE", g: "11.27" }] }),
        air_pressure: JSON.stringify({ error: { message: "No data was found." } }),
      },
    },
    ...overrides,
  };
}

const AT = "2026-12-19T15:59:55.602Z";
function snap(r = raw()): CoastSnapshot {
  return coastSnapshot({
    retrievedAt: AT,
    lastAttempt: { at: AT, ok: true, error: null },
    requests: [
      {
        name: "stations",
        station: null,
        url: "https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=waterlevels",
        sha256: "a".repeat(64),
        bytes: 10,
        required: true,
      },
      ...prStations(r.stations).map((s) => ({
        name: "water_level",
        station: s.id,
        url: `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?station=${s.id}`,
        sha256: "b".repeat(64),
        bytes: 10,
        required: true,
      })),
    ],
    predictionsFrom: "20261219",
    data: normalizeCoast(r, AT),
  });
}

describe("CO-OPS parsing", () => {
  it("GMT times become UTC ISO; odd shapes are null", () => {
    expect(coopsTime("2026-12-19 15:48")).toBe("2026-12-19T15:48:00.000Z");
    expect(coopsTime("yesterday")).toBeNull();
    expect(coopsTime(undefined)).toBeNull();
  });

  it("keeps the published value text and NOAA's provisional flag", () => {
    const { level } = parseWaterLevel(wl("9755371", "1.316", "p"));
    expect(level).toMatchObject({ value: 1.316, valueText: "1.316", quality: "provisional", qualityFlag: "p" });
    expect(parseWaterLevel(wl("9755371", "1.316", "v")).level?.quality).toBe("verified");
  });

  it("a missing level is null with NOAA's reason, never 0; a measured 0 stays 0", () => {
    expect(parseWaterLevel(noMllw("9752621"))).toEqual({
      level: null,
      note: "There is no MLLW for the station: 9752621",
    });
    expect(parseWaterLevel(wl("9759394", "")).level).toBeNull();
    expect(parseWaterLevel(undefined).level).toBeNull();
    expect(parseWaterLevel(wl("9752235", "0.000")).level?.value).toBe(0);
  });

  it("predictions keep high and low tides in time order, and errors give null", () => {
    const tides = parsePredictions(preds)!;
    expect(tides.map((t) => t.type)).toEqual(["L", "H", "L"]);
    expect(tides[2]!.value).toBe(-0.131);
    expect(parsePredictions(JSON.stringify({ error: { message: "x" } }))).toBeNull();
  });

  it("lists Puerto Rico stations only, plus the known five", () => {
    const ids = prStations(stationsMeta).map((s) => s.id);
    expect(ids).not.toContain("8518750");
    expect(ids).toContain("9759938");
    const without = JSON.stringify({ stations: [{ id: "9752235", name: "Culebra", state: "PR", lat: 18.3, lng: -65.3 }] });
    expect(prStations(without).map((s) => s.id)).toEqual([
      "9752235",
      "9752695",
      "9755371",
      "9759394",
      "9759938",
    ]);
  });

  it("weather keeps what NOAA published and leaves the rest null", () => {
    const w = normalizeCoast(raw(), AT).weather[0]!;
    expect(w.airTemperatureF?.valueText).toBe("83.5");
    expect(w.wind).toMatchObject({ speedKnots: 7.39, directionCardinal: "ESE", gustKnots: 11.27 });
    expect(w.airPressureMb).toBeNull();
    expect(w.waterTemperatureF).toBeNull();
  });

  it("prediction window starts on the Puerto Rico day", () => {
    expect(astDay("2026-12-20T02:00:00.000Z")).toBe("20261219");
    expect(predictionsUrl("9755371", "20261219")).toContain("interval=hilo");
    expect(predictionsUrl("9755371", "20261219")).toContain("time_zone=gmt");
  });
});

describe("coast snapshot", () => {
  it("normalizes, validates and serializes stably", () => {
    const s = snap();
    expect(() => validateCoast(s)).not.toThrow();
    expect(isCoastSnapshot(s)).toBe(true);
    expect(stableCoastJson(s)).toBe(stableCoastJson(JSON.parse(stableCoastJson(s))));
    const byId = new Map(s.data.stations.map((x) => [x.id, x]));
    expect(byId.get("9752621")!.waterLevel).toBeNull();
    expect(byId.get("9759394")!.waterLevel).toBeNull();
    expect(byId.get("9752235")!.waterLevel!.value).toBe(0);
  });

  it("the published copy passes the validator and the site's read check", () => {
    expect(() => validateCoast(published)).not.toThrow();
    expect(isCoastSnapshot(published)).toBe(true);
    expect(reportingStations(published).length).toBeGreaterThanOrEqual(1);
    for (const st of published.data.stations) if (!st.waterLevel) expect(st.waterLevelNote).toBeTruthy();
  });

  it("rejects a missing level written as 0-less data without a reason, and a changed quality", () => {
    const s = snap();
    const bad = structuredClone(s);
    const silent = bad.data.stations.find((x) => !x.waterLevel)!;
    silent.waterLevelNote = null;
    expect(() => validateCoast(bad)).toThrow();
    const q = structuredClone(s);
    q.data.stations.find((x) => x.waterLevel)!.waterLevel!.quality = "verified";
    q.contentSha256 = coastSnapshot({
      retrievedAt: q.retrievedAt,
      lastAttempt: q.lastAttempt,
      requests: q.provenance.requests,
      predictionsFrom: q.provenance.predictionsFrom,
      data: q.data,
    }).contentSha256;
    expect(() => validateCoast(q)).toThrow(/calidad/);
  });

  it("a failed update keeps the last good copy and records the attempt", () => {
    const good = snap();
    const failed = recordCoastFailure(good, { at: "2026-12-19T16:30:00.000Z", ok: false, error: "HTTP 503" });
    expect(failed.retrievedAt).toBe(good.retrievedAt);
    expect(failed.data).toEqual(good.data);
    expect(failed.lastAttempt).toEqual({ at: "2026-12-19T16:30:00.000Z", ok: false, error: "HTTP 503" });
    expect(() => validateCoast(failed)).not.toThrow();
    const none = recordCoastFailure(null, { at: AT, ok: false, error: "HTTP 503" });
    expect(none.retrievedAt).toBeNull();
    expect(none.data.stations).toEqual([]);
    expect(() => validateCoast(none)).not.toThrow();
  });
});

describe("freshness", () => {
  it("copy: current up to 30 minutes, aging up to 60, stale after", () => {
    const at = (m: number) => new Date(Date.parse(AT) + m * 60000);
    expect(COAST_FRESHNESS).toEqual({ currentMinutes: 30, staleMinutes: 60 });
    expect(freshness(AT, at(30), COAST_FRESHNESS)).toBe("CURRENT");
    expect(freshness(AT, at(31), COAST_FRESHNESS)).toBe("AGING");
    expect(freshness(AT, at(60), COAST_FRESHNESS)).toBe("AGING");
    expect(freshness(AT, at(61), COAST_FRESHNESS)).toBe("STALE");
    expect(freshness(null, at(1), COAST_FRESHNESS)).toBe("UNAVAILABLE");
  });

  it("reading: recent up to 1 hour, aging up to 3 hours, stale after, no reading when null", () => {
    const t = published.readingFreshness;
    const obs = "2026-12-19T15:48:00.000Z";
    const at = (m: number) => new Date(Date.parse(obs) + m * 60000);
    expect(readingState(obs, at(60), t)).toBe("CURRENT");
    expect(readingState(obs, at(61), t)).toBe("AGING");
    expect(readingState(obs, at(180), t)).toBe("AGING");
    expect(readingState(obs, at(181), t)).toBe("STALE");
    expect(readingState(null, at(1), t)).toBe("NO_DATA");
  });
});

describe("page helpers", () => {
  it("next high and low tide after the reader's time", () => {
    const tides = parsePredictions(preds);
    const n = nextTides(tides, new Date("2026-12-19T16:00:00Z"));
    expect(n.high?.at).toBe("2026-12-19T19:52:00.000Z");
    expect(n.low?.at).toBe("2026-12-20T02:26:00.000Z");
    expect(nextTides(null, new Date())).toEqual({ high: null, low: null });
    const past = nextTides(tides, new Date("2026-12-21T00:00:00Z"));
    expect(past).toEqual({ high: null, low: null });
  });

  it("reporting and silent stations are split by whether a level was published", () => {
    const s = snap();
    expect(reportingStations(s).length + silentStations(s).length).toBe(s.data.stations.length);
    expect(silentStations(s).every((x) => x.waterLevel === null)).toBe(true);
  });
});

describe("/live/coast.json", () => {
  const builtIn = {
    nws: JSON.parse(read("data/current/nws.json")),
    earthquakes: JSON.parse(read("data/current/usgs-earthquakes.json")),
    water: {
      snapshot: JSON.parse(read("data/current/usgs-water.json")),
      series: JSON.parse(read("data/current/usgs-water-series.json")),
    },
    coast: published,
  } as unknown as BuiltIn;

  it("serves the built-in copy without KV, and a newer valid KV copy", async () => {
    const a = await handleLive(new Request("https://x/live/coast.json"), undefined, builtIn);
    expect(((await a.json()) as CoastSnapshot).retrievedAt).toBe(published.retrievedAt);
    const newer = { ...published, retrievedAt: new Date(Date.parse(published.retrievedAt!) + 60000).toISOString() };
    const kv = { get: async (k: string) => (k === LIVE_KEYS.coast ? JSON.stringify(newer) : null) };
    const b = await handleLive(new Request("https://x" + LIVE_ROUTES.coast), kv, builtIn);
    expect(b.headers.get("x-live-source")).toBe("kv");
  });

  it("a malformed or older KV copy never replaces the built-in one", async () => {
    for (const stored of ["{bad", JSON.stringify({ ...published, schemaVersion: 9 }), JSON.stringify({ ...published, retrievedAt: "2020-01-01T00:00:00.000Z" })]) {
      const kv = { get: async () => stored };
      const r = await handleLive(new Request("https://x/live/coast.json"), kv, builtIn);
      expect(r.headers.get("x-live-source")).toBe("built-in");
    }
  });

  it("status lists coast with its thresholds", async () => {
    const r = await handleLive(new Request("https://x/live/status.json"), undefined, builtIn);
    const body = (await r.json()) as { sources: Record<string, { freshness: unknown }> };
    expect(body.sources.coast!.freshness).toEqual({ currentMinutes: 30, staleMinutes: 60 });
  });
});

describe("fallback file", () => {
  it("a failed write path never empties the committed copy", () => {
    const dir = mkdtempSync(join(tmpdir(), "coast-"));
    mkdirSync(join(dir, "data/current"), { recursive: true });
    writeFileSync(join(dir, "data/current/noaa-coast.json"), stableCoastJson(published));
    const kept = recordCoastFailure(JSON.parse(readFileSync(join(dir, "data/current/noaa-coast.json"), "utf8")), {
      at: AT,
      ok: false,
      error: "timeout",
    });
    expect(kept.data.stations.length).toBe(published.data.stations.length);
    rmSync(dir, { recursive: true, force: true });
  });
});
