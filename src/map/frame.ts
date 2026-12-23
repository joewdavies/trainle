import type { GeoProjection } from 'd3-geo';
import type { MapLayer } from '../lib/game';
import { decodeLines } from '../lib/data';
import type { CountryData, LayerName } from '../lib/types';
import { HOME_VIEW, type MapView } from '@joewdavies/minigame-kit';

type Point = [number, number];

/** What the clues look like in screen pixels at the starting zoom. */
export type Extents = {
  capital: Point[];
  border: Point[];
  neighbours: Point[][];
};

export function measure(data: CountryData, projection: GeoProjection): Extents {
  const screen = (layer: LayerName) =>
    decodeLines(data.layers[layer], data.scale).map((line) =>
      line.map((p) => projection(p)!),
    );
  return {
    capital: data.cities
      .filter((c) => c.capital)
      .map((c) => projection([c.lon, c.lat])!),
    border: screen('border').flat(),
    neighbours: screen('neighbours'),
  };
}

/**
 * The view for a set of layers. It starts fitted to the railways and only zooms
 * out when a new clue would otherwise fall outside the frame.
 */
export function homeView(
  extents: Extents,
  layers: MapLayer[],
  width: number,
  height: number,
): MapView {
  const points: Point[] = [];
  if (layers.includes('capital')) points.push(...extents.capital);
  if (layers.includes('border')) points.push(...extents.border);
  let [left, top, right, bottom] = [0, 0, width, height];
  for (const [x, y] of points) {
    left = Math.min(left, x - 12);
    top = Math.min(top, y - 12);
    right = Math.max(right, x + 12);
    bottom = Math.max(bottom, y + 12);
  }
  let k = Math.min(1, width / (right - left), height / (bottom - top));
  // Step back once more so the surroundings are visible.
  if (layers.includes('neighbours')) k *= 0.75;
  if (k >= 1) return HOME_VIEW;
  return {
    k,
    x: width / 2 - (k * (left + right)) / 2,
    y: height / 2 - (k * (top + bottom)) / 2,
  };
}

/** Pixels of line from a layer that are on screen in this view. */
export function visibleLength(
  lines: Point[][],
  view: MapView,
  width: number,
  height: number,
): number {
  let total = 0;
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1]!;
      const [bx, by] = line[i]!;
      const x = ((ax + bx) / 2) * view.k + view.x;
      const y = ((ay + by) / 2) * view.k + view.y;
      if (x > 0 && x < width && y > 0 && y < height) {
        total += Math.hypot(bx - ax, by - ay) * view.k;
      }
    }
  }
  return total;
}
