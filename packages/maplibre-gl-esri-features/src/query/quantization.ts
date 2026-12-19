import type { Extent } from '../tiles/tile';

export interface QuantizationParameters {
  mode: 'view';
  originPosition: 'upperLeft';
  tolerance: number;
  extent: Extent & { spatialReference: { wkid: 3857 } };
}

/**
 * Quantization as ArcGIS JS asks for it per tile: in view mode the server
 * snaps coordinates to a grid of `tolerance` meters (one pixel of the tier)
 * anchored on the tile, and drops the vertices that grid makes redundant.
 */
export const quantizationParameters = (extent: Extent, tolerance: number): QuantizationParameters => ({
  mode: 'view',
  originPosition: 'upperLeft',
  tolerance,
  extent: { xmin: extent.xmin, ymin: extent.ymin, xmax: extent.xmax, ymax: extent.ymax, spatialReference: { wkid: 3857 } },
});
