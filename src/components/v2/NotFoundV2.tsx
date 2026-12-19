import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { pagePath } from "@/lib/seo";
import { SearchBox } from "./SearchBox";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** The 404 page: what happened, a municipio search and the way back to the map. */
export function NotFoundV2({ locale }: { locale: Locale }) {
  const t = V2_MESSAGES[locale].notFound;
  return (
    <>
      <SiteHeader locale={locale} page={{ kind: "home" }} />
      <main id="contenido" className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pt-10">
        <p className="text-[12px] font-bold tracking-[0.09em] text-blue uppercase">{t.eyebrow}</p>
        <h1 className="display text-[36px] leading-tight font-extrabold text-ink">{t.title}</h1>
        <p className="text-[16px] text-ink-2">{t.text}</p>
        <SearchBox locale={locale} />
        <a href={pagePath(locale, { kind: "home" })} className="inline-flex min-h-11 items-center text-[15px] font-bold text-blue">
          {t.home}
        </a>
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
