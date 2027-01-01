import { describe, expect, it } from "vitest";
import { currentAcademicYear } from "./academic-year";

describe("currentAcademicYear", () => {
  it.each([
    ["2026-08-31T23:59:00+08:00", 2026],
    ["2026-09-01T00:00:00+08:00", 2027],
    ["2027-01-01T00:00:00+08:00", 2027],
    ["2027-08-31T12:00:00+08:00", 2027],
  ])("maps %s to %i", (iso, year) => {
    expect(currentAcademicYear(new Date(iso))).toBe(year);
  });
});
