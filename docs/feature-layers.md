# Feature layers

Package: `maplibre-gl-esri-features`.

`FeatureLayerSource` loads the features of an ArcGIS FeatureServer or MapServer layer into a
MapLibre GeoJSON source, for the part of the map in view. It queries the layer by tiles, caches
the answers per zoom tier, and updates the source as the map moves. This guide describes how the
loader queries the server, what it keeps in memory, and how to configure it.

![The counties of the Census sample MapServer, loaded by tiles and drawn with the layer's renderer](./images/features-counties.png)

## Usage

```ts
import { FeatureLayerSource } from 'maplibre-gl-esri-features';

const layerUrl = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/Census/MapServer/2';

map.on('load', () => {
  const counties = new FeatureLayerSource(layerUrl, { outFields: ['NAME', 'STATE_NAME'] }).addTo(map, 'counties');
  map.addLayer({ id: 'counties', type: 'fill', source: 'counties', paint: { 'fill-color': '#088', 'fill-opacity': 0.4 } });
});
```

`url` is a layer, such as `.../FeatureServer/0` or `.../MapServer/2`; trailing slashes are ignored.
`addTo(map, sourceId)` fills the GeoJSON source `sourceId`, and adds an empty one when the map has
no source with that id, so the style layers can be added before or after it. Call it once the style
has loaded. The loader first reads the layer's description (`<layer>?f=json`), unless it is passed
in the `layerInfo` option, then loads the view and loads it again after every `moveend`. During an
animated move (`easeTo`, `flyTo`, a wheel zoom) it starts loading as the move slows to a stop, a
moment before `moveend`; the views the move only passes through are not queried, since the server
would spend that time on tiles that end up cancelled.

Each feature's `id` is its object id, and its `properties` hold the object id and the fields
requested in `outFields`. By default no other field is returned.

## Tiers and tiles

The loader does not query the view's extent directly. It covers the view with Web Mercator tiles
and queries each tile separately:

- The **tier** is the map zoom rounded down, within `minZoom` and `maxZoom` (0 and 16 by default).
  The tier sets the level of detail: geometries are generalized to one CSS pixel at that zoom.
  Above `maxZoom` the tiles of `maxZoom` are reused, since the detail no longer changes visibly.
- The **tiles** of a tier are those of the Web Mercator grid, `tileSize` CSS pixels on a side (512
  by default, the size of a MapLibre zoom level). A `tileSize` of 256 queries one grid level deeper,
  which produces more, smaller queries.
- The tiles that cover the view are queued nearest to the center first, so the center of the map
  fills in first. Tiles that leave the view before they load are cancelled with an `AbortSignal`.

Querying by tiles has two advantages over a single query per view. The queries run in parallel and
each returns a bounded number of features, and a tile that has been loaded is reused when the map
pans back over it.

`tierForZoom(zoom, options)` returns the tier that a zoom level queries, with the same `minZoom`
and `maxZoom` options.

## PBF and the GeoJSON fallback

With `format: 'auto'` (the default) the loader requests `f=pbf` when the layer lists `PBF` in its
`supportedQueryFormats` and does not set `supportsCoordinatesQuantization` to `false`. Otherwise it
requests `f=geojson`.

| | PBF | GeoJSON |
|---|---|---|
| Request | `f=pbf`, `outSR=3857`, `quantizationParameters` in view mode, with a tolerance of one pixel of the tier. | `f=geojson`, `outSR=4326`, `maxAllowableOffset` of one pixel of the tier, `geometryPrecision=7`. |
| Response | Esri's `FeatureCollectionPBuffer`: integer coordinates, delta encoded. | GeoJSON in WGS84. |
| Generalization | The server snaps coordinates to the pixel grid; the client then simplifies lines and rings with Douglas–Peucker to the same pixel. | The server generalizes with `maxAllowableOffset`. |

PBF answers are several times smaller than GeoJSON, and client-side simplification spares the
server the cost of `maxAllowableOffset`. The decoder is built into the package and is written from
Esri's published `FeatureCollection.proto`, without generated code.

When a PBF query fails, for example on a server whose PBF support is incomplete, the loader repeats
it as GeoJSON and uses GeoJSON for the rest of the layer's queries. Cancelled requests and token
errors (codes 498 and 499) do not trigger the fallback, since GeoJSON would fail in the same way.
`format: 'pbf'` or `format: 'geojson'` forces one format; a forced `pbf` never falls back.

The decoder is exported, for use outside the loader:

```ts
import { decodeFeatureCollection, featuresToGeoJSON } from 'maplibre-gl-esri-features';

const bytes = new Uint8Array(await (await fetch(`${layerUrl}/query?where=1%3D1&outFields=NAME&outSR=3857&f=pbf`)).arrayBuffer());
const features = featuresToGeoJSON(decodeFeatureCollection(bytes));
```

`featuresToGeoJSON` converts Web Mercator coordinates to longitude and latitude; coordinates in
other spatial references are returned as they are, so request `outSR=3857` or `outSR=4326`. Its
`tolerance` option, in units of the spatial reference, simplifies lines and rings.

Rings are oriented as RFC 7946 requires, and each hole is assigned to the smallest outer ring that
contains it, whatever the order in which the server returns the rings.

## Pagination

When the layer supports pagination (`advancedQueryCapabilities.supportsPagination`), each tile is
queried in pages of `pageSize` records (the layer's `maxRecordCount` by default), ordered by object
id. The next page is requested while the server answers with `exceededTransferLimit`. A layer that
does not support pagination is queried once per tile, and a tile with more features than the
server's limit is truncated.

Queries whose URL would exceed 2,000 characters, for example with a long `where` clause, are sent
as `POST`.

## The cache

Loaded tiles are kept in a cache keyed by tier and tile:

- **One copy per object id.** A feature that spans several tiles is returned by each of them. The
  source receives it once, and when several tiers have it, the copy from the finest tier wins.
  Features without an object id are all kept.
- **No empty map between tiers.** When the tier changes, the tiles of the previous tier that
  intersect the view stay in the source until the new tier covers the whole view. Cached tiles one
  tile beyond the view are also kept in the source, so short pans do not remove features at the
  edges.
- **A bound on memory.** `maxFeatures` (250,000 by default) is the number of features the cache
  holds, counted once per tile that returned them. Beyond it, the least recently used tiles are
  removed. Tiles that are in the source are never removed.

The source is updated at most once every `throttle` milliseconds (250 by default) while tiles
arrive. When MapLibre's GeoJSON source provides `updateData` and the change is small compared to
the data, the update is sent as a diff by feature id; otherwise the data is replaced with
`setData`.

## Concurrency and cancellation

At most `concurrency` tile queries (8 by default) run at a time; the others wait in the queue. Each
time the map stops moving, queued and running tiles that are no longer in view are cancelled, and
the missing tiles of the new view are queued. A cancelled request is not reported as an error.

Browsers limit the number of simultaneous connections to one host over HTTP/1.1, usually to six.
Values above that only help with servers that use HTTP/2.

To stop the loader, call `remove()`, or abort the `signal` passed in the options. Both cancel the
pending requests, stop following the map and empty the source. The source and the style layers
that use it stay on the map. The instance can be added again with `addTo`.

## Filtering and changing the query

The query options are sent with every tile:

| Option | Description |
|---|---|
| `where` | A SQL `where` clause, applied as a layer definition. Default `1=1`. |
| `outFields` | Fields to return besides the object id, or `'*'` for all. Default: none. |
| `timeExtent` | For time-aware layers: an instant (epoch milliseconds or a `Date`), or `[start, end]` with `null` for an open end. |
| `token` | Sent as the `token` parameter, also on the request for the layer's description. |
| `params` | Any other query parameter, such as `gdbVersion`. These override the parameters the loader sets. |

`setOptions(options)` merges new query options into the current ones, clears the cache and loads
the view again. `refresh()` does the same without changing the options, for data that changed on
the server:

```ts
counties.setOptions({ where: "STATE_NAME = 'Ohio'" });
counties.setOptions({ token: newToken });
counties.refresh();
```

Errors thrown by the loader name the operation without its query string, so tokens do not end up in
logs. An error answer from the server becomes an `ArcGISError`, whose `code` is 498 for an invalid
token and 499 for a missing one.

## Loading state and statistics

| Option | Called |
|---|---|
| `onLoading()` | When the loader starts loading tiles for the view. |
| `onLoad(stats)` | When every tile of the view has loaded or failed and the source has been updated. |
| `onError(error)` | For each failed request. Default `console.error`. Cancelled requests are not failures. |

The `loading` property is `true` while tiles of the view, or the layer's description, are loading.

`onLoad` receives a `LoadStats` object, measured from the first tile requested to the last:

| Property | Description |
|---|---|
| `tier` | The tier that was loaded. |
| `tiles` | The number of tiles that cover the view. |
| `loaded` | Tiles fetched from the server. |
| `cached` | Tiles of the view that were already in the cache. |
| `failed` | Tiles whose query failed. |
| `requests` | Query requests, pages included. |
| `bytes` | The size of the responses. |
| `features` | Features in the source after the load. |
| `ms` | Elapsed milliseconds. |

```ts
const loader = new FeatureLayerSource(layerUrl, {
  onLoading: () => spinner.show(),
  onLoad: ({ tiles, cached, features, ms }) => {
    spinner.hide();
    console.log(`${features} features, ${tiles} tiles (${cached} cached) in ${ms} ms`);
  },
  onError: (error) => console.warn(error),
}).addTo(map, 'counties');
```

## Styling with maplibre-gl-esri-renderers

The loader only fills a source. To draw the features with the symbology the layer publishes,
convert its renderer with [`maplibre-gl-esri-renderers`](./renderers.md). Both packages read the
same layer description, so fetch it once and pass it to both. The loader needs only the fields that
the renderer and the labels use:

```ts
import { addStyleImages, layerToStyle } from 'maplibre-gl-esri-renderers';
import { FeatureLayerSource } from 'maplibre-gl-esri-features';

map.on('load', async () => {
  const info = await fetch(`${layerUrl}?f=json&returnAdvancedSymbols=true`).then((response) => response.json());

  map.addSource('counties', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const { layers, images, warnings } = layerToStyle(info, { source: 'counties', id: 'counties', labels: false });
  warnings.forEach((warning) => console.warn(warning));
  await addStyleImages(map, images);
  for (const styleLayer of layers) map.addLayer(styleLayer);

  const { field1, field2, field3 } = info.drawingInfo.renderer;
  const outFields = [field1, field2, field3].filter((field): field is string => typeof field === 'string');
  new FeatureLayerSource(layerUrl, { layerInfo: info, outFields }).addTo(map, 'counties');
});
```

`layerToStyle` applies the layer's scale range and definition expression to the style layers. The
loader does not apply the definition expression to its queries; pass it as `where` to avoid loading
features that the style hides. For renderers that read other fields (an Arcade `valueExpression`,
normalization fields, visual variables, label expressions), add those fields to `outFields`, or
use `'*'`.

## Limitations

| Case | Behavior |
|---|---|
| Pitched views | The view is read with `getBounds()`, which for a pitched map extends toward the horizon. All of that extent is queried at the tier of the map's zoom, so distant areas are loaded with more detail and more tiles than they need. Keep the pitch low, or limit it with `maxPitch`. |
| Rotated views | `getBounds()` returns the bounding box of the rotated view, so tiles in the corners of that box are loaded although they are not visible. |
| Views across the antimeridian | The extent is clamped to longitudes -180 to 180, so the part beyond the antimeridian is not loaded. |
| Curves (`curveGeometry` in PBF) | Features that only have curves are dropped. Servers densify curves by default (`returnTrueCurves=false`). |
| Server-side tile queries (`resultType=tile`, `maxRecordCountFactor`) | Not set by the loader. Pass them in `params` where the server supports them. |
| Features smaller than a pixel of the tier | The server drops them when it quantizes; they appear from the tier at which they are a pixel wide. |
| Projections | Queries are made in Web Mercator. GeoJSON answers are in WGS84; PBF answers in another spatial reference are passed through without reprojection. |

## Related

- [Renderers and symbols](./renderers.md)
- [API reference](./api.md#maplibre-gl-esri-features)
