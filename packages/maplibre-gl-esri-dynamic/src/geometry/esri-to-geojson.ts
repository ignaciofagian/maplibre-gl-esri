import type { EsriGeometry, EsriPoint, EsriPosition } from '../types/esri';
import type { GeoJSONGeometry, Position } from '../types/geojson';
import { ringsToPolygons } from './rings';

const toPosition = (position: EsriPosition, hasZ: boolean): Position => {
  const [x, y, z] = position;
  return hasZ && z !== undefined ? [x, y, z] : [x, y];
};

const point = ({ x, y, z }: EsriPoint): GeoJSONGeometry | null => {
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { type: 'Point', coordinates: z === undefined ? [x, y] : [x, y, z] };
};

/**
 * An Esri JSON geometry as GeoJSON, or null when it is empty or of a kind it
 * does not know (envelopes, curves). Coordinates are kept as they are: ask the
 * server for WGS84 (`outSR`/`sr` 4326) to get valid GeoJSON.
 */
export const esriToGeoJSON = (geometry: EsriGeometry | null | undefined): GeoJSONGeometry | null => {
  if (!geometry) return null;
  const hasZ = geometry.hasZ === true;
  if ('rings' in geometry) {
    const polygons = ringsToPolygons(geometry.rings.map((ring) => ring.map((position) => toPosition(position, hasZ))));
    if (polygons.length === 0) return null;
    return polygons.length === 1 ? { type: 'Polygon', coordinates: polygons[0]! } : { type: 'MultiPolygon', coordinates: polygons };
  }
  if ('paths' in geometry) {
    const lines = geometry.paths.filter((path) => path.length >= 2).map((path) => path.map((position) => toPosition(position, hasZ)));
    if (lines.length === 0) return null;
    return lines.length === 1 ? { type: 'LineString', coordinates: lines[0]! } : { type: 'MultiLineString', coordinates: lines };
  }
  if ('points' in geometry) {
    return geometry.points.length === 0 ? null : { type: 'MultiPoint', coordinates: geometry.points.map((position) => toPosition(position, hasZ)) };
  }
  if ('x' in geometry) return point(geometry);
  return null;
};
