import { ActionIcon, Badge, Text } from '@mantine/core';
import { useFocusTrap } from '@mantine/hooks';
import {
  IconMaximize,
  IconMinimize,
  IconMinus,
  IconPlus,
  IconRefresh,
} from '@tabler/icons-react';
import { useLanguage } from '@joewdavies/minigame-kit';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MapLayer } from '../lib/game';
import { landAtHand, loadLand } from '../lib/data';
import type { CountryData } from '../lib/types';
import { MAP_FADE_MS as FADE_MS } from '../tokens';
import { draw, prepare, prepareSea, readColours } from './draw';
import { homeView, measure, visibleLength } from './frame';
import { fitProjection } from './projection';
import { inverted, reliefBox } from './relief';
import { clampView, HOME, MAX_ZOOM, zoomAt, type View } from './view';

const LAYER_NAMES: Record<MapLayer, string> = {
  rail: 'railway lines',
  water: 'lakes and rivers',
  cities: 'major cities',
  capital: 'the capital',
  border: 'the border',
  neighbours: 'neighbouring countries',
};

type Tap = { x: number; y: number; time: number };
/** The longest press, and the longest pause between the two of a double tap. */
const TAP_MS = 300;
/** Pixels a finger may slip during a tap, and between the two. */
const TAP_SLACK = 10;
const DOUBLE_TAP_SLACK = 30;
const TAP_ZOOM_MS = 200;
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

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
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [moved, setMoved] = useState(false);
  // Shown while one finger drags on the map: that scrolls the page instead.
  const [hint, setHint] = useState(false);
  /** Filling the window, where there is no page to scroll. */
  const [full, setFull] = useState(false);
  const frame = useFocusTrap(full);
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
  const view = useRef<View>(HOME);
  const paint = useRef<() => void>(() => {});
  /** The running move started by `ease`, if any. */
  const easing = useRef(0);
  /** Move to a view gently, or at once when reduced motion is asked for. */
  const ease = (to: View, duration: number) => {
    cancelAnimationFrame(easing.current);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      view.current = to;
      paint.current();
      return;
    }
    const from = view.current;
    const start = performance.now();
    easing.current = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const e = t * (2 - t);
      // The last step is the view itself, not a rounding error beside it.
      view.current =
        t === 1
          ? to
          : {
              k: from.k + (to.k - from.k) * e,
              x: from.x + (to.x - from.x) * e,
              y: from.y + (to.y - from.y) * e,
            };
      paint.current();
      if (t < 1) easing.current = requestAnimationFrame(step);
    });
  };
  // A clue added while playing draws the eye, as Statle's clues do.
  const [firstCount] = useState(layers.length);
  const fresh = !revealed && layers.length > firstCount;
  /** When each layer first appeared; 0 means "already there". */
  const appeared = useRef(new Map<MapLayer, number>());
  const shownFor = useRef<string>('');

  useEffect(() => {
    const element = box.current!;
    const observer = new ResizeObserver(() => {
      setSize({
        width: element.clientWidth,
        height: element.clientHeight,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scene = useMemo(() => {
    if (size.width === 0 || size.height === 0) return null;
    const projection = fitProjection(data, size.width, size.height);
    return {
      projection,
      map: prepare(data, projection),
      extents: measure(data, projection),
    };
  }, [data, size.width, size.height]);
  const map = scene?.map;
  const sea = useMemo(
    () =>
      scene && land?.iso3 === data.iso3
        ? prepareSea(land.rings, scene.projection)
        : null,
    [scene, land, data.iso3],
  );

  const home = scene
    ? homeView(scene.extents, layers, size.width, size.height)
    : HOME;
  /** A clue that cannot be seen needs saying so (remote islands). */
  const noNeighbours =
    scene !== null &&
    layers.includes('neighbours') &&
    visibleLength(scene.extents.neighbours, home, size.width, size.height) < 25;

  // Move to the view that shows every clue so far, gently when it changes.
  // The effect below then draws it. Do not paint here: `paint` still holds the
  // last render's drawing, which would land on top of the new one.
  const framed = useRef<
    | (NonNullable<typeof scene> &
        typeof size & { data: CountryData; home: View })
    | null
  >(null);
  useEffect(() => {
    if (!scene) return;
    cancelAnimationFrame(easing.current);
    const from = view.current;
    const last = framed.current;
    const fresh = last?.map !== scene.map;
    framed.current = { ...scene, ...size, data, home };
    // The frame changed size (full screen, the browser's bars): keep the place.
    if (last && fresh && last.data === data && moved) {
      const centre = last.projection.invert?.([
        (last.width / 2 - from.x) / from.k,
        (last.height / 2 - from.y) / from.k,
      ]);
      const point = centre && scene.projection(centre);
      if (point) {
        const k = (from.k / last.home.k) * home.k;
        view.current = clampView(
          {
            k,
            x: size.width / 2 - point[0] * k,
            y: size.height / 2 - point[1] * k,
          },
          size.width,
          size.height,
        );
        return;
      }
    }
    setMoved(false);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (fresh || still) {
      view.current = home;
      return;
    }
    ease(home, FADE_MS);
  }, [scene, home.k, home.x, home.y]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !map) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
    element.width = Math.round(size.width * ratio);
    element.height = Math.round(size.height * ratio);
    const context = element.getContext('2d')!;
    const colours = readColours(element);

    const fresh = shownFor.current !== data.iso3;
    if (fresh) appeared.current.clear();
    shownFor.current = data.iso3;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const layer of layers) {
      if (!appeared.current.has(layer)) {
        appeared.current.set(layer, fresh || still ? 0 : performance.now());
      }
    }

    let relief: Parameters<typeof draw>[2]['relief'];
    if (revealed && shade?.iso3 === data.iso3) {
      const box = reliefBox(data);
      const k = scene!.projection.scale();
      const [x, y] = scene!.projection.translate();
      relief = {
        image: theme === 'dark' ? inverted(shade.image) : shade.image,
        dark: theme === 'dark',
        x: x + box.x * k,
        y: y + box.y * k,
        width: box.width * k,
        height: box.height * k,
      };
    }

    let frame = 0;
    const render = () => {
      frame = 0;
      const now = performance.now();
      const alpha: Partial<Record<MapLayer, number>> = {};
      let fading = false;
      for (const layer of layers) {
        const start = appeared.current.get(layer) ?? 0;
        const value = start ? Math.min(1, (now - start) / FADE_MS) : 1;
        alpha[layer] = value;
        if (value < 1) fading = true;
      }
      const seaAlpha =
        still || !land ? 1 : Math.min(1, (now - land.since) / FADE_MS);
      if (sea && seaAlpha < 1) fading = true;
      draw(context, map, {
        sea: sea ? { path: sea, alpha: seaAlpha } : undefined,
        view: view.current,
        ratio,
        width: size.width,
        height: size.height,
        colours,
        alpha,
        labels: revealed,
        shadow: revealed,
        language,
        relief,
      });
      if (fading) schedule();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    paint.current = schedule;
    render();

    // Phones throw away the pixels of a canvas in a background tab. Setting the
    // size makes a new one; draw again shortly after, as the first can be lost.
    let again: number | undefined;
    const redraw = () => {
      if (document.visibilityState === 'hidden') return;
      element.width = Math.round(size.width * ratio);
      element.height = Math.round(size.height * ratio);
      render();
    };
    const restore = () => {
      redraw();
      window.clearTimeout(again);
      again = window.setTimeout(redraw, 300);
    };
    const events = ['focus', 'pageshow'] as const;
    events.forEach((name) => window.addEventListener(name, restore));
    document.addEventListener('visibilitychange', restore);
    element.addEventListener('contextrestored', restore);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(again);
      events.forEach((name) => window.removeEventListener(name, restore));
      document.removeEventListener('visibilitychange', restore);
      element.removeEventListener('contextrestored', restore);
    };
  }, [map, sea, layers.join(), revealed, shade, theme, language, size.width, size.height]); // prettier-ignore

  useEffect(() => () => cancelAnimationFrame(easing.current), []);

  const apply = (next: View) => {
    cancelAnimationFrame(easing.current);
    view.current = clampView(next, size.width, size.height);
    setMoved(true);
    paint.current();
  };
  const zoom = (factor: number) =>
    apply(zoomAt(view.current, factor, size.width / 2, size.height / 2));
  const reset = () => {
    cancelAnimationFrame(easing.current);
    view.current = home;
    setMoved(false);
    paint.current();
  };

  /** A double tap zooms in on its spot, and from the closest zoom goes home. */
  const doubleTap = (x: number, y: number) => {
    const out = view.current.k >= MAX_ZOOM * 0.99;
    setMoved(!out);
    ease(
      out
        ? home
        : clampView(zoomAt(view.current, 2, x, y), size.width, size.height),
      TAP_ZOOM_MS,
    );
  };

  // A mouse or pen drags to pan. On a touch screen one finger scrolls the page
  // past the map, and two fingers pan and pinch it, so the map never traps a
  // swipe. In full screen one finger pans too. Both are what Google Maps does.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  /** The press that may become a tap, and the tap that may become a double. */
  const press = useRef<Tap | null>(null);
  const tap = useRef<Tap | null>(null);
  const position = (event: { clientX: number; clientY: number }) => {
    const rect = canvas.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const onPointerDown = (event: React.PointerEvent) => {
    canvas.current!.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, position(event));
    // A second finger makes it a pinch, not a tap.
    press.current =
      pointers.current.size === 1 && event.button === 0
        ? { ...position(event), time: event.timeStamp }
        : null;
  };
  const onPointerMove = (event: React.PointerEvent) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const next = position(event);
    if (press.current && apart(press.current, next) > TAP_SLACK) {
      press.current = null;
    }
    const other = [...pointers.current].find(([id]) => id !== event.pointerId);
    pointers.current.set(event.pointerId, next);
    const current = view.current;
    if (!other) {
      if (event.pointerType === 'touch' && !full) return;
      apply({
        k: current.k,
        x: current.x + next.x - previous.x,
        y: current.y + next.y - previous.y,
      });
      return;
    }
    const [, fixed] = other;
    const before = Math.hypot(previous.x - fixed.x, previous.y - fixed.y);
    const after = Math.hypot(next.x - fixed.x, next.y - fixed.y);
    const zoomed = zoomAt(
      current,
      before > 0 ? after / before : 1,
      (next.x + fixed.x) / 2,
      (next.y + fixed.y) / 2,
    );
    apply({
      k: zoomed.k,
      x: zoomed.x + (next.x - previous.x) / 2,
      y: zoomed.y + (next.y - previous.y) / 2,
    });
  };
  const onPointerUp = (event: React.PointerEvent) => {
    // The browser took a single finger to scroll the page: say how to pan.
    if (
      event.type === 'pointercancel' &&
      event.pointerType === 'touch' &&
      pointers.current.size === 1
    ) {
      setHint(true);
    }
    pointers.current.delete(event.pointerId);
    const pressed = press.current;
    press.current = null;
    if (
      !pressed ||
      event.type === 'pointercancel' ||
      event.timeStamp - pressed.time > TAP_MS
    ) {
      tap.current = null;
      return;
    }
    const first = tap.current;
    if (
      first &&
      pressed.time - first.time < TAP_MS &&
      apart(first, pressed) < DOUBLE_TAP_SLACK
    ) {
      tap.current = null;
      doubleTap(pressed.x, pressed.y);
    } else {
      tap.current = { ...pressed, time: event.timeStamp };
    }
  };

  useEffect(() => {
    const element = canvas.current!;
    // Non-passive, so the page does not scroll while zooming.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { x, y } = position(event);
      apply(zoomAt(view.current, Math.exp(-event.deltaY / 400), x, y));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    // The page must not scroll or zoom while the map has the gesture.
    const onTouchMove = (event: TouchEvent) => {
      if ((full || event.touches.length >= 2) && event.cancelable) {
        event.preventDefault();
      }
    };
    element.addEventListener('touchmove', onTouchMove, { passive: false });
    // Touch events go on after the browser takes the pointer, so the hint
    // leaves with the finger.
    const onTouchEnd = () => setHint(false);
    element.addEventListener('touchend', onTouchEnd);
    element.addEventListener('touchcancel', onTouchEnd);
    return () => {
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('touchmove', onTouchMove);
      element.removeEventListener('touchend', onTouchEnd);
      element.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [size.width, size.height, scene, full]);

  // Not the browser's own full screen, which iPhones only allow for video.
  useEffect(() => {
    if (!full) return;
    const root = document.documentElement;
    const { overflow } = root.style;
    root.style.overflow = 'hidden';
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFull(false);
    };
    window.addEventListener('keydown', onEscape);
    return () => {
      root.style.overflow = overflow;
      window.removeEventListener('keydown', onEscape);
    };
  }, [full]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = 40;
    const current = view.current;
    const moves: Record<string, () => void> = {
      '+': () => zoom(1.4),
      '=': () => zoom(1.4),
      '-': () => zoom(1 / 1.4),
      '0': reset,
      ArrowLeft: () => apply({ ...current, x: current.x + step }),
      ArrowRight: () => apply({ ...current, x: current.x - step }),
      ArrowUp: () => apply({ ...current, y: current.y + step }),
      ArrowDown: () => apply({ ...current, y: current.y - step }),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      move();
    }
  };

  const names = layers.map((layer) => t(LAYER_NAMES[layer])).join(', ');
  const label = revealed
    ? t('Labelled railway map of the answer')
    : `${t('Railway map of the mystery country. Showing:')} ${names}`;

  const button = (name: string, icon: React.ReactNode, run: () => void) => (
    <ActionIcon size="lg" variant="default" aria-label={t(name)} onClick={run}>
      {icon}
    </ActionIcon>
  );

  return (
    <div
      ref={frame}
      className={full ? 'rail-map-frame rail-map-full' : 'rail-map-frame'}
      {...(full && {
        role: 'dialog',
        'aria-modal': true,
        'aria-label': t('Full screen map'),
      })}
    >
      {fresh && <div key={layers.length} className="rail-map-pulse new-clue" />}
      <div
        className="rail-map"
        ref={box}
        data-testid="map"
        data-layers={layers.join(' ')}
        data-sea={sea ? true : undefined}
      >
        <canvas
          ref={canvas}
          role="img"
          aria-label={label}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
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
        <div
          className={hint ? 'rail-map-hint rail-map-hint-on' : 'rail-map-hint'}
          aria-hidden="true"
        >
          {t('Use two fingers to move the map')}
        </div>
        <ActionIcon.Group orientation="vertical" className="rail-map-buttons">
          {button('Zoom in', <IconPlus stroke={1.5} />, () => zoom(1.6))}
          {button('Zoom out', <IconMinus stroke={1.5} />, () => zoom(1 / 1.6))}
          {full
            ? button('Exit full screen', <IconMinimize stroke={1.5} />, () =>
                setFull(false),
              )
            : button('Full screen', <IconMaximize stroke={1.5} />, () =>
                setFull(true),
              )}
          {moved && button('Reset view', <IconRefresh stroke={1.5} />, reset)}
        </ActionIcon.Group>
      </div>
    </div>
  );
}
