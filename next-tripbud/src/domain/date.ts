import { isValidCalendarDate } from "@/contracts/trips";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function isDateRangeValid(startDate: string, endDate: string): boolean {
  if (!isValidCalendarDate(startDate) || !isValidCalendarDate(endDate)) {
    return false;
  }
  return endDate >= startDate;
}

export function isDateWithinRange(
  date: string,
  startDate: string,
  endDate: string,
): boolean {
  if (
    !isValidCalendarDate(date) ||
    !isValidCalendarDate(startDate) ||
    !isValidCalendarDate(endDate)
  ) {
    return false;
  }
  return date >= startDate && date <= endDate;
}

export function getTodayCalendarDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatCalendarDateForDisplay(calendarDate: string): string {
  if (!isValidCalendarDate(calendarDate)) {
    return calendarDate;
  }
  const [yearStr, monthStr, dayStr] = calendarDate.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const weekday = WEEKDAYS[utcDate.getUTCDay()];
  const monthName = MONTHS[utcDate.getUTCMonth()];
  const paddedDay = String(day).padStart(2, "0");

  return `${weekday} ${monthName} ${paddedDay} ${year}`;
}
