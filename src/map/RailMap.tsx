import { Badge, Text } from '@mantine/core';
import {
  GameMap,
  HOME_VIEW,
  useLanguage,
  type MapPainter,
} from '@joewdavies/minigame-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MapLayer } from '../lib/game';
import { landAtHand, loadLand } from '../lib/data';
import type { CountryData } from '../lib/types';
import { MAP_FADE_MS as FADE_MS } from '../tokens';
import { draw, drawNames, prepare, prepareSea, readColours } from './draw';
import { homeView, measure, visibleLength } from './frame';
import { fitProjection } from './projection';
import { inverted, reliefBox } from './relief';
import { clampView, ZOOM } from './view';

const LAYER_NAMES: Record<MapLayer, string> = {
  rail: 'railway lines',
  water: 'lakes and rivers',
  cities: 'major cities',
  capital: 'the capital',
  border: 'the border',
  neighbours: 'neighbouring countries',
};

/** How far each layer has faded in. */
function opacities(
  layers: MapLayer[],
  appeared: Map<MapLayer, number>,
  now: number,
): Partial<Record<MapLayer, number>> {
  return Object.fromEntries(
    layers.map((layer) => {
      const start = appeared.get(layer) ?? 0;
      return [layer, start ? Math.min(1, (now - start) / FADE_MS) : 1];
    }),
  );
}

type Props = {
  data: CountryData;
  layers: MapLayer[];
  /** Round over: label the map. */
  revealed: boolean;
  /** Changes when colours do. */
  theme: string;
};

export function RailMap({ data, layers, revealed, theme }: Props) {
  const { t, language } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  /** The revealed country's hillshade, once loaded. */
  const [shade, setShade] = useState<{ iso3: string; image: HTMLImageElement }>(); // prettier-ignore
  useEffect(() => {
    if (!revealed) return;
    const image = new Image();
    image.onload = () => setShade({ iso3: data.iso3, image });
    image.src = `${import.meta.env.BASE_URL}img/relief/${data.iso3}.webp`;
    return () => {
      image.onload = null;
    };
  }, [revealed, data.iso3]);
  /** The land, which leaves the sea, once loaded: only with the last clue. */
  const withSea = layers.includes('neighbours');
  const [land, setLand] = useState(() => {
    const at = withSea && landAtHand(data);
    return at ? { ...at, since: 0 } : null;
  });
  useEffect(() => {
    if (!withSea || land?.iso3 === data.iso3) return;
    let gone = false;
    loadLand(data).then(
      (at) => {
        if (!gone) setLand({ ...at, since: performance.now() });
      },
      () => {}, // Offline: the map is complete without it.
    );
    return () => {
      gone = true;
    };
  }, [withSea, data]);
  // A clue added while playing draws the eye, as Statle's clues do.
  const [firstCount] = useState(layers.length);
  const fresh = !revealed && layers.length > firstCount;

  const scene = useMemo(() => {
    if (width === 0 || height === 0) return null;
    const projection = fitProjection(data, width, height);
    return {
      projection,
      map: prepare(data, projection),
      extents: measure(data, projection),
    };
  }, [data, width, height]);
  const map = scene?.map;
  const sea = useMemo(
    () =>
      scene && land?.iso3 === data.iso3
        ? prepareSea(land.rings, scene.projection)
        : null,
    [scene, land, data.iso3],
  );

  const home = scene
    ? homeView(scene.extents, layers, width, height)
    : HOME_VIEW;
  /** A clue that cannot be seen needs saying so (remote islands). */
  const noNeighbours =
    scene !== null &&
    layers.includes('neighbours') &&
    visibleLength(scene.extents.neighbours, home, width, height) < 25;

  const relief = useMemo(() => {
    if (!scene || !revealed || shade?.iso3 !== data.iso3) return;
    const box = reliefBox(data);
    const k = scene.projection.scale();
    const [x, y] = scene.projection.translate();
    const dark = theme === 'dark';
    return {
      image: dark ? inverted(shade.image) : shade.image,
      dark,
      x: x + box.x * k,
      y: y + box.y * k,
      width: box.width * k,
      height: box.height * k,
    };
  }, [scene, revealed, shade, data, theme]);

  /** When each layer first appeared; 0 means "already there". */
  const appeared = useRef({ iso3: '', at: new Map<MapLayer, number>() });
  const shown = layers.join();
  const paint = useCallback<MapPainter>(
    (context, frame) => {
      if (!map) return;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const first = appeared.current.iso3 !== data.iso3;
      if (first) appeared.current = { iso3: data.iso3, at: new Map() };
      const { at } = appeared.current;
      for (const layer of layers) {
        if (!at.has(layer)) at.set(layer, first || still ? 0 : frame.now);
      }
      const alpha = opacities(layers, at, frame.now);
      const seaAlpha =
        still || !land ? 1 : Math.min(1, (frame.now - land.since) / FADE_MS);

      draw(context, map, frame, {
        sea: sea ? { path: sea, alpha: seaAlpha } : undefined,
        colours: readColours(box.current!),
        alpha,
        shadow: revealed,
        relief,
      });
      return (sea && seaAlpha < 1) || Object.values(alpha).some((a) => a < 1);
    },
    // `shown` stands for the layers, and the colours follow the theme.
    [map, sea, land, shown, revealed, relief, theme, data],
  );
  const over = useCallback<MapPainter>(
    (context, frame) => {
      if (!map) return;
      const alpha = opacities(layers, appeared.current.at, frame.now);
      drawNames(context, map, frame, {
        colours: readColours(box.current!),
        alpha,
        labels: revealed,
        language,
      });
      return Object.values(alpha).some((a) => a < 1);
    },
    [map, shown, revealed, theme, language],
  );

  const names = layers.map((layer) => t(LAYER_NAMES[layer])).join(', ');
  const label = revealed
    ? t('Labelled railway map of the answer')
    : `${t('Railway map of the mystery country. Showing:')} ${names}`;

  return (
    <div
      ref={box}
      className="rail-map"
      data-layers={layers.join(' ')}
      data-sea={sea ? true : undefined}
    >
      {fresh && <div key={layers.length} className="rail-map-pulse new-clue" />}
      <GameMap
        paint={paint}
        over={over}
        onSize={setSize}
        home={home}
        subject={data.iso3}
        projection={scene?.projection}
        zoom={ZOOM}
        clamp={clampView}
        label={label}
        data-testid="map"
      >
        {noNeighbours && (
          <Badge className="rail-map-note" variant="default">
            {t('No other country nearby')}
          </Badge>
        )}
        <Text
          size="xs"
          c="dimmed"
          component="div"
          className="rail-map-legend"
          aria-hidden="true"
        >
          <span className="key-rail">{t('Railway')}</span>
          {data.highSpeedKm > 0 && (
            <span className="key-highspeed">{t('High-speed')}</span>
          )}
          {layers.includes('cities') && (
            <span className="key-city">{t('City')}</span>
          )}
          {layers.includes('capital') && (
            <span className="key-capital">{t('Capital')}</span>
          )}
        </Text>
      </GameMap>
    </div>
  );
}
