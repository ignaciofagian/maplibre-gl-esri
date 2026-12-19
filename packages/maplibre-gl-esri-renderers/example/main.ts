import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { addStyleImages, layerToStyle, legend, type LegendItem, type TextFontResolver } from '../src';

// Any public ArcGIS layer: ?layer=<MapServer or FeatureServer layer URL>.
const DEFAULT_LAYER = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/WorldTimeZones/MapServer/2';
const layerUrl = new URLSearchParams(location.search).get('layer') ?? DEFAULT_LAYER;
const serviceUrl = layerUrl.replace(/\/\d+$/, '');
const layerId = layerUrl.match(/\/(\d+)$/)?.[1] ?? '0';

// The demo glyph server has Noto Sans only: every ArcGIS font is drawn with it.
const GLYPHS = 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf';
const notoSans: TextFontResolver = ({ weight, style }) => [weight === 'bold' ? 'Noto Sans Bold' : style === 'italic' ? 'Noto Sans Italic' : 'Noto Sans Regular'];

const legendRow = (svg: string, label: string, className = 'legend-row'): HTMLElement => {
  const row = document.createElement('div');
  row.className = className;
  row.innerHTML = svg;
  row.append(label);
  return row;
};

const legendRows = (item: LegendItem): HTMLElement[] => {
  switch (item.kind) {
    case 'entry':
      return [legendRow(item.svg, item.label)];
    case 'ramp':
      return [legendRow(item.svg, item.stops.map((stop) => stop.label).filter(Boolean).join(' / '))];
    case 'group':
    case 'size':
      return [legendRow('', item.kind === 'group' ? item.heading : (item.title ?? ''), 'legend-heading'), ...item.entries.map((entry) => legendRow(entry.svg, entry.label))];
  }
};

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    glyphs: GLYPHS,
    sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors' } },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  },
  center: [10, 30],
  zoom: 2,
  hash: true,
});

map.on('load', async () => {
  // returnAdvancedSymbols: the ArcGIS Pro (CIM) symbology, when the service has it.
  const info = await fetch(`${layerUrl}?f=json&returnAdvancedSymbols=true`).then((response) => response.json());
  document.getElementById('title')!.textContent = info.name;

  // The same layer as the server draws it, to compare.
  map.addSource('server', {
    type: 'raster',
    tileSize: 256,
    tiles: [`${serviceUrl}/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&layers=show:${layerId}&f=image`],
  });
  map.addLayer({ id: 'server', type: 'raster', source: 'server', layout: { visibility: 'none' } });

  // The features in view, drawn by MapLibre with the layer's own renderer.
  const featuresInView = () => {
    const [west, south, east, north] = map.getBounds().toArray().flat();
    const query = new URLSearchParams({
      geometry: [west, south, east, north].join(','),
      geometryType: 'esriGeometryEnvelope',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      outFields: '*',
      outSR: '4326',
      f: 'geojson',
    });
    return `${layerUrl}/query?${query}`;
  };
  map.addSource('features', { type: 'geojson', data: featuresInView() });
  map.on('moveend', () => map.getSource<maplibregl.GeoJSONSource>('features')?.setData(featuresInView()));
  const { layers, images, warnings } = layerToStyle(info, { source: 'features', id: 'features', textFont: notoSans });
  warnings.forEach((warning) => console.warn(warning));
  await addStyleImages(map, images);
  layers.forEach((layer) => map.addLayer(layer));

  const { title, items } = legend(info);
  document.getElementById('legend')!.replaceChildren(...(title ? [legendRow('', title, 'legend-heading')] : []), ...items.flatMap(legendRows));

  document.querySelectorAll<HTMLInputElement>('input[name=view]').forEach((input) =>
    input.addEventListener('change', () => {
      const server = input.value === 'server';
      map.setLayoutProperty('server', 'visibility', server ? 'visible' : 'none');
      layers.forEach((layer) => map.setLayoutProperty(layer.id, 'visibility', server ? 'none' : 'visible'));
    }),
  );
});
