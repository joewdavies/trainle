// Carries the first release's saved games over to the shared storage layout
// (see the kit's DESIGN.md). Safe to run on every visit.
import { type HistoryService } from '@joewdavies/minigame-kit';
import { MAX_GUESSES } from '../constants';
import { countryWithIso3 } from './feedback';

const OLD_ROUND = /^trainle:daily:(\d{4}-\d{2}-\d{2})$/;

function parse(raw: string | null): unknown {
  try {
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Whether the copy is really there. Full storage does not throw (the kit only
 * warns), and an original may not go before its copy is saved.
 */
function save(key: string, value: string): boolean {
  localStorage.setItem(key, value);
  return localStorage.getItem(key) === value;
}

function moveSetting(from: string, to: string) {
  const value = parse(localStorage.getItem(from));
  // A choice made since then stands.
  const newer = localStorage.getItem(to) !== null;
  if (typeof value !== 'string' || newer || save(to, value)) {
    localStorage.removeItem(from);
  }
}

function migrateRound(key: string, day: string, history: HistoryService) {
  const round = parse(localStorage.getItem(key)) as {
    iso3?: string;
    guesses?: string[];
    status?: string;
  } | null;
  const answer = round?.iso3 ? countryWithIso3(round.iso3) : undefined;
  if (!round || !answer || !Array.isArray(round.guesses)) return;
  // A territory that can no longer be guessed keeps its code as its name.
  const names = round.guesses.map((g) => countryWithIso3(g)?.name ?? g);
  const status =
    round.status === 'won' || round.status === 'lost'
      ? round.status
      : 'playing';

  let saved = save(
    `trainle:daily:${day}:state`,
    JSON.stringify({
      guesses: Array.from({ length: MAX_GUESSES }, (_, i) => names[i] ?? ''),
      guessCount: names.length,
      gameStatus: status,
    }),
  );
  if (status !== 'playing') {
    saved = save(`trainle:daily:${day}:finished`, status) && saved;
    history.upsert(
      history.buildRecord({
        date: day,
        countryCode: answer.code,
        countryName: answer.name,
        result: status,
        guesses: names,
        finishedAt: new Date(`${day}T12:00:00`).getTime(),
      }),
    );
    saved &&= history
      .getAll()
      .some((g) => g.date === day && g.countryCode === answer.code);
  }
  if (saved) localStorage.removeItem(key);
}

export function migrate(history: HistoryService): void {
  try {
    moveSetting('trainle:language', 'trainle-lang');
    moveSetting('trainle:theme', 'mantine-color-scheme-value');
    for (const key of Object.keys(localStorage)) {
      const day = OLD_ROUND.exec(key)?.[1];
      if (day) migrateRound(key, day, history);
    }
    localStorage.removeItem('trainle:seen-help');
    localStorage.removeItem('trainle:stats');
  } catch {
    // Storage is blocked or full; the game still works.
  }
}
