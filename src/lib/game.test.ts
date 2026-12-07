import { expect, test } from 'vitest';
import { MAP_LAYERS, visibleLayers } from './game';

test('one more layer after each wrong guess', () => {
  for (let guesses = 0; guesses < 6; guesses++) {
    expect(visibleLayers(guesses, false)).toEqual(
      MAP_LAYERS.slice(0, guesses + 1),
    );
  }
});

test('the result shows every layer', () => {
  expect(visibleLayers(1, true)).toEqual([...MAP_LAYERS]);
});
