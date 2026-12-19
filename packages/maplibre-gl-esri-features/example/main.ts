import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { addStyleImages, layerToStyle } from '../../maplibre-gl-esri-renderers/src';
import { FeatureLayerSource, type LoadStats } from '../src';

// Any public FeatureServer or MapServer layer: ?layer=<layer URL>.
const DEFAULT_LAYER = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/Census/MapServer/2';
const layerUrl = new URLSearchParams(location.search).get('layer') ?? DEFAULT_LAYER;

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

const stats = document.getElementById('stats')!;
const showStats = ({ tier, tiles, loaded, cached, failed, requests, bytes, features, ms }: LoadStats) => {
  stats.textContent = [`tier ${tier}: ${tiles} tiles (${loaded} loaded, ${cached} cached, ${failed} failed)`, `${requests} requests, ${(bytes / 1024).toFixed(0)} kB in ${ms} ms`, `${features} features shown`].join('\n');
  console.info('loaded', { tier, tiles, loaded, cached, failed, requests, bytes, features, ms });
};

map.on('load', async () => {
  const info = await fetch(`${layerUrl}?f=json&returnAdvancedSymbols=true`).then((response) => response.json());
  document.getElementById('title')!.textContent = info.name;

  // Drawn by MapLibre with the layer's own renderer; the loader only needs the renderer's fields.
  const { layers, images, warnings } = layerToStyle(info, { source: 'features', id: 'features', labels: false });
  warnings.forEach((warning) => console.warn(warning));
  const renderer = info.drawingInfo?.renderer ?? {};
  const outFields = [renderer.field1, renderer.field2, renderer.field3, renderer.field].filter((field): field is string => typeof field === 'string');

  map.addSource('features', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  await addStyleImages(map, images);
  layers.forEach((layer) => map.addLayer(layer));

  new FeatureLayerSource(layerUrl, {
    layerInfo: info,
    outFields,
    onLoading: () => (stats.textContent = 'Loading…'),
    onLoad: showStats,
    onError: (error) => console.warn(error),
  }).addTo(map, 'features');
});
