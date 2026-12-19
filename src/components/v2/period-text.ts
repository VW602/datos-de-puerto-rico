import type { Period } from "@/data/pr/views";
import { LOCALE_INFO, type Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";

/** "2026-08" → "Agosto 2026" / "August 2026": the BLS reference month, capitalized, no "de". */
export function monthTitle(key: string, locale: Locale): string {
  const [year, month] = key.split("-").map(Number);
  const name = new Intl.DateTimeFormat(LOCALE_INFO[locale].intl, { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 15)),
  );
  return `${name.charAt(0).toLocaleUpperCase(LOCALE_INFO[locale].intl)}${name.slice(1)} ${year}`;
}

/** The compact pill text: "ACS 2020–2024", "Agosto 2026 · BLS (preliminar)". */
export function periodText(period: Period, locale: Locale): string {
  const t = V2_MESSAGES[locale].period;
  switch (period.kind) {
    case "acs":
      return t.acs(period.years);
    case "bls":
      return t.bls(monthTitle(period.month, locale), period.preliminary);
    case "fars":
      return t.fars(period.years);
    case "brfss":
      return t.brfss(period.year);
    case "usaspending":
      return t.usaspending(period.fy);
    case "fema":
      return t.fema;
    default:
      return period.text;
  }
}

/** The same period spelled out, for screen readers and tooltips. */
export function periodLong(period: Period, locale: Locale): string {
  const t = V2_MESSAGES[locale].period;
  switch (period.kind) {
    case "acs":
      return t.acsLong(period.years);
    case "bls":
      return t.blsLong(monthTitle(period.month, locale), period.preliminary);
    case "fars":
      return t.farsLong(period.years);
    case "brfss":
      return t.brfssLong(period.year);
    case "usaspending":
      return t.usaspendingLong(period.fy);
    case "fema":
      return t.femaLong;
    default:
      return period.text;
  }
}
