// @vitest-environment node
import { describe, expect, it } from "vitest";
import { Temporal } from "temporal-polyfill";
import type { AdmissionScheduleItem } from "@prograds/shared";
import { dayKey } from "./format";
import {
  eventPeriod,
  groupDay,
  initialSelectedDate,
  monthWeeks,
  schoolLabel,
  showNames,
} from "./schedule-calendar";

function item(
  slug: string,
  shortName: string,
  name: string,
  start: number,
  end?: number,
): AdmissionScheduleItem {
  const date = (day: number) => `2027-01-${day}T00:00:00+08:00`;
  return {
    school: { slug, shortName, name: "國立" + name },
    year: 2027,
    admissionType: "exam",
    event: "written_exam",
    at: date(start),
    endAt: end ? date(end) : null,
    location: null,
    sequence: null,
  };
}

const nthu = item("nthu", "清大", "清華大學", 26, 27);
const ncku = item("ncku", "成大", "成功大學", 27, 28);
const ccu = item("ccu", "中正", "中正大學", 27);
const nycu = item("nycu", "陽明交大", "陽明交通大學", 27, 28);
const interview = {
  ...nycu,
  event: "interview" as const,
  at: "2027-01-18T00:00:00+08:00",
  endAt: "2027-02-19T00:00:00+08:00",
};
const week = [
  interview,
  nthu,
  ncku,
  ccu,
  nycu,
  {
    ...nycu,
    event: "shortlist" as const,
    at: "2027-01-11T00:00:00+08:00",
    endAt: "2027-01-25T00:00:00+08:00",
  },
  { ...ccu, event: "shortlist" as const, at: "2027-01-28T00:00:00+08:00" },
  { ...item("ncu", "中大", "中央大學", 29), event: "admit_card" as const },
  item("ntu", "臺大", "臺灣大學", 30, 31),
  item("ncu", "中大", "中央大學", 30),
];
const jan27 = "2027-01-27";

describe("Taipei month grid", () => {
  it("shows the exams on Jan 25–31 in data order, including every day of a range", () => {
    const days = monthWeeks(Temporal.PlainDate.from(jan27), week).at(-1)!;
    expect(
      days.map(
        (day) =>
          day.visible.find((g) => g.event === "written_exam")?.schools.map((s) => s.shortName) ??
          [],
      ),
    ).toEqual([
      [],
      ["清大"],
      ["清大", "成大", "中正", "陽明交大"],
      ["成大", "陽明交大"],
      [],
      ["臺大", "中大"],
      ["臺大"],
    ]);
    expect(days[2]?.description).toContain(
      "筆試，4 所學校：國立清華大學、國立成功大學、國立中正大學、國立陽明交通大學",
    );
    expect(days[0]?.visible[0]?.label).toBe("初選名單 迄");
    expect(days.every((day) => day.lines.length === 1)).toBe(true);
  });

  it("keeps batches, separates same-colour types, and counts hidden records", () => {
    const data = [
      { ...ccu, event: "admit_card" as const },
      ccu,
      { ...ccu, sequence: 2 },
      { ...ccu, event: "result" as const },
      { ...ccu, event: "result" as const, sequence: 2 },
    ];
    const day = groupDay(jan27, data);
    expect(day.visible.map((g) => g.label)).toEqual(["筆試", "放榜"]);
    expect(day.visible[0]?.schools).toHaveLength(1);
    expect(day.hidden).toBe(1);
    expect(day.details.has("admit_card")).toBe(true);
    expect(day.details.get("result")).toEqual(data.slice(3));
    expect(day.items).toHaveLength(5);
  });

  it("surfaces the three-school deadline before opening dates on December 8", () => {
    const at = "2026-12-08T09:00:00+08:00";
    const data: AdmissionScheduleItem[] = [
      {
        ...ccu,
        school: { slug: "nccu", name: "國立政治大學" },
        event: "account_open",
        at: "2026-12-01T00:00:00+08:00",
        endAt: at,
      },
      { ...nycu, event: "registration_start", at, endAt: null },
      ...[nthu, ncku, ccu].map((record) => ({
        ...record,
        event: "registration_end" as const,
        at,
        endAt: null,
      })),
    ];
    const day = groupDay("2026-12-08", data);
    expect(day.visible.map((g) => g.label)).toEqual(["報名截止", "報名開始"]);
    expect(day.visible[0]?.schools.map((s) => s.slug)).toEqual(["nthu", "ncku", "ccu"]);
    expect([...day.details.keys()]).toEqual([
      "registration_end",
      "registration_start",
      "account_open",
    ]);
    expect(day.description).toMatch(/^報名截止，3 所學校.*報名開始.*帳號開通 迄/);
    expect(day.hidden).toBe(1);
  });

  it("keeps equal-ranked deadlines in input order across every section", () => {
    const order: AdmissionScheduleItem["event"][] = [
      "written_exam",
      "document_deadline",
      "registration_end",
      "result",
      "interview",
      "registration_start",
      "shortlist",
      "admit_card",
      "enrollment",
      "account_open",
    ];
    const records = [...order].reverse().map((event) => ({ ...ccu, event }));
    records.unshift({ ...nthu, at: ccu.at, endAt: null, event: "document_deadline" });
    const day = groupDay(jan27, records);
    expect([...day.details.keys()]).toEqual(order);
    expect(day.visible.map((g) => g.label)).toEqual(["筆試", "繳件截止"]);
    expect(day.description.split("。").map((text) => text.split("，")[0])).toEqual([
      "筆試",
      "繳件截止",
      "報名截止",
      "放榜",
      "面試",
      "報名開始",
      "初選名單",
      "准考證",
      "報到",
      "帳號開通",
    ]);
  });

  it("combines only identical deadline sets, without combining the details", () => {
    const reg = [ccu, nycu].map((e) => ({ ...e, endAt: null, event: "registration_end" as const }));
    const docs = reg.map((e) => ({ ...e, event: "document_deadline" as const })).reverse();
    const both = groupDay(jan27, [...reg, ...docs]);
    expect(both.visible.map((g) => g.label)).toEqual(["報名、繳件截止"]);
    expect(both.details.size).toBe(2);
    expect(groupDay(jan27, [...docs, ...reg]).visible[0]?.schools.map((s) => s.slug)).toEqual([
      "nycu",
      "ccu",
    ]);
    expect(both.items).toHaveLength(4);
    expect(groupDay(jan27, [...reg, ...docs.slice(1)]).visible).toHaveLength(2);
    expect(groupDay(jan27, [reg[0]!, docs[0]!]).visible).toHaveLength(2);
  });

  it("separates starts, ends and single days, merging six ongoing ranges into one line", () => {
    const ranges = Array.from({ length: 6 }, (_, i) => ({
      ...interview,
      school: { slug: String(i), name: String(i) },
    }));
    const day = groupDay(jan27, [
      ...ranges,
      ...[nycu, nthu, ccu].map((e) => ({ ...e, event: "interview" as const })),
    ]);
    expect(day.visible.map((g) => g.label)).toEqual(["面試 起", "面試 迄"]);
    expect(day.lines).toHaveLength(1);
    expect(day.lines[0]?.schools).toHaveLength(6);
    expect(day.details.get("interview")).toHaveLength(9);
    expect(day.description).toContain("面試，1 所學校");
  });

  it("uses Taipei even before 08:00 and spans year boundaries and six-week months", () => {
    const now = dayKey("2027-01-01T16:26:00Z");
    expect(now).toBe("2027-01-02");
    const event = { ...ccu, at: "2027-01-01T16:26:00Z" };
    expect(groupDay(now, [event]).items).toEqual([event]);
    expect(eventPeriod(event)).toBe("2027年01月02日 00:26");
    expect(eventPeriod(nthu)).toBe("2027年01月26日 至 2027年01月27日");
    const weeks = monthWeeks(Temporal.PlainDate.from("2026-11-30"), []);
    expect(weeks).toHaveLength(6);
    expect(weeks[5]?.[6]?.key).toBe("2026-12-06");
    expect(monthWeeks(Temporal.PlainDate.from(now), [])[0]?.[0]?.key).toBe("2026-12-28");
  });

  it("opens on the next date, today during a range, or the earliest past event", () => {
    expect(initialSelectedDate([nycu, nthu], "2027-01-01").day).toBe(26);
    expect(initialSelectedDate([interview], jan27).day).toBe(27);
    expect(initialSelectedDate([ccu, nthu], "2027-03-01").day).toBe(26);
    expect(initialSelectedDate([], jan27).day).toBe(27);
  });
  it("prefers supplied abbreviations and never cuts a name to fit", () => {
    const old = { ...nycu.school, shortName: null };
    expect(schoolLabel(nycu.school, new Map())).toBe("陽明交大");
    expect(schoolLabel(old, new Map([["nycu", "陽明交大"]]))).toBe("陽明交大");
    expect(schoolLabel(old, new Map())).toBe("陽明交通大學");
    expect(showNames(["清大", "成大", "中正", "陽明交大"], 5)).toBe(false);
    expect(showNames(["清大", "成大", "陽明交大"], 5)).toBe(true);
    expect(showNames(["陽明交通大學"], 5)).toBe(true);
    expect(showNames(["清大", "陽明交通大學"], 5)).toBe(false);
  });
});
