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
