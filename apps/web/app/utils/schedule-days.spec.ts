// @vitest-environment node
import type { AdmissionScheduleItem } from "@prograds/shared";
import { describe, expect, it } from "vitest";
import { countdown, daysUntil, groupByMonth, splitByToday } from "./schedule-days";

const item = (at: string, endAt: string | null = null): AdmissionScheduleItem => ({
  school: { slug: "ntu", name: "國立臺灣大學" },
  year: 2027,
  admissionType: "exam",
  event: "written_exam",
  at,
  endAt,
  location: null,
  sequence: null,
});
// 01:00 on 2 January in Taipei, still 1 January in UTC.
const now = Date.parse("2027-01-01T17:00:00Z");

describe("daysUntil", () => {
  it("counts Taipei calendar days, whatever the hour", () => {
    expect(daysUntil("2027-01-02T23:59:00+08:00", now)).toBe(0);
    expect(daysUntil("2027-01-02T16:00:00Z", now)).toBe(1); // midnight on the 3rd
    expect(daysUntil("2027-01-01T23:59:00+08:00", now)).toBe(-1);
  });
});

describe("splitByToday", () => {
  it("keeps today's events ahead all day, and a range through its last day", () => {
    const yesterday = item("2027-01-01T00:00:00+08:00");
    const today = item("2027-01-02T00:00:00+08:00");
    const running = item("2026-12-20T00:00:00+08:00", "2027-01-02T00:00:00+08:00");
    const finished = item("2026-12-20T00:00:00+08:00", "2027-01-01T00:00:00+08:00");
    expect(splitByToday([running, finished, yesterday, today], now)).toEqual({
      past: [finished, yesterday],
      ahead: [running, today],
    });
  });
});

describe("groupByMonth", () => {
  it("groups by Taipei day and month in the given order", () => {
    const months = groupByMonth([
      item("2026-12-30T09:00:00+08:00"),
      item("2026-12-31T16:00:00Z"), // 1 January in Taipei
      item("2027-01-01T09:00:00+08:00"),
      item("2027-01-05T00:00:00+08:00"),
    ]);
    expect(months.map((m) => [m.label, m.days.map((d) => `${d.key} x${d.items.length}`)])).toEqual([
      ["2026 年 12 月", ["2026-12-30 x1"]],
      ["2027 年 1 月", ["2027-01-01 x2", "2027-01-05 x1"]],
    ]);
  });
});

describe("countdown", () => {
  it("words the distance", () => {
    expect([-3, 0, 1, 5].map(countdown)).toEqual(["進行中", "今天", "明天", "5 天後"]);
  });
});
