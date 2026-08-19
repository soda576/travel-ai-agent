const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const formatLocalDate = (date: Date) => dateKey(date);

export const parseLocalDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const todayLocalDate = (now = new Date()) => dateKey(now);

export const isPastDate = (value: string, today = todayLocalDate()) => value < today;

export const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();

export const calendarDays = (year: number, month: number): Array<{ date: string; day: number; weekday: number }> => {
  const count = daysInMonth(year, month);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(year, month - 1, index + 1);
    return { date: dateKey(date), day: index + 1, weekday: date.getDay() };
  });
};

export const isValidDateRange = (startDate?: string, endDate?: string, today = todayLocalDate()) =>
  Boolean(startDate && endDate && startDate <= endDate && startDate >= today);
