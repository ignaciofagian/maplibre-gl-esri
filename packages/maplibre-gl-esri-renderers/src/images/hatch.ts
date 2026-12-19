import type { Rgba } from '../core/color';
import { Raster, type Point } from './raster';
import type { StyleImage } from './style-image';
import { PIXEL_RATIO } from './icon';

export interface Hatch {
  /** Degrees counter-clockwise from horizontal, multiples of 45. */
  angles: number[];
  /** CSS pixels between lines. */
  separation: number;
  /** CSS pixels. */
  width: number;
  color: Rgba;
}

export const snapAngle = (angle: number): number => (((Math.round(angle / 45) * 45) % 180) + 180) % 180;

/** One period of each line direction, plus its neighbours, so the tile repeats seamlessly. */
const linesFor = (angle: number, size: number): Point[][] => {
  const copies = [-1, 0, 1];
  if (angle === 0) return [[[-size, size / 2], [2 * size, size / 2]]];
  if (angle === 90) return [[[size / 2, -size], [size / 2, 2 * size]]];
  // y grows downwards: 45° rises to the right ("/"), 135° falls ("\").
  if (angle === 45) return copies.map((k) => [[k * size, size], [k * size + size, 0]]);
  return copies.map((k) => [[k * size, 0], [k * size + size, size]]);
};

export const hatchImage = (id: string, hatch: Hatch): StyleImage => {
  const angles = [...new Set(hatch.angles.map(snapAngle))];
  const diagonal = angles.some((angle) => angle % 90 !== 0);
  const size = Math.max(2, Math.round(hatch.separation * (diagonal ? Math.SQRT2 : 1) * PIXEL_RATIO));
  const raster = new Raster(size, size);
  raster.draw({ paths: angles.flatMap((angle) => linesFor(angle, size)), stroke: { color: hatch.color, width: hatch.width * PIXEL_RATIO } });
  return raster.toImage(id, PIXEL_RATIO);
};
