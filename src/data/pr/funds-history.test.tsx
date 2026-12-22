import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import funds from "../../../data/generated/usaspending-pr.json";
import { FundsMunicipio } from "@/components/explorer/FundsDetail";
import { FundsHistory } from "@/components/explorer/FundsHistory";
import { amountText, changeText, yearsSentence } from "@/components/explorer/funds-history-text";
import { LocaleProvider } from "@/i18n/context";
import { money } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";
import { FUNDS_MESSAGES } from "@/i18n/messages/funds";
import { DIRECTORY } from "./directory";
import { GEO_STATE_ORDER, fundsFor } from "./funds";
import {
  FUNDS_YEARS,
  MAX_AMOUNT,
  RECENT_COPY_DAYS,
  daysFromCloseToCopy,
  fundsChange,
  fundsHistory,
  fundsYearsChange,
  isFundsAmount,
  isFundsYear,
  partialFundsYears,
  recentFundsYears,
} from "./funds-history";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

type Raw = {
  source: { retrievedAt: string; site: string };
  history: number[];
  island: { history: { fiscalYear: number; states: Record<string, number> }[] };
  municipios: Record<
    string,
    { name: string; attributable: number | null; uncertain: number; history: { attributable: (number | null)[]; uncertain: (number | null)[] } }
  >;
};
const raw = funds as unknown as Raw;
const idOf = (name: string) => DIRECTORY.find((e) => e.name === name)!.id;
const render = (locale: Locale, node: React.ReactNode) =>
  renderToStaticMarkup(<LocaleProvider locale={locale}>{node}</LocaleProvider>);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const ES = FUNDS_MESSAGES.es;
const EN = FUNDS_MESSAGES.en;

describe("fiscal years in the copy", () => {
  it("five whole federal fiscal years, FY2022–FY2026, oldest first", () => {
    expect(FUNDS_YEARS).toEqual([2022, 2023, 2024, 2025, 2026]);
    expect(FUNDS_YEARS).toEqual(raw.history);
  });

  it("only those years are valid selections", () => {
    for (const fy of FUNDS_YEARS) expect(isFundsYear(fy), String(fy)).toBe(true);
    for (const bad of [2021, 2027, 2026.5, Number.NaN, "2026", null, undefined])
      expect(isFundsYear(bad), String(bad)).toBe(false);
    expect(fundsYearsChange(idOf("Adjuntas"), 2021, 2026)).toBeNull();
    expect(fundsYearsChange(idOf("Adjuntas"), 2022, 2027)).toBeNull();
  });

  it("FY2026 is marked recent from the copy's own dates; nothing is partial", () => {
    expect(raw.source.retrievedAt.slice(0, 10)).toBe("2026-10-07");
    expect(recentFundsYears()).toEqual([2026]);
    expect(partialFundsYears()).toEqual([]);
  });

  it("a copy taken before a year ends makes that year partial, never recent or whole", () => {
    expect(partialFundsYears("2026-07-01T00:00:00Z")).toEqual([2026]);
    expect(recentFundsYears("2026-07-01T00:00:00Z")).toEqual([]);
    // On the last day of the year it is still partial.
    expect(partialFundsYears("2026-09-30T12:00:00Z")).toEqual([2026]);
    // Long after the close it is neither.
    expect(recentFundsYears("2027-06-01T00:00:00Z")).toEqual([]);
    expect(partialFundsYears("2027-06-01T00:00:00Z")).toEqual([]);
    expect(RECENT_COPY_DAYS).toBe(120);
  });
});

describe("history of all 78 municipios matches the generated dataset", () => {
  it("every directory id has five rows equal to the JSON; unknown ids have none", () => {
    expect(DIRECTORY).toHaveLength(78);
    expect(Object.keys(raw.municipios).sort()).toEqual(DIRECTORY.map((e) => e.id).sort());
    for (const { id, name } of DIRECTORY) {
      const rows = fundsHistory(id)!;
      expect(rows, name).toHaveLength(5);
      rows.forEach((row, i) => {
        expect(row.fiscalYear).toBe(raw.history[i]);
        expect(row.attributable, `${name} ${row.fiscalYear}`).toBe(raw.municipios[id].history.attributable[i]);
        expect(row.uncertain, `${name} ${row.fiscalYear}`).toBe(raw.municipios[id].history.uncertain[i]);
      });
    }
    for (const bad of ["", "72000", "72999", "hatillo", "72065 "]) expect(fundsHistory(bad), bad).toBeNull();
  });

  it("the latest year equals the FY2026 detail the profile already shows", () => {
    for (const { id, name } of DIRECTORY) {
      const latest = fundsHistory(id)!.at(-1)!;
      expect(latest.attributable, name).toBe(fundsFor(id)!.attributable);
      expect(latest.uncertain, name).toBe(fundsFor(id)!.uncertain);
    }
  });

  it("each year, the 78 municipios add up to the island's attributable and uncertain states: no money moved between states", () => {
    FUNDS_YEARS.forEach((fy, i) => {
      const states = raw.island.history[i].states;
      expect(raw.island.history[i].fiscalYear).toBe(fy);
      const sum = (key: "attributable" | "uncertain") =>
        DIRECTORY.reduce((total, { id }) => total + (fundsHistory(id)![i][key] ?? 0), 0);
      expect(Math.abs(sum("attributable") - states.MUNICIPIO_ATTRIBUTABLE)).toBeLessThan(0.5);
      expect(Math.abs(sum("uncertain") - states.MUNICIPIO_UNCERTAIN)).toBeLessThan(0.5);
    });
  });
});

describe("changes and percentages", () => {
  it("null or non-finite values give no change, never a $0 change", () => {
    expect(fundsChange(null, 100)).toEqual({ kind: "missing" });
    expect(fundsChange(100, null)).toEqual({ kind: "missing" });
    expect(fundsChange(null, null)).toEqual({ kind: "missing" });
    // Non-finite numbers are not missing data: they are outside the amount contract (F-02).
    expect(fundsChange(Number.NaN, 1)).toEqual({ kind: "invalid" });
    expect(fundsChange(1, Number.POSITIVE_INFINITY)).toEqual({ kind: "invalid" });
  });

  it("equal values (to the cent) are no change", () => {
    expect(fundsChange(0, 0)).toEqual({ kind: "same" });
    expect(fundsChange(0.1 + 0.2, 0.3)).toEqual({ kind: "same" });
    expect(fundsChange(-5, -5)).toEqual({ kind: "same" });
  });

  it("a percentage only from a positive base to a non-negative value", () => {
    expect(fundsChange(100, 150)).toEqual({ kind: "change", amount: 50, percent: 50, noPercent: null });
    expect(fundsChange(3, 1)).toEqual({ kind: "change", amount: -2, percent: -66.7, noPercent: null });
    expect(fundsChange(100, 0)).toEqual({ kind: "change", amount: -100, percent: -100, noPercent: null });
    expect(fundsChange(0, 100)).toEqual({ kind: "change", amount: 100, percent: null, noPercent: "zeroBase" });
    expect(fundsChange(-50, 100)).toEqual({ kind: "change", amount: 150, percent: null, noPercent: "negativeBase" });
    expect(fundsChange(-50, -10)).toEqual({ kind: "change", amount: 40, percent: null, noPercent: "negativeBase" });
    expect(fundsChange(100, -20)).toEqual({ kind: "change", amount: -120, percent: null, noPercent: "negativeCurrent" });
  });

  it("a real change that rounds to 0.0% says less than 0.1% (Ponce FY2025 → FY2026)", () => {
    const c = fundsYearsChange(idOf("Ponce"), 2025, 2026)!.attributable;
    expect(c).toMatchObject({ kind: "change", amount: -125001.92 });
    expect(changeText(c, ES, "es")).toBe("−$125,002 (menos de 0.1%)");
    expect(changeText(c, EN, "en")).toBe("−$125,002 (less than 0.1%)");
    expect(changeText(fundsChange(1e9, 1e9 + 1), EN, "en")).toBe("+$1 (less than 0.1%)");
  });

  it("amounts are exact to the cent", () => {
    const c = fundsChange(56754431.66, 65439787.89);
    expect(c).toEqual({ kind: "change", amount: 8685356.23, percent: 15.3, noPercent: null });
  });

  it("wording of each case, in both languages", () => {
    expect(changeText(fundsChange(100, 150), ES, "es")).toBe("+$50 (+50.0%)");
    expect(changeText(fundsChange(3e6, 1e6), EN, "en")).toBe("−$2.0 million (−66.7%)");
    expect(changeText(fundsChange(0, 100), ES, "es")).toBe("+$100 (sin %: el año base es $0)");
    expect(changeText(fundsChange(-50, 100), EN, "en")).toBe("+$150 (no %: the base year is a net deobligation)");
    expect(changeText(fundsChange(100, -20), ES, "es")).toBe("−$120 (sin %: el año final es una desobligación neta)");
    expect(changeText(fundsChange(5, 5), EN, "en")).toBe("No change");
    expect(changeText(fundsChange(null, 5), ES, "es")).toBe("Sin dato para comparar");
    // Null means the copy has no figure, not that there were no records (F-03).
    expect(amountText(null, ES, "es")).toBe("Dato no disponible");
    expect(amountText(null, EN, "en")).toBe("Data not available");
    expect(amountText(0, ES, "es")).toBe("$0");
    expect(amountText(-53521.81, EN, "en")).toBe("−$53,522 · net deobligation");
  });
});

describe("representative municipios", () => {
  const h = (name: string) => raw.municipios[idOf(name)].history;

  it("Adjuntas: FY2025 → FY2026, the default comparison", () => {
    const [a, b] = [h("Adjuntas").attributable[3]!, h("Adjuntas").attributable[4]!];
    const c = fundsYearsChange(idOf("Adjuntas"), 2025, 2026)!;
    expect(c.attributable).toEqual(fundsChange(a, b));
    expect(yearsSentence(idOf("Adjuntas"), "Adjuntas", 2025, 2026, ES, "es")).toBe(
      "De AF 2025 a AF 2026, lo atribuible a Adjuntas pasó de $58.9 millones a $65.4 millones: sube $6.5 millones (+11.0%).",
    );
  });

  it("Guaynabo: a large rise is shown as computed, from the same series", () => {
    const [a, b] = [h("Guaynabo").attributable[3]!, h("Guaynabo").attributable[4]!];
    const c = fundsYearsChange(idOf("Guaynabo"), 2025, 2026)!.attributable;
    expect(c.kind === "change" && c.percent).toBe(Math.round(((b - a) / a) * 1000) / 10);
    expect(c.kind === "change" && c.percent).toBeGreaterThan(200);
  });

  it("Morovis: a fall reads as a fall, with a negative percentage", () => {
    const c = fundsYearsChange(idOf("Morovis"), 2025, 2026)!.attributable;
    expect(c.kind).toBe("change");
    expect(c.kind === "change" && c.amount).toBeLessThan(0);
    expect(yearsSentence(idOf("Morovis"), "Morovis", 2025, 2026, EN, "en")).toMatch(/: down \$[\d.]+ million \(−\d+\.\d%\)\.$/);
  });

  it("San Juan: the comparison works backwards too (FY2023 → FY2022)", () => {
    const c = fundsYearsChange(idOf("San Juan"), 2023, 2022)!;
    expect(c.from.fiscalYear).toBe(2023);
    expect(c.attributable).toEqual(fundsChange(h("San Juan").attributable[1], h("San Juan").attributable[0]));
  });

  it("Maunabo FY2023 and Rincón FY2024: negative uncertain amounts keep their sign", () => {
    expect(h("Maunabo").uncertain[1]).toBe(-53521.81);
    expect(h("Rincón").uncertain[2]).toBe(-596682.55);
    const html = render("es", <FundsHistory id={idOf("Maunabo")} />);
    expect(html).toContain("−$53,522 · desobligación neta");
    expect(render("en", <FundsHistory id={idOf("Rincón")} />)).toContain("−$596,683 · net deobligation");
    // The uncertain change is a negative base: no percentage.
    expect(fundsYearsChange(idOf("Maunabo"), 2023, 2024)!.uncertain).toMatchObject({ noPercent: "negativeBase" });
  });

  it("Culebra FY2025 and Las Marías FY2026: a true $0 shows as $0, not as missing", () => {
    expect(h("Culebra").uncertain[3]).toBe(0);
    expect(h("Las Marías").uncertain[4]).toBe(0);
    const row = (html: string, fy: number) => text(html).split(`AF ${fy}`)[1].split("AF ")[0];
    expect(row(render("es", <FundsHistory id={idOf("Culebra")} />), 2025)).toContain("$0");
    expect(row(render("es", <FundsHistory id={idOf("Las Marías")} />), 2026)).toContain("$0");
    expect(render("es", <FundsHistory id={idOf("Culebra")} />)).not.toContain("Dato no disponible");
    expect(fundsYearsChange(idOf("Culebra"), 2025, 2026)!.uncertain).toMatchObject({ noPercent: "zeroBase" });
  });
});

describe("the history table and controls", () => {
  for (const locale of ["es", "en"] as const) {
    const t = FUNDS_MESSAGES[locale];
    const fy = t.fiscalYear;

    it(`${locale}: every year and amount is the dataset value, written out`, () => {
      for (const name of ["Adjuntas", "San Juan", "Vieques"]) {
        const id = idOf(name);
        const html = render(locale, <FundsHistory id={id} />);
        expect(html).toContain(`<caption class="sr-only">${t.history.caption(name)}</caption>`);
        expect((html.match(/<th scope="row"/g) ?? []).length).toBe(5);
        raw.municipios[id].history.attributable.forEach((v, i) => {
          expect(html, `${name} ${raw.history[i]}`).toContain(amountText(v, t, locale));
          expect(html).toContain(fy(raw.history[i]));
        });
        raw.municipios[id].history.uncertain.forEach((v) => expect(html).toContain(amountText(v, t, locale)));
        expect(html).toContain(t.history.firstYear);
        expect(html).toContain(t.history.recentMark(7));
        expect(html).toContain(t.history.revisions);
        // The table's scroll area can be reached and scrolled with the keyboard.
        expect(html).toMatch(/<div class="mt-2 overflow-x-auto" tabindex="0" role="region" aria-label="[^"]+">/);
        // Bars are decoration; the figures are text.
        expect(html).toMatch(/<span aria-hidden="true"[^>]*><span class="block h-1.5 rounded-full bg-blue" style="width:/);
      }
    });

    it(`${locale}: the year selects offer exactly the five years, with labels`, () => {
      const html = render(locale, <FundsHistory id={idOf("Ponce")} />);
      const options = [...html.matchAll(/<option value="(\d{4})"/g)].map((m) => Number(m[1]));
      expect(options).toEqual([...FUNDS_YEARS, ...FUNDS_YEARS]);
      expect(html).toContain(`<legend class="text-[13px] font-semibold">${t.history.compareYears}</legend>`);
      for (const label of [t.history.from, t.history.to, t.history.compareWith])
        expect(html).toMatch(new RegExp(`<label for="[^"]+"[^>]*>${label}</label>`));
      expect(html).toContain('aria-live="polite"');
    });

    it(`${locale}: comparing with another municipio adds its column, absolute and not ranked`, () => {
      const id = idOf("Ponce");
      const other = idOf("Mayagüez");
      const html = render(locale, <FundsHistory id={id} initial={{ from: 2022, to: 2026, other }} />);
      const select = /<select id="[^"]+"[^>]*class="min-h-11 max-w-xs[^>]*>([\s\S]*?)<\/select>/.exec(html)![1];
      const names = [...select.matchAll(/<option value="(\d*)"/g)].map((m) => m[1]);
      expect(names).toHaveLength(78); // "None" plus the 77 others
      expect(names).not.toContain(id);
      expect(html).toContain(t.history.other("Mayagüez"));
      raw.municipios[other].history.attributable.forEach((v) => expect(html).toContain(amountText(v, t, locale)));
      expect(html).toContain(yearsSentence(id, "Ponce", 2022, 2026, t, locale));
      expect(html).toContain(yearsSentence(other, "Mayagüez", 2022, 2026, t, locale));
      expect(html).toContain(t.history.compareNote);
    });

    it(`${locale}: the same year twice asks for two years instead of a 0% change`, () => {
      const html = render(locale, <FundsHistory id={idOf("Ponce")} initial={{ from: 2024, to: 2024 }} />);
      expect(html).toContain(t.history.sameYear);
      expect(html).not.toMatch(/\(\+?0\.0%\)/);
    });

    it(`${locale}: source, copy date and official link stay visible`, () => {
      const html = render(locale, <FundsHistory id={idOf("Ponce")} />);
      expect(html).toMatch(new RegExp(`<a href="${raw.source.site}" target="_blank" rel="noopener noreferrer"`));
      expect(html).toContain(t.history.sourceNewTab);
      const copy = locale === "es" ? "7 oct 2026" : "Oct 7, 2026";
      expect(html).toContain(t.updated(copy, copy, null));
      expect(html).toContain(t.history.recentNote(2026, locale === "es" ? "30 sep 2026" : "Sep 30, 2026", copy, 7));
    });
  }
});

describe("amount contract and wording corrections (TN242-DATOS-FEDERAL-FUNDING-V2-CLOSE-001)", () => {
  it("F-02: only whole cents up to $1 trillion are compared; the rest is refused, never rounded into a figure", () => {
    expect(MAX_AMOUNT).toBe(1e12);
    for (const ok of [0, 0.01, -0.01, 1, 56754431.66, -596682.55, 15285722326.06, 1e12, -1e12, 999999999999.99])
      expect(isFundsAmount(ok), String(ok)).toBe(true);
    for (const bad of [0.001, 1.005, 1e12 + 0.01, 90071992547409.9, Number.NaN, Number.POSITIVE_INFINITY, "5", null, undefined])
      expect(isFundsAmount(bad), String(bad)).toBe(false);
    // The two synthetic cases from the audit.
    expect(fundsChange(0.001, 1)).toEqual({ kind: "invalid" });
    expect(fundsChange(90071992547409.9, 90071992547409.92)).toEqual({ kind: "invalid" });
    // Exact at the edge of the contract.
    expect(fundsChange(999999999999.98, 999999999999.99)).toEqual({ kind: "change", amount: 0.01, percent: 0, noPercent: null });
    expect(changeText({ kind: "invalid" }, ES, "es")).toBe("Monto fuera del rango que se compara");
    expect(changeText({ kind: "invalid" }, EN, "en")).toBe("Amount outside the range compared");
    expect(amountText(0.001, EN, "en")).toBe("Amount outside the range compared");
  });

  it("F-02: every amount in the copy is inside the contract, so the 3,120 real comparisons are unaffected", () => {
    for (const { id, name } of DIRECTORY)
      for (const row of fundsHistory(id)!) {
        expect(isFundsAmount(row.attributable), `${name} ${row.fiscalYear}`).toBe(true);
        expect(isFundsAmount(row.uncertain), `${name} ${row.fiscalYear}`).toBe(true);
      }
    let pairs = 0;
    for (const { id } of DIRECTORY)
      for (const from of FUNDS_YEARS)
        for (const to of FUNDS_YEARS) {
          if (from === to) continue;
          const c = fundsYearsChange(id, from, to)!;
          expect(c.attributable.kind).not.toBe("invalid");
          expect(c.uncertain.kind).not.toBe("invalid");
          pairs += 2;
        }
    expect(pairs).toBe(3120);
  });

  it("an amount or change under $1 keeps its cents instead of reading as $0", () => {
    expect(changeText(fundsChange(100, 100.4), ES, "es")).toBe("+$0.40 (+0.4%)");
    expect(changeText(fundsChange(1e9, 1e9 + 0.01), EN, "en")).toBe("+$0.01 (less than 0.1%)");
    expect(changeText(fundsChange(5, 4.99), EN, "en")).toBe("−$0.01 (−0.2%)");
    expect(amountText(0.4, ES, "es")).toBe("$0.40");
    expect(amountText(-0.4, EN, "en")).toBe("−$0.40 · net deobligation");
    expect(amountText(0, ES, "es")).toBe("$0");
    expect(amountText(1, ES, "es")).toBe("$1");
  });

  it("F-03: a null year shows as not available in the table and blocks the comparison sentence", () => {
    expect(amountText(null, ES, "es")).toBe(ES.history.unavailable);
    expect(ES.history.unavailable).not.toBe(ES.noRecords);
    expect(EN.history.unavailable).not.toBe(EN.noRecords);
    // The model treats null as missing, never as $0.
    expect(fundsChange(null, 0)).toEqual({ kind: "missing" });
    expect(fundsChange(0, null)).toEqual({ kind: "missing" });
  });

  it("F-05: the FY2026 mark says how long before the copy it closed, from the copy's own date", () => {
    expect(daysFromCloseToCopy(2026)).toBe(7);
    expect(daysFromCloseToCopy(2025)).toBe(372);
    expect(daysFromCloseToCopy(2026, "2026-09-30T23:00:00Z")).toBeNull();
    expect(daysFromCloseToCopy(2026, "2026-10-01T00:00:00Z")).toBe(1);
    expect(ES.history.recentMark(7)).toBe("cerró 7 días antes de la copia");
    expect(EN.history.recentMark(1)).toBe("closed 1 day before the copy");
    for (const locale of ["es", "en"] as const) {
      const t = FUNDS_MESSAGES[locale];
      const html = render(locale, <FundsHistory id={idOf("Ponce")} />);
      expect(html).toContain(t.history.recentMark(7));
      expect(html).not.toMatch(/>(reciente|recent)</);
      // Only FY2026 carries the mark.
      expect((html.match(new RegExp(t.history.recentMark(7), "g")) ?? []).length).toBe(1);
    }
  });

  it("F-05: a year-only comparison also says the amounts are nominal; with a second municipio, the fuller note replaces it", () => {
    for (const locale of ["es", "en"] as const) {
      const t = FUNDS_MESSAGES[locale];
      const alone = render(locale, <FundsHistory id={idOf("Ponce")} />);
      expect(alone).toContain(t.history.nominal);
      expect(alone).not.toContain(t.history.compareNote);
      const both = render(locale, <FundsHistory id={idOf("Ponce")} initial={{ other: idOf("Yauco") }} />);
      expect(both).toContain(t.history.compareNote);
      expect(both).not.toContain(t.history.nominal);
    }
  });
});

describe("definitions and attribution are kept", () => {
  it("uncertain money is never added to attributable in the history", () => {
    for (const name of ["San Juan", "Adjuntas", "Ponce"]) {
      const id = idOf(name);
      const html = render("es", <FundsHistory id={id} />);
      raw.municipios[id].history.attributable.forEach((a, i) => {
        const u = raw.municipios[id].history.uncertain[i]!;
        if (u !== 0) expect(html, `${name} ${raw.history[i]}`).not.toContain(`>${money(a! + u, "es")}<`);
      });
    }
    const code = read("src/data/pr/funds-history.ts").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(code).not.toMatch(/outlay|Outlays|STATEWIDE|NO_MUNICIPIO|recorded/);
  });

  it("the history wording never calls obligations spending or a budget", () => {
    const words = JSON.stringify([FUNDS_MESSAGES.es.history, FUNDS_MESSAGES.en.history].map((h) =>
      Object.values(h).map((v) => (typeof v === "function" ? v.toString() : JSON.stringify(v))),
    ));
    expect(words).not.toMatch(/presupuesto|budget|gastad|gastó|\bspent\b|\bspending\b|desembols|disburs/i);
  });

  it("ES and EN have the same history keys", () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v).map((x) => `${k}.${x}`) : [k])).sort();
    expect(keys(FUNDS_MESSAGES.en.history)).toEqual(keys(FUNDS_MESSAGES.es.history));
  });

  it("existing funds definitions are unchanged", () => {
    expect(GEO_STATE_ORDER).toEqual(["MUNICIPIO_ATTRIBUTABLE", "MUNICIPIO_UNCERTAIN", "PUERTO_RICO_STATEWIDE", "NO_MUNICIPIO_GEOGRAPHY"]);
    expect(ES.obligatedNote).toBe(
      "Obligado quiere decir que el gobierno federal se comprometió a pagar. No quiere decir que ya lo desembolsó, ni que quien lo recibe lo gastó.",
    );
    expect(ES.geo.MUNICIPIO_UNCERTAIN.label).toBe("Registrado en un municipio, sin certeza");
    expect(EN.geo.MUNICIPIO_ATTRIBUTABLE.label).toBe("Attributable to a municipio");
    expect(ES.fieldUsed.fedObligations).toMatch(/^Suma de federal_action_obligation de las transacciones con fecha de acción en el año fiscal/);
  });

  it("the funds drawer shows the history after the FY2026 figures and before obligated vs. disbursed", () => {
    for (const locale of ["es", "en"] as const) {
      const t = FUNDS_MESSAGES[locale];
      const html = render(locale, <FundsMunicipio id={idOf("Hatillo")} />);
      const at = html.indexOf(t.history.heading(2022, 2026));
      expect(at).toBeGreaterThan(html.indexOf(t.attributable));
      expect(at).toBeLessThan(html.indexOf(t.obligatedAndDisbursed));
      expect(html).toContain(t.obligatedNote);
    }
  });

  it("the history loads with the funds drawer, not with the page, and nothing is clipped", () => {
    expect(read("src/components/v2/ProfileParts.tsx")).toMatch(/lazy\(\(\) =>\s*import\("@\/components\/explorer\/FundsDetail"\)/);
    for (const file of ["src/components/v2/ProfilePage.tsx", "src/components/v2/HomePage.tsx", "src/routes/municipio.$slug.tsx"])
      expect(read(file), file).not.toMatch(/funds-history|FundsHistory/);
    expect(read("src/components/explorer/FundsHistory.tsx")).not.toMatch(/whitespace-nowrap|truncate|text-ellipsis|line-clamp|overflow-hidden/);
  });
});
