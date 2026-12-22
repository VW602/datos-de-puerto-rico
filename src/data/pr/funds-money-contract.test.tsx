import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import funds from "../../../data/generated/usaspending-pr.json";
import { amountText, changeSentence, changeText } from "@/components/explorer/funds-history-text";
import type { Locale } from "@/i18n/locale";
import { FUNDS_MESSAGES } from "@/i18n/messages/funds";
import { FUNDS_YEARS, MAX_AMOUNT, fundsChange, fundsYearsChange, isFundsAmount } from "./funds-history";

// Finding F-02 (AUD-002): the amounts that may be compared, and what the reader sees for the rest.
const LOCALES = ["es", "en"] as const;
const OUT_OF_RANGE = { es: "Monto fuera del rango que se compara", en: "Amount outside the range compared" };
const say = (base: number | null, current: number | null, locale: Locale) =>
  changeText(fundsChange(base, current), FUNDS_MESSAGES[locale], locale);

describe("which amounts are accepted", () => {
  it.each([
    ["zero", 0],
    ["negative zero", -0],
    ["one cent", 0.01],
    ["minus one cent", -0.01],
    ["two cents", 0.02],
    ["a decimal with no exact binary form", 0.07],
    ["1.005 rounded to cents by hand", 1.01],
    ["the classic 1.15", 1.15],
    ["8.29 (8.29 * 100 is 828.9999…)", 8.29],
    ["a whole-cent sum with float noise", 0.1 + 0.2],
    ["a real amount", 56754431.66],
    ["a real net deobligation", -596682.55],
    ["the largest amount in the copy", 15285722326.06],
    ["one cent inside the upper limit", 999999999999.99],
    ["one cent inside the lower limit", -999999999999.99],
    ["the upper limit", 1e12],
    ["the lower limit", -1e12],
  ])("accepts %s", (_, value) => {
    expect(isFundsAmount(value)).toBe(true);
    for (const locale of LOCALES) expect(amountText(value, FUNDS_MESSAGES[locale], locale)).not.toBe(OUT_OF_RANGE[locale]);
  });

  it.each([
    ["the auditor's 0.00001", 0.00001],
    ["its negative", -0.00001],
    ["just above zero", 1e-9],
    ["just below zero", -1e-9],
    ["the smallest positive number", Number.MIN_VALUE],
    ["the smallest negative number", -Number.MIN_VALUE],
    ["0.001", 0.001],
    ["half a cent", 0.005],
    ["minus half a cent", -0.005],
    ["just under one cent", 0.00999],
    ["the auditor's 0.01001", 0.01001],
    ["the auditor's 1.00001", 1.00001],
    ["a fraction of a cent on a real amount", 56754431.66001],
    ["a two-thousandth of a cent on the largest real amount", 15285722326.060005],
    ["a hundredth of a cent near the limit", 999999999999.9901],
    ["one cent over the upper limit", 1000000000000.01],
    ["one cent under the lower limit", -1000000000000.01],
    ["the largest number", Number.MAX_VALUE],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
  ])("refuses %s, on either side of a comparison", (_, value) => {
    expect(isFundsAmount(value)).toBe(false);
    expect(fundsChange(value, 1)).toEqual({ kind: "invalid" });
    expect(fundsChange(1, value)).toEqual({ kind: "invalid" });
    for (const locale of LOCALES) {
      expect(say(value, 1, locale)).toBe(OUT_OF_RANGE[locale]);
      expect(say(1, value, locale)).toBe(OUT_OF_RANGE[locale]);
      expect(amountText(value, FUNDS_MESSAGES[locale], locale)).toBe(OUT_OF_RANGE[locale]);
    }
  });

  it("null is missing, not refused and not $0", () => {
    expect(isFundsAmount(null)).toBe(false);
    for (const [a, b] of [[null, 1], [1, null], [null, null], [null, 0]] as const)
      expect(fundsChange(a, b)).toEqual({ kind: "missing" });
    expect(amountText(null, FUNDS_MESSAGES.es, "es")).toBe("Dato no disponible");
    expect(amountText(null, FUNDS_MESSAGES.en, "en")).toBe("Data not available");
  });

  it("every cent parsed from a decimal is accepted, across the whole range", () => {
    // Small amounts one by one, then steps around each power of ten up to the limit.
    const cents: number[] = Array.from({ length: 20_001 }, (_, i) => i);
    for (let p = 5; p <= 14; p++) for (let d = -200; d <= 200; d++) cents.push(10 ** p + d);
    for (const c of cents.filter((n) => n <= MAX_AMOUNT * 100)) {
      const digits = String(c).padStart(3, "0");
      const value = Number(`${digits.slice(0, -2)}.${digits.slice(-2)}`);
      if (!isFundsAmount(value) || !isFundsAmount(-value)) throw new Error(`refused ${value}`);
    }
  });
});

describe("what a supported comparison gives", () => {
  it.each([
    [0.01, 1, 0.99, 9900, "+$0.99 (+9900.0%)", "+$0.99 (+9900.0%)"],
    [0.01, 0.02, 0.01, 100, "+$0.01 (+100.0%)", "+$0.01 (+100.0%)"],
    [100, 100.4, 0.4, 0.4, "+$0.40 (+0.4%)", "+$0.40 (+0.4%)"],
    [5, 4.99, -0.01, -0.2, "−$0.01 (−0.2%)", "−$0.01 (−0.2%)"],
    [1e12, 999999999999.99, -0.01, 0, "−$0.01 (menos de 0.1%)", "−$0.01 (less than 0.1%)"],
  ])("%d → %d", (a, b, amount, percent, es, en) => {
    const c = fundsChange(a, b);
    expect(c).toMatchObject({ kind: "change", amount, noPercent: null });
    expect(c.kind === "change" && c.percent! + 0).toBeCloseTo(percent, 10);
    expect(say(a, b, "es")).toBe(es);
    expect(say(a, b, "en")).toBe(en);
  });

  it.each([
    [0, 0.01, "zeroBase", "+$0.01 (sin %: el año base es $0)"],
    [-0, 0.01, "zeroBase", "+$0.01 (sin %: el año base es $0)"],
    [-0.01, 0.01, "negativeBase", "+$0.02 (sin %: el año base es una desobligación neta)"],
    [0.01, -0.01, "negativeCurrent", "−$0.02 (sin %: el año final es una desobligación neta)"],
  ])("%d → %d has no percentage (%s)", (a, b, noPercent, es) => {
    expect(fundsChange(a, b)).toMatchObject({ kind: "change", percent: null, noPercent });
    expect(say(a, b, "es")).toBe(es);
    expect(say(a, b, "en")).toMatch(/\(no %: /);
  });

  it("zero and negative zero are the same $0", () => {
    for (const [a, b] of [[0, 0], [0, -0], [-0, 0], [-0, -0]]) expect(fundsChange(a, b)).toEqual({ kind: "same" });
    for (const locale of LOCALES) expect(amountText(-0, FUNDS_MESSAGES[locale], locale)).toBe("$0");
  });

  it("every accepted pair is finite, in the result and in the words", () => {
    const values = [0, -0, 0.01, 0.02, 0.07, 0.3, 0.99, 1, 8.29, 1e3, 56754431.66, 15285722326.06, 999999999999.99, 1e12];
    const all = [...values, ...values.map((v) => -v)];
    for (const a of all)
      for (const b of all) {
        const c = fundsChange(a, b);
        expect(["same", "change"]).toContain(c.kind);
        if (c.kind === "change") {
          expect(Number.isFinite(c.amount)).toBe(true);
          expect(c.percent === null || Number.isFinite(c.percent)).toBe(true);
          expect(c.percent === null).toBe(c.noPercent !== null);
        }
        for (const locale of LOCALES) {
          const t = FUNDS_MESSAGES[locale];
          expect(`${changeText(c, t, locale)} ${changeSentence(c, t, locale)} ${amountText(a, t, locale)}`).not.toMatch(/NaN|Infinity|∞|undefined/);
        }
      }
  });
});

describe("the copy's own comparisons, against whole-number arithmetic", () => {
  it("3,120 year pairs and 780 same-year controls: amount, percentage and reason", () => {
    // The oracle reads the decimals as text and works in BigInt cents; it shares no code with the module.
    const text = readFileSync(new URL("../../../data/generated/usaspending-pr.json", import.meta.url), "utf8");
    const asText = JSON.parse(text.replace(/(?<=[[,:\s])-?\d+(?:\.\d+)?(?=\s*[,\]}])/g, '"$&"')) as {
      history: string[];
      municipios: Record<string, { history: Record<"attributable" | "uncertain", string[]> }>;
    };
    const cents = (s: string) => {
      const [, sign, whole, part = ""] = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(s)!;
      return BigInt(sign + whole + part.padEnd(2, "0"));
    };
    let pairs = 0;
    let controls = 0;
    for (const [id, m] of Object.entries(asText.municipios))
      for (const series of ["attributable", "uncertain"] as const)
        asText.history.forEach((from, i) =>
          asText.history.forEach((to, j) => {
            const a = cents(m.history[series][i]);
            const b = cents(m.history[series][j]);
            const got = fundsYearsChange(id, Number(from), Number(to))![series];
            const where = `${id} ${series} ${from}→${to}`;
            if (from === to) controls++;
            else pairs++;
            if (a === b) return expect(got, where).toEqual({ kind: "same" });
            const reason = a < 0n ? "negativeBase" : a === 0n ? "zeroBase" : b < 0n ? "negativeCurrent" : null;
            expect(got, where).toMatchObject({ kind: "change", noPercent: reason });
            if (got.kind !== "change") return;
            expect(BigInt(Math.round(got.amount * 100)), where).toBe(b - a);
            if (reason) return expect(got.percent, where).toBeNull();
            // Tenths of a percent, ties toward +∞: floor((2000·diff + base) / (2·base)).
            const n = 2000n * (b - a) + a;
            const d = 2n * a;
            const tenths = n / d - (n % d < 0n ? 1n : 0n);
            expect(BigInt(Math.round(got.percent! * 10)), where).toBe(tenths);
          }),
        );
    expect([pairs, controls]).toEqual([3120, 780]);
    expect(FUNDS_YEARS).toHaveLength(5);
  });
});

describe("the rendered history when a copy carries unsupported amounts", () => {
  it.each(LOCALES)("%s: says so in words; no NaN, Infinity or broken bar", async (locale) => {
    const broken = structuredClone(funds) as unknown as {
      municipios: Record<string, { history: { attributable: (number | null)[]; uncertain: (number | null)[] } }>;
    };
    const id = Object.keys(broken.municipios)[0];
    broken.municipios[id].history.attributable = [0.00001, Number.POSITIVE_INFINITY, null, 0.01, 1];
    broken.municipios[id].history.uncertain = [Number.NaN, -0.00001, 0, -0.01, 1.00001];
    vi.resetModules();
    vi.doMock("../../../data/generated/usaspending-pr.json", () => ({ default: broken }));
    try {
      const { renderToStaticMarkup } = await import("react-dom/server");
      const { FundsHistory } = await import("@/components/explorer/FundsHistory");
      const { LocaleProvider } = await import("@/i18n/context");
      const t = FUNDS_MESSAGES[locale];
      const render = (from: number, to: number) =>
        renderToStaticMarkup(
          <LocaleProvider locale={locale}>
            <FundsHistory id={id} initial={{ from, to }} />
          </LocaleProvider>,
        );
      const html = render(2022, 2026);
      expect(html).not.toMatch(/NaN|Infinity/);
      // Refused: 2 attributable amounts, 3 uncertain ones, and the 2022 → 2023 change.
      expect(html.split(OUT_OF_RANGE[locale]).length - 1).toBe(6);
      expect(html).toContain(t.history.unavailable);
      const result = /aria-live="polite"[^>]*><p>([^<]*)<\/p>/;
      expect(result.exec(html)![1]).toMatch(locale === "es" ? /fuera del rango/ : /outside the range/);
      // One cent to one dollar is supported and still works beside them.
      expect(result.exec(render(2025, 2026))![1]).toContain("$0.99 (+9900.0%)");
    } finally {
      vi.doUnmock("../../../data/generated/usaspending-pr.json");
      vi.resetModules();
    }
  });
});
