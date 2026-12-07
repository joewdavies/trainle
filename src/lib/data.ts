import type { CountryData, GuessCountry, IndexEntry } from './types';

const base = `${import.meta.env.BASE_URL}data/`;

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(base + path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return (await response.json()) as T;
}

export const loadIndex = async (): Promise<IndexEntry[]> =>
  (await getJson<{ countries: IndexEntry[] }>('index.json')).countries;

export const loadGuessCountries = () =>
  getJson<GuessCountry[]>('all-countries.json');

/** The hash in the URL lets the service worker cache files for good. */
export const loadCountry = (entry: IndexEntry) =>
  getJson<CountryData>(`countries/${entry.iso3}.json?v=${entry.hash}`);

/** Undo the pipeline's delta encoding: lines of [lon, lat]. */
export function decodeLines(
  lines: number[][],
  scale: number,
): [number, number][][] {
  return lines.map((line) => {
    const points: [number, number][] = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i + 1 < line.length; i += 2) {
      x += line[i]!;
      y += line[i + 1]!;
      points.push([x / scale, y / scale]);
    }
    return points;
  });
}
