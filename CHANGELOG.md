# Changelog

All notable changes to nepali-miti are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project follows [Semantic Versioning](https://semver.org/).
Festival/holiday data updates ship as minor releases and are noted here.

## [Unreleased]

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
- CI (Node 20/22 build, tests, dependency audit) and a monthly data-check
  workflow that opens an issue when a new BS year's official holiday notice
  appears.
- Dual licensing: PolyForm Noncommercial 1.0.0 for noncommercial use;
  commercial use requires a separate paid license.

[Unreleased]: https://github.com/ksodari/nepali-miti
