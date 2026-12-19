import { createFileRoute, notFound } from "@tanstack/react-router";
import { ProfilePage } from "@/components/v2/ProfilePage";
import { profileHead } from "@/lib/routes";
import { fetchProfileView } from "@/server/data-fns";

/** A municipio page in Spanish. An unknown slug is a 404. */
export const Route = createFileRoute("/municipio/$slug")({
  loader: async ({ params }) => {
    const view = await fetchProfileView({ data: params.slug });
    if (!view) throw notFound();
    return view;
  },
  head: ({ loaderData }) => profileHead("es", loaderData),
  component: SpanishProfile,
});

function SpanishProfile() {
  return <ProfilePage locale="es" view={Route.useLoaderData()} />;
}
