import {
  countries,
  getCompassDirection,
  getCountryName,
  type Country,
  type DirectionKey,
  type GameResult,
  type GuessView,
  type Language,
} from '@joewdavies/minigame-kit';
import { ISO3 } from './codes';
import { distanceKm, MAX_DISTANCE_KM, proximity, type Point } from './geo';
import type { GuessCountry } from './types';

/** This game's reference points, by ISO 3166-1 alpha-3. */
export type Places = Map<string, GuessCountry>;

const byName = new Map(countries.map((c) => [c.name, c]));
export const countryNamed = (name: string) => byName.get(name);
export const countryWithIso3 = (iso3: string) =>
  countries.find((c) => ISO3[c.code] === iso3);

function point(country: Country, places: Places): Point {
  // Every country the picker offers has a point (checked by a test).
  return places.get(ISO3[country.code]!)!;
}

const heading = (from: Point, to: Point) =>
  getCompassDirection(
    { latitude: from.lat, longitude: from.lon },
    { latitude: to.lat, longitude: to.lon },
  ) as DirectionKey;

/** What a guess says about the answer. */
export function toGuessView(
  guess: Country,
  answer: Country,
  places: Places,
  language: Language,
): GuessView {
  const correct = guess.code === answer.code;
  const from = point(guess, places);
  const to = point(answer, places);
  const km = correct ? 0 : distanceKm(from, to);
  return {
    name: getCountryName(guess, language),
    distanceKm: Math.round(km),
    proximity: proximity(km, correct),
    direction: heading(from, to),
    correct,
  };
}

/** For the share text: how near a stored guess was. */
export function measureWith(places: Places) {
  return (name: string, game: GameResult) => {
    const guess = countryNamed(name);
    const answer = countryNamed(game.countryName);
    if (!guess || !answer) return null;
    const from = point(guess, places);
    const to = point(answer, places);
    return {
      proximity: 100 - (distanceKm(from, to) / MAX_DISTANCE_KM) * 100,
      direction: heading(from, to),
    };
  };
}
