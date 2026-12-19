import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SourcePanel } from "@/components/explorer/SourcePanel";
import { figureText } from "@/components/v2/figures";
import { KpiCard } from "@/components/v2/ProfileParts";
import { applyLayers } from "./layers";
import { prMetricById, type PrMetricId } from "./metrics";
import { municipios } from "./places";
import { toPublicPlaces } from "./public";
import { publicSourceForMetric } from "./sources";
import { profileView } from "./views";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");
const PLACES = toPublicPlaces(applyLayers(municipios));
const NO_CLIP = /whitespace-nowrap|truncate|text-ellipsis|line-clamp|overflow-hidden/;

describe("source panel: long machine identifiers", () => {
  const panel = (id: PrMetricId) =>
    renderToStaticMarkup(<SourcePanel metric={prMetricById(id)} place={PLACES[0]!} />);

  it("dataset, field and series identifiers stay complete and may wrap", () => {
    const fema = text(panel("femaPaObligated"));
    expect(fema).toContain("PublicAssistanceFundedProjectsDetails");
    expect(fema).toContain("federalShareObligated");
    expect(text(panel("fedObligations"))).toContain("federal_action_obligation");
    expect(text(panel("unemploymentMonthly"))).toMatch(/LAU[A-Z0-9]{10,}/);
    for (const id of [
      "femaPaObligated",
      "fedObligations",
      "unemploymentMonthly",
      "income",
    ] as const) {
      const html = panel(id);
      // The panel lets any unbreakable string break instead of widening the page…
      expect(html).toMatch(
        /aria-label="¿De dónde sale este dato\?" class="[^"]*\[overflow-wrap:anywhere\]/,
      );
      // …and its two columns can shrink below their longest word.
      expect(html).toContain("md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]");
      expect(html).not.toMatch(NO_CLIP);
      expect(html).not.toContain("…");
    }
  });

  it("the official-source link keeps a descriptive label and its exact destination", () => {
    const html = panel("femaPaObligated");
    const source = publicSourceForMetric("femaPaObligated")!;
    expect(html).toContain(`href="${source.sourceURL!.replace(/&/g, "&amp;")}"`);
    expect(html).toMatch(/>Ver la fuente oficial ↗<\/a>/);
    expect(html).not.toMatch(/min-w-\[\d+(px|rem)\]/);
  });

  it("no clipping or forced widths in the source panel", () => {
    const source = read("src/components/explorer/SourcePanel.tsx");
    expect(source).not.toMatch(NO_CLIP);
    expect(source).not.toMatch(/min-w-\[\d+(px|rem)\]/);
  });
});

describe("municipio page figures: large values", () => {
  const view = profileView("72127")!; // San Juan
  const kpi = (id: PrMetricId, data = view.metrics[id]!) =>
    renderToStaticMarkup(<KpiCard metric={prMetricById(id)} data={data} locale="es" label="x" />);

  it("large currency, percentage and FEMA figures show the exact formatted value", () => {
    for (const id of ["fedObligations", "femaPaObligated", "poverty", "income"] as const) {
      const data = view.metrics[id]!;
      expect(data.value).not.toBeNull();
      expect(text(kpi(id))).toContain(prMetricById(id).format(data.value!));
      expect(figureText(prMetricById(id), data, "es")).toBe(prMetricById(id).format(data.value!));
    }
  });

  it("a negative currency figure stays complete, sign included", () => {
    const data = { ...view.metrics.fedObligations!, value: -1_234_567 };
    const shown = figureText(prMetricById("fedObligations"), data, "es");
    expect(shown).toBe(prMetricById("fedObligations").format(-1_234_567));
    expect(shown).toMatch(/^−\$/);
  });

  it("a missing figure says why, never 0", () => {
    const data = { ...view.metrics.poverty!, value: null, missing: "not_published" as const };
    expect(figureText(prMetricById("poverty"), data, "es")).toBe("Sin dato publicado");
  });

  it("figure rows can wrap; nothing clips or forces a width", () => {
    for (const file of ["src/components/v2/ProfileParts.tsx", "src/components/v2/ProfilePage.tsx", "src/components/v2/RankingCard.tsx"]) {
      const source = read(file);
      expect(source, file).not.toMatch(/truncate|text-ellipsis|line-clamp/);
      expect(source, file).not.toMatch(/min-w-\[\d+(px|rem)\]/);
    }
    expect(read("src/components/v2/ProfileParts.tsx")).toMatch(/flex flex-wrap items-baseline justify-between gap-x-3/);
    for (const file of ["FundsDetail", "FemaDetail"]) {
      const source = read(`src/components/explorer/${file}.tsx`);
      expect(source).not.toMatch(NO_CLIP);
      for (const m of source.matchAll(/min-w-\[\d+(px|rem)\]/g)) {
        const before = source.slice(Math.max(0, m.index - 400), m.index);
        expect(before).toMatch(/overflow-x-auto/);
      }
    }
  });
});
