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
export async function loadCountry(entry: IndexEntry): Promise<CountryData> {
  const path = `countries/${entry.iso3}.json?v=${entry.hash}`;
  const data = await getJson<CountryData>(path);
  void keepOffline(base + path);
  return data;
}

/**
 * On a first visit the service worker is not yet in charge when the map is
 * fetched, so store it directly for offline play.
 */
async function keepOffline(url: string): Promise<void> {
  try {
    if (!('serviceWorker' in navigator) || !('caches' in window)) return;
    const cache = await caches.open('trainle-countries');
    if (!(await cache.match(url))) await cache.add(url);
  } catch {
    // Offline play is a bonus.
  }
}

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
