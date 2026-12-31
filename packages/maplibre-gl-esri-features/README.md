# maplibre-gl-esri-features

Loads the features of ArcGIS FeatureServer and MapServer layers into a
[MapLibre GL JS](https://maplibre.org) GeoJSON source, for the part of the map in view.

The view is covered with Web Mercator tiles of a zoom tier, which are queried in parallel, nearest
to the center first, and cancelled when they leave the view. An animated move starts loading as
it slows to a stop, without querying the views it only passes through. Each tile is requested as quantized
PBF, snapped to one pixel of the tier and simplified to the same pixel on the client, with a
GeoJSON fallback for layers that do not support PBF. Tiles are cached per tier, each object id is
shown once, and the previous tier stays on screen until the new one covers the view. The package
has no runtime dependencies.

The package loads features only. To draw them with the symbology that the layer publishes, combine
it with [`maplibre-gl-esri-renderers`](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/packages/maplibre-gl-esri-renderers).

![The counties of the Census sample MapServer, loaded by tiles and drawn with the layer's renderer](https://raw.githubusercontent.com/ignaciofagian/maplibre-gl-esri/main/docs/images/features-counties.png)

## Installation

The package isn't on npm yet. For now, [build it from the repository](https://github.com/ignaciofagian/maplibre-gl-esri#installation).
Once it's published:

```sh
npm install maplibre-gl-esri-features
```

The UMD build is also available from a CDN, as the global `maplibreGlEsriFeatures`:

```html
<script src="https://unpkg.com/maplibre-gl-esri-features/dist/maplibre-gl-esri-features.umd.cjs"></script>
```

## Usage

```ts
import maplibregl from 'maplibre-gl';
import { FeatureLayerSource } from 'maplibre-gl-esri-features';

const layerUrl = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/Census/MapServer/2';

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://demotiles.maplibre.org/style.json',
  center: [-96, 38],
  zoom: 4,
});

map.on('load', () => {
  // addTo adds an empty GeoJSON source when the map has none with this id.
  const counties = new FeatureLayerSource(layerUrl, {
    outFields: ['NAME', 'STATE_NAME'],
    onLoad: ({ tiles, features, ms }) => console.log(`${features} features from ${tiles} tiles in ${ms} ms`),
  }).addTo(map, 'counties');

  map.addLayer({ id: 'counties', type: 'fill', source: 'counties', paint: { 'fill-color': '#088', 'fill-opacity': 0.4 } });
});
```

Each feature's `id` is its object id. Request in `outFields` the fields that the style layers use;
by default only the object id is returned.

To change the query, call `setOptions`; it clears the cache and loads the view again:

```ts
counties.setOptions({ where: "STATE_NAME = 'Ohio'" });
```

### Requests

Requests are made by the source itself, not by MapLibre, so the map's `transformRequest` does not
apply to them. Pass the same function as `transformRequest` to add a token, headers or cookies to
every request (the layer's description and each query):

```ts
const secured = new FeatureLayerSource(layerUrl, {
  transformRequest: (url) => ({ url, credentials: 'include' }),
});
```

A GET receives its URL with the query. Long queries go as POST: then it receives the URL without
the query, which is sent in the body; a URL it returns with a query of its own keeps it.

## Exports

| Export | Purpose |
|---|---|
| `FeatureLayerSource` | Fills a GeoJSON source with the features of a layer in view, by tiles, with a cache per tier. |
| `tierForZoom(zoom, options?)` | The tier that a map zoom level queries. |
| `decodeFeatureCollection(bytes)` | Decodes an `f=pbf` query response. |
| `featuresToGeoJSON(result, options?)` | Converts a decoded response into GeoJSON features in WGS84, optionally simplified. |
| `ArcGISError` | The error reported when ArcGIS Server answers with an error object. |
| `FeatureRequest`, `TransformRequest` | Types of the `transformRequest` option; MapLibre's `RequestParameters` fits `FeatureRequest`. |

## Documentation

- [Getting started](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/getting-started.md)
- [Feature layers](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/feature-layers.md)
- [API reference](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/docs/api.md)

## Compatibility

- MapLibre GL JS 4 or later (optional peer dependency; the package does not import it).
- Browsers with ES2022 support: Chrome and Edge 107, Firefox 104, Safari 16 or later.
- Node.js 20.19 or later for `decodeFeatureCollection`, `featuresToGeoJSON` and `tierForZoom`.
- ArcGIS Server and ArcGIS Online layers that support `query`; PBF where the layer lists it in
  `supportedQueryFormats`.

## License

[MIT](./LICENSE)
