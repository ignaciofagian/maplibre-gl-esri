import type { GeoJSONFeature } from '../types/geojson';

export interface FeatureDiff {
  remove: (number | string)[];
  add: GeoJSONFeature[];
}

/**
 * What changed between two shown sets, by object id and feature identity: a
 * feature replaced by a finer copy is removed and added again. Null when a
 * feature has no id, as MapLibre can only update features by id.
 */
export const diffFeatures = (previous: ReadonlyMap<number | string, GeoJSONFeature>, next: ReadonlyMap<number | string, GeoJSONFeature>): FeatureDiff | null => {
  const diff: FeatureDiff = { remove: [], add: [] };
  for (const [id, feature] of previous) {
    if (feature.id === undefined) return null;
    if (next.get(id) !== feature) diff.remove.push(id);
  }
  for (const [id, feature] of next) {
    if (feature.id === undefined) return null;
    if (previous.get(id) !== feature) diff.add.push(feature);
  }
  return diff;
};
