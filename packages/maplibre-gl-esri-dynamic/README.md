# maplibre-gl-esri-dynamic

Displays ArcGIS MapServer dynamic services in [MapLibre GL JS](https://maplibre.org) and identifies
the features under a point.

The server draws the map through its `export` operation, either as raster tiles or as a single
image for the current view. The `identify` operation returns the features at a location, with
their geometries converted to GeoJSON. Images are requested at the screen's pixel ratio, with the
DPI scaled to match, so symbols and labels keep their size and stay sharp on HiDPI displays. The
single image snaps to the map's pixel grid, so it is not resampled off by a fraction of a pixel. The
package has no runtime dependencies.

![The USA sample MapServer drawn as one image per view](https://raw.githubusercontent.com/ignaciofagian/maplibre-gl-esri/main/docs/images/dynamic-usa-image.png)

## Installation

The package isn't on npm yet. For now, [build it from the repository](https://github.com/ignaciofagian/maplibre-gl-esri#installation).
Once it's published:

```sh
npm install maplibre-gl-esri-dynamic
```

The UMD build is also available from a CDN, as the global `maplibreGlEsriDynamic`:

```html
<script src="https://unpkg.com/maplibre-gl-esri-dynamic/dist/maplibre-gl-esri-dynamic.umd.cjs"></script>
```

## Usage

```ts
import maplibregl from 'maplibre-gl';
import { DynamicMapLayer, identify } from 'maplibre-gl-esri-dynamic';

const service = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/USA/MapServer';

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://demotiles.maplibre.org/style.json',
  center: [-96, 38],
  zoom: 4,
});

// One image for the whole view, requested when the map stops moving.
const usa = new DynamicMapLayer('usa', service, { layers: [2, 3], opacity: 0.8 });
map.on('load', () => usa.addTo(map));

map.on('click', async (event) => {
  const results = await identify(service, { lngLat: event.lngLat, map, layers: [2], returnGeometry: true });
  for (const { layerName, value, geometry } of results) console.log(layerName, value, geometry);
});
```

To draw the service as raster tiles instead, add a source:

```ts
import { dynamicMapSource } from 'maplibre-gl-esri-dynamic';

map.addSource('usa-tiles', dynamicMapSource(service, { layers: [2, 3] }));
map.addLayer({ id: 'usa-tiles', type: 'raster', source: 'usa-tiles' });
```

Image requests are made by the layer itself, not by MapLibre, so the map's `transformRequest` does not
apply to them. Pass the same function as `transformRequest` to add a token or send cookies:

```ts
const secured = new DynamicMapLayer('secured', service, {
  transformRequest: (url) => ({ url, credentials: 'include' }),
});
```

Requests whose URL passes 2000 characters, such as long `layerDefs`, are sent as a POST of the same
parameters, since servers and proxies refuse long query strings.

Some services draw symbols at other sizes when the DPI changes. To request what most web map
libraries do (images in CSS pixels at 96 DPI, whatever the screen), pass `pixelRatio: 1`:

```ts
const sameAsCss = new DynamicMapLayer('usa', service, { pixelRatio: 1 });
```

## Exports

| Export | Purpose |
|---|---|
| `dynamicMapSource(url, options?)` | A raster source specification whose tiles come from the `export` operation. |
| `DynamicMapLayer` | One `export` image per view, with debouncing and cancellation of stale requests. |
| `identify(url, options)` | The features at a point, with GeoJSON geometries. |
| `esriToGeoJSON(geometry)` | Converts an Esri JSON geometry into a GeoJSON geometry. |
| `ArcGISError` | The error thrown when ArcGIS Server answers with an error object. |

## Documentation

- [Getting started](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/getting-started.md)
- [Dynamic services](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/dynamic-services.md)
- [Identify](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/identify.md)
- [API reference](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/api.md)

## Compatibility

- MapLibre GL JS 4 or later (optional peer dependency; the package does not import it).
- Browsers with ES2022 support: Chrome and Edge 107, Firefox 104, Safari 16 or later.
- Node.js 20.19 or later for `identify` and `esriToGeoJSON`.

## License

[MIT](./LICENSE)
