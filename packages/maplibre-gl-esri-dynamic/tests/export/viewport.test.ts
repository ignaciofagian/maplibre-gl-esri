import { describe, expect, it } from 'vitest';
import { HALF_WORLD, fromMercator, metersPerPixel, toMercator } from '../../src/core/mercator';
import { viewportImage } from '../../src/export/viewport';
import { bounds } from '../helpers';

// A view of 1024 × 512 CSS pixels at zoom 3, centered on (0, 0).
const ZOOM = 3;
const view = (() => {
  const resolution = metersPerPixel(ZOOM);
  const toDegrees = (meters: number) => (meters / 6378137) * (180 / Math.PI);
  const latitude = (meters: number) => (2 * Math.atan(Math.exp(meters / 6378137)) - Math.PI / 2) * (180 / Math.PI);
  return bounds(-toDegrees(512 * resolution), latitude(-256 * resolution), toDegrees(512 * resolution), latitude(256 * resolution));
})();

describe('viewportImage', () => {
  it('covers the view at the map’s resolution', () => {
    const image = viewportImage(view, ZOOM, 1, 4096);
    expect(image).toMatchObject({ width: 1024, height: 512, pixelRatio: 1 });
    image.bbox.forEach((value, i) => expect(value).toBeCloseTo([-512, -256, 512, 256][i]! * metersPerPixel(ZOOM), 4));
  });

  it('places the image on the view’s corners, top left first', () => {
    const { coordinates } = viewportImage(bounds(-1, -2, 3, 4), 10, 1, 4096);
    [
      [-1, 4],
      [3, 4],
      [3, -2],
      [-1, -2],
    ].forEach((corner, i) => corner.forEach((value, j) => expect(coordinates[i]![j]).toBeCloseTo(value, 3)));
  });

  it('snaps the image to the map’s pixel grid, keeping its size', () => {
    const zoom = 10;
    const resolution = metersPerPixel(zoom);
    const pixel = (meters: number) => (meters + HALF_WORLD) / resolution;
    // Shifted by a third of a pixel: the corner snaps back, the size stays.
    const [x, y] = fromMercator(-HALF_WORLD + 1000.3 * resolution, HALF_WORLD - 2000.3 * resolution);
    const [x2, y2] = fromMercator(-HALF_WORLD + 1800.3 * resolution, HALF_WORLD - 2600.3 * resolution);
    const image = viewportImage(bounds(x, y2, x2, y), zoom, 1, 4096);
    expect(image).toMatchObject({ width: 800, height: 600 });
    expect(pixel(image.bbox[0])).toBeCloseTo(1000, 6);
    expect(pixel(image.bbox[2])).toBeCloseTo(1800, 6);
    expect(pixel(-image.bbox[3])).toBeCloseTo(2000, 6);
    expect(pixel(-image.bbox[1])).toBeCloseTo(2600, 6);
    expect(toMercator(...image.coordinates[0])[0]).toBeCloseTo(image.bbox[0], 4);
    expect(toMercator(...image.coordinates[0])[1]).toBeCloseTo(image.bbox[3], 4);
  });

  it('keeps the screen’s pixel ratio while the image fits the server', () => {
    expect(viewportImage(view, ZOOM, 2, 4096).pixelRatio).toBe(2);
  });

  it('lowers the ratio to stay within the largest image', () => {
    expect(viewportImage(view, ZOOM, 3, 2048).pixelRatio).toBe(2);
    expect(viewportImage(view, ZOOM, 1, 512).pixelRatio).toBe(0.5);
  });

  it('clamps to the latitudes Web Mercator shows, in the bbox and the corners alike', () => {
    const image = viewportImage(bounds(-180, -90, 180, 90), 0, 1, 4096);
    expect(image.bbox[3]).toBeCloseTo(toMercator(0, 85.0511287798066)[1], 4);
    expect(image.coordinates[0][1]).toBeCloseTo(85.0511287798066, 10);
    expect(image).toMatchObject({ width: 512, height: 512 });
  });
});
