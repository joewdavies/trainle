import type { CountryData, GuessCountry, IndexEntry } from './types';
import { decodeLines } from './lines.ts';
export { decodeLines };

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

/**
 * The land around a country, everything else being sea. The coast gives the
 * country away, so this must not be asked for before the last clue.
 */
export async function loadLand(data: CountryData): Promise<Land> {
  const { iso3, hash, scale } = data;
  const { country, land } = await getJson<{ country: string; land: number[][] }>(`sea/${iso3}.json?v=${hash}`); // prettier-ignore
  // Made for another version of the country, it would not meet its lines.
  if (country !== hash) throw new Error(`sea/${iso3}.json: outdated`);
  return (loaded = { iso3, rings: decodeLines(land, scale) });
}

type Land = { iso3: string; rings: [number, number][][] };
let loaded: Land | undefined;
/** The land if it is here already, so that the result opens with its sea. */
export const landAtHand = ({ iso3 }: CountryData) =>
  loaded?.iso3 === iso3 ? loaded : undefined;

/** The hash in the URL lets the service worker cache files for good. */
export async function loadCountry(entry: IndexEntry): Promise<CountryData> {
  const path = `countries/${entry.iso3}.json?v=${entry.hash}`;
  const data = await getJson<CountryData>(path);
  void keepOffline(base + path);
  return { ...data, hash: entry.hash };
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
