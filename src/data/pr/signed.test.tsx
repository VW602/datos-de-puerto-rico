import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeroMap, LegendClasses } from "@/components/v2/HeroMap";
import { RankingCard } from "@/components/v2/RankingCard";
import {
  DARK_NEGATIVE_PATTERN_ID,
  DARK_ZERO_PATTERN_ID,
  NEGATIVE_FILL,
  NEGATIVE_PATTERN_ID,
  NO_DATA_FILL,
  ZERO_FILL,
  ZERO_PATTERN_ID,
  colorForValue,
  rampColor,
  valueClass,
} from "../scale";
import { money } from "./funds";
import { prMetricById } from "./metrics";
import { municipios } from "./places";
import { rankByMetric } from "./ranking";

const obligations = prMetricById("fedObligations");

describe("montos con signo (obligaciones federales)", () => {
  it("las medidas de fondos federales se marcan con signo; las demás no cambian", () => {
    for (const id of ["fedObligations", "fedOutlays", "fedAwards"] as const)
      expect(prMetricById(id).signed).toBe(true);
    expect(prMetricById("traffic").signed).toBeFalsy();
    // Unsigned measures keep their rule: 0 is the lowest ramp color.
    expect(colorForValue(0, 0, 10, "linear")).toBe(rampColor(0));
  });

  it("negativo, cero, sin dato y positivo son cuatro clases distintas", () => {
    expect(valueClass(-1_200_000)).toBe("NEGATIVE");
    expect(valueClass(0)).toBe("ZERO");
    expect(valueClass(null)).toBe("NO_DATA");
    expect(valueClass(4_800_000)).toBe("POSITIVE");
  });

  it("en el mapa, un negativo no es $0, no es sin dato, ni el color positivo más bajo", () => {
    const min = 1_000;
    const max = 1e9;
    const negative = colorForValue(-1_200_000, min, max, "log", true);
    const zero = colorForValue(0, min, max, "log", true);
    const missing = colorForValue(null, min, max, "log", true);
    const lowestPositive = colorForValue(min, min, max, "log", true);
    expect(negative).toBe(NEGATIVE_FILL);
    expect(zero).toBe(ZERO_FILL);
    expect(missing).toBe(NO_DATA_FILL);
    expect(lowestPositive).toBe(rampColor(0));
    expect(new Set([negative, zero, missing, lowestPositive]).size).toBe(4);
    // A tiny positive is still on the ramp, not in a signed class.
    expect(colorForValue(1, min, max, "log", true)).toBe(rampColor(0));
  });

  it("los patrones de cero y negativo existen en el mapa del inicio", () => {
    const html = renderToStaticMarkup(
      <HeroMap locale="es" fills={{}} selectedId={null} onSelect={() => {}} label="" />,
    );
    expect(html).toContain(`id="${DARK_ZERO_PATTERN_ID}"`);
    expect(html).toContain(`id="${DARK_NEGATIVE_PATTERN_ID}"`);
    // The light map's ids stay separate, so both maps can share a page.
    expect(DARK_ZERO_PATTERN_ID).not.toBe(ZERO_PATTERN_ID);
    expect(DARK_NEGATIVE_PATTERN_ID).not.toBe(NEGATIVE_PATTERN_ID);
  });

  it("los montos se escriben con su signo, sin valor absoluto ni piso en cero", () => {
    expect(money(-1_200_000)).toBe("−$1.2 millones");
    expect(money(0)).toBe("$0");
    expect(money(4_800_000)).toBe("$4.8 millones");
    expect(obligations.format(-1_200_000)).toBe("−$1.2 millones");
    expect(obligations.versus(-1_200_000, 5e6)).toBe("Obligación neta negativa (desobligaciones)");
    expect(obligations.versus(0, 5e6)).toBe("$0");
  });

  it("la leyenda nombra el cero y el neto negativo, sin juzgarlos", () => {
    const html = renderToStaticMarkup(
      <LegendClasses
        labels={{ noData: "Sin dato publicado", zero: "Cero publicado", negative: "Neto negativo" }}
        counts={{ noData: 1, zero: 1, negative: 2 }}
      />,
    );
    const words = html.replace(/<[^>]+>/g, "");
    expect(words).toContain("Neto negativo (2)");
    expect(words).toContain("Cero publicado (1)");
    expect(words).toContain("Sin dato publicado (1)");
    expect(html).not.toMatch(/peor|mejor|alarma|malo/i);
    // Nothing to name: no list at all.
    expect(
      renderToStaticMarkup(
        <LegendClasses labels={{ noData: "a", zero: "b", negative: "c" }} counts={{ noData: 0, zero: 0, negative: 0 }} />,
      ),
    ).toBe("");
  });

  it("en el ranking, los negativos quedan bajo el cero y aparte del eje positivo", () => {
    const [a, b, c, d] = municipios;
    const places = [
      { ...a, values: { ...a.values, fedObligations: 5_000_000 } },
      { ...b, values: { ...b.values, fedObligations: 0 } },
      { ...c, values: { ...c.values, fedObligations: -1_200_000 } },
      { ...d, values: { ...d.values, fedObligations: null } },
    ];
    const ranking = rankByMetric(places, "fedObligations", obligations.scale);
    expect(ranking.ranked.map((p) => p.values.fedObligations)).toEqual([5_000_000, 0, -1_200_000]);
    const rows = ranking.ranked.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.name.toLowerCase(),
      value: p.values.fedObligations as number,
    }));
    const html = renderToStaticMarkup(
      <RankingCard
        locale="es"
        metric={obligations}
        rows={rows}
        min={ranking.min}
        max={ranking.max}
        median={ranking.median}
        scale={obligations.scale}
        selectedId={null}
        missing={1}
      />,
    );
    expect(html).toContain("−$1.2 millones");
    expect(html).toContain("$0");
    // Only the positive amount gets a bar; zero and the net negative get none.
    expect(html.match(/class="block h-full rounded-full bg-blue"/g)).toHaveLength(1);
  });
});
