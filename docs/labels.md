# Labels

Package: `maplibre-gl-esri-renderers`.

Each label class in `drawingInfo.labelingInfo` becomes one MapLibre `symbol` layer, added after the
renderer layers. Labels are converted by `layerToStyle` and `drawingInfoToStyle` unless the option
`labels: false` is passed or the `drawingInfo` has `showLabels: false`.

## Expressions

The label text comes from the first of these that the label class defines:

| Source | Example | Support |
|---|---|---|
| `labelExpressionInfo.expression` (Arcade) | `$feature.NAME + " (" + $feature.CODE + ")"` | One-line expressions; see below. |
| `labelExpressionInfo.value` (template) | `{NAME} - {CODE}` | Any number of `{field}` placeholders and literal text. |
| `labelExpression` (legacy) | `[NAME] CONCAT NEWLINE CONCAT [CODE]` | Fields in brackets, double-quoted literals, `NEWLINE`, and `CONCAT`, `&` or `+` between them. |

Arcade support covers what label expressions typically use:

- Fields as `$feature.NAME` or `$feature["NAME"]`.
- String and number literals, and an optional leading `return` and trailing semicolon.
- Concatenation with `+` or `&`; `*` and `/` for numbers.
- `TextFormatting.NewLine`.
- The functions `Upper`, `Lower`, `Text`, `Number`, `Round`, `DefaultValue` and `Concatenate`
  (including `Concatenate([a, b], separator)`).

Expressions with several statements, variables, conditionals or other functions are not
converted. The label class is skipped and a warning names the expression.

## Placement

ArcGIS placement names are matched by their short form: `esriServerPointLabelPlacementAboveRight`
and `above-right` are the same placement.

| ArcGIS placement | MapLibre result |
|---|---|
| Point: `above-left`, `above-center`, `above-right`, `center-left`, `center-center`, `center-right`, `below-left`, `below-center`, `below-right` | `text-anchor` on the opposite side, offset by half an em. |
| Polygon: `always-horizontal` | Centered on the polygon. |
| Line: `above-along`, `center-along`, `below-along` | `symbol-placement: line`, rotated with the line, offset above or below. |
| Line: `above-start`, `center-end` and similar | Drawn along the line, as the corresponding `-along` placement. |
| Anything else | Drawn at the feature's center, with a warning. |

Other label class properties:

| Property | Result |
|---|---|
| `where` | The layer's `filter`, converted with `sqlToFilter`. If it cannot be converted, the class is skipped with a warning. |
| `minScale`, `maxScale` | The layer's `minzoom` and `maxzoom`. |
| `deconflictionStrategy: "none"` | `text-allow-overlap` and `text-ignore-placement`. |
| `repeatLabelDistance` | `symbol-spacing` on line placements. |
| `priority` | `symbol-sort-key`. |

The text symbol (`esriTS` or `CIMTextSymbol`) provides the color, size, halo, offset, angle and
horizontal alignment.

## Fonts and glyphs

MapLibre draws text with glyphs (signed distance field fonts) served from the `glyphs` URL of the
map style. ArcGIS symbols, on the other hand, name system fonts such as Arial or Tahoma. The two
are connected through the `textFont` option.

By default, an ArcGIS font becomes the font stack `<family> <variant>`, where the variant is
`Regular`, `Bold`, `Italic` or `Bold Italic`. Arial bold becomes `["Arial Bold"]`. This is
`defaultTextFont`, which is exported.

If the glyph server does not provide fonts with those names, labels will not render and MapLibre
logs failed glyph requests. Map the fonts to ones the server has. This example assumes a glyph
server that provides the Noto Sans family:

```ts
import { layerToStyle, type TextFontResolver } from 'maplibre-gl-esri-renderers';

const textFont: TextFontResolver = ({ family, weight, style }) => {
  if (/mono|courier/i.test(family)) return ['Noto Sans Mono Regular'];
  if (weight === 'bold') return ['Noto Sans Bold'];
  return [style === 'italic' ? 'Noto Sans Italic' : 'Noto Sans Regular'];
};

const style = layerToStyle(layer, { source: 'features', id: 'features', textFont });
```

The resolver receives a `FontSpec`:

| Field | Values |
|---|---|
| `family` | The ArcGIS font family, for example `Arial`. Defaults to `Arial` when the symbol has none. |
| `weight` | `'normal'` or `'bold'`. |
| `style` | `'normal'` or `'italic'`. |

It returns a `text-font` stack: an array of font names, the first one available being used.

The [MapLibre demo glyph server](https://demotiles.maplibre.org/font/) provides Noto Sans only. For
production, host glyphs generated from the fonts your services use, for example with
[font-maker](https://github.com/maplibre/font-maker).

## Disabling labels

```ts
const { layers } = layerToStyle(layer, { source: 'features', id: 'features', labels: false });
```

## Related

- [Renderers and symbols](./renderers.md)
- [Warnings and approximations](./warnings.md)
- [API reference](./api.md#maplibre-gl-esri-renderers)
