import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { DynamicMapLayer, dynamicMapSource, identify, type IdentifyResult } from '../src';

// Any public MapServer: ?service=<MapServer URL>.
const DEFAULT_SERVICE = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/USA/MapServer';
const service = new URLSearchParams(location.search).get('service') ?? DEFAULT_SERVICE;
const TILES = 'dynamic-tiles';

interface ServiceInfo {
  mapName: string;
  layers: Array<{ id: number; name: string; parentLayerId: number }>;
}

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors' } },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  },
  center: [-96, 38],
  zoom: 4,
  hash: true,
});

const layerSelect = document.querySelector<HTMLSelectElement>('#layer')!;
// An empty value draws (and identifies) every layer.
const selectedLayers = (): number[] | undefined => (layerSelect.value === '' ? undefined : [Number(layerSelect.value)]);
const mode = () => document.querySelector<HTMLInputElement>('input[name=mode]:checked')!.value;

const image = new DynamicMapLayer('dynamic', service, { opacity: 0.8, beforeId: 'identified', onError: (error) => console.warn(error) });

const showTiles = () => {
  map.addSource(TILES, dynamicMapSource(service, { layers: selectedLayers() }));
  map.addLayer({ id: TILES, type: 'raster', source: TILES, paint: { 'raster-opacity': 0.8 } }, 'identified');
};

const hideTiles = () => {
  if (map.getLayer(TILES)) map.removeLayer(TILES);
  if (map.getSource(TILES)) map.removeSource(TILES);
};

const showMode = () => {
  image.remove();
  hideTiles();
  if (mode() === 'image') image.setOptions({ layers: selectedLayers() }).addTo(map);
  else showTiles();
};

const popupContent = (results: IdentifyResult[]): HTMLElement => {
  const content = document.createElement('div');
  content.className = 'identify';
  if (results.length === 0) content.textContent = 'Nothing here.';
  for (const { layerName, value, attributes } of results) {
    const title = document.createElement('strong');
    title.textContent = `${layerName}: ${value}`;
    const table = document.createElement('table');
    for (const [field, fieldValue] of Object.entries(attributes)) {
      const row = table.insertRow();
      row.insertCell().textContent = field;
      row.insertCell().textContent = String(fieldValue);
    }
    content.append(title, table);
  }
  return content;
};

let identifying: AbortController | undefined;

map.on('click', async (event) => {
  identifying?.abort();
  identifying = new AbortController();
  const signal = identifying.signal;
  try {
    const results = await identify(service, { lngLat: event.lngLat, map, layers: selectedLayers(), returnGeometry: true, signal });
    map.getSource<maplibregl.GeoJSONSource>('identified')?.setData({
      type: 'FeatureCollection',
      features: results.flatMap(({ geometry, attributes }) => (geometry ? [{ type: 'Feature' as const, geometry, properties: attributes }] : [])),
    });
    new maplibregl.Popup({ maxWidth: '360px' }).setLngLat(event.lngLat).setDOMContent(popupContent(results)).addTo(map);
  } catch (error) {
    if (!signal.aborted) console.warn(error);
  }
});

map.on('load', async () => {
  const info: ServiceInfo = await fetch(`${service}?f=json`).then((response) => response.json());
  document.getElementById('title')!.textContent = info.mapName;
  layerSelect.add(new Option('All layers', ''));
  for (const { id, name } of info.layers.filter(({ parentLayerId }) => parentLayerId === -1)) layerSelect.add(new Option(`${id}: ${name}`, String(id)));

  // The identified features' geometries, converted from Esri JSON.
  map.addSource('identified', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'identified', type: 'line', source: 'identified', paint: { 'line-color': '#00e5ff', 'line-width': 3 } });

  showMode();
  layerSelect.addEventListener('change', () => {
    if (mode() === 'image') image.setOptions({ layers: selectedLayers() });
    else map.getSource<maplibregl.RasterTileSource>(TILES)?.setTiles(dynamicMapSource(service, { layers: selectedLayers() }).tiles);
  });
  document.querySelectorAll('input[name=mode]').forEach((input) => input.addEventListener('change', showMode));
});
