export const MAP_LAYERS = [
  'rail',
  'cities',
  'capital',
  'water',
  'border',
  'neighbours',
] as const;
export type MapLayer = (typeof MAP_LAYERS)[number];

/** One more layer per guess; everything once the result is shown. */
export function visibleLayers(guesses: number, revealed: boolean): MapLayer[] {
  return revealed ? [...MAP_LAYERS] : MAP_LAYERS.slice(0, guesses + 1);
}
