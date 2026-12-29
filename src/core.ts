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

/*
 * Security notes:
 * - Every public entry point validates types with Number.isSafeInteger, so
 *   NaN, Infinity, floats, strings, BigInt and huge magnitudes are rejected
 *   before any arithmetic (no overflow, no unbounded loops).
 * - Date objects are read exactly once and copied, so malicious getters
 *   cannot change values between validation and use (TOCTOU), and caller
 *   objects are never mutated or retained.
 * - Error messages never echo untrusted input (no log injection, no
 *   throwing toString/JSON.stringify on attacker objects).
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function assertOptions(options: unknown): void {
  if (options !== undefined && !isRecord(options))
    throw new InvalidDateError("Options must be an object");
}

/** "official" for approved years, "provisional" for future unapproved ones. */
export function yearStatus(year: number): "official" | "provisional" {
  assertYearInRange(year);
  return year >= PROVISIONAL_FROM_YEAR ? "provisional" : "official";
}
export function isProvisionalYear(year: number): boolean {
  return yearStatus(year) === "provisional";
}

function assertYearInRange(year: number): void {
  if (!Number.isSafeInteger(year)) throw new InvalidDateError("Year must be an integer");
  if (year < MIN_BS_YEAR || year > MAX_BS_YEAR)
    throw new DateOutOfRangeError(`BS year outside supported ${MIN_BS_YEAR}-${MAX_BS_YEAR}`);
}
function assertMonth(month: number): void {
  if (!Number.isSafeInteger(month) || month < 1 || month > 12)
    throw new InvalidDateError("Month must be an integer 1-12");
}

export function daysInMonth(year: number, month: number): number {
  assertYearInRange(year);
  assertMonth(month);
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
/** Validate and return a fresh copy; the caller's object is never retained. */
export function assertBsDate(date: BsDate): BsDate {
  if (!isRecord(date)) throw new InvalidDateError("Date must be an object");
  const year = date.year as number;
  const month = date.month as number;
  const day = date.day as number;
  assertYearInRange(year);
  assertMonth(month);
  const dim = monthLength(year - MIN_BS_YEAR, month - 1);
  if (!Number.isSafeInteger(day) || day < 1 || day > dim)
    throw new InvalidDateError(`Day must be an integer 1-${dim} for that BS month`);
  return { year, month, day };
}

/**
 * Serial day number: days since BS 1970-01-01 (= AD 1913-04-13, a Sunday).
 * This is the shared pivot every calendar converts through, so future
 * calendar modules can plug in without touching this core.
 */
export function bsToSerial(date: BsDate): number {
  const d = assertBsDate(date);
  let serial = yearStartSerial(d.year - MIN_BS_YEAR);
  for (let m = 1; m < d.month; m++) serial += monthLength(d.year - MIN_BS_YEAR, m - 1);
  return serial + d.day - 1;
}

function assertSerial(serial: number): void {
  if (!Number.isSafeInteger(serial)) throw new InvalidDateError("Serial must be an integer");
  if (serial < 0 || serial >= TOTAL_DAYS)
    throw new DateOutOfRangeError(`Serial outside BS ${MIN_BS_YEAR}-${MAX_BS_YEAR}`);
}
export function serialToBs(serial: number): BsDate {
  assertSerial(serial);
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

const AD_MONTH_DAYS: readonly number[] = Object.freeze([
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
]);
/** Validate and return a fresh copy, or null. AD years are bounded 1-9999. */
function copyAdDate(date: AdDate): AdDate | null {
  if (!isRecord(date)) return null;
  const year = date.year as number;
  const month = date.month as number;
  const day = date.day as number;
  if (!Number.isSafeInteger(year) || year < 1 || year > 9999) return null;
  if (!Number.isSafeInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isSafeInteger(day)) return null;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const dim = AD_MONTH_DAYS[month - 1] + (month === 2 && leap ? 1 : 0);
  if (day < 1 || day > dim) return null;
  return { year, month, day };
}
export function isValidAdDate(date: AdDate): boolean {
  try {
    return copyAdDate(date) !== null;
  } catch {
    return false;
  }
}
export function assertAdDate(date: AdDate): AdDate {
  const copy = copyAdDate(date);
  if (copy === null) throw new InvalidDateError("Not a real AD date");
  return copy;
}

export function adToSerial(date: AdDate): number {
  const d = assertAdDate(date);
  return daysFromCivil(d.year, d.month, d.day) - ANCHOR_CIVIL_DAYS;
}
export function serialToAd(serial: number): AdDate {
  assertSerial(serial);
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
  return bsToSerial(date) % 7; // serial 0 was a Sunday, serial is never negative
}

/* Arithmetic. Magnitudes are capped at the supported range up front so no
   input can cause overflow or a long loop. */
function assertDelta(value: number, max: number, name: string): void {
  if (!Number.isSafeInteger(value)) throw new InvalidDateError(`${name} must be an integer`);
  if (value > max || value < -max)
    throw new DateOutOfRangeError(`${name} outside supported range`);
}
export function addDays(date: BsDate, days: number): BsDate {
  assertDelta(days, TOTAL_DAYS, "Days");
  return serialToBs(bsToSerial(date) + days);
}
export function addMonths(date: BsDate, months: number): BsDate {
  const d = assertBsDate(date);
  assertDelta(months, (MAX_BS_YEAR - MIN_BS_YEAR + 1) * 12, "Months");
  const total = d.year * 12 + (d.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = total - year * 12 + 1;
  assertYearInRange(year);
  return { year, month, day: Math.min(d.day, daysInMonth(year, month)) };
}
export function addYears(date: BsDate, years: number): BsDate {
  assertDelta(years, MAX_BS_YEAR - MIN_BS_YEAR + 1, "Years");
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
  const x = assertBsDate(a);
  const y = assertBsDate(b);
  return x.year === y.year && x.month === y.month && x.day === y.day;
}
export function startOfMonth(date: BsDate): BsDate {
  const d = assertBsDate(date);
  return { year: d.year, month: d.month, day: 1 };
}
export function endOfMonth(date: BsDate): BsDate {
  const d = assertBsDate(date);
  return { year: d.year, month: d.month, day: daysInMonth(d.year, d.month) };
}
export function startOfYear(date: BsDate): BsDate {
  const d = assertBsDate(date);
  return { year: d.year, month: 1, day: 1 };
}
export function endOfYear(date: BsDate): BsDate {
  const d = assertBsDate(date);
  return { year: d.year, month: 12, day: daysInMonth(d.year, 12) };
}

/* Weekends / workdays (Nepal default: Saturday weekend) */
export interface WeekendOptions {
  /** Weekday numbers treated as weekend. Default [6] (Saturday). */
  weekend?: readonly number[];
}
function weekendSet(options?: WeekendOptions): ReadonlySet<number> {
  assertOptions(options);
  const w = options?.weekend;
  if (w === undefined) return new Set([6]);
  // Must be a real, short array: rejects strings and custom/infinite iterables.
  if (!Array.isArray(w) || w.length > 32)
    throw new InvalidDateError("Weekend must be an array of weekday numbers 0-6");
  const set = new Set<number>();
  for (const d of w) {
    if (!Number.isSafeInteger(d) || d < 0 || d > 6)
      throw new InvalidDateError("Weekend day must be an integer 0-6");
    set.add(d);
  }
  if (set.size >= 7) throw new InvalidDateError("Weekend cannot cover every day");
  return set;
}
export function isWeekend(date: BsDate, options?: WeekendOptions): boolean {
  return weekendSet(options).has(weekday(date));
}
export interface WorkdayOptions extends WeekendOptions {
  /**
   * Extra non-working-day test, e.g. public holidays from
   * `nepali-miti/festivals`. Receives a fresh copy; must return a boolean.
   */
  isHoliday?: (date: BsDate) => boolean;
}
function holidayPredicate(options?: WorkdayOptions): ((date: BsDate) => boolean) | undefined {
  assertOptions(options);
  const fn = options?.isHoliday;
  if (fn !== undefined && typeof fn !== "function")
    throw new InvalidDateError("isHoliday must be a function");
  return fn;
}
function isWorkingSerial(
  serial: number,
  weekend: ReadonlySet<number>,
  isHoliday?: (date: BsDate) => boolean,
): boolean {
  if (weekend.has(serial % 7)) return false;
  if (isHoliday) {
    const result: unknown = isHoliday(serialToBs(serial));
    if (typeof result !== "boolean")
      throw new InvalidDateError("isHoliday must return a boolean");
    if (result) return false;
  }
  return true;
}
export function isWorkday(date: BsDate, options?: WeekendOptions): boolean {
  return !isWeekend(date, options);
}
/** Working day = not weekend and not a holiday (predicate, if given). */
export function isWorkingDay(date: BsDate, options?: WorkdayOptions): boolean {
  const serial = bsToSerial(date);
  return isWorkingSerial(serial, weekendSet(options), holidayPredicate(options));
}
export function addWorkdays(date: BsDate, days: number, options?: WorkdayOptions): BsDate {
  let current = assertBsDate(date);
  assertDelta(days, TOTAL_DAYS, "Days");
  const weekend = weekendSet(options);
  const isHoliday = holidayPredicate(options);
  const step = days < 0 ? -1 : 1;
  let remaining = Math.abs(days);
  while (remaining > 0) {
    current = addDays(current, step); // throws once the supported range ends
    if (isWorkingSerial(bsToSerial(current), weekend, isHoliday)) remaining--;
  }
  return current;
}
const MAX_WORKDAY_SEARCH = 3660;
function stepToWorkday(date: BsDate, step: 1 | -1, options?: WorkdayOptions): BsDate {
  const weekend = weekendSet(options);
  const isHoliday = holidayPredicate(options);
  let serial = bsToSerial(date);
  for (let i = 0; i < MAX_WORKDAY_SEARCH; i++) {
    serial += step;
    if (serial < 0 || serial >= TOTAL_DAYS)
      throw new DateOutOfRangeError(`No working day within BS ${MIN_BS_YEAR}-${MAX_BS_YEAR}`);
    if (isWorkingSerial(serial, weekend, isHoliday)) return serialToBs(serial);
  }
  throw new InvalidDateError("No working day found within the search limit");
}
/** First working day strictly after the date. */
export function nextWorkday(date: BsDate, options?: WorkdayOptions): BsDate {
  return stepToWorkday(date, 1, options);
}
/** First working day strictly before the date. */
export function previousWorkday(date: BsDate, options?: WorkdayOptions): BsDate {
  return stepToWorkday(date, -1, options);
}
/**
 * Signed working days after `start` up to and including `end`
 * (negative when end is before start).
 */
export function workdaysBetween(start: BsDate, end: BsDate, options?: WorkdayOptions): number {
  const s = bsToSerial(start);
  const e = bsToSerial(end);
  const weekend = weekendSet(options);
  const isHoliday = holidayPredicate(options);
  const step = e >= s ? 1 : -1;
  let count = 0;
  for (let serial = s + step; step > 0 ? serial <= e : serial >= e; serial += step) {
    if (isWorkingSerial(serial, weekend, isHoliday)) count += step;
  }
  return count;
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
  assertOptions(options);
  const weekStart = options?.weekStart === undefined ? 0 : options.weekStart;
  if (!Number.isSafeInteger(weekStart) || weekStart < 0 || weekStart > 6)
    throw new InvalidDateError("weekStart must be an integer 0-6");
  const weekend = weekendSet(options);
  const firstSerial = bsToSerial({ year, month, day: 1 });
  const lead = (((firstSerial % 7) - weekStart) % 7 + 7) % 7;
  const cells: GridCell[] = [];
  const total = Math.ceil((lead + dim) / 7) * 7;
  for (let i = 0; i < total; i++) {
    const serial = firstSerial - lead + i;
    const date = serialToBs(serial);
    const wd = serial % 7;
    cells.push({
      date,
      inMonth: date.year === year && date.month === month,
      weekday: wd,
      isWeekend: weekend.has(wd),
    });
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
  const d = assertBsDate(date);
  assertOptions(options);
  const startMonth = options?.startMonth === undefined ? 4 : options.startMonth;
  if (!Number.isSafeInteger(startMonth) || startMonth < 1 || startMonth > 12)
    throw new InvalidDateError("startMonth must be an integer 1-12");
  const startYear = d.month >= startMonth ? d.year : d.year - 1;
  const monthInFiscalYear = ((d.month - startMonth + 12) % 12) + 1;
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
  const b = assertBsDate(birth);
  const o = assertBsDate(on);
  if (isAfter(b, o)) throw new InvalidDateError("Birth date is after the given date");
  let years = o.year - b.year;
  let cursor = addYears(b, years);
  if (isAfter(cursor, o)) cursor = addYears(b, --years);
  let months = 0;
  while (months < 11 && !isAfter(addMonths(cursor, months + 1), o)) months++;
  cursor = addMonths(cursor, months);
  return { years, months, days: diffDays(cursor, o) };
}
/** Days from `from` until `target` (negative if target already passed). */
export function daysUntil(target: BsDate, from: BsDate = todayBs()): number {
  return diffDays(from, target);
}

/** Today's BS date in an explicit timezone (default Asia/Kathmandu). */
export function todayBs(timeZone = "Asia/Kathmandu", now: Date = new Date()): BsDate {
  if (typeof timeZone !== "string" || timeZone.length === 0 || timeZone.length > 100)
    throw new InvalidDateError("Time zone must be an IANA name string");
  if (!(now instanceof Date) || !Number.isFinite(now.getTime()))
    throw new InvalidDateError("now must be a valid Date");
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
  } catch {
    // Intl throws RangeError for unknown zones; surface a typed error and
    // never echo the untrusted zone string.
    throw new InvalidDateError("Unknown time zone");
  }
  const get = (t: string): number => {
    const value = parts.find((p) => p.type === t)?.value ?? "";
    return /^[0-9]{1,6}$/.test(value) ? Number(value) : NaN;
  };
  return adToBs({ year: get("year"), month: get("month"), day: get("day") });
}

/* Intervals and comparison helpers */
export function isSameDay(a: BsDate, b: BsDate): boolean {
  return isEqual(a, b);
}
export function isSameMonth(a: BsDate, b: BsDate): boolean {
  const x = assertBsDate(a);
  const y = assertBsDate(b);
  return x.year === y.year && x.month === y.month;
}
export function isSameYear(a: BsDate, b: BsDate): boolean {
  return assertBsDate(a).year === assertBsDate(b).year;
}
/** Inclusive on both ends. Throws if start is after end. */
export function isWithinIntervalBs(date: BsDate, start: BsDate, end: BsDate): boolean {
  const s = bsToSerial(start);
  const e = bsToSerial(end);
  if (s > e) throw new InvalidDateError("Interval start is after its end");
  const d = bsToSerial(date);
  return d >= s && d <= e;
}
export const MAX_INTERVAL_DAYS = 3660;
/** Every day from start to end inclusive. Capped to prevent huge arrays. */
export function eachDayOfIntervalBs(start: BsDate, end: BsDate): BsDate[] {
  const s = bsToSerial(start);
  const e = bsToSerial(end);
  if (s > e) throw new InvalidDateError("Interval start is after its end");
  if (e - s + 1 > MAX_INTERVAL_DAYS)
    throw new InvalidDateError(`Interval exceeds ${MAX_INTERVAL_DAYS} days`);
  const out: BsDate[] = [];
  for (let serial = s; serial <= e; serial++) out.push(serialToBs(serial));
  return out;
}
function assertDateArray(dates: readonly BsDate[]): BsDate[] {
  if (!Array.isArray(dates) || dates.length === 0 || dates.length > 10000)
    throw new InvalidDateError("Dates must be a non-empty array of at most 10000 entries");
  return dates.map((d) => assertBsDate(d));
}
export function minBs(dates: readonly BsDate[]): BsDate {
  const list = assertDateArray(dates);
  return list.reduce((best, d) => (bsToSerial(d) < bsToSerial(best) ? d : best));
}
export function maxBs(dates: readonly BsDate[]): BsDate {
  const list = assertDateArray(dates);
  return list.reduce((best, d) => (bsToSerial(d) > bsToSerial(best) ? d : best));
}
export function clampBs(date: BsDate, start: BsDate, end: BsDate): BsDate {
  const s = bsToSerial(start);
  const e = bsToSerial(end);
  if (s > e) throw new InvalidDateError("Interval start is after its end");
  const d = bsToSerial(date);
  return serialToBs(Math.min(e, Math.max(s, d)));
}

/* Month-end and fiscal ranges */
export function monthEndBs(date: BsDate): BsDate {
  return endOfMonth(date);
}
/** First month-end strictly after the given date. */
export function nextMonthEnd(date: BsDate): BsDate {
  const d = assertBsDate(date);
  const end = endOfMonth(d);
  return isAfter(end, d) ? end : endOfMonth(addMonths(d, 1));
}
function fiscalStartMonth(options?: FiscalOptions): number {
  assertOptions(options);
  const startMonth = options?.startMonth === undefined ? 4 : options.startMonth;
  if (!Number.isSafeInteger(startMonth) || startMonth < 1 || startMonth > 12)
    throw new InvalidDateError("startMonth must be an integer 1-12");
  return startMonth;
}
/** 1-12, position of the date's month inside its fiscal year. */
export function fiscalMonthIndex(date: BsDate, options?: FiscalOptions): number {
  return fiscalYear(date, options).monthInFiscalYear;
}
export interface DateRange {
  start: BsDate;
  end: BsDate;
}
export interface FiscalRange extends DateRange {
  startYear: number;
  label: string;
}
/** Whole fiscal year containing the date (Shrawan-Ashadh by default). */
export function fiscalYearRange(date: BsDate, options?: FiscalOptions): FiscalRange {
  const fy = fiscalYear(date, options);
  const startMonth = fiscalStartMonth(options);
  const start = assertBsDate({ year: fy.startYear, month: startMonth, day: 1 });
  const end = endOfMonth(addMonths(start, 11));
  return { start, end, startYear: fy.startYear, label: fy.label };
}
export interface FiscalQuarterRange extends FiscalRange {
  quarter: 1 | 2 | 3 | 4;
}
/** Fiscal quarter (3 BS months) containing the date. */
export function fiscalQuarterRange(date: BsDate, options?: FiscalOptions): FiscalQuarterRange {
  const fy = fiscalYear(date, options);
  const range = fiscalYearRange(date, options);
  const start = addMonths(range.start, (fy.quarter - 1) * 3);
  return { ...range, start, end: endOfMonth(addMonths(start, 2)), quarter: fy.quarter };
}
/** "2083/84" from a date, or from the fiscal start year as a number. */
export function fiscalYearLabel(dateOrStartYear: BsDate | number, options?: FiscalOptions): string {
  if (typeof dateOrStartYear === "number") {
    assertYearInRange(dateOrStartYear);
    fiscalStartMonth(options);
    return `${dateOrStartYear}/${String((dateOrStartYear + 1) % 100).padStart(2, "0")}`;
  }
  return fiscalYear(dateOrStartYear, options).label;
}

/* Age eligibility and service period */
function assertAgeYears(years: number): void {
  if (!Number.isSafeInteger(years) || years < 0 || years > MAX_BS_YEAR - MIN_BS_YEAR)
    throw new InvalidDateError("Years must be a non-negative integer within the supported range");
}
/** Date the person turns `years` old (day clamped like addYears). */
export function dateAtAge(birth: BsDate, years: number): BsDate {
  assertAgeYears(years);
  return addYears(birth, years);
}
/** True if `years` completed on/before `on` (citizenship, Lok Sewa, ...). */
export function hasReachedAge(birth: BsDate, years: number, on: BsDate = todayBs()): boolean {
  const b = assertBsDate(birth);
  const o = assertBsDate(on);
  assertAgeYears(years);
  if (isAfter(b, o)) return false;
  return !isAfter(addYears(b, years), o);
}
/** Elapsed period as years/months/days, e.g. job service or probation. */
export function servicePeriod(start: BsDate, end: BsDate): Age {
  return ageOn(start, end);
}

/* Recurrence */
export interface RecurrenceOptions {
  /** Include `from` itself when it matches. Default true. */
  inclusive?: boolean;
}
function recurrenceInclusive(options?: RecurrenceOptions): boolean {
  assertOptions(options);
  const v = options?.inclusive;
  if (v !== undefined && typeof v !== "boolean")
    throw new InvalidDateError("inclusive must be a boolean");
  return v === undefined ? true : v;
}
/** Next yearly occurrence of a BS month/day (birthday, anniversary). */
export function nextAnnualBs(date: BsDate, from: BsDate, options?: RecurrenceOptions): BsDate {
  const d = assertBsDate(date);
  const f = assertBsDate(from);
  const inclusive = recurrenceInclusive(options);
  for (const year of [f.year, f.year + 1]) {
    if (year > MAX_BS_YEAR) break;
    const candidate: BsDate = {
      year,
      month: d.month,
      day: Math.min(d.day, daysInMonth(year, d.month)),
    };
    if (isAfter(candidate, f) || (inclusive && isEqual(candidate, f))) return candidate;
  }
  throw new DateOutOfRangeError(`No annual occurrence within BS ${MIN_BS_YEAR}-${MAX_BS_YEAR}`);
}
/** Next date with the given BS day-of-month (salary, EMI, rent), clamped. */
export function monthlyOnDay(day: number, from: BsDate, options?: RecurrenceOptions): BsDate {
  if (!Number.isSafeInteger(day) || day < 1 || day > 32)
    throw new InvalidDateError("Day must be an integer 1-32");
  const f = assertBsDate(from);
  const inclusive = recurrenceInclusive(options);
  for (let offset = 0; offset <= 1; offset++) {
    const base = addMonths({ year: f.year, month: f.month, day: 1 }, offset);
    const candidate: BsDate = {
      year: base.year,
      month: base.month,
      day: Math.min(day, daysInMonth(base.year, base.month)),
    };
    if (isAfter(candidate, f) || (inclusive && isEqual(candidate, f))) return candidate;
  }
  throw new DateOutOfRangeError(`No monthly occurrence within BS ${MIN_BS_YEAR}-${MAX_BS_YEAR}`);
}

/* Week and year-position helpers */
export interface WeekOptions {
  /** First weekday of the week, 0 = Sunday (default) ... 6 = Saturday. */
  weekStart?: number;
}
function weekStartOf(options?: WeekOptions): number {
  assertOptions(options);
  const weekStart = options?.weekStart === undefined ? 0 : options.weekStart;
  if (!Number.isSafeInteger(weekStart) || weekStart < 0 || weekStart > 6)
    throw new InvalidDateError("weekStart must be an integer 0-6");
  return weekStart;
}
export function startOfWeek(date: BsDate, options?: WeekOptions): BsDate {
  const serial = bsToSerial(date);
  const lead = (((serial % 7) - weekStartOf(options)) % 7 + 7) % 7;
  return serialToBs(serial - lead);
}
export function endOfWeek(date: BsDate, options?: WeekOptions): BsDate {
  return addDays(startOfWeek(date, options), 6);
}
/** 1-6, which week row of the month the date falls in. */
export function weekOfMonth(date: BsDate, options?: WeekOptions): number {
  const d = assertBsDate(date);
  const firstWeekday = weekday({ year: d.year, month: d.month, day: 1 });
  const lead = (((firstWeekday - weekStartOf(options)) % 7) + 7) % 7;
  return Math.floor((lead + d.day - 1) / 7) + 1;
}
/** e.g. nthWeekdayOfMonth(2083, 9, 6, 2) = second Saturday; n = -1 = last. */
export function nthWeekdayOfMonth(year: number, month: number, wd: number, n: number): BsDate {
  const dim = daysInMonth(year, month);
  if (!Number.isSafeInteger(wd) || wd < 0 || wd > 6)
    throw new InvalidDateError("Weekday must be an integer 0-6");
  if (!Number.isSafeInteger(n) || n === 0 || n < -1 || n > 5)
    throw new InvalidDateError("n must be 1-5, or -1 for the last");
  const firstWeekday = weekday({ year, month, day: 1 });
  const first = 1 + (((wd - firstWeekday) % 7) + 7) % 7;
  const day = n === -1 ? first + 7 * Math.floor((dim - first) / 7) : first + 7 * (n - 1);
  if (day > dim) throw new InvalidDateError("That weekday does not occur that many times in the month");
  return { year, month, day };
}
export function dayOfYearBs(date: BsDate): number {
  const d = assertBsDate(date);
  return bsToSerial(d) - bsToSerial({ year: d.year, month: 1, day: 1 }) + 1;
}
/** Days after the date until month end (0 on the last day). */
export function daysRemainingInMonth(date: BsDate): number {
  const d = assertBsDate(date);
  return daysInMonth(d.year, d.month) - d.day;
}
/** Days after the date until year end (0 on the last day). */
export function daysRemainingInYear(date: BsDate): number {
  const d = assertBsDate(date);
  return daysInYear(d.year) - dayOfYearBs(d);
}
