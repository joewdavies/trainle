import {
  geoAzimuthalEqualArea,
  geoConicEqualArea,
  type GeoProjection,
} from 'd3-geo';
import type { CountryData } from '../lib/types';
import { decodeLines } from '../lib/data';

/** Equal-area projection centred on the network and fitted to the frame. */
export function fitProjection(
  data: CountryData,
  width: number,
  height: number,
  padding = 18,
): GeoProjection {
  const { type, rotate, parallels } = data.projection;
  const projection =
    type === 'conic'
      ? geoConicEqualArea().parallels(parallels ?? [30, 60])
      : geoAzimuthalEqualArea();
  projection.rotate(rotate);
  // Only the railways decide the framing, so size gives nothing away.
  const coordinates = decodeLines(
    [...data.layers.rail, ...data.layers.highspeed],
    data.scale,
  );
  projection.fitExtent(
    [
      [padding, padding],
      [
        Math.max(padding + 1, width - padding),
        Math.max(padding + 1, height - padding),
      ],
    ],
    { type: 'MultiLineString', coordinates },
  );
  return projection;
}
