/**
 * Festival / public-holiday layer. Per-year data packs are loaded only
 * through this subpath (`nepali-miti/festivals`), keeping the core tiny.
 */
import {
  assertBsDate,
  bsToSerial,
  isWorkingDay as coreIsWorkingDay,
  nextWorkday as coreNextWorkday,
  previousWorkday as corePreviousWorkday,
  workdaysBetween as coreWorkdaysBetween,
  type AdDate,
  type BsDate,
  type WeekendOptions,
} from "./core.js";
import { InvalidDateError } from "./errors.js";
import { FESTIVALS_2083 } from "./data/festivals-2083.js";

export type FestivalType = "public-holiday" | "festival";
export type VerificationStatus = "official" | "provisional" | "unverified";

export interface Festival {
  readonly id: string;
  readonly bs: BsDate;
  readonly ad: AdDate;
  readonly name: { readonly en: string; readonly ne: string; readonly roman: string };
  readonly type: FestivalType;
  /** Who/where the holiday applies to, e.g. "national", "kathmandu-valley". */
  readonly scope: string;
  readonly description: { readonly en: string; readonly ne: string };
  readonly wish: { readonly en: string; readonly ne: string };
  readonly source: string;
  readonly verification: VerificationStatus;
  readonly lastChecked: string;
}

const PACKS: ReadonlyMap<number, readonly Festival[]> = new Map([[2083, FESTIVALS_2083]]);

/** BS years with a festival data pack. */
export function festivalYears(): number[] {
  return [...PACKS.keys()];
}

export interface FestivalFilterOptions {
  /** Scope or scopes to include, e.g. "national" or ["national", "kathmandu-valley"]. */
  scope?: string | readonly string[];
  /** Type or types to include. */
  type?: FestivalType | readonly FestivalType[];
}
const FESTIVAL_TYPES: readonly string[] = Object.freeze(["public-holiday", "festival"]);
function filterPredicate(
  options?: FestivalFilterOptions,
): (f: Festival) => boolean {
  if (options !== undefined && (typeof options !== "object" || options === null || Array.isArray(options)))
    throw new InvalidDateError("Options must be an object");
  const toList = (value: unknown, name: string): string[] | undefined => {
    if (value === undefined) return undefined;
    const list = Array.isArray(value) ? value : [value];
    if (list.length > 32) throw new InvalidDateError(`${name} filter has too many entries`);
    for (const item of list) {
      if (typeof item !== "string" || item.length === 0 || item.length > 64)
        throw new InvalidDateError(`${name} filter entries must be short strings`);
    }
    return [...list];
  };
  const scopes = toList(options?.scope, "scope");
  const types = toList(options?.type, "type");
  if (types) {
    for (const t of types) {
      if (!FESTIVAL_TYPES.includes(t)) throw new InvalidDateError("Unknown festival type filter");
    }
  }
  return (f) =>
    (scopes === undefined || scopes.includes(f.scope)) &&
    (types === undefined || types.includes(f.type));
}

/** All festivals in a BS year (empty array if no pack for that year). */
export function festivalsInYear(
  year: number,
  options?: FestivalFilterOptions,
): readonly Festival[] {
  if (!Number.isSafeInteger(year)) throw new InvalidDateError("year must be an integer");
  const pack = PACKS.get(year) ?? [];
  return options === undefined ? pack : pack.filter(filterPredicate(options));
}

/** Festivals falling on a BS date, optionally filtered by scope/type. */
export function festivalsOn(date: BsDate, options?: FestivalFilterOptions): Festival[] {
  const d = assertBsDate(date);
  const matches = filterPredicate(options);
  return festivalsInYear(d.year).filter(
    (f) => f.bs.month === d.month && f.bs.day === d.day && matches(f),
  );
}

/** True if the date is a public holiday in the data pack (filterable scope). */
export function isPublicHoliday(date: BsDate, options?: FestivalFilterOptions): boolean {
  filterPredicate(options); // validate shape before spreading
  return festivalsOn(date, { ...options, type: "public-holiday" }).length > 0;
}

/** Next `count` festivals on/after `from` (across packed years). */
export function upcomingFestivals(
  from: BsDate,
  count = 5,
  options?: FestivalFilterOptions,
): Festival[] {
  const d = assertBsDate(from);
  if (!Number.isSafeInteger(count) || count < 0 || count > 366) {
    throw new InvalidDateError("count must be an integer between 0 and 366");
  }
  const matches = filterPredicate(options);
  const start = bsToSerial(d);
  const all: Festival[] = [];
  for (const pack of PACKS.values()) {
    for (const f of pack) if (bsToSerial(f.bs) >= start && matches(f)) all.push(f);
  }
  all.sort((a, b) => bsToSerial(a.bs) - bsToSerial(b.bs));
  return all.slice(0, count);
}

/**
 * Public holidays from start to end inclusive, sorted. Scope/type filters
 * apply; without a type filter only public holidays are returned.
 */
export function holidaysBetween(
  start: BsDate,
  end: BsDate,
  options?: FestivalFilterOptions,
): Festival[] {
  const s = bsToSerial(start);
  const e = bsToSerial(end);
  if (s > e) throw new InvalidDateError("Interval start is after its end");
  filterPredicate(options); // validate shape before spreading
  const matches = filterPredicate(
    options?.type === undefined ? { ...options, type: "public-holiday" } : options,
  );
  const all: Festival[] = [];
  for (const pack of PACKS.values()) {
    for (const f of pack) {
      const serial = bsToSerial(f.bs);
      if (serial >= s && serial <= e && matches(f)) all.push(f);
    }
  }
  all.sort((a, b) => bsToSerial(a.bs) - bsToSerial(b.bs));
  return all;
}

/*
 * Holiday-aware workdays. Default scope is "national" only, so scoped
 * holidays (Kathmandu Valley, women employees, ...) do not silently make
 * a day non-working for everyone; pass scope to include them. Dates in
 * years without a data pack have no known holidays.
 */
export interface HolidayWorkdayOptions extends WeekendOptions {
  scope?: string | readonly string[];
}
function holidayWorkdayOptions(options?: HolidayWorkdayOptions) {
  if (options !== undefined && (typeof options !== "object" || options === null || Array.isArray(options)))
    throw new InvalidDateError("Options must be an object");
  const scope = options?.scope === undefined ? "national" : options.scope;
  // Validate scope shape early via the filter builder.
  filterPredicate({ scope });
  return {
    weekend: options?.weekend,
    isHoliday: (date: BsDate) => isPublicHoliday(date, { scope }),
  };
}
export function isWorkingDay(date: BsDate, options?: HolidayWorkdayOptions): boolean {
  return coreIsWorkingDay(date, holidayWorkdayOptions(options));
}
export function nextWorkday(date: BsDate, options?: HolidayWorkdayOptions): BsDate {
  return coreNextWorkday(date, holidayWorkdayOptions(options));
}
export function previousWorkday(date: BsDate, options?: HolidayWorkdayOptions): BsDate {
  return corePreviousWorkday(date, holidayWorkdayOptions(options));
}
export function workdaysBetween(
  start: BsDate,
  end: BsDate,
  options?: HolidayWorkdayOptions,
): number {
  return coreWorkdaysBetween(start, end, holidayWorkdayOptions(options));
}

const MAX_ICAL_EVENTS = 366;
const MAX_ICAL_FIELD = 500;

function icalEscape(value: unknown): string {
  if (typeof value !== "string") throw new InvalidDateError("iCalendar field must be a string");
  // Strip control chars, cap length, escape per RFC 5545 §3.3.11.
  let out = "";
  for (const ch of value.slice(0, MAX_ICAL_FIELD)) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 && ch !== "\n") continue;
    if (ch === "\\") out += "\\\\";
    else if (ch === ";") out += "\\;";
    else if (ch === ",") out += "\\,";
    else if (ch === "\n") out += "\\n";
    else out += ch;
  }
  return out;
}

function pad(n: number, w = 2): string {
  return String(n).padStart(w, "0");
}

/**
 * RFC 5545 iCalendar string with one all-day VEVENT per festival.
 * Input is treated as untrusted: fields are validated, length-capped and
 * escaped, so a crafted name cannot inject extra calendar properties.
 */
export function toICalendar(festivals: readonly Festival[]): string {
  if (!Array.isArray(festivals) || festivals.length > MAX_ICAL_EVENTS) {
    throw new InvalidDateError("festivals must be an array of at most 366 entries");
  }
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//nepali-miti//festivals//EN",
    "CALSCALE:GREGORIAN",
  ];
  for (const f of festivals) {
    if (f === null || typeof f !== "object") throw new InvalidDateError("invalid festival entry");
    const bs = assertBsDate(f.bs);
    const ad = f.ad;
    if (
      ad === null || typeof ad !== "object" ||
      !Number.isSafeInteger(ad.year) || !Number.isSafeInteger(ad.month) || !Number.isSafeInteger(ad.day) ||
      ad.year < 1 || ad.year > 9999 || ad.month < 1 || ad.month > 12 || ad.day < 1 || ad.day > 31
    ) throw new InvalidDateError("invalid festival AD date");
    // UID: keep only safe id characters (a-z, 0-9, hyphen).
    let id = "";
    for (const ch of String(f.id ?? "").slice(0, 100)) {
      const c = ch.codePointAt(0) ?? 0;
      if ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || ch === "-") id += ch;
    }
    if (!id) throw new InvalidDateError("invalid festival id");
    const summary = icalEscape(f.name?.en);
    const desc = icalEscape(
      `${f.description?.en ?? ""} BS ${bs.year}-${pad(bs.month)}-${pad(bs.day)}. Source: ${typeof f.source === "string" ? f.source.slice(0, 200) : ""}`,
    );
    lines.push(
      "BEGIN:VEVENT",
      `UID:${id}-${bs.year}@nepali-miti`,
      `DTSTART;VALUE=DATE:${pad(ad.year, 4)}${pad(ad.month)}${pad(ad.day)}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${desc}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

export { FESTIVALS_2083 };
