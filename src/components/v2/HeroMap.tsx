import type { MouseEvent, ReactNode } from "react";
import map from "@/data/pr/map.generated.json";
import {
  DARK_NEGATIVE_PATTERN_ID,
  DARK_NO_DATA_HATCH,
  DARK_NO_DATA_PATTERN_ID,
  DARK_RAMP_GRADIENT,
  DARK_SIGNED_PATTERNS,
  DARK_ZERO_PATTERN_ID,
} from "@/data/scale";
import { entryById } from "@/data/pr/directory";
import type { Locale } from "@/i18n/locale";
import { pagePath } from "@/lib/seo";

type MapShape = { id: string; name: string; d: string; label: [number, number] };
const SHAPES = (map as unknown as { shapes: MapShape[] }).shapes;
const PAD = 12;
/** viewBox with a small sea margin; the container keeps this ratio, so its height is known before paint. */
export const MAP_VIEWBOX = `${-PAD} ${-PAD} ${map.width + PAD * 2} ${map.height + PAD * 2}`;
export const MAP_ASPECT = `${map.width + PAD * 2} / ${map.height + PAD * 2}`;

function Patterns() {
  const h = DARK_NO_DATA_HATCH;
  const z = DARK_SIGNED_PATTERNS.zero;
  const n = DARK_SIGNED_PATTERNS.negative;
  return (
    <defs>
      <pattern id={DARK_NO_DATA_PATTERN_ID} width={h.size} height={h.size} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={h.size} height={h.size} fill={h.base} />
        <line x1="0" y1="0" x2="0" y2={h.size} stroke={h.stripe} strokeWidth={h.stripeWidth} />
      </pattern>
      <pattern id={DARK_ZERO_PATTERN_ID} width={z.size} height={z.size} patternUnits="userSpaceOnUse">
        <rect width={z.size} height={z.size} fill={z.base} />
        <circle cx={z.size / 2} cy={z.size / 2} r={z.radius} fill={z.dot} />
      </pattern>
      <pattern id={DARK_NEGATIVE_PATTERN_ID} width={n.size} height={n.size} patternUnits="userSpaceOnUse">
        <rect width={n.size} height={n.size} fill={n.base} />
        <line x1="0" y1={n.size / 2} x2={n.size} y2={n.size / 2} stroke={n.stripe} strokeWidth={n.stripeWidth} />
      </pattern>
    </defs>
  );
}

/**
 * The 78 municipios on the dark card. Each shape links to its municipio page,
 * so the map works as plain links without JavaScript; with it, a tap selects
 * the municipio (the dock below names it and links to the page). The drawing
 * is decorative for assistive technology: the ranking below lists all 78 as
 * links, with their values.
 */
export function HeroMap({
  locale,
  fills,
  selectedId,
  onSelect,
  label,
}: {
  locale: Locale;
  fills: Record<string, string>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  label: string;
}) {
  const selected = SHAPES.find((shape) => shape.id === selectedId);
  const pick = (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    // A modified click (new tab, etc.) keeps the plain link behavior.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onSelect(id);
  };
  return (
    <div role="img" aria-label={label} className="relative w-full" style={{ aspectRatio: MAP_ASPECT }}>
      <svg viewBox={MAP_VIEWBOX} className="map-svg absolute inset-0 size-full" aria-hidden="true">
        <Patterns />
        {SHAPES.map((shape) => (
          <a
            key={shape.id}
            href={pagePath(locale, { kind: "profile", slug: entryById(shape.id)!.slug })}
            className="map-link"
            tabIndex={-1}
            onClick={pick(shape.id)}
          >
            <path d={shape.d} fill={fills[shape.id]} className="map-municipio" fillRule="evenodd" />
          </a>
        ))}
        {selected && (
          <g pointerEvents="none">
            <path d={selected.d} className="map-outline map-selected-glow" />
            <path d={selected.d} className="map-outline map-selected" />
          </g>
        )}
      </svg>
    </div>
  );
}

function Swatch({ kind }: { kind: "noData" | "zero" | "negative" }) {
  const h = DARK_NO_DATA_HATCH;
  const z = DARK_SIGNED_PATTERNS.zero;
  const n = DARK_SIGNED_PATTERNS.negative;
  return (
    <svg viewBox="0 0 10 10" className="size-3 shrink-0 rounded-sm" aria-hidden="true">
      <rect width="10" height="10" fill={h.base} />
      {kind === "noData" && <path d="M0 10L10 0M-2 2L2 -2M8 12L12 8" stroke={h.stripe} strokeWidth="1.6" />}
      {kind === "zero" && (
        <>
          <circle cx="2.5" cy="2.5" r={z.radius} fill={z.dot} />
          <circle cx="7.5" cy="7.5" r={z.radius} fill={z.dot} />
        </>
      )}
      {kind === "negative" && <path d="M0 3H10M0 7H10" stroke={n.stripe} strokeWidth={n.stripeWidth} />}
    </svg>
  );
}

/**
 * Classes off the ramp, named with their count: no published data, zero and
 * net-negative amounts (signed measures). Neither says good or bad.
 */
export function LegendClasses({
  labels,
  counts,
}: {
  labels: { noData: string; zero: string; negative: string };
  counts: { noData: number; zero: number; negative: number };
}) {
  const items = (["negative", "zero", "noData"] as const).filter((kind) => counts[kind] > 0);
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-on-dark-2">
      {items.map((kind) => (
        <li key={kind} className="flex items-center gap-1.5">
          <Swatch kind={kind} />
          {labels[kind]} ({counts[kind]})
        </li>
      ))}
    </ul>
  );
}

/** Gradient legend for the dark card: lowest and highest published values at the ends. */
export function DarkLegend({ min, max, label, extra }: { min: string; max: string; label: string; extra?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="sr-only">{label}</p>
      <div aria-hidden="true" className="flex items-center gap-2 text-[12px] font-semibold text-on-dark-2 tabular">
        <span>{min}</span>
        <span className="h-2 flex-1 rounded-full" style={{ backgroundImage: DARK_RAMP_GRADIENT }} />
        <span>{max}</span>
      </div>
      {extra}
    </div>
  );
}

export { SHAPES as MAP_SHAPES };
