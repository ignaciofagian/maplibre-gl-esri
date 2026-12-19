import { metersPerPixel, WORLD_SIZE } from '../core/mercator';
import { timeParam, type ParamValue, type TimeValue } from '../core/params';
import type { Extent } from '../tiles/tile';
import { quantizationParameters } from './quantization';

/** What to query, the same for every tile. */
export interface QueryOptions {
  /** A SQL `where` clause, as a layer definition (default `1=1`). */
  where?: string;
  /** Fields to return besides the object id (default none): the renderer's and label's fields are enough to draw. `'*'` for all. */
  outFields?: readonly string[] | '*';
  /** For time-aware layers. */
  timeExtent?: TimeValue;
  token?: string;
  /** Any other query parameter; these win over the ones this package sets. */
  params?: Readonly<Record<string, ParamValue>>;
}

export type QueryFormat = 'pbf' | 'geojson';

export interface TileQuery {
  extent: Extent;
  tier: number;
  format: QueryFormat;
  objectIdField?: string;
  /** Set to page: the first record and how many. */
  page?: { offset: number; count: number };
}

const DEGREES_PER_METER = 360 / WORLD_SIZE;

const outFieldsParam = (outFields: QueryOptions['outFields'], objectIdField: string | undefined): string => {
  if (outFields === '*') return '*';
  const fields = new Set([...(objectIdField ? [objectIdField] : []), ...(outFields ?? [])]);
  return fields.size > 0 ? [...fields].join(',') : '';
};

/** The parameters of a `query` for the features of a tile. */
export const tileQueryParams = ({ extent, tier, format, objectIdField, page }: TileQuery, options: QueryOptions = {}): URLSearchParams => {
  const tolerance = metersPerPixel(tier);
  const params = new URLSearchParams({
    where: options.where || '1=1',
    geometry: JSON.stringify({ ...extent, spatialReference: { wkid: 3857 } }),
    geometryType: 'esriGeometryEnvelope',
    inSR: '3857',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: outFieldsParam(options.outFields, objectIdField),
    returnGeometry: 'true',
  });
  if (format === 'pbf') {
    params.set('outSR', '3857');
    params.set('quantizationParameters', JSON.stringify(quantizationParameters(extent, tolerance)));
  } else {
    // GeoJSON is WGS84: generalize to a pixel of the tier in degrees of longitude.
    params.set('outSR', '4326');
    params.set('maxAllowableOffset', String(tolerance * DEGREES_PER_METER));
    params.set('geometryPrecision', '7');
  }
  if (page) {
    params.set('resultOffset', String(page.offset));
    params.set('resultRecordCount', String(page.count));
    if (objectIdField) params.set('orderByFields', objectIdField);
  }
  if (options.timeExtent !== undefined) params.set('time', timeParam(options.timeExtent));
  if (options.token) params.set('token', options.token);
  params.set('f', format);
  for (const [name, value] of Object.entries(options.params ?? {})) params.set(name, String(value));
  return params;
};
