import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/v2/HomePage";
import { validateHomeSearch } from "@/lib/locale-url";
import { homeHead, placeRedirect } from "@/lib/routes";
import { fetchHomeView } from "@/server/data-fns";

/** Spanish, the default language, at the root. */
export const Route = createFileRoute("/")({
  validateSearch: validateHomeSearch,
  beforeLoad: ({ search }) => placeRedirect("es", search),
  loader: () => fetchHomeView(),
  head: ({ loaderData }) => homeHead("es", loaderData),
  component: SpanishHome,
});

function SpanishHome() {
  return <HomePage locale="es" view={Route.useLoaderData()} initialMetric={Route.useSearch().metric} />;
}
