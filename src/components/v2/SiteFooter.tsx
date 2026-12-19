import { DIRECTORY } from "@/data/pr/directory";
import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { pagePath } from "@/lib/seo";
import { AUTHOR_NAME, CONTACT_EMAIL, GITHUB_URL, PRIVACY_POLICY_URL, STUDIO_NAME, STUDIO_URL, SUPPORT_URL } from "@/lib/site";

/**
 * The footer carries a plain-link directory of the 78 municipio pages, rendered
 * on the server, so every profile is reachable without JavaScript.
 */
export function SiteFooter({ locale, attribution }: { locale: Locale; attribution?: string | null }) {
  const t = V2_MESSAGES[locale].footer;
  return (
    <footer className="mt-10 border-t border-line bg-card">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <nav aria-labelledby="directorio">
          <h2 id="directorio" className="display text-[15px] font-bold text-ink">
            {t.directory}
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {DIRECTORY.map((entry) => (
              <li key={entry.id}>
                <a
                  href={pagePath(locale, { kind: "profile", slug: entry.slug })}
                  className="inline-flex min-h-8 items-center text-ink-2 hover:text-blue"
                >
                  {entry.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-8 flex flex-col gap-2 border-t border-line pt-5 text-[13px] text-ink-2">
          <p>{t.independent}</p>
          {attribution && <p>{attribution}</p>}
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            <a href={pagePath(locale, { kind: "sources" })} className="font-semibold text-blue">
              {t.sources}
            </a>
            <a
              href={locale === "es" ? `${PRIVACY_POLICY_URL}#politica-espanol` : PRIVACY_POLICY_URL}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-blue"
            >
              {t.privacy}
            </a>
          </p>
        </div>
        <section
          aria-labelledby="apoyo"
          className="mt-6 flex flex-col gap-4 rounded-[20px] border border-card-line bg-app p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="max-w-xl">
            <h2 id="apoyo" className="display text-[17px] font-bold text-ink">
              {t.support.title}
            </h2>
            <p className="mt-1 text-[14px] text-ink-2">{t.support.text}</p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
            <a
              href={SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-blue px-5 text-[14px] font-bold text-white hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M4 8h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z" />
                <path d="M16 9h2a3 3 0 0 1 0 6h-2M3 22h15M7 2v3M11 2v3" />
              </svg>
              {t.support.button}
              <span className="sr-only"> {t.support.newTab}</span>
              <span aria-hidden="true">↗</span>
            </a>
            <small className="text-[12px] text-ink-2">{t.support.note}</small>
          </div>
        </section>
        <div className="mt-6 flex flex-col gap-2 border-t border-line pt-5 text-[13px] text-ink-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {t.credit.builtBy} <span className="font-semibold text-ink">{AUTHOR_NAME}</span> · {STUDIO_NAME}
          </p>
          <ul aria-label={t.credit.links} className="flex flex-wrap gap-x-5 gap-y-1">
            <li>
              <a href={STUDIO_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center font-semibold text-blue">
                {t.credit.website}
                <span className="sr-only"> {t.credit.newTab}</span>
              </a>
            </li>
            <li>
              <a href={GITHUB_URL} target="_blank" rel="me noopener noreferrer" className="inline-flex min-h-8 items-center font-semibold text-blue">
                {t.credit.github}
                <span className="sr-only"> {t.credit.newTab}</span>
              </a>
            </li>
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex min-h-8 items-center font-semibold text-blue">
                {t.credit.contact}: {CONTACT_EMAIL}
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
