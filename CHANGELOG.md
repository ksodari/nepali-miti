# Changelog

All notable changes to nepali-miti are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project follows [Semantic Versioning](https://semver.org/).
Festival/holiday data updates ship as minor releases and are noted here.

## [0.1.3] - 2027-01-02

### Changed

- Documentation only: README no longer hard-quotes specific festival or
  provisional years (they rot yearly). Wording now points to
  `festivalYears()` / `PROVISIONAL_FROM_YEAR`, and `todayBs()` examples
  with fixed output comments were replaced with fixed-date examples.
  No API or data changes.

## [0.1.2] - 2026-12-30

### Added

- CODE_OF_CONDUCT, issue/PR templates, examples
- Commercial license contact (yearly subscription) in README

## [0.1.1] - 2026-12-30

### Fixed

- Documentation: removed stale "not yet published" note from the README
  (the package is on npm), added npm version/downloads/license badges,
  cleaned up stale notes in SECURITY.md and CONTRIBUTING.md, and
  corrected the CI Node versions listed below. No API or data changes;
  first release published via GitHub trusted publishing with provenance.

## [0.1.0] - 2026-12-30

### Added

- Core engine: serial-day pivot, BS ↔ AD conversion for BS 1970–2100
  (old records included), arithmetic (add/subtract days, months, years),
  difference, comparison, start/end of month/year, weekday, calendar grid.
- Custom date formats with tokens (`YYYY YY MMMM MMM MM M DD D dddd ddd`,
  `[literal]`) plus presets (iso, short, long, nepaliLong); English, Nepali
  Devanagari, and romanized names; Nepali digits both ways; strict parsing
  that round-trips with formatting.
- Fiscal year and quarters (Shrawan start, customizable), age, countdown
  (`daysUntil`), explicit-timezone `todayBs` (default `Asia/Kathmandu`).
- Customizable week start, weekend/workday definition (`addWorkdays`,
  Nepal Saturday default), language, and digit system.
- Festival layer (`nepali-miti/festivals` subpath): verified BS 2083 pack
  with 30 festivals/public holidays, each with source link, verification
  status, scope, English/Nepali names, descriptions, and wish messages.
  `festivalsOn`, `upcomingFestivals`, `festivalsInYear`, `festivalYears`,
  `isPublicHoliday`, and injection-safe iCalendar (`.ics`) export.
- Honest data status: BS years from 2084 are marked provisional
  (`yearStatus` / `isProvisionalYear`) until the official patro is approved.
- Security hardening: strict validation with typed errors, no regex built
  from user input, prototype-pollution and overflow/DoS guards, frozen
  exported constants, zero runtime dependencies.
- CI (Node 20/22/24 build, tests, dependency audit) and a monthly data-check
  workflow that opens an issue when a new BS year's official holiday notice
  appears.
- Everyday helpers: strict ISO string converters both ways
  (`adToBsString` / `bsToAdString` / `parseAd`), relative distance
  ("in 15 days" / "१५ दिनमा"), interval helpers, month-end and fiscal
  ranges/labels, holiday-aware workday deadlines, age eligibility
  (`hasReachedAge`, `dateAtAge`, `servicePeriod`), BS recurrence
  (annual/monthly), week and year-position helpers, dual BS/AD formatting
  ("15 Poush 2083 (30 Dec 2026)"), and festival scope/type filters with
  `holidaysBetween`. Same validation/caps/typed-error standards.
- Dual licensing: PolyForm Noncommercial 1.0.0 for noncommercial use;
  commercial use requires a separate paid license.

[0.1.1]: https://github.com/ksodari/nepali-miti/releases/tag/v0.1.1
[0.1.0]: https://github.com/ksodari/nepali-miti/releases/tag/v0.1.0
