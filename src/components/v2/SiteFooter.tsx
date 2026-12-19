import { DIRECTORY } from "@/data/pr/directory";
import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { pagePath } from "@/lib/seo";
import { PRIVACY_POLICY_URL } from "@/lib/site";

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
      </div>
    </footer>
  );
}
