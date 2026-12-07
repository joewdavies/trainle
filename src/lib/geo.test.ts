import { countries } from '@joewdavies/minigame-kit';
import { describe, expect, test } from 'vitest';
import all from '../../public/data/all-countries.json';
import { countryNamed, measureWith, toGuessView } from './feedback';
import { distanceKm, proximity } from './geo';

const places = new Map(all.map((c) => [c.iso3, c]));
const spain = countryNamed('Spain')!;
const france = countryNamed('France')!;

describe('geometry', () => {
  test('distance', () => {
    const madrid = { lat: 40.42, lon: -3.7 };
    const paris = { lat: 48.86, lon: 2.35 };
    expect(distanceKm(madrid, paris)).toBeCloseTo(1053, -1);
    expect(distanceKm(madrid, madrid)).toBe(0);
    expect(distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })).toBeCloseTo(
      20015,
      -1,
    );
  });

  test('proximity', () => {
    expect(proximity(0, true)).toBe(100);
    expect(proximity(10, false)).toBe(99);
    expect(proximity(10_000, false)).toBe(50);
    expect(proximity(25_000, false)).toBe(0);
  });

  test('feedback on a guess', () => {
    expect(countries).toContain(spain);
    const hint = toGuessView(spain, france, places, 'es');
    expect(hint).toMatchObject({
      name: 'España',
      direction: 'NE',
      correct: false,
    });
    expect(hint.proximity).toBeGreaterThan(90);
    expect(toGuessView(spain, spain, places, 'en')).toMatchObject({
      distanceKm: 0,
      proximity: 100,
      correct: true,
    });
  });

  test('the share text measures stored guesses', () => {
    const game = { countryName: 'France' } as never;
    expect(measureWith(places)('Spain', game)).toMatchObject({
      direction: 'NE',
    });
    expect(measureWith(places)('Atlantis', game)).toBeNull();
  });
});
