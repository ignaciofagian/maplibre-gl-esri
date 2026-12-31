# maplibre-gl-esri-renderers

Draws ArcGIS layers in [MapLibre GL JS](https://maplibre.org) with the symbology the server
publishes.

The package converts the `drawingInfo` of an ArcGIS layer (`<MapServer|FeatureServer>/<layer>?f=json`)
into MapLibre style layers and the images they reference. It covers renderers, visual variables,
Esri and ArcGIS Pro (CIM) symbols, labels, scale ranges and definition expressions, and it builds a
legend from the same symbols. Classes that switch to an alternate symbol at other scales draw each
symbol at its own zooms. It has no runtime dependencies and runs in the browser and in Node.js.

The package only produces styling. The features can come from any source: a GeoJSON query, a
vector tile service, or another plugin that loads ArcGIS data.

![World Regions drawn by MapLibre with the layer's own renderer, next to its legend](https://raw.githubusercontent.com/ignaciofagian/maplibre-gl-esri/main/docs/images/renderers-world-regions.png)

## Installation

The package isn't on npm yet. For now, [build it from the repository](https://github.com/ignaciofagian/maplibre-gl-esri#installation).
Once it's published:

```sh
npm install maplibre-gl-esri-renderers
```

The UMD build is also available from a CDN, as the global `maplibreGlEsriRenderers`:

```html
<script src="https://unpkg.com/maplibre-gl-esri-renderers/dist/maplibre-gl-esri-renderers.umd.cjs"></script>
```

## Usage

```ts
import maplibregl from 'maplibre-gl';
import { addStyleImages, layerToStyle, legend } from 'maplibre-gl-esri-renderers';

const layerUrl = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/WorldTimeZones/MapServer/2';

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {},
    layers: [],
  },
  center: [10, 30],
  zoom: 2,
});

map.on('load', async () => {
  // returnAdvancedSymbols=true returns the ArcGIS Pro (CIM) symbols when the service has them.
  const layer = await fetch(`${layerUrl}?f=json&returnAdvancedSymbols=true`).then((response) => response.json());

  map.addSource('regions', {
    type: 'geojson',
    data: `${layerUrl}/query?where=1%3D1&outFields=*&outSR=4326&f=geojson`,
  });

  const { layers, images, warnings } = layerToStyle(layer, {
    source: 'regions',
    id: 'regions',
    // The demo glyph server only has Noto Sans.
    textFont: ({ weight }) => [weight === 'bold' ? 'Noto Sans Bold' : 'Noto Sans Regular'],
  });
  warnings.forEach((warning) => console.warn(warning));
  await addStyleImages(map, images);
  for (const styleLayer of layers) map.addLayer(styleLayer);

  const { title, items } = legend(layer);
  console.log(title, items);
});
```

The features must include the fields that the renderer and the labels use, so request them in
`outFields`. Labels are `symbol` layers and need a `glyphs` URL in the map style.

## Exports

| Export | Purpose |
|---|---|
| `layerToStyle(layer, options)` | Converts a layer resource, including its scale range and definition expression. |
| `drawingInfoToStyle(drawingInfo, options)` | Converts only a `drawingInfo` object. |
| `addStyleImages(map, images)` | Adds the patterns and icons that the style layers reference. |
| `esriHatchImage(id, style, color)` | The pattern image of an Esri hatch (`esriSFSBackwardDiagonal`, …) in an RGBA color, as the converted fills draw it, for a `fill-pattern` of your own. |
| `legend(layer, options?)` | Describes what the renderer draws, with SVG swatches: each class's primary symbol, or with `scale` the one it draws at that scale. |
| `swatchToSvg(swatch)` | Renders a legend swatch as a standalone SVG document. |
| `sqlToFilter(where)` | Converts an ArcGIS SQL `where` clause into a MapLibre filter. |
| `scaleToZoom(scale)` | Converts an ArcGIS scale denominator into a MapLibre zoom level. |
| `defaultTextFont` | The default mapping from an ArcGIS font to a `text-font` stack. |

## Documentation

- [Getting started](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/getting-started.md)
- [Renderers and symbols](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/renderers.md)
- [Labels](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/labels.md)
- [Legend](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/legend.md)
- [Warnings and approximations](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/warnings.md)
- [API reference](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/api.md)

## Compatibility

- MapLibre GL JS 4 or later (optional peer dependency; the package does not import it).
- Browsers with ES2022 support: Chrome and Edge 107, Firefox 104, Safari 16 or later.
- Node.js 20.19 or later for `layerToStyle`, `drawingInfoToStyle`, `legend` and the helpers.

## License

[MIT](./LICENSE)
