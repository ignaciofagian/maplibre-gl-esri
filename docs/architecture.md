# Architecture

This document describes how the packages are organized internally, for contributors. Users of
the packages do not need it.

All packages follow the same principles:

- Small pure functions, one module per concern, and no runtime dependencies.
- No import of MapLibre. Where a map is needed, a structural interface describes the methods used.
- Tests mirror `src/`: `src/a/b.ts` is tested in `tests/a/b.test.ts`.
- What cannot be converted exactly is approximated and reported, never dropped silently.

## maplibre-gl-esri-renderers

### Pipeline

```
drawingInfo
  -> renderer converter (src/renderers)          classifies features
       -> symbol converters (src/symbols)        each symbol becomes a list of Parts
  -> classified layers (src/layers)              Parts of all classes merged into style layers
       -> visual variables                       data-driven overrides
  -> label layers (src/labels)                   one symbol layer per label class
  -> EsriStyle { layers, images, warnings }
```

`src/convert.ts` holds the entry points (`layerToStyle`, `drawingInfoToStyle`) and applies the
layer-level settings: transparency, scale range and definition expression.

### Context

A `Context` (`src/core/context.ts`) is created for each conversion and passed to every converter.
It carries:

| Member | Purpose |
|---|---|
| `id` | The prefix for layer and image ids. |
| `images` | An `ImageRegistry` that creates each distinct image once and returns its id. |
| `textFont` | The `TextFontResolver` for labels and text symbols. |
| `warn(message)` | Records an approximation. Messages are deduplicated. |

### Parts

A `Part` (`src/core/part.ts`) is one drawable piece of a symbol:

| Field | Description |
|---|---|
| `kind` | `fill`, `pattern`, `line`, `circle`, `icon` or `text`. Each kind maps to one MapLibre layer type. |
| `role` | `fill`, `outline`, `stroke`, `marker` or `text`. Visual variables select parts by role; for example a size variable with `target: "outline"` changes only `outline` parts. |
| `paint`, `layout` | Properties that may differ between classes in the same layer. |
| `fixed` | Properties that MapLibre cannot vary per feature (`line-dasharray`, `line-cap`, `symbol-placement`...). Parts with different fixed properties go to different layers. |
| `size` | A marker's size in CSS pixels, used by size visual variables. |

Every symbol, Esri or CIM, is converted into an ordered list of parts, bottom first. The helpers in
`src/symbols/parts.ts` (`fillPart`, `patternPart`, `linePart`, `circlePart`, `iconPart`,
`textPart`) build parts with consistent defaults; converters should use them rather than building
parts by hand.

### Classifiers and classified layers

A renderer converter produces a `Classifier` (`src/renderers/classifier.ts`):

```ts
interface Classifier {
  classes: Part[][]; // the parts of each class's symbol, in class order
  fallback: Part[]; // the parts of the default symbol
  select(values: Constant[], fallback: Constant): StyleValue; // picks each feature's class value
}
```

`select` returns a MapLibre expression, a `match` on the field value for unique values or a `case`
over the class ranges for class breaks, that maps each feature to the value of its class. `src/layers/classified.ts`
then aligns the parts of every class by kind and position, and builds one style layer per group,
with each property set to `select(valuesOfEachClass, fallbackValue)`. When every class has the same value, the
property is a constant.

Renderer converters actually return a `ScaledClassifier`, whose classes hold each symbol with
the scale range it draws in: the primary symbol and its `alternateSymbols`
(`src/symbols/scaled.ts`). `src/layers/scale-bands.ts` splits it into scale bands, each a plain
`Classifier` with a zoom range. The classes whose symbol never changes share one band without zoom
limits, which keeps the layer ids of renderers without alternate symbols; the classes that switch
symbol get one band per range of scales. Each band goes through `classified.ts`, and the layers of
all bands are sorted into drawing order. The legend uses the same helpers to pick each class's
symbol at its `scale` option.

Visual variables (`src/layers/visual-variables.ts`) are applied afterwards, in every band,
overriding the relevant properties of the classified layers.

### Registries

Each kind of input is dispatched through a single registry. Supporting a new case is usually one
entry in the registry plus a converter and its test.

| To add | Registry | Signature |
|---|---|---|
| An Esri symbol type | `CONVERTERS` in `src/symbols/esri/index.ts` | `(symbol, context) => Part[]` |
| A CIM symbol layer type | `LAYERS` in `src/symbols/cim/index.ts` | `(layer, geometry, context) => Part[]` |
| A simple marker style | `SHAPES` in `src/symbols/esri/marker.ts` | `(size, fill, outline, path?) => Shape[] \| null` |
| A renderer type | `CONVERTERS` in `src/renderers/index.ts` | `(renderer, base, context) => LayerContent[]` |
| A label placement | `PLACEMENTS` in `src/labels/placement.ts` | `{ layout, shift }` |

Unknown types fall through to a warning, so an unsupported case never throws.

### Adding a CIM symbol layer

1. Write the converter in the matching module of `src/symbols/cim/` (`fill.ts`, `stroke.ts`,
   `marker.ts`). It receives the `CIMSymbolLayer`, the geometry the symbol draws (`'point'`,
   `'line'` or `'polygon'`) and the context, and returns parts built with the helpers of
   `src/symbols/parts.ts`.
2. Register it in `LAYERS` in `src/symbols/cim/index.ts`.
3. If it can only be approximated, call `context.warn` with a sentence that says how it is drawn.
4. Add a test in `tests/symbols/cim.test.ts`, ideally from a real service answer in
   `tests/fixtures/`.

Adding an Esri symbol type is the same in `src/symbols/esri/`. Because `CONVERTERS` there is typed
by the `EsriSymbol` union, the new symbol interface must also be added to that union in
`src/types/esri.ts`.

### Adding a renderer

1. Add the renderer interface to `src/types/esri.ts` and to the `EsriRenderer` union.
2. For a renderer that classifies features, write a `Classifier` in `src/renderers/<name>.ts`; for
   one that maps to a dedicated MapLibre layer type (as `heatmap` does), write a function that
   returns `LayerContent`.
3. Register it in `CONVERTERS` in `src/renderers/index.ts`. Classifying renderers go through the
   shared `classLayers` helper, which also applies their visual variables.
4. Add the renderer to the legend in `src/legend/index.ts`, so the legend shows its classes.
5. Add tests in `tests/renderers/<name>.test.ts` and `tests/legend/legend.test.ts`.

### Adding a label placement

Add an entry to `PLACEMENTS` in `src/labels/placement.ts`, keyed by the short placement name
(`esriServerLinePlacementAboveAlong` is `above-along`). A placement is a set of layout properties,
such as `text-anchor` or `symbol-placement`, and a `shift` in ems that is added to the symbol's own
offset. Add a test in `tests/labels/placement.test.ts`.

### Expressions

`src/expressions/` holds three small parsers. The SQL and Arcade parsers share one tokenizer
(`tokenizer.ts`):

| Module | Converts |
|---|---|
| `sql.ts` | ArcGIS SQL `where` clauses into MapLibre filters. |
| `arcade.ts` | One-line Arcade expressions into MapLibre expressions, for labels and renderer values. |
| `label-expression.ts` | Legacy label expressions (`[FIELD] CONCAT ...`). |

Each throws a `SyntaxError` with a short message on unsupported input; callers turn it into a
warning.

### Images and the legend

`src/images/` rasterizes hatches, marker shapes, vector markers and SVG paths into RGBA buffers at
a pixel ratio of 2, without a canvas, so the conversion also runs in Node.js. `src/legend/` reuses
the same parts to build swatches, and encodes pixel images as PNG data URLs for the SVG output.

## maplibre-gl-esri-dynamic

| Concern | Module |
|---|---|
| Shared parameters (`layerDefs`, `time`, `token`, `params`) | `src/core/params.ts` |
| Requests and `ArcGISError` | `src/core/request.ts` |
| Web Mercator math | `src/core/mercator.ts` |
| Export URLs (size, DPI, layers) | `src/export/url.ts` |
| Tile source | `src/export/source.ts` |
| The image that covers a view | `src/export/viewport.ts` |
| One image per view | `src/export/dynamic-map-layer.ts` |
| Identify | `src/identify/identify.ts` |
| Esri JSON to GeoJSON | `src/geometry/esri-to-geojson.ts`, ring nesting in `src/geometry/rings.ts` |
| Structural map interfaces | `src/map.ts` |

`DynamicMapLayer` is the only stateful part. It debounces `moveend`, aborts the request for the
previous view with an `AbortController`, converts the response into an object URL, swaps it into
the image source with `updateImage`, and revokes the previous object URL.

The image size is derived from the extent and the zoom rather than the canvas, so that rotated
and pitched views, whose bounds are larger than the canvas, are requested at the map's resolution.

## maplibre-gl-esri-features

### Pipeline

```
map moveend
  -> tiles of the view at the tier (src/tiles)        nearest to the center first
  -> task queue (src/source/queue.ts)                 concurrency limit, cancellation
       -> tile query (src/query)                      PBF or GeoJSON, page after page
            -> PBF decoder (src/pbf)                  FeatureCollectionPBuffer to GeoJSON
  -> tile cache (src/cache/tile-cache.ts)             per tier, LRU by feature count
  -> merge by object id (src/cache/merge.ts)          the finest tier wins
  -> diff or full data (src/source/diff.ts)           updateData or setData, throttled
```

| Concern | Module |
|---|---|
| Shared parameters (`time`, `token`, `params`) | `src/core/params.ts` |
| Requests, `ArcGISError`, GET or POST by length | `src/core/request.ts` |
| Web Mercator math | `src/core/mercator.ts` |
| Tiers and the tiles of a view | `src/tiles/tier.ts`, `src/tiles/tile.ts` |
| Query parameters and quantization | `src/query/params.ts`, `src/query/quantization.ts` |
| A tile's features, with pagination | `src/query/load-tile.ts` |
| Protocol buffers and Esri's `FeatureCollection` | `src/pbf/reader.ts`, `src/pbf/feature-collection.ts` |
| PBF to GeoJSON | `src/pbf/to-geojson.ts`, rings in `src/geometry/rings.ts`, simplification in `src/geometry/simplify.ts` |
| Cache and merge | `src/cache/tile-cache.ts`, `src/cache/merge.ts` |
| Format and paging from the layer description | `src/source/layer-setup.ts` |
| The loader: queue, diffs, events | `src/source/feature-layer-source.ts`, `src/source/queue.ts`, `src/source/diff.ts` |
| Structural map interfaces | `src/map.ts` |

`FeatureLayerSource` is the only stateful part. Each `moveend` computes the tier and the tiles of
the view, cancels the queued and running tiles that left it, and queues the missing ones. A
generation counter, increased by `refresh`, `setOptions` and `remove`, discards answers that arrive
after the query changed. The source is rendered from the tiles of the view, the cached tiles one
tile around it, and, until the tier covers the view, the cached tiles of other tiers.

The PBF decoder is written from Esri's published `FeatureCollection.proto`, without generated
code. Its tests use answers of Esri's public sample server, stored as PBF and as GeoJSON in
`tests/fixtures/`, and a small protocol buffers writer in `tests/pbf/writer.ts` for edge cases.

## Source synchronization

The packages are currently developed in a separate application monorepo and copied here with
`npm run sync -- <path>` (`scripts/sync-from-visor.mjs`). The script copies `src`, `tests`,
`example`, the configuration files, `README.md`, `CHANGELOG.md` and `LICENSE`, and then sets the
repository metadata (`author`, `repository`, `homepage`, `bugs`, `publishConfig`) in each
`package.json`.
