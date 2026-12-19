# Changelog

## 0.1.0 (unreleased)

- `layerToStyle` and `drawingInfoToStyle`: an ArcGIS layer's symbology as MapLibre layers and images, with warnings for what is approximated.
- Renderers: simple, unique value (fields, groups, Arcade), class breaks (normalization, background fill), heatmap.
- Visual variables: size (by data and by scale), color, opacity and rotation.
- Esri symbols: fills and hatches, every line dash style, simple markers (including SVG paths), pictures, text.
- CIM symbols (ArcGIS Pro, `returnAdvancedSymbols=true`): every enabled layer; vector markers from their geometry; dash templates and offsets; markers along lines and inside polygons.
- CIM 1.x fills and strokes with solid patterns (`CIMFill`, `CIMFilledStroke`), as older services publish them.
- Scale-dependent symbols: a class's primary CIM symbol and its `alternateSymbols` each draw within their `minScale`/`maxScale`, as `minzoom`/`maxzoom`; only the classes that switch symbol get extra layers. `legend` takes a `scale` option to show the symbols drawn at a scale.
- Labels: Arcade, templates and legacy expressions; placements; `where` clauses; scale ranges; fonts through `textFont`.
- `sqlToFilter`, `scaleToZoom` and `addStyleImages`.
- `esriHatchImage`: an Esri hatch as a pattern image, the same the converted fills use, for layers drawn by other means.
- `legend`: each class's label, value or range and swatch (standalone SVG or shapes), groups, the default symbol, visual variable ramps and sizes, heatmaps.
