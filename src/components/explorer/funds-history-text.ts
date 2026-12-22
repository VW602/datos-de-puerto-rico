/** Wording for federal obligations by fiscal year: amounts and changes, in the reader's language. */
import { fundsYearsChange, isFundsAmount, type FundsChange } from "@/data/pr/funds-history";
import { money as formatMoney } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";
import type { FUNDS_MESSAGES } from "@/i18n/messages/funds";

type T = (typeof FUNDS_MESSAGES)["es"];

/**
 * Money for this view. Below $1 (but not zero) it keeps the cents, so a real
 * amount like $0.40 never reads as $0; otherwise the site's usual format.
 */
function moneyText(value: number, locale: Locale): string {
  const abs = Math.abs(value);
  if (abs > 0 && abs < 1) return `${value < 0 ? "−" : ""}$${abs.toFixed(2)}`;
  return formatMoney(value, locale);
}

/**
 * "−$1.2 millones · desobligación neta"; for null, "data not available" (the
 * source does not establish that there were no records).
 */
export function amountText(value: number | null, t: T, locale: Locale): string {
  if (value == null) return t.history.unavailable;
  if (!isFundsAmount(value)) return t.history.invalid;
  return value < 0 ? `${moneyText(value, locale)} · ${t.netDeobligation}` : moneyText(value, locale);
}

/** "+$8.7 millones (+15.3%)", "−$53,522 (sin %: …)", "Sin cambio", "Sin dato para comparar" or the out-of-range wording. */
export function changeText(change: FundsChange, t: T, locale: Locale): string {
  const h = t.history;
  if (change.kind === "missing") return h.missing;
  if (change.kind === "invalid") return h.invalid;
  if (change.kind === "same") return h.same;
  const amount = `${change.amount > 0 ? "+" : ""}${moneyText(change.amount, locale)}`;
  // A real change that rounds to 0.0% is written as "less than 0.1%"; the amount carries the sign.
  const sign = change.amount > 0 ? "+" : "−";
  const percent =
    change.percent == null
      ? h.noPercent[change.noPercent!]
      : change.percent === 0
        ? h.tinyPercent
        : `${sign}${Math.abs(change.percent).toFixed(1)}%`;
  return `${amount} (${percent})`;
}

/** The sentence form, with the direction in words and the amount without its sign: "sube $8.7 millones (+15.3%)". */
export function changeSentence(change: FundsChange, t: T, locale: Locale): string {
  if (change.kind !== "change") return changeText(change, t, locale).toLowerCase();
  const words = change.amount > 0 ? t.history.up : t.history.down;
  const percent = changeText(change, t, locale).replace(/^[^(]*/, "");
  return `${words} ${moneyText(Math.abs(change.amount), locale)} ${percent}`;
}

/** The two-year comparison as one sentence, or why it cannot be made. */
export function yearsSentence(id: string, name: string, from: number, to: number, t: T, locale: Locale): string {
  const h = t.history;
  if (from === to) return h.sameYear;
  const c = fundsYearsChange(id, from, to);
  if (!c || c.attributable.kind === "missing") return h.yearsMissing(name, from, to);
  if (c.attributable.kind === "invalid") return h.yearsInvalid(name, from, to);
  return h.yearsResult(
    name,
    from,
    to,
    amountText(c.from.attributable, t, locale),
    amountText(c.to.attributable, t, locale),
    changeSentence(c.attributable, t, locale),
  );
}
