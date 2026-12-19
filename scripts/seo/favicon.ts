/**
 * BUILD (offline): writes public/favicon.ico (16, 32 and 48 px) and
 * public/favicon.svg from the v2 mark: an Atlantic Blue rounded square with a
 * white pulse line (src/components/v2/PulseMark.tsx). No image library: the
 * mark is rasterized here with 8×8 supersampling and packed as 32-bit BMP
 * entries in an ICO container.
 *
 *   node scripts/seo/favicon.ts           write
 *   node scripts/seo/favicon.ts --check   fail if the committed files differ
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const FAVICON_ICO = "public/favicon.ico";
export const FAVICON_SVG = "public/favicon.svg";

/** Same drawing as PulseMark, in a 32×32 box. */
const RADIUS = 8;
const BLUE: [number, number, number] = [0x25, 0x63, 0xeb];
const STROKE = 2.6;
const PULSE: [number, number][] = [
  [5, 17.5],
  [10.2, 17.5],
  [12.8, 10.9],
  [16.9, 22.5],
  [20, 14.1],
  [21.6, 17.5],
  [27, 17.5],
];
export const PULSE_D = "M5 17.5h5.2l2.6-6.6 4.1 11.6 3.1-8.4 1.6 3.4H27";

function insideRoundedSquare(x: number, y: number): boolean {
  const cx = Math.min(Math.max(x, RADIUS), 32 - RADIUS);
  const cy = Math.min(Math.max(y, RADIUS), 32 - RADIUS);
  return x >= 0 && x <= 32 && y >= 0 && y <= 32 && (x - cx) ** 2 + (y - cy) ** 2 <= RADIUS ** 2;
}

function distanceToSegment(px: number, py: number, [ax, ay]: [number, number], [bx, by]: [number, number]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function onPulse(x: number, y: number): boolean {
  for (let i = 1; i < PULSE.length; i++) if (distanceToSegment(x, y, PULSE[i - 1], PULSE[i]) <= STROKE / 2) return true;
  return false;
}

/** RGBA pixels, top row first. */
export function rasterize(size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const n = 8;
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      let shape = 0;
      let line = 0;
      for (let sy = 0; sy < n; sy++)
        for (let sx = 0; sx < n; sx++) {
          const x = ((px + (sx + 0.5) / n) / size) * 32;
          const y = ((py + (sy + 0.5) / n) / size) * 32;
          if (insideRoundedSquare(x, y)) {
            shape++;
            if (onPulse(x, y)) line++;
          }
        }
      const a = shape / (n * n);
      const w = shape ? line / shape : 0;
      const i = (py * size + px) * 4;
      out[i] = Math.round(BLUE[0] + (255 - BLUE[0]) * w);
      out[i + 1] = Math.round(BLUE[1] + (255 - BLUE[1]) * w);
      out[i + 2] = Math.round(BLUE[2] + (255 - BLUE[2]) * w);
      out[i + 3] = Math.round(a * 255);
    }
  return out;
}

/** One ICO image: BITMAPINFOHEADER, BGRA rows bottom-up, then an all-zero AND mask. */
function bmpEntry(size: number): Buffer {
  const rgba = rasterize(size);
  const maskRow = Math.ceil(size / 32) * 4;
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16);
  header.writeUInt32LE(size * size * 4 + maskRow * size, 20);
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const from = ((size - 1 - y) * size + x) * 4;
      const to = (y * size + x) * 4;
      pixels[to] = rgba[from + 2];
      pixels[to + 1] = rgba[from + 1];
      pixels[to + 2] = rgba[from];
      pixels[to + 3] = rgba[from + 3];
    }
  return Buffer.concat([header, pixels, Buffer.alloc(maskRow * size)]);
}

export function buildIco(sizes = [16, 32, 48]): Buffer {
  const images = sizes.map(bmpEntry);
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  const entries: Buffer[] = [];
  let offset = 6 + 16 * sizes.length;
  sizes.forEach((size, i) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(images[i].length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += images[i].length;
    entries.push(entry);
  });
  return Buffer.concat([head, ...entries, ...images]);
}

export const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${RADIUS}" fill="#2563EB"/>
  <path d="${PULSE_D}" fill="none" stroke="#FFFFFF" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const ico = buildIco();
  const icoPath = join(ROOT, FAVICON_ICO);
  const svgPath = join(ROOT, FAVICON_SVG);
  const same =
    existsSync(icoPath) && readFileSync(icoPath).equals(ico) && existsSync(svgPath) && readFileSync(svgPath, "utf8") === SVG;
  if (same) console.log("Sin cambios.");
  else if (process.argv.includes("--check")) {
    console.error(`Desactualizado: ${FAVICON_ICO} o ${FAVICON_SVG} (corre node scripts/seo/favicon.ts)`);
    process.exit(1);
  } else {
    writeFileSync(icoPath, ico);
    writeFileSync(svgPath, SVG);
    console.log(`Escrito ${FAVICON_ICO} (${ico.length} bytes) y ${FAVICON_SVG}.`);
  }
}
