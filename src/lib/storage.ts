import { MAX_GUESSES } from '../constants';
import type { Round } from './game';

/** localStorage can be missing, full or blocked; the game must still work. */
export function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not saved; the current visit still works.
  }
}

const roundKey = (date: string) => `trainle:daily:${date}`;
const STATS_KEY = 'trainle:stats';

export function loadRound(date: string): Round | null {
  const value = read(roundKey(date)) as Partial<Round> | null;
  if (
    !value ||
    typeof value.iso3 !== 'string' ||
    !Array.isArray(value.guesses) ||
    !value.guesses.every((g) => typeof g === 'string') ||
    value.guesses.length > MAX_GUESSES ||
    !['playing', 'won', 'lost'].includes(value.status as string)
  ) {
    return null;
  }
  return value as Round;
}

export function saveRound(date: string, round: Round): void {
  write(roundKey(date), round);
}

export type Stats = {
  played: number;
  wins: number;
  streak: number;
  maxStreak: number;
  /** Wins by number of guesses, index 0 = first try. */
  distribution: number[];
  /** Last puzzle counted, so a reload never counts twice. */
  lastPuzzle: number;
  lastWin: number;
};

export const emptyStats = (): Stats => ({
  played: 0,
  wins: 0,
  streak: 0,
  maxStreak: 0,
  distribution: Array<number>(MAX_GUESSES).fill(0),
  lastPuzzle: 0,
  lastWin: 0,
});

export function loadStats(): Stats {
  const value = read(STATS_KEY) as Partial<Stats> | null;
  const empty = emptyStats();
  if (!value || typeof value !== 'object') return empty;
  const count = (n: unknown) =>
    typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  return {
    played: count(value.played),
    wins: count(value.wins),
    streak: count(value.streak),
    maxStreak: count(value.maxStreak),
    distribution: empty.distribution.map((_, i) =>
      count(value.distribution?.[i]),
    ),
    lastPuzzle: count(value.lastPuzzle),
    lastWin: count(value.lastWin),
  };
}

export function addResult(
  stats: Stats,
  puzzle: number,
  won: boolean,
  guesses: number,
): Stats {
  if (puzzle <= stats.lastPuzzle) return stats;
  const streak = won
    ? (stats.lastWin === puzzle - 1 ? stats.streak : 0) + 1
    : 0;
  const distribution = [...stats.distribution];
  if (won) distribution[guesses - 1] = (distribution[guesses - 1] ?? 0) + 1;
  return {
    played: stats.played + 1,
    wins: stats.wins + (won ? 1 : 0),
    streak,
    maxStreak: Math.max(stats.maxStreak, streak),
    distribution,
    lastPuzzle: puzzle,
    lastWin: won ? puzzle : stats.lastWin,
  };
}

export function recordResult(
  puzzle: number,
  won: boolean,
  guesses: number,
): void {
  write(STATS_KEY, addResult(loadStats(), puzzle, won, guesses));
}

/** A streak ends when a day is missed, even before the next game. */
export function currentStreak(stats: Stats, puzzle: number): number {
  return stats.lastWin >= puzzle - 1 ? stats.streak : 0;
}
