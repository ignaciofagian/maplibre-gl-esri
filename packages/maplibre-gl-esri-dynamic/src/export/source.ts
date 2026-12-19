import { tileUrl, type ExportOptions } from './url';

export interface DynamicMapSourceOptions extends ExportOptions {
  /** CSS pixels per tile (default 256). 512 halves the requests; labels are cut at tile edges either way. */
  tileSize?: 256 | 512;
}

/** A MapLibre raster source specification. */
export interface DynamicMapSource {
  type: 'raster';
  tiles: string[];
  tileSize: number;
}

/** A raster source whose tiles are drawn by a MapServer's export operation. */
export const dynamicMapSource = (url: string, options: DynamicMapSourceOptions = {}): DynamicMapSource => {
  const tileSize = options.tileSize ?? 256;
  return { type: 'raster', tiles: [tileUrl(url, options, tileSize)], tileSize };
};
