/**
 * Server functions: the only way pages reach the data. Each returns a small,
 * pre-sliced view (src/data/pr/views.ts), so the Census, FEMA, USAspending and
 * BLS files stay on the server. On the first request the route loaders call
 * these directly during SSR; on later in-app navigation the browser fetches
 * the same view over HTTP (GET), never the whole dataset.
 *
 * This module imports nothing heavy: each handler loads its implementation
 * (src/server/data-impl.tsx) itself, so the browser build, where handler
 * bodies are replaced by fetch calls, never pulls the data in. Inputs are
 * checked before anything is read.
 */
import { createServerFn } from "@tanstack/react-start";
import type { PrMetricId } from "@/data/pr/metrics";
import type { HomeView, ProfileView } from "@/data/pr/views";
import { LOCALES, type Locale } from "@/i18n/locale";

const SLUG = /^[a-z0-9-]{1,40}$/;
const FIPS = /^72\d{3}$/;
const METRIC = /^[a-zA-Z]{2,40}$/;

export const fetchHomeView = createServerFn({ method: "GET" }).handler(
  async (): Promise<HomeView> => (await import("./data-impl")).home(),
);

/** The municipio page's view, or null for an unknown slug (the route turns that into a 404). */
export const fetchProfileView = createServerFn({ method: "GET" })
  .inputValidator((slug: unknown): string => (typeof slug === "string" && SLUG.test(slug) ? slug : ""))
  .handler(async ({ data }): Promise<ProfileView | null> => (await import("./data-impl")).profile(data));

export type ProvenanceInput = { metric: PrMetricId; place: string; locale: Locale };

/**
 * The "¿De dónde sale este dato?" panel for one measure of one municipio,
 * rendered on the server by the same SourcePanel the site has always used, so
 * its content is unchanged while its data never reaches the browser bundle.
 */
export const fetchProvenanceHtml = createServerFn({ method: "GET" })
  .inputValidator((input: unknown): ProvenanceInput => {
    const value = (input ?? {}) as Partial<ProvenanceInput>;
    if (
      typeof value.metric !== "string" ||
      !METRIC.test(value.metric) ||
      typeof value.place !== "string" ||
      !FIPS.test(value.place) ||
      !LOCALES.includes(value.locale as Locale)
    )
      throw new Error("Invalid provenance request");
    return value as ProvenanceInput;
  })
  .handler(async ({ data }): Promise<string> => (await import("./data-impl")).provenance(data));
