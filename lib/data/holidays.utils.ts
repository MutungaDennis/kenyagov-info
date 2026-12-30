// lib/data/holidays.utils.ts

import { Holiday, holidays } from './holidays';

/** All holiday date logic is locked to Kenya's East Africa Time (UTC+3). */
export const KENYA_TIME_ZONE = 'Africa/Nairobi';
const EAT_OFFSET = '+03:00';

/**
 * Today's date in Kenya as a YYYY-MM-DD string, independent of the viewer's
 * browser timezone. String comparisons on this value are lexicographically
 * equivalent to chronological comparisons.
 */
export function getTodayInKenya(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KENYA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Parse a date-only YYYY-MM-DD string as midnight in Kenya (not UTC). */
function parseHolidayDate(dateString: string): Date {
  return new Date(`${dateString}T00:00:00${EAT_OFFSET}`);
}

/** Dynamic panel state: future, today, or last observed. */
export type HolidayHighlightStatus = "upcoming" | "today" | "recent";

export function getNextHoliday(
  allHolidays: Record<number, Holiday[]> = holidays,
  todayInKenya: string = getTodayInKenya(),
): Holiday | null {
  const allHolidayList = Object.values(allHolidays).flat();

  const upcoming = allHolidayList
    .filter((h) => h.date >= todayInKenya)
    .sort((a, b) => a.date.localeCompare(b.date));

  return upcoming[0] || null;
}

/** Most recent holiday that has already occurred (or is today). */
export function getLatestHoliday(
  allHolidays: Record<number, Holiday[]> = holidays,
  todayInKenya: string = getTodayInKenya(),
): Holiday | null {
  const pastOrToday = Object.values(allHolidays)
    .flat()
    .filter((h) => h.date <= todayInKenya)
    .sort((a, b) => b.date.localeCompare(a.date));
  return pastOrToday[0] ?? null;
}

/**
 * Green-panel highlight: today → next upcoming → most recent past.
 */
export function getHolidayHighlight(
  allHolidays: Record<number, Holiday[]> = holidays,
  todayInKenya: string = getTodayInKenya(),
): { holiday: Holiday; status: HolidayHighlightStatus } | null {
  const all = Object.values(allHolidays).flat();

  const onToday = all.find((h) => h.date === todayInKenya);
  if (onToday) return { holiday: onToday, status: "today" };

  const upcoming = all
    .filter((h) => h.date > todayInKenya)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (upcoming) return { holiday: upcoming, status: "upcoming" };

  const latest = getLatestHoliday(allHolidays, todayInKenya);
  if (latest) return { holiday: latest, status: "recent" };

  return null;
}

export function getAvailableYears(allHolidays: Record<number, Holiday[]> = holidays): number[] {
  return Object.keys(allHolidays)
    .map(Number)
    .sort((a, b) => a - b);
}

export function getHolidaysForYear(year: number, allHolidays: Record<number, Holiday[]> = holidays): Holiday[] {
  const yearHolidays = allHolidays[year] || [];
  return [...yearHolidays].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Get upcoming holidays for the current year (from today in Kenya onwards).
 */
export function getUpcomingHolidaysThisYear(allHolidays: Record<number, Holiday[]> = holidays): Holiday[] {
  const currentYear = getCurrentYear();
  const todayInKenya = getTodayInKenya();

  return getHolidaysForYear(currentYear, allHolidays).filter(
    (h) => h.date >= todayInKenya,
  );
}

/**
 * Get past holidays for the current year (before today in Kenya), in reverse chronological order.
 */
export function getPastHolidaysThisYear(allHolidays: Record<number, Holiday[]> = holidays): Holiday[] {
  const currentYear = getCurrentYear();
  const todayInKenya = getTodayInKenya();

  return getHolidaysForYear(currentYear, allHolidays)
    .filter((h) => h.date < todayInKenya)
    .reverse();
}

/**
 * Get holidays for a past year in reverse chronological order (December to January).
 */
export function getPastYearHolidays(year: number, allHolidays: Record<number, Holiday[]> = holidays): Holiday[] {
  return getHolidaysForYear(year, allHolidays).reverse();
}

/**
 * Format an ISO date string to a readable format (e.g., "1 January 2026").
 */
export function formatDate(dateString: string): string {
  return parseHolidayDate(dateString).toLocaleDateString('en-GB', {
    timeZone: KENYA_TIME_ZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Format a date without the year (e.g., "1 January").
 * Used in tables where the year is already in the section heading.
 */
export function formatDateShort(dateString: string): string {
  return parseHolidayDate(dateString).toLocaleDateString('en-GB', {
    timeZone: KENYA_TIME_ZONE,
    day: 'numeric',
    month: 'long',
  });
}

/**
 * Get the day of the week for a date (e.g., "Monday").
 */
export function getDayOfWeek(dateString: string): string {
  return parseHolidayDate(dateString).toLocaleDateString('en-GB', {
    timeZone: KENYA_TIME_ZONE,
    weekday: 'long',
  });
}

/**
 * Get the symbol/notation for a holiday type.
 */
export function getHolidaySymbol(type: Holiday['type']): string {
  switch (type) {
    case 'religious': return '*';
    case 'designated': return '**';
    case 'special': return '†';
    default: return '';
  }
}

/** Current year in Kenya (EAT), independent of the viewer's timezone. */
export function getCurrentYear(): number {
  return Number(getTodayInKenya().slice(0, 4));
}

export function getDefaultDisplayYear(allHolidays: Record<number, Holiday[]> = holidays): number {
  const currentYear = getCurrentYear();
  const availableYears = getAvailableYears(allHolidays);

  if (availableYears.includes(currentYear)) {
    return currentYear;
  }

  const futureYears = availableYears.filter(y => y >= currentYear);
  return futureYears[0] || availableYears[0];
}

/**
 * Get the range of past years to display (from currentYear-1 down to 2020).
 */
export function getPastYearsRange(startYear: number = 2020): number[] {
  const currentYear = getCurrentYear();
  const years: number[] = [];
  for (let year = currentYear - 1; year >= startYear; year--) {
    years.push(year);
  }
  return years;
}
