import { MAX_GUESSES, SHARE_URL } from '../constants';

/** Green: right. Yellow: close (85 % or more). Red: far. */
export function square(proximity: number): string {
  if (proximity >= 100) return '🟩';
  return proximity >= 85 ? '🟨' : '🟥';
}

export function shareText(
  puzzle: number | null,
  proximities: number[],
  won: boolean,
): string {
  const title = puzzle === null ? 'Trainle (practice)' : `Trainle #${puzzle}`;
  const tries = won ? String(proximities.length) : 'X';
  return [
    `${title} 🚆 ${tries}/${MAX_GUESSES}`,
    proximities.map(square).join(''),
    SHARE_URL,
  ].join('\n');
}
