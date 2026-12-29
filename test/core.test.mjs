import assert from "node:assert/strict";
import { test } from "node:test";
import * as m from "../dist/esm/index.js";

test("known dates", () => {
  assert.deepEqual(m.adToBs({ year: 2026, month: 12, day: 30 }), { year: 2083, month: 9, day: 15 });
  assert.equal(m.weekday({ year: 2083, month: 9, day: 15 }), 3); // Wednesday
  assert.deepEqual(m.bsToAd({ year: 2083, month: 1, day: 1 }), { year: 2026, month: 4, day: 14 });
  assert.deepEqual(m.bsToAd({ year: 1970, month: 1, day: 1 }), { year: 1913, month: 4, day: 13 });
});

test("round-trip every month boundary, all years", () => {
  for (let y = m.MIN_BS_YEAR; y <= m.MAX_BS_YEAR; y++) {
    for (let mo = 1; mo <= 12; mo++) {
      for (const d of [1, m.daysInMonth(y, mo)]) {
        const bs = { year: y, month: mo, day: d };
        assert.deepEqual(m.adToBs(m.bsToAd(bs)), bs);
        assert.deepEqual(m.serialToBs(m.bsToSerial(bs)), bs);
      }
    }
    assert.ok([365, 366].includes(m.daysInYear(y)));
  }
});

test("provisional years marked", () => {
  assert.equal(m.yearStatus(2083), "official");
  assert.equal(m.yearStatus(2084), "provisional");
  assert.equal(m.isProvisionalYear(2100), true);
});

test("arithmetic", () => {
  const d = { year: 2083, month: 9, day: 15 };
  assert.deepEqual(m.addDays(d, 16), { year: 2083, month: 10, day: 1 }); // Poush has 30
  assert.deepEqual(m.addMonths({ year: 2083, month: 3, day: 32 }, 1), { year: 2083, month: 4, day: 31 });
  assert.deepEqual(m.addYears(d, -1), { year: 2082, month: 9, day: 15 });
  assert.equal(m.diffDays(d, m.addDays(d, 40)), 40);
  assert.equal(m.compareBs(d, m.addDays(d, 1)), -1);
  assert.deepEqual(m.endOfMonth(d), { year: 2083, month: 9, day: 30 });
});

test("invalid dates throw typed errors", () => {
  assert.throws(() => m.bsToAd({ year: 2083, month: 9, day: 31 }), m.InvalidDateError);
  assert.throws(() => m.bsToAd({ year: 1969, month: 1, day: 1 }), m.DateOutOfRangeError);
  assert.throws(() => m.adToBs({ year: 2026, month: 2, day: 30 }), m.InvalidDateError);
  assert.throws(() => m.adToBs({ year: 1900, month: 1, day: 1 }), m.DateOutOfRangeError);
  assert.equal(m.isValidBsDate({ year: 2083, month: 13, day: 1 }), false);
});

test("format custom tokens and presets", () => {
  const d = { year: 2083, month: 9, day: 15 };
  assert.equal(m.formatBs(d, "YYYY-MM-DD"), "2083-09-15");
  assert.equal(m.formatBs(d, "dddd, DD MMMM YYYY"), "Wednesday, 15 Poush 2083");
  assert.equal(m.formatBs(d, "DD MMMM YYYY", { language: "ne" }), "१५ पुष २०८३");
  assert.equal(m.formatBs(d, "DD MMMM YYYY", { language: "roman" }), "15 Pus 2083");
  assert.equal(m.formatBs(d, "[BS] YYYY"), "BS 2083");
  assert.equal(m.formatPreset(d, "nepaliLong"), "बुधबार, १५ पुष २०८३");
  assert.throws(() => m.formatBs(d, "YYYY-QQ"), m.InvalidFormatError);
});

test("parse round-trips format", () => {
  const d = { year: 2083, month: 9, day: 15 };
  for (const p of ["YYYY-MM-DD", "DD/MM/YYYY", "dddd, DD MMMM YYYY", "D MMM YY"]) {
    assert.deepEqual(m.parseBs(m.formatBs(d, p), p), d, p);
  }
  assert.deepEqual(m.parseBs("१५ पुष २०८३", "DD MMMM YYYY"), d);
  assert.deepEqual(m.parseBs("15 Pus 2083", "DD MMMM YYYY"), d);
  assert.throws(() => m.parseBs("2083-09-31"), m.ParseError);
  assert.throws(() => m.parseBs("hello"), m.ParseError);
  assert.throws(() => m.parseBs("2083-09"), m.ParseError);
});

test("calendar grid, week start, weekend", () => {
  const grid = m.calendarGrid(2083, 9);
  assert.ok(grid.every((w) => w.length === 7));
  const inMonth = grid.flat().filter((c) => c.inMonth);
  assert.equal(inMonth.length, 30);
  assert.equal(inMonth[0].weekday, 3); // 1 Poush 2083 = Wednesday
  const satStart = m.calendarGrid(2083, 9, { weekStart: 6 });
  assert.equal(satStart[0][0].weekday, 6);
  assert.equal(m.isWeekend({ year: 2083, month: 9, day: 18 }), true); // Saturday
  assert.equal(m.isWorkday({ year: 2083, month: 9, day: 18 }, { weekend: [0] }), true);
  assert.deepEqual(m.addWorkdays({ year: 2083, month: 9, day: 17 }, 1), { year: 2083, month: 9, day: 19 });
});

test("fiscal year, age, countdown, today", () => {
  assert.deepEqual(m.fiscalYear({ year: 2083, month: 9, day: 15 }), {
    startYear: 2083, label: "2083/84", quarter: 2, monthInFiscalYear: 6,
  });
  assert.equal(m.fiscalYear({ year: 2083, month: 2, day: 1 }).label, "2082/83");
  assert.deepEqual(m.ageOn({ year: 2050, month: 9, day: 15 }, { year: 2083, month: 9, day: 15 }),
    { years: 33, months: 0, days: 0 });
  assert.equal(m.daysUntil({ year: 2083, month: 9, day: 20 }, { year: 2083, month: 9, day: 15 }), 5);
  // 2026-12-30T00:00Z is already 2026-12-30 in Kathmandu, still 12-29 in New York
  const now = new Date("2026-12-30T00:00:00Z");
  assert.deepEqual(m.todayBs("Asia/Kathmandu", now), { year: 2083, month: 9, day: 15 });
  assert.deepEqual(m.todayBs("America/New_York", now), { year: 2083, month: 9, day: 14 });
});

test("security: hostile numeric input rejected, no overflow or hangs", () => {
  const d = { year: 2083, month: 9, day: 15 };
  for (const bad of [NaN, Infinity, -Infinity, 1.5, "15", null, undefined, 10n, {}, []]) {
    assert.throws(() => m.bsToAd({ year: bad, month: 9, day: 15 }), m.NepaliMitiError);
    assert.throws(() => m.addDays(d, bad), m.NepaliMitiError);
    assert.throws(() => m.serialToBs(bad), m.NepaliMitiError);
  }
  assert.throws(() => m.addDays(d, Number.MAX_SAFE_INTEGER), m.DateOutOfRangeError);
  assert.throws(() => m.addMonths(d, 1e15), m.DateOutOfRangeError);
  assert.throws(() => m.addYears(d, 1e15), m.DateOutOfRangeError);
  assert.throws(() => m.addWorkdays(d, 1e15), m.DateOutOfRangeError);
  assert.throws(() => m.serialToAd(1e15), m.DateOutOfRangeError);
  assert.throws(() => m.adToBs({ year: 1e15, month: 1, day: 1 }), m.InvalidDateError);
  assert.equal(m.isValidAdDate({ year: 10000, month: 1, day: 1 }), false);
});

test("security: getter TOCTOU and caller mutation cannot corrupt results", () => {
  let calls = 0;
  const evil = {
    get year() { return ++calls === 1 ? 2083 : 99999; },
    month: 9,
    day: 15,
  };
  assert.deepEqual(m.bsToAd(evil), { year: 2026, month: 12, day: 30 });
  const input = { year: 2083, month: 9, day: 15 };
  const copy = m.assertBsDate(input);
  input.year = 1970;
  assert.equal(copy.year, 2083);
  assert.notEqual(copy, input);
  assert.throws(() => m.bsToAd([2083, 9, 15]), m.InvalidDateError);
  assert.throws(() => m.isEqual(d0(), null), m.InvalidDateError);
  function d0() { return { year: 2083, month: 9, day: 15 }; }
});

test("security: prototype-pollution style options rejected", () => {
  const d = { year: 2083, month: 9, day: 15 };
  for (const lang of ["__proto__", "constructor", "prototype", "EN", 42, null]) {
    assert.throws(() => m.formatBs(d, "YYYY", { language: lang }), m.InvalidFormatError);
  }
  for (const preset of ["__proto__", "constructor", "toString", "nope", 42]) {
    assert.throws(() => m.formatPreset(d, preset), m.InvalidFormatError);
  }
  assert.throws(() => m.formatBs(d, "YYYY", { digits: "__proto__" }), m.InvalidFormatError);
  assert.throws(() => m.formatBs(d, "YYYY", "en"), m.InvalidFormatError);
  const polluted = JSON.parse('{"__proto__":{"polluted":true},"language":"en"}');
  assert.equal(m.formatBs(d, "YYYY", polluted), "2083");
  assert.equal({}.polluted, undefined);
});

test("security: exported tables frozen", () => {
  assert.ok(Object.isFrozen(m.MONTH_NAMES));
  assert.ok(Object.isFrozen(m.MONTH_NAMES.en));
  assert.ok(Object.isFrozen(m.WEEKDAY_NAMES.ne));
  assert.ok(Object.isFrozen(m.FORMAT_PRESETS));
  assert.throws(() => { m.MONTH_NAMES.en[0] = "Hacked"; }, TypeError);
  assert.equal(m.formatBs({ year: 2083, month: 1, day: 1 }, "MMMM"), "Baisakh");
});

test("security: weekend option cannot hang or smuggle types", () => {
  const d = { year: 2083, month: 9, day: 15 };
  assert.throws(() => m.isWeekend(d, { weekend: "6" }), m.InvalidDateError);
  assert.throws(() => m.isWeekend(d, { weekend: new Array(100000).fill(6) }), m.InvalidDateError);
  assert.throws(() => m.isWeekend(d, { weekend: [0, 1, 2, 3, 4, 5, 6] }), m.InvalidDateError);
  assert.throws(() => m.isWeekend(d, { weekend: [6.5] }), m.InvalidDateError);
  assert.equal(m.isWeekend(d, { weekend: [6, 6, 6] }), false); // duplicates deduped
  const infinite = { [Symbol.iterator]: function* () { while (true) yield 6; } };
  assert.throws(() => m.isWeekend(d, { weekend: infinite }), m.InvalidDateError);
});

test("security: parse has no regex surface and rejects confusion attacks", () => {
  // Regex metacharacters in pattern literals are literal text.
  assert.deepEqual(m.parseBs("2083.09.15", "YYYY.MM.DD"), { year: 2083, month: 9, day: 15 });
  assert.throws(() => m.parseBs("2083x09x15", "YYYY.MM.DD"), m.ParseError);
  assert.throws(() => m.parseBs("(a+)+$".repeat(30), "YYYY-MM-DD"), m.ParseError);
  // Other Unicode digit blocks are not silently accepted.
  assert.throws(() => m.parseBs("٢٠٨٣-٠٩-١٥"), m.ParseError); // Arabic-Indic
  assert.throws(() => m.parseBs("２０８３-０９-１５"), m.ParseError); // fullwidth
  // Kelvin-sign fold confusion in month names.
  assert.throws(() => m.parseBs("15 Kartik 2083", "DD MMMM YYYY"), m.ParseError);
  // Control characters / NUL.
  assert.throws(() => m.parseBs("2083-09-15\u0000"), m.ParseError);
  assert.throws(() => m.formatBs({ year: 2083, month: 9, day: 15 }, "YYYY\u0000"), m.InvalidFormatError);
  // Duplicate fields and token floods.
  assert.throws(() => m.parseBs("2083 2083 09 15", "YYYY YYYY MM DD"), m.InvalidFormatError);
  assert.throws(() => m.parseBs("x".repeat(201)), m.ParseError);
  assert.throws(() => m.formatBs({ year: 2083, month: 9, day: 15 }, "YYYY-".repeat(50)), m.InvalidFormatError);
  // Error messages never echo untrusted input.
  try {
    m.parseBs("SECRET\nINJECTED");
    assert.fail("should throw");
  } catch (e) {
    assert.ok(!e.message.includes("SECRET"));
    assert.ok(e instanceof m.ParseError);
  }
});

test("security: timezone and digit utilities validate input", () => {
  assert.throws(() => m.todayBs("Not/AZone"), m.InvalidDateError);
  assert.throws(() => m.todayBs("Asia/Kathmandu\nINJECT"), m.InvalidDateError);
  assert.throws(() => m.todayBs(42), m.InvalidDateError);
  assert.throws(() => m.todayBs("x".repeat(500)), m.InvalidDateError);
  assert.throws(() => m.todayBs("Asia/Kathmandu", new Date(NaN)), m.InvalidDateError);
  assert.throws(() => m.todayBs("Asia/Kathmandu", "2026-12-30"), m.InvalidDateError);
  assert.throws(() => m.toNepaliDigits(42), m.InvalidFormatError);
  assert.throws(() => m.fromNepaliDigits("x".repeat(100001)), m.InvalidFormatError);
});

test("security: circular / hostile objects give typed errors, not crashes", () => {
  const circular = { year: 2026, month: 1 };
  circular.day = circular;
  assert.throws(() => m.adToBs(circular), m.InvalidDateError);
  const hostile = { year: { toString() { throw new Error("boom"); } }, month: 9, day: 15 };
  assert.throws(() => m.bsToAd(hostile), m.InvalidDateError);
  assert.equal(m.isValidBsDate(hostile), false);
});

import * as fest from "../dist/esm/festivals.js";

test("festivals 2083 pack", () => {
  const all = fest.festivalsInYear(2083);
  assert.equal(all.length, 30);
  assert.deepEqual(fest.festivalYears(), [2083]);
  assert.deepEqual(fest.festivalsInYear(2084), []);
  for (const f of all) {
    assert.deepEqual(m.bsToAd(f.bs), f.ad, f.id);
    assert.equal(f.verification, "official");
    assert.equal(f.lastChecked, "2026-12-30");
    assert.ok(f.source.startsWith("https://"));
    assert.ok(Object.isFrozen(f) && Object.isFrozen(f.name));
  }
  const tamu = fest.festivalsOn({ year: 2083, month: 9, day: 15 });
  assert.equal(tamu[0].id, "tamu-lhosar");
  assert.equal(fest.isPublicHoliday({ year: 2083, month: 9, day: 15 }), true);
  assert.equal(fest.isPublicHoliday({ year: 2083, month: 9, day: 16 }), false);
  const dashain = fest.festivalsOn({ year: 2083, month: 7, day: 4 });
  assert.equal(dashain[0].id, "vijaya-dashami");
  assert.deepEqual(dashain[0].ad, { year: 2026, month: 10, day: 21 });
  const up = fest.upcomingFestivals({ year: 2083, month: 9, day: 15 }, 3);
  assert.deepEqual(up.map((f) => f.id), ["tamu-lhosar", "prithvi-jayanti", "maghe-sankranti"]);
  assert.throws(() => fest.upcomingFestivals({ year: 2083, month: 1, day: 1 }, 1e9), m.InvalidDateError);
  assert.throws(() => fest.festivalsOn({ year: 2083, month: 13, day: 1 }), m.InvalidDateError);
});

test("iCalendar export is injection-safe", () => {
  const ics = fest.toICalendar(fest.festivalsInYear(2083));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.equal(ics.split("BEGIN:VEVENT").length - 1, 30);
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20261021"));
  const evil = [{ id: "x\r\nBEGIN:VEVENT", bs: { year: 2083, month: 1, day: 1 }, ad: { year: 2026, month: 4, day: 14 },
    name: { en: "Hi, there; test\nSUMMARY:injected" }, description: { en: "a,b;c" }, source: "https://example.com" }];
  const out = fest.toICalendar(evil);
  assert.equal(out.split("BEGIN:VEVENT").length - 1, 1);
  assert.ok(out.includes("Hi\\, there\\; test\\nSUMMARY:injected"));
  assert.throws(() => fest.toICalendar("nope"), m.InvalidDateError);
  assert.throws(() => fest.toICalendar(new Array(367).fill(evil[0])), m.InvalidDateError);
});
