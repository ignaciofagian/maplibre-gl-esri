/** The zoom tiers features are queried at, and the size of a query tile. */
export interface TierOptions {
  /** The lowest tier (default 0): views below it query this tier. */
  minZoom?: number;
  /** The highest tier (default 16): views above it reuse its tiles, as detail no longer changes. */
  maxZoom?: number;
  /** The side of a query tile in CSS pixels, a power of two (default 512). Smaller tiles mean more, smaller queries in parallel. */
  tileSize?: number;
}

const DEFAULT_MIN_ZOOM = 0;
const DEFAULT_MAX_ZOOM = 16;
export const DEFAULT_TILE_SIZE = 512;

/** The tier a map zoom queries: the zoom floored, within the limits. */
export const tierForZoom = (zoom: number, { minZoom = DEFAULT_MIN_ZOOM, maxZoom = DEFAULT_MAX_ZOOM }: TierOptions = {}): number =>
  Math.max(Math.floor(minZoom), Math.min(Math.floor(maxZoom), Math.floor(zoom + 1e-6)));

/** The zoom of the tile grid of a tier: 512-pixel tiles share MapLibre's zoom, 256-pixel ones are one level deeper. */
export const gridZoom = (tier: number, tileSize = DEFAULT_TILE_SIZE): number => {
  const levels = Math.log2(DEFAULT_TILE_SIZE / tileSize);
  if (!Number.isInteger(levels)) throw new RangeError(`tileSize must be a power of two, not ${tileSize}`);
  return Math.max(0, tier + levels);
};
