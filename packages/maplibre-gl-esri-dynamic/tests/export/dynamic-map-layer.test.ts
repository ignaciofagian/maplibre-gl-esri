import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DynamicMapLayer, type Bounds, type LayerMap } from '../../src';
import { bounds, flush, pendingFetch, png, query, response } from '../helpers';

const SERVICE = 'https://example.com/arcgis/rest/services/USA/MapServer';

/** A map that keeps sources, layers and moveend listeners, and can be moved. */
const fakeMap = () => {
  let view: Bounds = bounds(-84.8, 42.75, -84.5, 43);
  const listeners = new Set<() => void>();
  const sources = new Map<string, { updateImage: ReturnType<typeof vi.fn> }>();
  const layers = new Map<string, unknown>();
  const map = {
    getBounds: () => view,
    getZoom: () => 12,
    addSource: vi.fn((id: string) => void sources.set(id, { updateImage: vi.fn() })),
    getSource: (id: string) => sources.get(id),
    removeSource: vi.fn((id: string) => void sources.delete(id)),
    addLayer: vi.fn((layer: { id: string }, _beforeId?: string) => void layers.set(layer.id, layer)),
    getLayer: (id: string) => layers.get(id),
    removeLayer: vi.fn((id: string) => void layers.delete(id)),
    on: vi.fn((_type: 'moveend', listener: () => void) => void listeners.add(listener)),
    off: vi.fn((_type: 'moveend', listener: () => void) => void listeners.delete(listener)),
  } satisfies LayerMap;
  const moveTo = (west: number) => {
    view = bounds(west, 42.75, west + 0.3, 43);
    listeners.forEach((listener) => listener());
  };
  return { map, sources, listeners, moveTo, updateImage: () => sources.get('usa')!.updateImage };
};

let objectUrls = 0;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  objectUrls = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++objectUrls}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('DynamicMapLayer', () => {
  it('adds an image source and a raster layer at once, before the first image', () => {
    pendingFetch();
    const { map } = fakeMap();
    new DynamicMapLayer('usa', SERVICE, { opacity: 0.6, beforeId: 'labels' }).addTo(map);
    expect(map.addSource).toHaveBeenCalledWith('usa', expect.objectContaining({ type: 'image', url: expect.stringMatching(/^data:image\/png/) }));
    expect(map.addLayer).toHaveBeenCalledWith({ id: 'usa', type: 'raster', source: 'usa', paint: { 'raster-opacity': 0.6, 'raster-fade-duration': 0 } }, 'labels');
  });

  it('requests the view at once, then shows the image on the view’s corners', async () => {
    const { fetch, requests } = pendingFetch();
    const fake = fakeMap();
    new DynamicMapLayer('usa', SERVICE, { layers: [2], pixelRatio: 2 }).addTo(fake.map);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(query(requests[0]!.url)).toMatchObject({ layers: 'show:2', f: 'image' });
    requests[0]!.resolve(response(png()));
    await flush();
    const [{ url, coordinates }] = fake.updateImage().mock.calls[0]!;
    expect(url).toBe('blob:1');
    [
      [-84.8, 43],
      [-84.5, 43],
      [-84.5, 42.75],
      [-84.8, 42.75],
    ].forEach((corner, i) => corner.forEach((value, j) => expect(coordinates[i][j]).toBeCloseTo(value, 3)));
  });

  it('with pixelRatio 1 asks for CSS pixels at 96 dpi on any screen', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    const { requests } = pendingFetch();
    new DynamicMapLayer('usa', SERVICE).addTo(fakeMap().map);
    new DynamicMapLayer('usa', SERVICE, { pixelRatio: 1 }).addTo(fakeMap().map);
    const [screen, css] = requests.map(({ url }) => query(url));
    expect(css!.dpi).toBe('96');
    expect(screen!.dpi).toBe('192');
    const [width, height] = css!.size!.split(',').map(Number);
    expect(screen!.size).toBe(`${width! * 2},${height! * 2}`);
  });

  it('asks for one image once the map has stopped for the debounce time', () => {
    const { fetch } = pendingFetch();
    const fake = fakeMap();
    new DynamicMapLayer('usa', SERVICE, { debounce: 200 }).addTo(fake.map);
    fake.moveTo(-84.7);
    vi.advanceTimersByTime(150);
    fake.moveTo(-84.6);
    vi.advanceTimersByTime(199);
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('cancels the request for a view the map has left', async () => {
    const { requests } = pendingFetch();
    const fake = fakeMap();
    const onError = vi.fn();
    new DynamicMapLayer('usa', SERVICE, { onError }).addTo(fake.map);
    fake.moveTo(-84.6);
    vi.runAllTimers();
    expect(requests[0]!.signal!.aborted).toBe(true);
    expect(requests[1]!.signal!.aborted).toBe(false);
    await flush();
    expect(onError).not.toHaveBeenCalled();
  });

  it('drops an image that arrives after its view was left', async () => {
    const { requests } = pendingFetch({ answersLate: true });
    const fake = fakeMap();
    new DynamicMapLayer('usa', SERVICE).addTo(fake.map);
    fake.moveTo(-84.6);
    vi.runAllTimers();
    requests[1]!.resolve(response(png()));
    requests[0]!.resolve(response(png()));
    await flush();
    expect(fake.updateImage()).toHaveBeenCalledTimes(1);
    expect(fake.updateImage().mock.calls[0]![0].coordinates[0][0]).toBeCloseTo(-84.6, 3);
  });

  it('frees the previous image when the next one is shown', async () => {
    const { requests } = pendingFetch();
    const fake = fakeMap();
    new DynamicMapLayer('usa', SERVICE).addTo(fake.map);
    requests[0]!.resolve(response(png()));
    await flush();
    fake.moveTo(-84.6);
    vi.runAllTimers();
    requests[1]!.resolve(response(png()));
    await flush();
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:1');
  });

  it('reports failed requests', async () => {
    const { requests } = pendingFetch();
    const onError = vi.fn();
    new DynamicMapLayer('usa', SERVICE, { onError }).addTo(fakeMap().map);
    requests[0]!.resolve(response({ error: { code: 499, message: 'Token Required' } }));
    await flush();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 499 }));
  });

  it('setOptions merges the options and requests a new image at once', () => {
    const { requests } = pendingFetch();
    const layer = new DynamicMapLayer('usa', SERVICE, { layers: [1], token: 'abc' }).addTo(fakeMap().map);
    layer.setOptions({ layers: [4], layerDefs: { 4: 'A = 1' } });
    expect(requests[0]!.signal!.aborted).toBe(true);
    expect(query(requests[1]!.url)).toMatchObject({ layers: 'show:4', layerDefs: '{"4":"A = 1"}', token: 'abc' });
  });

  it('setOptions before addTo only stores them', () => {
    const { fetch } = pendingFetch();
    new DynamicMapLayer('usa', SERVICE).setOptions({ layers: [4] });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('remove cancels what is pending and leaves the map as it was', async () => {
    const { fetch, requests } = pendingFetch();
    const fake = fakeMap();
    const layer = new DynamicMapLayer('usa', SERVICE).addTo(fake.map);
    requests[0]!.resolve(response(png()));
    await flush();
    fake.moveTo(-84.6);
    layer.remove();
    vi.runAllTimers();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fake.map.removeLayer).toHaveBeenCalledWith('usa');
    expect(fake.map.removeSource).toHaveBeenCalledWith('usa');
    expect(fake.listeners.size).toBe(0);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
    expect(() => layer.remove()).not.toThrow();
  });

  it('says when the view’s image starts and ends loading, across views it leaves', async () => {
    const { requests } = pendingFetch();
    const fake = fakeMap();
    const onLoading = vi.fn();
    const onLoad = vi.fn();
    new DynamicMapLayer('usa', SERVICE, { onLoading, onLoad }).addTo(fake.map);
    expect(onLoading).toHaveBeenCalledTimes(1);
    fake.moveTo(-84.6);
    vi.runAllTimers();
    await flush();
    expect(onLoading).toHaveBeenCalledTimes(1);
    expect(onLoad).not.toHaveBeenCalled();
    requests[1]!.resolve(response(png()));
    await flush();
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it('a failed image also ends loading; remove ends it without onLoad', async () => {
    const { requests } = pendingFetch();
    const onLoad = vi.fn();
    new DynamicMapLayer('usa', SERVICE, { onError: () => undefined, onLoad }).addTo(fakeMap().map);
    requests[0]!.resolve(response({ error: { code: 499, message: 'Token Required' } }));
    await flush();
    expect(onLoad).toHaveBeenCalledTimes(1);
    const onLoading = vi.fn();
    const removed = vi.fn();
    new DynamicMapLayer('usa', SERVICE, { onLoading, onLoad: removed }).addTo(fakeMap().map).remove();
    await flush();
    expect(onLoading).toHaveBeenCalledTimes(1);
    expect(removed).not.toHaveBeenCalled();
  });

  it('remove aborts a request in flight', () => {
    const { requests } = pendingFetch();
    new DynamicMapLayer('usa', SERVICE).addTo(fakeMap().map).remove();
    expect(requests[0]!.signal!.aborted).toBe(true);
  });

  it('moves to another map', () => {
    pendingFetch();
    const first = fakeMap();
    const second = fakeMap();
    new DynamicMapLayer('usa', SERVICE).addTo(first.map).addTo(second.map);
    expect(first.sources.size).toBe(0);
    expect(second.sources.has('usa')).toBe(true);
  });

  it('sends each image request as transformRequest says, cookies included', () => {
    const { fetch } = pendingFetch();
    const transformRequest = vi.fn((url: string) => ({ url: `${url}&token=abc`, credentials: 'include' as const }));
    new DynamicMapLayer('usa', SERVICE, { transformRequest }).addTo(fakeMap().map);
    const [url, init] = fetch.mock.calls[0]!;
    expect(transformRequest).toHaveBeenCalledWith(expect.stringContaining(`${SERVICE}/export?`));
    expect(query(url)).toMatchObject({ f: 'image', token: 'abc' });
    expect(init).toMatchObject({ credentials: 'include' });
  });
});
