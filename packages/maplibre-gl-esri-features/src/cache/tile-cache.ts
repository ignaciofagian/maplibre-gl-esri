import type { Tile } from '../tiles/tile';
import type { GeoJSONFeature } from '../types/geojson';

export interface CachedTile {
  tier: number;
  tile: Tile;
  features: GeoJSONFeature[];
}

export const cacheKey = (tier: number, { z, x, y }: Tile): string => `${tier}:${z}/${x}/${y}`;

/**
 * Loaded tiles of every tier, least recently used first. Past `maxFeatures`
 * it forgets the oldest tiles, never the ones the caller still shows.
 */
export class TileCache {
  readonly #tiles = new Map<string, CachedTile>();
  readonly #maxFeatures: number;
  #features = 0;

  constructor(maxFeatures: number) {
    this.#maxFeatures = maxFeatures;
  }

  /** Features held, counted once per tile they came in. */
  get features(): number {
    return this.#features;
  }

  get size(): number {
    return this.#tiles.size;
  }

  has(key: string): boolean {
    return this.#tiles.has(key);
  }

  /** A tile, marked as just used. */
  get(key: string): CachedTile | undefined {
    const entry = this.#tiles.get(key);
    if (entry) {
      this.#tiles.delete(key);
      this.#tiles.set(key, entry);
    }
    return entry;
  }

  set(key: string, entry: CachedTile, keep: ReadonlySet<string> = new Set()): void {
    this.delete(key);
    this.#tiles.set(key, entry);
    this.#features += entry.features.length;
    this.#evict(new Set([...keep, key]));
  }

  delete(key: string): void {
    const entry = this.#tiles.get(key);
    if (!entry) return;
    this.#tiles.delete(key);
    this.#features -= entry.features.length;
  }

  clear(): void {
    this.#tiles.clear();
    this.#features = 0;
  }

  /** Every tile, least recently used first. */
  values(): IterableIterator<CachedTile> {
    return this.#tiles.values();
  }

  #evict(keep: ReadonlySet<string>): void {
    for (const [key, entry] of this.#tiles) {
      if (this.#features <= this.#maxFeatures) return;
      if (keep.has(key)) continue;
      this.#tiles.delete(key);
      this.#features -= entry.features.length;
    }
  }
}
