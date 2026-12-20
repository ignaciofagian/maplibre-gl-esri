# Changelog

## 0.1.0 (unreleased)

- Point layers queried as PBF draw again: the decoder took a missing geometry type for a polygon, but ArcGIS Server leaves it out for points, its default value.

- `transformRequest` option: changes every request (description, queries, GET and POST) before it is sent, to add a token, headers or cookies (`credentials: 'include'`), as the map's own `transformRequest` does. MapLibre's `RequestParameters` fits its result; `FeatureRequest` and `TransformRequest` are exported.

- An animated move starts loading the view as it slows to a stop, before `moveend`, without querying the views it passes through. `FeatureMap` now also lists the `move` event.

- `FeatureLayerSource`: fills a MapLibre GeoJSON source with the features of an ArcGIS FeatureServer or MapServer layer in view, by Web Mercator tiles of a zoom tier queried in parallel (concurrency limit, nearest first, cancelled when they leave the view), with pagination.
- Quantized PBF queries (view mode, a pixel of the tier, outSR 3857) with client-side Douglas–Peucker to the same pixel; GeoJSON with `maxAllowableOffset` when the layer has no PBF or PBF fails.
- A cache per tier with a feature-count high-water mark; each object id shown once, from the finest tier; the previous tier stays on screen until the new one has the view.
- Throttled source updates, as diffs by object id (`updateData`) when they are small.
- `where`, `outFields`, `timeExtent`, `token`, `params`, `setOptions`, `refresh`, `remove`, `signal`, and `onLoading` / `onLoad` (with statistics) / `onError`.
- `decodeFeatureCollection` and `featuresToGeoJSON`: a zero-dependency decoder of Esri's `FeatureCollectionPBuffer`.
- `ArcGISError` for the errors ArcGIS Server answers with.
