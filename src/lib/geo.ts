// Trainle's distance and proximity rules. Compass directions come from the kit.
export type Point = { lat: number; lon: number };

const EARTH_RADIUS_KM = 6371;
/** Roughly half the Earth's circumference, as in Statle. */
export const MAX_DISTANCE_KM = 20_000;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function distanceKm(a: Point, b: Point): number {
  const dLat = radians(b.lat - a.lat);
  const dLon = radians(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) *
      Math.cos(radians(b.lat)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 100 only for the right answer; wrong guesses top out at 99. */
export function proximity(km: number, correct: boolean): number {
  if (correct) return 100;
  const value = Math.round(100 - (km / MAX_DISTANCE_KM) * 100);
  return Math.max(0, Math.min(99, value));
}
