import { fetchImage } from '../core/request';
import { isUpdatableImage, type ImageCoordinates, type LayerMap } from '../map';
import { imageUrl, resolvePixelRatio, type ExportOptions } from './url';
import { viewportImage } from './viewport';

// Shown until the first image arrives, so the layer exists (and can be styled) at once.
const EMPTY_IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

/** What `transformRequest` may change in an image request; MapLibre's `RequestParameters` fits. */
export interface ImageRequest {
  url: string;
  credentials?: RequestCredentials;
  headers?: HeadersInit;
}

export interface DynamicMapLayerOptions extends ExportOptions {
  /** Milliseconds the map must stay still before a new image is requested (default 150). */
  debounce?: number;
  /** The largest image side the server draws, in pixels (default 4096, ArcGIS Server's default). */
  maxImageSize?: number;
  /** Default 1. */
  opacity?: number;
  /** The layer to insert this one before. */
  beforeId?: string;
  /**
   * Changes each image request before it is sent, as the map's own
   * `transformRequest` does for tiles: to add a token, or cookies with
   * `credentials: 'include'`. Passing the map's function draws with the same rules.
   */
  transformRequest?: (url: string) => ImageRequest;
  /** Failed requests; aborted ones are not failures. Default: `console.error`. */
  onError?: (error: unknown) => void;
  /** An image starts loading. A newer view that cancels it keeps loading; `remove` ends it without `onLoad`. */
  onLoading?: () => void;
  /** The image of the view is shown, or its request failed. */
  onLoad?: () => void;
}

/**
 * A MapServer drawn as one image for the whole view, requested when the map
 * stops moving. Use it where tiles are slow or cut labels at their edges. A
 * new view cancels the request for the previous one.
 */
export class DynamicMapLayer {
  /** The id of both the MapLibre image source and the raster layer. */
  readonly id: string;
  readonly #url: string;
  #options: DynamicMapLayerOptions;
  #map: LayerMap | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #controller: AbortController | undefined;
  #objectUrl: string | undefined;
  #loading = false;

  constructor(id: string, url: string, options: DynamicMapLayerOptions = {}) {
    this.id = id;
    this.#url = url;
    this.#options = options;
  }

  /** Adds the source and layer, and requests the first image. Call it once the map's style has loaded. */
  addTo(map: LayerMap): this {
    this.remove();
    this.#map = map;
    const { coordinates } = this.#view(map);
    map.addSource(this.id, { type: 'image', url: EMPTY_IMAGE, coordinates });
    map.addLayer({ id: this.id, type: 'raster', source: this.id, paint: { 'raster-opacity': this.#options.opacity ?? 1, 'raster-fade-duration': 0 } }, this.#options.beforeId);
    map.on('moveend', this.#onMoveEnd);
    void this.#load();
    return this;
  }

  /** Changes what is drawn (merged into the current options) and requests a new image at once. */
  setOptions(options: ExportOptions): this {
    this.#options = { ...this.#options, ...options };
    if (this.#map) void this.#load();
    return this;
  }

  /** Cancels pending requests and takes the layer and source off the map. */
  remove(): void {
    const map = this.#map;
    clearTimeout(this.#timer);
    this.#controller?.abort();
    this.#loading = false;
    this.#revokeImage();
    this.#map = undefined;
    if (!map) return;
    map.off('moveend', this.#onMoveEnd);
    if (map.getLayer(this.id)) map.removeLayer(this.id);
    if (map.getSource(this.id)) map.removeSource(this.id);
  }

  readonly #onMoveEnd = (): void => {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.#load(), this.#options.debounce ?? 150);
  };

  #view(map: LayerMap) {
    return viewportImage(map.getBounds(), map.getZoom(), resolvePixelRatio(this.#options.pixelRatio), this.#options.maxImageSize ?? 4096);
  }

  async #load(): Promise<void> {
    const map = this.#map;
    if (!map) return;
    clearTimeout(this.#timer);
    this.#controller?.abort();
    const controller = new AbortController();
    this.#controller = controller;
    const view = this.#view(map);
    if (!this.#loading) {
      this.#loading = true;
      this.#options.onLoading?.();
    }
    try {
      const url = imageUrl(this.#url, this.#options, view);
      const request = this.#options.transformRequest?.(url) ?? { url };
      const image = await fetchImage(request.url, controller.signal, { credentials: request.credentials, headers: request.headers });
      if (!controller.signal.aborted) this.#show(map, image, view.coordinates);
    } catch (error) {
      if (!controller.signal.aborted) (this.#options.onError ?? console.error)(error);
    }
    if (controller.signal.aborted) return;
    this.#loading = false;
    this.#options.onLoad?.();
  }

  #show(map: LayerMap, image: Blob, coordinates: ImageCoordinates): void {
    const source = map.getSource(this.id);
    if (!isUpdatableImage(source)) return;
    const url = URL.createObjectURL(image);
    // MapLibre aborts loading the previous URL here, so it can be revoked right after.
    source.updateImage({ url, coordinates });
    this.#revokeImage();
    this.#objectUrl = url;
  }

  #revokeImage(): void {
    if (this.#objectUrl) URL.revokeObjectURL(this.#objectUrl);
    this.#objectUrl = undefined;
  }
}
