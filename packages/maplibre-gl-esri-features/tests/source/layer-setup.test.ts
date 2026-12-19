import { describe, expect, it } from 'vitest';
import { layerSetup, supportsPbf } from '../../src/source/layer-setup';

describe('layerSetup', () => {
  const featureServer = { objectIdField: 'FID', maxRecordCount: 2000, supportedQueryFormats: 'JSON, geoJSON, PBF', supportsCoordinatesQuantization: true, advancedQueryCapabilities: { supportsPagination: true } };

  it('queries PBF where the layer lists it, paging by its maxRecordCount', () => {
    expect(layerSetup(featureServer)).toEqual({ format: 'pbf', objectIdField: 'FID', pageSize: 2000 });
  });

  it('uses GeoJSON otherwise, and does not page layers that cannot', () => {
    expect(layerSetup({ supportedQueryFormats: 'JSON, geoJSON', fields: [{ name: 'OBJECTID', type: 'esriFieldTypeOID' }] })).toEqual({ format: 'geojson', objectIdField: 'OBJECTID' });
  });

  it('takes the format and the page size it is given', () => {
    expect(layerSetup(featureServer, { format: 'geojson', pageSize: 500 })).toMatchObject({ format: 'geojson', pageSize: 500 });
  });

  it('needs quantization for PBF', () => {
    expect(supportsPbf({ supportedQueryFormats: 'JSON, PBF', supportsCoordinatesQuantization: false })).toBe(false);
    expect(supportsPbf({ supportedQueryFormats: 'pbf' })).toBe(true);
  });
});
