import { describe, expect, it } from 'vitest';
import { esriToGeoJSON, type EsriGeometry, type EsriPosition } from '../../src';

const square = (min: number, max: number): EsriPosition[] => [
  [min, min],
  [min, max],
  [max, max],
  [max, min],
  [min, min],
];
const reversed = (ring: EsriPosition[]) => [...ring].reverse();

describe('esriToGeoJSON', () => {
  it('points, with z when they have it', () => {
    expect(esriToGeoJSON({ x: -84.5, y: 43 })).toEqual({ type: 'Point', coordinates: [-84.5, 43] });
    expect(esriToGeoJSON({ x: 1, y: 2, z: 3, m: 4 })).toEqual({ type: 'Point', coordinates: [1, 2, 3] });
  });

  it('empty points are null', () => {
    expect(esriToGeoJSON({ x: null, y: null })).toBeNull();
    expect(esriToGeoJSON({ x: 'NaN', y: 0 } as unknown as EsriGeometry)).toBeNull();
  });

  it('multipoints', () => {
    expect(esriToGeoJSON({ points: [[1, 2], [3, 4]] })).toEqual({ type: 'MultiPoint', coordinates: [[1, 2], [3, 4]] });
    expect(esriToGeoJSON({ points: [] })).toBeNull();
  });

  it('one path is a LineString, several a MultiLineString', () => {
    expect(esriToGeoJSON({ paths: [[[0, 0], [1, 1]]] })).toEqual({ type: 'LineString', coordinates: [[0, 0], [1, 1]] });
    expect(esriToGeoJSON({ paths: [[[0, 0], [1, 1]], [[2, 2], [3, 3]]] })).toEqual({
      type: 'MultiLineString',
      coordinates: [[[0, 0], [1, 1]], [[2, 2], [3, 3]]],
    });
  });

  it('drops paths of one vertex, and is null without any left', () => {
    expect(esriToGeoJSON({ paths: [[[0, 0]], [[1, 1], [2, 2]]] })).toEqual({ type: 'LineString', coordinates: [[1, 1], [2, 2]] });
    expect(esriToGeoJSON({ paths: [] })).toBeNull();
  });

  it('reads z only when the geometry has it: with hasM alone the third value is m', () => {
    expect(esriToGeoJSON({ hasZ: true, paths: [[[0, 0, 5], [1, 1, 6]]] })).toEqual({ type: 'LineString', coordinates: [[0, 0, 5], [1, 1, 6]] });
    expect(esriToGeoJSON({ hasM: true, paths: [[[0, 0, 5], [1, 1, 6]]] })).toEqual({ type: 'LineString', coordinates: [[0, 0], [1, 1]] });
    expect(esriToGeoJSON({ hasZ: true, hasM: true, points: [[0, 0, 5, 9]] })).toEqual({ type: 'MultiPoint', coordinates: [[0, 0, 5]] });
  });

  it('a ring with a hole is a Polygon', () => {
    expect(esriToGeoJSON({ rings: [square(0, 10), reversed(square(2, 4))] })).toEqual({
      type: 'Polygon',
      coordinates: [reversed(square(0, 10)), square(2, 4)],
    });
  });

  it('several outer rings are a MultiPolygon, each with its holes', () => {
    expect(esriToGeoJSON({ rings: [square(0, 10), square(20, 30), reversed(square(22, 24))] })).toEqual({
      type: 'MultiPolygon',
      coordinates: [[reversed(square(0, 10))], [reversed(square(20, 30)), square(22, 24)]],
    });
  });

  it('empty polygons, missing geometries and unknown kinds are null', () => {
    expect(esriToGeoJSON({ rings: [] })).toBeNull();
    expect(esriToGeoJSON(undefined)).toBeNull();
    expect(esriToGeoJSON(null)).toBeNull();
    expect(esriToGeoJSON({ xmin: 0, ymin: 0, xmax: 1, ymax: 1 } as unknown as EsriGeometry)).toBeNull();
  });
});
