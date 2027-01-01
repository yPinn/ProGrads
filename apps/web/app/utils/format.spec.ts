// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatEventTime,
  formatMonthDay,
  formatWeekday,
} from "./format";

// Assertions check structure (calendar day, separator, time presence) rather than exact
// locale strings, so they stay green across ICU/Node versions while still guarding behavior.
describe("date formatting (zh-TW / Asia/Taipei)", () => {
  const at = "2025-01-02T09:00:00+08:00";

  it("zero-pads month and day to a constant width", () => {
    expect(formatDate(at)).toContain("2025");
    expect(formatDate(at)).toContain("01月02日");
  });

  it("renders the Taipei day regardless of the source offset", () => {
    // 2025-01-01T16:30Z is already Jan 2 in Taipei (+08:00).
    expect(formatDate("2025-01-01T16:30:00Z")).toContain("01月02日");
  });

  it("includes a padded date and a 24-hour time in a datetime", () => {
    const out = formatDateTime(at);
    expect(out).toContain("01月02日");
    expect(out).toContain("09:00");
    expect(out).not.toMatch(/上午|下午|凌晨/); // 24-hour clock, no day period
  });

  it("shortens to the Taipei month and day without padding", () => {
    expect(formatMonthDay("2025-01-01T16:30:00Z")).toBe("1/2");
  });

  it("names the Taipei weekday", () => {
    expect(formatWeekday("2025-01-01T16:30:00Z")).toBe("週四");
  });

  it("reads midnight as a date without a time", () => {
    expect(formatEventTime(at)).toBe("09:00");
    expect(formatEventTime("2025-01-01T16:00:00Z")).toBeNull();
    expect(formatEventTime("2025-01-02T23:59:00+08:00")).toBe("23:59");
  });
});
