import { afterEach, describe, expect, it, vi } from 'vitest';
import { identify, type IdentifyMap } from '../../src';
import states from '../fixtures/identify-states.json';
import { bounds, query, response } from '../helpers';

const SERVICE = 'https://example.com/arcgis/rest/services/USA/MapServer';

const map: IdentifyMap = {
  getBounds: () => bounds(-90, 40, -80, 47),
  getCanvas: () => ({ clientWidth: 800, clientHeight: 600 }),
};
const lngLat = { lng: -84.5, lat: 43 };

const answering = (body: object) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => response(body));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

afterEach(() => vi.unstubAllGlobals());

describe('identify', () => {
  it('asks at the point, in WGS84, with the map’s extent and size', async () => {
    const fetch = answering({ results: [] });
    await identify(`${SERVICE}/`, { lngLat, map });
    const [url] = fetch.mock.calls[0]!;
    expect(url.startsWith(`${SERVICE}/identify?`)).toBe(true);
    expect(query(url)).toEqual({
      geometry: '{"x":-84.5,"y":43}',
      geometryType: 'esriGeometryPoint',
      sr: '4326',
      mapExtent: '-90,40,-80,47',
      imageDisplay: '800,600,96',
      tolerance: '3',
      layers: 'all',
      returnGeometry: 'false',
      f: 'json',
    });
  });

  it('passes layers, tolerance, geometry, layerDefs, time, token, extra params and the signal', async () => {
    const fetch = answering({ results: [] });
    const signal = new AbortController().signal;
    await identify(SERVICE, {
      lngLat,
      map,
      layers: [2, 5],
      layerOption: 'visible',
      tolerance: 8,
      returnGeometry: true,
      layerDefs: { 2: "STATE_ABBR = 'MI'" },
      time: 10,
      token: 'abc',
      params: { maxAllowableOffset: 0.001 },
      signal,
    });
    const [url, init] = fetch.mock.calls[0]!;
    expect(query(url)).toMatchObject({ layers: 'visible:2,5', tolerance: '8', returnGeometry: 'true', layerDefs: '{"2":"STATE_ABBR = \'MI\'"}', time: '10', token: 'abc', maxAllowableOffset: '0.001' });
    expect(init).toEqual({ signal });
  });

  it('`top` without layers', async () => {
    const fetch = answering({ results: [] });
    await identify(SERVICE, { lngLat, map, layerOption: 'top' });
    expect(query(fetch.mock.calls[0]![0]).layers).toBe('top');
  });

  it('answers an empty layer list without asking', async () => {
    const fetch = answering({ results: [] });
    await expect(identify(SERVICE, { lngLat, map, layers: [] })).resolves.toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('returns typed results with GeoJSON geometries (a real multipart answer)', async () => {
    answering(states);
    const [result, ...rest] = await identify(SERVICE, { lngLat, map, returnGeometry: true });
    expect(rest).toEqual([]);
    expect(result).toMatchObject({
      layerId: 2,
      layerName: 'States',
      displayFieldName: 'STATE_NAME',
      value: 'Michigan',
      attributes: { STATE_NAME: 'Michigan', STATE_ABBR: 'MI' },
    });
    expect(result!.geometry?.type).toBe('MultiPolygon');
    const polygons = result!.geometry!.coordinates as [number, number][][][];
    // Each clockwise Esri ring is an outer ring, counterclockwise in GeoJSON: the same vertices reversed.
    expect(polygons).toEqual(states.results[0]!.geometry.rings.map((ring) => [[...ring].reverse()]));
  });

  it('null geometries when not asked for', async () => {
    answering({ results: [{ layerId: 1, layerName: 'A', displayFieldName: 'N', value: 'x', attributes: {} }] });
    expect((await identify(SERVICE, { lngLat, map }))[0]!.geometry).toBeNull();
  });

  it('throws the server’s error', async () => {
    answering({ error: { code: 400, message: "Missing 'tolerance' for identify operation." } });
    await expect(identify(SERVICE, { lngLat, map })).rejects.toThrow("ArcGIS error 400: Missing 'tolerance' for identify operation.");
  });
});
