import { layerUrl } from '../core/params';
import { ArcGISError, fetchJSON, isAbort, type TransformRequest } from '../core/request';
import { mergeTiles } from '../cache/merge';
import { cacheKey, TileCache, type CachedTile } from '../cache/tile-cache';
import { isGeoJSONSource, type FeatureMap } from '../map';
import { loadTile, type TileFeatures } from '../query/load-tile';
import type { QueryFormat, QueryOptions } from '../query/params';
import { boundsExtent, intersects, tileExtent, tilesCovering, type Extent, type Tile } from '../tiles/tile';
import { DEFAULT_TILE_SIZE, gridZoom, tierForZoom, type TierOptions } from '../tiles/tier';
import type { LayerInfo } from '../types/esri';
import type { GeoJSONFeature } from '../types/geojson';
import { diffFeatures } from './diff';
import { layerSetup, type LayerSetup } from './layer-setup';
import { isSettling, type ViewSample } from './motion';
import { TaskQueue } from './queue';

/** What one load of the view took: from the first tile it asked for to the last. */
export interface LoadStats {
  tier: number;
  /** Tiles that cover the view. */
  tiles: number;
  /** Tiles fetched, cached ones reused and tiles that failed. */
  loaded: number;
  cached: number;
  failed: number;
  /** Query requests, pages included. */
  requests: number;
  /** Bytes of the answers, as decoded. */
  bytes: number;
  /** Features shown. */
  features: number;
  ms: number;
}

export interface FeatureLayerSourceOptions extends QueryOptions, TierOptions {
  /** The layer's description (`<layer>?f=json`), when the caller already has it; else it is requested. */
  layerInfo?: LayerInfo;
  /** `auto` (default): PBF when the layer lists it, else GeoJSON; PBF that fails falls back to GeoJSON. */
  format?: QueryFormat | 'auto';
  /** Tile queries at a time (default 8). */
  concurrency?: number;
  /** Records per page (default: the layer's `maxRecordCount`). */
  pageSize?: number;
  /** Features the tile cache keeps before it forgets the least recently used tiles (default 250 000). */
  maxFeatures?: number;
  /** Least milliseconds between two updates of the source while tiles arrive (default 250). */
  throttle?: number;
  /**
   * Changes each request (the layer's description and every query) before it
   * is sent, as the map's own `transformRequest` does for tiles: to add a
   * token, or cookies with `credentials: 'include'`. Passing the map's function
   * loads with the same rules.
   */
  transformRequest?: TransformRequest;
  /** Aborting it removes the loader. */
  signal?: AbortSignal;
  /** A load of the view starts. */
  onLoading?: () => void;
  /** Every tile of the view loaded (or failed) and the source has them. */
  onLoad?: (stats: LoadStats) => void;
  /** Failed requests; cancelled ones are not failures. Default: `console.error`. */
  onError?: (error: unknown) => void;
}

interface View {
  tier: number;
  z: number;
  extent: Extent;
  keys: string[];
}

interface Cycle {
  start: number;
  loaded: number;
  failed: number;
  requests: number;
  bytes: number;
}

const DEFAULT_CONCURRENCY = 8;
const DEFAULT_MAX_FEATURES = 250_000;
const DEFAULT_THROTTLE = 250;
// Milliseconds between two samples of the view while the map moves.
const MOVE_SAMPLE_INTERVAL = 100;
const EMPTY = { type: 'FeatureCollection' as const, features: [] };

// Tokens that fail would fail in GeoJSON too: no point in falling back.
const isAuthError = (error: unknown): boolean => error instanceof ArcGISError && (error.code === 498 || error.code === 499);

/**
 * Feeds a MapLibre GeoJSON source with the features of an ArcGIS FeatureServer
 * or MapServer layer in view. It queries Web Mercator tiles of a zoom tier in
 * parallel, as quantized PBF generalized to the tier's pixel, caches them per
 * tier and shows each object id once.
 */
export class FeatureLayerSource {
  readonly url: string;
  #options: FeatureLayerSourceOptions;
  #map: FeatureMap | undefined;
  #sourceId: string | undefined;
  #setup: LayerSetup | undefined;
  #setupRequest: AbortController | undefined;
  readonly #cache: TileCache;
  readonly #queue: TaskQueue;
  #view: View | undefined;
  #shown: Map<number | string, GeoJSONFeature> | undefined;
  #shownKeys = new Set<string>();
  #cycle: Cycle | undefined;
  #renderTimer: ReturnType<typeof setTimeout> | undefined;
  #lastRender = -Infinity;
  #sample: ViewSample | undefined;
  #sampledAt = -Infinity;
  #generation = 0;

  constructor(url: string, options: FeatureLayerSourceOptions = {}) {
    this.url = layerUrl(url);
    this.#options = options;
    this.#cache = new TileCache(options.maxFeatures ?? DEFAULT_MAX_FEATURES);
    this.#queue = new TaskQueue(options.concurrency ?? DEFAULT_CONCURRENCY, this.#onTaskSettled);
  }

  /** Whether tiles of the view (or the layer's description) are still loading. */
  get loading(): boolean {
    return this.#queue.size > 0 || this.#setupRequest !== undefined;
  }

  /**
   * Fills the GeoJSON source `sourceId`, adding an empty one if the map has
   * none, and loads the view now and after every move. Call it once the map's
   * style has loaded.
   */
  addTo(map: FeatureMap, sourceId: string): this {
    this.remove();
    if (this.#options.signal?.aborted) return this;
    this.#map = map;
    this.#sourceId = sourceId;
    if (!map.getSource(sourceId)) map.addSource(sourceId, { type: 'geojson', data: EMPTY });
    map.on('move', this.#onMove);
    map.on('moveend', this.#update);
    this.#options.signal?.addEventListener('abort', this.#onAbort, { once: true });
    void this.#start();
    return this;
  }

  /** Changes what is queried (merged into the current options), forgets the cached tiles and loads the view again. */
  setOptions(options: QueryOptions): this {
    this.#options = { ...this.#options, ...options };
    this.refresh();
    return this;
  }

  /** Forgets the cached tiles and loads the view again, for data that changed on the server. */
  refresh(): void {
    this.#generation++;
    this.#queue.cancelAll();
    this.#cache.clear();
    this.#update();
  }

  /** Cancels pending requests, stops following the map and empties the source; the source itself stays, as layers may use it. */
  remove(): void {
    const map = this.#map;
    this.#generation++;
    this.#setupRequest?.abort();
    this.#setupRequest = undefined;
    this.#queue.cancelAll();
    clearTimeout(this.#renderTimer);
    this.#renderTimer = undefined;
    this.#options.signal?.removeEventListener('abort', this.#onAbort);
    this.#map = undefined;
    this.#view = undefined;
    this.#cycle = undefined;
    this.#shown = undefined;
    this.#shownKeys = new Set();
    this.#cache.clear();
    if (!map) return;
    map.off('move', this.#onMove);
    map.off('moveend', this.#update);
    const source = map.getSource(this.#sourceId ?? '');
    if (isGeoJSONSource(source)) source.setData(EMPTY);
  }

  readonly #onAbort = (): void => this.remove();

  async #start(): Promise<void> {
    if (this.#setup) return this.#update();
    const controller = new AbortController();
    this.#setupRequest = controller;
    try {
      const { layerInfo, token, format, pageSize, transformRequest } = this.#options;
      const params = new URLSearchParams({ f: 'json', ...(token ? { token } : {}) });
      const info = layerInfo ?? (await fetchJSON<LayerInfo>(this.url, params, controller.signal, transformRequest)).body;
      if (controller.signal.aborted) return;
      this.#setupRequest = undefined;
      this.#setup = layerSetup(info, { format, pageSize });
      this.#update();
    } catch (error) {
      if (controller.signal.aborted) return;
      this.#setupRequest = undefined;
      this.#reportError(error);
    }
  }

  /**
   * Loads the view before a move ends once it comes to a stop. Not earlier:
   * tiles of views the move only passes through would be cancelled, and the
   * server still spends the time on them.
   */
  readonly #onMove = (): void => {
    const map = this.#map;
    const now = performance.now();
    if (!map || now - this.#sampledAt < MOVE_SAMPLE_INTERVAL) return;
    const sample = { zoom: map.getZoom(), extent: boundsExtent(map.getBounds()) };
    const previous = this.#sample;
    this.#sample = sample;
    this.#sampledAt = now;
    if (previous && isSettling(previous, sample)) this.#update();
  };

  readonly #update = (): void => {
    this.#sample = undefined;
    this.#sampledAt = -Infinity;
    const map = this.#map;
    if (!map || !this.#setup) return;
    const tier = tierForZoom(map.getZoom(), this.#options);
    const z = gridZoom(tier, this.#options.tileSize ?? DEFAULT_TILE_SIZE);
    const extent = boundsExtent(map.getBounds());
    const tiles = tilesCovering(extent, z);
    const wanted = new Map(tiles.map((tile) => [cacheKey(tier, tile), tile]));
    this.#view = { tier, z, extent, keys: [...wanted.keys()] };
    for (const key of this.#queue.keys()) if (!wanted.has(key)) this.#queue.cancel(key);
    const missing = [...wanted].filter(([key]) => !this.#cache.has(key) && !this.#queue.has(key));
    if (missing.length > 0 && !this.#cycle) {
      this.#cycle = { start: performance.now(), loaded: 0, failed: 0, requests: 0, bytes: 0 };
      this.#options.onLoading?.();
    }
    for (const [key, tile] of missing) this.#queue.add(key, (signal) => this.#load(key, tier, tile, signal));
    if (this.#queue.size === 0) this.#finish();
    else this.#render();
  };

  async #load(key: string, tier: number, tile: Tile, signal: AbortSignal): Promise<void> {
    const generation = this.#generation;
    try {
      const result = await this.#query(tier, tile, signal);
      if (signal.aborted || generation !== this.#generation) return;
      this.#cache.set(key, { tier, tile, features: result.features }, new Set([...this.#shownKeys, ...(this.#view?.keys ?? [])]));
      if (this.#cycle) {
        this.#cycle.loaded++;
        this.#cycle.requests += result.requests;
        this.#cycle.bytes += result.bytes;
      }
    } catch (error) {
      if (signal.aborted || generation !== this.#generation || isAbort(error)) return;
      if (this.#cycle) this.#cycle.failed++;
      this.#reportError(error);
    }
  }

  async #query(tier: number, tile: Tile, signal: AbortSignal): Promise<TileFeatures> {
    const setup = this.#setup!;
    const request = { url: this.url, extent: tileExtent(tile), tier, objectIdField: setup.objectIdField, pageSize: setup.pageSize, signal, transformRequest: this.#options.transformRequest };
    try {
      return await loadTile({ ...request, format: setup.format }, this.#options);
    } catch (error) {
      const fallback = setup.format === 'pbf' && this.#options.format !== 'pbf' && !signal.aborted && !isAbort(error) && !isAuthError(error);
      if (!fallback) throw error;
      setup.format = 'geojson';
      return loadTile({ ...request, format: 'geojson' }, this.#options);
    }
  }

  readonly #onTaskSettled = (): void => {
    if (!this.#map) return;
    if (this.#queue.size === 0) this.#finish();
    else this.#scheduleRender();
  };

  #finish(): void {
    const cycle = this.#cycle;
    this.#cycle = undefined;
    this.#render();
    const view = this.#view;
    if (!cycle || !view) return;
    const cached = view.keys.filter((key) => this.#cache.has(key)).length - cycle.loaded;
    this.#options.onLoad?.({
      tier: view.tier,
      tiles: view.keys.length,
      loaded: cycle.loaded,
      cached: Math.max(0, cached),
      failed: cycle.failed,
      requests: cycle.requests,
      bytes: cycle.bytes,
      features: this.#shown?.size ?? 0,
      ms: Math.round(performance.now() - cycle.start),
    });
  }

  #scheduleRender(): void {
    if (this.#renderTimer !== undefined) return;
    const wait = this.#lastRender + (this.#options.throttle ?? DEFAULT_THROTTLE) - performance.now();
    if (wait <= 0) return this.#render();
    this.#renderTimer = setTimeout(() => {
      this.#renderTimer = undefined;
      this.#render();
    }, wait);
  }

  /**
   * The tiles to show: the view's tiles of its tier, plus cached ones a tile
   * around it. Until the tier has all of the view, cached tiles of other tiers
   * in view fill in, so the map does not flash empty.
   */
  #visibleTiles(view: View): CachedTile[] {
    const current = view.keys.map((key) => this.#cache.get(key)).filter((entry) => entry !== undefined);
    const around = tilesCovering(view.extent, view.z, 1)
      .map((tile) => this.#cache.get(cacheKey(view.tier, tile)))
      .filter((entry) => entry !== undefined && !current.includes(entry)) as CachedTile[];
    if (current.length === view.keys.length) return [...current, ...around];
    const others = [...this.#cache.values()].filter(({ tier, tile }) => tier !== view.tier && intersects(tileExtent(tile), view.extent));
    return [...current, ...around, ...others];
  }

  #render(): void {
    clearTimeout(this.#renderTimer);
    this.#renderTimer = undefined;
    const map = this.#map;
    const view = this.#view;
    if (!map || !view) return;
    const source = map.getSource(this.#sourceId ?? '');
    if (!isGeoJSONSource(source)) return;
    const tiles = this.#visibleTiles(view);
    const next = mergeTiles(tiles);
    this.#shownKeys = new Set(tiles.map(({ tier, tile }) => cacheKey(tier, tile)));
    this.#lastRender = performance.now();
    const previous = this.#shown;
    this.#shown = next;
    const diff = previous ? diffFeatures(previous, next) : null;
    if (diff && diff.add.length === 0 && diff.remove.length === 0) return;
    // A diff pays off when it is smaller than the data; else replace everything.
    if (diff && source.updateData && diff.add.length + diff.remove.length < next.size / 2) source.updateData(diff);
    else source.setData({ type: 'FeatureCollection', features: [...next.values()] });
  }

  #reportError(error: unknown): void {
    (this.#options.onError ?? console.error)(error);
  }
}
