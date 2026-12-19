/**
 * Addresses and search metadata for every page: canonical URL, reciprocal
 * language alternates (es-PR, en-US, Spanish as x-default), Open Graph and
 * JSON-LD. One place, so the 160 canonical pages and the sitemap
 * (scripts/seo/sitemap.ts) can never disagree on an address.
 */
import { DIRECTORY, type DirectoryEntry } from "@/data/pr/directory";
import { LOCALES, LOCALE_INFO, type Locale } from "@/i18n/locale";
import { SITE_MESSAGES } from "@/i18n/messages/site";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { canonicalPageList, pageUrl, type Page } from "./paths";
import { SITE_NAME, SITE_ORIGIN } from "./site";

export type { Page } from "./paths";
export { pagePath, pageUrl } from "./paths";

/** Every canonical page in both languages: 2 homes, 156 municipio pages, 2 sources pages. */
export function canonicalPages(): { page: Page; es: string; en: string }[] {
  return canonicalPageList(DIRECTORY.map((entry) => entry.slug)).map((page) => ({
    page,
    es: pageUrl("es", page),
    en: pageUrl("en", page),
  }));
}

/**
 * The share image (public/og.png): the 78 municipio outlines from the project's
 * TIGER/Line geometry and the product name, with no figures, so it is true in
 * both languages and never goes out of date.
 */
export const SHARE_IMAGE = { url: `${SITE_ORIGIN}/og.png`, width: 1200, height: 630 };

/** JSON for a <script type="application/ld+json">, with "<" escaped so text can never end the script. */
export const jsonLd = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

type HeadInput = {
  locale: Locale;
  page: Page;
  title: string;
  description: string;
  structured?: unknown[];
};

export function pageHead({ locale, page, title, description, structured = [] }: HeadInput) {
  const other = LOCALES.find((item) => item !== locale)!;
  const url = pageUrl(locale, page);
  const shareAlt = SITE_MESSAGES[locale].shareImageAlt;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:locale", content: LOCALE_INFO[locale].ogLocale },
      { property: "og:locale:alternate", content: LOCALE_INFO[other].ogLocale },
      { property: "og:image", content: SHARE_IMAGE.url },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: String(SHARE_IMAGE.width) },
      { property: "og:image:height", content: String(SHARE_IMAGE.height) },
      { property: "og:image:alt", content: shareAlt },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image:alt", content: shareAlt },
    ],
    links: [
      { rel: "canonical", href: url },
      ...LOCALES.map((item) => ({
        rel: "alternate",
        hrefLang: LOCALE_INFO[item].htmlLang,
        href: pageUrl(item, page),
      })),
      { rel: "alternate", hrefLang: "x-default", href: pageUrl("es", page) },
    ],
    scripts: structured.map((value) => ({ type: "application/ld+json", children: jsonLd(value) })),
  };
}

const publisher = { "@type": "Organization", name: SITE_NAME, url: `${SITE_ORIGIN}/` };

export function homeStructured(locale: Locale, measures: string[], modified: string) {
  const t = V2_MESSAGES[locale].seo;
  const url = pageUrl(locale, { kind: "home" });
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url,
      inLanguage: LOCALE_INFO[locale].htmlLang,
      description: SITE_MESSAGES[locale].description,
      publisher,
    },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: t.datasetName,
      description: SITE_MESSAGES[locale].description,
      url,
      inLanguage: LOCALE_INFO[locale].htmlLang,
      isAccessibleForFree: true,
      creator: publisher,
      dateModified: modified,
      spatialCoverage: { "@type": "Place", name: "Puerto Rico" },
      variableMeasured: measures,
    },
  ];
}

export function profileStructured(
  locale: Locale,
  entry: DirectoryEntry,
  measures: string[],
  modified: string,
) {
  const t = V2_MESSAGES[locale].seo;
  const url = pageUrl(locale, { kind: "profile", slug: entry.slug });
  const area = {
    "@type": "AdministrativeArea",
    name: entry.name,
    url,
    identifier: { "@type": "PropertyValue", propertyID: "GEOID", value: entry.id },
    containedInPlace: { "@type": "AdministrativeArea", name: "Puerto Rico" },
  };
  return [
    { "@context": "https://schema.org", ...area },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: t.profileDataset(entry.name),
      description: t.profileDescription(entry.name, measures.slice(0, 4).join(", ").toLowerCase()),
      url,
      inLanguage: LOCALE_INFO[locale].htmlLang,
      isAccessibleForFree: true,
      creator: publisher,
      dateModified: modified,
      spatialCoverage: area,
      variableMeasured: measures,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: t.breadcrumbHome, item: pageUrl(locale, { kind: "home" }) },
        { "@type": "ListItem", position: 2, name: entry.name, item: url },
      ],
    },
  ];
}
