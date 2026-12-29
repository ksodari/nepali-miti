/**
 * Festival / public-holiday layer. Per-year data packs are loaded only
 * through this subpath (`nepali-miti/festivals`), keeping the core tiny.
 */
import { assertBsDate, bsToSerial, type AdDate, type BsDate } from "./core.js";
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

/** All festivals in a BS year (empty array if no pack for that year). */
export function festivalsInYear(year: number): readonly Festival[] {
  if (!Number.isSafeInteger(year)) throw new InvalidDateError("year must be an integer");
  return PACKS.get(year) ?? [];
}

/** Festivals falling on a BS date. */
export function festivalsOn(date: BsDate): Festival[] {
  const d = assertBsDate(date);
  return festivalsInYear(d.year).filter(
    (f) => f.bs.month === d.month && f.bs.day === d.day,
  );
}

/** True if the date is a public holiday (any scope) in the data pack. */
export function isPublicHoliday(date: BsDate): boolean {
  return festivalsOn(date).some((f) => f.type === "public-holiday");
}

/** Next `count` festivals on/after `from` (across packed years). */
export function upcomingFestivals(from: BsDate, count = 5): Festival[] {
  const d = assertBsDate(from);
  if (!Number.isSafeInteger(count) || count < 0 || count > 366) {
    throw new InvalidDateError("count must be an integer between 0 and 366");
  }
  const start = bsToSerial(d);
  const all: Festival[] = [];
  for (const pack of PACKS.values()) {
    for (const f of pack) if (bsToSerial(f.bs) >= start) all.push(f);
  }
  all.sort((a, b) => bsToSerial(a.bs) - bsToSerial(b.bs));
  return all.slice(0, count);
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
