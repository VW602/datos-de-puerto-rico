/**
 * DATA GENERATE (offline): builds src/data/pr/map.generated.json, the small
 * set of SVG paths the home map card draws, from the committed TIGER/Line
 * geometry (data/generated/municipios.geometry.json).
 *
 * Same projection as src/data/pr/geo.ts (Mercator fitted to 1000 world units),
 * then a light Douglas–Peucker simplification and one-decimal coordinates:
 * the card is a few hundred pixels wide, so the full outlines would only add
 * weight to every page. Every ring of every municipio is kept (no island is
 * dropped or invented); a ring keeps at least four points.
 *
 *   node scripts/geo/map-paths.ts                  write; refuses to change an existing file
 *   node scripts/geo/map-paths.ts --check          fail if the committed file differs
 *   node scripts/geo/map-paths.ts --allow-changes  accept a reviewed change
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const MAP_PATHS_OUTPUT = "src/data/pr/map.generated.json";
const GEOMETRY = "data/generated/municipios.geometry.json";

/** World units (of 1000 across the island) a simplified outline may move. */
export const TOLERANCE = 0.45;
const WORLD_WIDTH = 1000;

type Pt = [number, number];

function perpendicular(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  return Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / len;
}

/** Douglas–Peucker on an open polyline (iterative, so long rings never overflow the stack). */
export function simplify(points: Pt[], tolerance: number): Pt[] {
  if (points.length <= 2) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop()!;
    let index = -1;
    let max = 0;
    for (let i = start + 1; i < end; i++) {
      const d = perpendicular(points[i], points[start], points[end]);
      if (d > max) {
        max = d;
        index = i;
      }
    }
    if (index >= 0 && max > tolerance) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** A closed ring, simplified, with at least four points so it stays a shape. */
export function simplifyRing(ring: Pt[], tolerance: number): Pt[] {
  const open = ring.length > 1 && ring[0][0] === ring.at(-1)![0] && ring[0][1] === ring.at(-1)![1]
    ? ring.slice(0, -1)
    : ring;
  if (open.length <= 4) return open;
  // Split at the point farthest from the first one, so the two halves are open lines.
  let far = 0;
  let best = -1;
  for (let i = 1; i < open.length; i++) {
    const d = Math.hypot(open[i][0] - open[0][0], open[i][1] - open[0][1]);
    if (d > best) {
      best = d;
      far = i;
    }
  }
  const a = simplify(open.slice(0, far + 1), tolerance);
  const b = simplify([...open.slice(far), open[0]], tolerance);
  const out = [...a, ...b.slice(1, -1)];
  return out.length >= 4 ? out : open.slice(0, 4);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const num = (n: number) => String(r1(n)).replace(/^-0$/, "0");

/** "M x y l dx dy …z" with relative steps: short and exact to one decimal. */
export function ringPath(ring: Pt[]): string {
  const pts = ring.map(([x, y]) => [r1(x), r1(y)] as Pt);
  let out = `M${num(pts[0][0])} ${num(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    if (dx === 0 && dy === 0) continue;
    out += `l${num(dx)} ${num(dy)}`;
  }
  return `${out}z`;
}

function ringArea(ring: Pt[]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return a / 2;
}

function centroid(ring: Pt[]): Pt {
  let x = 0;
  let y = 0;
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    x += (ring[j][0] + ring[i][0]) * f;
    y += (ring[j][1] + ring[i][1]) * f;
    a += f;
  }
  return a === 0 ? ring[0] : [x / (3 * a), y / (3 * a)];
}

export function buildMapPaths(root = ROOT): string {
  const collection = JSON.parse(readFileSync(join(root, GEOMETRY), "utf8")) as GeoJSON.FeatureCollection;
  const projection = geoMercator().fitWidth(WORLD_WIDTH, collection as GeoPermissibleObjects);
  const path = geoPath(projection);
  const [[, top], [, bottom]] = path.bounds(collection as GeoPermissibleObjects);
  const height = Math.ceil(bottom - top);
  if (Math.abs(top) > 1) projection.translate([projection.translate()[0], projection.translate()[1] - top]);

  const shapes = collection.features
    .map((feature) => {
      const props = feature.properties as { id: string; name: string };
      const polygons =
        feature.geometry.type === "Polygon"
          ? [feature.geometry.coordinates as Pt[][]]
          : ((feature.geometry as GeoJSON.MultiPolygon).coordinates as Pt[][][]);
      const rings = polygons.flatMap((polygon) =>
        polygon.map((ring) => ring.map((point) => projection(point) as Pt)),
      );
      const main = rings.reduce((best, ring) => (ring.length > best.length ? ring : best), rings[0]);
      const simplified = rings.map((ring) => simplifyRing(ring, TOLERANCE));
      return {
        id: props.id,
        name: props.name,
        d: simplified.map(ringPath).join(""),
        rings: rings.length,
        label: centroid(main).map(r1) as Pt,
        area: r1(Math.abs(rings.reduce((n, ring) => n + ringArea(ring), 0))),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));

  return `${JSON.stringify(
    {
      generated: "GENERADO por scripts/geo/map-paths.ts desde data/generated/municipios.geometry.json. NO EDITAR A MANO.",
      tolerance: TOLERANCE,
      width: WORLD_WIDTH,
      height,
      shapes,
    },
    null,
    1,
  )}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const content = buildMapPaths();
  const target = join(ROOT, MAP_PATHS_OUTPUT);
  const current = existsSync(target) ? readFileSync(target, "utf8") : null;
  if (current === content) console.log("Sin cambios.");
  else if (process.argv.includes("--check")) {
    console.error(`Desactualizado: ${MAP_PATHS_OUTPUT}`);
    process.exit(1);
  } else if (current !== null && !process.argv.includes("--allow-changes")) {
    console.error(`${MAP_PATHS_OUTPUT} cambiaría. Usa --allow-changes si el cambio es esperado.`);
    process.exit(1);
  } else {
    writeFileSync(target, content);
    console.log(`Escrito ${MAP_PATHS_OUTPUT} (${content.length} bytes).`);
  }
}
