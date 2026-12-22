import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeroMap, MAP_SHAPES } from "@/components/v2/HeroMap";
import geometry from "../../../data/generated/municipios.geometry.json";
import mapPaths from "./map.generated.json";
import {
  DARK_NEGATIVE_PATTERN_ID,
  DARK_NO_DATA_HATCH,
  DARK_NO_DATA_PATTERN_ID,
  DARK_RAMP,
  DARK_SIGNED_PATTERNS,
  DARK_ZERO_PATTERN_ID,
  NO_DATA_FILL,
  NO_DATA_HATCH,
  NO_DATA_PATTERN_ID,
  RAMP,
  colorForValue,
  darkColorForValue,
  darkRampColor,
  rampColor,
} from "../scale";
import {
  SHAPES,
  SHAPE_BY_ID,
  WORLD_WIDTH,
  boundaryDistance,
  candidatesAt,
  clampView,
  contains,
  fitView,
  focusView,
  labelWidth,
  MAIN_ISLAND,
  mainIslandView,
  neighborInDirection,
  placeLabels,
  viewBox,
  resolveTap,
  zoomView,
  MAX_ZOOM,
} from "./geo";
import { prMetricById } from "./metrics";
import { agencyDisplay, deltaText, searchPlaces, shortPeriod } from "./present";
import { PUBLIC_SOURCES } from "./sources";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const idByName = new Map(SHAPES.map((shape) => [shape.name, shape.id]));

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("Arena → Añil scale", () => {
  it("uses exactly the seven approved stops", () => {
    expect(RAMP).toEqual([
      "#FFF7DA",
      "#DEE197",
      "#85CF95",
      "#3BACA6",
      "#2181A4",
      "#2E5297",
      "#282869",
    ]);
    expect(rampColor(0)).toBe("#FFF7DA");
    expect(rampColor(1)).toBe("#282869");
  });

  it("mixes in OKLab the same way as the validated test (poverty 40–44 over 24.3–63.6)", () => {
    const colors = [40, 41, 42, 43, 44].map((v) => colorForValue(v, 24.3, 63.6, "linear"));
    expect(colors).toEqual(["#6AC19D", "#60BC9F", "#54B7A2", "#48B1A4", "#3BACA6"]);
  });

  it("the official zero is the lowest valid tone", () => {
    expect(colorForValue(0, 0, 22.9, "linear")).toBe(RAMP[0]);
  });
});

describe("no data: always a pattern, never flat gray", () => {
  it("a missing value uses the pattern, not a scale color or a gray", () => {
    expect(colorForValue(null, 0, 10, "linear")).toBe(NO_DATA_FILL);
    expect(NO_DATA_FILL).toBe(`url(#${NO_DATA_PATTERN_ID})`);
    expect(NO_DATA_FILL).not.toBe(colorForValue(0, 0, 10, "linear"));
  });

  it("the pattern draws visible stripes over the base (≥ 3:1), on the light and the dark map", () => {
    expect(NO_DATA_HATCH.stripeWidth).toBeGreaterThan(1);
    expect(contrast(NO_DATA_HATCH.stripe, NO_DATA_HATCH.base)).toBeGreaterThanOrEqual(3);
    const markup = renderToStaticMarkup(
      <HeroMap locale="es" fills={{}} selectedId={null} onSelect={() => {}} label="" />,
    );
    expect(markup).toContain(`<pattern id="${DARK_NO_DATA_PATTERN_ID}"`);
    expect(markup).toMatch(new RegExp(`<line[^>]*stroke="${DARK_NO_DATA_HATCH.stripe}"`));
    expect(markup).toMatch(new RegExp(`<rect[^>]*fill="${DARK_NO_DATA_HATCH.base}"`));
    expect(DARK_NO_DATA_HATCH.stripeWidth).toBeGreaterThan(1);
    expect(contrast(DARK_NO_DATA_HATCH.stripe, DARK_NO_DATA_HATCH.base)).toBeGreaterThanOrEqual(3);
  });

  it("the map CSS does not fill the municipios (it does not cover the pattern)", () => {
    const css = readFileSync(join(ROOT, "src/styles.css"), "utf8");
    const rule = css.match(/\.map-municipio\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).not.toMatch(/(^|[^-])fill\s*:/);
  });
});

describe("map states without relying on color", () => {
  const css = readFileSync(join(ROOT, "src/styles.css"), "utf8");
  const rule = (name: string) => css.match(new RegExp(`\\.${name}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  const width = (text: string) => Number(text.match(/stroke-width:\s*([\d.]+)px/)?.[1]);

  it("selected: solid white line over a cyan halo, wider", () => {
    expect(rule("map-selected")).toMatch(/stroke:\s*#ffffff/);
    expect(rule("map-selected")).not.toMatch(/dasharray/);
    expect(rule("map-selected-glow")).toMatch(/stroke:\s*var\(--color-cyan\)/);
    expect(width(rule("map-selected-glow"))).toBeGreaterThan(width(rule("map-selected")));
  });

  it("hover and focus: thinner than the selection", () => {
    const hover = css.match(/\.map-link:hover \.map-municipio\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(width(hover)).toBeLessThan(width(rule("map-selected")));
    expect(css).toMatch(/\.map-link:focus-visible \.map-municipio,\s*\.map-link:hover \.map-municipio/);
  });

  it("the selected municipio is drawn on top, with its halo, on the home map", () => {
    const markup = renderToStaticMarkup(
      <HeroMap locale="es" fills={{}} selectedId="72065" onSelect={() => {}} label="" />,
    );
    expect(markup).toMatch(/class="map-outline map-selected-glow"[\s\S]*class="map-outline map-selected"/);
  });
});

describe("dark scale (map card)", () => {
  it("slate blue → indigo → coral, without changing its stops", () => {
    expect(DARK_RAMP).toEqual(["#2B3D6B", "#3D4FA6", "#6650D1", "#B04BAE", "#F43F5E"]);
    expect(darkRampColor(0)).toBe("#2B3D6B");
    expect(darkRampColor(1)).toBe("#F43F5E");
  });

  it("each stop is lighter than the previous one, and the lowest stands out from the background", () => {
    const lum = DARK_RAMP.map(luminance);
    for (let i = 1; i < lum.length; i += 1) expect(lum[i]).toBeGreaterThan(lum[i - 1]);
    expect(contrast(DARK_RAMP[0], "#0B1120")).toBeGreaterThanOrEqual(1.5);
  });

  it("no data, zero and net negative have their own pattern, never a scale color", () => {
    expect(darkColorForValue(null, 0, 10, "linear")).toBe(`url(#${DARK_NO_DATA_PATTERN_ID})`);
    expect(darkColorForValue(0, 0, 10, "log", true)).toBe(`url(#${DARK_ZERO_PATTERN_ID})`);
    expect(darkColorForValue(-5, 0, 10, "log", true)).toBe(`url(#${DARK_NEGATIVE_PATTERN_ID})`);
    expect(darkColorForValue(0, 0, 10, "linear")).toBe(DARK_RAMP[0]);
    expect(DARK_SIGNED_PATTERNS.zero.base).toBe(DARK_NO_DATA_HATCH.base);
  });
});

describe("the old palette and fonts are gone from production", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(ts|tsx|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path);
    }
  };
  walk(join(ROOT, "src"));

  it("no bronze, no old dark mode, no Fraunces/Outfit/Alegreya/Plex", () => {
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(
        /#d4a054|#31463c|#7d6840|#f6e7c4|#0c1210|#161e1b|Fraunces|Outfit|Alegreya|IBM Plex/i,
      );
    }
  });

  it("the interface text does not grade (no better/worse/winner)", () => {
    for (const file of files.filter((path) => path.includes("components"))) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(
        /\b(mejor(es)?|peor(es)?|ganador|perdedor|best|worst|winner)\b/i,
      );
    }
  });
});

describe("map geometry", () => {
  const collection = geometry as unknown as GeoJSON.FeatureCollection;

  it("draws the 78 municipios with all their rings, without dropping or inventing islands", () => {
    expect(SHAPES).toHaveLength(78);
    expect(WORLD_WIDTH).toBe(1000);
    for (const feature of collection.features) {
      const id = (feature.properties as { id: string }).id;
      const shape = SHAPE_BY_ID.get(id)!;
      const rings =
        feature.geometry.type === "Polygon"
          ? feature.geometry.coordinates.length
          : (feature.geometry as GeoJSON.MultiPolygon).coordinates.reduce(
              (sum, polygon) => sum + polygon.length,
              0,
            );
      expect(shape.rings, id).toHaveLength(rings);
      expect(shape.d.length, id).toBeGreaterThan(10);
    }
  });

  it("Mona and Desecheo are still part of Mayagüez, in their place to the west", () => {
    const mayaguez = SHAPE_BY_ID.get("72097")!;
    expect(mayaguez.rings.length).toBeGreaterThanOrEqual(3);
    expect(mayaguez.bounds.x0).toBeLessThan(SHAPE_BY_ID.get("72005")!.bounds.x0);
  });

  it("when Mayagüez is picked, the map goes to the town on the main island, not to Mona", () => {
    const mayaguez = SHAPE_BY_ID.get("72097")!;
    const view = focusView("72097", 390, 250)!;
    expect(view.cx).toBeGreaterThan(SHAPE_BY_ID.get("72005")!.bounds.x0);
    expect(contains(mayaguez, view.cx, view.cy)).toBe(true);
    expect(contains(mayaguez, ...mayaguez.label)).toBe(true);
  });
});

describe("taps on small municipios", () => {
  const catano = SHAPE_BY_ID.get(idByName.get("Cataño")!)!;
  const bayamon = SHAPE_BY_ID.get(idByName.get("Bayamón")!)!;

  it("a tap on the border between Cataño and Bayamón asks to choose, always in the same order", () => {
    const vertex = catano.rings.flat().find(([x, y]) => boundaryDistance(bayamon, x, y) < 0.01)!;
    expect(vertex).toBeDefined();
    const first = resolveTap(vertex[0], vertex[1], 3);
    const again = resolveTap(vertex[0], vertex[1], 3);
    expect(first).toEqual(again);
    expect(first.kind).toBe("choose");
    if (first.kind === "choose") {
      const names = first.candidates.map((c) => c.name);
      expect(names).toContain("Cataño");
      expect(names).toContain("Bayamón");
    }
  });

  it("a clear tap inside a large municipio selects it directly", () => {
    const utuado = SHAPE_BY_ID.get(idByName.get("Utuado")!)!;
    const [x, y] = utuado.label;
    expect(contains(utuado, x, y)).toBe(true);
    expect(resolveTap(x, y, 1)).toEqual({ kind: "select", id: utuado.id });
  });

  it("candidates go: the one containing the point first, then by distance and name", () => {
    const [x, y] = catano.label;
    const list = candidatesAt(x, y, 40);
    expect(list[0].inside).toBe(true);
    for (let i = 2; i < list.length; i += 1)
      expect(list[i].distance).toBeGreaterThanOrEqual(list[i - 1].distance);
  });

  it("a tap in the sea far from the coast selects nothing", () => {
    expect(resolveTap(500, -30, 5)).toEqual({ kind: "none" });
  });
});

describe("map views", () => {
  it("zoom stays between 'whole island' and the maximum", () => {
    const fit = fitView(390, 250);
    expect(zoomView(fit, 1 / 4, 390, 250).k).toBeCloseTo(fit.k);
    expect(zoomView(fit, 1000, 390, 250).k).toBeCloseTo(fit.k * MAX_ZOOM);
    expect(clampView({ cx: 99999, cy: 99999, k: fit.k * 3 }, 390, 250).cx).toBeLessThan(1100);
  });

  it("when a small municipio is picked, the map zooms in at least 2.5×", () => {
    for (const name of [
      "Cataño",
      "Florida",
      "Culebra",
      "Ponce",
      "San Juan",
      "Vieques",
      "Mayagüez",
    ]) {
      const view = focusView(idByName.get(name)!, 390, 250)!;
      expect(view.k, name).toBeGreaterThanOrEqual(fitView(390, 250).k * 2.5 - 1e-9);
    }
  });

  it("the keyboard arrows go to a neighbor, always the same one", () => {
    const ponce = idByName.get("Ponce")!;
    for (const dir of ["left", "right", "up"] as const) {
      const next = neighborInDirection(ponce, dir);
      expect(next, dir).not.toBeNull();
      expect(neighborInDirection(ponce, dir)).toBe(next);
    }
  });
});

describe("presentation text", () => {
  const poverty = prMetricById("poverty");
  const income = prMetricById("income");

  it("the short period comes from the source period", () => {
    expect(shortPeriod("2020–2024 (estimado de 5 años; dólares ajustados a 2024)")).toBe(
      "2020–2024",
    );
    expect(shortPeriod("Años calendario 2022 y 2023")).toBe("2022–2023");
  });

  it("the difference from the median always has a sign and a number", () => {
    expect(deltaText(poverty, 5.65)).toBe("+5.7 pts");
    expect(deltaText(poverty, -19.75)).toBe("−19.8 pts");
    expect(deltaText(income, 1200)).toBe("+$1,200");
  });

  it("search finds all 78, regardless of accents", () => {
    expect(searchPlaces(SHAPES, "catano")[0].name).toBe("Cataño");
    expect(searchPlaces(SHAPES, "mayaguez")[0].name).toBe("Mayagüez");
    for (const shape of SHAPES) expect(searchPlaces(SHAPES, shape.name)[0].name).toBe(shape.name);
  });
});

describe("simplified paths of the home map", () => {
  const collection = geometry as unknown as GeoJSON.FeatureCollection;

  it("the 78 municipios, with all their rings: no island is dropped or invented", () => {
    expect(MAP_SHAPES).toHaveLength(78);
    expect(mapPaths.width).toBe(WORLD_WIDTH);
    for (const feature of collection.features) {
      const id = (feature.properties as { id: string }).id;
      const shape = mapPaths.shapes.find((item) => item.id === id)!;
      expect(shape, id).toBeDefined();
      expect(shape.rings, id).toBe(SHAPE_BY_ID.get(id)!.rings.length);
      expect(shape.d.match(/M/g)?.length, id).toBe(shape.rings);
    }
  });

  it("same projection as the rest of the site: every label falls inside its municipio", () => {
    for (const shape of mapPaths.shapes) {
      const full = SHAPE_BY_ID.get(shape.id)!;
      expect(contains(full, shape.label[0], shape.label[1]), shape.name).toBe(true);
    }
  });

  it("is much lighter than the full geometry", () => {
    const paths = mapPaths.shapes.reduce((n, shape) => n + shape.d.length, 0);
    const full = SHAPES.reduce((n, shape) => n + shape.d.length, 0);
    expect(paths).toBeLessThan(full / 3);
  });
});

describe("final atlas polish", () => {
  const W = 390;
  const H = 250;

  it("on phones, the zoomed-in map starts on the main island, closer than the overview", () => {
    const start = mainIslandView(W, H);
    const fit = fitView(W, H);
    expect(start.k).toBeGreaterThan(fit.k * 1.4);
    const box = viewBox(start, W, H);
    expect(box.x0).toBeLessThanOrEqual(MAIN_ISLAND.x0);
    expect(box.x1).toBeGreaterThanOrEqual(MAIN_ISLAND.x1);
    const mona = SHAPE_BY_ID.get("72097")!.rings.reduce(
      (min, ring) => Math.min(min, ...ring.map((p) => p[0])),
      Infinity,
    );
    expect(mona).toBeLessThan(box.x0);
  });

  const overlaps = (
    labels: ReturnType<typeof placeLabels>,
    k: number,
    box: { x0: number; y0: number },
  ) => {
    const rects = labels.map((l) => {
      const w = labelWidth(l.name, l.size);
      const cx = (l.x - box.x0) * k;
      const top = (l.y - box.y0) * k - l.size * 0.95;
      return { x0: cx - w / 2, x1: cx + w / 2, y0: top, y1: top + l.size * 1.25 };
    });
    let count = 0;
    for (let i = 0; i < rects.length; i += 1)
      for (let j = i + 1; j < rects.length; j += 1) {
        const a = rects[i];
        const b = rects[j];
        if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0) count += 1;
      }
    return count;
  };

  it("names do not overlap, the selected one always wins and the result is always the same", () => {
    for (const name of ["Ponce", "Cataño", "San Juan", "Mayagüez", "Florida"]) {
      const id = idByName.get(name)!;
      const view = focusView(id, W, H)!;
      const box = viewBox(view, W, H);
      const first = placeLabels(box, view.k, { selectedId: id, showAll: true });
      expect(first[0].id, name).toBe(id);
      expect(first[0].bold).toBe(true);
      expect(overlaps(first, view.k, box), name).toBe(0);
      expect(placeLabels(box, view.k, { selectedId: id, showAll: true })).toEqual(first);
    }
  });

  it("Peñuelas and Guayanilla do not collide; zooming in further brings both back", () => {
    const ponce = idByName.get("Ponce")!;
    const view = focusView(ponce, W, H)!;
    const near = placeLabels(viewBox(view, W, H), view.k, { selectedId: ponce, showAll: true });
    expect(overlaps(near, view.k, viewBox(view, W, H))).toBe(0);
    const pen = SHAPE_BY_ID.get(idByName.get("Peñuelas")!)!.label;
    const gua = SHAPE_BY_ID.get(idByName.get("Guayanilla")!)!.label;
    const closer = { cx: (pen[0] + gua[0]) / 2, cy: (pen[1] + gua[1]) / 2, k: view.k * 4 };
    const zoomedIn = placeLabels(viewBox(closer, W, H), closer.k, {
      selectedId: ponce,
      showAll: true,
    }).map((l) => l.name);
    expect(zoomedIn).toContain("Peñuelas");
    expect(zoomedIn).toContain("Guayanilla");
  });

  it("from far away only the selected and focused municipios are labeled", () => {
    const fit = fitView(1440, 512);
    const box = viewBox(fit, 1440, 512);
    const ponce = idByName.get("Ponce")!;
    const cayey = idByName.get("Cayey")!;
    const labels = placeLabels(box, fit.k, { selectedId: ponce, focusId: cayey, showAll: false });
    expect(labels.map((l) => l.id).sort()).toEqual([ponce, cayey].sort());
  });

  it("each agency shows a description without changing its official name", () => {
    for (const source of PUBLIC_SOURCES) {
      const shown = agencyDisplay(source.sourceAgency);
      expect(shown.es, source.datasetId).toBeTruthy();
      expect(shown.official).toBe(source.sourceAgency);
    }
    expect(agencyDisplay("U.S. Census Bureau, Geography Division").from).toBe(
      "la Oficina del Censo de EE. UU.",
    );
    expect(agencyDisplay("Centers for Disease Control and Prevention (CDC), BRFSS").from).toMatch(
      /^los Centros/,
    );
  });

  it("fonts are served from the site: not a single request to Google Fonts", () => {
    const files = [
      join(ROOT, "src/routes/__root.tsx"),
      join(ROOT, "src/styles.css"),
      join(ROOT, "src/fonts.css"),
    ];
    for (const file of files)
      expect(readFileSync(file, "utf8"), file).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    const fonts = readFileSync(join(ROOT, "src/fonts.css"), "utf8");
    const urls = [...fonts.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1].split("/").pop());
    expect(urls.sort()).toEqual([
      "inter-latin-wght-normal.woff2",
      "jetbrains-mono-latin-500-normal.woff2",
      "plus-jakarta-sans-latin-wght-normal.woff2",
    ]);
    expect(fonts.match(/font-display: swap;/g)).toHaveLength(3);
    expect(readFileSync(join(ROOT, "src/styles.css"), "utf8")).toMatch(
      /^@import "\.\/fonts\.css";/,
    );
  });

  it("no serif fonts: Plus Jakarta Sans, Inter and JetBrains Mono", () => {
    const css = readFileSync(join(ROOT, "src/styles.css"), "utf8");
    expect(css).toMatch(/--font-display: "Plus Jakarta Sans"/);
    expect(css).toMatch(/--font-sans: "Inter"/);
    expect(css).toMatch(/--font-mono: "JetBrains Mono"/);
    expect(css + readFileSync(join(ROOT, "src/fonts.css"), "utf8")).not.toMatch(/Newsreader|Source Sans|Georgia|(?<!sans-)serif\b/);
  });
});
