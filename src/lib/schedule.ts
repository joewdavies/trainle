import { NO_REPEAT_DAYS } from '../constants';
import { keyForPuzzle, weekday } from './daily';
import type { Difficulty, IndexEntry } from './types';

/** Difficulty wanted per weekday, Sunday first: easy early, hard weekends. */
const WEEK: Difficulty[] = [3, 1, 1, 2, 2, 2, 3];

const FALLBACK: Record<Difficulty, Difficulty[]> = {
  1: [1, 2, 3],
  2: [2, 1, 3],
  3: [3, 2, 1],
};

/** FNV-1a. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32. */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The countries of puzzles 1..count. Replayed from launch so that the
 * no-repeat rule needs no server: everyone computes the same list.
 */
export function schedule(entries: IndexEntry[], count: number): string[] {
  const sorted = [...entries].sort((a, b) => (a.iso3 < b.iso3 ? -1 : 1));
  const window = Math.min(NO_REPEAT_DAYS, sorted.length - 1);
  const lastUsed = new Map<string, number>();
  const picks: string[] = [];

  for (let puzzle = 1; puzzle <= count; puzzle++) {
    const key = keyForPuzzle(puzzle);
    const free = sorted.filter(
      (c) => puzzle - (lastUsed.get(c.iso3) ?? -Infinity) > window,
    );
    let pool: IndexEntry[] = [];
    for (const level of FALLBACK[WEEK[weekday(key)]!]) {
      pool = free.filter((c) => c.difficulty === level);
      if (pool.length > 0) break;
    }
    const next = random(hashString(`trainle:${key}`))();
    const pick = pool[Math.floor(next * pool.length)]!.iso3;
    lastUsed.set(pick, puzzle);
    picks.push(pick);
  }
  return picks;
}

export function countryForPuzzle(
  entries: IndexEntry[],
  puzzle: number,
): string {
  return schedule(entries, puzzle)[puzzle - 1]!;
}
