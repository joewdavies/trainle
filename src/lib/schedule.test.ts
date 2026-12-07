import { describe, expect, test } from 'vitest';
import index from '../../public/data/index.json';
import { NO_REPEAT_DAYS } from '../constants';
import { keyForPuzzle, weekday } from './daily';
import { countryForPuzzle, schedule } from './schedule';
import type { IndexEntry } from './types';

const entries = index.countries as IndexEntry[];
const DAYS = 1500;
const picks = schedule(entries, DAYS);
const level = new Map(entries.map((c) => [c.iso3, c.difficulty]));

describe('daily schedule', () => {
  test('is the same for everyone', () => {
    expect(schedule([...entries].reverse(), DAYS)).toEqual(picks);
    expect(countryForPuzzle(entries, 42)).toBe(picks[41]);
  });

  test('never repeats a country within 100 days', () => {
    expect(entries.length).toBeGreaterThan(NO_REPEAT_DAYS);
    const last = new Map<string, number>();
    picks.forEach((iso3, day) => {
      const previous = last.get(iso3);
      if (previous !== undefined) {
        expect(day - previous).toBeGreaterThan(NO_REPEAT_DAYS);
      }
      last.set(iso3, day);
    });
  });

  test('is easy early in the week and hard at weekends', () => {
    // [Sunday .. Saturday]
    const wanted = [3, 1, 1, 2, 2, 2, 3];
    const matching = picks.filter(
      (iso3, i) => level.get(iso3) === wanted[weekday(keyForPuzzle(i + 1))],
    );
    expect(matching.length / picks.length).toBeGreaterThan(0.95);
  });

  test('eventually uses every country', () => {
    expect(new Set(picks).size).toBe(entries.length);
  });
});
