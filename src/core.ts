import {
  MAX_BS_YEAR,
  MIN_BS_YEAR,
  PROVISIONAL_FROM_YEAR,
  TOTAL_DAYS,
  monthLength,
  yearLength,
  yearStartSerial,
} from "./data.js";
import { DateOutOfRangeError, InvalidDateError } from "./errors.js";

/** A Bikram Sambat date. Month is 1-12 (1 = Baisakh), day is 1-32. */
export interface BsDate {
  year: number;
  month: number;
  day: number;
}
/** A Gregorian (AD) date. Month is 1-12, day is 1-31. */
export interface AdDate {
  year: number;
  month: number;
  day: number;
}

export { MAX_BS_YEAR, MIN_BS_YEAR, PROVISIONAL_FROM_YEAR };

/** "official" for approved years, "provisional" for future unapproved ones. */
export function yearStatus(year: number): "official" | "provisional" {
  assertYearInRange(year);
  return year >= PROVISIONAL_FROM_YEAR ? "provisional" : "official";
}
export function isProvisionalYear(year: number): boolean {
  return yearStatus(year) === "provisional";
}

function assertYearInRange(year: number): void {
  if (!Number.isInteger(year)) throw new InvalidDateError(`Year must be an integer, got ${year}`);
  if (year < MIN_BS_YEAR || year > MAX_BS_YEAR)
    throw new DateOutOfRangeError(`BS year ${year} outside supported ${MIN_BS_YEAR}-${MAX_BS_YEAR}`);
}

export function daysInMonth(year: number, month: number): number {
  assertYearInRange(year);
  if (!Number.isInteger(month) || month < 1 || month > 12)
    throw new InvalidDateError(`Month must be 1-12, got ${month}`);
  return monthLength(year - MIN_BS_YEAR, month - 1);
}
export function daysInYear(year: number): number {
  assertYearInRange(year);
  return yearLength(year - MIN_BS_YEAR);
}

export function isValidBsDate(date: BsDate): boolean {
  try {
    assertBsDate(date);
    return true;
  } catch {
    return false;
  }
}
export function assertBsDate(date: BsDate): BsDate {
  if (!date || typeof date !== "object") throw new InvalidDateError("Date must be an object");
  const { year, month, day } = date;
  assertYearInRange(year);
  if (!Number.isInteger(month) || month < 1 || month > 12)
    throw new InvalidDateError(`Month must be 1-12, got ${month}`);
  const dim = monthLength(year - MIN_BS_YEAR, month - 1);
  if (!Number.isInteger(day) || day < 1 || day > dim)
    throw new InvalidDateError(`Day must be 1-${dim} for BS ${year}-${month}, got ${day}`);
  return date;
}

/**
 * Serial day number: days since BS 1970-01-01 (= AD 1913-04-13, a Sunday).
 * This is the shared pivot every calendar converts through, so future
 * calendar modules can plug in without touching this core.
 */
export function bsToSerial(date: BsDate): number {
  assertBsDate(date);
  let serial = yearStartSerial(date.year - MIN_BS_YEAR);
  for (let m = 1; m < date.month; m++) serial += monthLength(date.year - MIN_BS_YEAR, m - 1);
  return serial + date.day - 1;
}

export function serialToBs(serial: number): BsDate {
  if (!Number.isInteger(serial)) throw new InvalidDateError(`Serial must be an integer, got ${serial}`);
  if (serial < 0 || serial >= TOTAL_DAYS)
    throw new DateOutOfRangeError(`Serial ${serial} outside BS ${MIN_BS_YEAR}-${MAX_BS_YEAR}`);
  let lo = 0;
  let hi = MAX_BS_YEAR - MIN_BS_YEAR;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (yearStartSerial(mid) <= serial) lo = mid;
    else hi = mid - 1;
  }
  let rest = serial - yearStartSerial(lo);
  let month = 1;
  while (rest >= monthLength(lo, month - 1)) {
    rest -= monthLength(lo, month - 1);
    month++;
  }
  return { year: MIN_BS_YEAR + lo, month, day: rest + 1 };
}

/* Gregorian conversion via civil-from-days integer arithmetic
   (Howard Hinnant's algorithm), anchored at serial 0 = AD 1913-04-13. */
const ANCHOR_CIVIL_DAYS = daysFromCivil(1913, 4, 13);

function daysFromCivil(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const mp = (m + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe;
}
function civilFromDays(z: number): AdDate {
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, day };
}

const AD_MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function isValidAdDate(date: AdDate): boolean {
  if (!date || typeof date !== "object") return false;
  const { year, month, day } = date;
  if (![year, month, day].every(Number.isInteger)) return false;
  if (month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const dim = AD_MONTH_DAYS[month - 1] + (month === 2 && leap ? 1 : 0);
  return day >= 1 && day <= dim;
}
export function assertAdDate(date: AdDate): AdDate {
  if (!isValidAdDate(date))
    throw new InvalidDateError(`Not a real AD date: ${JSON.stringify(date)}`);
  return date;
}

export function adToSerial(date: AdDate): number {
  assertAdDate(date);
  return daysFromCivil(date.year, date.month, date.day) - ANCHOR_CIVIL_DAYS;
}
export function serialToAd(serial: number): AdDate {
  if (!Number.isInteger(serial)) throw new InvalidDateError(`Serial must be an integer, got ${serial}`);
  return civilFromDays(serial + ANCHOR_CIVIL_DAYS);
}
export function adToBs(date: AdDate): BsDate {
  return serialToBs(adToSerial(date));
}
export function bsToAd(date: BsDate): AdDate {
  return serialToAd(bsToSerial(date));
}

/** Weekday, 0 = Sunday ... 6 = Saturday. */
export function weekday(date: BsDate): number {
  return ((bsToSerial(date) % 7) + 7) % 7; // serial 0 was a Sunday
}

/* Arithmetic */
export function addDays(date: BsDate, days: number): BsDate {
  if (!Number.isInteger(days)) throw new InvalidDateError(`Days must be an integer, got ${days}`);
  return serialToBs(bsToSerial(date) + days);
}
export function addMonths(date: BsDate, months: number): BsDate {
  assertBsDate(date);
  if (!Number.isInteger(months)) throw new InvalidDateError(`Months must be an integer, got ${months}`);
  const total = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = total - year * 12 + 1;
  assertYearInRange(year);
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}
export function addYears(date: BsDate, years: number): BsDate {
  if (!Number.isInteger(years)) throw new InvalidDateError(`Years must be an integer, got ${years}`);
  return addMonths(date, years * 12);
}
/** Signed days from a to b (positive when b is later). */
export function diffDays(a: BsDate, b: BsDate): number {
  return bsToSerial(b) - bsToSerial(a);
}
export function compareBs(a: BsDate, b: BsDate): number {
  return Math.sign(bsToSerial(a) - bsToSerial(b));
}
export function isBefore(a: BsDate, b: BsDate): boolean {
  return compareBs(a, b) < 0;
}
export function isAfter(a: BsDate, b: BsDate): boolean {
  return compareBs(a, b) > 0;
}
export function isEqual(a: BsDate, b: BsDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}
export function startOfMonth(date: BsDate): BsDate {
  assertBsDate(date);
  return { year: date.year, month: date.month, day: 1 };
}
export function endOfMonth(date: BsDate): BsDate {
  assertBsDate(date);
  return { year: date.year, month: date.month, day: daysInMonth(date.year, date.month) };
}
export function startOfYear(date: BsDate): BsDate {
  assertBsDate(date);
  return { year: date.year, month: 1, day: 1 };
}
export function endOfYear(date: BsDate): BsDate {
  assertBsDate(date);
  return { year: date.year, month: 12, day: daysInMonth(date.year, 12) };
}

/* Weekends / workdays (Nepal default: Saturday weekend) */
export interface WeekendOptions {
  /** Weekday numbers treated as weekend. Default [6] (Saturday). */
  weekend?: readonly number[];
}
function weekendSet(options?: WeekendOptions): ReadonlySet<number> {
  const w = options?.weekend ?? [6];
  for (const d of w)
    if (!Number.isInteger(d) || d < 0 || d > 6)
      throw new InvalidDateError(`Weekend day must be 0-6, got ${d}`);
  if (w.length >= 7) throw new InvalidDateError("Weekend cannot cover every day");
  return new Set(w);
}
export function isWeekend(date: BsDate, options?: WeekendOptions): boolean {
  return weekendSet(options).has(weekday(date));
}
export function isWorkday(date: BsDate, options?: WeekendOptions): boolean {
  return !isWeekend(date, options);
}
export function addWorkdays(date: BsDate, days: number, options?: WeekendOptions): BsDate {
  assertBsDate(date);
  if (!Number.isInteger(days)) throw new InvalidDateError(`Days must be an integer, got ${days}`);
  const weekend = weekendSet(options);
  const step = days < 0 ? -1 : 1;
  let remaining = Math.abs(days);
  let current = date;
  while (remaining > 0) {
    current = addDays(current, step);
    if (!weekend.has(weekday(current))) remaining--;
  }
  return current;
}

/* Calendar grid */
export interface GridCell {
  date: BsDate;
  inMonth: boolean;
  weekday: number;
  isWeekend: boolean;
}
export interface GridOptions extends WeekendOptions {
  /** First column weekday, 0 = Sunday (default) ... 6 = Saturday. */
  weekStart?: number;
}
export function calendarGrid(year: number, month: number, options?: GridOptions): GridCell[][] {
  const dim = daysInMonth(year, month);
  const weekStart = options?.weekStart ?? 0;
  if (!Number.isInteger(weekStart) || weekStart < 0 || weekStart > 6)
    throw new InvalidDateError(`weekStart must be 0-6, got ${weekStart}`);
  const weekend = weekendSet(options);
  const firstSerial = bsToSerial({ year, month, day: 1 });
  const lead = (((firstSerial % 7) + 7) % 7 - weekStart + 7) % 7;
  const cells: GridCell[] = [];
  const total = Math.ceil((lead + dim) / 7) * 7;
  for (let i = 0; i < total; i++) {
    const serial = firstSerial - lead + i;
    const date = serialToBs(serial);
    const wd = ((serial % 7) + 7) % 7;
    cells.push({ date, inMonth: date.year === year && date.month === month, weekday: wd, isWeekend: weekend.has(wd) });
  }
  const weeks: GridCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/* Fiscal year (Nepal default: starts Shrawan, month 4) */
export interface FiscalOptions {
  /** BS month the fiscal year starts. Default 4 (Shrawan). */
  startMonth?: number;
}
export interface FiscalYear {
  /** BS year in which the fiscal year starts. */
  startYear: number;
  /** e.g. "2083/84" */
  label: string;
  quarter: 1 | 2 | 3 | 4;
  /** 1-12, position of the month inside the fiscal year. */
  monthInFiscalYear: number;
}
export function fiscalYear(date: BsDate, options?: FiscalOptions): FiscalYear {
  assertBsDate(date);
  const startMonth = options?.startMonth ?? 4;
  if (!Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12)
    throw new InvalidDateError(`startMonth must be 1-12, got ${startMonth}`);
  const startYear = date.month >= startMonth ? date.year : date.year - 1;
  const monthInFiscalYear = ((date.month - startMonth + 12) % 12) + 1;
  return {
    startYear,
    label: `${startYear}/${String((startYear + 1) % 100).padStart(2, "0")}`,
    quarter: (Math.floor((monthInFiscalYear - 1) / 3) + 1) as 1 | 2 | 3 | 4,
    monthInFiscalYear,
  };
}

/* Age and countdown */
export interface Age {
  years: number;
  months: number;
  days: number;
}
export function ageOn(birth: BsDate, on: BsDate): Age {
  assertBsDate(birth);
  assertBsDate(on);
  if (isAfter(birth, on)) throw new InvalidDateError("Birth date is after the given date");
  let years = on.year - birth.year;
  let cursor = addYears(birth, years);
  if (isAfter(cursor, on)) cursor = addYears(birth, --years);
  let months = 0;
  while (months < 11 && !isAfter(addMonths(cursor, months + 1), on)) months++;
  cursor = addMonths(cursor, months);
  return { years, months, days: diffDays(cursor, on) };
}
/** Days from `from` until `target` (negative if target already passed). */
export function daysUntil(target: BsDate, from: BsDate = todayBs()): number {
  return diffDays(from, target);
}

/** Today's BS date in an explicit timezone (default Asia/Kathmandu). */
export function todayBs(timeZone = "Asia/Kathmandu", now: Date = new Date()): BsDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return adToBs({ year: get("year"), month: get("month"), day: get("day") });
}
