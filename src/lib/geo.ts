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

/** Constant-heading (rhumb line) bearing from a to b, 0–360, as in Statle. */
export function bearing(a: Point, b: Point): number {
  const from = radians(a.lat);
  const to = radians(b.lat);
  let dLon = radians(b.lon - a.lon);
  if (Math.abs(dLon) > Math.PI) dLon -= Math.sign(dLon) * 2 * Math.PI;
  const stretch = Math.log(
    Math.tan(Math.PI / 4 + to / 2) / Math.tan(Math.PI / 4 + from / 2),
  );
  return ((Math.atan2(dLon, stretch) * 180) / Math.PI + 360) % 360;
}

export const DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const ARROWS: Record<Direction, string> = {
  N: '⬆️',
  NE: '↗️',
  E: '➡️',
  SE: '↘️',
  S: '⬇️',
  SW: '↙️',
  W: '⬅️',
  NW: '↖️',
};

export function direction(degrees: number): Direction {
  return DIRECTIONS[Math.round(degrees / 45) % 8]!;
}

/** 100 only for the right answer; wrong guesses top out at 99. */
export function proximity(km: number, correct: boolean): number {
  if (correct) return 100;
  const value = Math.round(100 - (km / MAX_DISTANCE_KM) * 100);
  return Math.max(0, Math.min(99, value));
}
