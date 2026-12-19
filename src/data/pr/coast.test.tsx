import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "@/i18n/context";
import { SourcesPage } from "@/components/v2/SourcesPage";
import { TelemetryView } from "@/components/v2/Telemetry";
import CoastSection from "@/components/v2/CoastSection";
import { BUILT_IN_STATUS } from "./live-built-in";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const render = (locale: "es" | "en", node: React.ReactNode) =>
  renderToStaticMarkup(<LocaleProvider locale={locale}>{node}</LocaleProvider>);

describe("what we don't carry here", () => {
  it("Spanish /fuentes lists the four sources with reasons and official links", () => {
    const html = render("es", <SourcesPage locale="es" />);
    expect(html).toContain('id="no-mostramos"');
    expect(html).toContain("Qué no mostramos aquí y dónde consultarlo");
    for (const text of ["LUMA Energy y Genera PR", "CariCOOS", "EPA AirNow", "AAA", "28 estaciones"])
      expect(html).toContain(text);
    for (const href of [
      "https://miluma.lumapr.com/outages/outageMap",
      "https://genera-pr.com/",
      "https://www.caricoos.org/",
      "https://www.airnow.gov/",
      "https://www.acueductospr.com/",
    ])
      expect(html).toContain(`href="${href}" target="_blank" rel="noopener noreferrer"`);
  });

  it("English /en/sources has the same section", () => {
    const html = render("en", <SourcesPage locale="en" />);
    expect(html).toContain("What we don&#x27;t carry here and where to check it");
    expect(html).toContain("28 reservoir and lake stations");
    expect(html).toContain('href="/en/"');
  });

  it("nothing from the excluded sources is fetched by the site", () => {
    for (const file of ["src/components/v2/SourcesPage.tsx", "src/i18n/messages/notCarried.ts"])
      expect(read(file)).not.toMatch(/fetch\(|XMLHttpRequest/);
  });
});

describe("coast pill and section", () => {
  const now = new Date(Date.parse(BUILT_IN_STATUS.coast.retrievedAt!) + 10 * 60000);
  it("the live strip has a Mar / Coast pill and a link to the exclusions section", () => {
    const es = render("es", <TelemetryView locale="es" now={now} sources={BUILT_IN_STATUS} settled />);
    expect(es).toContain(">Mar<");
    expect(es).toContain('href="/fuentes#no-mostramos"');
    const en = render("en", <TelemetryView locale="en" now={now} sources={BUILT_IN_STATUS} settled />);
    expect(en).toContain(">Coast<");
    expect(en).toContain('href="/en/sources#no-mostramos"');
  });

  it("the coast section renders its title before the readings load", () => {
    expect(render("es", <CoastSection />)).toContain("Mar ahora (NOAA CO-OPS)");
    expect(render("en", <CoastSection />)).toContain("Coast now (NOAA CO-OPS)");
  });

  it("the browser never calls NOAA", () => {
    for (const file of ["src/components/v2/CoastSection.tsx", "src/data/pr/coast.ts", "src/components/v2/Telemetry.tsx"])
      expect(read(file)).not.toContain("tidesandcurrents.noaa.gov/api");
  });
});
