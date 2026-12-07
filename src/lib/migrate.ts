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

  localStorage.setItem(
    `trainle:daily:${day}:state`,
    JSON.stringify({
      guesses: Array.from({ length: MAX_GUESSES }, (_, i) => names[i] ?? ''),
      guessCount: names.length,
      gameStatus: status,
    }),
  );
  if (status !== 'playing') {
    localStorage.setItem(`trainle:daily:${day}:finished`, status);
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
  }
  localStorage.removeItem(key);
}

export function migrate(history: HistoryService): void {
  try {
    const language = parse(localStorage.getItem('trainle:language'));
    if (typeof language === 'string') {
      localStorage.setItem('trainle-lang', language);
    }
    const theme = parse(localStorage.getItem('trainle:theme'));
    if (typeof theme === 'string') {
      localStorage.setItem('mantine-color-scheme-value', theme);
    }
    for (const key of Object.keys(localStorage)) {
      const day = OLD_ROUND.exec(key)?.[1];
      if (day) migrateRound(key, day, history);
    }
    for (const key of ['language', 'theme', 'seen-help', 'stats']) {
      localStorage.removeItem(`trainle:${key}`);
    }
  } catch {
    // Storage is blocked or full; the game still works.
  }
}
