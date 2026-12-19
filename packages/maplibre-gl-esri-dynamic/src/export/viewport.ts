import { HALF_WORLD, clampLatitude, fromMercator, metersPerPixel, toMercator } from '../core/mercator';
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
 * Its top left corner snaps to the map's pixel grid, where MapLibre draws
 * rasters once the map stops, so each image pixel lands on a screen pixel.
 */
export const viewportImage = (bounds: Bounds, zoom: number, pixelRatio: number, maxImageSize: number): ViewportImage => {
  const [west, north] = toMercator(bounds.getWest(), clampLatitude(bounds.getNorth()));
  const [east, south] = toMercator(bounds.getEast(), clampLatitude(bounds.getSouth()));
  const resolution = metersPerPixel(zoom);
  const width = Math.max(1, Math.round((east - west) / resolution));
  const height = Math.max(1, Math.round((north - south) / resolution));
  const xmin = Math.round((west + HALF_WORLD) / resolution) * resolution - HALF_WORLD;
  const ymax = HALF_WORLD - Math.round((HALF_WORLD - north) / resolution) * resolution;
  const xmax = xmin + width * resolution;
  const ymin = ymax - height * resolution;
  const [lngWest, latNorth] = fromMercator(xmin, ymax);
  const [lngEast, latSouth] = fromMercator(xmax, ymin);
  return {
    bbox: [xmin, ymin, xmax, ymax],
    width,
    height,
    pixelRatio: Math.min(pixelRatio, maxImageSize / Math.max(width, height)),
    coordinates: [
      [lngWest, latNorth],
      [lngEast, latNorth],
      [lngEast, latSouth],
      [lngWest, latSouth],
    ],
  };
};
