import { expect, test } from 'vitest';
import { addGuess, MAP_LAYERS, newRound, visibleLayers } from './game';

test('one more layer after each wrong guess', () => {
  let round = newRound('ESP');
  for (const [i, guess] of ['FRA', 'PRT', 'ITA', 'DEU', 'MAR'].entries()) {
    expect(visibleLayers(round)).toEqual(MAP_LAYERS.slice(0, i + 1));
    round = addGuess(round, guess);
  }
  expect(visibleLayers(round)).toEqual([...MAP_LAYERS]);
  expect(round.status).toBe('playing');
  expect(addGuess(round, 'GBR').status).toBe('lost');
});

test('a correct guess wins and reveals everything', () => {
  const round = addGuess(newRound('ESP'), 'ESP');
  expect(round.status).toBe('won');
  expect(visibleLayers(round)).toEqual([...MAP_LAYERS]);
  expect(addGuess(round, 'FRA')).toBe(round);
});

test('repeated guesses are ignored', () => {
  const round = addGuess(newRound('ESP'), 'FRA');
  expect(addGuess(round, 'FRA')).toBe(round);
});
