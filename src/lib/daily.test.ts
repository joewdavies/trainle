import { afterEach, describe, expect, test } from 'vitest';
import { dateKey, msUntilMidnight, puzzleNumber, weekday } from './daily';

const original = process.env.TZ;
afterEach(() => {
  process.env.TZ = original;
});

const ZONES = [
  'UTC',
  'Europe/Madrid',
  'America/Los_Angeles',
  'Pacific/Auckland',
  'Pacific/Kiritimati',
  'America/Santiago',
];

describe.each(ZONES)('in %s', (zone) => {
  test('the puzzle changes exactly at local midnight', () => {
    process.env.TZ = zone;
    expect(dateKey(new Date(2026, 11, 7, 0, 0))).toBe('2026-12-07');
    expect(dateKey(new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07');
    expect(dateKey(new Date(2026, 11, 8, 0, 0))).toBe('2026-12-08');
  });

  test('numbers rise by one a day, through clock changes', () => {
    process.env.TZ = zone;
    const seen = Array.from({ length: 800 }, (_, i) =>
      puzzleNumber(dateKey(new Date(2026, 11, 7 + i, 12))),
    );
    expect(seen).toEqual(Array.from({ length: 800 }, (_, i) => i + 1));
  });
});

test('launch day is #1, and earlier clocks do not go below it', () => {
  expect(puzzleNumber('2026-12-07')).toBe(1);
  expect(puzzleNumber('2026-12-06')).toBe(1);
  expect(puzzleNumber('2027-01-17')).toBe(42);
});

test('weekday of a date key', () => {
  expect(weekday('2026-12-07')).toBe(1); // Monday
});

test('time left until midnight across a 23-hour day', () => {
  process.env.TZ = 'Europe/Madrid';
  // Clocks jump from 02:00 to 03:00 on 28 March 2027.
  expect(msUntilMidnight(new Date(2027, 2, 28, 0, 0))).toBe(23 * 3_600_000);
});
