import { describe, expect, test } from 'vitest';
import { feedback } from './feedback';
import { bearing, direction, distanceKm, proximity } from './geo';

const madrid = { lat: 40.42, lon: -3.7 };
const paris = { lat: 48.86, lon: 2.35 };

describe('geometry', () => {
  test('distance', () => {
    expect(distanceKm(madrid, paris)).toBeCloseTo(1053, -1);
    expect(distanceKm(madrid, madrid)).toBe(0);
    expect(distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })).toBeCloseTo(
      20015,
      -1,
    );
  });

  test('bearing and compass direction', () => {
    const origin = { lat: 0, lon: 0 };
    expect(bearing(origin, { lat: 10, lon: 0 })).toBeCloseTo(0);
    expect(bearing(origin, { lat: 0, lon: 10 })).toBeCloseTo(90);
    expect(direction(bearing(madrid, paris))).toBe('NE');
    expect(direction(359)).toBe('N');
    expect(direction(180)).toBe('S');
  });

  test('takes the short way across the antimeridian', () => {
    expect(bearing({ lat: 0, lon: 179 }, { lat: 0, lon: -179 })).toBeCloseTo(
      90,
    );
  });

  test('proximity', () => {
    expect(proximity(0, true)).toBe(100);
    expect(proximity(10, false)).toBe(99);
    expect(proximity(10_000, false)).toBe(50);
    expect(proximity(25_000, false)).toBe(0);
  });

  test('feedback on a guess', () => {
    const es = { iso3: 'ESP', en: 'Spain', es: 'España', aliases: [] };
    const fr = { iso3: 'FRA', en: 'France', es: 'Francia', aliases: [] };
    const hint = feedback({ ...es, ...madrid }, { ...fr, ...paris });
    expect(hint).toMatchObject({ heading: 'NE', correct: false });
    expect(hint.proximity).toBe(95);
    expect(feedback({ ...es, ...madrid }, { ...es, ...madrid })).toMatchObject({
      km: 0,
      proximity: 100,
      correct: true,
    });
  });
});
