export type CalendarDay = {
  day: number;
  date: string;
};

export const formatCalendarDate = (year: number, zeroBasedMonth: number, day: number) =>
  `${year}-${String(zeroBasedMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

export const buildMonthCalendar = (year: number, zeroBasedMonth: number): Array<CalendarDay | null> => {
  const firstDay = new Date(year, zeroBasedMonth, 1);
  const daysInMonth = new Date(year, zeroBasedMonth + 1, 0).getDate();
  const leadingEmptyDays = (firstDay.getDay() + 6) % 7;
  return [
    ...Array.from({ length: leadingEmptyDays }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => ({
      day: index + 1,
      date: formatCalendarDate(year, zeroBasedMonth, index + 1),
    })),
  ];
};

export const filterVisitsForDate = <T extends { visitedAt: string }>(visits: T[], date: string) =>
  visits.filter((visit) => visit.visitedAt.slice(0, 10) === date);
