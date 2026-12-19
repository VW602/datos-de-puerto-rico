/**
 * BUILD: writes public/sitemap.xml, the 160 canonical pages (the home page,
 * 78 municipio pages and the sources page, each in Spanish and English), with
 * <lastmod> and reciprocal hreflang alternates (es-PR, en-US, x-default →
 * Spanish). Addresses come from src/lib/paths.ts, the same module the pages
 * use. <lastmod> is the newest retrieval date in the public source registry,
 * so the file only changes when the data does.
 *
 *   node scripts/seo/sitemap.ts           write (run by npm run build)
 *   node scripts/seo/sitemap.ts --check   fail if public/sitemap.xml differs
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LOCALES, LOCALE_INFO } from "../../src/i18n/locale.ts";
import { canonicalPageList, pageUrl } from "../../src/lib/paths.ts";
import { slugify } from "../../src/lib/slug.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const SITEMAP_OUTPUT = "public/sitemap.xml";

const read = (root: string, path: string) => JSON.parse(readFileSync(join(root, path), "utf8"));
const xml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Newest retrieval date (YYYY-MM-DD) among the public sources. */
export function lastModified(root = ROOT): string {
  const records = read(root, "data/generated/sources.public.json").records as { retrievedAt: string | null }[];
  return (
    records
      .map((record) => record.retrievedAt)
      .filter((date): date is string => Boolean(date))
      .sort()
      .at(-1)
      ?.slice(0, 10) ?? "2026-01-01"
  );
}

export function buildSitemap(root = ROOT): string {
  const slugs = (read(root, "src/data/pr/municipios.json") as { name: string }[])
    .map((place) => slugify(place.name))
    .sort();
  const lastmod = lastModified(root);
  const urls: string[] = [];
  for (const page of canonicalPageList(slugs)) {
    const alternates = [
      ...LOCALES.map((locale) => ({ hreflang: LOCALE_INFO[locale].htmlLang, href: pageUrl(locale, page) })),
      { hreflang: "x-default", href: pageUrl("es", page) },
    ]
      .map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${xml(alt.href)}"/>`)
      .join("\n");
    for (const locale of LOCALES)
      urls.push(`  <url>\n    <loc>${xml(pageUrl(locale, page))}</loc>\n    <lastmod>${lastmod}</lastmod>\n${alternates}\n  </url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const content = buildSitemap();
  const target = join(ROOT, SITEMAP_OUTPUT);
  const current = existsSync(target) ? readFileSync(target, "utf8") : null;
  if (current === content) console.log("Sin cambios.");
  else if (process.argv.includes("--check")) {
    console.error(`Desactualizado: ${SITEMAP_OUTPUT} (corre node scripts/seo/sitemap.ts)`);
    process.exit(1);
  } else {
    writeFileSync(target, content);
    console.log(`Escrito ${SITEMAP_OUTPUT} (${(content.match(/<url>/g) ?? []).length} URLs).`);
  }
}
