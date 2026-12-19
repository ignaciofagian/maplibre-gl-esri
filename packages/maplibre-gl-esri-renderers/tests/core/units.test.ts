import { describe, expect, it } from 'vitest';
import { pt, scaleToZoom, zoomRange } from '../../src/core/units';

describe('units', () => {
  it('points are 4/3 of a CSS pixel', () => {
    expect(pt(12)).toBe(16);
    expect(pt(undefined)).toBe(0);
  });

  it('a scale is the MapLibre zoom that shows it (512 px tiles)', () => {
    expect(scaleToZoom(591657527.591555)).toBe(-1);
    expect(scaleToZoom(295828763.7957775)).toBe(0);
    expect(scaleToZoom(100000)).toBeCloseTo(11.53, 2);
  });

  it('a scale range is a zoom range, 0 meaning no limit', () => {
    expect(zoomRange(0, 0)).toEqual({});
    expect(zoomRange(100000, 5000)).toEqual({ minzoom: scaleToZoom(100000), maxzoom: scaleToZoom(5000) });
  });
});
