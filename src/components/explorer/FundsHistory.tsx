import { useId, useState } from "react";
import { FUNDS_SOURCE, dayLabel, fundsFor } from "@/data/pr/funds";
import {
  FUNDS_YEARS,
  daysFromCloseToCopy,
  fundsChange,
  fundsHistory,
  isFundsAmount,
  partialFundsYears,
  recentFundsYears,
} from "@/data/pr/funds-history";
import { DIRECTORY } from "@/data/pr/directory";
import { useLocale } from "@/i18n/context";
import { FUNDS_MESSAGES } from "@/i18n/messages/funds";
import { amountText, changeText, yearsSentence } from "./funds-history-text";

function YearSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (year: number) => void;
}) {
  const id = useId();
  const t = FUNDS_MESSAGES[useLocale()];
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[12px] font-semibold text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-h-11 rounded-xl border border-divider-2 bg-transparent px-3 text-[14px] tabular"
      >
        {FUNDS_YEARS.map((fy) => (
          <option key={fy} value={fy}>
            {t.fiscalYear(fy)}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Attributable obligations of one municipio for every fiscal year in the copy,
 * the change from year to year, a two-year comparison and, if chosen, the same
 * measure for a second municipio. Uncertain money stays in its own column.
 */
export function FundsHistory({
  id,
  initial,
}: {
  id: string;
  /** Starting selection (defaults: the last two years, no second municipio). */
  initial?: { from?: number; to?: number; other?: string };
}) {
  const locale = useLocale();
  const t = FUNDS_MESSAGES[locale];
  const h = t.history;
  const rows = fundsHistory(id);
  const name = fundsFor(id)?.name ?? "";
  const first = FUNDS_YEARS[0];
  const last = FUNDS_YEARS[FUNDS_YEARS.length - 1];
  const [from, setFrom] = useState(initial?.from ?? FUNDS_YEARS[FUNDS_YEARS.length - 2] ?? first);
  const [to, setTo] = useState(initial?.to ?? last);
  const [otherId, setOtherId] = useState(initial?.other ?? "");
  const otherSelect = useId();
  const headingId = useId();
  if (!rows) return null;

  const other = otherId ? fundsHistory(otherId) : null;
  const otherName = otherId ? (fundsFor(otherId)?.name ?? "") : "";
  const recent = recentFundsYears();
  const partial = partialFundsYears();
  const copy = dayLabel(FUNDS_SOURCE.retrievedAt, locale);
  const mark = (fy: number) => {
    if (partial.includes(fy)) return h.partialMark;
    const days = recent.includes(fy) ? daysFromCloseToCopy(fy) : null;
    return days == null ? null : h.recentMark(days);
  };
  // Bars are relative to the largest positive amount shown; the amount is always written beside them.
  const shown = [...rows, ...(other ?? [])].map((r) => r.attributable).filter(isFundsAmount);
  const max = Math.max(0, ...shown);
  const bar = (value: number | null) => (isFundsAmount(value) && value > 0 ? `${(value / max) * 100}%` : "0%");

  const result = (rowsId: string, label: string) => yearsSentence(rowsId, label, from, to, t, locale);

  return (
    <section aria-labelledby={`${headingId}-h`} className="mt-5">
      <h4 id={`${headingId}-h`} className="text-xs font-bold tracking-[0.08em] text-muted uppercase">
        {h.heading(first, last)}
      </h4>
      <p className="mt-1 text-[13px] text-muted">{h.intro(name, copy)}</p>

      {/* Scrolls sideways on narrow screens; focusable so the keyboard can scroll it too. */}
      <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={h.caption(name)}>
        <table className="w-full text-[13px]">
          <caption className="sr-only">{h.caption(name)}</caption>
          <thead>
            <tr className="border-b border-divider-2 text-left text-[12px] text-muted">
              <th scope="col" className="py-1 pr-2 font-normal">
                {h.year}
              </th>
              <th scope="col" className="py-1 pr-2 text-right font-normal">
                {h.attributable}
              </th>
              <th scope="col" className="py-1 pr-2 text-right font-normal">
                {h.change}
              </th>
              <th scope="col" className="py-1 pr-2 text-right font-normal">
                {h.uncertain}
              </th>
              {other && (
                <th scope="col" className="py-1 text-right font-normal">
                  {h.other(otherName)}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const m = mark(row.fiscalYear);
              const previous = i > 0 ? fundsChange(rows[i - 1].attributable, row.attributable) : null;
              const o = other?.[i];
              return (
                <tr key={row.fiscalYear} className="border-b border-divider-2 align-top">
                  <th scope="row" className="py-1.5 pr-2 text-left font-semibold tabular">
                    {t.fiscalYear(row.fiscalYear)}
                    {m && <span className="block text-[11px] font-normal text-muted">{m}</span>}
                  </th>
                  <td className="py-1.5 pr-2 text-right font-semibold tabular">
                    {amountText(row.attributable, t, locale)}
                    <span aria-hidden="true" className="mt-1 ml-auto block h-1.5 max-w-24 rounded-full bg-divider-2">
                      <span className="block h-1.5 rounded-full bg-blue" style={{ width: bar(row.attributable) }} />
                    </span>
                  </td>
                  <td className="py-1.5 pr-2 text-right tabular">
                    {previous ? changeText(previous, t, locale) : <span className="text-muted">{h.firstYear}</span>}
                  </td>
                  <td className="py-1.5 pr-2 text-right text-muted tabular">{amountText(row.uncertain, t, locale)}</td>
                  {other && (
                    <td className="py-1.5 text-right tabular">
                      {amountText(o?.attributable ?? null, t, locale)}
                      <span aria-hidden="true" className="mt-1 ml-auto block h-1.5 max-w-24 rounded-full bg-divider-2">
                        <span
                          className="block h-1.5 rounded-full bg-ink-2"
                          style={{ width: bar(o?.attributable ?? null) }}
                        />
                      </span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-2 flex flex-col gap-1 text-[12px] text-muted">
        {partial.map((fy) => (
          <p key={`p${fy}`}>{h.partialNote(fy, copy)}</p>
        ))}
        {recent
          .filter((fy) => !partial.includes(fy))
          .map((fy) => (
            <p key={`r${fy}`}>{h.recentNote(fy, dayLabel(`${fy}-09-30`, locale), copy, daysFromCloseToCopy(fy) ?? 0)}</p>
          ))}
        <p>{h.revisions}</p>
      </div>

      <fieldset className="mt-4">
        <legend className="text-[13px] font-semibold">{h.compareYears}</legend>
        <div className="mt-2 flex flex-wrap gap-3">
          <YearSelect label={h.from} value={from} onChange={setFrom} />
          <YearSelect label={h.to} value={to} onChange={setTo} />
        </div>
      </fieldset>

      <div className="mt-4 flex flex-col gap-1">
        <label htmlFor={otherSelect} className="text-[13px] font-semibold">
          {h.compareWith}
        </label>
        <select
          id={otherSelect}
          value={otherId}
          onChange={(e) => setOtherId(e.target.value)}
          className="min-h-11 max-w-xs rounded-xl border border-divider-2 bg-transparent px-3 text-[14px]"
        >
          <option value="">{h.compareNone}</option>
          {DIRECTORY.filter((e) => e.id !== id).map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </div>

      <div aria-live="polite" className="mt-3 flex flex-col gap-1 rounded-xl bg-chip p-3 text-[14px]">
        <p>{result(id, name)}</p>
        {other && <p>{result(otherId, otherName)}</p>}
        {from !== to && (partial.includes(from) || partial.includes(to)) && <p>{h.partialPair}</p>}
        <p className="text-[12px] text-muted">{other ? h.compareNote : h.nominal}</p>
      </div>

      <p className="mt-2 text-[12px] text-muted">
        <a href={FUNDS_SOURCE.site} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue underline">
          {h.source}
          <span className="sr-only"> {h.sourceNewTab}</span>
        </a>{" "}
        · {t.updated(dayLabel(FUNDS_SOURCE.sourceLastUpdated, locale), copy, null)}
      </p>
    </section>
  );
}
