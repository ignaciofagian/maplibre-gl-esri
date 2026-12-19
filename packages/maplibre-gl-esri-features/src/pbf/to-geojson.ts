import { toLngLat } from '../core/mercator';
import { ringsToPolygons } from '../geometry/rings';
import { simplifyPart } from '../geometry/simplify';
import type { GeoJSONFeature, GeoJSONGeometry, Position } from '../types/geojson';
import { GEOMETRY_MULTIPOINT, GEOMETRY_POINT, GEOMETRY_POLYGON, GEOMETRY_POLYLINE, ORIGIN_LOWER_LEFT, ORIGIN_UPPER_LEFT, type PbfFeatureResult, type PbfGeometry, type Transform } from './feature-collection';

const WEB_MERCATOR = new Set([3857, 102100, 102113, 900913]);

type Project = (x: number, y: number) => [number, number];

const identity: Project = (x, y) => [x, y];

// Without a transform, coordinates are plain integers with y upwards.
const NO_TRANSFORM: Transform = { originPosition: ORIGIN_LOWER_LEFT, scale: [1, 1, 1], translate: [0, 0, 0] };

/**
 * The parts of a geometry as positions, simplified to `tolerance` (in units of
 * the spatial reference) when it is positive. Coordinates are integer deltas
 * from the previous vertex of the part; each part starts again from zero.
 */
const parts = ({ lengths, coords }: PbfGeometry, result: PbfFeatureResult, project: Project, tolerance: number): Position[][] => {
  const minimum = result.geometryType === GEOMETRY_POLYGON ? 4 : 2;
  const { hasZ, hasM } = result;
  const transform = result.transform ?? NO_TRANSFORM;
  const [scaleX, scaleY, scaleZ] = transform.scale;
  const [translateX, translateY, translateZ] = transform.translate;
  const signY = transform.originPosition === ORIGIN_UPPER_LEFT ? -1 : 1;
  const stride = 2 + (hasZ ? 1 : 0) + (hasM ? 1 : 0);
  const counts = lengths.length > 0 ? lengths : [coords.length / stride];
  const output: Position[][] = [];
  let index = 0;
  for (const count of counts) {
    const size = Math.max(0, Math.min(count, Math.floor((coords.length - index) / stride)));
    // x, y and z of each vertex in the spatial reference's units.
    const real = new Float64Array(size * 3);
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < size; i++, index += stride) {
      x += coords[index]!;
      y += coords[index + 1]!;
      real[i * 3] = translateX + x * scaleX;
      real[i * 3 + 1] = translateY + signY * y * scaleY;
      if (hasZ) {
        z += coords[index + 2]!;
        real[i * 3 + 2] = translateZ + z * scaleZ;
      }
    }
    output.push(
      simplifyPart(real, 0, size, 3, tolerance, minimum).map((i) => {
        const [lng, lat] = project(real[i * 3]!, real[i * 3 + 1]!);
        return hasZ ? [lng, lat, real[i * 3 + 2]!] : [lng, lat];
      }),
    );
  }
  return output;
};

const toGeometry = (geometry: PbfGeometry, result: PbfFeatureResult, project: Project, tolerance: number): GeoJSONGeometry | null => {
  const lines = result.geometryType === GEOMETRY_POLYGON || result.geometryType === GEOMETRY_POLYLINE;
  const positions = parts(geometry, result, project, lines ? tolerance : 0);
  switch (result.geometryType) {
    case GEOMETRY_POLYGON: {
      const polygons = ringsToPolygons(positions);
      if (polygons.length === 0) return null;
      return polygons.length === 1 ? { type: 'Polygon', coordinates: polygons[0]! } : { type: 'MultiPolygon', coordinates: polygons };
    }
    case GEOMETRY_POLYLINE: {
      const lines = positions.filter((line) => line.length >= 2);
      if (lines.length === 0) return null;
      return lines.length === 1 ? { type: 'LineString', coordinates: lines[0]! } : { type: 'MultiLineString', coordinates: lines };
    }
    case GEOMETRY_MULTIPOINT: {
      const points = positions.flat();
      return points.length === 0 ? null : { type: 'MultiPoint', coordinates: points };
    }
    case GEOMETRY_POINT: {
      const point = positions[0]?.[0];
      return point ? { type: 'Point', coordinates: point } : null;
    }
    default:
      return null;
  }
};

/**
 * A decoded query answer as GeoJSON features in WGS84, with the object id as
 * `id`. Web Mercator coordinates are unprojected; other spatial references are
 * kept as they are. With a `tolerance` (in units of the answer's spatial
 * reference: meters for Web Mercator), lines and rings are simplified with
 * Douglas–Peucker, as `maxAllowableOffset` would, without the server's time.
 * Features whose geometry ends up empty are dropped.
 */
export const featuresToGeoJSON = (result: PbfFeatureResult, { tolerance = 0 }: { tolerance?: number } = {}): GeoJSONFeature[] => {
  const project = result.wkid === undefined || WEB_MERCATOR.has(result.wkid) ? toLngLat : identity;
  const features: GeoJSONFeature[] = [];
  for (const { attributes, geometry } of result.features) {
    const shape = geometry ? toGeometry(geometry, result, project, tolerance) : null;
    if (!shape) continue;
    const properties: Record<string, unknown> = {};
    attributes.forEach(({ value, index }, position) => {
      const name = result.fields[index ?? position];
      if (name !== undefined) properties[name] = value;
    });
    const id = properties[result.objectIdFieldName];
    features.push(typeof id === 'number' || typeof id === 'string' ? { type: 'Feature', id, geometry: shape, properties } : { type: 'Feature', geometry: shape, properties });
  }
  return features;
};
