import { NotFoundV2 } from "@/components/v2/NotFoundV2";
import { useLocale } from "@/i18n/context";

/** The 404 page in the page's language (the URL decides it), with a municipio search. */
export function NotFoundPage() {
  return <NotFoundV2 locale={useLocale()} />;
}
