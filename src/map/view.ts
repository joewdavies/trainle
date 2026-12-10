export type View = { k: number; x: number; y: number };

export const HOME: View = { k: 1, x: 0, y: 0 };
const MIN_ZOOM = 0.15;
const MAX_ZOOM = 14;

/** Zoom by a factor while keeping the screen point (px, py) still. */
export function zoomAt(
  view: View,
  factor: number,
  px: number,
  py: number,
): View {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.k * factor));
  const ratio = k / view.k;
  return { k, x: px - (px - view.x) * ratio, y: py - (py - view.y) * ratio };
}

/** Closer than the starting view, beyond what a stray pinch does. */
export function isZoomedIn(view: View, home: View): boolean {
  return view.k > home.k * 1.05;
}

/** Keep at least part of the fitted network on screen. */
export function clampView(view: View, width: number, height: number): View {
  const clamp = (value: number, size: number) =>
    Math.min(size * 0.85, Math.max(size * 0.15 - size * view.k, value));
  return { k: view.k, x: clamp(view.x, width), y: clamp(view.y, height) };
}
