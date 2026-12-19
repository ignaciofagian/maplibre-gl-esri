# Changelog

## 0.1.0 (unreleased)

- `dynamicMapSource`: a raster source of MapServer export tiles, with layers, layerDefs, time, token, format, transparency and extra parameters, sharp on HiDPI screens (size and dpi scaled together).
- `DynamicMapLayer`: one export image per view, requested after the map stops moving, cancelling the request for a view the map has left; `setOptions` and a clean `remove`; `onLoading` and `onLoad` say when the view's image is on its way. A `transformRequest` option changes each image request (token, headers, `credentials: 'include'`), as the map's own does; `ImageRequest` is exported.
- `identify`: typed results with the geometries as GeoJSON.
- `esriToGeoJSON`: Esri JSON points, multipoints, polylines and polygons as GeoJSON, with holes assigned to their rings by containment.
- `ArcGISError` for the errors ArcGIS Server answers with.
