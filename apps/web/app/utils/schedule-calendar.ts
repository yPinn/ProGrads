import { Temporal } from "temporal-polyfill";
import type { AdmissionEvent, AdmissionScheduleItem } from "@prograds/shared";
import { ADMISSION_EVENT_LABELS, ADMISSION_EVENT_PHASE, phaseColors } from "./admission-labels";
import { dayKey, formatDate, formatEventTime } from "./format";

type Role = "single" | "start" | "end" | "ongoing";
type School = AdmissionScheduleItem["school"];
const suffix = { single: "", start: " 起", end: " 迄", ongoing: " 進行中" };
const priority: Record<AdmissionEvent, number> = {
  written_exam: 0,
  registration_end: 1,
  document_deadline: 1,
  result: 2,
  interview: 3,
  registration_start: 4,
  shortlist: 5,
  admit_card: 6,
  enrollment: 7,
  account_open: 8,
};

export function schoolLabel(school: School, names: ReadonlyMap<string, string>) {
  return school.shortName ?? names.get(school.slug) ?? school.name.replace(/^國立/, "");
}

export function eventPeriod(item: AdmissionScheduleItem) {
  const stamp = (iso: string) => [formatDate(iso), formatEventTime(iso)].filter(Boolean).join(" ");
  return item.endAt ? `${stamp(item.at)} 至 ${stamp(item.endAt)}` : stamp(item.at);
}

export function initialSelectedDate(items: AdmissionScheduleItem[], today: string) {
  const starts = items.map((item) => dayKey(item.at)).sort();
  const next = items
    .filter((item) => dayKey(item.endAt ?? item.at) >= today)
    .map((item) => dayKey(item.at))
    .sort()[0];
  return Temporal.PlainDate.from(next ? (next < today ? today : next) : (starts[0] ?? today));
}

function roleOn(key: string, item: AdmissionScheduleItem): Role {
  const start = dayKey(item.at);
  const end = dayKey(item.endAt ?? item.at);
  if (item.event === "written_exam" || start === end) return "single";
  if (key === start) return "start";
  return key === end ? "end" : "ongoing";
}

interface Group {
  event: AdmissionEvent;
  role: Role;
  label: string;
  schools: School[];
  items: AdmissionScheduleItem[];
}

// The grid may combine deadlines, but details always keep the original types and batches.
export function groupDay(key: string, items: AdmissionScheduleItem[]) {
  const groups = new Map<string, Group>();
  const details = new Map<AdmissionEvent, AdmissionScheduleItem[]>();
  // One stable ordering feeds the visible entries, accessible text and detail sections.
  const active = items
    .filter((item) => dayKey(item.at) <= key && dayKey(item.endAt ?? item.at) >= key)
    .sort((a, b) => priority[a.event] - priority[b.event]);
  for (const item of active) {
    const { event, school } = item;
    const role = roleOn(key, item);
    const id = `${event}-${role}`;
    const group: Group = groups.get(id) ?? {
      event,
      role,
      label: ADMISSION_EVENT_LABELS[event] + suffix[role],
      schools: [],
      items: [],
    };
    if (!group.schools.some((s) => s.slug === school.slug)) group.schools.push(school);
    group.items.push(item);
    groups.set(id, group);
    if (!details.has(event)) details.set(event, []);
    details.get(event)?.push(item);
  }

  for (const group of groups.values()) {
    if (group.role === "ongoing") continue;
    if (group.event !== "registration_end" && group.event !== "document_deadline") continue;
    // Whichever deadline appears first supplies the school order.
    const counterpart =
      group.event === "registration_end" ? "document_deadline" : "registration_end";
    const id = `${counterpart}-${group.role}`;
    const other = groups.get(id);
    if (
      other &&
      other.schools.length === group.schools.length &&
      other.schools.every((school) => group.schools.some((s) => s.slug === school.slug))
    ) {
      group.label = "報名、繳件截止" + suffix[group.role];
      group.items.push(...other.items);
      groups.delete(id);
    }
  }

  const all = [...groups.values()];
  const entries = all.filter((g) => g.role !== "ongoing");
  const lines = all.filter((g) => g.role === "ongoing");
  const visible = entries.slice(0, 2);
  const hidden = entries.slice(2).reduce((n, g) => n + g.items.length, 0);
  const description = all
    .map(
      (g) => `${g.label}，${g.schools.length} 所學校：${g.schools.map((s) => s.name).join("、")}`,
    )
    .join("。");
  return { visible, lines, hidden, description, details, items: all.flatMap((g) => g.items) };
}

// A single school always has a name. Limit lists of multiple non-exam schools to two lines.
// The gap is a quarter em and capacity is measured in ideographic characters.
export function showNames(names: string[], capacity: number) {
  if (names.length === 1) return true;
  let width = 0;
  let rows = 1;
  for (const name of names) {
    const size = Array.from(name).length;
    if (size > capacity) return false;
    if (width + size > capacity) {
      width = 0;
      rows++;
    }
    width += size + 0.25;
  }
  return rows <= 2;
}

export function monthWeeks(month: Temporal.PlainDate, items: AdmissionScheduleItem[]) {
  const first = month.with({ day: 1 });
  const start = first.subtract({ days: first.dayOfWeek - 1 });
  const weeks = Math.ceil((first.dayOfWeek - 1 + first.daysInMonth) / 7);
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const date = start.add({ days: week * 7 + weekday });
      const key = date.toString();
      return {
        key,
        number: date.day,
        inMonth: date.month === month.month,
        ...groupDay(key, items),
      };
    }),
  );
}

export type CalendarDay = ReturnType<typeof monthWeeks>[number][number];

export function phaseStyle(event: AdmissionEvent) {
  const { main, container, onContainer } = phaseColors(ADMISSION_EVENT_PHASE[event]);
  return { "--ink": main, "--paper": container, "--label": onContainer };
}
