import { useEffect, useId, useState } from "react";
import { DIRECTORY } from "@/data/pr/directory";
import { groupLabel, prMetricById, type MetricGroup, type PrMetricId } from "@/data/pr/metrics";
import type { ProfileMetric, ProfileView } from "@/data/pr/views";
import { domain } from "@/data/scale";
import { dayLabel, integer } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { pagePath } from "@/lib/seo";
import { fetchProfileView } from "@/server/data-fns";
import { MixedPeriodsNote, PeriodPill } from "./period";
import { figureText } from "./figures";
import { KpiCard, MetricRow, ShareButton } from "./ProfileParts";
import { RankingCard } from "./RankingCard";
import { SearchBox } from "./SearchBox";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** The four key figures in the 2×2 grid (only those the registry makes public). */
const KEY: PrMetricId[] = ["income", "unemploymentMonthly", "uninsured", "nointernet"];
/** "Gente" rows. Population is in the header pills, so it is not repeated here. */
const PEOPLE: PrMetricId[] = ["women", "under18", "over65", "medianage", "disability"];
/** Measures the comparison table shows. */
const COMPARE: PrMetricId[] = ["population", "income", "poverty", "unemploymentMonthly", "uninsured", "bachelors", "medianage", "nointernet"];

type Tab = "perfil" | "comparar" | "los78" | "fuentes";

export function ProfilePage({ locale, view }: { locale: Locale; view: ProfileView }) {
  const t = V2_MESSAGES[locale].profile;
  const [tab, setTab] = useState<Tab>("perfil");
  const [compareSlug, setCompareSlug] = useState("");
  const tabsId = useId();
  const m = (id: PrMetricId) => view.metrics[id];
  const metric = (id: PrMetricId) => prMetricById(id, locale);
  const headline = view.headline.id;
  const headlineData = m(headline)!;

  const pills = [
    m("population")?.value != null && t.population(integer(m("population")!.value!, locale)),
    m("income")?.value != null && t.income(metric("income").format(m("income")!.value!)),
    m("medianage")?.value != null && t.age(metric("medianage").format(m("medianage")!.value!)),
  ].filter(Boolean) as string[];

  const groups: MetricGroup[] = [];
  for (const id of Object.keys(view.metrics) as PrMetricId[]) {
    const group = view.group[id];
    if (group !== "Gente" && !groups.includes(group)) groups.push(group);
  }
  const listed = (group: MetricGroup) =>
    (Object.keys(view.metrics) as PrMetricId[]).filter(
      (id) => view.group[id] === group && !KEY.includes(id) && id !== headline,
    );

  const tabs: [Tab, string][] = [
    ["perfil", t.tabs.perfil],
    ["comparar", t.tabs.comparar],
    ["los78", t.tabs.los78],
    ["fuentes", t.tabs.fuentes],
  ];
  const ranking = view.headline.ranking;
  const range = domain(ranking.map((row) => row.value), metric(headline).scale);

  return (
    <>
      <SiteHeader locale={locale} page={{ kind: "profile", slug: view.slug }} />
      <div className="frost sticky top-14 z-20 border-b border-card-line">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4">
          <a href={pagePath(locale, { kind: "home" })} className="flex min-h-11 items-center text-[14px] font-bold text-ink">
            {t.back}
          </a>
          <ShareButton locale={locale} title={view.name} text={t.shareText(view.name)} />
        </div>
      </div>
      <main id="contenido" className="mx-auto flex max-w-4xl flex-col gap-4 px-4 pt-5">
        <header>
          <p className="text-[12px] font-bold tracking-[0.08em] text-ink-2 uppercase">{t.eyebrow}</p>
          <h1 className="display mt-1 text-[38px] leading-[1.05] font-extrabold text-ink md:text-[48px]">{view.name}</h1>
          <ul className="mt-3 flex flex-wrap gap-2">
            {pills.map((pill) => (
              <li key={pill} className="rounded-full border border-card-line bg-card px-3 py-1.5 text-[13px] font-semibold text-ink-2 tabular">
                {pill}
              </li>
            ))}
          </ul>
        </header>

        <KpiCard metric={metric(headline)} data={headlineData} locale={locale} label={metric(headline).label} />

        <div role="tablist" aria-label={t.tabs.label} className="chip-scroll -mx-4 flex gap-1 overflow-x-auto px-4">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`${tabsId}-${id}`}
              aria-selected={tab === id}
              aria-controls={`${tabsId}-panel`}
              onClick={() => setTab(id)}
              className={`flex min-h-11 shrink-0 items-center rounded-full px-4 text-[14px] font-bold ${tab === id ? "bg-obsidian text-white" : "text-ink-2 hover:bg-chip"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`${tabsId}-panel`} aria-labelledby={`${tabsId}-${tab}`} className="flex flex-col gap-4">
          {tab === "perfil" && (
            <>
              <section aria-labelledby="esencial">
                <h2 id="esencial" className="sr-only">
                  {t.key}
                </h2>
                <ul className="grid grid-cols-2 gap-3">
                  {KEY.filter((id) => m(id)).map((id) => (
                    <KeyTile key={id} locale={locale} id={id} data={m(id)!} />
                  ))}
                </ul>
              </section>

              <section aria-labelledby="gente" className="card p-5">
                <h2 id="gente" className="display text-[20px] font-bold text-ink">
                  {t.people}
                </h2>
                <People locale={locale} view={view} />
                <ul className="mt-2">
                  {PEOPLE.filter((id) => m(id)).map((id) => (
                    <MetricRow key={id} metric={metric(id)} data={m(id)!} place={view.id} name={view.name} locale={locale} />
                  ))}
                </ul>
                <MixedPeriodsNote periods={PEOPLE.filter((id) => m(id)).map((id) => m(id)!.period)} locale={locale} />
              </section>

              <h2 className="display mt-2 text-[22px] font-bold text-ink">{t.groups}</h2>
              {groups.map((group) => {
                const ids = listed(group);
                if (!ids.length) return null;
                const headingId = `g-${group.replace(/\W+/g, "-")}`;
                return (
                  <section key={group} aria-labelledby={headingId} className="card p-5">
                    <h3 id={headingId} className="display text-[18px] font-bold text-ink">
                      {groupLabel(group, locale)}
                    </h3>
                    <ul className="mt-2">
                      {ids.map((id) => (
                        <MetricRow key={id} metric={metric(id)} data={m(id)!} place={view.id} name={view.name} locale={locale} />
                      ))}
                    </ul>
                    <MixedPeriodsNote periods={ids.map((id) => m(id)!.period)} locale={locale} />
                  </section>
                );
              })}

              <section aria-labelledby="comparar-abajo" className="card p-5">
                <h2 id="comparar-abajo" className="display text-[18px] font-bold text-ink">
                  {t.compare.heading}
                </h2>
                <CompareSelect
                  locale={locale}
                  selfId={view.id}
                  value={compareSlug}
                  onChange={(slug) => {
                    setCompareSlug(slug);
                    setTab("comparar");
                    window.scrollTo({ top: 0 });
                  }}
                />
              </section>
            </>
          )}

          {tab === "comparar" && <Compare locale={locale} view={view} slug={compareSlug} onChange={setCompareSlug} />}

          {tab === "los78" && (
            <RankingCard
              locale={locale}
              metric={metric(headline)}
              rows={ranking}
              min={range.min}
              max={range.max}
              median={headlineData.median}
              scale={metric(headline).scale}
              selectedId={view.id}
              missing={view.headline.missing}
              title={t.los78(metric(headline).label)}
            />
          )}

          {tab === "fuentes" && (
            <section aria-labelledby="fuentes-tab" className="card p-5">
              <h2 id="fuentes-tab" className="display text-[20px] font-bold text-ink">
                {t.tabs.fuentes}
              </h2>
              <p className="mt-1 text-[14px] text-ink-2">{t.sourcesIntro}</p>
              <ul className="mt-3">
                {view.sources[locale].map((source) => (
                  <li key={source.datasetId} className="border-t border-line py-3 first:border-t-0">
                    <p className="text-[14px] font-semibold text-ink">{source.title}</p>
                    <p className="text-[13px] text-ink-2">{source.agency}</p>
                    <p className="text-[13px] text-ink-3">
                      {source.period}
                      {source.retrievedAt ? ` · ${V2_MESSAGES[locale].sources.fields.retrieved}: ${dayLabel(source.retrievedAt, locale)}` : ""}
                    </p>
                    {source.url && (
                      <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-[13px] font-semibold text-blue">
                        {V2_MESSAGES[locale].sources.fields.link}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
              <a href={pagePath(locale, { kind: "sources" })} className="mt-2 inline-flex min-h-11 items-center text-[14px] font-bold text-blue">
                {t.allSources}
              </a>
            </section>
          )}
        </div>
        <div className="mt-2">
          <SearchBox locale={locale} quick={false} />
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}

function KeyTile({ locale, id, data }: { locale: Locale; id: PrMetricId; data: ProfileMetric }) {
  const metric = prMetricById(id, locale);
  const t = V2_MESSAGES[locale].profile;
  return (
    <li className="card flex min-h-[132px] flex-col justify-between gap-2 p-4">
      <p className="text-[13px] leading-snug font-semibold text-ink-2">{metric.label}</p>
      <div>
        <p className="display text-[26px] leading-none font-extrabold text-ink">{figureText(metric, data, locale)}</p>
        {data.rank != null && <p className="mt-1 text-[12px] font-semibold text-ink-3 tabular">{t.rankOf(data.rank, data.of)}</p>}
      </div>
      <PeriodPill period={data.period} locale={locale} />
    </li>
  );
}

function People({ locale, view }: { locale: Locale; view: ProfileView }) {
  const t = V2_MESSAGES[locale].profile;
  const { male, female, ages } = view.people;
  const top = Math.max(...ages.map((band) => Math.max(band.male, band.female)), 1);
  const period = view.metrics.population?.period;
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
        <span className="font-semibold text-ink tabular">
          {t.female}: {integer(female, locale)}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-semibold text-ink tabular">
          {t.male}: {integer(male, locale)}
        </span>
        {period && <PeriodPill period={period} locale={locale} />}
      </div>
      <p className="mt-4 text-[13px] font-semibold text-ink-3">{t.ages}</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {ages.map((band) => (
          <li key={band.label} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12px] text-ink-3 tabular">{band.label}</span>
            <span className="sr-only">{t.agesLabel(band.label, integer(band.male, locale), integer(band.female, locale))}</span>
            <span aria-hidden="true" className="flex flex-col gap-0.5">
              <span className="block h-1.5 rounded-full bg-blue" style={{ width: `${(band.female / top) * 100}%` }} />
              <span className="block h-1.5 rounded-full bg-cyan" style={{ width: `${(band.male / top) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <p aria-hidden="true" className="mt-2 flex gap-4 text-[12px] text-ink-3">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-blue" />
          {t.female}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-cyan" />
          {t.male}
        </span>
      </p>
    </div>
  );
}

function CompareSelect({
  locale,
  selfId,
  value,
  onChange,
}: {
  locale: Locale;
  selfId: string;
  value: string;
  onChange: (slug: string) => void;
}) {
  const t = V2_MESSAGES[locale].profile.compare;
  const id = useId();
  return (
    <div className="mt-2">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink-2">
        {t.label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 h-12 w-full rounded-2xl border border-line bg-card px-3 text-[15px] font-semibold text-ink"
      >
        <option value="">{t.choose}</option>
        {DIRECTORY.filter((entry) => entry.id !== selfId).map((entry) => (
          <option key={entry.id} value={entry.slug}>
            {entry.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function Compare({
  locale,
  view,
  slug,
  onChange,
}: {
  locale: Locale;
  view: ProfileView;
  slug: string;
  onChange: (slug: string) => void;
}) {
  const t = V2_MESSAGES[locale].profile;
  const [other, setOther] = useState<ProfileView | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setOther(null);
    setFailed(false);
    if (!slug) return;
    let live = true;
    fetchProfileView({ data: slug })
      .then((value) => live && setOther(value))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [slug]);
  return (
    <section aria-labelledby="comparar" className="card p-5">
      <h2 id="comparar" className="display text-[20px] font-bold text-ink">
        {t.compare.heading}
      </h2>
      <p className="mt-1 text-[14px] text-ink-2">{t.compare.intro(view.name)}</p>
      <CompareSelect locale={locale} selfId={view.id} value={slug} onChange={onChange} />
      {slug && !other && !failed && <p className="mt-4 text-[14px] text-ink-3">{t.compare.loading}</p>}
      {failed && <p className="mt-4 text-[14px] text-ink-2">{t.loadFailed}</p>}
      {other && (
        <>
          <table className="mt-4 w-full table-fixed text-left text-[14px] [overflow-wrap:anywhere]">
            <colgroup>
              <col className="w-[44%]" />
              <col className="w-[28%]" />
              <col className="w-[28%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-line text-[12px] text-ink-3">
                <th scope="col" className="py-2 font-semibold">
                  {t.compare.measure}
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  {view.name}
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  {other.name}
                </th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.filter((id) => view.metrics[id] && other.metrics[id]).map((id) => {
                const metric = prMetricById(id, locale);
                return (
                  <tr key={id} className="border-b border-line align-top last:border-b-0">
                    <th scope="row" className="py-2.5 pr-2 font-semibold text-ink">
                      {metric.label}
                      <span className="mt-1 block">
                        <PeriodPill period={view.metrics[id]!.period} locale={locale} />
                      </span>
                    </th>
                    <td className="py-2.5 text-right font-bold text-ink tabular">{figureText(metric, view.metrics[id]!, locale)}</td>
                    <td className="py-2.5 text-right font-bold text-ink tabular">{figureText(metric, other.metrics[id]!, locale)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <a href={pagePath(locale, { kind: "profile", slug: other.slug })} className="mt-3 inline-flex min-h-11 items-center text-[14px] font-bold text-blue">
            {t.compare.open}
          </a>
        </>
      )}
    </section>
  );
}
