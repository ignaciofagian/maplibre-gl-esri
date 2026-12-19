import { describe, expect, it } from 'vitest';
import { metersPerPixel } from '../../src/core/mercator';
import { tileQueryParams } from '../../src/query/params';
import { tileExtent } from '../../src/tiles/tile';

const extent = tileExtent({ z: 8, x: 73, y: 97 });
const params = (...args: Parameters<typeof tileQueryParams>) => Object.fromEntries(tileQueryParams(...args));

describe('tileQueryParams', () => {
  it('queries a tile as quantized PBF in Web Mercator', () => {
    const p = params({ extent, tier: 8, format: 'pbf', objectIdField: 'OBJECTID' }, { outFields: ['ZONE'] });
    expect(p).toMatchObject({ where: '1=1', geometryType: 'esriGeometryEnvelope', inSR: '3857', spatialRel: 'esriSpatialRelIntersects', outFields: 'OBJECTID,ZONE', returnGeometry: 'true', outSR: '3857', f: 'pbf' });
    expect(JSON.parse(p.geometry!)).toEqual({ ...extent, spatialReference: { wkid: 3857 } });
    expect(JSON.parse(p.quantizationParameters!)).toMatchObject({ mode: 'view', tolerance: metersPerPixel(8), extent: { xmin: extent.xmin } });
    expect(p.maxAllowableOffset).toBeUndefined();
  });

  it('falls back to GeoJSON in WGS84, generalized to a pixel in degrees', () => {
    const p = params({ extent, tier: 8, format: 'geojson' });
    expect(p).toMatchObject({ outSR: '4326', f: 'geojson', geometryPrecision: '7', outFields: '' });
    expect(Number(p.maxAllowableOffset)).toBeCloseTo(360 / 512 / 2 ** 8, 12);
    expect(p.quantizationParameters).toBeUndefined();
  });

  it('pages in object id order', () => {
    expect(params({ extent, tier: 8, format: 'pbf', objectIdField: 'FID', page: { offset: 2000, count: 1000 } })).toMatchObject({ resultOffset: '2000', resultRecordCount: '1000', orderByFields: 'FID' });
  });

  it('adds the where clause, time, token and extra parameters, which win', () => {
    const p = params({ extent, tier: 3, format: 'pbf' }, { where: "ZONE = 'R1'", timeExtent: [new Date(0), null], token: 't', outFields: '*', params: { f: 'pbf', gdbVersion: 'v1' } });
    expect(p).toMatchObject({ where: "ZONE = 'R1'", time: '0,null', token: 't', outFields: '*', gdbVersion: 'v1' });
  });
});
