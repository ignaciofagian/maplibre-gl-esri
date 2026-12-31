# Getting started

This guide builds a single map that uses the three packages: a MapServer dynamic service as the
background, a feature layer drawn by MapLibre with the symbology defined in ArcGIS, and a large
layer loaded by tiles. The packages are independent; each section can be used on its own.

## Requirements

- MapLibre GL JS 4 or later.
- A bundler that resolves npm packages (Vite, webpack, esbuild, Rollup), or the UMD builds from a
  CDN.
- ArcGIS services that the browser can reach. Requests are made with `fetch` from the page, so the
  services must allow cross-origin requests, as ArcGIS Server does by default.

## Installation

The packages aren't on npm yet. For now, [build them from the repository](../README.md#installation).
Once they're published:

```sh
npm install maplibre-gl maplibre-gl-esri-renderers maplibre-gl-esri-dynamic maplibre-gl-esri-features
```

Without a bundler, load the UMD builds. They expose the globals `maplibreGlEsriRenderers`,
`maplibreGlEsriDynamic` and `maplibreGlEsriFeatures`:

```html
<script src="https://unpkg.com/maplibre-gl/dist/maplibre-gl.js"></script>
<script src="https://unpkg.com/maplibre-gl-esri-renderers/dist/maplibre-gl-esri-renderers.umd.cjs"></script>
<script src="https://unpkg.com/maplibre-gl-esri-dynamic/dist/maplibre-gl-esri-dynamic.umd.cjs"></script>
<script src="https://unpkg.com/maplibre-gl-esri-features/dist/maplibre-gl-esri-features.umd.cjs"></script>
<script>
  const { layerToStyle, addStyleImages } = maplibreGlEsriRenderers;
  const { DynamicMapLayer, identify } = maplibreGlEsriDynamic;
  const { FeatureLayerSource } = maplibreGlEsriFeatures;
</script>
```

## 1. Create the map

Labels drawn by `maplibre-gl-esri-renderers` are MapLibre `symbol` layers, so the style needs a
`glyphs` URL. The MapLibre demo glyph server is used here.

```ts
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  },
  center: [-96, 38],
  zoom: 4,
});
```

## 2. Display a dynamic MapServer

`DynamicMapLayer` requests one image for the whole view each time the map stops moving.

```ts
import { DynamicMapLayer } from 'maplibre-gl-esri-dynamic';

const usaService = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/USA/MapServer';
const usa = new DynamicMapLayer('usa', usaService, { layers: [2], opacity: 0.7 });

map.on('load', () => usa.addTo(map));
```

See [Dynamic services](./dynamic-services.md) for tiles, layer definitions, time and tokens.

## 3. Draw a feature layer with its ArcGIS symbology

Fetch the layer resource, add the features as a source, and convert the layer's `drawingInfo`.

```ts
import { addStyleImages, layerToStyle, type TextFontResolver } from 'maplibre-gl-esri-renderers';

const regionsUrl = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/WorldTimeZones/MapServer/2';

// The demo glyph server only provides Noto Sans; map every ArcGIS font to it.
const notoSans: TextFontResolver = ({ weight, style }) => [
  weight === 'bold' ? 'Noto Sans Bold' : style === 'italic' ? 'Noto Sans Italic' : 'Noto Sans Regular',
];

map.on('load', async () => {
  const layer = await fetch(`${regionsUrl}?f=json&returnAdvancedSymbols=true`).then((response) => response.json());

  map.addSource('regions', {
    type: 'geojson',
    data: `${regionsUrl}/query?where=1%3D1&outFields=*&outSR=4326&f=geojson`,
  });

  const { layers, images, warnings } = layerToStyle(layer, { source: 'regions', id: 'regions', textFont: notoSans });
  warnings.forEach((warning) => console.warn(warning));

  await addStyleImages(map, images);
  for (const styleLayer of layers) map.addLayer(styleLayer, 'usa');
});
```

Points to note:

- `returnAdvancedSymbols=true` asks for the CIM symbols, which are more faithful than the simplified
  symbols of the plain response. See [Renderers and symbols](./renderers.md#cim-symbols-and-returnadvancedsymbols).
- The query must return every field the renderer and the labels use. `outFields=*` is the simplest
  choice.
- Add the images before the layers that use them. `addStyleImages` resolves once all images,
  including remote pictures, are added.
- Passing a `beforeId` to `map.addLayer` keeps the converted layers in drawing order relative to
  other layers. In this example the feature layer is drawn below the dynamic image, so the
  `DynamicMapLayer` must have been added first.
- A single GeoJSON query suits small layers. For layers with many or detailed features, load them
  by tiles, as in the next step.

## 4. Load a large layer by tiles

`FeatureLayerSource` fills a GeoJSON source with the features in view. It queries the layer by
tiles, as quantized PBF when the server supports it, and keeps the tiles in a cache per zoom tier.
The style layers are converted as in step 3, from the same layer description.

```ts
import { FeatureLayerSource } from 'maplibre-gl-esri-features';

const countiesUrl = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/Census/MapServer/2';

map.on('load', async () => {
  const info = await fetch(`${countiesUrl}?f=json&returnAdvancedSymbols=true`).then((response) => response.json());

  // addTo adds an empty GeoJSON source when the map has none with this id.
  new FeatureLayerSource(countiesUrl, {
    layerInfo: info,
    outFields: ['NAME'],
    onLoad: ({ features, ms }) => console.log(`${features} counties in ${ms} ms`),
  }).addTo(map, 'counties');

  const { layers, images } = layerToStyle(info, { source: 'counties', id: 'counties', labels: false });
  await addStyleImages(map, images);
  for (const styleLayer of layers) map.addLayer(styleLayer, 'usa');
});
```

Only the object id and the fields in `outFields` are returned, so request every field that the
renderer and the labels use. See [Feature layers](./feature-layers.md) for tiers, the cache,
filters and the loader's limitations.

## 5. Identify features on click

```ts
import { identify } from 'maplibre-gl-esri-dynamic';

map.on('click', async (event) => {
  const results = await identify(usaService, { lngLat: event.lngLat, map, layers: [2], returnGeometry: true });
  if (results.length === 0) return;
  const text = results.map((result) => `${result.layerName}: ${result.value}`).join('\n');
  new maplibregl.Popup().setLngLat(event.lngLat).setText(text).addTo(map);
});
```

See [Identify](./identify.md) for tolerances, layer options and cancellation.

## 6. Build a legend

`legend` takes the same layer resource as `layerToStyle`. Run this inside the `load` handler of
step 3, after `layer` has been fetched.

```ts
import { legend } from 'maplibre-gl-esri-renderers';

const { title, items } = legend(layer);
const list = document.getElementById('legend')!;
for (const item of items) {
  if (item.kind !== 'entry') continue;
  const row = document.createElement('div');
  row.innerHTML = item.svg; // a standalone SVG document generated by the package
  row.append(item.label);
  list.append(row);
}
```

See [Legend](./legend.md) for groups, ramps and size entries.

## Running the examples

Each package includes an example map that exercises these features against Esri's public sample
services:

```sh
npm install
npm run dev -w maplibre-gl-esri-renderers
npm run dev -w maplibre-gl-esri-dynamic
npm run dev -w maplibre-gl-esri-features
```

The renderers and features examples accept another layer with `?layer=<layer URL>`, and the
dynamic example another service with `?service=<MapServer URL>`.
