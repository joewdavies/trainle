// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest';
import { history } from '../game';
import { migrate } from './migrate';

beforeEach(() => localStorage.clear());

const round = (iso3: string, guesses: string[], status: string) =>
  JSON.stringify({ iso3, guesses, status });

test('carries finished and unfinished games over', () => {
  localStorage.setItem(
    'trainle:daily:2026-12-07',
    round('ESP', ['FRA', 'ESP'], 'won'),
  );
  localStorage.setItem(
    'trainle:daily:2026-12-08',
    round('FRA', ['ESP'], 'playing'),
  );
  localStorage.setItem('trainle:language', '"es"');
  localStorage.setItem('trainle:theme', '"dark"');
  localStorage.setItem('trainle:stats', '{"played":1}');
  localStorage.setItem('trainle:seen-help', 'true');

  migrate(history);
  migrate(history);

  expect(history.getAll()).toEqual([
    expect.objectContaining({
      date: '2026-12-07',
      countryCode: 'ES',
      countryName: 'Spain',
      result: 'won',
      guesses: ['France', 'Spain'],
      guessCount: 2,
    }),
  ]);
  expect(localStorage.getItem('trainle:daily:2026-12-07:finished')).toBe('won');
  expect(
    JSON.parse(localStorage.getItem('trainle:daily:2026-12-08:state')!),
  ).toEqual({
    guesses: ['Spain', '', '', '', '', ''],
    guessCount: 1,
    gameStatus: 'playing',
  });
  expect(localStorage.getItem('trainle-lang')).toBe('es');
  expect(localStorage.getItem('mantine-color-scheme-value')).toBe('dark');
  for (const old of [
    'trainle:daily:2026-12-07',
    'trainle:language',
    'trainle:theme',
    'trainle:stats',
    'trainle:seen-help',
  ]) {
    expect(localStorage.getItem(old)).toBeNull();
  }
});

test('ignores broken data', () => {
  localStorage.setItem('trainle:daily:2026-12-07', '{nonsense');
  expect(() => migrate(history)).not.toThrow();
  expect(history.getAll()).toEqual([]);
});
