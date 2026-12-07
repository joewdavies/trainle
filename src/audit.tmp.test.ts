import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import all from '../public/data/all-countries.json';
import index from '../public/data/index.json';
import { decodeLines } from './lib/data';
import { normalise } from './lib/search';
import type { CountryData, LayerName } from './lib/types';
import { fitProjection } from './map/projection';

test('audit', () => {
  const W = 360;
  const H = 360;
  const thin: Record<string, string[]> = {};
  const add = (k: string, v: string) => (thin[k] ??= []).push(v);
  for (const { iso3, difficulty } of index.countries) {
    const data = JSON.parse(
      readFileSync(`public/data/countries/${iso3}.json`, 'utf8'),
    ) as CountryData;
    const projection = fitProjection(data, W, H);
    // Visible length in pixels of each layer inside the fitted frame.
    for (const layer of ['water', 'border', 'neighbours'] as LayerName[]) {
      let px = 0;
      for (const line of decodeLines(data.layers[layer], data.scale)) {
        const pts = line.map((p) => projection(p)!);
        for (let i = 1; i < pts.length; i++) {
          const [a, b] = [pts[i - 1]!, pts[i]!];
          const mx = (a[0] + b[0]) / 2;
          const my = (a[1] + b[1]) / 2;
          if (mx > 0 && mx < W && my > 0 && my < H)
            px += Math.hypot(a[0] - b[0], a[1] - b[1]);
        }
      }
      if (px < 60) add(layer, `${iso3}:${Math.round(px)}`);
    }
    const inFrame = data.cities.filter((c) => {
      const [x, y] = projection([c.lon, c.lat])!;
      return x > 0 && x < W && y > 0 && y < H;
    });
    if (inFrame.filter((c) => !c.capital).length < 2)
      add('cities', `${iso3}:${inFrame.length}`);
    if (!inFrame.some((c) => c.capital)) add('capital', iso3);
    add(`difficulty${difficulty}`, iso3);
  }
  console.log(JSON.stringify(thin));
  console.log(
    'capitals',
    index.countries
      .map(({ iso3 }) => {
        const d = JSON.parse(
          readFileSync(`public/data/countries/${iso3}.json`, 'utf8'),
        ) as CountryData;
        return `${iso3}=${d.cities.find((c) => c.capital)?.name}`;
      })
      .join(', '),
  );
  const owners = new Map<string, Set<string>>();
  for (const c of all)
    for (const n of [c.en, c.es, ...c.aliases]) {
      const k = normalise(n);
      (owners.get(k) ?? owners.set(k, new Set()).get(k)!).add(c.iso3);
    }
  console.log(
    'ambiguous',
    [...owners].filter(([, s]) => s.size > 1).map(([k, s]) => `${k}:${[...s]}`),
  );
  console.log(
    'long names',
    all
      .filter((c) => c.en.length > 22 || c.es.length > 22)
      .map((c) => `${c.iso3} ${c.en} / ${c.es}`),
  );
});
