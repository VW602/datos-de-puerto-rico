import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RankingCard, type RankRow } from "@/components/v2/RankingCard";
import { DIRECTORY } from "./directory";
import { prMetricById, type PrMetricId } from "./metrics";
import { homeView } from "./views";
import { domain, medianOf } from "../scale";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const VIEW = homeView();

function card(id: PrMetricId, selectedId: string | null = "72065", locale: "es" | "en" = "es") {
  const metric = prMetricById(id, locale);
  const values = VIEW.metrics.find((m) => m.id === id)!.values;
  const rows: RankRow[] = DIRECTORY.map((entry, i) => ({ ...entry, value: values[i] as number }))
    .filter((row) => row.value != null)
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "es"));
  const range = domain(rows.map((r) => r.value), metric.scale);
  return {
    rows,
    metric,
    html: renderToStaticMarkup(
      <RankingCard
        locale={locale}
        metric={metric}
        rows={rows}
        min={range.min}
        max={range.max}
        median={medianOf(rows.map((r) => r.value))}
        scale={metric.scale}
        selectedId={selectedId}
        missing={78 - rows.length}
      />,
    ),
  };
}

describe("the 78 municipios ranking", () => {
  it("every municipio is a real link to its page, in the page's language", () => {
    const { html, rows } = card("poverty");
    for (const row of rows) expect(html).toContain(`href="/municipio/${row.slug}"`);
    expect(html).not.toMatch(/<button[^>]*>[^<]*(Hatillo|Ponce)/);
    expect(card("poverty", null, "en").html).toContain('href="/en/municipality/hatillo"');
  });

  it("all 78 rows are in the page from the start; only the first ten show until 'Ver los 78'", () => {
    const { html, rows } = card("poverty", null);
    expect(html.match(/<li/g)).toHaveLength(rows.length);
    expect(html.match(/<li hidden=""/g)).toHaveLength(rows.length - 10);
    expect(html).toMatch(/aria-expanded="false"[^>]*>Ver los 78</);
  });

  it("the selected municipio stays visible and is marked with text and a ring, not only color", () => {
    const { html } = card("poverty", "72065");
    expect(html).toMatch(/<li><a href="\/municipio\/hatillo" aria-current="true" class="[^"]*ring-1/);
  });

  it("values keep their full formatted value; order is highest to lowest, never a score", () => {
    const { html, rows, metric } = card("income");
    for (const row of rows.slice(0, 5)) expect(html).toContain(metric.format(row.value));
    expect(html).toContain("de mayor a menor");
    expect(html).not.toMatch(/mejor|peor|best|worst/i);
  });

  it("no fixed widths, no-wrap or clipping that could force or hide overflow", () => {
    const source = read("src/components/v2/RankingCard.tsx");
    expect(source).not.toMatch(/truncate|text-ellipsis|line-clamp|whitespace-nowrap|overflow-hidden/);
    expect(source).not.toMatch(/\bw-\[\d+(px|rem)\]/);
    expect(source).toMatch(/minmax\(0,1fr\)/);
  });
});
