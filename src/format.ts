import { adToBs, adToSerial, assertAdDate, assertBsDate, bsToAd, diffDays, weekday, type AdDate, type BsDate } from "./core.js";
import { InvalidFormatError, ParseError } from "./errors.js";

export type Language = "en" | "ne" | "roman";
export type Digits = "latin" | "devanagari";

/*
 * Security notes:
 * - Language/digits/preset are whitelist-checked before any table lookup, so
 *   values like "__proto__" or "constructor" can never reach a prototype.
 * - Exported tables are deeply frozen: one consumer cannot mutate shared
 *   state for others.
 * - Parsing is a bounded linear scanner. No RegExp is ever built from user
 *   input, so there is no regex-injection or ReDoS surface. Input and
 *   pattern are length-capped, token counts are capped, and duplicate
 *   year/month/day fields are rejected.
 * - Error messages never echo untrusted input (log-injection safe).
 */

function freezeNames<T extends Record<string, readonly string[]>>(table: T): Readonly<T> {
  for (const key of Object.keys(table)) Object.freeze(table[key]);
  return Object.freeze(table);
}

export const MONTH_NAMES: Readonly<Record<Language, readonly string[]>> = freezeNames({
  en: ["Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"],
  roman: ["Baisakh", "Jeth", "Asar", "Saun", "Bhadau", "Asoj", "Kattik", "Mangsir", "Pus", "Magh", "Fagun", "Chait"],
  ne: ["बैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मंसिर", "पुष", "माघ", "फागुन", "चैत"],
});
export const WEEKDAY_NAMES: Readonly<Record<Language, readonly string[]>> = freezeNames({
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  roman: ["Aitabar", "Sombar", "Mangalbar", "Budhabar", "Bihibar", "Sukrabar", "Sanibar"],
  ne: ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"],
});

const DEV_DIGITS = "०१२३४५६७८९";
const MAX_DIGIT_TEXT = 100_000;
function assertDigitText(text: string): void {
  if (typeof text !== "string" || text.length > MAX_DIGIT_TEXT)
    throw new InvalidFormatError("Text must be a string within the length limit");
}
export function toNepaliDigits(text: string): string {
  assertDigitText(text);
  return text.replace(/[0-9]/g, (c) => DEV_DIGITS[Number(c)]);
}
export function fromNepaliDigits(text: string): string {
  assertDigitText(text);
  return text.replace(/[०-९]/g, (c) => String(DEV_DIGITS.indexOf(c)));
}

export interface FormatOptions {
  language?: Language;
  /** Default: devanagari for language "ne", latin otherwise. */
  digits?: Digits;
}

export const FORMAT_PRESETS = Object.freeze({
  iso: "YYYY-MM-DD",
  short: "DD/MM/YYYY",
  long: "dddd, DD MMMM YYYY",
  nepaliLong: "dddd, DD MMMM YYYY",
} as const);
export type FormatPreset = keyof typeof FORMAT_PRESETS;

const LANGUAGES: readonly string[] = Object.freeze(["en", "ne", "roman"]);
const MAX_PATTERN = 200;
const MAX_TOKENS = 32;

function resolveOptions(options?: FormatOptions): { language: Language; digits: Digits } {
  if (options !== undefined && (typeof options !== "object" || options === null || Array.isArray(options)))
    throw new InvalidFormatError("Options must be an object");
  const language = options?.language === undefined ? "en" : options.language;
  if (typeof language !== "string" || !LANGUAGES.includes(language))
    throw new InvalidFormatError("language must be en, ne or roman");
  const digits = options?.digits === undefined ? (language === "ne" ? "devanagari" : "latin") : options.digits;
  if (digits !== "latin" && digits !== "devanagari")
    throw new InvalidFormatError("digits must be latin or devanagari");
  return { language: language as Language, digits };
}

type Token =
  | { kind: "literal"; text: string }
  | { kind: "field"; name: string };

const FIELD_TOKENS: readonly string[] = Object.freeze([
  "YYYY", "MMMM", "dddd", "MMM", "ddd", "YY", "MM", "DD", "M", "D",
]);

function assertPattern(pattern: string): void {
  if (typeof pattern !== "string" || pattern.length === 0 || pattern.length > MAX_PATTERN)
    throw new InvalidFormatError(`Pattern must be a string of 1-${MAX_PATTERN} characters`);
  // Reject control characters (including NUL) in patterns.
  for (let i = 0; i < pattern.length; i++) {
    const code = pattern.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) throw new InvalidFormatError("Pattern contains control characters");
  }
}

/** Split a pattern into literal/field tokens. Bounded and linear. */
function tokenize(pattern: string): Token[] {
  assertPattern(pattern);
  const tokens: Token[] = [];
  let i = 0;
  while (i < pattern.length) {
    const ch = pattern[i];
    if (ch === "[") {
      const end = pattern.indexOf("]", i + 1);
      if (end === -1) throw new InvalidFormatError("Unclosed [ in pattern");
      tokens.push({ kind: "literal", text: pattern.slice(i + 1, end) });
      i = end + 1;
    } else if ((ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")) {
      const match = FIELD_TOKENS.find((t) => pattern.startsWith(t, i));
      if (!match) throw new InvalidFormatError("Unknown token in pattern");
      tokens.push({ kind: "field", name: match });
      i += match.length;
    } else {
      tokens.push({ kind: "literal", text: ch });
      i++;
    }
    if (tokens.length > MAX_TOKENS) throw new InvalidFormatError("Pattern has too many tokens");
  }
  return tokens;
}

/**
 * Format a BS date with a custom token pattern.
 * Tokens: YYYY YY MMMM MMM MM M DD D dddd ddd.
 * Wrap literal text in [brackets]. Unknown letter tokens throw.
 */
export function formatBs(date: BsDate, pattern: string, options?: FormatOptions): string {
  const d = assertBsDate(date);
  const { language, digits } = resolveOptions(options);
  const wd = weekday(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  const values: Readonly<Record<string, string>> = Object.freeze({
    YYYY: String(d.year),
    YY: pad(d.year % 100),
    MMMM: MONTH_NAMES[language][d.month - 1],
    MMM: MONTH_NAMES[language][d.month - 1].slice(0, 3),
    MM: pad(d.month),
    M: String(d.month),
    DD: pad(d.day),
    D: String(d.day),
    dddd: WEEKDAY_NAMES[language][wd],
    ddd: WEEKDAY_NAMES[language][wd].slice(0, 3),
  });
  let out = "";
  for (const token of tokenize(pattern)) {
    out += token.kind === "literal" ? token.text : values[token.name];
  }
  return digits === "devanagari" ? toNepaliDigits(out) : out;
}

export function formatPreset(date: BsDate, preset: FormatPreset, options?: FormatOptions): string {
  if (typeof preset !== "string" || !Object.prototype.hasOwnProperty.call(FORMAT_PRESETS, preset))
    throw new InvalidFormatError("Unknown format preset");
  if (options !== undefined && (typeof options !== "object" || options === null || Array.isArray(options)))
    throw new InvalidFormatError("Options must be an object");
  const language = options?.language === undefined ? (preset === "nepaliLong" ? "ne" : "en") : options.language;
  return formatBs(date, FORMAT_PRESETS[preset], { language, digits: options?.digits });
}

/* Parsing: bounded scanner, no user-built RegExp. */

interface NameEntry {
  text: string;
  /** 1-based month or weekday index; 0 for weekday names (value unused). */
  value: number;
}
function nameEntries(
  table: Readonly<Record<Language, readonly string[]>>,
  valued: boolean,
): readonly NameEntry[] {
  const entries: NameEntry[] = [];
  for (const lang of ["en", "roman", "ne"] as Language[]) {
    table[lang].forEach((name, idx) => {
      entries.push({ text: name, value: valued ? idx + 1 : 0 });
      entries.push({ text: name.slice(0, 3), value: valued ? idx + 1 : 0 });
    });
  }
  entries.sort((a, b) => b.text.length - a.text.length);
  return Object.freeze(entries);
}
const MONTH_ENTRIES = nameEntries(MONTH_NAMES, true);
const WEEKDAY_ENTRIES = nameEntries(WEEKDAY_NAMES, false);

/** ASCII-only case fold: avoids Unicode fold confusions (e.g. Kelvin sign). */
function foldAscii(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    out += code >= 65 && code <= 90 ? String.fromCharCode(code + 32) : s[i];
  }
  return out;
}
function isSpace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\u00A0" || ch === "\u3000";
}
function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

interface Fields {
  year?: number;
  month?: number;
  day?: number;
}

/**
 * Parse text written in a custom token pattern back into a BS date.
 * Accepts Latin or Devanagari digits and month/weekday names in any
 * supported language. Strict: the whole input must match, and year,
 * month and day must each appear exactly once.
 */
export function parseBs(input: string, pattern = "YYYY-MM-DD"): BsDate {
  if (typeof input !== "string" || input.length === 0 || input.length > MAX_PATTERN)
    throw new ParseError(`Input must be a string of 1-${MAX_PATTERN} characters`);
  const tokens = tokenize(pattern);

  let yearTokens = 0;
  let monthTokens = 0;
  let dayTokens = 0;
  let weekdayTokens = 0;
  for (const token of tokens) {
    if (token.kind !== "field") continue;
    if (token.name === "YYYY" || token.name === "YY") yearTokens++;
    else if (token.name === "MM" || token.name === "M" || token.name === "MMMM" || token.name === "MMM") monthTokens++;
    else if (token.name === "DD" || token.name === "D") dayTokens++;
    else weekdayTokens++;
  }
  if (yearTokens !== 1 || monthTokens !== 1 || dayTokens !== 1 || weekdayTokens > 2)
    throw new InvalidFormatError("Pattern must contain year, month and day exactly once");

  const text = fromNepaliDigits(input.trim());
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if ((code < 0x20 && code !== 0x09) || code === 0x7f)
      throw new ParseError("Input contains control characters");
  }
  const folded = foldAscii(text);
  const failed = new Set<string>();

  const match = (ti: number, pos: number, fields: Fields): Fields | null => {
    if (ti === tokens.length) return pos === text.length ? fields : null;
    const key = `${ti}:${pos}`;
    if (failed.has(key)) return null;
    const token = tokens[ti];
    let result: Fields | null = null;

    if (token.kind === "literal") {
      if (token.text === " ") {
        let end = pos;
        while (end < text.length && isSpace(text[end])) end++;
        if (end > pos) result = match(ti + 1, end, fields);
      } else if (text.startsWith(token.text, pos)) {
        result = match(ti + 1, pos + token.text.length, fields);
      }
    } else if (token.name === "YYYY" || token.name === "YY") {
      const width = token.name === "YYYY" ? 4 : 2;
      const slice = text.slice(pos, pos + width);
      if (slice.length === width && [...slice].every(isDigit)) {
        const n = Number(slice);
        result = match(ti + 1, pos + width, { ...fields, year: width === 4 ? n : 2000 + n });
      }
    } else if (token.name === "MM" || token.name === "M" || token.name === "DD" || token.name === "D") {
      // Try 2 digits, then 1 (bounded backtracking; at most 3 numeric fields).
      for (const width of [2, 1]) {
        const slice = text.slice(pos, pos + width);
        if (slice.length !== width || ![...slice].every(isDigit)) continue;
        const n = Number(slice);
        const next: Fields =
          token.name === "MM" || token.name === "M" ? { ...fields, month: n } : { ...fields, day: n };
        result = match(ti + 1, pos + width, next);
        if (result) break;
      }
    } else {
      const entries = token.name === "MMMM" || token.name === "MMM" ? MONTH_ENTRIES : WEEKDAY_ENTRIES;
      for (const entry of entries) {
        if (folded.startsWith(foldAscii(entry.text), pos)) {
          const next: Fields = entry.value > 0 ? { ...fields, month: entry.value } : fields;
          result = match(ti + 1, pos + entry.text.length, next);
          if (result) break;
        }
      }
    }
    if (!result) failed.add(key);
    return result;
  };

  const fields = match(0, 0, {});
  if (!fields || fields.year === undefined || fields.month === undefined || fields.day === undefined)
    throw new ParseError("Input does not match the pattern");
  try {
    return assertBsDate({ year: fields.year, month: fields.month, day: fields.day });
  } catch {
    throw new ParseError("Parsed date is not a real BS date");
  }
}

/* String converters, relative distance, dual BS/AD formatting.
   Same rules: strict validation, no regex from input, no echoed input. */

const AD_MONTH_NAMES: Readonly<Record<Language, readonly string[]>> = freezeNames({
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  roman: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ne: ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"],
});

/** Strict ISO AD date: exactly "YYYY-MM-DD", real calendar date only. */
export function parseAd(input: string): AdDate {
  if (typeof input !== "string" || input.length !== 10 || input[4] !== "-" || input[7] !== "-")
    throw new ParseError("AD date must be strict ISO YYYY-MM-DD");
  for (const i of [0, 1, 2, 3, 5, 6, 8, 9]) {
    if (!isDigit(input[i])) throw new ParseError("AD date must be strict ISO YYYY-MM-DD");
  }
  const date: AdDate = {
    year: Number(input.slice(0, 4)),
    month: Number(input.slice(5, 7)),
    day: Number(input.slice(8, 10)),
  };
  try {
    return assertAdDate(date);
  } catch {
    throw new ParseError("Not a real AD date");
  }
}

/** Format an AD date with the same tokens as formatBs. */
export function formatAd(date: AdDate, pattern = "YYYY-MM-DD", options?: FormatOptions): string {
  const d = assertAdDate(date);
  const { language, digits } = resolveOptions(options);
  const wd = ((adToSerial(d) % 7) + 7) % 7; // serial 0 = Sunday
  const pad = (n: number) => String(n).padStart(2, "0");
  const values: Readonly<Record<string, string>> = Object.freeze({
    YYYY: String(d.year).padStart(4, "0"),
    YY: pad(d.year % 100),
    MMMM: AD_MONTH_NAMES[language][d.month - 1],
    MMM: AD_MONTH_NAMES[language][d.month - 1].slice(0, 3),
    MM: pad(d.month),
    M: String(d.month),
    DD: pad(d.day),
    D: String(d.day),
    dddd: WEEKDAY_NAMES[language][wd],
    ddd: WEEKDAY_NAMES[language][wd].slice(0, 3),
  });
  let out = "";
  for (const token of tokenize(pattern)) {
    out += token.kind === "literal" ? token.text : values[token.name];
  }
  return digits === "devanagari" ? toNepaliDigits(out) : out;
}

/** AD string/object -> BS string. Default pattern "YYYY-MM-DD". */
export function adToBsString(
  input: string | AdDate,
  pattern = "YYYY-MM-DD",
  options?: FormatOptions,
): string {
  const ad = typeof input === "string" ? parseAd(input) : assertAdDate(input);
  return formatBs(adToBs(ad), pattern, options);
}
/** BS string/object -> AD string. Default pattern "YYYY-MM-DD". */
export function bsToAdString(
  input: string | BsDate,
  pattern = "YYYY-MM-DD",
  options?: FormatOptions,
): string {
  const bs = typeof input === "string" ? parseBs(input) : assertBsDate(input);
  return formatAd(bsToAd(bs), pattern, options);
}

export interface DistanceOptions extends FormatOptions {
  /** Include "in"/"ago" style suffix. Default true. */
  addSuffix?: boolean;
}
const DISTANCE_WORDS = Object.freeze({
  en: Object.freeze({
    today: "today", tomorrow: "tomorrow", yesterday: "yesterday",
    day: ["day", "days"], month: ["month", "months"], year: ["year", "years"],
    future: (s: string) => `in ${s}`, past: (s: string) => `${s} ago`,
  }),
  ne: Object.freeze({
    today: "आज", tomorrow: "भोलि", yesterday: "हिजो",
    day: ["दिन", "दिन"], month: ["महिना", "महिना"], year: ["वर्ष", "वर्ष"],
    future: (s: string) => `${s}मा`, past: (s: string) => `${s} अगाडि`,
  }),
  roman: Object.freeze({
    today: "aaja", tomorrow: "bholi", yesterday: "hijo",
    day: ["din", "din"], month: ["mahina", "mahina"], year: ["barsha", "barsha"],
    future: (s: string) => `${s}ma`, past: (s: string) => `${s} agadi`,
  }),
});
/**
 * Human distance from `from` to `to`: "in 15 days", "१५ दिनमा",
 * "2 months ago", "tomorrow". Single largest unit, rounded.
 */
export function formatDistanceBs(from: BsDate, to: BsDate, options?: DistanceOptions): string {
  const days = diffDays(from, to);
  const { language, digits } = resolveOptions(options);
  if (options !== undefined && options.addSuffix !== undefined && typeof options.addSuffix !== "boolean")
    throw new InvalidFormatError("addSuffix must be a boolean");
  const addSuffix = options?.addSuffix === undefined ? true : options.addSuffix;
  const words = DISTANCE_WORDS[language];
  if (days === 0) return words.today;
  if (addSuffix && days === 1) return words.tomorrow;
  if (addSuffix && days === -1) return words.yesterday;
  const abs = Math.abs(days);
  let value: number;
  let unit: "day" | "month" | "year";
  if (abs < 30) {
    value = abs;
    unit = "day";
  } else if (abs < 365) {
    value = Math.min(11, Math.max(1, Math.round(abs / 30.44)));
    unit = "month";
  } else {
    value = Math.max(1, Math.round(abs / 365.25));
    unit = "year";
  }
  const number = digits === "devanagari" ? toNepaliDigits(String(value)) : String(value);
  const core = `${number} ${words[unit][value === 1 ? 0 : 1]}`;
  if (!addSuffix) return core;
  return days > 0 ? words.future(core) : words.past(core);
}

export interface DualFormatOptions extends FormatOptions {
  /** BS pattern. Default "DD MMMM YYYY". */
  bsPattern?: string;
  /** AD pattern. Default "DD MMM YYYY". */
  adPattern?: string;
}
/** "15 Poush 2083 (30 Dec 2026)" — BS first, AD in parentheses. */
export function formatDual(date: BsDate | string, options?: DualFormatOptions): string {
  const bs = typeof date === "string" ? parseBs(date) : assertBsDate(date);
  if (options !== undefined && (typeof options !== "object" || options === null || Array.isArray(options)))
    throw new InvalidFormatError("Options must be an object");
  const bsPattern = options?.bsPattern === undefined ? "DD MMMM YYYY" : options.bsPattern;
  const adPattern = options?.adPattern === undefined ? "DD MMM YYYY" : options.adPattern;
  if (typeof bsPattern !== "string" || typeof adPattern !== "string")
    throw new InvalidFormatError("Patterns must be strings");
  const formatOptions: FormatOptions = { language: options?.language, digits: options?.digits };
  return `${formatBs(bs, bsPattern, formatOptions)} (${formatAd(bsToAd(bs), adPattern, formatOptions)})`;
}
