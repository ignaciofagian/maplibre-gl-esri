import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeFeatureCollection, GEOMETRY_POINT, GEOMETRY_POLYGON, ORIGIN_UPPER_LEFT } from '../../src/pbf/feature-collection';
import { encodeFeatureCollection, ProtobufWriter } from './writer';

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../fixtures/${name}`, import.meta.url)));

describe('decodeFeatureCollection', () => {
  it('reads the header, the transform, the fields and the features', () => {
    const result = decodeFeatureCollection(
      encodeFeatureCollection({
        objectIdFieldName: 'FID',
        exceededTransferLimit: true,
        transform: { origin: ORIGIN_UPPER_LEFT, scale: [2, 2], translate: [100, 200] },
        fields: ['FID', 'NAME', 'AREA', 'DELTA', 'OPEN', 'NOTE'],
        features: [{ attributes: [7, 'North', 1.5, -3, true, null], lengths: [4], coords: [0, 0, 0, 5, 5, 5, 0, 0] }],
      }),
    );
    expect(result).toMatchObject({ objectIdFieldName: 'FID', geometryType: GEOMETRY_POLYGON, exceededTransferLimit: true, wkid: 3857, fields: ['FID', 'NAME', 'AREA', 'DELTA', 'OPEN', 'NOTE'] });
    expect(result.transform).toEqual({ originPosition: ORIGIN_UPPER_LEFT, scale: [2, 2, 1], translate: [100, 200, 0] });
    expect(result.features[0]!.attributes.map(({ value }) => value)).toEqual([7, 'North', 1.5, -3, true, null]);
    expect(result.features[0]!.geometry).toEqual({ lengths: [4], coords: [0, 0, 0, 5, 5, 0, -5, -5] });
  });

  it('reads the float and 64-bit value kinds and attribute indexes', () => {
    const bytes = new ProtobufWriter()
      .message(2, (query) =>
        query.message(1, (result) =>
          result.message(13, (f) => f.string(1, 'A')).message(13, (f) => f.string(1, 'B')).message(15, (feature) =>
            feature.message(1, (v) => v.float(2, 0.5).uint(11, 1)).message(1, (v) => v.uint(6, 2 ** 40).uint(11, 0)),
          ),
        ),
      )
      .finish();
    expect(decodeFeatureCollection(bytes).features[0]!.attributes).toEqual([
      { value: 0.5, index: 1 },
      { value: 2 ** 40, index: 0 },
    ]);
  });

  it('reads points, whose geometry type the server leaves out', () => {
    const result = decodeFeatureCollection(encodeFeatureCollection({ geometryType: GEOMETRY_POINT, fields: ['OBJECTID'], features: [{ attributes: [1], coords: [3, 4] }] }));
    expect(result.geometryType).toBe(GEOMETRY_POINT);
  });

  it('answers an empty result for count answers', () => {
    const count = new ProtobufWriter().message(2, (query) => query.message(2, (c) => c.uint(1, 42))).finish();
    expect(decodeFeatureCollection(count)).toMatchObject({ features: [], fields: [] });
  });

  it('decodes a real quantized answer', () => {
    // Census states (sampleserver6), tile 7/38/47 at tier 7: New England and New York.
    const result = decodeFeatureCollection(fixture('census-states-7-38-47.pbf'));
    expect(result).toMatchObject({ objectIdFieldName: 'OBJECTID', geometryType: GEOMETRY_POLYGON, wkid: 3857, exceededTransferLimit: false, fields: ['OBJECTID', 'STATE_NAME', 'STATE_ABBR', 'POP2007'] });
    expect(result.transform?.originPosition).toBe(ORIGIN_UPPER_LEFT);
    expect(result.transform?.scale[0]).toBeCloseTo(611.496, 3);
    expect(result.features.map(({ attributes }) => attributes[2]!.value)).toEqual(['VT', 'NH', 'MA', 'NY', 'CT', 'RI']);
  });
});
