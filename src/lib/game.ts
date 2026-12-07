import { MAX_GUESSES } from '../constants';

export type Status = 'playing' | 'won' | 'lost';

export type Round = {
  iso3: string;
  guesses: string[];
  status: Status;
};

export const newRound = (iso3: string): Round => ({
  iso3,
  guesses: [],
  status: 'playing',
});

/** Returns the same object when the guess is not allowed. */
export function addGuess(round: Round, guess: string): Round {
  if (round.status !== 'playing' || round.guesses.includes(guess)) return round;
  const guesses = [...round.guesses, guess];
  const status =
    guess === round.iso3
      ? 'won'
      : guesses.length >= MAX_GUESSES
        ? 'lost'
        : 'playing';
  return { ...round, guesses, status };
}

export const MAP_LAYERS = [
  'rail',
  'water',
  'cities',
  'capital',
  'border',
  'neighbours',
] as const;
export type MapLayer = (typeof MAP_LAYERS)[number];

/** One more layer per wrong guess; everything once the round is over. */
export function visibleLayers(round: Round): MapLayer[] {
  if (round.status !== 'playing') return [...MAP_LAYERS];
  return MAP_LAYERS.slice(0, round.guesses.length + 1);
}
