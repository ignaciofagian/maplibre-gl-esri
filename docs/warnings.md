# Warnings and approximations

Package: `maplibre-gl-esri-renderers`.

ArcGIS symbology is richer than the MapLibre style specification in some areas. The conversion
never throws on a renderer, symbol or expression it does not support. It draws the closest
equivalent, or leaves the element out, and reports each case in the `warnings` array of the
result. `layerToStyle`, `drawingInfoToStyle` and `legend` all return warnings.

```ts
const { layers, images, warnings } = layerToStyle(layer, { source: 'features', id: 'features' });
for (const warning of warnings) console.warn(`${layerUrl}: ${warning}`);
```

Warnings are plain English sentences meant for logs and diagnostics. Each distinct message
appears once per conversion. Their wording is not part of the public API and may change between
versions.

## Approximated cases

| Case | Drawn as |
|---|---|
| Gradient fills (`CIMGradientFill`) | A solid fill in the middle color of the gradient. |
| Hatch angles that are not multiples of 45 degrees | The nearest multiple of 45 degrees. |
| Character (font) markers (`CIMCharacterMarker`) | Circles in the marker's color. |
| Random marker fills | A regular grid. |
| Markers at line ends, at fixed positions or at ratios | Repeated along the line. |
| Tinted picture markers | The picture without the tint. |
| Simple marker styles other than the supported ones | Circles. |
| Sizes in real-world units (`valueUnit` in meters, feet and so on) | Pixels. |
| Color visual variables on icons or patterns | The symbol's own colors. |
| Heatmaps | MapLibre's heatmap kernel, close to but not identical with ArcGIS. |
| Label placements other than the supported ones | At the feature's center. |
| Label symbols that are neither `esriTS` nor `CIMTextSymbol` | Plain text with default styling. |

## Omitted cases

| Case | Result |
|---|---|
| Renderer types other than simple, unique value, class breaks and heatmap | No layers. |
| Unsupported Esri symbol types, CIM symbols or CIM symbol layers | The element is left out; the rest of the symbol is drawn. |
| Text and point graphics inside vector markers | Not drawn. |
| CIM primitive overrides (attribute-driven symbol properties) | Ignored; every feature uses the base symbol. |
| CIM scale-dependent size variation | Ignored. |
| Unsupported visual variable types, or size variables without stops or sizes | Ignored. |
| Arcade beyond one-line expressions in a renderer `valueExpression` | Every feature is drawn with the default symbol. |
| Arcade or legacy expressions that cannot be converted in a label class | The label class is skipped. |
| Label class `where` clauses that `sqlToFilter` cannot convert (for example `LIKE` with `_`) | The label class is skipped. |
| A layer `definitionExpression` that cannot be converted | The layer is drawn without the filter. |

## Comparing with the server

The renderers example (`npm run dev -w maplibre-gl-esri-renderers`) has a switch between the
MapLibre rendering and the image that the server draws for the same layer. It prints the warnings
in the browser console. It accepts any public layer with `?layer=<layer URL>`, which makes it a
convenient tool for checking a service before using it.

When reporting a rendering difference, include the warnings, the `?f=json&returnAdvancedSymbols=true`
response of the layer, and screenshots of both renderings.

## Related

- [Renderers and symbols](./renderers.md)
- [Labels](./labels.md)
