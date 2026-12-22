/**
 * Federal obligations by federal fiscal year, from the history already in
 * data/generated/usaspending-pr.json (one whole fiscal year per value). Pure
 * and deterministic: no clock, no network.
 *
 * Only like is compared with like: one geographic state (attributable or
 * uncertain), one measure (transaction obligations), one source copy. The two
 * states are never added together, and nothing here touches outlays.
 */
import funds from "../../../data/generated/usaspending-pr.json";

type Series = (number | null)[];
type HistoryData = {
  source: { retrievedAt: string };
  history: number[];
  municipios: Record<string, { name: string; history: { attributable: Series; uncertain: Series } }>;
};
const data = funds as unknown as HistoryData;

/** The federal fiscal years the copy covers, oldest first. */
export const FUNDS_YEARS: readonly number[] = data.history;

export function isFundsYear(year: unknown): year is number {
  return typeof year === "number" && FUNDS_YEARS.includes(year);
}

export type FundsYear = {
  fiscalYear: number;
  /** Contracts performed in the municipio plus assistance to people who live there. */
  attributable: number | null;
  /** Other assistance recorded in the municipio; it may serve the whole island. */
  uncertain: number | null;
};

/** One row per fiscal year, oldest first; null for an unknown municipio. */
export function fundsHistory(id: string): FundsYear[] | null {
  const m = data.municipios[id];
  if (!m) return null;
  return FUNDS_YEARS.map((fiscalYear, i) => ({
    fiscalYear,
    attributable: m.history.attributable[i] ?? null,
    uncertain: m.history.uncertain[i] ?? null,
  }));
}

/** Why a percentage is not shown even though the amount change is. */
export type NoPercent = "zeroBase" | "negativeBase" | "negativeCurrent";

export type FundsChange =
  | { kind: "missing" }
  | { kind: "invalid" }
  | { kind: "same" }
  | { kind: "change"; amount: number; percent: number | null; noPercent: NoPercent | null };

/**
 * The amounts this module compares: whole cents, at most $1 trillion either way
 * (the copy's largest municipal amount is about $15.3 billion). Anything else
 * is refused, not rounded into a figure.
 */
export const MAX_AMOUNT = 1e12;

/**
 * An amount as an exact whole number of cents, or null if it is not one.
 *
 * A decimal such as 8.29 is stored as the nearest binary number, which is what
 * `cents / 100` gives back, so every amount written to the cent matches exactly.
 * The only slack is one rounding step of the value itself, for sums like
 * 0.1 + 0.2. It shrinks with the value, so nothing but zero is ever zero cents,
 * and it is capped at $0.000001 so it never hides a fraction near the limit.
 */
function toCents(value: number): number | null {
  if (!Number.isFinite(value) || Math.abs(value) > MAX_AMOUNT) return null;
  const cents = Math.round(value * 100);
  const slack = Math.min(Math.abs(value) * Number.EPSILON, 1e-6);
  return Math.abs(value - cents / 100) <= slack ? cents : null;
}

export function isFundsAmount(value: unknown): value is number {
  return typeof value === "number" && toCents(value) !== null;
}

/**
 * The change from `base` to `current`, both in the same series. Everything is
 * decided on the converted cents, never on the raw values, so the divisor is
 * always a positive whole number and the result is finite. A percentage is
 * given only when it means what it says: a positive base and a current value
 * that is not a net deobligation. Null is "missing"; a value outside the
 * contract of toCents is "invalid".
 */
export function fundsChange(base: number | null, current: number | null): FundsChange {
  if (base == null || current == null) return { kind: "missing" };
  const from = toCents(base);
  const to = toCents(current);
  if (from === null || to === null) return { kind: "invalid" };
  const diff = to - from;
  if (diff === 0) return { kind: "same" };
  const amount = diff / 100;
  const noPercent: NoPercent | null =
    from < 0 ? "negativeBase" : from === 0 ? "zeroBase" : to < 0 ? "negativeCurrent" : null;
  const percent = noPercent ? null : Math.round((diff / from) * 1000) / 10;
  return { kind: "change", amount, percent, noPercent };
}

export type YearsComparison = {
  from: FundsYear;
  to: FundsYear;
  attributable: FundsChange;
  uncertain: FundsChange;
};

/** Two fiscal years of one municipio; null if the municipio or either year is not in the copy. */
export function fundsYearsChange(id: string, from: number, to: number): YearsComparison | null {
  const rows = fundsHistory(id);
  if (!rows || !isFundsYear(from) || !isFundsYear(to)) return null;
  const a = rows.find((r) => r.fiscalYear === from)!;
  const b = rows.find((r) => r.fiscalYear === to)!;
  return {
    from: a,
    to: b,
    attributable: fundsChange(a.attributable, b.attributable),
    uncertain: fundsChange(a.uncertain, b.uncertain),
  };
}

/** Days after a fiscal year's end (30 Sep) within which a copy counts as recent. */
export const RECENT_COPY_DAYS = 120;

/**
 * Fiscal years that had closed only shortly before the copy was taken.
 * Agencies keep reporting after the year ends, so these are the most likely to
 * change. Worked from the copy's own dates, never from today's date.
 */
export function recentFundsYears(retrievedAt: string = data.source.retrievedAt): number[] {
  const copy = Date.parse(retrievedAt);
  return FUNDS_YEARS.filter((fy) => {
    const end = Date.parse(`${fy}-09-30T23:59:59.999Z`);
    return copy > end && copy - end <= RECENT_COPY_DAYS * 86_400_000;
  });
}

/**
 * Calendar days from a fiscal year's close (30 Sep) to the day the copy was
 * taken, both as UTC dates; null if the year had not closed by then.
 */
export function daysFromCloseToCopy(fy: number, retrievedAt: string = data.source.retrievedAt): number | null {
  const days = (Date.parse(retrievedAt.slice(0, 10)) - Date.parse(`${fy}-09-30`)) / 86_400_000;
  return days > 0 ? Math.round(days) : null;
}

/**
 * Fiscal years that had not ended when the copy was taken. The generator only
 * accepts closed years, so this is empty today; if it ever is not, those years
 * are labelled partial and never compared as if they were whole.
 */
export function partialFundsYears(retrievedAt: string = data.source.retrievedAt): number[] {
  const copy = Date.parse(retrievedAt);
  return FUNDS_YEARS.filter((fy) => copy <= Date.parse(`${fy}-09-30T23:59:59.999Z`));
}
