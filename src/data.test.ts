import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { geoArea, geoDistance } from 'd3-geo';
import { describe, expect, test } from 'vitest';
import all from '../public/data/all-countries.json';
import index from '../public/data/index.json';
import { countries as pickable } from '@joewdavies/minigame-kit';
import { translations } from './i18n';
import { ISO3 } from './lib/codes';
import { decodeLines } from './lib/data';
import type { CountryData } from './lib/types';
import { MAP_LAYERS } from './lib/game';
import { homeView, measure, visibleLength } from './map/frame';
import { fitProjection } from './map/projection';

const guessable = new Set(all.map((c) => c.iso3));

describe('published data', () => {
  test('has enough countries of each difficulty', () => {
    expect(index.countries.length).toBeGreaterThan(100);
    for (const level of [1, 2, 3]) {
      const count = index.countries.filter(
        (c) => c.difficulty === level,
      ).length;
      expect(count).toBeGreaterThanOrEqual(29);
    }
  });

  test.each(index.countries)('$iso3 is complete', ({ iso3, hash }) => {
    const bytes = readFileSync(`public/data/countries/${iso3}.json`);
    expect(gzipSync(bytes).length).toBeLessThan(100_000);
    expect(createHash('sha1').update(bytes).digest('hex').slice(0, 10)).toBe(
      hash,
    );

    const data = JSON.parse(bytes.toString('utf8')) as CountryData;
    expect(guessable.has(iso3)).toBe(true);
    expect(data.lengthKm).toBeGreaterThanOrEqual(300);
    expect(data.fact?.en).toBeTruthy();
    expect(data.fact?.es).toBeTruthy();
    expect(data.fact?.fr).toBeTruthy();
    expect(data.fact?.de).toBeTruthy();
    expect(data.layers.rail.length).toBeGreaterThan(0);
    expect(data.layers.border.length).toBeGreaterThan(0);
    expect(data.cities.filter((c) => c.capital).length).toBeLessThanOrEqual(1);

    // The network must fill the frame and stay inside it.
    const projection = fitProjection(data, 400, 400, 10);
    const points = decodeLines(
      [...data.layers.rail, ...data.layers.highspeed],
      data.scale,
    ).flat();
    const screen = points.map((p) => projection(p)!);
    const span = (axis: 0 | 1) => {
      const values = screen.map((p) => p[axis]);
      return Math.max(...values) - Math.min(...values);
    };
    expect(Math.max(span(0), span(1))).toBeGreaterThan(370);
    expect(Math.max(span(0), span(1))).toBeLessThan(385);
    // No stray point on the far side of the world (antimeridian bugs).
    expect(
      Math.max(...points.map((p) => geoDistance(p, data.centroid))),
    ).toBeLessThan(1.6);
  });
});

test.each(index.countries)('$iso3 has a sea', ({ iso3, hash }) => {
  const read = (folder: string) =>
    readFileSync(`public/data/${folder}/${iso3}.json`);
  const { scale } = JSON.parse(read('countries').toString()) as CountryData;
  const bytes = read('sea');
  expect(gzipSync(bytes).length).toBeLessThan(60_000);
  const { country, land } = JSON.parse(bytes.toString()) as {
    country: string;
    land: number[][];
  };
  expect(country, 'run pipeline/sea.py after build.py').toBe(hash);
  const areas = decodeLines(land, scale).map((ring) =>
    geoArea({ type: 'Polygon', coordinates: [ring] }),
  );
  expect(areas.length).toBeGreaterThan(0);
  // A ring running the wrong way round covers the rest of the globe instead.
  expect(Math.max(...areas)).toBeLessThan(2 * Math.PI);
});

/** Remote islands, where the last clue says there is nobody nearby. */
const ISOLATED = ['NZL'];

test.each(index.countries)(
  'every wrong guess shows something new for $iso3',
  ({ iso3 }) => {
    const data = JSON.parse(
      readFileSync(`public/data/countries/${iso3}.json`, 'utf8'),
    ) as CountryData;
    const size = 360;
    const projection = fitProjection(data, size, size);
    const extents = measure(data, projection);
    const seen = (lines: [number, number][][], step: number) =>
      visibleLength(
        lines,
        homeView(extents, MAP_LAYERS.slice(0, step), size, size),
        size,
        size,
      );
    const screen = (layer: 'water' | 'border') =>
      decodeLines(data.layers[layer], data.scale).map((line) =>
        line.map((p) => projection(p)!),
      );
    const onScreen = (capital: boolean, step: number) => {
      const view = homeView(extents, MAP_LAYERS.slice(0, step), size, size);
      return data.cities.filter((c) => {
        const [x, y] = projection([c.lon, c.lat])!;
        const px = x * view.k + view.x;
        const py = y * view.k + view.y;
        return (
          c.capital === capital && px > 0 && px < size && py > 0 && py < size
        );
      }).length;
    };

    expect(seen(screen('water'), 2), 'water').toBeGreaterThan(20);
    expect(onScreen(false, 3), 'cities').toBeGreaterThan(0);
    expect(onScreen(true, 4), 'capital').toBe(1);
    expect(seen(screen('border'), 5), 'border').toBeGreaterThan(100);
    if (!ISOLATED.includes(iso3)) {
      expect(seen(extents.neighbours, 6), 'neighbours').toBeGreaterThan(25);
    }
  },
);

test('every pickable country has a point, and every answer can be picked', () => {
  const offered = new Set(pickable.map((c) => ISO3[c.code]));
  for (const country of pickable) {
    expect(guessable.has(ISO3[country.code]!), country.name).toBe(true);
  }
  for (const { iso3 } of index.countries) {
    expect(offered.has(iso3), iso3).toBe(true);
  }
});

test('every language has the same strings', () => {
  const keys = Object.keys(translations.es!);
  expect(Object.keys(translations.fr!)).toEqual(keys);
  expect(Object.keys(translations.de!)).toEqual(keys);
});
