import { createFileRoute, notFound } from "@tanstack/react-router";
import { ProfilePage } from "@/components/v2/ProfilePage";
import { profileHead } from "@/lib/routes";
import { fetchProfileView } from "@/server/data-fns";

/** A municipio page in English. An unknown slug is a 404. */
export const Route = createFileRoute("/en/municipality/$slug")({
  loader: async ({ params }) => {
    const view = await fetchProfileView({ data: params.slug });
    if (!view) throw notFound();
    return view;
  },
  head: ({ loaderData }) => profileHead("en", loaderData),
  component: EnglishProfile,
});

function EnglishProfile() {
  return <ProfilePage locale="en" view={Route.useLoaderData()} />;
}
