# nepali-miti

**Miti means date in Nepali.**

A verified Bikram Sambat (BS) calendar library — Nepal's official calendar —
for anyone, anywhere. Light, powerful, zero dependencies.

> Status: early development. API may change before v1.

## Why

Existing BS libraries convert dates, but festival/holiday data is often
one-year-only, heavy, or unverified, and future-year tables disagree without
saying which years are official. nepali-miti focuses on **verified,
auto-updated festival and holiday data** with a source and verification
status for every date, in tiny per-year packs.

## Planned features

- BS ↔ AD conversion, BS 1970–2100 (old records included)
- Date arithmetic, calendar grid, fiscal year, age/countdown
- Custom date formats with tokens, plus presets; English, Nepali
  (Devanagari and romanized), Nepali digits
- Festivals and holidays: today, upcoming, by year — with source links,
  official/provisional status, wish messages, calendar (.ics) export
- Customizable: timezone, week start, weekends/workdays, language, digits
- Zero runtime dependencies, tree-shakeable, TypeScript types

## License

Free for personal and noncommercial use under the
[PolyForm Noncommercial License 1.0.0](./LICENSE).
Commercial use requires a separate paid license — contact the author.

Copyright © Kuber Sodari

## Usage

```ts
import { adToBs, formatBs, parseBs, todayBs } from "nepali-miti";

adToBs({ year: 2026, month: 12, day: 30 }); // { year: 2083, month: 9, day: 15 }
formatBs(todayBs(), "dddd, DD MMMM YYYY");  // "Wednesday, 15 Poush 2083"
formatBs(todayBs(), "DD MMMM YYYY", { language: "ne" }); // "१५ पुष २०८३"
parseBs("15 Poush 2083", "DD MMMM YYYY");   // { year: 2083, month: 9, day: 15 }
```

Supported BS range: 1970-2100. Years from 2084 are provisional (patro not
yet officially approved) — check with `yearStatus(year)`.
