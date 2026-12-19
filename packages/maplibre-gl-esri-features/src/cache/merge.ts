import type { GeoJSONFeature } from '../types/geojson';
import type { CachedTile } from './tile-cache';

/**
 * The features of some tiles, each object id once: the copy from the finest
 * tier wins, as it has the most detail. Features without an id are all kept.
 */
export const mergeTiles = (tiles: Iterable<CachedTile>): Map<number | string, GeoJSONFeature> => {
  const finestFirst = [...tiles].sort((a, b) => b.tier - a.tier);
  const merged = new Map<number | string, GeoJSONFeature>();
  let anonymous = 0;
  for (const { features } of finestFirst) {
    for (const feature of features) {
      // Ids are numbers or strings; anonymous features get keys no id can take.
      const key = feature.id ?? `\u0000${anonymous++}`;
      if (!merged.has(key)) merged.set(key, feature);
    }
  }
  return merged;
};
