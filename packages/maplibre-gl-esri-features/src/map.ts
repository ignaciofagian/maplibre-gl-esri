// The parts of a MapLibre `Map` this package uses. Structural on purpose: any
// MapLibre GL JS from v4 on fits, without this package importing it.
import type { Bounds } from './tiles/tile';
import type { GeoJSONFeatureCollection } from './types/geojson';
import type { FeatureDiff } from './source/diff';

/** What a `FeatureLayerSource` needs from a map. */
export interface FeatureMap {
  getBounds(): Bounds;
  getZoom(): number;
  getSource(id: string): unknown;
  addSource(id: string, source: { type: 'geojson'; data: GeoJSONFeatureCollection }): unknown;
  on(type: 'move' | 'moveend', listener: () => void): unknown;
  off(type: 'move' | 'moveend', listener: () => void): unknown;
}

/** The methods of a MapLibre GeoJSON source that change its features. */
export interface UpdatableGeoJSONSource {
  setData(data: GeoJSONFeatureCollection): unknown;
  /** MapLibre 3 on: applies a diff by feature id. */
  updateData?(diff: FeatureDiff): unknown;
}

export const isGeoJSONSource = (source: unknown): source is UpdatableGeoJSONSource =>
  typeof source === 'object' && source !== null && 'setData' in source && typeof source.setData === 'function';
