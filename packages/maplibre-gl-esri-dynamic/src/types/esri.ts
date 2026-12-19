// The ArcGIS REST JSON this package reads.

/** `[x, y]`, then `z` when the geometry `hasZ`, then `m` when it `hasM`. */
export type EsriPosition = readonly [number, number, ...number[]];

interface EsriGeometryBase {
  hasZ?: boolean;
  hasM?: boolean;
  spatialReference?: { wkid?: number; latestWkid?: number; wkt?: string };
}

/** An empty point has `x: null` (or `"NaN"`). */
export interface EsriPoint extends EsriGeometryBase {
  x: number | null;
  y: number | null;
  z?: number;
  m?: number;
}

export interface EsriMultipoint extends EsriGeometryBase {
  points: readonly EsriPosition[];
}

export interface EsriPolyline extends EsriGeometryBase {
  paths: readonly (readonly EsriPosition[])[];
}

/** Outer rings run clockwise, holes counterclockwise; their order says nothing about which hole is in which ring. */
export interface EsriPolygon extends EsriGeometryBase {
  rings: readonly (readonly EsriPosition[])[];
}

export type EsriGeometry = EsriPoint | EsriMultipoint | EsriPolyline | EsriPolygon;

/** The `error` member ArcGIS Server answers with, often with HTTP status 200. */
export interface EsriError {
  code: number;
  message: string;
  details?: string[];
}

export interface EsriIdentifyResult {
  layerId: number;
  layerName: string;
  displayFieldName: string;
  value: string;
  attributes: Record<string, unknown>;
  geometryType?: string;
  geometry?: EsriGeometry;
}

export interface EsriIdentifyResponse {
  results?: EsriIdentifyResult[];
}
