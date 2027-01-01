import type { AdmissionScheduleItem } from "@prograds/shared";
import { dayKey } from "./format";

const DAY_MS = 24 * 60 * 60 * 1000;
const dayNumber = (time: string | number) => Date.parse(dayKey(time)) / DAY_MS;

// Calendar days from `now` to `iso` in Taipei: 0 today, 1 tomorrow, negative once it has started.
export function daysUntil(iso: string, now: number): number {
  return dayNumber(iso) - dayNumber(now);
}

// An event stays "ahead" through its last day; one without an end lasts its own day.
export function splitByToday(items: AdmissionScheduleItem[], now: number) {
  const isPast = (item: AdmissionScheduleItem) => daysUntil(item.endAt ?? item.at, now) < 0;
  return { past: items.filter(isPast), ahead: items.filter((item) => !isPast(item)) };
}

export interface ScheduleDay {
  key: string;
  at: string;
  items: AdmissionScheduleItem[];
}
export interface ScheduleMonth {
  key: string;
  label: string;
  days: ScheduleDay[];
}

// Events under their start day, days under their month. Input order is kept (the API sorts by time).
export function groupByMonth(items: AdmissionScheduleItem[]): ScheduleMonth[] {
  const months = new Map<string, ScheduleMonth>();
  const days = new Map<string, ScheduleDay>();
  for (const item of items) {
    const key = dayKey(item.at);
    const monthKey = key.slice(0, 7);
    let month = months.get(monthKey);
    if (!month) {
      const [y, m] = monthKey.split("-");
      month = { key: monthKey, label: `${y} 年 ${Number(m)} 月`, days: [] };
      months.set(monthKey, month);
    }
    let day = days.get(key);
    if (!day) {
      day = { key, at: item.at, items: [] };
      days.set(key, day);
      month.days.push(day);
    }
    day.items.push(item);
  }
  return [...months.values()];
}

// "今天" / "明天" / "5 天後", or "進行中" for a range that has already started.
export function countdown(daysAway: number): string {
  if (daysAway < 0) return "進行中";
  return ["今天", "明天"][daysAway] ?? `${daysAway} 天後`;
}
