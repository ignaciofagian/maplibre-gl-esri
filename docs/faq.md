# Frequently asked questions

## Do these packages load features from ArcGIS?

`maplibre-gl-esri-features` does: it loads the features in view into a GeoJSON source, by tiles.
`maplibre-gl-esri-renderers` converts styling only; the features can come from
`maplibre-gl-esri-features`, a GeoJSON query (`<layer>/query?...&f=geojson`) or a vector tile
service. `maplibre-gl-esri-dynamic` displays images that the server draws, and does not load
features except through `identify`. See [Feature layers](./feature-layers.md).

## A single GeoJSON query or maplibre-gl-esri-features?

A single query with `f=geojson` is simplest for small layers. For layers with thousands of
features or detailed geometries, `maplibre-gl-esri-features` loads only the view, generalized to
the zoom level, as quantized PBF, and reuses what it has already loaded.

## Which MapLibre versions are supported?

MapLibre GL JS 4 and later. The packages do not import MapLibre, so they add no second copy of it
to a bundle, and the peer dependency is optional.

## Can I use them with Mapbox GL JS?

They are not tested with Mapbox GL JS. The renderers output follows the MapLibre style
specification, which largely overlaps with Mapbox's, but differences are not handled.

## Why do my labels not appear?

Labels need a `glyphs` URL in the map style that serves the fonts named in `text-font`. By default
an ArcGIS font such as Arial bold is requested as `Arial Bold`, which most glyph servers do not
provide. Map the fonts with the `textFont` option; see [Labels](./labels.md#fonts-and-glyphs).
Also check that the query returns the fields used in the label expressions.

## Why does my layer look different from ArcGIS?

First, request the CIM symbols with `returnAdvancedSymbols=true`; the plain symbols are a
simplified copy. Then check the `warnings` returned by the conversion, which list every
approximation. See [Renderers and symbols](./renderers.md) and [Warnings](./warnings.md).

## Why are all features drawn with the same symbol?

The features probably lack the renderer's fields. Request them in `outFields` (or use
`outFields=*`). Field names are case-sensitive in MapLibre expressions.

## Do the conversions run in Node.js?

Yes. `layerToStyle`, `drawingInfoToStyle`, `legend`, `sqlToFilter` and `scaleToZoom` have no
browser dependency, so a style can be generated on a server or at build time. Only
`addStyleImages` needs a map. Likewise, `identify` and `esriToGeoJSON` run in Node.js; `identify`
needs an object with the `IdentifyMap` methods instead of a real map.
`decodeFeatureCollection`, `featuresToGeoJSON` and `tierForZoom` also run in Node.js.

## Tiles or a single image for a dynamic service?

Use `DynamicMapLayer` (a single image per view) when the service has labels or is costly to draw,
and `dynamicMapSource` (tiles) when smooth panning matters more. See
[Dynamic services](./dynamic-services.md#tiles-or-a-single-image).

## How do I use a secured service?

Pass the token in the `token` option of any operation. See
[Dynamic services](./dynamic-services.md#tokens).

## Are FeatureServer layers supported?

For styling and for loading features, yes: a FeatureServer layer resource has the same
`drawingInfo` as a MapServer layer, and both support `query`. The `export` and `identify`
operations of `maplibre-gl-esri-dynamic` are MapServer operations.
