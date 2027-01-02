import type { PaperStanding } from "@prograds/shared";
import { describe, expect, it } from "vitest";
import { paperStanding, reachableTotals, ustGrade } from "./paper-standing";

const parameters = { a0: 46.5, h0: 68, b1: 0.698, nonzero: 34, trimmed: 3 };
const group: PaperStanding = {
  admissionCode: "302",
  group: "生醫資電組",
  paperCode: "3002",
  parameters,
  regular: 67.6,
  waitlist: 45,
  sourceUrl: "https://example.edu/results",
  parametersUrl: "https://example.edu/parameters",
};
const item = { type: "mc" as const, points: 2 };
const totals = reachableTotals(Array.from({ length: 50 }, () => item));
const compare = (min: number, max = min) => paperStanding({ min, max }, group, totals);

describe("UST score comparison", () => {
  it.each([
    [0, 0],
    [38, 44.1],
    [40, 45.5],
    [70, 66.4],
    [72, 67.8],
  ])("converts %i to %f", (raw, expected) => {
    expect(ustGrade(raw, parameters)).toBe(expected);
  });
  it("rounds half up and clamps nonzero scores", () => {
    const steep = { ...parameters, b1: 2 };
    expect(ustGrade(1, steep)).toBe(0.1);
    expect(ustGrade(100, steep)).toBe(100);
    expect(ustGrade(47, { ...parameters, b1: 0.1 })).toBe(50.1);
  });
  it("finds attainable thresholds rather than rounding an inverse", () => {
    expect(compare(72).cutoffs).toEqual([
      { label: "正取", cutoff: "67.60", raw: 72, difference: "高 0.20 分" },
      { label: "備取", cutoff: "45.00", raw: 40, difference: "高 22.80 分" },
    ]);
    expect(reachableTotals([item, { ...item, points: 5 }])).toEqual([0, 2, 5, 7]);
    expect(reachableTotals([{ ...item, points: null }])).toEqual([]);
    expect(reachableTotals([{ ...item, scoring: "per_option" }])).toEqual([]);
  });
  it("classifies both endpoints for each cutoff, including ties and absent values", () => {
    const result = compare(66, 72);
    expect(result.grade).toBe("63.6–67.8");
    expect(result.cutoffs[0]?.difference).toBe("可能達線，下限低 4.00 分、上限高 0.20 分");
    expect(result.cutoffs[1]?.difference).not.toContain("可能");
    expect(compare(38, 44).cutoffs[1]?.difference).toContain("可能");
    const tied = paperStanding(
      { min: 72, max: 72 },
      { ...group, regular: 67.8, waitlist: undefined },
      totals,
    );
    expect(tied.cutoffs).toHaveLength(1);
    expect(tied.cutoffs[0]?.difference).toBe("持平");
  });
  it("bounds the strict rank only above the trimmed maximum, always rounding down", () => {
    expect(compare(0).rank).toBeNull();
    expect(compare(68, 74).rank).toBeNull();
    expect(compare(70, 76).rank).toBe(91.1);
    expect(
      paperStanding(
        { min: 72, max: 72 },
        { ...group, parameters: { ...parameters, nonzero: 20, trimmed: 2 } },
        totals,
      ).rank,
    ).toBe(90);
  });
});
