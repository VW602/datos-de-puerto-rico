import { createFileRoute } from "@tanstack/react-router";
import { SourcesPage } from "@/components/v2/SourcesPage";
import { sourcesHead } from "@/lib/routes";

/** Every public source, in English. */
export const Route = createFileRoute("/en/sources")({
  head: () => sourcesHead("en"),
  component: () => <SourcesPage locale="en" />,
});
