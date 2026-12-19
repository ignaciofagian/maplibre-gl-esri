import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadTile } from '../../src/query/load-tile';
import { tileExtent } from '../../src/tiles/tile';
import { encodeFeatureCollection } from '../pbf/writer';
import { LAYER, query, response } from '../helpers';

afterEach(() => vi.unstubAllGlobals());

const transform = { origin: 0, scale: [1, 1] as [number, number], translate: [0, 0] as [number, number] };
const page = (ids: number[], exceededTransferLimit = false) =>
  encodeFeatureCollection({ transform, exceededTransferLimit, fields: ['OBJECTID'], features: ids.map((id) => ({ attributes: [id], lengths: [4], coords: [0, 0, 0, 9, 9, 9, 0, 0] })) });
const request = { url: LAYER, extent: tileExtent({ z: 10, x: 300, y: 600 }), tier: 10, objectIdField: 'OBJECTID' };

describe('loadTile', () => {
  it('pages while the server says it left features out', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(response(page([1, 2], true))).mockResolvedValueOnce(response(page([3], false)));
    vi.stubGlobal('fetch', fetch);
    const result = await loadTile({ ...request, format: 'pbf', pageSize: 2 }, { outFields: ['ZONE'] });
    expect(result.features.map(({ id }) => id)).toEqual([1, 2, 3]);
    expect(result.requests).toBe(2);
    expect(result.bytes).toBeGreaterThan(0);
    expect(fetch.mock.calls.map(([url]) => query(url as string))).toMatchObject([
      { resultOffset: '0', resultRecordCount: '2', orderByFields: 'OBJECTID', outFields: 'OBJECTID,ZONE', f: 'pbf' },
      { resultOffset: '2', resultRecordCount: '2' },
    ]);
  });

  it('stops after one page when the layer does not page', async () => {
    const fetch = vi.fn(async (_url: string) => response(page([1], true)));
    vi.stubGlobal('fetch', fetch);
    expect((await loadTile({ ...request, format: 'pbf' })).requests).toBe(1);
    expect(query(fetch.mock.calls[0]![0]).resultOffset).toBeUndefined();
  });

  it('reads GeoJSON answers, with the object id as feature id', async () => {
    const square = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] };
    vi.stubGlobal('fetch', vi.fn(async () => response({ type: 'FeatureCollection', features: [
      { type: 'Feature', geometry: square, properties: { OBJECTID: 5 } },
      { type: 'Feature', geometry: null, properties: { OBJECTID: 6 } },
    ], properties: { exceededTransferLimit: false } })));
    const result = await loadTile({ ...request, format: 'geojson', pageSize: 1000 });
    expect(result.features).toEqual([{ type: 'Feature', id: 5, geometry: square, properties: { OBJECTID: 5 } }]);
  });
});
