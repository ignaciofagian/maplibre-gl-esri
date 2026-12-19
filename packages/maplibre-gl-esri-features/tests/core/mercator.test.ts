import { describe, expect, it } from 'vitest';
import { clampLatitude, metersPerPixel, toLngLat, toMercator, WORLD_SIZE } from '../../src/core/mercator';

describe('mercator', () => {
  it('projects the origin and the world corners', () => {
    expect(toMercator(0, 0)[0]).toBe(0);
    expect(toMercator(0, 0)[1]).toBeCloseTo(0, 6);
    expect(toMercator(180, 85.0511287798066)[0]).toBeCloseTo(WORLD_SIZE / 2, 3);
    expect(toMercator(180, 85.0511287798066)[1]).toBeCloseTo(WORLD_SIZE / 2, 3);
  });

  it('unprojects what it projects', () => {
    const [lng, lat] = toLngLat(...toMercator(-77.0365, 38.8977));
    expect(lng).toBeCloseTo(-77.0365, 9);
    expect(lat).toBeCloseTo(38.8977, 9);
  });

  it('clamps latitudes Web Mercator cannot show', () => {
    expect(clampLatitude(90)).toBeCloseTo(85.0511, 4);
    expect(toMercator(0, -90)[1]).toBeCloseTo(-WORLD_SIZE / 2, 3);
  });

  it('measures a CSS pixel on a 512-pixel world', () => {
    expect(metersPerPixel(0)).toBeCloseTo(WORLD_SIZE / 512, 6);
    expect(metersPerPixel(9)).toBeCloseTo(152.874, 3);
  });
});
