# nepali-miti

[![npm version](https://img.shields.io/npm/v/nepali-miti.svg)](https://www.npmjs.com/package/nepali-miti)
[![npm downloads](https://img.shields.io/npm/dm/nepali-miti.svg)](https://www.npmjs.com/package/nepali-miti)
[![license](https://img.shields.io/npm/l/nepali-miti.svg)](./LICENSE)

**Miti means date in Nepali.**

A verified Bikram Sambat (BS) calendar library — Nepal's official calendar —
for anyone, anywhere. Light, powerful, zero dependencies.

> Status: early development (0.1.x). API may change before v1.

## Why

Existing BS libraries each cover a piece: the most-downloaded converters do
conversion and formatting only; some add fiscal year but no festivals;
festival data elsewhere is often one-year-only, megabytes heavy, fetched
from a CDN, or license-restricted. Future-year month tables also disagree
between libraries, without saying which years are official.

nepali-miti puts the whole day-to-day calendar in one small package:

- **Verified festival and holiday data** — a source link and verification
  status for every date, in tiny per-year packs, with an automated check
  that notices when a new official year is published
- **Honest provisional years** — years not yet officially approved are
  marked provisional instead of silently guessed
- **Complete core** — BS ↔ AD both ways (BS 1970–2100, old records
  included), custom date formats, fiscal year, holiday-aware workdays,
  age/eligibility, recurrence, relative time, dual BS/AD formatting
- **Light and hardened** — zero runtime dependencies, tree-shakeable,
  strict input validation, no regex built from user input, full test suite
  and CI

## Install

```sh
npm install nepali-miti
```

Requires Node.js 20+ (or any modern bundler/browser). ESM and CJS builds,
TypeScript types included, tree-shakeable (`sideEffects: false`).

## Usage

### Core: conversion and formatting

```ts
import { adToBs, bsToAd, formatBs, parseBs, todayBs,
         adToBsString, bsToAdString, formatDual, formatDistanceBs } from "nepali-miti";

adToBs({ year: 2026, month: 12, day: 30 }); // { year: 2083, month: 9, day: 15 }
bsToAd({ year: 2083, month: 9, day: 15 });  // { year: 2026, month: 12, day: 30 }
adToBsString("2026-12-30");                 // "2083-09-15"
bsToAdString("2083-09-15");                 // "2026-12-30"
formatDual({ year: 2083, month: 9, day: 15 }); // "15 Poush 2083 (30 Dec 2026)"
formatDistanceBs({ year: 2083, month: 9, day: 15 }, parseBs("2083-10-01")); // "in 16 days"

formatBs({ year: 2083, month: 9, day: 15 }, "dddd, DD MMMM YYYY"); // "Wednesday, 15 Poush 2083"
formatBs({ year: 2083, month: 9, day: 15 }, "DD MMMM YYYY", { language: "ne" }); // "१५ पुष २०८३"
parseBs("15 Poush 2083", "DD MMMM YYYY");                // { year: 2083, month: 9, day: 15 }
```

Custom formats use tokens `YYYY YY MMMM MMM MM M DD D dddd ddd` and
`[literal]` text; presets `iso`, `short`, `long`, and `nepaliLong` are
available via `formatPreset`. Parsing accepts the same patterns back, so
format → parse round-trips. Languages: English, Nepali (Devanagari), and
romanized; digits: Latin or Devanagari.

### Festivals and holidays

```ts
import { festivalsOn, upcomingFestivals, isPublicHoliday, holidaysBetween,
         nextWorkday, toICalendar } from "nepali-miti/festivals";
import { todayBs } from "nepali-miti";

festivalsOn(todayBs());                        // today's festivals, with source links
upcomingFestivals(todayBs(), 5);               // next 5 festivals
isPublicHoliday(todayBs());                    // boolean
festivalsOn(todayBs(), { scope: "national" }); // filtered by scope/type
nextWorkday(todayBs());                        // skips Saturday + national holidays
toICalendar(upcomingFestivals(todayBs(), 10)); // .ics string for calendar apps
```

Each festival entry carries English/Nepali/romanized names, a short
description and wish message in English and Nepali, its scope (national,
regional, Kathmandu Valley, …), a source URL, a verification status, and a
last-checked date.

## API summary

| Area | Functions |
| --- | --- |
| Conversion | `adToBs`, `bsToAd`, `bsToSerial`, `serialToBs`, `adToSerial`, `serialToAd`, `todayBs(timeZone?)`, `parseAd`, `adToBsString`, `bsToAdString`, `formatAd`, `formatDual` |
| Validation | `isValidBsDate`, `isValidAdDate`, `assertBsDate`, `assertAdDate`, `daysInMonth`, `daysInYear` |
| Arithmetic | `addDays`, `addMonths`, `addYears`, `diffDays`, `compareBs`, `isBefore`, `isAfter`, `isEqual`, `startOfMonth`, `endOfMonth`, `startOfYear`, `endOfYear`, `weekday` |
| Intervals | `isWithinIntervalBs`, `eachDayOfIntervalBs` (capped), `clampBs`, `minBs`, `maxBs`, `isSameDay`, `isSameMonth`, `isSameYear` |
| Workdays | `isWeekend`, `isWorkday`, `isWorkingDay`, `addWorkdays`, `nextWorkday`, `previousWorkday`, `workdaysBetween` (customizable weekend + holiday predicate; holiday-aware versions in `/festivals`) |
| Calendar | `calendarGrid(year, month, { weekStart, weekend })`, `startOfWeek`, `endOfWeek`, `weekOfMonth`, `nthWeekdayOfMonth`, `dayOfYearBs`, `daysRemainingInMonth`, `daysRemainingInYear`, `monthEndBs`, `nextMonthEnd` |
| Fiscal | `fiscalYear`, `fiscalMonthIndex`, `fiscalQuarterRange`, `fiscalYearRange`, `fiscalYearLabel` |
| Age/recurrence | `ageOn`, `hasReachedAge`, `dateAtAge`, `servicePeriod`, `daysUntil`, `nextAnnualBs`, `monthlyOnDay` |
| Format/parse | `formatBs`, `formatPreset`, `parseBs`, `formatDistanceBs`, `toNepaliDigits`, `fromNepaliDigits`, `MONTH_NAMES`, `WEEKDAY_NAMES`, `FORMAT_PRESETS` |
| Data status | `yearStatus`, `isProvisionalYear` |
| Festivals (`/festivals`) | `festivalsOn(date, { scope, type })`, `upcomingFestivals`, `festivalsInYear`, `festivalYears`, `isPublicHoliday`, `holidaysBetween`, `isWorkingDay`, `nextWorkday`, `previousWorkday`, `workdaysBetween`, `toICalendar` |
| Errors | `NepaliMitiError`, `InvalidDateError`, `DateOutOfRangeError`, `ParseError`, `InvalidFormatError` |

Invalid input throws typed errors — never silent wrong dates.

## Data provenance and provisional years

- Supported BS range: **1970–2100**, so old records and birth dates convert
  too. Month lengths are official fact decided by the Nepal Panchanga
  Nirnayak Samiti, not a formula; the table was cross-checked across
  multiple published sources, with disagreements documented in
  `src/data.ts`.
- **Future years are provisional until Nepal officially decides them** —
  published tables disagree for years whose patro is not yet approved.
  Check any year with `yearStatus(year)` / `isProvisionalYear(year)`
  (`PROVISIONAL_FROM_YEAR` gives the first provisional year); do not rely
  on provisional years for legal dates.
- Festival data for the included year(s) — call `festivalYears()` to see
  exactly which — comes from the Ministry of Home Affairs Rajpatra
  holiday notice for that year, cross-checked against additional
  sources; every
  entry links its source and records when it was last checked. Festivals
  the official notice lists without a date are omitted, never guessed.
- A scheduled workflow watches for each new BS year's official notice and
  opens an issue for a verified data update — data is never auto-guessed.

## Security

Zero runtime dependencies, no network calls, no `eval`, and no regular
expressions built from user input. Inputs are strictly validated (types,
ranges, string-length caps) with typed errors; exported constants are
frozen. See [SECURITY.md](./SECURITY.md) for reporting.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). Data contributions require a
source for every date.

## License

Free for personal and noncommercial use under the
[PolyForm Noncommercial License 1.0.0](./LICENSE).
Commercial use — companies, paid apps, SaaS, internal business use —
requires a separate paid license, offered as a yearly subscription
(includes festival/holiday data updates and support). Contact:
ksodari7@gmail.com

Copyright © 2026 Kuber Sodari
