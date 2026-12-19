import { describe, expect, it } from 'vitest';
import { clampLatitude, fromMercator, metersPerPixel, toMercator } from '../../src/core/mercator';

const HALF_WORLD = 20037508.342789244;

describe('toMercator', () => {
  it('maps the edges of the world to ±20037508.34 m', () => {
    const [x, y] = toMercator(180, 85.0511287798066);
    expect(x).toBeCloseTo(HALF_WORLD, 4);
    expect(y).toBeCloseTo(HALF_WORLD, 4);
    toMercator(0, 0).forEach((meters) => expect(meters).toBeCloseTo(0, 6));
  });

  it('known values: one degree of longitude, 45° of latitude', () => {
    const [x, y] = toMercator(1, 45);
    expect(x).toBeCloseTo(111319.49, 2);
    expect(y).toBeCloseTo(5621521.49, 2);
  });

  it('clamps latitudes beyond Web Mercator', () => {
    expect(toMercator(0, 90)[1]).toBeCloseTo(HALF_WORLD, 4);
    expect(clampLatitude(-89)).toBeCloseTo(-85.0511287798066, 10);
  });
});

describe('fromMercator', () => {
  it('undoes toMercator', () => {
    const [lng, lat] = fromMercator(...toMercator(-56.2, -34.9));
    expect(lng).toBeCloseTo(-56.2, 10);
    expect(lat).toBeCloseTo(-34.9, 10);
  });
});

describe('metersPerPixel', () => {
  it('the whole world in 512 pixels at zoom 0, halving per zoom', () => {
    expect(metersPerPixel(0) * 512).toBeCloseTo(2 * HALF_WORLD, 4);
    expect(metersPerPixel(10)).toBeCloseTo(metersPerPixel(0) / 1024, 10);
  });
});
