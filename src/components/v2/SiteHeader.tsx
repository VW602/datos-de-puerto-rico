import { LOCALES, LOCALE_INFO, type Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { pagePath, type Page } from "@/lib/seo";
import { PulseMark } from "./PulseMark";

/**
 * One 56px frosted row: the mark and short name (home), Sources, and the
 * ES | EN switch. The switch links to the same page in the other language.
 */
export function SiteHeader({ locale, page }: { locale: Locale; page: Page }) {
  const t = V2_MESSAGES[locale];
  return (
    <header className="frost sticky top-0 z-30 border-b border-card-line">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-40 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2"
      >
        {t.skip}
      </a>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        {/* The visible short name starts the link's accessible name (WCAG 2.5.3, label in name). */}
        <a href={pagePath(locale, { kind: "home" })} className="flex min-h-11 items-center gap-2">
          <PulseMark />
          <span className="display text-[17px] font-extrabold text-ink">{t.header.brand}</span>
          <span className="sr-only"> — {t.header.home}</span>
        </a>
        <nav aria-label={t.header.language} className="flex items-center gap-2">
          <a
            href={pagePath(locale, { kind: "sources" })}
            className="flex min-h-11 items-center px-2 text-[14px] font-semibold text-ink-2 hover:text-ink"
          >
            {t.header.sources}
          </a>
          <div className="flex rounded-full bg-chip p-0.5">
            {LOCALES.map((item) => {
              const active = item === locale;
              return (
                <a
                  key={item}
                  href={pagePath(item, page)}
                  hrefLang={LOCALE_INFO[item].htmlLang}
                  lang={LOCALE_INFO[item].htmlLang}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 min-w-11 items-center justify-center rounded-full px-2.5 text-[13px] font-bold ${active ? "bg-card text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}
                >
                  <span aria-hidden="true">{LOCALE_INFO[item].short}</span>
                  <span className="sr-only">{LOCALE_INFO[item].name}</span>
                </a>
              );
            })}
          </div>
        </nav>
      </div>
    </header>
  );
}
