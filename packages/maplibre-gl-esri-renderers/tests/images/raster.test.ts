import { describe, expect, it } from 'vitest';
import { bounds, Raster } from '../../src/images/raster';
import { pixel, rows } from './pixels';

describe('Raster', () => {
  it('fills rings with anti-aliased edges', () => {
    const image = new Raster(4, 4).draw({ rings: [[[1, 1], [3, 1], [3, 3], [1, 3]]], fill: [255, 0, 0, 1] }).toImage('a', 1);
    expect(rows(image)).toEqual(['....', '.##.', '.##.', '....']);
    expect(pixel(image, 1, 1)).toEqual([255, 0, 0, 255]);
  });

  it('even-odd: an inner ring is a hole', () => {
    const outer: Array<[number, number]> = [[0, 0], [5, 0], [5, 5], [0, 5]];
    const inner: Array<[number, number]> = [[2, 2], [3, 2], [3, 3], [2, 3]];
    expect(rows(new Raster(5, 5).draw({ rings: [outer, inner], fill: [0, 0, 0, 1] }).toImage('a', 1))[2]).toBe('##.##');
  });

  it('strokes paths at their width and blends over what is below', () => {
    const image = new Raster(5, 3).draw({ rings: [[[0, 0], [5, 0], [5, 3], [0, 3]]], fill: [0, 0, 255, 1] }).draw({ paths: [[[0, 1.5], [5, 1.5]]], stroke: { color: [255, 0, 0, 0.5], width: 1 } }).toImage('a', 1);
    expect(pixel(image, 2, 1)).toEqual([128, 0, 128, 255]);
    expect(pixel(image, 2, 0)).toEqual([0, 0, 255, 255]);
  });

  it('bounds include half the stroke', () => {
    expect(bounds([{ paths: [[[0, 0], [10, 0]]], stroke: { color: [0, 0, 0, 1], width: 2 } }])).toEqual({ xmin: -1, ymin: -1, xmax: 11, ymax: 1 });
  });
});
