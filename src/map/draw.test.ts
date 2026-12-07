import { expect, test } from 'vitest';
import { LINE_WIDTHS } from './draw';

test('coastlines and borders are thinner than the railways', () => {
  const { neighbours, water, border, rail, highspeed } = LINE_WIDTHS;
  expect(Math.max(neighbours, water, border)).toBeLessThan(rail);
  expect(rail).toBeLessThan(highspeed);
});
