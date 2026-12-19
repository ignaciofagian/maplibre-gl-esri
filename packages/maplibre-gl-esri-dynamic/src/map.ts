// The parts of a MapLibre `Map` this package uses. Structural on purpose: any
// MapLibre GL JS from v4 on fits, without this package importing it.

export interface Bounds {
  getWest(): number;
  getSouth(): number;
  getEast(): number;
  getNorth(): number;
}

/** Image corners: top left, top right, bottom right, bottom left, as `[lng, lat]`. */
export type ImageCoordinates = [[number, number], [number, number], [number, number], [number, number]];

interface ImageSourceSpec {
  type: 'image';
  url: string;
  coordinates: ImageCoordinates;
}

interface RasterLayerSpec {
  id: string;
  type: 'raster';
  source: string;
  paint: { 'raster-opacity': number; 'raster-fade-duration': number };
}

/** What `identify` reads from a map: its extent and size. */
export interface IdentifyMap {
  getBounds(): Bounds;
  getCanvas(): { clientWidth: number; clientHeight: number };
}

/** What a `DynamicMapLayer` needs from a map. */
export interface LayerMap {
  getBounds(): Bounds;
  getZoom(): number;
  addSource(id: string, source: ImageSourceSpec): unknown;
  getSource(id: string): unknown;
  removeSource(id: string): unknown;
  addLayer(layer: RasterLayerSpec, beforeId?: string): unknown;
  getLayer(id: string): unknown;
  removeLayer(id: string): unknown;
  on(type: 'moveend', listener: () => void): unknown;
  off(type: 'moveend', listener: () => void): unknown;
}

/** The method of a MapLibre image source that swaps its picture. */
interface UpdatableImage {
  updateImage(options: { url: string; coordinates: ImageCoordinates }): unknown;
}

export const isUpdatableImage = (source: unknown): source is UpdatableImage =>
  typeof source === 'object' && source !== null && 'updateImage' in source && typeof source.updateImage === 'function';
