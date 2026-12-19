import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/v2/HomePage";
import { validateHomeSearch } from "@/lib/locale-url";
import { homeHead, placeRedirect } from "@/lib/routes";
import { fetchHomeView } from "@/server/data-fns";

/** English, at /en/. Same data, same live routes, same page as Spanish. */
export const Route = createFileRoute("/en/")({
  validateSearch: validateHomeSearch,
  beforeLoad: ({ search }) => placeRedirect("en", search),
  loader: () => fetchHomeView(),
  head: ({ loaderData }) => homeHead("en", loaderData),
  component: EnglishHome,
});

function EnglishHome() {
  return <HomePage locale="en" view={Route.useLoaderData()} initialMetric={Route.useSearch().metric} />;
}
