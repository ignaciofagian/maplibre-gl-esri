import { metersPerPixel } from '../core/mercator';
import { fetchBinary, fetchJSON, type TransformRequest } from '../core/request';
import { decodeFeatureCollection } from '../pbf/feature-collection';
import { featuresToGeoJSON } from '../pbf/to-geojson';
import type { Extent } from '../tiles/tile';
import type { GeoJSONFeature } from '../types/geojson';
import { tileQueryParams, type QueryFormat, type QueryOptions } from './params';

export interface TileRequest {
  /** The layer URL, without `/query`. */
  url: string;
  extent: Extent;
  tier: number;
  format: QueryFormat;
  objectIdField?: string;
  /** Records per page when the layer pages (`supportsPagination`); unset sends no paging parameters. */
  pageSize?: number;
  signal?: AbortSignal;
  transformRequest?: TransformRequest;
}

export interface TileFeatures {
  features: GeoJSONFeature[];
  bytes: number;
  requests: number;
}

interface Page {
  features: GeoJSONFeature[];
  /** Records the server sent, before features with an empty geometry were dropped. */
  records: number;
  exceeded: boolean;
  bytes: number;
}

interface GeoJSONAnswer {
  features?: GeoJSONFeature[];
  exceededTransferLimit?: boolean;
  properties?: { exceededTransferLimit?: boolean };
}

// A safety net against servers that keep saying there is more.
const MAX_PAGES = 100;

const withId = (feature: GeoJSONFeature, objectIdField: string | undefined): GeoJSONFeature => {
  const id = objectIdField === undefined ? undefined : feature.properties?.[objectIdField];
  return typeof id === 'number' || typeof id === 'string' ? { ...feature, id } : feature;
};

const loadPage = async (request: TileRequest, options: QueryOptions, offset: number): Promise<Page> => {
  const { url, extent, tier, format, objectIdField, pageSize, signal, transformRequest } = request;
  const params = tileQueryParams({ extent, tier, format, objectIdField, page: pageSize ? { offset, count: pageSize } : undefined }, options);
  if (format === 'pbf') {
    const bytes = await fetchBinary(`${url}/query`, params, signal, transformRequest);
    const result = decodeFeatureCollection(bytes);
    return { features: featuresToGeoJSON(result, { tolerance: metersPerPixel(tier) }), records: result.features.length, exceeded: result.exceededTransferLimit, bytes: bytes.byteLength };
  }
  const { body, bytes } = await fetchJSON<GeoJSONAnswer>(`${url}/query`, params, signal, transformRequest);
  const features = (body.features ?? []).filter((feature) => feature.geometry).map((feature) => withId(feature, objectIdField));
  return { features, records: body.features?.length ?? 0, exceeded: Boolean(body.exceededTransferLimit ?? body.properties?.exceededTransferLimit), bytes };
};

/** The features of a tile, page after page while the server says it left some out. */
export const loadTile = async (request: TileRequest, options: QueryOptions = {}): Promise<TileFeatures> => {
  const features: GeoJSONFeature[] = [];
  let bytes = 0;
  let offset = 0;
  for (let requests = 1; ; requests++) {
    const page = await loadPage(request, options, offset);
    features.push(...page.features);
    bytes += page.bytes;
    offset += page.records;
    if (!page.exceeded || !request.pageSize || page.records === 0 || requests >= MAX_PAGES) return { features, bytes, requests };
  }
};
