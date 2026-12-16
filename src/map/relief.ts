// Where a country's hillshade image sits, shared by the app and
// scripts/relief.ts, which draws the image to exactly this box.
import { geoAzimuthalEqualArea, geoConicEqualArea, geoPath } from 'd3-geo';
import { decodeLines } from '../lib/lines.ts';
import type { CountryData } from '../lib/types.ts';

/** Grey-on-white shadows turned into grey-on-black, for a dark map. */
export function inverted(image: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d')!;
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'difference';
  context.drawImage(image, 0, 0);
  return canvas;
}

/** The country's projection at scale 1 around 0,0. */
export function unitProjection({ projection }: CountryData) {
  const p =
    projection.type === 'conic'
      ? geoConicEqualArea().parallels(projection.parallels ?? [30, 60])
      : geoAzimuthalEqualArea();
  return p.rotate(projection.rotate).scale(1).translate([0, 0]);
}

/** The border's bounds in unit projection coordinates. */
export function reliefBox(data: CountryData) {
  const [[x0, y0], [x1, y1]] = geoPath(unitProjection(data)).bounds({
    type: 'MultiLineString',
    coordinates: decodeLines(data.layers.border, data.scale),
  });
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}
