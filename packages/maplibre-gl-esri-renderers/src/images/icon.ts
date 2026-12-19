import { bounds, Raster, translate, type Shape } from './raster';
import type { StyleImage } from './style-image';

/** Icons and patterns are drawn at twice their CSS size, sharp on high-density screens. */
export const PIXEL_RATIO = 2;

/** An icon of shapes drawn around (0, 0), which stays the image's center so the feature point is the shapes' origin. */
export const iconImage = (id: string, shapes: Shape[]): StyleImage => {
  const box = bounds(shapes);
  const halfWidth = Math.max(Math.abs(box.xmin), Math.abs(box.xmax)) + 0.5;
  const halfHeight = Math.max(Math.abs(box.ymin), Math.abs(box.ymax)) + 0.5;
  const raster = new Raster(2 * halfWidth * PIXEL_RATIO, 2 * halfHeight * PIXEL_RATIO);
  for (const shape of shapes) raster.draw(translate(shape, raster.width / 2, raster.height / 2, PIXEL_RATIO));
  return raster.toImage(id, PIXEL_RATIO);
};

/** A repeating tile of `width` × `height` CSS pixels with the shapes at its center. */
export const tileImage = (id: string, width: number, height: number, shapes: Shape[]): StyleImage => {
  const raster = new Raster(Math.max(1, Math.round(width * PIXEL_RATIO)), Math.max(1, Math.round(height * PIXEL_RATIO)));
  for (const shape of shapes) raster.draw(translate(shape, raster.width / 2, raster.height / 2, PIXEL_RATIO));
  return raster.toImage(id, PIXEL_RATIO);
};
