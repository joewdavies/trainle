import type { GuessCountry } from './types';

/** Lower case without accents or punctuation. */
export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[.'’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const spellings = (c: GuessCountry) => [c.en, c.es, ...c.aliases];

/** The country whose name or alias is exactly this text. */
export function matchCountry(
  countries: GuessCountry[],
  text: string,
): GuessCountry | undefined {
  const query = normalise(text);
  if (!query) return undefined;
  // Display names win over aliases ("Congo" must not shadow another name).
  return (
    countries.find((c) => [c.en, c.es].some((n) => normalise(n) === query)) ??
    countries.find((c) => c.aliases.some((n) => normalise(n) === query))
  );
}

function score(name: string, query: string): number {
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(` ${query}`)) return 2;
  // Mid-word matches only once the query is long enough to mean something.
  return query.length >= 3 && name.includes(query) ? 3 : Infinity;
}

export function searchCountries(
  countries: GuessCountry[],
  text: string,
  language: 'en' | 'es',
  limit = 8,
): GuessCountry[] {
  const query = normalise(text);
  if (!query) return [];
  return countries
    .map((country) => ({
      country,
      rank: Math.min(
        ...spellings(country).map((name, i) => {
          const base = score(normalise(name), query);
          // Prefer the name shown in the player's language, then aliases.
          const shown = i === (language === 'en' ? 0 : 1);
          return base === 0 ? 0 : base + (shown ? 0 : 0.5);
        }),
      ),
    }))
    .filter((hit) => hit.rank < Infinity)
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.country[language].localeCompare(b.country[language], language),
    )
    .slice(0, limit)
    .map((hit) => hit.country);
}
