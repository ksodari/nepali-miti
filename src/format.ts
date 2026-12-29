import { assertBsDate, weekday, type BsDate } from "./core.js";
import { InvalidFormatError, ParseError } from "./errors.js";

export type Language = "en" | "ne" | "roman";
export type Digits = "latin" | "devanagari";

export const MONTH_NAMES: Record<Language, readonly string[]> = {
  en: ["Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"],
  roman: ["Baisakh", "Jeth", "Asar", "Saun", "Bhadau", "Asoj", "Kattik", "Mangsir", "Pus", "Magh", "Fagun", "Chait"],
  ne: ["बैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मंसिर", "पुष", "माघ", "फागुन", "चैत"],
};
export const WEEKDAY_NAMES: Record<Language, readonly string[]> = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  roman: ["Aitabar", "Sombar", "Mangalbar", "Budhabar", "Bihibar", "Sukrabar", "Sanibar"],
  ne: ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"],
};

const DEV_DIGITS = "०१२३४५६७८९";
export function toNepaliDigits(text: string): string {
  return text.replace(/[0-9]/g, (c) => DEV_DIGITS[Number(c)]);
}
export function fromNepaliDigits(text: string): string {
  return text.replace(/[०-९]/g, (c) => String(DEV_DIGITS.indexOf(c)));
}

export interface FormatOptions {
  language?: Language;
  /** Default: devanagari for language "ne", latin otherwise. */
  digits?: Digits;
}

export const FORMAT_PRESETS = {
  iso: "YYYY-MM-DD",
  short: "DD/MM/YYYY",
  long: "dddd, DD MMMM YYYY",
  nepaliLong: "dddd, DD MMMM YYYY",
} as const;
export type FormatPreset = keyof typeof FORMAT_PRESETS;

/**
 * Format a BS date with a custom token pattern.
 * Tokens: YYYY YY MMMM MMM MM M DD D dddd ddd.
 * Wrap literal text in [brackets]. Unknown letter tokens throw.
 */
export function formatBs(date: BsDate, pattern: string, options?: FormatOptions): string {
  assertBsDate(date);
  if (typeof pattern !== "string" || pattern.length === 0 || pattern.length > 200)
    throw new InvalidFormatError("Pattern must be a string of 1-200 characters");
  const language = options?.language ?? "en";
  const digits = options?.digits ?? (language === "ne" ? "devanagari" : "latin");
  const wd = weekday(date);
  const pad = (n: number) => String(n).padStart(2, "0");
  const tokens: Record<string, string> = {
    YYYY: String(date.year),
    YY: pad(date.year % 100),
    MMMM: MONTH_NAMES[language][date.month - 1],
    MMM: MONTH_NAMES[language][date.month - 1].slice(0, 3),
    MM: pad(date.month),
    M: String(date.month),
    DD: pad(date.day),
    D: String(date.day),
    dddd: WEEKDAY_NAMES[language][wd],
    ddd: WEEKDAY_NAMES[language][wd].slice(0, 3),
  };
  let out = "";
  let i = 0;
  while (i < pattern.length) {
    const ch = pattern[i];
    if (ch === "[") {
      const end = pattern.indexOf("]", i);
      if (end === -1) throw new InvalidFormatError("Unclosed [ in pattern");
      out += pattern.slice(i + 1, end);
      i = end + 1;
    } else if (/[A-Za-z]/.test(ch)) {
      const match = ["YYYY", "MMMM", "dddd", "MMM", "ddd", "YY", "MM", "DD", "M", "D"].find((t) =>
        pattern.startsWith(t, i),
      );
      if (!match) throw new InvalidFormatError(`Unknown token at position ${i} in pattern`);
      out += tokens[match];
      i += match.length;
    } else {
      out += ch;
      i++;
    }
  }
  return digits === "devanagari" ? toNepaliDigits(out) : out;
}

export function formatPreset(date: BsDate, preset: FormatPreset, options?: FormatOptions): string {
  const language = options?.language ?? (preset === "nepaliLong" ? "ne" : "en");
  return formatBs(date, FORMAT_PRESETS[preset], { ...options, language });
}

/**
 * Parse text written in a custom token pattern back into a BS date.
 * Accepts Latin or Devanagari digits and month/weekday names in any
 * supported language. Strict: the whole input must match, and year,
 * month and day must all be present.
 */
export function parseBs(input: string, pattern = "YYYY-MM-DD"): BsDate {
  if (typeof input !== "string" || input.length === 0 || input.length > 200)
    throw new ParseError("Input must be a string of 1-200 characters");
  if (typeof pattern !== "string" || pattern.length === 0 || pattern.length > 200)
    throw new InvalidFormatError("Pattern must be a string of 1-200 characters");
  const text = fromNepaliDigits(input.trim());
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const nameAlt = (names: readonly (readonly string[])[]) =>
    names.flat().slice().sort((a, b) => b.length - a.length).map(escape).join("|");
  const withShort = (names: readonly (readonly string[])[]) =>
    names.flatMap((list) => [...list, ...list.map((n) => n.slice(0, 3))]);
  const monthAlt = nameAlt([withShort([MONTH_NAMES.en, MONTH_NAMES.roman, MONTH_NAMES.ne])]);
  const weekdayAlt = nameAlt([withShort([WEEKDAY_NAMES.en, WEEKDAY_NAMES.roman, WEEKDAY_NAMES.ne])]);
  const fields: string[] = [];
  let regex = "^";
  let i = 0;
  const tokenRegex: Record<string, string> = {
    YYYY: "(\\d{4})",
    YY: "(\\d{2})",
    MMMM: `(${monthAlt})`,
    MMM: `(${monthAlt})`,
    MM: "(\\d{1,2})",
    M: "(\\d{1,2})",
    DD: "(\\d{1,2})",
    D: "(\\d{1,2})",
    dddd: `(?:${weekdayAlt})`,
    ddd: `(?:${weekdayAlt})`,
  };
  while (i < pattern.length) {
    const ch = pattern[i];
    if (ch === "[") {
      const end = pattern.indexOf("]", i);
      if (end === -1) throw new InvalidFormatError("Unclosed [ in pattern");
      regex += escape(pattern.slice(i + 1, end));
      i = end + 1;
    } else if (/[A-Za-z]/.test(ch)) {
      const match = ["YYYY", "MMMM", "dddd", "MMM", "ddd", "YY", "MM", "DD", "M", "D"].find((t) =>
        pattern.startsWith(t, i),
      );
      if (!match) throw new InvalidFormatError(`Unknown token at position ${i} in pattern`);
      regex += tokenRegex[match];
      if (!match.startsWith("d")) fields.push(match);
      i += match.length;
    } else {
      regex += ch === " " ? "\\s+" : escape(ch);
      i++;
    }
  }
  regex += "$";
  const m = new RegExp(regex, "i").exec(text);
  if (!m) throw new ParseError(`"${input}" does not match pattern "${pattern}"`);
  let year: number | undefined;
  let month: number | undefined;
  let day: number | undefined;
  fields.forEach((token, idx) => {
    const value = m[idx + 1];
    if (token === "YYYY") year = Number(value);
    else if (token === "YY") year = 2000 + Number(value);
    else if (token === "MM" || token === "M") month = Number(value);
    else if (token === "DD" || token === "D") day = Number(value);
    else if (token === "MMMM" || token === "MMM") {
      const lower = value.toLowerCase();
      for (const lang of ["en", "roman", "ne"] as Language[]) {
        const found = MONTH_NAMES[lang].findIndex(
          (n) => n.toLowerCase() === lower || n.slice(0, 3).toLowerCase() === lower,
        );
        if (found >= 0) {
          month = found + 1;
          break;
        }
      }
    }
  });
  if (year === undefined || month === undefined || day === undefined)
    throw new ParseError(`Pattern "${pattern}" must contain year, month and day`);
  const date = { year, month, day };
  try {
    assertBsDate(date);
  } catch (e) {
    throw new ParseError(e instanceof Error ? e.message : "Invalid date");
  }
  return date;
}
