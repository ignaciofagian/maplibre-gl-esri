const EARTH_RADIUS = 6378137;
const MAX_LATITUDE = 85.0511287798066;
const DEGREES = 180 / Math.PI;

/** The side of the Web Mercator square, in meters. */
export const WORLD_SIZE = 2 * Math.PI * EARTH_RADIUS;

/** A latitude inside what Web Mercator can show. */
export const clampLatitude = (lat: number): number => Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, lat));

/** Web Mercator (EPSG:3857) meters of a longitude and latitude. */
export const toMercator = (lng: number, lat: number): [number, number] => [
  (EARTH_RADIUS * lng) / DEGREES,
  EARTH_RADIUS * Math.log(Math.tan(Math.PI / 4 + clampLatitude(lat) / DEGREES / 2)),
];

/** The longitude and latitude of Web Mercator meters. */
export const toLngLat = (x: number, y: number): [number, number] => [
  (x / EARTH_RADIUS) * DEGREES,
  (2 * Math.atan(Math.exp(y / EARTH_RADIUS)) - Math.PI / 2) * DEGREES,
];

/** Meters in one CSS pixel at a MapLibre zoom (512-pixel world at zoom 0). */
export const metersPerPixel = (zoom: number): number => WORLD_SIZE / (512 * 2 ** zoom);
