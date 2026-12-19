import { createFileRoute } from "@tanstack/react-router";
import { SourcesPage } from "@/components/v2/SourcesPage";
import { sourcesHead } from "@/lib/routes";

/** Every public source, in Spanish. */
export const Route = createFileRoute("/fuentes")({
  head: () => sourcesHead("es"),
  component: () => <SourcesPage locale="es" />,
});
