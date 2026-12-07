import { describe, expect, test } from 'vitest';
import all from '../../public/data/all-countries.json';
import { matchCountry, searchCountries } from './search';
import type { GuessCountry } from './types';

const countries = all as GuessCountry[];
const iso = (text: string) => matchCountry(countries, text)?.iso3;

describe('guess matching', () => {
  test.each([
    ['UK', 'GBR'],
    ['u.k.', 'GBR'],
    ['Great Britain', 'GBR'],
    ['USA', 'USA'],
    ['us', 'USA'],
    ['America', 'USA'],
    ['Czechia', 'CZE'],
    ['Czech Republic', 'CZE'],
    ['turkiye', 'TUR'],
    ['Ivory Coast', 'CIV'],
    ["cote d'ivoire", 'CIV'],
    ['Holland', 'NLD'],
    ['españa', 'ESP'],
    ['Espana', 'ESP'],
    ['  france  ', 'FRA'],
    ['DR Congo', 'COD'],
    ['Congo', 'COG'],
  ])('%s', (text, expected) => expect(iso(text)).toBe(expected));

  test('rejects what is not a country', () => {
    expect(iso('Narnia')).toBeUndefined();
    expect(iso('')).toBeUndefined();
    expect(iso('Fra')).not.toBe('ESP');
  });

  test('every country is found by its own names', () => {
    for (const country of countries) {
      expect(iso(country.en), country.en).toBe(country.iso3);
      expect(iso(country.es), country.es).toBe(country.iso3);
    }
  });

  test('suggestions rank the obvious first', () => {
    const first = (text: string) =>
      searchCountries(countries, text, 'en')[0]?.iso3;
    expect(first('spa')).toBe('ESP');
    expect(first('uk')).toBe('GBR');
    expect(first('ger')).toBe('DEU');
    expect(searchCountries(countries, 'a', 'en').length).toBe(8);
    expect(searchCountries(countries, '', 'en')).toEqual([]);
  });
});
