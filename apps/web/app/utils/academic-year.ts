// The admission year (西元學年) applicants are currently working toward. A season opens in September
// with the 甄試 prospectuses and ends the following summer, so 2026-09 to 2027-08 is 2027.
export function currentAcademicYear(now: Date): number {
  // Taiwan is UTC+8 all year; the server renders in UTC.
  const taipei = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return taipei.getUTCFullYear() + (taipei.getUTCMonth() >= 8 ? 1 : 0);
}
