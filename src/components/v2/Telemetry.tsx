import { ChevronDown } from "lucide-react";
import { Suspense, lazy, useEffect, useId, useState } from "react";
import { ageWords, freshness as freshnessOf, type Freshness } from "@/data/pr/currentModel";
import { BUILT_IN_STATUS, type BuiltInSource } from "@/data/pr/live-built-in";
import { LIVE_ROUTES, readLiveRoute } from "@/data/pr/liveData";
import type { Locale } from "@/i18n/locale";
import { NOW_MESSAGES } from "@/i18n/messages/now";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { COAST_MESSAGES } from "@/i18n/messages/coast";
import { pagePath } from "@/lib/seo";
import { checkLive, isLiveStatus, useNow } from "./live";

// Earthquake and water details (their maps and tables) load only when opened.
const LiveDetails = lazy(() => import("./LiveDetails"));
const CoastSection = lazy(() => import("./CoastSection"));

type Key = "nws" | "earthquakes" | "water" | "coast";
type Status = { retrievedAt: string | null; sources: Record<Key, BuiltInSource> };

const BUILT_IN: Status = { retrievedAt: null, sources: BUILT_IN_STATUS };

/** Newest source time in a status record (so a fresher status replaces the built-in one). */
const newest = (sources: Record<Key, BuiltInSource>) =>
  Object.values(sources)
    .map((s) => s.retrievedAt)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1) ?? null;

const DOT: Record<Freshness, string> = {
  CURRENT: "bg-emerald live-dot",
  AGING: "bg-amber",
  STALE: "border-2 border-ink-3 bg-transparent",
  UNAVAILABLE: "bg-transparent",
};
const MARK: Record<Freshness, string> = { CURRENT: "●", AGING: "◐", STALE: "○", UNAVAILABLE: "×" };

/**
 * NWS, earthquakes and water as three compact pills: a dot and a word for how
 * recent each saved copy is, and its exact age. One small request
 * (/live/status.json); until it answers (or times out) each pill says it is
 * checking, then the built-in copies are judged by the same rules.
 */
export function Telemetry({ locale }: { locale: Locale }) {
  const now = useNow();
  const [status, setStatus] = useState<{ value: Status; settled: boolean }>({ value: BUILT_IN, settled: false });

  useEffect(
    () =>
      checkLive<Status>(
        BUILT_IN,
        async (signal) => {
          const raw = await readLiveRoute(LIVE_ROUTES.status, isLiveStatus, signal);
          return raw ? { retrievedAt: newest(raw.sources), sources: raw.sources } : null;
        },
        (value) => setStatus({ value, settled: true }),
      ),
    [],
  );

  return <TelemetryView locale={locale} now={now} sources={status.value.sources} settled={status.settled} />;
}

/** The three pills for one known state: checking until settled, then each copy judged by its own thresholds. */
export function TelemetryView({
  locale,
  now,
  sources,
  settled,
}: {
  locale: Locale;
  now: Date | null;
  sources: Record<Key, BuiltInSource>;
  settled: boolean;
}) {
  const t = V2_MESSAGES[locale].live;
  const words = NOW_MESSAGES[locale].status;
  const [open, setOpen] = useState<Key | null>(null);
  const id = useId();
  const pills: [Key, string][] = [
    ["nws", t.nws],
    ["earthquakes", t.quakes],
    ["water", t.water],
    ["coast", t.coast],
  ];

  return (
    <section aria-label={t.region} className="flex flex-col gap-2">
      <ul className="grid grid-cols-2 gap-2">
        {pills.map(([key, name]) => {
          const source = sources[key];
          const state = settled && now ? freshnessOf(source.retrievedAt, now, source.freshness) : null;
          const age = state && source.retrievedAt && now ? ageWords(source.retrievedAt, now, locale) : null;
          const detail = key !== "nws";
          const body = (
            <>
              <span
                aria-hidden="true"
                className={`inline-flex size-2.5 shrink-0 items-center justify-center rounded-full text-[10px] leading-none ${state ? DOT[state] : "bg-line"}`}
              >
                {state === "UNAVAILABLE" ? "×" : ""}
              </span>
              <span className="font-bold text-ink">{name}</span>
              <span className="text-ink-3">
                <span className="sr-only">{state ? MARK[state] : ""}</span>
                {state ? words.freshness[state] : words.checking}
                {age ? ` · ${age}` : ""}
              </span>
            </>
          );
          return (
            <li key={key} className="min-w-0">
              {detail ? (
                <button
                  type="button"
                  aria-expanded={open === key}
                  aria-controls={`${id}-${key}`}
                  onClick={() => setOpen(open === key ? null : key)}
                  className="flex h-full min-h-11 w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-2xl border border-card-line bg-card px-3 py-1.5 text-left text-[13px] shadow-[var(--shadow-card)]"
                >
                  {body}
                  <ChevronDown className={`ml-auto size-3.5 shrink-0 text-ink-3 ${open === key ? "rotate-180" : ""}`} aria-hidden="true" />
                  <span className="sr-only">{open === key ? t.hide : t.details}</span>
                </button>
              ) : (
                <a
                  href="#alertas"
                  className="flex h-full min-h-11 w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-2xl border border-card-line bg-card px-3 py-1.5 text-left text-[13px] shadow-[var(--shadow-card)]"
                >
                  {body}
                </a>
              )}
            </li>
          );
        })}
      </ul>
      {(["earthquakes", "water", "coast"] as const).map((key) => (
        <div key={key} id={`${id}-${key}`} hidden={open !== key}>
          {open === key && (
            <div className="card px-4 py-2">
              <Suspense fallback={<p className="py-3 text-[14px] text-ink-3">{t.loading}</p>}>
                {key === "coast" ? <CoastSection /> : <LiveDetails which={key} />}
              </Suspense>
            </div>
          )}
        </div>
      ))}
      <p className="px-1 text-[12.5px] text-ink-3">
        <a
          href={`${pagePath(locale, { kind: "sources" })}#no-mostramos`}
          className="inline-flex min-h-8 items-center underline decoration-line underline-offset-2 hover:text-ink"
        >
          {COAST_MESSAGES[locale].notCarried}
        </a>
      </p>
    </section>
  );
}
