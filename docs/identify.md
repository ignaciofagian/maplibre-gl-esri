# Identify

Package: `maplibre-gl-esri-dynamic`.

`identify(url, options)` calls a MapServer's `identify` operation at a point and returns the
features found, with their geometries converted to GeoJSON.

![An identify result on the States layer, with the returned geometry outlined](./images/dynamic-identify.png)

## Usage

```ts
import maplibregl from 'maplibre-gl';
import { identify } from 'maplibre-gl-esri-dynamic';

const service = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/USA/MapServer';

map.on('click', async (event) => {
  const results = await identify(service, {
    lngLat: event.lngLat,
    map,
    layers: [2],
    tolerance: 5,
    returnGeometry: true,
  });
  for (const { layerName, value, attributes } of results) {
    console.log(`${layerName}: ${value}`, attributes);
  }
});
```

The map's extent and canvas size are sent with the request, so the server can convert the
tolerance, given in CSS pixels, into map units at the current zoom.

## Options

| Option | Type | Default | Description |
|---|---|---|---|
| `lngLat` | `{ lng: number; lat: number }` | Required | The location, for example a click event's `lngLat`. |
| `map` | `IdentifyMap` | Required | The map, for its extent and size. Any MapLibre GL JS map from version 4. |
| `layers` | `readonly number[]` | Every layer that `layerOption` selects | Layer ids to search. An empty array returns `[]` without a request. |
| `layerOption` | `'all' \| 'visible' \| 'top'` | `'all'` | `all`: every listed layer, drawn or not. `visible`: only the layers the service draws by default at this scale. `top`: only the topmost layer with a result. |
| `tolerance` | `number` | `3` | Search radius, in CSS pixels. |
| `returnGeometry` | `boolean` | `false` | Return the geometries, converted to GeoJSON. |
| `signal` | `AbortSignal` | | Cancels the request. |
| `layerDefs` | `Record<number, string>` | | A `where` clause per layer id, so that only matching features are identified. |
| `time` | `TimeValue` | | An instant or an extent, for time-aware layers. |
| `token` | `string` | | For secured services. |
| `params` | `Record<string, string \| number \| boolean>` | | Any other parameter of the operation, for example `maxAllowableOffset` to generalize geometries. These override the parameters the package sets. |

Use the same `layers`, `layerDefs` and `time` as the displayed map, so that identify finds what the
user sees.

## Results

Each `IdentifyResult` has:

| Field | Type | Description |
|---|---|---|
| `layerId` | `number` | The id of the layer the feature belongs to. |
| `layerName` | `string` | The name of that layer. |
| `displayFieldName` | `string` | The field the service uses to name features. |
| `value` | `string` | The value of that field for this feature. |
| `attributes` | `Record<string, unknown>` | The feature's attributes, keyed by field alias, with values formatted as text by the server. |
| `geometry` | `GeoJSONGeometry \| null` | The geometry in WGS84 (longitude, latitude), or `null` when `returnGeometry` is false or the geometry is empty or unsupported. |

## Highlighting results

The geometries are standard GeoJSON and can be added to a GeoJSON source directly:

```ts
map.addSource('identified', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
map.addLayer({ id: 'identified', type: 'line', source: 'identified', paint: { 'line-color': '#00e5ff', 'line-width': 3 } });

map.on('click', async (event) => {
  const results = await identify(service, { lngLat: event.lngLat, map, layers: [2], returnGeometry: true });
  map.getSource<maplibregl.GeoJSONSource>('identified')?.setData({
    type: 'FeatureCollection',
    features: results.flatMap(({ geometry, attributes }) =>
      geometry ? [{ type: 'Feature' as const, geometry, properties: attributes }] : [],
    ),
  });
});
```

## Cancelling previous requests

When the user clicks repeatedly, cancel the previous request so that a slow answer does not
overwrite a newer one:

```ts
let pending: AbortController | undefined;

map.on('click', async (event) => {
  pending?.abort();
  pending = new AbortController();
  const signal = pending.signal;
  try {
    const results = await identify(service, { lngLat: event.lngLat, map, layers: [2], signal });
    console.log(results);
  } catch (error) {
    if (!signal.aborted) console.error(error);
  }
});
```

## Errors

- When the server answers with an error object, `identify` throws an `ArcGISError` with the
  server's `code`, `message` and `details`. Codes 498 and 499 mean an invalid or missing token.
- When the HTTP status is not successful, it throws an `Error` that names the operation without its
  query string, so tokens do not appear in logs.
- A cancelled request rejects with the `AbortError` of `fetch`.

## Geometry conversion

The conversion is also available on its own, as `esriToGeoJSON(geometry)`:

| Esri JSON | GeoJSON |
|---|---|
| Point (`x`, `y`, optional `z`) | `Point` |
| Multipoint (`points`) | `MultiPoint` |
| Polyline (`paths`) | `LineString` for one path, `MultiLineString` otherwise |
| Polygon (`rings`) | `Polygon` for one outer ring, `MultiPolygon` otherwise |
| Curves (`curvePaths`, `curveRings`) and envelopes | `null` |

Polygon rings are oriented as RFC 7946 requires, and each hole is assigned to the smallest outer
ring that contains it, regardless of the order of the rings in the input. Z values are kept when
the geometry has `hasZ`. Coordinates are not reprojected, so the geometry must already be in WGS84;
`identify` requests it in that spatial reference (`sr=4326`).

## Related

- [Dynamic services](./dynamic-services.md)
- [API reference](./api.md#identifyurl-options)
