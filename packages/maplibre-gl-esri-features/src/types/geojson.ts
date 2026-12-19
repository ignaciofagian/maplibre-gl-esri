// The GeoJSON (RFC 7946) geometries this package returns. Declared here so the
// package has no type dependency; they fit `@types/geojson`'s `Geometry`.

export type Position = [number, number] | [number, number, number];

export interface GeoJSONPoint {
  type: 'Point';
  coordinates: Position;
}

export interface GeoJSONMultiPoint {
  type: 'MultiPoint';
  coordinates: Position[];
}

export interface GeoJSONLineString {
  type: 'LineString';
  coordinates: Position[];
}

export interface GeoJSONMultiLineString {
  type: 'MultiLineString';
  coordinates: Position[][];
}

export interface GeoJSONPolygon {
  type: 'Polygon';
  coordinates: Position[][];
}

export interface GeoJSONMultiPolygon {
  type: 'MultiPolygon';
  coordinates: Position[][][];
}

export type GeoJSONGeometry = GeoJSONPoint | GeoJSONMultiPoint | GeoJSONLineString | GeoJSONMultiLineString | GeoJSONPolygon | GeoJSONMultiPolygon;

/** A feature as this package builds it: `id` is the object id, when the layer has one. */
export interface GeoJSONFeature {
  type: 'Feature';
  id?: number | string;
  geometry: GeoJSONGeometry;
  properties: Record<string, unknown>;
}

export interface GeoJSONFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJSONFeature[];
}
