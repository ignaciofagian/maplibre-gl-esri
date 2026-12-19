import { describe, expect, it } from 'vitest';
import { geometryLines } from '../../src/images/esri-geometry';

const radiusOf = (points: Array<readonly [number, number]>) => points.map(([x, y]) => Math.hypot(x, y));

describe('geometryLines', () => {
  it('rings and paths as they are', () => {
    expect(geometryLines({ rings: [[[0, 0], [1, 0], [1, 1], [0, 0]]], paths: [[[0, 0], [2, 2]]] })).toEqual({
      rings: [[[0, 0], [1, 0], [1, 1], [0, 0]]],
      paths: [[[0, 0], [2, 2]]],
    });
  });

  it('a full circle: an arc back to its start around a center', () => {
    const { rings } = geometryLines({ curveRings: [[[0, 5], { a: [[0, 5], [0, 0], 0, 1] }]] });
    expect(rings[0]!.length).toBeGreaterThan(40);
    radiusOf(rings[0]!).forEach((radius) => expect(radius).toBeCloseTo(5, 6));
  });

  it('a circular arc through an interior point, and a bezier', () => {
    const { paths } = geometryLines({ curvePaths: [[[-5, 0], { c: [[5, 0], [0, 5]] }, { b: [[10, 0], [6, 2], [9, 2]] }]] });
    const arc = paths[0]!.filter(([x]) => x <= 5);
    radiusOf(arc).forEach((radius) => expect(radius).toBeCloseTo(5, 6));
    expect(arc.some(([, y]) => y > 4.9)).toBe(true);
    expect(paths[0]!.at(-1)).toEqual([10, 0]);
  });
});
