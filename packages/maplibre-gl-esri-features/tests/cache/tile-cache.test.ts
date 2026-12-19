import { describe, expect, it } from 'vitest';
import { cacheKey, TileCache, type CachedTile } from '../../src/cache/tile-cache';
import type { GeoJSONFeature } from '../../src';

const feature = (id: number): GeoJSONFeature => ({ type: 'Feature', id, geometry: { type: 'Point', coordinates: [0, 0] }, properties: {} });
const entry = (x: number, features: number): CachedTile => ({ tier: 5, tile: { z: 5, x, y: 0 }, features: Array.from({ length: features }, (_, i) => feature(x * 100 + i)) });
const key = (x: number) => cacheKey(5, { z: 5, x, y: 0 });

describe('TileCache', () => {
  it('keys tiles by tier and tile', () => {
    expect(cacheKey(8, { z: 9, x: 1, y: 2 })).toBe('8:9/1/2');
  });

  it('counts features and forgets the least recently used tiles past the high-water mark', () => {
    const cache = new TileCache(10);
    cache.set(key(1), entry(1, 4));
    cache.set(key(2), entry(2, 4));
    cache.get(key(1));
    cache.set(key(3), entry(3, 4));
    expect(cache.has(key(2))).toBe(false);
    expect([...cache.values()].map(({ tile }) => tile.x)).toEqual([1, 3]);
    expect(cache.features).toBe(8);
  });

  it('never forgets the tiles it is told to keep, nor the one it adds', () => {
    const cache = new TileCache(3);
    cache.set(key(1), entry(1, 2));
    cache.set(key(2), entry(2, 2), new Set([key(1)]));
    expect(cache.size).toBe(2);
    expect(cache.features).toBe(4);
    cache.set(key(3), entry(3, 5));
    expect([...cache.values()].map(({ tile }) => tile.x)).toEqual([3]);
  });

  it('replaces a tile, deletes and clears', () => {
    const cache = new TileCache(100);
    cache.set(key(1), entry(1, 2));
    cache.set(key(1), entry(1, 3));
    expect(cache.features).toBe(3);
    cache.delete(key(1));
    expect(cache.size).toBe(0);
    cache.set(key(2), entry(2, 1));
    cache.clear();
    expect(cache.features).toBe(0);
  });
});
