# API reference

This reference lists every export of the packages, as defined in each package's `src/index.ts`.
All functions are synchronous unless their return type is a `Promise`. No package imports
MapLibre: where a map is expected, the parameter type describes only the methods the package
calls, and any MapLibre GL JS map from version 4 satisfies it.

- [maplibre-gl-esri-renderers](#maplibre-gl-esri-renderers)
- [maplibre-gl-esri-dynamic](#maplibre-gl-esri-dynamic)
- [maplibre-gl-esri-features](#maplibre-gl-esri-features)

## maplibre-gl-esri-renderers

```ts
import {
  layerToStyle,
  drawingInfoToStyle,
  addStyleImages,
  legend,
  swatchToSvg,
  sqlToFilter,
  scaleToZoom,
  defaultTextFont,
} from 'maplibre-gl-esri-renderers';
```

### `layerToStyle(layer, options)`

```ts
function layerToStyle(layer: EsriLayerInfo, options: StyleOptions): EsriStyle;
```

Converts a layer resource (`<MapServer|FeatureServer>/<layer>?f=json`). In addition to the
`drawingInfo`, it applies the layer's `minScale` and `maxScale` as `minzoom` and `maxzoom`, and its
`definitionExpression` as a `filter`, on every returned layer. A definition expression that cannot
be converted is not applied and is reported in `warnings`.

### `drawingInfoToStyle(drawingInfo, options)`

```ts
function drawingInfoToStyle(drawingInfo: EsriDrawingInfo, options: StyleOptions): EsriStyle;
```

Converts only a `drawingInfo` object: renderer, transparency and labels. Use it when the scale
range and filter are managed elsewhere.

### `StyleOptions`

| Property | Type | Required | Description |
|---|---|---|---|
| `source` | `string` | Yes | The id of the MapLibre source that holds the features. |
| `sourceLayer` | `string` | No | The source layer, for a vector tile source. |
| `id` | `string` | Yes | Prefix for the ids of the returned layers and images. Use a distinct value per converted layer. |
| `labels` | `boolean` | No | Convert the label classes. Default `true`. |
| `textFont` | `TextFontResolver` | No | Maps an ArcGIS font to a `text-font` stack. Default `defaultTextFont`. |

### `EsriStyle`

| Property | Type | Description |
|---|---|---|
| `layers` | `LayerSpecification[]` | MapLibre style layers in drawing order: renderer layers (fills, patterns, lines, markers), then labels. |
| `images` | `StyleImage[]` | The images the layers reference. Add them before the layers, with `addStyleImages`. |
| `warnings` | `string[]` | What was approximated or left out, one sentence each. See [Warnings](./warnings.md). |

`LayerSpecification` is the type of `@maplibre/maplibre-gl-style-spec`.

### `addStyleImages(map, images)`

```ts
function addStyleImages(map: ImageTarget, images: StyleImage[]): Promise<void>;
```

Adds the images to the map. Pixel images are added immediately; pictures are loaded with
`map.loadImage` and added at the pixel ratio that displays them at their CSS size. Images that the
map already has (by id) are left untouched, so calling it twice is safe. The promise rejects if a
picture fails to load.

### `ImageTarget`

The part of a MapLibre map that `addStyleImages` uses:

```ts
interface ImageTarget {
  hasImage(id: string): boolean;
  addImage(
    id: string,
    image: { width: number; height: number; data: Uint8Array | Uint8ClampedArray } | HTMLImageElement | ImageBitmap,
    options?: { pixelRatio?: number },
  ): unknown;
  loadImage(url: string): Promise<{ data: HTMLImageElement | ImageBitmap }>;
}
```

### `StyleImage`

```ts
type StyleImage =
  | { id: string; kind: 'pixels'; width: number; height: number; data: Uint8Array; pixelRatio: number }
  | { id: string; kind: 'url'; url: string; width?: number; height?: number };
```

A `pixels` image holds RGBA data. A `url` image is a picture to load, displayed `width` or `height`
CSS pixels wide or high, or at its own size when neither is set.

### `legend(layer, options?)`

```ts
function legend(layer: EsriLayerInfo | EsriDrawingInfo, options?: LegendOptions): Legend;
```

Describes what the layer's renderer draws. See [Legend](./legend.md) for a full description.

### `LegendOptions`

| Property | Type | Default | Description |
|---|---|---|---|
| `geometry` | `LegendGeometry` | The layer's `geometryType`, otherwise inferred per symbol | Swatch shape: `'point'`, `'line'` or `'polygon'`. |
| `size` | `number` | `20` | Swatch width and height in CSS pixels. |
| `maxSize` | `number` | `48` | Largest swatch side; larger markers are scaled down. |
| `scale` | `number` | | A scale denominator: each class shows the symbol it draws at that scale, and classes that draw nothing there are left out. By default, each class's primary symbol. |
| `text` | `Partial<LegendText>` | | Words the legend writes itself. |

### `LegendText`

| Property | Type | Default | Description |
|---|---|---|---|
| `other` | `string` | `'Other'` | Label of the default symbol when the renderer has no `defaultLabel`. |
| `high` | `string` | `'High'` | Upper end of a heatmap ramp. |
| `low` | `string` | `'Low'` | Lower end of a heatmap ramp. |

### `Legend`

| Property | Type | Description |
|---|---|---|
| `title` | `string \| undefined` | The renderer's `legendOptions.title`, otherwise its field names. |
| `items` | `LegendItem[]` | In renderer order; the default symbol after the classes, then the visual variables. |
| `warnings` | `string[]` | What was approximated or left out. |

### `LegendItem`

```ts
type LegendItem = LegendEntry | LegendGroup | LegendRamp | LegendSizes;
```

`LegendEntry` (`kind: 'entry'`):

| Property | Type | Description |
|---|---|---|
| `label` | `string` | The class label, otherwise its value or range. |
| `values` | `string[]` | Unique value classes: the values, with multiple fields joined by the renderer's delimiter. |
| `range` | `{ min: number \| null; max: number }` | Class breaks: the range, minimum excluded. |
| `value` | `number` | Size visual variables: the data value drawn at this size. |
| `default` | `boolean` | `true` for the renderer's default symbol. |
| `swatch` | `Swatch` | The swatch as shapes. |
| `svg` | `string` | The swatch as a standalone SVG document. |

`LegendGroup` (`kind: 'group'`): `heading: string` and `entries: LegendEntry[]`.

`LegendRamp` (`kind: 'ramp'`):

| Property | Type | Description |
|---|---|---|
| `variable` | `'color' \| 'opacity' \| 'heatmap'` | What the ramp shows. |
| `title` | `string \| undefined` | The visual variable's legend title or field. |
| `stops` | `LegendRampStop[]` | Highest value first. |
| `width`, `height` | `number` | Size of the ramp in CSS pixels. |
| `svg` | `string` | The ramp as a standalone SVG document. |

`LegendRampStop`: `value: number`, `label: string`, `color: string` (CSS color), `opacity: number`,
and `offset: number` (position along the ramp, 0 at the top).

`LegendSizes` (`kind: 'size'`): `title?: string` and `entries: LegendEntry[]`, largest first.

### `Swatch` and `swatchToSvg(swatch)`

```ts
function swatchToSvg(swatch: Swatch): string;

interface Swatch {
  width: number;
  height: number;
  shapes: SwatchShape[]; // bottom shape first
}

type SwatchShape =
  | { type: 'rect'; x: number; y: number; width: number; height: number; fill?: SwatchPaint; stroke?: SwatchStroke }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: SwatchStroke }
  | { type: 'circle'; cx: number; cy: number; r: number; fill: string; stroke?: SwatchStroke }
  | { type: 'image'; cx: number; cy: number; width: number; height: number; rotate: number; image: StyleImage }
  | { type: 'text'; x: number; y: number; text: string; color: string; size: number };

type SwatchPaint = { type: 'color'; color: string } | { type: 'pattern'; image: StyleImage };

interface SwatchStroke {
  color: string;
  width: number;
  dash?: number[]; // dash and gap lengths in CSS pixels
  cap: 'butt' | 'round' | 'square';
  join: 'bevel' | 'round' | 'miter';
}
```

Coordinates are CSS pixels with the y axis pointing down. Images are centered on `(cx, cy)` and
rotated clockwise by `rotate` degrees. `swatchToSvg` renders a swatch as a standalone SVG
document, embedding pixel images as PNG data URLs.

### `sqlToFilter(where)`

```ts
function sqlToFilter(where: string): FilterSpecification;
```

Converts an ArcGIS SQL `where` clause into a MapLibre filter expression. Supports comparisons
(`=`, `<>`, `!=`, `<`, `<=`, `>`, `>=`), `AND`, `OR`, `NOT`, `IN`, `BETWEEN`, `IS [NOT] NULL`, `LIKE` with
`%` at the start or end, and `UPPER` and `LOWER`. Throws an `Error` on anything else.

### `scaleToZoom(scale)`

```ts
function scaleToZoom(scale: number): number;
```

The MapLibre zoom level at which the map shows the given ArcGIS scale denominator, rounded to two
decimals. For example, `scaleToZoom(591657527.591555)` is `-1` and `scaleToZoom(4513.988705)` is
`16`, because MapLibre's zoom levels use 512 pixel tiles.

### `defaultTextFont`, `TextFontResolver` and `FontSpec`

```ts
type TextFontResolver = (font: FontSpec) => string[];

interface FontSpec {
  family: string;
  weight: 'normal' | 'bold';
  style: 'normal' | 'italic';
}

const defaultTextFont: TextFontResolver;
```

`defaultTextFont` returns `["<family> <Regular|Bold|Italic|Bold Italic>"]`, for example
`["Arial Bold"]`. See [Labels](./labels.md#fonts-and-glyphs).

### ArcGIS and CIM types

The package exports TypeScript types for the parts of the ArcGIS REST and CIM formats that it reads.
They describe input only, and accept the JSON returned by ArcGIS Server.

| Type | Description |
|---|---|
| `EsriLayerInfo` | The parts of a layer resource the conversion reads: `drawingInfo`, `minScale`, `maxScale`, `definitionExpression`, `geometryType`. |
| `EsriDrawingInfo` | `renderer`, `transparency`, `labelingInfo`, `showLabels`. |
| `EsriRenderer` | `SimpleRenderer \| UniqueValueRenderer \| ClassBreaksRenderer \| HeatmapRenderer \| OtherRenderer`. |
| `UniqueValueInfo`, `UniqueValueClass`, `ClassBreakInfo` | Renderer classes. |
| `ClassSymbols` | A class's `symbol` and its `alternateSymbols`, the CIM symbols it switches to at other scales. |
| `VisualVariable` | `ColorInfo \| OpacityInfo \| SizeInfo \| RotationInfo`, with `VisualVariableStop`. |
| `EsriLegendOptions` | A renderer's or visual variable's `legendOptions`. |
| `LabelClass` | One entry of `labelingInfo`. |
| `RendererSymbol` | `EsriSymbol \| CIMSymbolReference`. |
| `EsriSymbol` | `SimpleLineSymbol \| SimpleFillSymbol \| PictureFillSymbol \| SimpleMarkerSymbol \| PictureMarkerSymbol \| TextSymbol`. |
| `EsriColor`, `EsriFont` | Colors as `[r, g, b, a]` (0 to 255) and fonts of Esri symbols. |
| `CIMSymbolReference`, `CIMSymbol`, `CIMTextSymbol`, `CIMSymbolLayer` | CIM symbols and their layers. A `CIMSymbolReference` may carry the `minScale` and `maxScale` it draws between. |
| `CIMColor`, `CIMGeometry`, `CIMCurve`, `CIMMarkerGraphic`, `CIMMarkerPlacement`, `CIMGeometricEffect`, `CIMPrimitiveOverride` | CIM building blocks. |

## maplibre-gl-esri-dynamic

```ts
import { dynamicMapSource, DynamicMapLayer, identify, esriToGeoJSON, ArcGISError } from 'maplibre-gl-esri-dynamic';
```

### `dynamicMapSource(url, options?)`

```ts
function dynamicMapSource(url: string, options?: DynamicMapSourceOptions): DynamicMapSource;

interface DynamicMapSource {
  type: 'raster';
  tiles: string[];
  tileSize: number;
}
```

A raster source specification whose tile URL calls `<url>/export` with MapLibre's
`{bbox-epsg-3857}` placeholder. `url` is the MapServer URL; trailing slashes are ignored.

`DynamicMapSourceOptions` extends [`ExportOptions`](#exportoptions) with:

| Property | Type | Default | Description |
|---|---|---|---|
| `tileSize` | `256 \| 512` | `256` | Tile size in CSS pixels. 512 halves the number of requests. |

### `DynamicMapLayer`

```ts
class DynamicMapLayer {
  constructor(id: string, url: string, options?: DynamicMapLayerOptions);
  readonly id: string;
  addTo(map: LayerMap): this;
  setOptions(options: ExportOptions): this;
  remove(): void;
}
```

| Member | Description |
|---|---|
| `id` | The id of both the image source and the raster layer the instance adds. |
| `addTo(map)` | Adds the source and the layer, and requests the first image. Call it after the style has loaded. If the instance was already on a map, it is removed from it first. |
| `setOptions(options)` | Merges the options into the current ones and, when on a map, requests a new image immediately. |
| `remove()` | Cancels pending requests, releases the current image, and removes the layer and the source from the map. |

`DynamicMapLayerOptions` extends [`ExportOptions`](#exportoptions) with:

| Property | Type | Default | Description |
|---|---|---|---|
| `debounce` | `number` | `150` | Milliseconds the map must stay still before a new image is requested. |
| `maxImageSize` | `number` | `4096` | The largest image side the server draws. The pixel ratio is lowered to fit. |
| `opacity` | `number` | `1` | The raster layer's opacity. |
| `beforeId` | `string` | | The layer to insert the raster layer before. |
| `onError` | `(error: unknown) => void` | `console.error` | Receives failed requests. Cancelled requests are not failures. |

### `ExportOptions`

Extends [`ServiceOptions`](#serviceoptions) with:

| Property | Type | Default | Description |
|---|---|---|---|
| `layers` | `readonly number[]` | The service's default visibility | Layer ids to draw (`layers=show:...`). An empty array draws none. |
| `format` | `string` | `'png32'` | Image format. |
| `transparent` | `boolean` | `true` | Transparent background. |
| `dpi` | `number` | `96` | Dots per inch of one CSS pixel; requests multiply it by the pixel ratio. |
| `pixelRatio` | `number` | `devicePixelRatio` | Image pixels per CSS pixel. |

### `ServiceOptions`

Shared by every operation.

| Property | Type | Description |
|---|---|---|
| `layerDefs` | `Readonly<Record<number, string>>` | A `where` clause per layer id. |
| `time` | `TimeValue` | An instant or an extent, for time-aware layers. |
| `token` | `string` | Sent as the `token` parameter. |
| `params` | `Readonly<Record<string, ParamValue>>` | Any other parameter; overrides those the package sets. |

```ts
type TimeInstant = number | Date; // epoch milliseconds or a date
type TimeValue = TimeInstant | readonly [TimeInstant | null, TimeInstant | null]; // null: open end
type ParamValue = string | number | boolean;
```

### `identify(url, options)`

```ts
function identify(url: string, options: IdentifyOptions): Promise<IdentifyResult[]>;
```

Calls `<url>/identify` at a point. See [Identify](./identify.md).

`IdentifyOptions` extends [`ServiceOptions`](#serviceoptions) with:

| Property | Type | Default | Description |
|---|---|---|---|
| `lngLat` | `{ lng: number; lat: number }` | Required | The location. |
| `map` | `IdentifyMap` | Required | The map, for its extent and size. |
| `layers` | `readonly number[]` | Every layer `layerOption` selects | Layer ids to search. An empty array returns `[]` without a request. |
| `layerOption` | `'all' \| 'visible' \| 'top'` | `'all'` | Which layers to search. |
| `tolerance` | `number` | `3` | Search radius in CSS pixels. |
| `returnGeometry` | `boolean` | `false` | Return the geometries as GeoJSON. |
| `signal` | `AbortSignal` | | Cancels the request. |

`IdentifyResult`:

| Property | Type | Description |
|---|---|---|
| `layerId` | `number` | Layer id. |
| `layerName` | `string` | Layer name. |
| `displayFieldName` | `string` | The field the service names features by. |
| `value` | `string` | That field's value for this feature. |
| `attributes` | `Record<string, unknown>` | Keyed by field alias, values formatted as text by the server. |
| `geometry` | `GeoJSONGeometry \| null` | WGS84 GeoJSON, or `null`. |

### `esriToGeoJSON(geometry)`

```ts
function esriToGeoJSON(geometry: EsriGeometry | null | undefined): GeoJSONGeometry | null;
```

Converts an Esri JSON point, multipoint, polyline or polygon into GeoJSON. Returns `null` for
empty geometries, envelopes and curves. Coordinates are not reprojected. See
[Identify](./identify.md#geometry-conversion).

### `ArcGISError`

```ts
class ArcGISError extends Error {
  constructor(error: EsriError);
  readonly code: number;
  readonly details: string[];
}
```

Thrown (or passed to `onError`) when ArcGIS Server answers with an error object. The message is
`ArcGIS error <code>: <message>` and its `name` is `'ArcGISError'`. Codes 498 and 499 are an invalid and a missing token.

### Map types

Structural types for the parts of a MapLibre map the package uses:

| Type | Methods |
|---|---|
| `Bounds` | `getWest()`, `getSouth()`, `getEast()`, `getNorth()`. |
| `IdentifyMap` | `getBounds(): Bounds`, `getCanvas(): { clientWidth; clientHeight }`. |
| `LayerMap` | `getBounds`, `getZoom`, `addSource`, `getSource`, `removeSource`, `addLayer`, `getLayer`, `removeLayer`, `on('moveend')`, `off('moveend')`. |
| `ImageCoordinates` | Image corners, `[lng, lat]` each: top left, top right, bottom right, bottom left. |

### Geometry types

| Type | Description |
|---|---|
| `EsriGeometry` | `EsriPoint \| EsriMultipoint \| EsriPolyline \| EsriPolygon`, with `EsriPosition`. |
| `EsriIdentifyResponse`, `EsriIdentifyResult`, `EsriError` | Raw responses of the REST API. |
| `GeoJSONGeometry` | `GeoJSONPoint \| GeoJSONMultiPoint \| GeoJSONLineString \| GeoJSONMultiLineString \| GeoJSONPolygon \| GeoJSONMultiPolygon`, with `Position`. |

## maplibre-gl-esri-features

```ts
import { FeatureLayerSource, tierForZoom, decodeFeatureCollection, featuresToGeoJSON, ArcGISError } from 'maplibre-gl-esri-features';
```

### `FeatureLayerSource`

```ts
class FeatureLayerSource {
  constructor(url: string, options?: FeatureLayerSourceOptions);
  readonly url: string;
  get loading(): boolean;
  addTo(map: FeatureMap, sourceId: string): this;
  setOptions(options: QueryOptions): this;
  refresh(): void;
  remove(): void;
}
```

Fills a GeoJSON source with the features of a FeatureServer or MapServer layer in view. `url` is
the layer URL (`.../FeatureServer/0`, `.../MapServer/2`); trailing slashes are removed. See
[Feature layers](./feature-layers.md).

| Member | Description |
|---|---|
| `url` | The layer URL, without trailing slashes. |
| `loading` | `true` while tiles of the view, or the layer's description, are loading. |
| `addTo(map, sourceId)` | Fills the GeoJSON source `sourceId`, adding an empty one when the map has none, and loads the view now and after every `moveend`. Call it after the style has loaded. If the instance was already on a map, it is removed from it first. |
| `setOptions(options)` | Merges query options into the current ones, clears the cache and loads the view again. |
| `refresh()` | Clears the cache and loads the view again. |
| `remove()` | Cancels pending requests, stops following the map and empties the source. The source itself stays on the map. |

### `FeatureLayerSourceOptions`

Extends [`QueryOptions`](#queryoptions) and [`TierOptions`](#tieroptions) with:

| Property | Type | Default | Description |
|---|---|---|---|
| `layerInfo` | `LayerInfo` | Requested from `<url>?f=json` | The layer's description, when it is already available. |
| `format` | `QueryFormat \| 'auto'` | `'auto'` | `'auto'`: PBF when the layer lists it, otherwise GeoJSON; a failed PBF query falls back to GeoJSON. `'pbf'` and `'geojson'` force a format. |
| `concurrency` | `number` | `8` | Tile queries at a time. |
| `pageSize` | `number` | The layer's `maxRecordCount` | Records per page, for layers that support pagination. |
| `maxFeatures` | `number` | `250000` | Features the cache holds before it removes the least recently used tiles. Tiles in the source are kept. |
| `throttle` | `number` | `250` | Least milliseconds between two updates of the source while tiles arrive. |
| `signal` | `AbortSignal` | | Aborting it removes the loader, as `remove()` does. |
| `onLoading` | `() => void` | | Called when a load of the view starts. |
| `onLoad` | `(stats: LoadStats) => void` | | Called when every tile of the view has loaded or failed and the source has been updated. |
| `onError` | `(error: unknown) => void` | `console.error` | Receives failed requests. Cancelled requests are not failures. |

### `QueryOptions`

The parameters sent with every tile query.

| Property | Type | Default | Description |
|---|---|---|---|
| `where` | `string` | `'1=1'` | A SQL `where` clause. |
| `outFields` | `readonly string[] \| '*'` | None | Fields to return besides the object id. |
| `timeExtent` | `TimeValue` | | An instant or an extent, for time-aware layers. |
| `token` | `string` | | Sent as the `token` parameter. |
| `params` | `Readonly<Record<string, ParamValue>>` | | Any other query parameter; overrides those the package sets. |

```ts
type QueryFormat = 'pbf' | 'geojson';
type TimeInstant = number | Date; // epoch milliseconds or a date
type TimeValue = TimeInstant | readonly [TimeInstant | null, TimeInstant | null]; // null: open end
type ParamValue = string | number | boolean;
```

### `TierOptions`

| Property | Type | Default | Description |
|---|---|---|---|
| `minZoom` | `number` | `0` | The lowest tier; views below it query this tier. |
| `maxZoom` | `number` | `16` | The highest tier; views above it reuse its tiles. |
| `tileSize` | `number` | `512` | The side of a query tile in CSS pixels, a power of two. |

### `LoadStats`

| Property | Type | Description |
|---|---|---|
| `tier` | `number` | The tier that was loaded. |
| `tiles` | `number` | Tiles that cover the view. |
| `loaded` | `number` | Tiles fetched from the server. |
| `cached` | `number` | Tiles of the view that were already cached. |
| `failed` | `number` | Tiles whose query failed. |
| `requests` | `number` | Query requests, pages included. |
| `bytes` | `number` | Size of the responses. |
| `features` | `number` | Features in the source. |
| `ms` | `number` | Milliseconds from the first tile requested to the last. |

### `tierForZoom(zoom, options?)`

```ts
function tierForZoom(zoom: number, options?: TierOptions): number;
```

The tier a map zoom level queries: the zoom rounded down, within `minZoom` and `maxZoom`.

### `decodeFeatureCollection(bytes)`

```ts
function decodeFeatureCollection(bytes: Uint8Array): PbfFeatureResult;
```

Decodes the response of a `query` with `f=pbf` (Esri's `esriPBuffer.FeatureCollectionPBuffer`).
Throws on a malformed buffer.

`PbfFeatureResult`:

| Property | Type | Description |
|---|---|---|
| `objectIdFieldName` | `string` | The object id field. |
| `geometryType` | `number` | `0` point, `1` multipoint, `2` polyline, `3` polygon. |
| `exceededTransferLimit` | `boolean` | Whether the server left features out. |
| `hasZ`, `hasM` | `boolean` | Whether the coordinates carry z and m values. |
| `wkid` | `number \| undefined` | The spatial reference of the coordinates. |
| `transform` | `{ originPosition: number; scale: [x, y, z]; translate: [x, y, z] } \| undefined` | The quantization transform, when the query was quantized. |
| `fields` | `string[]` | Field names, in attribute order. |
| `features` | `Array<{ attributes: Array<{ value: string \| number \| boolean \| null; index?: number }>; geometry?: { lengths: number[]; coords: number[] } }>` | Attribute values and delta-encoded integer coordinates. |

### `featuresToGeoJSON(result, options?)`

```ts
function featuresToGeoJSON(result: PbfFeatureResult, options?: { tolerance?: number }): GeoJSONFeature[];
```

Converts a decoded response into GeoJSON features, with the object id as `id`. Web Mercator
coordinates are converted to longitude and latitude; other spatial references are kept. With a
`tolerance`, in units of the spatial reference, lines and rings are simplified with
Douglas–Peucker. Rings are oriented as RFC 7946 requires. Features whose geometry is empty are
dropped.

### `ArcGISError`

```ts
class ArcGISError extends Error {
  constructor(error: EsriError);
  readonly code: number;
  readonly details: string[];
}
```

Passed to `onError` when ArcGIS Server answers with an error object. The message is
`ArcGIS error <code>: <message>` and its `name` is `'ArcGISError'`. Codes 498 and 499 are an
invalid and a missing token.

### Map types

| Type | Description |
|---|---|
| `FeatureMap` | `getBounds(): Bounds`, `getZoom()`, `getSource(id)`, `addSource(id, { type: 'geojson', data })`, `on('moveend')`, `off('moveend')`. |
| `UpdatableGeoJSONSource` | `setData(data)`, and optionally `updateData(diff: FeatureDiff)`. |
| `FeatureDiff` | `{ remove: (number \| string)[]; add: GeoJSONFeature[] }`, the diff by feature id sent to `updateData`. |
| `Bounds` | `getWest()`, `getSouth()`, `getEast()`, `getNorth()`. |

### ArcGIS and GeoJSON types

| Type | Description |
|---|---|
| `LayerInfo` | The parts of a layer description the loader reads: `objectIdField`, `fields`, `maxRecordCount`, `supportedQueryFormats`, `supportsCoordinatesQuantization`, `advancedQueryCapabilities.supportsPagination`. |
| `EsriField` | `name` and `type` of a field. |
| `EsriError` | `code`, `message` and `details` of an error answer. |
| `GeoJSONFeature`, `GeoJSONFeatureCollection` | Features as the package builds them: `id` is the object id. |
| `GeoJSONGeometry` | `GeoJSONPoint \| GeoJSONMultiPoint \| GeoJSONLineString \| GeoJSONMultiLineString \| GeoJSONPolygon \| GeoJSONMultiPolygon`, with `Position`. |
