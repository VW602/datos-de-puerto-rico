import type { Freshness } from "@/data/pr/currentModel";
import { PUBLIC_SOURCES, localizedRecord } from "@/data/pr/sources";
import { dayLabel } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";
import { NOW_MESSAGES } from "@/i18n/messages/now";
import { SOURCE_MESSAGES } from "@/i18n/messages/sources";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { NOT_CARRIED_MESSAGES } from "@/i18n/messages/notCarried";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

const STATES: Freshness[] = ["CURRENT", "AGING", "STALE", "UNAVAILABLE"];
const MARK: Record<Freshness, string> = { CURRENT: "●", AGING: "◐", STALE: "○", UNAVAILABLE: "×" };

/** Registry text for people: an UNKNOWN marker reads as "Por confirmar" / "To be confirmed". */
const forPeople = (text: string, locale: Locale) =>
  text.replace(/^UNKNOWN\b\.?\s*/, SOURCE_MESSAGES[locale].unknown).trim();

/** Every public source with its period, its saved copy and how missing data is handled. */
export function SourcesPage({ locale }: { locale: Locale }) {
  const t = V2_MESSAGES[locale].sources;
  const words = NOW_MESSAGES[locale].status.freshness;
  return (
    <>
      <SiteHeader locale={locale} page={{ kind: "sources" }} />
      <main id="contenido" className="mx-auto flex max-w-4xl flex-col gap-4 px-4 pt-6">
        <h1 className="display text-[38px] leading-tight font-extrabold text-ink md:text-[48px]">{t.title}</h1>
        <p className="max-w-[68ch] text-[16px] text-ink-2">{t.intro}</p>
        <ul className="card flex flex-col gap-2 p-5 text-[14px] text-ink-2">
          <li>{t.notes.moe}</li>
          <li>{t.notes.missing}</li>
          <li>{t.notes.neutral}</li>
        </ul>

        <section aria-labelledby="frescura" className="card p-5">
          <h2 id="frescura" className="display text-[20px] font-bold text-ink">
            {t.freshness}
          </h2>
          <p className="mt-1 text-[14px] text-ink-2">{t.freshnessIntro}</p>
          <dl className="mt-3 grid gap-2 text-[14px]">
            {STATES.map((state) => (
              <div key={state} className="flex flex-wrap gap-x-2">
                <dt className="font-bold text-ink">
                  <span aria-hidden="true">{MARK[state]} </span>
                  {words[state]}
                </dt>
                <dd className="text-ink-2">{t.states[state]}</dd>
              </div>
            ))}
          </dl>
        </section>

        {PUBLIC_SOURCES.map((raw) => {
          const record = localizedRecord(raw, locale);
          return (
            <section key={record.datasetId} aria-labelledby={`src-${record.datasetId}`} className="card p-5">
              <h2 id={`src-${record.datasetId}`} className="display text-[18px] font-bold text-ink">
                {record.title}
              </h2>
              <dl className="mt-2 grid gap-x-4 gap-y-1 text-[14px] sm:grid-cols-[11rem_minmax(0,1fr)]">
                <dt className="font-semibold text-ink-3">{t.fields.agency}</dt>
                <dd className="text-ink">{forPeople(record.sourceAgency, locale)}</dd>
                <dt className="font-semibold text-ink-3">{t.fields.period}</dt>
                <dd className="text-ink">{forPeople(record.reportingPeriod, locale)}</dd>
                {record.retrievedAt && (
                  <>
                    <dt className="font-semibold text-ink-3">{t.fields.retrieved}</dt>
                    <dd className="text-ink tabular">{dayLabel(record.retrievedAt, locale)}</dd>
                  </>
                )}
                {record.methodology && (
                  <>
                    <dt className="font-semibold text-ink-3">{t.fields.methodology}</dt>
                    <dd className="text-ink-2">{record.methodology}</dd>
                  </>
                )}
                <dt className="font-semibold text-ink-3">{t.fields.missing}</dt>
                <dd className="text-ink-2">{record.missingValuePolicy}</dd>
                <dt className="font-semibold text-ink-3">{t.fields.moe}</dt>
                <dd className="text-ink-2">{record.marginOfErrorAvailable ? t.fields.yes : t.fields.no}</dd>
                <dt className="font-semibold text-ink-3">{t.fields.attribution}</dt>
                <dd className="text-ink-2">{record.attribution}</dd>
              </dl>
              {record.sourceURL && (
                <a
                  href={record.sourceURL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex min-h-11 items-center text-[14px] font-bold break-all text-blue"
                >
                  {t.fields.link}
                </a>
              )}
            </section>
          );
        })}

        <NotCarried locale={locale} />
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}

const NOT_CARRIED_ORDER = ["power", "waves", "air", "reservoirs"] as const;

/**
 * Sources people ask about that are not carried here, why, and where to check
 * them. Links only: nothing from these sources is fetched or shown.
 */
export function NotCarried({ locale }: { locale: Locale }) {
  const t = NOT_CARRIED_MESSAGES[locale];
  return (
    <section aria-labelledby="no-mostramos-titulo" id="no-mostramos" className="card scroll-mt-20 p-5">
      <h2 id="no-mostramos-titulo" className="display text-[20px] font-bold text-ink">
        {t.title}
      </h2>
      <p className="mt-1 max-w-[68ch] text-[14px] text-ink-2">{t.intro}</p>
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {NOT_CARRIED_ORDER.map((key) => {
          const item = t.items[key];
          return (
            <li key={key} className="rounded-2xl border border-card-line bg-app p-4">
              <h3 className="text-[15px] font-bold text-ink">{item.name}</h3>
              <p className="mt-1 text-[14px] text-ink-2">{item.reason}</p>
              <p className="mt-2 flex flex-wrap gap-x-4 text-[14px]">
                {item.links.map((link) =>
                  link.href.startsWith("/") ? (
                    <a key={link.href} href={link.href} className="inline-flex min-h-11 items-center font-bold text-blue">
                      {link.label} →
                    </a>
                  ) : (
                    <a
                      key={link.href}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center font-bold text-blue"
                    >
                      {link.label} ↗<span className="sr-only"> {t.external}</span>
                    </a>
                  ),
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
