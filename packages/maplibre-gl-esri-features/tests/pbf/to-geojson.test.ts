import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toLngLat, toMercator } from '../../src/core/mercator';
import { decodeFeatureCollection, GEOMETRY_MULTIPOINT, GEOMETRY_POINT, GEOMETRY_POLYLINE, ORIGIN_LOWER_LEFT, ORIGIN_UPPER_LEFT } from '../../src/pbf/feature-collection';
import { featuresToGeoJSON } from '../../src/pbf/to-geojson';
import type { GeoJSONFeature, GeoJSONGeometry, Position } from '../../src';
import { encodeFeatureCollection, type SyntheticResult } from './writer';

const decode = (result: SyntheticResult, tolerance?: number) => featuresToGeoJSON(decodeFeatureCollection(encodeFeatureCollection(result)), { tolerance });

// Integer grid with y down from (0, 0): one unit is one Web Mercator meter.
const upperLeft = { origin: ORIGIN_UPPER_LEFT, scale: [1, 1] as [number, number], translate: [0, 0] as [number, number] };
const lngLat = (x: number, y: number): Position => toLngLat(x, y);

describe('featuresToGeoJSON', () => {
  it('unprojects quantized Web Mercator with the y axis down from the upper left', () => {
    const [feature] = decode({ geometryType: GEOMETRY_POINT, transform: { origin: ORIGIN_UPPER_LEFT, scale: [10, 10], translate: [1000, 2000] }, fields: ['OBJECTID'], features: [{ attributes: [1], coords: [3, 4] }] });
    expect(feature).toEqual({ type: 'Feature', id: 1, properties: { OBJECTID: 1 }, geometry: { type: 'Point', coordinates: lngLat(1030, 1960) } });
  });

  it('reads the y axis up from a lower left origin', () => {
    const [feature] = decode({ geometryType: GEOMETRY_POINT, transform: { origin: ORIGIN_LOWER_LEFT, scale: [10, 10], translate: [1000, 2000] }, fields: [], features: [{ attributes: [], coords: [3, 4] }] });
    expect(feature!.geometry).toEqual({ type: 'Point', coordinates: lngLat(1030, 2040) });
  });

  it('keeps other spatial references as they are', () => {
    const [feature] = decode({ wkid: 4326, geometryType: GEOMETRY_POINT, transform: { origin: ORIGIN_LOWER_LEFT, scale: [0.5, 0.5], translate: [-60, -35] }, fields: [], features: [{ attributes: [], coords: [2, 4] }] });
    expect(feature!.geometry).toEqual({ type: 'Point', coordinates: [-59, -33] });
  });

  it('restarts the deltas at each part', () => {
    const [feature] = decode({
      geometryType: GEOMETRY_POLYLINE,
      transform: upperLeft,
      fields: [],
      features: [{ attributes: [], lengths: [2, 2], coords: [0, 0, 10, 0, 100, 100, 100, 110] }],
    });
    expect(feature!.geometry).toEqual({
      type: 'MultiLineString',
      coordinates: [
        [lngLat(0, 0), lngLat(10, 0)],
        [lngLat(100, -100), lngLat(100, -110)],
      ],
    });
  });

  it('builds RFC 7946 polygons from Esri rings, holes in their rings', () => {
    // Clockwise on the map (y up) is counterclockwise on the y-down grid.
    const outer = [0, 0, 100, 0, 100, 100, 0, 100, 0, 0];
    const hole = [20, 20, 20, 40, 40, 40, 40, 20, 20, 20];
    const [feature] = decode({ transform: upperLeft, fields: [], features: [{ attributes: [], lengths: [5, 5], coords: [...outer, ...hole] }] });
    const geometry = feature!.geometry as Extract<GeoJSONGeometry, { type: 'Polygon' }>;
    expect(geometry.type).toBe('Polygon');
    expect(geometry.coordinates).toHaveLength(2);
    const area = (ring: Position[]) => ring.slice(1).reduce((sum, [x, y], i) => sum + ring[i]![0] * y - x * ring[i]![1], 0);
    expect(area(geometry.coordinates[0]!)).toBeGreaterThan(0);
    expect(area(geometry.coordinates[1]!)).toBeLessThan(0);
  });

  it('reads multipoints and drops features with an empty geometry', () => {
    const features = decode({
      geometryType: GEOMETRY_MULTIPOINT,
      transform: upperLeft,
      fields: ['OBJECTID'],
      features: [{ attributes: [1], coords: [0, 0, 5, 5] }, { attributes: [2] }],
    });
    expect(features).toHaveLength(1);
    expect(features[0]!.geometry).toEqual({ type: 'MultiPoint', coordinates: [lngLat(0, 0), lngLat(5, -5)] });
  });

  it('simplifies lines and rings to the tolerance, keeping small rings whole', () => {
    const line = { geometryType: GEOMETRY_POLYLINE, transform: upperLeft, fields: [], features: [{ attributes: [], coords: [0, 0, 50, 1, 100, 0] }] };
    expect((decode(line, 2)[0]!.geometry as { coordinates: Position[] }).coordinates).toHaveLength(2);
    expect((decode(line, 0)[0]!.geometry as { coordinates: Position[] }).coordinates).toHaveLength(3);
    const small = { transform: upperLeft, fields: [], features: [{ attributes: [], lengths: [4], coords: [0, 0, 2, 0, 1, 2, 0, 0] }] };
    expect(decode(small, 5)).toHaveLength(1);
  });
});

/** The farthest of a geometry's vertices from the other geometry's edges, in Web Mercator meters. */
const farthestVertex = (a: GeoJSONGeometry, b: GeoJSONGeometry): number => {
  const rings = (geometry: GeoJSONGeometry): number[][][] =>
    (geometry.type === 'Polygon' ? geometry.coordinates : geometry.type === 'MultiPolygon' ? geometry.coordinates.flat() : []).map((ring) => ring.map(([x, y]) => toMercator(x, y)));
  const edgeDistance = ([px, py]: number[], [ax, ay]: number[], [bx, by]: number[]) => {
    const [dx, dy] = [bx! - ax!, by! - ay!];
    const t = Math.max(0, Math.min(1, ((px! - ax!) * dx + (py! - ay!) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px! - ax! - t * dx, py! - ay! - t * dy);
  };
  const edges = rings(b);
  let farthest = 0;
  for (const vertex of rings(a).flat()) {
    let nearest = Infinity;
    for (const ring of edges) for (let i = 1; i < ring.length; i++) nearest = Math.min(nearest, edgeDistance(vertex, ring[i - 1]!, ring[i]!));
    farthest = Math.max(farthest, nearest);
  }
  return farthest;
};

describe('featuresToGeoJSON against real answers', () => {
  // Census states (sampleserver6): the same tiles as f=pbf (quantized, Web Mercator) and as
  // f=geojson (WGS84, maxAllowableOffset of a pixel). Each is a pixel off the true shape at most.
  const fixture = (name: string) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url));

  it.each(['census-states-7-33-46', 'census-states-7-38-47', 'census-states-6-10-24'])('matches f=geojson within the quantization tolerance: %s', (name) => {
    const result = decodeFeatureCollection(new Uint8Array(fixture(`${name}.pbf`)));
    const pixel = result.transform!.scale[0];
    const ours = featuresToGeoJSON(result, { tolerance: pixel });
    const theirs: GeoJSONFeature[] = JSON.parse(fixture(`${name}.geojson`).toString()).features;
    expect(ours.map(({ id }) => id).sort()).toEqual(theirs.map(({ id }) => id).sort());
    for (const feature of ours) {
      const expected = theirs.find(({ id }) => id === feature.id)!;
      expect(feature.properties).toEqual(expected.properties);
      expect(feature.geometry.type).toBe(expected.geometry.type);
      expect(feature.geometry.coordinates).toHaveLength(expected.geometry.coordinates.length);
      expect(farthestVertex(feature.geometry, expected.geometry)).toBeLessThan(2 * pixel);
      expect(farthestVertex(expected.geometry, feature.geometry)).toBeLessThan(2 * pixel);
    }
  });
});
