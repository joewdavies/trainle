import { expect, test } from 'vitest';
import { shareText, square } from './share';

test('a win', () => {
  expect(shareText(42, [40, 90, 100], true)).toBe(
    'Trainle #42 🚆 3/6\n🟥🟨🟩\njoewdavies.github.io/trainle',
  );
});

test('a loss shows X', () => {
  expect(shareText(7, [10, 20, 30, 40, 50, 99], false)).toBe(
    'Trainle #7 🚆 X/6\n🟥🟥🟥🟥🟥🟨\njoewdavies.github.io/trainle',
  );
});

test('practice games are labelled', () => {
  expect(shareText(null, [100], true).split('\n')[0]).toBe(
    'Trainle (practice) 🚆 1/6',
  );
});

test('square colours', () => {
  expect([0, 84, 85, 99, 100].map(square)).toEqual([
    '🟥',
    '🟥',
    '🟨',
    '🟨',
    '🟩',
  ]);
});
