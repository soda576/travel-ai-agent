import { describe, expect, it } from "vitest";
import { buildMonthCalendar, filterVisitsForDate, formatCalendarDate } from "./footprintCalendarService";

describe("footprint calendar", () => {
  it("builds the actual number of days for February without phantom 35-day dates", () => {
    const days = buildMonthCalendar(2026, 1);
    expect(days.filter((day) => day !== null)).toHaveLength(28);
    expect(days.filter((day) => day?.day === 29)).toHaveLength(0);
  });

  it("formats a selected date and filters visits to that date", () => {
    expect(formatCalendarDate(2026, 7, 11)).toBe("2026-08-11");
    const visits = [
      { visitedAt: "2026-08-11", id: "v1" },
      { visitedAt: "2026-08-12", id: "v2" },
    ];
    expect(filterVisitsForDate(visits, "2026-08-11").map((visit) => visit.id)).toEqual(["v1"]);
  });
});
