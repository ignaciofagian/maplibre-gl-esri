import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeatureLayerSource, type FeatureLayerSourceOptions, type FeatureMap, type GeoJSONFeatureCollection, type LoadStats } from '../../src';
import { encodeFeatureCollection } from '../pbf/writer';
import { bounds, flush, LAYER, pendingFetch, query, response } from '../helpers';

const LAYER_INFO = { objectIdField: 'OBJECTID', maxRecordCount: 1000, supportedQueryFormats: 'JSON, geoJSON, PBF', supportsCoordinatesQuantization: true, advancedQueryCapabilities: { supportsPagination: true } };

// At zoom 10 (512-pixel tiles), one tile spans 0.35 degrees: x 512 starts at longitude 0, y 512 at latitude 0.
const ONE_TILE = bounds(0.05, -0.3, 0.3, -0.05);
const TWO_TILES = bounds(-0.1, -0.3, 0.3, -0.05);
const ELSEWHERE = bounds(10.6, -0.3, 10.8, -0.05);

/** A map with GeoJSON sources whose view the test sets. */
const fakeMap = (view = ONE_TILE, zoom = 10.5) => {
  const state = { view, zoom };
  const listeners = { move: new Set<() => void>(), moveend: new Set<() => void>() };
  const sources = new Map<string, { setData: ReturnType<typeof vi.fn>; updateData: ReturnType<typeof vi.fn> }>();
  const map = {
    getBounds: () => state.view,
    getZoom: () => state.zoom,
    getSource: (id: string) => sources.get(id),
    addSource: vi.fn((id: string, _source: unknown) => void sources.set(id, { setData: vi.fn(), updateData: vi.fn() })),
    on: vi.fn((type: 'move' | 'moveend', listener: () => void) => void listeners[type].add(listener)),
    off: vi.fn((type: 'move' | 'moveend', listener: () => void) => void listeners[type].delete(listener)),
  } satisfies FeatureMap;
  const fire = (type: 'move' | 'moveend', next: typeof view, nextZoom: number) => {
    state.view = next;
    state.zoom = nextZoom;
    listeners[type].forEach((listener) => listener());
  };
  /** A frame of an animation. */
  const moving = (next: typeof view, nextZoom = state.zoom) => fire('move', next, nextZoom);
  /** The end of a move. */
  const moveTo = (next: typeof view, nextZoom = state.zoom) => fire('moveend', next, nextZoom);
  const source = () => sources.get('features')!;
  /** The ids the source shows, from its last `setData` and the `updateData` after it. */
  const shown = (): (number | string)[] => {
    const { setData, updateData } = source();
    const last = setData.mock.calls.at(-1)?.[0] as GeoJSONFeatureCollection | undefined;
    const ids = new Set(last?.features.map(({ id }) => id!) ?? []);
    const after = setData.mock.invocationCallOrder.at(-1) ?? 0;
    updateData.mock.calls.forEach(([diff], i) => {
      if (updateData.mock.invocationCallOrder[i]! < after) return;
      for (const id of diff.remove) ids.delete(id);
      for (const feature of diff.add) ids.add(feature.id);
    });
    return [...ids].sort((a, b) => Number(a) - Number(b));
  };
  const listening = () => listeners.move.size + listeners.moveend.size;
  return { map, listening, moving, moveTo, source, shown };
};

const square = [0, 0, 0, 9, 9, 9, 0, 0];
const pbf = (ids: number[], fields = ['OBJECTID']) =>
  response(encodeFeatureCollection({ transform: { origin: 0, scale: [1, 1], translate: [0, 0] }, fields, features: ids.map((id) => ({ attributes: [id], lengths: [4], coords: square })) }));

const create = (options: FeatureLayerSourceOptions = {}) => new FeatureLayerSource(LAYER, { layerInfo: LAYER_INFO, throttle: 0, onError: vi.fn(), ...options });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('FeatureLayerSource', () => {
  it('adds an empty GeoJSON source when the map has none, and fills an existing one', () => {
    pendingFetch();
    const { map } = fakeMap();
    create().addTo(map, 'features');
    expect(map.addSource).toHaveBeenCalledWith('features', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const other = fakeMap();
    other.map.addSource('mine', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    create().addTo(other.map, 'mine');
    expect(other.map.addSource).toHaveBeenCalledTimes(1);
  });

  it('reads the layer’s description first when it is not given', async () => {
    const { requests } = pendingFetch();
    const { map } = fakeMap();
    const loader = new FeatureLayerSource(`${LAYER}/`, { token: 't', throttle: 0 }).addTo(map, 'features');
    expect(loader.loading).toBe(true);
    expect(query(requests[0]!.url)).toEqual({ f: 'json', token: 't' });
    requests[0]!.resolve(response(LAYER_INFO));
    await flush();
    expect(requests[1]!.url.startsWith(`${LAYER}/query?`)).toBe(true);
    expect(query(requests[1]!.url)).toMatchObject({ f: 'pbf', outSR: '3857', orderByFields: 'OBJECTID', resultRecordCount: '1000', token: 't' });
  });

  it('sends the description and every query as transformRequest says, cookies included', async () => {
    const { requests } = pendingFetch();
    const { map } = fakeMap();
    const transformRequest = vi.fn((url: string) => ({ url: url.replace('example.com', 'proxy.example.com'), credentials: 'include' as const }));
    new FeatureLayerSource(LAYER, { transformRequest, throttle: 0, onError: vi.fn() }).addTo(map, 'features');
    expect(transformRequest).toHaveBeenCalledWith(`${LAYER}?f=json`);
    expect(requests[0]!.url).toBe(`${LAYER.replace('example.com', 'proxy.example.com')}?f=json`);
    expect(requests[0]!.init).toMatchObject({ credentials: 'include' });
    requests[0]!.resolve(response(LAYER_INFO));
    await flush();
    expect(transformRequest).toHaveBeenLastCalledWith(expect.stringContaining(`${LAYER}/query?`));
    expect(requests[1]!.url.startsWith(`${LAYER.replace('example.com', 'proxy.example.com')}/query?`)).toBe(true);
    expect(requests[1]!.init).toMatchObject({ credentials: 'include' });
  });

  it('reports a description that fails, and stops loading', async () => {
    const { requests } = pendingFetch();
    const { map } = fakeMap();
    const onError = vi.fn();
    const loader = new FeatureLayerSource(LAYER, { onError }).addTo(map, 'features');
    requests[0]!.resolve(response({}, 404));
    await flush();
    expect(onError).toHaveBeenCalledWith(new Error(`HTTP 404 from ${LAYER}`));
    expect(loader.loading).toBe(false);
  });

  it('queries the view’s tiles in parallel, up to the concurrency, and shows each object id once', async () => {
    const { requests } = pendingFetch();
    const { map, shown } = fakeMap(TWO_TILES);
    const onLoading = vi.fn();
    const onLoad = vi.fn();
    const loader = create({ concurrency: 1, onLoading, onLoad, outFields: ['ZONE'] }).addTo(map, 'features');
    expect(onLoading).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(1);
    expect(query(requests[0]!.url).outFields).toBe('OBJECTID,ZONE');
    requests[0]!.resolve(pbf([1, 2]));
    await flush();
    expect(shown()).toEqual([1, 2]);
    expect(requests).toHaveLength(2);
    expect(loader.loading).toBe(true);
    requests[1]!.resolve(pbf([2, 3]));
    await flush();
    expect(shown()).toEqual([1, 2, 3]);
    expect(loader.loading).toBe(false);
    expect(onLoad).toHaveBeenCalledTimes(1);
    const stats: LoadStats = onLoad.mock.calls[0]![0];
    expect(stats).toMatchObject({ tier: 10, tiles: 2, loaded: 2, cached: 0, failed: 0, requests: 2, features: 3 });
    expect(stats.bytes).toBeGreaterThan(0);
  });

  it('throttles updates while tiles arrive, and flushes when the view is complete', async () => {
    const { requests } = pendingFetch();
    const { map, shown } = fakeMap(TWO_TILES);
    create({ throttle: 60_000 }).addTo(map, 'features');
    requests[0]!.resolve(pbf([1]));
    await flush();
    expect(shown()).toEqual([]);
    requests[1]!.resolve(pbf([2]));
    await flush();
    expect(shown()).toEqual([1, 2]);
  });

  it('cancels the tiles that left the view', async () => {
    const { requests } = pendingFetch();
    const { map, moveTo } = fakeMap(TWO_TILES);
    const onError = vi.fn();
    create({ onError }).addTo(map, 'features');
    expect(requests).toHaveLength(2);
    moveTo(ELSEWHERE);
    expect(requests.slice(0, 2).every(({ signal }) => signal?.aborted)).toBe(true);
    expect(requests).toHaveLength(3);
    expect(requests[2]!.signal?.aborted).toBe(false);
    await flush();
    expect(onError).not.toHaveBeenCalled();
  });

  it('keeps the tiles still in view loading, and reuses cached ones', async () => {
    const { requests } = pendingFetch();
    const { map, moveTo } = fakeMap(ONE_TILE);
    const onLoad = vi.fn();
    create({ onLoad }).addTo(map, 'features');
    requests[0]!.resolve(pbf([1]));
    await flush();
    moveTo(TWO_TILES);
    expect(requests).toHaveLength(2);
    requests[1]!.resolve(pbf([2]));
    await flush();
    expect(onLoad.mock.calls[1]![0]).toMatchObject({ tiles: 2, loaded: 1, cached: 1 });
    moveTo(ONE_TILE);
    expect(requests).toHaveLength(2);
  });

  it('keeps showing the previous tier until the new one has the whole view', async () => {
    const { requests } = pendingFetch();
    const { map, moveTo, shown } = fakeMap(ONE_TILE, 10.5);
    create().addTo(map, 'features');
    requests[0]!.resolve(pbf([1, 2]));
    await flush();
    // Zoom in a tier: the view is now four tier-11 tiles.
    moveTo(ONE_TILE, 11.2);
    const tier11 = requests.slice(1);
    expect(tier11).toHaveLength(4);
    tier11[0]!.resolve(pbf([2]));
    await flush();
    expect(shown()).toEqual([1, 2]);
    tier11.slice(1).forEach((request) => request.resolve(pbf([])));
    await flush();
    expect(shown()).toEqual([2]);
  });

  it('loads the view before a move ends once it comes to a stop, and keeps those tiles at the end', async () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const { requests } = pendingFetch();
    const { map, moving, moveTo } = fakeMap(ONE_TILE, 10.5);
    create().addTo(map, 'features');
    requests[0]!.resolve(pbf([1]));
    await flush();
    // Passing through tier 11 on the way to tier 12 queries nothing.
    moving(ONE_TILE, 11.2);
    vi.advanceTimersByTime(100);
    moving(ONE_TILE, 11.9);
    vi.advanceTimersByTime(100);
    moving(ONE_TILE, 12.06);
    expect(requests).toHaveLength(1);
    // Samples closer than 100 ms apart do not count.
    vi.advanceTimersByTime(50);
    moving(ONE_TILE, 12.08);
    expect(requests).toHaveLength(1);
    vi.advanceTimersByTime(50);
    moving(ONE_TILE, 12.09);
    const tier12 = requests.slice(1);
    expect(tier12.length).toBeGreaterThan(0);
    moveTo(ONE_TILE, 12.1);
    expect(requests.slice(1)).toEqual(tier12);
    expect(tier12.some(({ signal }) => signal?.aborted)).toBe(false);
  });

  it('reuses the highest tier above it', async () => {
    const { requests } = pendingFetch();
    const { map, moveTo } = fakeMap(ONE_TILE, 10.5);
    create({ maxZoom: 10 }).addTo(map, 'features');
    requests[0]!.resolve(pbf([1]));
    await flush();
    moveTo(ONE_TILE, 13);
    expect(requests).toHaveLength(1);
  });

  it('sends small changes with updateData and big ones with setData', async () => {
    const { requests } = pendingFetch();
    const { map, moveTo, source } = fakeMap(ONE_TILE);
    create().addTo(map, 'features');
    requests[0]!.resolve(pbf([1, 2, 3, 4, 5]));
    await flush();
    expect(source().setData).toHaveBeenLastCalledWith({ type: 'FeatureCollection', features: expect.toSatisfy((features: unknown[]) => features.length === 5) });
    moveTo(TWO_TILES);
    requests[1]!.resolve(pbf([6]));
    await flush();
    expect(source().updateData).toHaveBeenCalledWith({ remove: [], add: [expect.objectContaining({ id: 6 })] });
    moveTo(ELSEWHERE);
    requests[2]!.resolve(pbf([7]));
    await flush();
    expect(source().setData).toHaveBeenLastCalledWith({ type: 'FeatureCollection', features: [expect.objectContaining({ id: 7 })] });
  });

  it('falls back to GeoJSON when PBF fails', async () => {
    const { requests } = pendingFetch();
    const { map, shown } = fakeMap();
    const onError = vi.fn();
    create({ onError }).addTo(map, 'features');
    requests[0]!.resolve(response({ error: { code: 400, message: 'Unable to complete operation.' } }));
    await flush();
    expect(query(requests[1]!.url)).toMatchObject({ f: 'geojson', outSR: '4326' });
    requests[1]!.resolve(response({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [0.1, -0.1] }, properties: { OBJECTID: 9 } }] }));
    await flush();
    expect(shown()).toEqual([9]);
    expect(onError).not.toHaveBeenCalled();
  });

  it('reports failed tiles, but not token errors as reasons to fall back', async () => {
    const { requests } = pendingFetch();
    const { map } = fakeMap();
    const onError = vi.fn();
    const onLoad = vi.fn();
    create({ onError, onLoad }).addTo(map, 'features');
    requests[0]!.resolve(response({ error: { code: 498, message: 'Invalid token.' } }));
    await flush();
    expect(requests).toHaveLength(1);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 498 }));
    expect(onLoad).toHaveBeenCalledWith(expect.objectContaining({ failed: 1, loaded: 0 }));
  });

  it('queries again with new options, ignoring answers to the old ones', async () => {
    const { requests } = pendingFetch();
    const { map, shown } = fakeMap();
    const loader = create().addTo(map, 'features');
    loader.setOptions({ where: "ZONE = 'R1'" });
    expect(requests[0]!.signal?.aborted).toBe(true);
    expect(query(requests[1]!.url).where).toBe("ZONE = 'R1'");
    requests[1]!.resolve(pbf([4]));
    await flush();
    expect(shown()).toEqual([4]);
  });

  it('stops on remove(): aborts, stops following the map and empties the source', async () => {
    const { requests } = pendingFetch();
    const { map, listening, source } = fakeMap();
    const loader = create().addTo(map, 'features');
    expect(listening()).toBe(2);
    loader.remove();
    expect(requests[0]!.signal?.aborted).toBe(true);
    expect(listening()).toBe(0);
    expect(source().setData).toHaveBeenLastCalledWith({ type: 'FeatureCollection', features: [] });
    expect(loader.loading).toBe(false);
  });

  it('removes itself when its signal aborts', () => {
    const { requests } = pendingFetch();
    const { map, listening } = fakeMap();
    const controller = new AbortController();
    create({ signal: controller.signal }).addTo(map, 'features');
    controller.abort();
    expect(requests[0]!.signal?.aborted).toBe(true);
    expect(listening()).toBe(0);
  });
});
