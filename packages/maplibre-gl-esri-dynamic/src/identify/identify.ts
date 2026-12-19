import { layerIds, serviceUrl, withServiceOptions, type ServiceOptions } from '../core/params';
import { fetchJSON } from '../core/request';
import { esriToGeoJSON } from '../geometry/esri-to-geojson';
import type { IdentifyMap } from '../map';
import type { EsriIdentifyResponse } from '../types/esri';
import type { GeoJSONGeometry } from '../types/geojson';

export interface IdentifyOptions extends ServiceOptions {
  /** Where to look, as a MapLibre `LngLat` (a click event's `lngLat`) or any `{ lng, lat }`. */
  lngLat: { lng: number; lat: number };
  /** The map the click happened on: its extent and size turn the tolerance into map units. */
  map: IdentifyMap;
  /** Layer ids to look in. Default: every layer that `layerOption` picks. */
  layers?: readonly number[];
  /**
   * `all` (default): every listed layer, drawn or not. `visible`: only layers
   * the service draws by default at this scale. `top`: only the topmost hit.
   */
  layerOption?: 'all' | 'visible' | 'top';
  /** Search radius in CSS pixels (default 3). */
  tolerance?: number;
  /** Return the features' geometries, as GeoJSON (default false). */
  returnGeometry?: boolean;
  signal?: AbortSignal;
}

export interface IdentifyResult {
  layerId: number;
  layerName: string;
  /** The field the service shows features by, and its value for this feature. */
  displayFieldName: string;
  value: string;
  /** Keyed by field alias, with values formatted as text by the server. */
  attributes: Record<string, unknown>;
  /** WGS84 GeoJSON, or null when not asked for or empty. */
  geometry: GeoJSONGeometry | null;
}

const CSS_DPI = 96;

const identifyParams = ({ lngLat, map, layers, layerOption = 'all', tolerance = 3, returnGeometry = false, ...service }: IdentifyOptions): URLSearchParams => {
  const bounds = map.getBounds();
  const { clientWidth, clientHeight } = map.getCanvas();
  const params = new URLSearchParams({
    geometry: JSON.stringify({ x: lngLat.lng, y: lngLat.lat }),
    geometryType: 'esriGeometryPoint',
    sr: '4326',
    mapExtent: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()].join(','),
    imageDisplay: `${clientWidth},${clientHeight},${CSS_DPI}`,
    tolerance: String(tolerance),
    layers: layers ? `${layerOption}:${layerIds(layers)}` : layerOption,
    returnGeometry: String(returnGeometry),
    f: 'json',
  });
  return withServiceOptions(params, service);
};

/** The features of a MapServer at a point, with their geometries converted to GeoJSON. */
export const identify = async (url: string, options: IdentifyOptions): Promise<IdentifyResult[]> => {
  if (options.layers?.length === 0) return [];
  const response = await fetchJSON<EsriIdentifyResponse>(`${serviceUrl(url)}/identify?${identifyParams(options)}`, options.signal);
  return (response.results ?? []).map(({ layerId, layerName, displayFieldName, value, attributes, geometry }) => ({
    layerId,
    layerName,
    displayFieldName,
    value,
    attributes,
    geometry: esriToGeoJSON(geometry),
  }));
};
