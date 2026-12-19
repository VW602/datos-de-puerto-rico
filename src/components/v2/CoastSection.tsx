import { useEffect, useState } from "react";
import { ageWords, canSpeakForNow, prTime } from "@/data/pr/currentModel";
import {
  coastFreshness,
  loadCoast,
  nextTides,
  readingState,
  reportingStations,
  silentStations,
  type CoastSnapshot,
  type Tide,
} from "@/data/pr/coast";
import { useLocale } from "@/i18n/context";
import { COAST_MESSAGES } from "@/i18n/messages/coast";

/** Time of day in Puerto Rico, for tide predictions (the date is added when it is not today). */
function tideTime(tide: Tide, now: Date, locale: "es" | "en"): string {
  const tz = "America/Puerto_Rico";
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: tz });
  const at = new Date(tide.at);
  const time = at
    .toLocaleTimeString(locale === "en" ? "en-US" : "es-PR", { timeZone: tz, hour: "numeric", minute: "2-digit" })
    .replace(/\u202f|\u00a0/g, " ");
  if (day(at) === day(now)) return `${time} AST`;
  const date = at.toLocaleDateString(locale === "en" ? "en-US" : "es-PR", {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return `${date}, ${time} AST`;
}

/** "Mar ahora" / "Coast now": loaded only when the reader opens the coast pill. */
export default function CoastSection() {
  const locale = useLocale();
  const t = COAST_MESSAGES[locale];
  const [coast, setCoast] = useState<CoastSnapshot | null | "error">(null);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    let live = true;
    loadCoast()
      .then((s) => live && setCoast(s))
      .catch(() => live && setCoast("error"));
    setNow(new Date());
    return () => {
      live = false;
    };
  }, []);

  const s = coast && coast !== "error" ? coast : null;
  const state = s && now ? coastFreshness(s, now) : null;
  const reporting = s ? reportingStations(s) : [];
  const silent = s ? silentStations(s) : [];
  const clock = now ?? (s?.retrievedAt ? new Date(s.retrievedAt) : null);

  return (
    <section aria-labelledby="mar-ahora" className="py-3">
      <h3 id="mar-ahora" className="display text-[20px] font-bold text-ink">
        {t.title}
      </h3>
      <p className="mt-1 max-w-[72ch] text-[14px] text-ink-2">{t.intro}</p>
      {coast === null && <p className="mt-2 text-[14px] text-ink-3">{t.loading}</p>}
      {coast === "error" && (
        <p className="mt-2 text-[14px] font-semibold text-error" role="status">
          {t.loadFailed}
        </p>
      )}
      {s && !s.retrievedAt && <p className="mt-2 text-[14px] text-ink-2">{t.noCopy}</p>}
      {s && s.retrievedAt && !now && <p className="mt-2 text-[14px] text-ink-3">{t.checking}</p>}
      {s && s.retrievedAt && state && !canSpeakForNow(state) && (
        <p className="mt-2 text-[14px] font-semibold text-error" role="status">
          {t.unconfirmed}
          {t.perLastCopy(prTime(s.retrievedAt, true, locale))}
        </p>
      )}

      {s && s.retrievedAt && clock && (
        <>
          <ul className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {reporting.map((st) => {
              const wl = st.waterLevel!;
              const rs = now ? readingState(wl.observedAt, now, s.readingFreshness) : null;
              const tides = nextTides(st.tides, clock);
              const tide = (x: Tide | null) => (x ? t.tideValue(tideTime(x, clock, locale), x.valueText) : t.noTide);
              return (
                <li key={st.id} className="rounded-2xl border border-card-line bg-app p-4">
                  <p className="text-[15px] font-bold text-ink">
                    <a href={st.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      <span lang="en">{st.name}</span>
                    </a>
                  </p>
                  <p className="mt-2 text-[12px] font-semibold tracking-[0.06em] text-ink-3 uppercase">{t.level}</p>
                  <p className="tabular text-[24px] leading-tight font-extrabold text-ink">
                    {t.feet(wl.valueText)}
                    {wl.quality === "provisional" && (
                      <span className="ml-2 inline-block rounded-full bg-chip px-2 py-0.5 align-middle text-[11px] font-bold text-ink-2">
                        {t.provisional}
                      </span>
                    )}
                    {wl.quality === "verified" && (
                      <span className="ml-2 inline-block rounded-full bg-chip px-2 py-0.5 align-middle text-[11px] font-bold text-ink-2">
                        {t.verified}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-[13px] text-ink-2">
                    {t.observed(prTime(wl.observedAt, true, locale))}
                    {rs ? ` · ${t.readingState[rs]}` : ""}
                    {now ? ` · ${ageWords(wl.observedAt, now, locale)}` : ""}
                  </p>
                  <dl className="mt-3 grid gap-1 text-[13px]">
                    <div>
                      <dt className="font-semibold text-ink">{t.nextHigh}</dt>
                      <dd className="tabular text-ink-2">{tide(tides.high)}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-ink">{t.nextLow}</dt>
                      <dd className="tabular text-ink-2">{tide(tides.low)}</dd>
                    </div>
                  </dl>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 max-w-[72ch] text-[12px] text-ink-3">{t.tideNote}</p>

          {s.data.weather.map((w) => (
            <div key={w.stationId} className="mt-3 rounded-2xl border border-card-line bg-app p-4">
              <p className="text-[15px] font-bold text-ink">{t.weatherTitle}</p>
              <dl className="mt-2 grid gap-x-4 gap-y-1 text-[13px] sm:grid-cols-[12rem_minmax(0,1fr)]">
                <dt className="font-semibold text-ink-3">{t.airTemp}</dt>
                <dd className="tabular text-ink">{w.airTemperatureF ? t.fahrenheit(w.airTemperatureF.valueText) : t.noReading}</dd>
                <dt className="font-semibold text-ink-3">{t.waterTemp}</dt>
                <dd className="tabular text-ink">{w.waterTemperatureF ? t.fahrenheit(w.waterTemperatureF.valueText) : t.noReading}</dd>
                <dt className="font-semibold text-ink-3">{t.wind}</dt>
                <dd className="tabular text-ink">
                  {w.wind && w.wind.speedText
                    ? `${t.windValue(w.wind.speedText, w.wind.directionCardinal ?? "")}${w.wind.gustText ? `, ${t.gust(w.wind.gustText)}` : ""}`
                    : t.noReading}
                </dd>
                <dt className="font-semibold text-ink-3">{t.pressure}</dt>
                <dd className="tabular text-ink">{w.airPressureMb ? t.millibars(w.airPressureMb.valueText) : t.noReading}</dd>
              </dl>
              {(w.airTemperatureF ?? w.wind) && (
                <p className="mt-1 text-[12px] text-ink-3">
                  {t.observed(prTime((w.airTemperatureF ?? w.wind)!.observedAt, true, locale))}
                </p>
              )}
            </div>
          ))}

          {silent.length > 0 && (
            <p className="mt-3 max-w-[72ch] text-[13px] text-ink-2">
              {t.silent(silent.length)} <span lang="en">{silent.map((x) => x.name).join(", ")}</span>.
            </p>
          )}

          <p className="mt-3 max-w-[72ch] text-[12px] text-ink-3">
            {t.retrieved(prTime(s.retrievedAt, false, locale))}
            {!s.lastAttempt.ok && t.lastAttemptFailed(prTime(s.lastAttempt.at, true, locale))} {t.source}{" "}
            <a href={s.source.web} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue">
              tidesandcurrents.noaa.gov
            </a>
          </p>
        </>
      )}
    </section>
  );
}
