import type { Extent } from '../tiles/tile';

/** Where the map was at one moment of a move. */
export interface ViewSample {
  zoom: number;
  extent: Extent;
}

// Between two samples of a move that is about to stop: a 20th of a zoom level, and a 50th of the view.
const MAX_ZOOM_STEP = 0.05;
const MAX_SHIFT = 0.02;
// Zooming in this close to a whole zoom, a move may still reach it, and with it the next tier.
const TIER_MARGIN = 0.1;

/**
 * Whether a move is coming to a stop: between two samples the zoom and the
 * center barely changed, so the view is close to where the move ends, and a
 * zoom in is not about to reach the next tier.
 */
export const isSettling = (previous: ViewSample, next: ViewSample): boolean => {
  const step = next.zoom - previous.zoom;
  if (Math.abs(step) >= MAX_ZOOM_STEP) return false;
  if (step > 0 && Math.floor(next.zoom) + 1 - next.zoom < TIER_MARGIN) return false;
  const width = next.extent.xmax - next.extent.xmin;
  const dx = (next.extent.xmin + next.extent.xmax - previous.extent.xmin - previous.extent.xmax) / 2;
  const dy = (next.extent.ymin + next.extent.ymax - previous.extent.ymin - previous.extent.ymax) / 2;
  return Math.hypot(dx, dy) < MAX_SHIFT * width;
};
