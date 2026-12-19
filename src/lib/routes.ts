/**
 * What the page routes share: the home redirect for old ?place= addresses and
 * the per-page metadata built from each loader's view.
 */
import { notFound, redirect } from "@tanstack/react-router";
import { entryById, entryBySlug } from "@/data/pr/directory";
import { prMetricById } from "@/data/pr/metrics";
import type { HomeView, ProfileView } from "@/data/pr/views";
import type { Locale } from "@/i18n/locale";
import { SITE_MESSAGES } from "@/i18n/messages/site";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import type { HomeSearch } from "./locale-url";
import { homeStructured, pageHead, pagePath, profileStructured } from "./seo";

/**
 * /?place=<fips> (the old municipio address) → 301 to the municipio page.
 * An id that is not one of the 78 is a 404, not the home page.
 */
export function placeRedirect(locale: Locale, search: HomeSearch) {
  if (search.place === undefined) return;
  const entry = entryById(search.place);
  if (!entry) throw notFound();
  throw redirect({ href: pagePath(locale, { kind: "profile", slug: entry.slug }), statusCode: 301 });
}

export function homeHead(locale: Locale, view: HomeView | undefined) {
  const text = SITE_MESSAGES[locale];
  const measures = (view?.metrics ?? []).map((metric) => prMetricById(metric.id, locale).label);
  return pageHead({
    locale,
    page: { kind: "home" },
    title: text.title,
    description: text.description,
    structured: view ? homeStructured(locale, measures, view.modified) : [],
  });
}

export function profileHead(locale: Locale, view: ProfileView | null | undefined) {
  const t = V2_MESSAGES[locale].seo;
  if (!view) return { meta: [{ title: t.notFoundTitle }, { name: "robots", content: "noindex" }] };
  const entry = entryBySlug(view.slug)!;
  const facts: string[] = [];
  const push = (id: "population" | "income" | "poverty" | "unemploymentMonthly") => {
    const value = view.metrics[id]?.value;
    if (value == null) return;
    const metric = prMetricById(id, locale);
    facts.push(`${metric.label.toLowerCase()} ${metric.format(value)}`);
  };
  push("population");
  push("income");
  push("poverty");
  push("unemploymentMonthly");
  const measures = Object.keys(view.metrics).map((id) => prMetricById(id as never, locale).label);
  return pageHead({
    locale,
    page: { kind: "profile", slug: view.slug },
    title: t.profileTitle(view.name),
    description: t.profileDescription(view.name, facts.join(", ")),
    structured: profileStructured(locale, entry, measures, view.modified),
  });
}

export function sourcesHead(locale: Locale) {
  const t = V2_MESSAGES[locale].seo;
  return pageHead({ locale, page: { kind: "sources" }, title: t.sourcesTitle, description: t.sourcesDescription });
}
