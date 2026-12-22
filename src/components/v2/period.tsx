import type { Period } from "@/data/pr/views";
import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { periodLong, periodText } from "./period-text";

/**
 * Compact mono pill beside a figure, with the full period for assistive technology.
 * On phones a long period ("Agosto 2026 · BLS (preliminar)") wraps inside its card
 * instead of widening the page; from 640px up it stays on one line.
 */
export function PeriodPill({
  period,
  locale,
  tone = "light",
}: {
  period: Period;
  locale: Locale;
  tone?: "light" | "dark";
}) {
  return (
    <span
      title={periodLong(period, locale)}
      className={`pill-mono inline-flex max-w-full items-center rounded-2xl px-2 py-1 wrap-anywhere sm:whitespace-nowrap ${tone === "dark" ? "bg-white/10 text-on-dark-2" : "bg-chip text-ink-2"}`}
    >
      <span aria-hidden="true">{periodText(period, locale)}</span>
      <span className="sr-only">{periodLong(period, locale)}</span>
    </span>
  );
}

/**
 * One calm note at the end of a group whose figures come from different
 * Census vintages; null when every Census figure in it shares one period.
 */
export function MixedPeriodsNote({ periods, locale }: { periods: Period[]; locale: Locale }) {
  const acs = [...new Set(periods.filter((p) => p.kind === "acs").map((p) => periodText(p, locale)))].sort();
  if (acs.length < 2) return null;
  const t = V2_MESSAGES[locale].period;
  return <p className="mt-3 text-[13px] text-ink-3">{t.mixed(acs.join(t.and))}</p>;
}
