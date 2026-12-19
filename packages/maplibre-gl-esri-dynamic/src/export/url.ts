import { layerIds, serviceUrl, withServiceOptions, type ServiceOptions } from '../core/params';
import type { ViewportImage } from './viewport';

const CSS_DPI = 96;

/** What the export operation draws and how. */
export interface ExportOptions extends ServiceOptions {
  /** The layer ids to draw (`layers=show:...`). Default: the service's default visibility. */
  layers?: readonly number[];
  /** Default `png32`. */
  format?: string;
  /** Default `true`. */
  transparent?: boolean;
  /** Dots per inch of one CSS pixel (default 96); requests multiply it by the pixel ratio. */
  dpi?: number;
  /**
   * Image pixels per CSS pixel. Default: the screen's `devicePixelRatio`.
   * 1 asks for CSS pixels at 96 dpi on any screen, as most web map libraries
   * do: some servers draw symbols at other sizes when the dpi changes.
   */
  pixelRatio?: number;
}

export const resolvePixelRatio = (pixelRatio: number | undefined): number => pixelRatio ?? globalThis.devicePixelRatio ?? 1;

/**
 * Parameters for an image of `width` × `height` CSS pixels. Size and dpi grow
 * together with the pixel ratio: the server draws more pixels, but symbols and
 * labels keep their size on screen.
 */
const exportParams = (options: ExportOptions, width: number, height: number, pixelRatio: number): URLSearchParams => {
  const params = new URLSearchParams({
    bboxSR: '3857',
    imageSR: '3857',
    size: `${Math.round(width * pixelRatio)},${Math.round(height * pixelRatio)}`,
    dpi: String(Math.round((options.dpi ?? CSS_DPI) * pixelRatio)),
    format: options.format ?? 'png32',
    transparent: String(options.transparent ?? true),
    f: 'image',
  });
  if (options.layers) params.set('layers', `show:${layerIds(options.layers)}`);
  return withServiceOptions(params, options);
};

// The bbox goes first and unencoded: in tiles it is MapLibre's placeholder.
const exportUrl = (url: string, bbox: string, params: URLSearchParams): string => `${serviceUrl(url)}/export?bbox=${bbox}&${params}`;

/** A tile URL template for a MapLibre raster source. */
export const tileUrl = (url: string, options: ExportOptions, tileSize: number): string =>
  exportUrl(url, '{bbox-epsg-3857}', exportParams(options, tileSize, tileSize, resolvePixelRatio(options.pixelRatio)));

/** The URL of one image covering a view. */
export const imageUrl = (url: string, options: ExportOptions, image: ViewportImage): string =>
  exportUrl(url, image.bbox.join(','), exportParams(options, image.width, image.height, image.pixelRatio));
