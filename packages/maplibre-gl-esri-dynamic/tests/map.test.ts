import { describe, expect, it } from 'vitest';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { Geometry } from 'geojson';
import type { GeoJSONGeometry, IdentifyMap, LayerMap } from '../src';
import { isUpdatableImage } from '../src/map';

// Compile time: a MapLibre map is what identify and DynamicMapLayer need, and the geometries are GeoJSON.
export const fitsLayer = (map: MapLibreMap): LayerMap => map;
export const fitsIdentify = (map: MapLibreMap): IdentifyMap => map;
export const fitsGeoJSON = (geometry: GeoJSONGeometry): Geometry => geometry;

describe('isUpdatableImage', () => {
  it('tells image sources from other sources and nothing', () => {
    expect(isUpdatableImage({ type: 'image', updateImage: () => undefined })).toBe(true);
    expect(isUpdatableImage({ type: 'raster', setTiles: () => undefined })).toBe(false);
    expect(isUpdatableImage(undefined)).toBe(false);
  });
});
