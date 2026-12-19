import { toMercator, WORLD_SIZE } from '../core/mercator';

/** A tile of the Web Mercator pyramid: `z` is the grid's zoom, `x` and `y` count from the top left. */
export interface Tile {
  z: number;
  x: number;
  y: number;
}

/** A Web Mercator extent in meters. */
export interface Extent {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
}

/** What `getBounds()` of a MapLibre map returns, in degrees. */
export interface Bounds {
  getWest(): number;
  getSouth(): number;
  getEast(): number;
  getNorth(): number;
}

const HALF_WORLD = WORLD_SIZE / 2;

export const tileId = ({ z, x, y }: Tile): string => `${z}/${x}/${y}`;

export const tileExtent = ({ z, x, y }: Tile): Extent => {
  const side = WORLD_SIZE / 2 ** z;
  const xmin = -HALF_WORLD + x * side;
  const ymax = HALF_WORLD - y * side;
  return { xmin, ymin: ymax - side, xmax: xmin + side, ymax };
};

export const boundsExtent = (bounds: Bounds): Extent => {
  const [xmin, ymin] = toMercator(Math.max(-180, bounds.getWest()), bounds.getSouth());
  const [xmax, ymax] = toMercator(Math.min(180, bounds.getEast()), bounds.getNorth());
  return { xmin, ymin, xmax, ymax };
};

export const intersects = (a: Extent, b: Extent): boolean => a.xmin < b.xmax && b.xmin < a.xmax && a.ymin < b.ymax && b.ymin < a.ymax;

const clampIndex = (value: number, count: number): number => Math.max(0, Math.min(count - 1, Math.floor(value)));

/**
 * The tiles of grid `z` that cover an extent, grown by `padding` tiles on each
 * side, nearest to its center first (so they load first).
 */
export const tilesCovering = (extent: Extent, z: number, padding = 0): Tile[] => {
  const count = 2 ** z;
  const side = WORLD_SIZE / count;
  const column = (x: number) => clampIndex((x + HALF_WORLD) / side, count);
  const row = (y: number) => clampIndex((HALF_WORLD - y) / side, count);
  // An extent that only reaches a tile's edge does not take that tile.
  const edge = side * 1e-9;
  const [x0, x1] = [Math.max(0, column(extent.xmin) - padding), Math.min(count - 1, column(extent.xmax - edge) + padding)];
  const [y0, y1] = [Math.max(0, row(extent.ymax) - padding), Math.min(count - 1, row(extent.ymin + edge) + padding)];
  const centerX = (extent.xmin + extent.xmax) / 2;
  const centerY = (extent.ymin + extent.ymax) / 2;
  const tiles: { tile: Tile; distance: number }[] = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const { xmin, ymin, xmax, ymax } = tileExtent({ z, x, y });
      tiles.push({ tile: { z, x, y }, distance: Math.hypot((xmin + xmax) / 2 - centerX, (ymin + ymax) / 2 - centerY) });
    }
  }
  return tiles.sort((a, b) => a.distance - b.distance).map(({ tile }) => tile);
};
