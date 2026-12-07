import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useText } from '../i18n';
import type { MapLayer } from '../lib/game';
import type { CountryData } from '../lib/types';
import { draw, prepare, readColours } from './draw';
import { homeView, measure, visibleLength } from './frame';
import { fitProjection } from './projection';
import { clampView, HOME, zoomAt, type View } from './view';

const FADE_MS = 700;

type Props = {
  data: CountryData;
  layers: MapLayer[];
  /** Round over: label the map. */
  revealed: boolean;
  /** Changes when colours do. */
  theme: string;
};

export function RailMap({ data, layers, revealed, theme }: Props) {
  const { t, language } = useText();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [moved, setMoved] = useState(false);
  const view = useRef<View>(HOME);
  const paint = useRef<() => void>(() => {});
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
      map: prepare(data, projection),
      extents: measure(data, projection),
    };
  }, [data, size.width, size.height]);
  const map = scene?.map;

  const home = scene
    ? homeView(scene.extents, layers, size.width, size.height)
    : HOME;
  /** A clue that cannot be seen needs saying so (remote islands). */
  const noNeighbours =
    scene !== null &&
    layers.includes('neighbours') &&
    visibleLength(scene.extents.neighbours, home, size.width, size.height) < 25;

  // Move to the view that shows every clue so far, gently when it changes.
  const framed = useRef<typeof scene>(null);
  useEffect(() => {
    if (!scene) return;
    const from = view.current;
    const fresh = framed.current?.map !== scene.map;
    framed.current = scene;
    setMoved(false);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (fresh || still) {
      view.current = home;
      paint.current();
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / FADE_MS));
      const e = t * (2 - t);
      view.current = {
        k: from.k + (home.k - from.k) * e,
        x: from.x + (home.x - from.x) * e,
        y: from.y + (home.y - from.y) * e,
      };
      paint.current();
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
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
      draw(context, map, {
        view: view.current,
        ratio,
        width: size.width,
        height: size.height,
        colours,
        alpha,
        labels: revealed,
        language,
      });
      if (fading) schedule();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    paint.current = schedule;
    render();
    return () => cancelAnimationFrame(frame);
  }, [map, layers.join(), revealed, theme, language, size.width, size.height]);

  const apply = (next: View) => {
    view.current = clampView(next, size.width, size.height);
    setMoved(true);
    paint.current();
  };
  const zoom = (factor: number) =>
    apply(zoomAt(view.current, factor, size.width / 2, size.height / 2));
  const reset = () => {
    view.current = home;
    setMoved(false);
    paint.current();
  };

  // Drag to pan, two fingers to pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const position = (event: PointerEvent | WheelEvent) => {
    const rect = canvas.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const onPointerDown = (event: PointerEvent) => {
    canvas.current!.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, position(event));
  };
  const onPointerMove = (event: PointerEvent) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const next = position(event);
    const other = [...pointers.current].find(([id]) => id !== event.pointerId);
    pointers.current.set(event.pointerId, next);
    const current = view.current;
    if (!other) {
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
  const onPointerUp = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId);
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
    return () => element.removeEventListener('wheel', onWheel);
  }, [size.width, size.height, scene]);

  const onKeyDown = (event: KeyboardEvent) => {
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

  const label = revealed
    ? t.mapLabelDone.replace('{country}', data.name[language])
    : t.mapLabel.replace('{layers}', layers.map((l) => t.layers[l]).join(', '));

  return (
    <div class="map" ref={box} data-testid="map" data-layers={layers.join(' ')}>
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
      {noNeighbours && <p class="map-note">{t.noNeighbours}</p>}
      <div class="map-legend" aria-hidden="true">
        <span class="key-rail">{t.legendRail}</span>
        {data.highSpeedKm > 0 && (
          <span class="key-highspeed">{t.legendHighSpeed}</span>
        )}
      </div>
      <div class="map-buttons">
        <button type="button" aria-label={t.zoomIn} onClick={() => zoom(1.6)}>
          +
        </button>
        <button
          type="button"
          aria-label={t.zoomOut}
          onClick={() => zoom(1 / 1.6)}
        >
          −
        </button>
        {moved && (
          <button type="button" aria-label={t.resetView} onClick={reset}>
            ⟲
          </button>
        )}
      </div>
    </div>
  );
}
