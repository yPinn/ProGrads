// Installs globalThis.Temporal (runtime) and the ambient `Temporal` namespace. Schedule-X's
// types reference that global, so importing the global build keeps our PlainDate identical to
// the one createCalendar() expects — a plain `temporal-polyfill` import is a distinct type.
import "temporal-polyfill/global";
import type { AdmissionScheduleItem } from "@prograds/shared";
import type { CalendarEvent, CalendarType } from "@schedule-x/calendar";
import {
  ADMISSION_EVENT_LABELS,
  ADMISSION_EVENT_PHASE,
  ADMISSION_PHASE_LABELS,
  ADMISSION_PHASE_ORDER,
  phaseColors,
  type AdmissionPhase,
} from "./admission-labels";

// Admission datetimes are stored as ISO 8601 with offset, but the schedule is browsed by
// calendar day, so events render as all-day blocks in Taipei local time. The exact time of
// day (e.g. exam start) stays in the list view that sits beside the calendar.
const TZ = "Asia/Taipei";

// ISO 8601 (any offset) → the same instant as a Taipei ZonedDateTime (keeps the time of day).
export function isoToZonedDateTime(iso: string): Temporal.ZonedDateTime {
  return Temporal.Instant.from(iso).toZonedDateTimeISO(TZ);
}

// ISO 8601 (any offset) → the calendar day it falls on in Taipei. Slicing the string would
// drop the offset; going through Instant keeps a +00:00 source landing on the right day.
export function isoToPlainDate(iso: string): Temporal.PlainDate {
  return isoToZonedDateTime(iso).toPlainDate();
}

// Stable event id: a school fires each event type at most once per season, so this is unique
// across the year's list and lets Schedule-X diff on events.set() without remounting. Schedule-X
// feeds the id to document.querySelector, so it must be a valid CSS ident — the ISO `at`'s ':'
// and '+' are replaced with '-' (digits still differ, so distinct instants stay distinct).
export function eventId(item: AdmissionScheduleItem): string {
  return `${item.school.slug}-${item.event}-${item.at}`.replace(/[^A-Za-z0-9_-]/g, "-");
}

// Schedule-X calendar definitions, keyed by phase. Passed once as config.calendars; events
// reference them by calendarId. Schedule-X copies the colour strings into custom properties on
// <html>, so var() works and the colours flip with the app's .dark class. Its own dark mode stays
// off: that swaps the whole calendar to the library's default palette.
export function buildScheduleCalendars(): Record<AdmissionPhase, CalendarType> {
  return Object.fromEntries(
    ADMISSION_PHASE_ORDER.map((phase) => [
      phase,
      {
        colorName: phase,
        label: ADMISSION_PHASE_LABELS[phase],
        lightColors: phaseColors(phase),
      },
    ]),
  ) as Record<AdmissionPhase, CalendarType>;
}

// The school first and without 國立: a day cell shows about six characters, and the colour already
// tells the phase.
function eventTitle(item: AdmissionScheduleItem): string {
  return `${item.school.name.replace(/^國立/, "")}・${ADMISSION_EVENT_LABELS[item.event]}`;
}

// Flatten the API's schedule items into Schedule-X all-day events. A null endAt collapses to a
// single-day block (start === end); a range spans inclusive start..end calendar days.
export function toCalendarEvents(items: AdmissionScheduleItem[]): CalendarEvent[] {
  return items.map((item) => ({
    id: eventId(item),
    start: isoToPlainDate(item.at),
    end: isoToPlainDate(item.endAt ?? item.at),
    title: eventTitle(item),
    calendarId: ADMISSION_EVENT_PHASE[item.event],
    ...(item.location ? { location: item.location } : {}),
  }));
}

// Timed variant for the hour-axis views (Week/Day): keep the time of day from `at`/`endAt`
// (Taipei local) as a ZonedDateTime instead of collapsing to an all-day block — this is where
// 考試 start/end times matter. A null endAt gets a 1-hour default so point events (e.g. 放榜)
// still render as a block on the time axis.
export function toTimedEvents(items: AdmissionScheduleItem[]): CalendarEvent[] {
  return items.map((item) => {
    const start = isoToZonedDateTime(item.at);
    return {
      id: eventId(item),
      start,
      end: item.endAt ? isoToZonedDateTime(item.endAt) : start.add({ hours: 1 }),
      title: eventTitle(item),
      calendarId: ADMISSION_EVENT_PHASE[item.event],
      ...(item.location ? { location: item.location } : {}),
    };
  });
}

// Open the calendar on the next event (or today, while one is running), so the month on screen is
// the one the list starts with. A finished season opens on its first event, an empty one on today.
export function initialSelectedDate(
  items: AdmissionScheduleItem[],
  today = Temporal.Now.plainDateISO(TZ),
): Temporal.PlainDate {
  const { compare } = Temporal.PlainDate;
  const earliest = (list: AdmissionScheduleItem[]) =>
    list.map((item) => isoToPlainDate(item.at)).sort(compare)[0];

  const next = earliest(
    items.filter((item) => compare(isoToPlainDate(item.endAt ?? item.at), today) >= 0),
  );
  if (next) return compare(next, today) < 0 ? today : next;
  return earliest(items) ?? today;
}
