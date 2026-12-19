import { describe, expect, it } from 'vitest';
import { ringsToPolygons } from '../../src/geometry/rings';
import type { Position } from '../../src';

// Squares from (min, min) to (max, max), closed, in Esri orientation.
const clockwise = (min: number, max: number): Position[] => [
  [min, min],
  [min, max],
  [max, max],
  [max, min],
  [min, min],
];
const counterclockwise = (min: number, max: number): Position[] => [...clockwise(min, max)].reverse();

/** Twice the signed area: positive when counterclockwise. */
const area = (ring: Position[]) => ring.slice(1).reduce((sum, [x, y], i) => sum + ring[i]![0] * y - x * ring[i]![1], 0);

describe('ringsToPolygons', () => {
  it('turns a clockwise outer ring counterclockwise (RFC 7946)', () => {
    const [polygon] = ringsToPolygons([clockwise(0, 10)]);
    expect(polygon).toEqual([counterclockwise(0, 10)]);
    expect(area(polygon![0]!)).toBeGreaterThan(0);
  });

  it('puts a hole in its ring and turns it clockwise', () => {
    const polygons = ringsToPolygons([clockwise(0, 10), counterclockwise(2, 4)]);
    expect(polygons).toEqual([[counterclockwise(0, 10), clockwise(2, 4)]]);
    expect(area(polygons[0]![1]!)).toBeLessThan(0);
  });

  it('assigns holes by containment, not by order', () => {
    const polygons = ringsToPolygons([counterclockwise(22, 24), clockwise(0, 10), counterclockwise(2, 4), clockwise(20, 30), counterclockwise(6, 8)]);
    expect(polygons).toEqual([
      [counterclockwise(0, 10), clockwise(2, 4), clockwise(6, 8)],
      [counterclockwise(20, 30), clockwise(22, 24)],
    ]);
  });

  it('nests islands in lakes: each hole goes to the smallest ring around it', () => {
    // Land 0-100 with a lake 10-90, an island 20-80 in the lake, and a pond 30-70 on the island.
    const polygons = ringsToPolygons([clockwise(0, 100), counterclockwise(10, 90), clockwise(20, 80), counterclockwise(30, 70)]);
    expect(polygons).toEqual([
      [counterclockwise(0, 100), clockwise(10, 90)],
      [counterclockwise(20, 80), clockwise(30, 70)],
    ]);
  });

  it('decides containment past vertices shared with the outer ring', () => {
    // A triangular hole touching the outer ring at (0, 0).
    const hole: Position[] = [
      [0, 0],
      [5, 2],
      [2, 5],
      [0, 0],
    ];
    const polygons = ringsToPolygons([clockwise(0, 10), hole]);
    expect(polygons).toHaveLength(1);
    expect(polygons[0]).toHaveLength(2);
  });

  it('makes a counterclockwise ring no ring contains an outer ring of its own', () => {
    expect(ringsToPolygons([clockwise(0, 10), counterclockwise(20, 30)])).toEqual([[counterclockwise(0, 10)], [counterclockwise(20, 30)]]);
  });

  it('reads rings all drawn counterclockwise by containment, larger first', () => {
    expect(ringsToPolygons([counterclockwise(2, 4), counterclockwise(0, 10)])).toEqual([[counterclockwise(0, 10), clockwise(2, 4)]]);
  });

  it('closes open rings and drops degenerate ones', () => {
    const open = clockwise(0, 10).slice(0, -1);
    const line: Position[] = [
      [0, 0],
      [5, 5],
      [10, 10],
      [0, 0],
    ];
    expect(ringsToPolygons([open, line, [[1, 1]], []])).toEqual([[counterclockwise(0, 10)]]);
  });

  it('keeps z values', () => {
    const ring: Position[] = clockwise(0, 1).map(([x, y]) => [x, y, 7]);
    expect(ringsToPolygons([ring])[0]![0]!.every((position) => position[2] === 7)).toBe(true);
  });
});
