import { describe, expect, it } from 'vitest';
import { gridZoom, tierForZoom } from '../../src/tiles/tier';

describe('tierForZoom', () => {
  it('floors the map zoom', () => {
    expect(tierForZoom(6.6)).toBe(6);
    expect(tierForZoom(7)).toBe(7);
    expect(tierForZoom(7.9999999)).toBe(8);
  });

  it('stays within the tiers: above the highest one the same tiles serve', () => {
    expect(tierForZoom(19.4)).toBe(16);
    expect(tierForZoom(19.4, { maxZoom: 12 })).toBe(12);
    expect(tierForZoom(2.5, { minZoom: 5 })).toBe(5);
  });
});

describe('gridZoom', () => {
  it('shares the map zoom with 512-pixel tiles and goes deeper with smaller ones', () => {
    expect(gridZoom(6)).toBe(6);
    expect(gridZoom(6, 256)).toBe(7);
    expect(gridZoom(6, 1024)).toBe(5);
    expect(gridZoom(0, 1024)).toBe(0);
  });

  it('takes powers of two only', () => {
    expect(() => gridZoom(6, 300)).toThrow(RangeError);
  });
});
