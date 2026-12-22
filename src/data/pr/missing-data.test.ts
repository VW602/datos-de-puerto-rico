import { describe, expect, it } from "vitest";
import { colorForValue } from "@/data/scale";
import { applyLayers } from "./layers";
import { PR_METRICS, metricGrain } from "./metrics";
import { MISSING_COPY, missingReason } from "./missing";
import { municipios } from "./places";
import { toPublicPlaces } from "./public";
import { rankByMetric } from "./ranking";

const places = toPublicPlaces(applyLayers(municipios));

describe("null is not zero", () => {
  it("a missing value stays null in the product, never 0", () => {
    const tampered = places.map((place) => ({
      ...place,
      values: { ...place.values, poverty: place.name === "Culebra" ? null : place.values.poverty },
    }));
    expect(tampered.find((place) => place.name === "Culebra")!.values.poverty).toBeNull();
    expect(rankByMetric(tampered, "poverty", "linear").ranked).toHaveLength(77);
  });

  it("a missing value is not painted with the color of the lowest value", () => {
    expect(colorForValue(null, 0, 100, "linear")).not.toBe(colorForValue(0, 0, 100, "linear"));
    expect(colorForValue(null, 1, 100, "log")).not.toBe(colorForValue(1, 1, 100, "log"));
  });

  it("missing-data text never says 0 or N/A", () => {
    for (const copy of Object.values(MISSING_COPY)) {
      for (const text of [copy.short, copy.long]) {
        expect(text).not.toMatch(/\b0\b/);
        expect(text).not.toMatch(/N\/A/i);
      }
    }
  });

  it("island-wide measures explain that there is no figure by municipio", () => {
    for (const metric of PR_METRICS) {
      const reason = missingReason(metric.id);
      if (metricGrain(metric.id) === "isla") expect(reason).toBe("geography_unavailable");
      else expect(reason).toBe("not_published");
    }
  });
});

describe("rankings with missing data", () => {
  it("leave out municipios without a figure and sort from highest to lowest", () => {
    const partial = places.map((place) => ({
      ...place,
      values: {
        ...place.values,
        poverty: place.name === "Hormigueros" ? null : place.values.poverty,
      },
    }));
    const { ranked } = rankByMetric(partial, "poverty", "linear");
    expect(ranked).toHaveLength(77);
    expect(ranked.some((place) => place.name === "Hormigueros")).toBe(false);
    for (let i = 1; i < ranked.length; i += 1) {
      expect(ranked[i - 1].values.poverty!).toBeGreaterThanOrEqual(ranked[i].values.poverty!);
    }
  });

  it("compute the median only from published figures", () => {
    const three = places.map((place, index) => ({
      ...place,
      values: { ...place.values, poverty: index < 3 ? [10, 30, 20][index] : null },
    }));
    const { median, ranked } = rankByMetric(three, "poverty", "linear");
    expect(ranked).toHaveLength(3);
    expect(median).toBe(20);
  });

  it("give the same order every time, even with ties", () => {
    const first = rankByMetric(places, "traffic", "linear").ranked.map((place) => place.id);
    const second = rankByMetric([...places].reverse(), "traffic", "linear").ranked.map(
      (place) => place.id,
    );
    expect(second).toEqual(first);
  });

  it("return an empty list, not zeros, when nobody has a figure", () => {
    const empty = places.map((place) => ({ ...place, values: { ...place.values, poverty: null } }));
    expect(rankByMetric(empty, "poverty", "linear").ranked).toEqual([]);
  });
});

describe("figure limits", () => {
  const percentMetrics = PR_METRICS.filter((metric) => metric.format(50).endsWith("%"));

  it("there are percentage measures to check", () => {
    expect(percentMetrics.length).toBeGreaterThan(15);
  });

  it("every percentage is between 0 and 100", () => {
    for (const metric of percentMetrics) {
      if (metricGrain(metric.id) === "isla") continue;
      for (const place of places) {
        const value = place.values[metric.id];
        if (value == null) continue;
        expect(value, `${metric.id} ${place.name}`).toBeGreaterThanOrEqual(0);
        expect(value, `${metric.id} ${place.name}`).toBeLessThanOrEqual(100);
      }
    }
  });

  it("all municipio measures are finite numbers or null (never undefined)", () => {
    for (const metric of PR_METRICS) {
      for (const place of places) {
        const value = place.values[metric.id];
        if (value === null) continue;
        expect(Number.isFinite(value), `${metric.id} ${place.name}`).toBe(true);
      }
    }
  });

  it("municipio figures are not negative", () => {
    for (const metric of PR_METRICS) {
      for (const place of places) {
        const value = place.values[metric.id];
        if (value != null) expect(value, `${metric.id} ${place.name}`).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
