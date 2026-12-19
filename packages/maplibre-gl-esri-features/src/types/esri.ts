// The ArcGIS REST JSON this package reads.

export interface EsriField {
  name: string;
  type: string;
}

/** The parts of a layer's description (`<layer>?f=json`) the loader reads. */
export interface LayerInfo {
  objectIdField?: string;
  fields?: readonly EsriField[] | null;
  maxRecordCount?: number;
  /** Comma separated, such as `JSON, geoJSON, PBF`. */
  supportedQueryFormats?: string;
  supportsCoordinatesQuantization?: boolean;
  advancedQueryCapabilities?: { supportsPagination?: boolean };
}

/** The `error` member ArcGIS Server answers with, often with HTTP status 200. */
export interface EsriError {
  code: number;
  message: string;
  details?: string[];
}
