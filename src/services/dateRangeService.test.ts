import { describe, expect, it } from "vitest";
import { calendarDays, isPastDate, isValidDateRange } from "./dateRangeService";

describe("dateRangeService", () => {
  it("returns the real number of days and disables dates before today", () => {
    expect(calendarDays(2026, 2)).toHaveLength(28);
    expect(isPastDate("2026-08-12", "2026-08-13")).toBe(true);
    expect(isPastDate("2026-08-13", "2026-08-13")).toBe(false);
  });

  it("accepts a single date and an ordered future range", () => {
    expect(isValidDateRange("2026-08-15", "2026-08-15", "2026-08-13")).toBe(true);
    expect(isValidDateRange("2026-08-15", "2026-08-17", "2026-08-13")).toBe(true);
    expect(isValidDateRange("2026-08-17", "2026-08-15", "2026-08-13")).toBe(false);
  });
});
