import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarDaysBetween, getLocalDateIso, isoDateToDayNumber } from './dates';

/** Runs `fn` with the process time zone temporarily set to `tz`. */
function withTimeZone<T>(tz: string, fn: () => T): T {
  const previous = process.env.TZ;
  process.env.TZ = tz;
  try {
    return fn();
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
}

// ---------------------------------------------------------------------------
// getLocalDateIso
// ---------------------------------------------------------------------------

test('getLocalDateIso returns the LOCAL date, not the UTC date (UTC+3 at 1 a.m.)', () => {
  // 2026-03-10 22:30 UTC = 2026-03-11 01:30 in Riyadh
  const instant = new Date('2026-03-10T22:30:00Z');
  withTimeZone('Asia/Riyadh', () => {
    assert.equal(getLocalDateIso(instant), '2026-03-11');
  });
  assert.equal(instant.toISOString().slice(0, 10), '2026-03-10'); // the old, wrong value
});

test('getLocalDateIso works west of UTC too (UTC−5 late evening)', () => {
  // 2026-07-01 02:00 UTC = 2026-06-30 22:00 in New York (EDT)
  withTimeZone('America/New_York', () => {
    assert.equal(getLocalDateIso(new Date('2026-07-01T02:00:00Z')), '2026-06-30');
  });
});

test('getLocalDateIso pads months and days and defaults to now', () => {
  withTimeZone('UTC', () => {
    assert.equal(getLocalDateIso(new Date('2027-01-05T12:00:00Z')), '2027-01-05');
  });
  assert.match(getLocalDateIso(), /^\d{4}-\d{2}-\d{2}$/);
});

// ---------------------------------------------------------------------------
// Calendar math
// ---------------------------------------------------------------------------

test('calendarDaysBetween counts calendar days across month, year and leap boundaries', () => {
  assert.equal(calendarDaysBetween('2026-01-31', '2026-02-01'), 1);
  assert.equal(calendarDaysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(calendarDaysBetween('2028-02-28', '2028-02-29'), 1); // leap year
  assert.equal(calendarDaysBetween('2027-02-28', '2027-03-01'), 1); // non-leap year
  assert.equal(calendarDaysBetween('2026-03-10', '2026-03-10'), 0);
  assert.equal(calendarDaysBetween('2026-03-12', '2026-03-10'), -2);
});

test('calendarDaysBetween is unaffected by daylight-saving transitions in any time zone', () => {
  // Europe DST starts 2026-03-29 and ends 2026-10-25; US DST starts 2026-03-08.
  for (const tz of ['Europe/Paris', 'America/New_York', 'Asia/Riyadh', 'Australia/Lord_Howe']) {
    withTimeZone(tz, () => {
      assert.equal(calendarDaysBetween('2026-03-28', '2026-03-29'), 1, tz);
      assert.equal(calendarDaysBetween('2026-03-29', '2026-03-30'), 1, tz);
      assert.equal(calendarDaysBetween('2026-10-24', '2026-10-25'), 1, tz);
      assert.equal(calendarDaysBetween('2026-03-07', '2026-03-09'), 2, tz);
    });
  }
});

test('isoDateToDayNumber rejects malformed or impossible dates', () => {
  assert.equal(isoDateToDayNumber('2026-02-30'), null);
  assert.equal(isoDateToDayNumber('2026-13-01'), null);
  assert.equal(isoDateToDayNumber('2026-1-5'), null);
  assert.equal(isoDateToDayNumber('not a date'), null);
  assert.equal(isoDateToDayNumber('1970-01-02'), 1);
});
