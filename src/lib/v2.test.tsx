/**
 * v2 addresses, SEO and page payloads: the 78 slugs, old ?place= redirects,
 * 404s, the 160-URL sitemap, per-page metadata and JSON-LD, the favicon, the
 * Spanish NWS names and the route-sliced data.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AlertStripView } from "@/components/v2/AlertStrip";
import { MixedPeriodsNote, PeriodPill } from "@/components/v2/period";
import { periodText } from "@/components/v2/period-text";
import { SiteFooter } from "@/components/v2/SiteFooter";
import { NWS_SNAPSHOT } from "@/data/pr/current";
import { DIRECTORY, entryById, entryBySlug } from "@/data/pr/directory";
import { homeView, profileView } from "@/data/pr/views";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { nwsEventEs } from "@/i18n/nws-events";
import { Route as SpanishRoute } from "@/routes/index";
import { Route as EnglishRoute } from "@/routes/en/index";
import { profile } from "@/server/data-impl";
import { buildIco } from "../../scripts/seo/favicon.ts";
import { buildSitemap } from "../../scripts/seo/sitemap.ts";
import { validateHomeSearch } from "./locale-url";
import { homeHead, profileHead, sourcesHead } from "./routes";
import { canonicalPages, jsonLd, pagePath } from "./seo";
import { slugify } from "./slug";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const HOME = homeView();

describe("78 municipio slugs", () => {
  it("ASCII, lowercase, hyphenated, diacritics stripped", () => {
    expect(slugify("Bayamón")).toBe("bayamon");
    expect(slugify("Juana Díaz")).toBe("juana-diaz");
    expect(slugify("Peñuelas")).toBe("penuelas");
    expect(slugify("Río Grande")).toBe("rio-grande");
    expect(slugify("San Juan")).toBe("san-juan");
    expect(slugify("Hatillo")).toBe("hatillo");
    expect(slugify("Mayagüez")).toBe("mayaguez");
    expect(slugify("Cataño")).toBe("catano");
    expect(slugify("Añasco")).toBe("anasco");
  });

  it("one unique slug per municipio, and each resolves back to its FIPS id", () => {
    expect(DIRECTORY).toHaveLength(78);
    expect(new Set(DIRECTORY.map((e) => e.slug)).size).toBe(78);
    for (const entry of DIRECTORY) {
      expect(entry.slug, entry.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(entryBySlug(entry.slug)).toBe(entry);
      expect(entryById(entry.id)).toBe(entry);
      expect(entry.id).toMatch(/^72\d{3}$/);
    }
  });

  it("each slug has a page in both languages", () => {
    expect(pagePath("es", { kind: "profile", slug: "hatillo" })).toBe("/municipio/hatillo");
    expect(pagePath("en", { kind: "profile", slug: "hatillo" })).toBe("/en/municipality/hatillo");
    expect(pagePath("es", { kind: "sources" })).toBe("/fuentes");
    expect(pagePath("en", { kind: "sources" })).toBe("/en/sources");
  });
});

describe("301 redirects from ?place= and 404s", () => {
  type BeforeLoad = (context: never) => unknown;
  const before = (route: { options: { beforeLoad?: unknown } }, raw: Record<string, unknown>) => {
    try {
      (route.options.beforeLoad as BeforeLoad)({ search: validateHomeSearch(raw) } as never);
      return null;
    } catch (error) {
      return error as { options?: { href?: string; statusCode?: number }; isNotFound?: boolean };
    }
  };

  it("/?place=<fips> → 301 /municipio/:slug and /en/?place=<fips> → 301 /en/municipality/:slug, for all 78", () => {
    for (const entry of DIRECTORY) {
      expect(before(SpanishRoute, { place: entry.id })?.options).toEqual(
        expect.objectContaining({ href: `/municipio/${entry.slug}`, statusCode: 301 }),
      );
      expect(before(EnglishRoute, { place: Number(entry.id) })?.options).toEqual(
        expect.objectContaining({ href: `/en/municipality/${entry.slug}`, statusCode: 301 }),
      );
    }
  });

  it("an invalid FIPS is a 404, not the home page; no ?place= is the home page", () => {
    for (const place of ["99999", "72000", "abc", "", "72065x"])
      expect(before(SpanishRoute, { place })?.isNotFound, place).toBe(true);
    expect(before(SpanishRoute, {})).toBeNull();
    expect(before(SpanishRoute, { metric: "income" })).toBeNull();
  });

  it("an unknown or malformed slug has no profile (the route answers 404)", () => {
    for (const slug of ["no-existe", "Hatillo", "hatillo/", "../etc", "", "a".repeat(80)]) expect(profile(slug), slug).toBeNull();
    expect(profile("hatillo")?.id).toBe("72065");
    // Both profile routes turn a null view into notFound().
    for (const file of ["src/routes/municipio.$slug.tsx", "src/routes/en/municipality.$slug.tsx"])
      expect(read(file)).toMatch(/if \(!view\) throw notFound\(\);/);
  });
});

describe("/sitemap.xml", () => {
  const xml = buildSitemap();

  it("lists all 160 canonical URLs exactly once, each with <lastmod>", () => {
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toHaveLength(160);
    expect(new Set(locs).size).toBe(160);
    expect(xml.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)).toHaveLength(160);
    const expected = canonicalPages().flatMap((p) => [p.es, p.en]);
    expect(locs.sort()).toEqual(expected.sort());
    expect(locs).toContain("https://datos.tn242.com/municipio/hatillo");
    expect(locs).toContain("https://datos.tn242.com/en/municipality/juana-diaz");
    expect(locs).toContain("https://datos.tn242.com/fuentes");
  });

  it("every URL carries its es-PR, en-US and x-default (Spanish) alternates", () => {
    const urls = xml.split("<url>").slice(1);
    for (const url of urls) {
      expect(url.match(/<xhtml:link rel="alternate"/g)).toHaveLength(3);
      const es = /hreflang="es-PR" href="([^"]+)"/.exec(url)![1];
      expect(url).toMatch(/hreflang="en-US" href="https:\/\/datos\.tn242\.com\/(en\/)/);
      expect(url).toContain(`hreflang="x-default" href="${es}"`);
    }
  });

  it("the committed public/sitemap.xml is the one the build writes", () => {
    expect(read("public/sitemap.xml")).toBe(xml);
    expect(read("package.json")).toMatch(/"build": "node scripts\/seo\/sitemap\.ts && vite build"/);
    expect(read("package.json")).toMatch(/"build:cloudflare": "node scripts\/seo\/sitemap\.ts && /);
  });
});

describe("SSR metadata and JSON-LD on every route", () => {
  const scripts = (head: object) =>
    ((("scripts" in head ? head.scripts : undefined) ?? []) as { type: string; children: string }[]).map((s) => {
      expect(s.type).toBe("application/ld+json");
      return JSON.parse(s.children) as Record<string, unknown> & { "@type": string };
    });

  it("home: WebSite + Dataset, with its own title, description and canonical", () => {
    for (const locale of ["es", "en"] as const) {
      const head = homeHead(locale, HOME);
      const types = scripts(head).map((s) => s["@type"]);
      expect(types).toEqual(["WebSite", "Dataset"]);
      const dataset = scripts(head)[1] as unknown as { variableMeasured: string[]; dateModified: string };
      expect(dataset.variableMeasured.length).toBe(HOME.metrics.length);
      expect(dataset.dateModified).toBe(HOME.modified);
    }
  });

  it("municipio page: AdministrativeArea (with its FIPS GeoID) + Dataset + BreadcrumbList", () => {
    const view = profileView("72065")!;
    for (const locale of ["es", "en"] as const) {
      const head = profileHead(locale, view);
      const [area, dataset, crumbs] = scripts(head) as unknown as [
        { "@type": string; name: string; identifier: { propertyID: string; value: string } },
        { "@type": string; spatialCoverage: { identifier: { value: string } } },
        { "@type": string; itemListElement: { item: string }[] },
      ];
      expect(area["@type"]).toBe("AdministrativeArea");
      expect(area.name).toBe("Hatillo");
      expect(area.identifier).toEqual({ "@type": "PropertyValue", propertyID: "GEOID", value: "72065" });
      expect(dataset["@type"]).toBe("Dataset");
      expect(dataset.spatialCoverage.identifier.value).toBe("72065");
      expect(crumbs["@type"]).toBe("BreadcrumbList");
      expect(crumbs.itemListElement.at(-1)!.item).toBe(
        locale === "es" ? "https://datos.tn242.com/municipio/hatillo" : "https://datos.tn242.com/en/municipality/hatillo",
      );
      const title = head.meta.find((m) => "title" in m) as { title: string };
      expect(title.title).toContain("Hatillo");
      const description = head.meta.find((m) => "name" in m && m.name === "description") as { content: string };
      expect(description.content).toContain("Hatillo");
    }
  });

  it("all 78 municipio pages get unique titles and descriptions", () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const entry of DIRECTORY) {
      const head = profileHead("es", profileView(entry.id)!);
      titles.add((head.meta[0] as { title: string }).title);
      descriptions.add((head.meta.find((m) => "name" in m && m.name === "description") as { content: string }).content);
    }
    expect(titles.size).toBe(78);
    expect(descriptions.size).toBe(78);
  });

  it("sources page: its own metadata; JSON text can never close the script tag", () => {
    expect((sourcesHead("es").meta[0] as { title: string }).title).toMatch(/^Fuentes/);
    expect((sourcesHead("en").meta[0] as { title: string }).title).toMatch(/^Sources/);
    expect(jsonLd({ name: "</script><script>alert(1)</script>" })).not.toContain("</script");
  });
});

describe("favicon", () => {
  it("public/favicon.ico is a real ICO with 16, 32 and 48 px images of the mark", () => {
    const ico = readFileSync(join(ROOT, "public/favicon.ico"));
    expect(ico.equals(buildIco())).toBe(true);
    expect(ico.readUInt16LE(2)).toBe(1); // icon
    expect(ico.readUInt16LE(4)).toBe(3);
    expect([0, 1, 2].map((i) => ico.readUInt8(6 + 16 * i))).toEqual([16, 32, 48]);
    expect(read("src/routes/__root.tsx")).toMatch(/rel: "icon", href: "\/favicon\.ico"/);
  });
});

describe("NWS alerts on the Spanish page: no raw English", () => {
  const events = [
    ...NWS_SNAPSHOT.data.alerts.map((a) => a.event),
    ...(JSON.parse(read("scripts/live/fixtures/nws-alerts.json")).features as { properties: { event: string } }[]).map(
      (f) => f.properties.event,
    ),
    "Rip Current Statement",
    "High Surf Advisory",
    "Small Craft Advisory",
    "Flash Flood Warning",
    "Hurricane Warning",
    "Tropical Storm Watch",
    "Excessive Heat Warning",
    "Coastal Flood Advisory",
    "Special Weather Statement",
    "Something Entirely New Warning",
    "Unknown Product",
  ];

  it("every event name reads in Spanish; an unknown type gets a Spanish label, never English", () => {
    for (const event of events) {
      const es = nwsEventEs(event, "Alerta del NWS");
      expect(es, event).not.toMatch(/\b(Warning|Watch|Advisory|Statement|Emergency|Outlook|Update|Product)\b/);
      expect(es.length, event).toBeGreaterThan(5);
    }
    expect(nwsEventEs("Something Entirely New Warning", "Alerta del NWS")).toBe("Advertencia del NWS");
    expect(nwsEventEs("Unknown Product", "Alerta del NWS")).toBe("Alerta del NWS");
  });

  it("the open strip shows Spanish names and Spanish areas, and no '· Update'", () => {
    const fixture = JSON.parse(read("scripts/live/fixtures/nws-alerts.json")) as { features: { properties: Record<string, unknown> }[] };
    const alerts = fixture.features.map((f, i) => ({
      ...NWS_SNAPSHOT.data.alerts[0],
      id: `a${i}`,
      event: f.properties.event as string,
      severity: f.properties.severity as never,
      messageType: "Update",
      geography: "NWS_ZONE" as const,
      areaDesc: "Coastal waters of Southwestern Puerto Rico out 10 NM",
      municipios: [],
      expires: null,
      ends: null,
    }));
    const html = renderToStaticMarkup(
      <AlertStripView locale="es" status={{ kind: "ACTIVE", alerts }} hasCopy initialOpen />,
    );
    const text = html.replace(/<[^>]+>/g, " ");
    expect(text).not.toMatch(/\b(Warning|Advisory|Statement|Update|Coastal waters)\b/);
    expect(text).toContain("Zona del NWS fuera de los municipios");
  });
});

describe("the alert strip keeps its reserved height in every state (no layout shift)", () => {
  it("one 52px row: no second line of links, text set on an 18px line, actions inline", () => {
    const active = { kind: "ACTIVE" as const, alerts: NWS_SNAPSHOT.data.alerts.length ? NWS_SNAPSHOT.data.alerts : [] };
    const states = [
      null,
      { kind: "NONE" as const, alerts: [] },
      { kind: "UNCONFIRMED" as const, alerts: [] },
      ...(active.alerts.length ? [active] : []),
    ];
    for (const locale of ["es", "en"] as const)
      for (const status of states)
        for (const hasCopy of [true, false]) {
          const html = renderToStaticMarkup(<AlertStripView locale={locale} status={status} hasCopy={hasCopy} />);
          const row = /<section[^>]*class="min-h-\[52px\]"><div class="flex min-h-\[52px\] items-center[^"]*">(.*?)<\/div><div id=/.exec(html);
          expect(row, `${locale} ${status?.kind ?? "checking"}`).not.toBeNull();
          // The status text is a direct child of the row, on an 18px line: two lines fit in 52px.
          expect(row![1]).toMatch(/<p class="[^"]*leading-\[18px\][^"]*" role="status">/);
          expect(row![1]).not.toMatch(/<div class="min-w-0/);
        }
  });

  it("every one-row message fits two lines on a 375px phone (about 26 characters a line beside an action)", () => {
    for (const locale of ["es", "en"] as const) {
      const t = V2_MESSAGES[locale].alerts;
      for (const text of [t.checking, t.none, t.unconfirmed, t.noCopy, t.active(12, "Extrema")]) expect(text.length, text).toBeLessThanOrEqual(52);
    }
  });
});

describe("plain-language period pills", () => {
  it("Census vintages, the BLS reference month and status, each in its language", () => {
    expect(periodText({ kind: "acs", years: "2020–2024" }, "es")).toBe("ACS 2020–2024");
    expect(periodText({ kind: "bls", month: "2026-10", preliminary: true }, "es")).toBe("Octubre 2026 · BLS (preliminar)");
    expect(periodText({ kind: "bls", month: "2026-10", preliminary: true }, "en")).toBe("October 2026 · BLS (preliminary)");
    expect(periodText({ kind: "bls", month: "2026-08", preliminary: false }, "es")).toBe("Agosto 2026 · BLS");
  });

  it("a long period wraps inside its card on phones, whole, and stays on one line from 640px (F-01)", () => {
    for (const [locale, label] of [
      ["es", "Agosto 2026 · BLS (preliminar)"],
      ["en", "August 2026 · BLS (preliminary)"],
    ] as const)
      for (const tone of ["light", "dark"] as const) {
        const html = renderToStaticMarkup(
          <PeriodPill period={{ kind: "bls", month: "2026-08", preliminary: true }} locale={locale} tone={tone} />,
        );
        expect(html).toContain(`<span aria-hidden="true">${label}</span>`);
        const classes = /class="([^"]*pill-mono[^"]*)"/.exec(html)![1].split(" ");
        expect(classes).toEqual(expect.arrayContaining(["max-w-full", "wrap-anywhere", "sm:whitespace-nowrap"]));
        // Unprefixed, this kept the pill on one line and widened the whole page on phones.
        expect(classes).not.toContain("whitespace-nowrap");
        expect(classes.join(" ")).not.toMatch(/truncate|ellipsis|line-clamp|overflow-|(^| )(max-)?h-/);
      }
  });

  it("a group mixing Census vintages says so once; one vintage says nothing", () => {
    const mixed = renderToStaticMarkup(
      <MixedPeriodsNote
        periods={[
          { kind: "acs", years: "2019–2023" },
          { kind: "acs", years: "2020–2024" },
          { kind: "acs", years: "2020–2024" },
        ]}
        locale="es"
      />,
    );
    expect(mixed).toContain("ACS 2019–2023 y ACS 2020–2024");
    expect(renderToStaticMarkup(<MixedPeriodsNote periods={[{ kind: "acs", years: "2020–2024" }]} locale="es" />)).toBe("");
  });
});

describe("crawlable links", () => {
  it("the footer directory links all 78 municipio pages, in the page's language", () => {
    for (const locale of ["es", "en"] as const) {
      const html = renderToStaticMarkup(<SiteFooter locale={locale} />);
      for (const entry of DIRECTORY) expect(html).toContain(`href="${pagePath(locale, { kind: "profile", slug: entry.slug })}"`);
    }
  });

  it("the footer ends with the optional PayPal support link, in the page's language, in a new tab", () => {
    for (const [locale, button, title] of [
      ["es", "Apoya mi trabajo", "¿Te sirve este sitio?"],
      ["en", "Support my work", "Finding this site useful?"],
    ] as const) {
      const html = renderToStaticMarkup(<SiteFooter locale={locale} />);
      const link = /<a href="https:\/\/paypal\.me\/truenorth242"([^>]*)>(.*?)<\/a>/.exec(html);
      expect(link, locale).not.toBeNull();
      expect(link![1]).toContain('target="_blank"');
      expect(link![1]).toContain('rel="noopener noreferrer"');
      // The visible label starts the accessible name; the new-tab note is for screen readers.
      expect(link![2]).toMatch(new RegExp(`</svg>${button}<span class="sr-only">`));
      expect(html).toContain(`>${title}</h2>`);
      // It comes after the directory and the footer notes: the end of the page.
      expect(html.indexOf("paypal.me")).toBeGreaterThan(html.indexOf('id="directorio"'));
    }
  });

  it("the footer credits the maintainer with the site, GitHub and contact links, in the page's language", () => {
    for (const [locale, builtBy, website, contact] of [
      ["es", "Desarrollado por", "Sitio web", "Contacto"],
      ["en", "Built by", "Website", "Contact"],
    ] as const) {
      const html = renderToStaticMarkup(<SiteFooter locale={locale} />);
      expect(html, locale).toContain(`${builtBy} <span class="font-semibold text-ink">Gabriel Sánchez</span> · TrueNorth242`);
      const site = /<a href="https:\/\/truenorth242\.com"([^>]*)>(.*?)<\/a>/.exec(html);
      expect(site, locale).not.toBeNull();
      expect(site![1]).toContain('target="_blank"');
      expect(site![1]).toContain('rel="noopener noreferrer"');
      expect(site![2]).toMatch(new RegExp(`^${website}<span class="sr-only">`));
      const github = /<a href="https:\/\/github\.com\/VW602"([^>]*)>(.*?)<\/a>/.exec(html);
      expect(github, locale).not.toBeNull();
      expect(github![1]).toContain('target="_blank"');
      expect(github![1]).toContain("noopener noreferrer");
      expect(github![2]).toMatch(/^GitHub<span class="sr-only">/);
      // A plain mailto: no subject, body or other parameters.
      expect(html).toContain(
        `<a href="mailto:hello@truenorth242.com" class="inline-flex min-h-8 items-center font-semibold text-blue">${contact}: hello@truenorth242.com</a>`,
      );
      // The support link, the sources and privacy links and the directory are still there.
      const sources = locale === "es" ? ">Fuentes y método<" : ">Sources and method<";
      for (const kept of ["paypal.me/truenorth242", 'id="directorio"', "truenorth242.com/privacy/datos-de-puerto-rico", sources])
        expect(html, kept).toContain(kept);
      // The credit is the last line of the page, after the support box.
      expect(html.indexOf("mailto:")).toBeGreaterThan(html.indexOf("paypal.me"));
    }
  });

  it("no municipio is a <button>: map shapes, rankings, search results and chips are links", () => {
    for (const file of ["HeroMap", "RankingCard", "SearchBox", "SiteFooter"]) {
      const source = read(`src/components/v2/${file}.tsx`);
      expect(source, file).toMatch(/href=\{pagePath\(locale, \{ kind: "profile"/);
    }
  });
});

describe("route-sliced payloads", () => {
  it("the home page gets one value per municipio and measure: no margins, sources or Census tables", () => {
    const json = JSON.stringify(HOME);
    expect(json.length).toBeLessThan(40_000);
    expect(json).not.toMatch(/"moe"|retrievedAt|"ages"|attribution":\s*"U\.S\. Census Bureau, American/);
    for (const metric of HOME.metrics) expect(metric.values).toHaveLength(78);
  });

  it("a municipio page gets only that municipio, the island ranges and one ranking", () => {
    const view = profileView("72065")!;
    const json = JSON.stringify(view);
    expect(json.length).toBeLessThan(20_000);
    expect(view.headline.ranking.length).toBeLessThanOrEqual(78);
    // No other municipio's measures: the only other names are in the one ranking.
    const others = DIRECTORY.filter((e) => e.id !== "72065");
    const withoutRanking = JSON.stringify({ ...view, headline: undefined });
    for (const entry of others) expect(withoutRanking, entry.name).not.toContain(`"${entry.name}"`);
  });

  it("no page module imports the Census, FEMA, USAspending or BLS data directly", () => {
    const heavy = /^import (?!type)[^;]*from "(@\/data\/pr\/(places|views|funds|fema|laus|layers|public|missing|present|sources)|@\/server\/data-impl)"/m;
    const files = (dir: string): string[] =>
      readdirSync(join(ROOT, dir)).flatMap((name) => {
        const path = `${dir}/${name}`;
        return statSync(join(ROOT, path)).isDirectory() ? files(path) : /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [path] : [];
      });
    const pageModules = [...files("src/components/v2"), ...files("src/routes"), "src/lib/seo.ts", "src/lib/routes.ts", "src/lib/paths.ts"];
    // The sources page is the registry page, so it reads the public registry on purpose.
    for (const file of pageModules.filter((f) => !f.endsWith("SourcesPage.tsx")))
      expect(read(file), file).not.toMatch(heavy);
    // The server functions load their implementation only inside the handlers.
    expect(read("src/server/data-fns.ts")).not.toMatch(/^import [^;]*from "\.\/data-impl"/m);
    expect(read("src/server/data-fns.ts")).toMatch(/await import\("\.\/data-impl"\)/);
  });
});
