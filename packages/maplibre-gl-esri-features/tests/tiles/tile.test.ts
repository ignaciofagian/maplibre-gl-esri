import { describe, expect, it } from 'vitest';
import { WORLD_SIZE } from '../../src/core/mercator';
import { boundsExtent, intersects, tileExtent, tileId, tilesCovering } from '../../src/tiles/tile';
import { bounds } from '../helpers';

const HALF = WORLD_SIZE / 2;

describe('tiles', () => {
  it('measures tiles from the top left of the world', () => {
    expect(tileExtent({ z: 0, x: 0, y: 0 })).toEqual({ xmin: -HALF, ymin: -HALF, xmax: HALF, ymax: HALF });
    expect(tileExtent({ z: 1, x: 1, y: 0 })).toEqual({ xmin: 0, ymin: 0, xmax: HALF, ymax: HALF });
    expect(tileId({ z: 3, x: 2, y: 5 })).toBe('3/2/5');
  });

  it('covers an extent with the tiles it touches, nearest to its center first', () => {
    const extent = { xmin: -10, ymin: -10, xmax: 10, ymax: 10 };
    const tiles = tilesCovering(extent, 2);
    expect(tiles).toHaveLength(4);
    expect(new Set(tiles.map(tileId))).toEqual(new Set(['2/1/1', '2/2/1', '2/1/2', '2/2/2']));
    const offCenter = tilesCovering({ xmin: 1, ymin: 1, xmax: HALF / 2 + 1, ymax: HALF / 2 - 1 }, 2);
    expect(offCenter.map(tileId)).toEqual(['2/2/1', '2/3/1']);
  });

  it('does not take a tile whose edge the extent only reaches', () => {
    expect(tilesCovering({ xmin: 0, ymin: 0, xmax: HALF / 2, ymax: HALF / 2 }, 2).map(tileId)).toEqual(['2/2/1']);
  });

  it('pads with a ring of tiles, inside the world', () => {
    expect(tilesCovering({ xmin: 1, ymin: 1, xmax: 2, ymax: 2 }, 3, 1)).toHaveLength(9);
    expect(tilesCovering({ xmin: -HALF, ymin: HALF - 1, xmax: -HALF + 1, ymax: HALF }, 3, 1)).toHaveLength(4);
  });

  it('turns map bounds into Web Mercator, clamped to the world', () => {
    const extent = boundsExtent(bounds(-200, -89, 200, 89));
    expect(extent.xmin).toBeCloseTo(-HALF, 3);
    expect(extent.xmax).toBeCloseTo(HALF, 3);
    expect(tilesCovering(extent, 1)).toHaveLength(4);
  });

  it('tells overlapping extents', () => {
    const a = { xmin: 0, ymin: 0, xmax: 10, ymax: 10 };
    expect(intersects(a, { xmin: 5, ymin: 5, xmax: 15, ymax: 15 })).toBe(true);
    expect(intersects(a, { xmin: 10, ymin: 0, xmax: 20, ymax: 10 })).toBe(false);
  });
});
