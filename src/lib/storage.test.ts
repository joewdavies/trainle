import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  addResult,
  currentStreak,
  emptyStats,
  loadRound,
  loadStats,
  recordResult,
  saveRound,
} from './storage';

function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

beforeEach(() => vi.stubGlobal('localStorage', fakeStorage()));
afterEach(() => vi.unstubAllGlobals());

describe('stats', () => {
  test('count wins, streaks and the distribution', () => {
    let stats = addResult(emptyStats(), 1, true, 3);
    stats = addResult(stats, 2, true, 1);
    expect(stats).toMatchObject({
      played: 2,
      wins: 2,
      streak: 2,
      maxStreak: 2,
    });
    expect(stats.distribution).toEqual([1, 0, 1, 0, 0, 0]);
    stats = addResult(stats, 3, false, 6);
    expect(stats).toMatchObject({ played: 3, streak: 0, maxStreak: 2 });
  });

  test('a missed day breaks the streak', () => {
    const stats = addResult(emptyStats(), 1, true, 2);
    expect(currentStreak(stats, 2)).toBe(1);
    expect(currentStreak(stats, 3)).toBe(0);
    expect(addResult(stats, 3, true, 2).streak).toBe(1);
  });

  test('a puzzle is only counted once', () => {
    recordResult(5, true, 2);
    recordResult(5, true, 2);
    expect(loadStats().played).toBe(1);
  });
});

describe('storage that cannot be trusted', () => {
  test.each(['not json', '"text"', '42', 'null', '{"distribution":"x"}'])(
    'survives %s',
    (raw) => {
      vi.stubGlobal(
        'localStorage',
        fakeStorage({ 'trainle:stats': raw, 'trainle:daily:d': raw }),
      );
      expect(loadStats()).toEqual(emptyStats());
      expect(loadRound('d')).toBeNull();
    },
  );

  test('rejects an impossible saved game', () => {
    saveRound('d', { iso3: 'ESP', guesses: Array(9).fill('F'), status: 'won' });
    expect(loadRound('d')).toBeNull();
  });

  test('survives localStorage being missing or blocked', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(loadStats()).toEqual(emptyStats());
    expect(() => recordResult(1, true, 1)).not.toThrow();
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });
    expect(loadRound('d')).toBeNull();
    expect(() => recordResult(1, true, 1)).not.toThrow();
  });
});
