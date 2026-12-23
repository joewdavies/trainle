import { geoPath, type GeoProjection } from 'd3-geo';
import type { MapLayer } from '../lib/game';
import { decodeLines } from '../lib/data';
import type { City, CountryData, LayerName } from '../lib/types';
import type { Language } from '@joewdavies/minigame-kit';
import type { View } from './view';

export type Prepared = {
  paths: Record<LayerName, Path2D>;
  cities: (City & { x: number; y: number })[];
};

export type Colours = Record<
  | 'rail'
  | 'highspeed'
  | 'water'
  | 'border'
  | 'neighbours'
  | 'city'
  | 'halo'
  | 'sea'
  | 'shadow',
  string
>;

export function readColours(element: Element): Colours {
  const style = getComputedStyle(element);
  const value = (name: string) =>
    style.getPropertyValue(`--map-${name}`).trim();
  return {
    rail: value('rail'),
    highspeed: value('highspeed'),
    water: value('water'),
    border: value('border'),
    neighbours: value('neighbours'),
    city: value('city'),
    halo: value('halo'),
    sea: value('sea'),
    shadow: value('shadow'),
  };
}

/** Project everything once; zooming only changes the canvas transform. */
export function prepare(
  data: CountryData,
  projection: GeoProjection,
): Prepared {
  const toPath = (name: LayerName) => {
    const path = new Path2D();
    // For lines d3 only calls moveTo and lineTo, which Path2D has.
    geoPath(
      projection,
      path as unknown as CanvasRenderingContext2D,
    )({
      type: 'MultiLineString',
      coordinates: decodeLines(data.layers[name], data.scale),
    });
    return path;
  };
  return {
    paths: {
      rail: toPath('rail'),
      highspeed: toPath('highspeed'),
      water: toPath('water'),
      border: toPath('border'),
      neighbours: toPath('neighbours'),
    },
    cities: data.cities.map((city) => {
      const [x, y] = projection([city.lon, city.lat]) ?? [-1e6, -1e6];
      return { ...city, x, y };
    }),
  };
}

/**
 * Everything but the land, for the even-odd rule. It starts from a rectangle
 * past any view, not from the globe, so that a gap in the projection (at the
 * pole, north of Russia) is sea too.
 */
export function prepareSea(
  land: [number, number][][],
  projection: GeoProjection,
): Path2D {
  const path = new Path2D();
  const add = geoPath(projection, path as unknown as CanvasRenderingContext2D);
  path.rect(-1e5, -1e5, 2e5, 2e5);
  // Ring by ring, so that a lake in the land turns back into water.
  for (const ring of land) add({ type: 'Polygon', coordinates: [ring] });
  return path;
}

/** The railways are the puzzle: coasts and borders stay thinner than they are. */
export const LINE_WIDTHS = {
  neighbours: 0.5,
  water: 0.7,
  border: 0.7,
  rail: 1.3,
  highspeed: 2.6,
};

type DrawOptions = {
  view: View;
  ratio: number;
  width: number;
  height: number;
  colours: Colours;
  /** Opacity per visible layer; absent layers are not drawn. */
  alpha: Partial<Record<MapLayer, number>>;
  labels: boolean;
  /** Lift the country off the page with a drop shadow, as in the result. */
  shadow: boolean;
  language: Language;
  /** The sea and large lakes, with the last clue, and how far they faded in. */
  sea?: { path: Path2D; alpha: number };
  /**
   * Hillshade over the country, at the place the unzoomed map gives it. On a
   * dark map the image comes inverted and lightens instead of darkening.
   */
  relief?: {
    image: CanvasImageSource;
    x: number;
    y: number;
    width: number;
    height: number;
    dark: boolean;
  };
};

export function draw(
  context: CanvasRenderingContext2D,
  map: Prepared,
  {
    view,
    ratio,
    width,
    height,
    colours,
    alpha,
    labels,
    shadow,
    language,
    sea,
    relief,
  }: DrawOptions,
): void {
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.translate(view.x, view.y);
  context.scale(view.k, view.k);
  context.lineJoin = 'round';
  context.lineCap = 'round';

  // Lines thicken slowly as you zoom in.
  const unit = Math.max(1, view.k) ** 0.4 / view.k;
  const stroke = (
    layer: MapLayer,
    path: Path2D,
    colour: string,
    lineWidth: number,
  ) => {
    const opacity = alpha[layer];
    if (opacity === undefined) return;
    context.globalAlpha = opacity;
    context.strokeStyle = colour;
    context.lineWidth = lineWidth * unit;
    context.stroke(path);
  };

  const fillSea = () => {
    if (!sea) return;
    context.globalAlpha = sea.alpha;
    context.fillStyle = colours.sea;
    context.fill(sea.path, 'evenodd');
  };

  const widths = LINE_WIDTHS;
  fillSea();
  stroke(
    'neighbours',
    map.paths.neighbours,
    colours.neighbours,
    widths.neighbours,
  );
  if (shadow && alpha.border !== undefined) {
    // Shadow offsets and blur are in canvas pixels, not the scaled map units.
    context.save();
    context.globalAlpha = alpha.border;
    context.shadowColor = colours.shadow;
    context.shadowBlur = 14 * ratio;
    context.shadowOffsetY = 4 * ratio;
    context.fillStyle = colours.halo;
    context.fill(map.paths.border);
    context.restore();
    // The country now covers its own lakes: fill them again.
    context.save();
    context.clip(map.paths.border);
    fillSea();
    context.restore();
  }
  if (relief && alpha.border !== undefined) {
    context.save();
    context.clip(map.paths.border);
    context.globalAlpha = alpha.border * (relief.dark ? 0.6 : 1);
    context.globalCompositeOperation = relief.dark ? 'screen' : 'multiply';
    context.drawImage(relief.image, relief.x, relief.y, relief.width, relief.height); // prettier-ignore
    context.restore();
  }
  stroke('water', map.paths.water, colours.water, widths.water);
  stroke('border', map.paths.border, colours.border, widths.border);
  stroke('rail', map.paths.rail, colours.rail, widths.rail);
  stroke('rail', map.paths.highspeed, colours.highspeed, widths.highspeed);

  const dot = (x: number, y: number, radius: number, fill: string) => {
    context.beginPath();
    context.arc(x, y, radius / view.k, 0, 2 * Math.PI);
    context.fillStyle = fill;
    context.fill();
  };
  for (const city of map.cities) {
    const opacity = alpha[city.capital ? 'capital' : 'cities'];
    if (opacity === undefined) continue;
    context.globalAlpha = opacity;
    if (city.capital) {
      dot(city.x, city.y, 8, colours.halo);
      dot(city.x, city.y, 6.5, colours.city);
      dot(city.x, city.y, 4.5, colours.halo);
      dot(city.x, city.y, 2.8, colours.highspeed);
    } else {
      dot(city.x, city.y, 4.5, colours.halo);
      dot(city.x, city.y, 3.2, colours.city);
    }
  }
  context.globalAlpha = 1;
  if (labels) {
    drawLabels(context, map, view, width, height, colours, language);
  }
}

/** Names at screen size, skipping any that would overlap. */
function drawLabels(
  context: CanvasRenderingContext2D,
  map: Prepared,
  view: View,
  width: number,
  height: number,
  colours: Colours,
  language: Language,
): void {
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  const ratio = context.canvas.width / width;
  context.scale(ratio, ratio);
  const placed: [number, number, number, number][] = [];
  // The capital is first in the list, so it always gets a label.
  for (const city of map.cities) {
    const x = city.x * view.k + view.x;
    const y = city.y * view.k + view.y;
    if (x < 0 || x > width || y < 0 || y > height) continue;
    context.font = `${city.capital ? '700 13px' : '500 12px'} system-ui, sans-serif`;
    const name = (language !== 'en' && city[language]) || city.name;
    const w = context.measureText(name).width;
    const options = [
      [x + 9, y - 7],
      [x - 9 - w, y - 7],
      [x - w / 2, y - 22],
      [x - w / 2, y + 8],
    ] as const;
    const spot = options.find(
      ([left, top]) =>
        left >= 2 &&
        left + w <= width - 2 &&
        top >= 2 &&
        top + 14 <= height - 2 &&
        !placed.some(
          ([a, b, c, d]) =>
            left < a + c && left + w > a && top < b + d && top + 14 > b,
        ),
    );
    if (!spot) continue;
    placed.push([spot[0], spot[1], w, 14]);
    context.textBaseline = 'middle';
    context.lineWidth = 3.5;
    context.strokeStyle = colours.halo;
    context.strokeText(name, spot[0], spot[1] + 7);
    context.fillStyle = colours.city;
    context.fillText(name, spot[0], spot[1] + 7);
  }
  context.restore();
}
