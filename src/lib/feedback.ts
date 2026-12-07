import {
  bearing,
  direction,
  distanceKm,
  proximity,
  type Direction,
} from './geo';
import type { GuessCountry } from './types';

export type Feedback = {
  km: number;
  proximity: number;
  heading: Direction;
  correct: boolean;
};

/** What a guess says about the answer. */
export function feedback(guess: GuessCountry, answer: GuessCountry): Feedback {
  const correct = guess.iso3 === answer.iso3;
  const km = correct ? 0 : distanceKm(guess, answer);
  return {
    km: Math.round(km),
    proximity: proximity(km, correct),
    heading: direction(bearing(guess, answer)),
    correct,
  };
}
