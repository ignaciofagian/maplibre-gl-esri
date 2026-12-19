# Renderers and symbols

Package: `maplibre-gl-esri-renderers`.

`layerToStyle` and `drawingInfoToStyle` convert an ArcGIS `drawingInfo` into MapLibre style layers.
This guide describes how renderers, visual variables and symbols are converted, and why the CIM
symbols should be requested whenever possible.

## How the conversion works

Every symbol is first broken down into parts: a fill, a pattern, a line, a circle, an icon or a
text. The renderer then classifies the features, and parts of the same kind across all classes are
merged into a single MapLibre layer whose paint and layout properties are data-driven expressions
that select each class's value. A unique value renderer with fifty classes therefore produces a
handful of layers, not fifty.

The returned `layers` are in drawing order: fills, patterns, lines, markers, then labels. Add them in
that order, optionally with a `beforeId` to place them relative to other layers.

Parts that MapLibre cannot vary per feature, such as `line-dasharray` or `line-cap`, split a layer
into several, one per distinct value. Classes that look identical share one expression branch.

## Layer properties

`layerToStyle` reads the following properties of the layer resource, in addition to its
`drawingInfo`:

| Property | Result |
|---|---|
| `minScale`, `maxScale` | `minzoom` and `maxzoom` on every layer, converted with `scaleToZoom`. |
| `definitionExpression` | A `filter` on every layer, converted with `sqlToFilter`. If it cannot be converted, it is not applied and a warning is returned. |

`drawingInfoToStyle` ignores both, which is appropriate when the scale range and filter come from
elsewhere, for example from a web map.

From the `drawingInfo` itself, `transparency` (0 to 100) becomes the opacity of every layer, and
`showLabels: false` suppresses the label classes.

## Renderers

| Renderer | Support |
|---|---|
| `simple` | Supported, including visual variables. |
| `uniqueValue` | One to three fields joined by `fieldDelimiter`, `uniqueValueGroups`, an Arcade `valueExpression`, and the default symbol. |
| `classBreaks` | `minValue`, normalization by field, by logarithm or by percent of total, an Arcade `valueExpression`, `backgroundFillSymbol`, and the default symbol. |
| `heatmap` | A MapLibre `heatmap` layer with the renderer's color stops, blur radius and weight field. The kernel differs from ArcGIS, so the result is close but not identical. |
| Other types (dot density, pie chart, dictionary) | Skipped, with a warning. |

The legacy `rotationExpression` (`[FIELD]`) with `rotationType` is treated as a rotation visual
variable.

## Visual variables

| Visual variable | Support |
|---|---|
| `sizeInfo` by data | Interpolated between `minDataValue` and `maxDataValue`, or through `stops`. `minSize` and `maxSize` may themselves vary by scale. |
| `sizeInfo` by scale | `valueExpression: "$view.scale"` with stops becomes an interpolation by zoom. |
| `sizeInfo` with `target: "outline"` | Applied to the outline width of polygons. |
| `colorInfo` | Interpolated fill, line or circle color. It cannot tint icons or patterns. |
| `opacityInfo`, `transparencyInfo` | Interpolated opacity, combined with the layer transparency. |
| `rotationInfo` | Icon rotation, `geographic` (clockwise from north) or `arithmetic` (counterclockwise from east). |

A visual variable may read a `field`, a `normalizationField` or a one-line Arcade
`valueExpression`. Sizes in real-world units (`valueUnit` other than `unknown`) are drawn as
pixels.

## Esri symbols

| Symbol | Support |
|---|---|
| `esriSFS` | Solid fills, and every hatch style as a `fill-pattern` tile that matches the image MapServer draws. |
| `esriSLS` | Every dash style, with caps and joins. |
| `esriSMS` | Circles as native circles; square, diamond, triangle, cross, x and SVG paths as icons; angle and offsets. |
| `esriPMS`, `esriPFS` | Pictures, from `imageData` or `url`. |
| `esriTS` | Text, for labels. |

## CIM symbols

CIM symbols are the symbol model of ArcGIS Pro. The conversion supports:

- Every enabled symbol layer, in order; disabled layers are skipped.
- Fills: solid, hatch and picture fills. Gradient fills are drawn in their middle color.
- Strokes: dash templates (`CIMGeometricEffectDashes`), caps, joins and offsets
  (`CIMGeometricEffectOffset`).
- Markers: vector markers drawn from their geometry, including Bezier curves and circular and elliptic arcs;
  picture markers; anchor points, rotation and offsets.
- Marker placements: along lines (`AlongLineSameSize`, `OnLine`) and inside polygons, as repeating
  patterns.
- Text symbols, for labels.
- RGB, HSV, gray and CMYK colors.
- CIM 1.x fills and strokes with a solid pattern (`CIMFill` and `CIMFilledStroke` with
  `CIMSolidPattern`), as older services publish them.

## Scale-dependent symbols

In ArcGIS Pro, a class of a unique value or class breaks renderer can switch to a different symbol
at other scales. The class's primary symbol and each of its `alternateSymbols` are CIM symbol
references with their own `minScale` and `maxScale`. At a given scale, ArcGIS draws the first of
them, primary symbol first, whose range contains the scale, and draws nothing for the class when no
range contains it. A `minScale` or `maxScale` of 0, or none, leaves that end of the range open. The
symbol of a simple renderer and the default symbol have no alternates, but their own scale range
applies in the same way. These scale ranges are only returned with `returnAdvancedSymbols=true`.

The conversion follows the same rule. It splits the renderer's classes into scale bands:

- Classes whose symbol never changes are drawn by the same layers as without alternate symbols,
  with the same ids and no zoom limits.
- Classes that switch symbol get one set of layers per range of scales in which each of them draws
  a single symbol, with `minzoom` and `maxzoom` converted with `scaleToZoom`. Neighboring ranges
  that draw the same symbols are merged. These layers have ids of the form
  `<id>-scale<n>-<kind>-<n>`.

Only the classes that switch symbol multiply layers. The layers of all bands are returned in
drawing order (fills, patterns, lines, markers, then labels), visual variables apply in every band,
and the layer's own scale range further limits the zooms of every layer. Labels are not affected.

The legend shows each class's primary symbol by default. With the `scale` option it shows the
symbol each class draws at that scale; see [Legend](./legend.md#scale-dependent-symbols).

## CIM symbols and `returnAdvancedSymbols`

Services published from ArcGIS Pro describe their symbols in two ways. The plain `?f=json`
response contains a simplified copy in the older Esri symbol format, and that copy can be wrong:

- Symbol layers that were turned off in ArcGIS Pro still appear.
- Only one layer of a multi-layer symbol is kept, so a fill with two outlines loses one of them.
- Marker placements along lines and inside polygons are lost.

Adding `returnAdvancedSymbols=true` to the request returns the actual CIM symbols, wrapped in a
`CIMSymbolReference`. This package reads them directly. Request them whenever possible; servers
that do not support the parameter ignore it and return the plain symbols.

```ts
const layer = await fetch(`${layerUrl}?f=json&returnAdvancedSymbols=true`).then((response) => response.json());
const style = layerToStyle(layer, { source: 'features', id: 'features' });
```

## Images

Hatches, marker shapes, vector markers and pictures are drawn as images. The conversion returns
them in `images`, each with an id that the layers reference. Raster images (`kind: 'pixels'`) are
rendered at twice the CSS resolution so that they stay sharp on HiDPI screens. Pictures
(`kind: 'url'`) are loaded by `addStyleImages` through `map.loadImage`.

Image ids are prefixed with the `id` option, so several converted layers can share one map. Use a
distinct `id` for each converted layer.

## SQL filters

Definition expressions and label class `where` clauses are converted with `sqlToFilter`. It
supports comparisons, `AND`, `OR`, `NOT`, `IN`, `BETWEEN`, `IS [NOT] NULL`, `LIKE` with `%` at
either end, and `UPPER` and `LOWER`. It throws on anything else; `layerToStyle` reports the error
as a warning instead.

```ts
import { sqlToFilter } from 'maplibre-gl-esri-renderers';

const europe = sqlToFilter("REGION IN ('Western Europe', 'Northern Europe')");
// Layer ids depend on the renderer: read them from the layers the conversion returned.
for (const styleLayer of layers) map.setFilter(styleLayer.id, europe);
```

`map.setFilter` replaces the filter the conversion set on the layer, if any (for example from the
definition expression or a label class `where` clause). To keep it, combine both:
`['all', styleLayer.filter, europe]`.

## Related

- [Labels](./labels.md)
- [Legend](./legend.md)
- [Warnings and approximations](./warnings.md)
- [API reference](./api.md#maplibre-gl-esri-renderers)
