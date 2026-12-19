import type { QueryFormat } from '../query/params';
import type { LayerInfo } from '../types/esri';

/** How to query a layer, from its description. */
export interface LayerSetup {
  format: QueryFormat;
  objectIdField?: string;
  /** Unset when the layer does not page. */
  pageSize?: number;
}

const DEFAULT_PAGE_SIZE = 1000;

export const supportsPbf = (info: LayerInfo): boolean =>
  (info.supportedQueryFormats ?? '').split(',').some((format) => format.trim().toLowerCase() === 'pbf') && info.supportsCoordinatesQuantization !== false;

export const layerSetup = (info: LayerInfo, { format = 'auto', pageSize }: { format?: QueryFormat | 'auto'; pageSize?: number } = {}): LayerSetup => {
  const objectIdField = info.objectIdField ?? info.fields?.find(({ type }) => type === 'esriFieldTypeOID')?.name;
  const pages = info.advancedQueryCapabilities?.supportsPagination === true;
  return {
    format: format === 'auto' ? (supportsPbf(info) ? 'pbf' : 'geojson') : format,
    ...(objectIdField ? { objectIdField } : {}),
    ...(pages ? { pageSize: Math.max(1, pageSize ?? info.maxRecordCount ?? DEFAULT_PAGE_SIZE) } : {}),
  };
};
