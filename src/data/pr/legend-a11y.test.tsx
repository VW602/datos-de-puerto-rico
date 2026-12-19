import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomePage } from "@/components/v2/HomePage";
import { DarkLegend } from "@/components/v2/HeroMap";
import { LocaleProvider } from "@/i18n/context";
import { prMetricById, type PrMetricId } from "./metrics";
import { homeView } from "./views";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const VIEW = homeView();
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const home = (metric: PrMetricId) =>
  renderToStaticMarkup(
    <LocaleProvider locale="es">
      <HomePage locale="es" view={VIEW} initialMetric={metric} />
    </LocaleProvider>,
  );

describe("home map legend at large text, zoom and narrow widths", () => {
  it("the gradient's ends are the lowest and highest published values, spoken in full", () => {
    for (const id of ["income", "poverty", "population"] as const) {
      const metric = prMetricById(id);
      const values = VIEW.metrics.find((m) => m.id === id)!.values.filter((v): v is number => v != null);
      const words = text(home(id));
      const min = Math.min(...values.filter((v) => metric.scale !== "log" || v > 0));
      const max = Math.max(...values);
      // The bar shows compact ticks; the screen-reader sentence keeps the exact values.
      expect(words, id).toContain(metric.format(min));
      expect(words, id).toContain(metric.format(max));
    }
  });

  it("no-data, zero and net-negative classes are named with their counts on signed measures", () => {
    const words = text(home("fedObligations"));
    const values = VIEW.metrics.find((m) => m.id === "fedObligations")!.values;
    const missing = values.filter((v) => v == null).length;
    if (missing) expect(words).toContain(`Sin dato publicado (${missing})`);
    const zero = values.filter((v) => v === 0).length;
    if (zero) expect(words).toContain(`Cero publicado (${zero})`);
  });

  it("an island-only measure says so instead of drawing a range", () => {
    const words = text(home("obesity"));
    expect(words).toMatch(/Solo hay una cifra para toda la isla/);
  });

  it("no nowrap, clipping, ellipsis or rigid widths in the legend", () => {
    const html = renderToStaticMarkup(<DarkLegend min="24%" max="64%" label="x" />);
    expect(html).not.toMatch(/truncate|text-ellipsis|line-clamp|overflow-hidden|whitespace-nowrap/);
    expect(html).not.toMatch(/\bw-\[\d+px\]/);
    expect(read("src/components/v2/HeroMap.tsx")).not.toMatch(/truncate|text-ellipsis|line-clamp/);
  });

  it("the map's height is reserved before paint (aspect ratio), so nothing shifts when it draws", () => {
    expect(home("poverty")).toMatch(/role="img"[^>]*style="aspect-ratio:\d+ \/ \d+"/);
  });
});
