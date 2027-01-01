/**
 * Bikram Sambat month-length data, BS 1970-2100.
 *
 * Month lengths are official fact decided by the Nepal Panchanga Nirnayak
 * Samiti, not a formula, so they must come from published calendar data.
 * This table was cross-checked on 2026-12-30 against four independent
 * MIT-licensed packages (nepali-date-converter 3.4.2, nepali-date-library
 * 1.1.16, bikram-sambat-ts 0.3.0, nepali-date-utils 1.0.0); only the factual
 * month lengths were compared, no code was copied. Where sources disagreed
 * the majority value was taken:
 *   1989, 1993 - bikram-sambat-ts differed; other sources agreed.
 *   2062       - bikram-sambat-ts differed; other three agreed.
 *   1977       - two sources, tie; nepali-date-utils value taken (disputed).
 *   2085-2099  - sources disagree on future years; majority taken.
 *   2096       - one source summed to 364 days (invalid) and was rejected.
 * Years from PROVISIONAL_FROM_YEAR onward are PROVISIONAL: their patro had
 * not been approved when this table was compiled, so those month lengths
 * may change. Verified
 * anchor: BS 1970-01-01 = AD 1913-04-13 (Sunday), and BS 2083-01-01 =
 * AD 2026-04-14; table day sums match both exactly.
 *
 * Encoding: each month length (29-32) minus 29 fits in 2 bits; 12 months
 * pack into one 24-bit integer per year.
 */
export const MIN_BS_YEAR = 1970;
export const MAX_BS_YEAR = 2100;
/** First BS year whose month lengths are not yet officially approved. */
export const PROVISIONAL_FROM_YEAR = 2084;

const PACKED: readonly number[] = [
  5315258, 5314490, 9459438, 8673005, 5315258, 5314298, 9459438, 8473325,
  5315258, 5314298, 9459438, 5327594, 5315258, 5314298, 9459438, 5327594,
  5315258, 5314286, 9459438, 5315306, 5315258, 5265134, 8673006, 5315306,
  5315258, 5265134, 8673006, 5315258, 5315258, 9459438, 8673005, 5315258,
  5314298, 9459438, 8673005, 5315258, 5314298, 9459438, 8473322, 5315258,
  5314298, 9459438, 5327594, 5315258, 5314298, 9459438, 5327594, 5315258,
  5314286, 8673006, 5315306, 5315258, 5265134, 8673006, 5315306, 5315258,
  9459438, 8673005, 5315258, 5314490, 9459438, 8673005, 5315258, 5314298,
  9459438, 8473325, 5315258, 5314298, 9459438, 5327594, 5315258, 5314298,
  9459438, 5327594, 5315258, 5314286, 9459438, 5315306, 5315258, 5265134,
  8673006, 5315306, 5315258, 5265134, 8673006, 5315258, 5314490, 9459438,
  8673005, 5315258, 5314298, 9459438, 8669933, 5315258, 5314298, 9459438,
  8473322, 5315258, 5314298, 9459438, 5327594, 5315258, 5314286, 9459438,
  5315306, 5315258, 5265134, 8673006, 5315306, 5315258, 5265134, 8673006,
  5315258, 5315258, 5527226, 5528046, 5527277, 5528250, 5528057, 5527277,
  5527277, 5528250, 5527289, 5527277, 5527226, 5577402, 5330681, 5527278,
  8669882, 5511866, 9459438,];

const MONTH_DAYS = new Uint8Array(PACKED.length * 12);
const YEAR_START = new Int32Array(PACKED.length + 1);
for (let y = 0; y < PACKED.length; y++) {
  let sum = 0;
  for (let m = 0; m < 12; m++) {
    const d = ((PACKED[y] >> (m * 2)) & 3) + 29;
    MONTH_DAYS[y * 12 + m] = d;
    sum += d;
  }
  YEAR_START[y + 1] = YEAR_START[y] + sum;
}

/** Total days covered by the table (BS 1970-01-01 through 2100-12-end). */
export const TOTAL_DAYS = YEAR_START[PACKED.length];

Object.freeze(PACKED);

function assertIndex(value: number, max: number): void {
  if (!Number.isSafeInteger(value) || value < 0 || value > max)
    throw new RangeError("Calendar data index out of bounds");
}
export function monthLength(yearIndex: number, monthIndex: number): number {
  assertIndex(yearIndex, PACKED.length - 1);
  assertIndex(monthIndex, 11);
  return MONTH_DAYS[yearIndex * 12 + monthIndex];
}
export function yearLength(yearIndex: number): number {
  assertIndex(yearIndex, PACKED.length - 1);
  return YEAR_START[yearIndex + 1] - YEAR_START[yearIndex];
}
export function yearStartSerial(yearIndex: number): number {
  assertIndex(yearIndex, PACKED.length);
  return YEAR_START[yearIndex];
}
