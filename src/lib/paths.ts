/**
 * Page addresses, pure (no data imports), so the site and the build scripts
 * (sitemap) share one definition. Spanish at the root, English under /en/.
 */
import type { Locale } from "../i18n/locale.ts";

export type Page = { kind: "home" } | { kind: "sources" } | { kind: "profile"; slug: string };

export const SITE_ORIGIN = "https://datos.tn242.com";

/** Path of a page in one language. */
export function pagePath(locale: Locale, page: Page): string {
  if (page.kind === "home") return locale === "es" ? "/" : "/en/";
  if (page.kind === "sources") return locale === "es" ? "/fuentes" : "/en/sources";
  return locale === "es" ? `/municipio/${page.slug}` : `/en/municipality/${page.slug}`;
}

export const pageUrl = (locale: Locale, page: Page) => `${SITE_ORIGIN}${pagePath(locale, page)}`;

/** Every canonical page: the home page, one page per municipio slug, the sources page. */
export function canonicalPageList(slugs: string[]): Page[] {
  return [{ kind: "home" }, ...slugs.map((slug): Page => ({ kind: "profile", slug })), { kind: "sources" }];
}
