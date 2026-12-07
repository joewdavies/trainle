import { LAUNCH_DATE } from '../constants';

const MS_PER_DAY = 86_400_000;

/** Calendar days as UTC midnights, so daylight saving cannot skew the count. */
function dayNumber(key: string): number {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

/** 1 on launch day. Dates before launch also give 1. */
export function puzzleNumber(
  key: string,
  launch: string = LAUNCH_DATE,
): number {
  return Math.max(1, dayNumber(key) - dayNumber(launch) + 1);
}

export function keyForPuzzle(
  puzzle: number,
  launch: string = LAUNCH_DATE,
): string {
  const date = new Date((dayNumber(launch) + puzzle - 1) * MS_PER_DAY);
  return date.toISOString().slice(0, 10);
}

/** 0 = Sunday. */
export function weekday(key: string): number {
  return new Date(dayNumber(key) * MS_PER_DAY).getUTCDay();
}
