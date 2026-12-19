/**
 * Server-only implementations behind src/server/data-fns.ts. Loaded inside
 * the server function handlers, never by a page module, so its imports (the
 * Census, FEMA, USAspending and BLS data) stay on the server.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { SourcePanel } from "@/components/explorer/SourcePanel";
import { entryById, entryBySlug } from "@/data/pr/directory";
import { applyLayers } from "@/data/pr/layers";
import { prMetricById, type PrMetricId } from "@/data/pr/metrics";
import { municipios } from "@/data/pr/places";
import { isPublicMetric, toPublicPlaces } from "@/data/pr/public";
import { homeView, profileView, type HomeView, type ProfileView } from "@/data/pr/views";
import { LocaleProvider } from "@/i18n/context";
import type { ProvenanceInput } from "./data-fns";

export const home = (): HomeView => homeView();

export function profile(slug: string): ProfileView | null {
  const entry = slug ? entryBySlug(slug) : undefined;
  return entry ? profileView(entry.id) : null;
}

export function provenance({ metric, place, locale }: ProvenanceInput): string {
  if (!isPublicMetric(metric as PrMetricId) || !entryById(place)) throw new Error("Invalid provenance request");
  const record = toPublicPlaces(applyLayers(municipios)).find((item) => item.id === place)!;
  return renderToStaticMarkup(
    <LocaleProvider locale={locale}>
      <SourcePanel metric={prMetricById(metric, locale)} place={record} headingLevel={3} />
    </LocaleProvider>,
  );
}
