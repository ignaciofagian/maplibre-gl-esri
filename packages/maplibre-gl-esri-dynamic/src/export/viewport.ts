import { clampLatitude, metersPerPixel, toMercator } from '../core/mercator';
import type { Bounds, ImageCoordinates } from '../map';

/** One export image covering the map's view. */
export interface ViewportImage {
  /** `xmin,ymin,xmax,ymax` in Web Mercator meters. */
  bbox: [number, number, number, number];
  /** Size in CSS pixels. */
  width: number;
  height: number;
  /** Image pixels per CSS pixel, lowered when needed to stay within the server's largest image. */
  pixelRatio: number;
  coordinates: ImageCoordinates;
}

/**
 * The image that covers a view. Its size comes from the extent and the zoom,
 * not the canvas, so a rotated or pitched view (whose bounds are larger than
 * the canvas) gets an image at the map's resolution, not a stretched one.
 */
export const viewportImage = (bounds: Bounds, zoom: number, pixelRatio: number, maxImageSize: number): ViewportImage => {
  const west = bounds.getWest();
  const east = bounds.getEast();
  const south = clampLatitude(bounds.getSouth());
  const north = clampLatitude(bounds.getNorth());
  const [xmin, ymin] = toMercator(west, south);
  const [xmax, ymax] = toMercator(east, north);
  const resolution = metersPerPixel(zoom);
  const width = Math.max(1, Math.round((xmax - xmin) / resolution));
  const height = Math.max(1, Math.round((ymax - ymin) / resolution));
  return {
    bbox: [xmin, ymin, xmax, ymax],
    width,
    height,
    pixelRatio: Math.min(pixelRatio, maxImageSize / Math.max(width, height)),
    coordinates: [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ],
  };
};
