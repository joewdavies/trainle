import type { MapView } from '@joewdavies/minigame-kit';

export const ZOOM = [0.15, 14] as const;

/** Keep at least part of the fitted network on screen. */
export function clampView(
  view: MapView,
  width: number,
  height: number,
): MapView {
  const clamp = (value: number, size: number) =>
    Math.min(size * 0.85, Math.max(size * 0.15 - size * view.k, value));
  return { k: view.k, x: clamp(view.x, width), y: clamp(view.y, height) };
}
