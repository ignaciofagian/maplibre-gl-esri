const EARTH_RADIUS = 6378137;
/** Web Mercator meters from the world's edge to its center. */
export const HALF_WORLD = Math.PI * EARTH_RADIUS;
const MAX_LATITUDE = 85.0511287798066;

/** A latitude inside what Web Mercator can show. */
export const clampLatitude = (lat: number): number => Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, lat));

/** Web Mercator (EPSG:3857) meters of a longitude and latitude. */
export const toMercator = (lng: number, lat: number): [number, number] => [
  (EARTH_RADIUS * lng * Math.PI) / 180,
  EARTH_RADIUS * Math.log(Math.tan(Math.PI / 4 + (clampLatitude(lat) * Math.PI) / 360)),
];

/** The longitude and latitude of Web Mercator meters. */
export const fromMercator = (x: number, y: number): [number, number] => [
  (x / EARTH_RADIUS) * (180 / Math.PI),
  (2 * Math.atan(Math.exp(y / EARTH_RADIUS)) - Math.PI / 2) * (180 / Math.PI),
];

/** Web Mercator meters in one CSS pixel at a MapLibre zoom (512-pixel world at zoom 0). */
export const metersPerPixel = (zoom: number): number => (2 * Math.PI * EARTH_RADIUS) / (512 * 2 ** zoom);
