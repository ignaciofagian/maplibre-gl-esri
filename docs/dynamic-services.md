# Dynamic services

Package: `maplibre-gl-esri-dynamic`.

A MapServer without a tile cache draws its map on request, through the `export` operation. This
package displays such services in MapLibre in two ways: as raster tiles, or as a single image that
covers the current view.

![The USA MapServer drawn as one image per view](./images/dynamic-usa-image.png)

## Tiles or a single image

| | `dynamicMapSource` (tiles) | `DynamicMapLayer` (single image) |
|---|---|---|
| What it is | A raster source specification; MapLibre requests and caches the tiles. | An image source that is replaced each time the map stops moving. |
| Requests | One per tile, several per view. | One per view, after a short pause. Requests for views the map has left are cancelled. |
| Labels | Cut or repeated at tile edges, because the server labels each tile independently. | Placed once for the whole view, as the server intends. |
| Panning | Smooth: tiles load progressively and are cached. | The previous image stays in place until the new one arrives. |
| Rotation and pitch | Supported by MapLibre. | Supported: the image covers the rotated or pitched extent at the map's resolution. |
| Best for | Services with simple symbology and few labels, or heavy panning. | Services with labels, many layers, or costly drawing. |

### Tiles

```ts
import { dynamicMapSource } from 'maplibre-gl-esri-dynamic';

const service = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/USA/MapServer';

map.on('load', () => {
  map.addSource('usa', dynamicMapSource(service, { layers: [2, 3], tileSize: 512 }));
  map.addLayer({ id: 'usa', type: 'raster', source: 'usa', paint: { 'raster-opacity': 0.8 } });
});
```

`dynamicMapSource` returns a plain object, `{ type: 'raster', tiles, tileSize }`. Spread it to add
other raster source properties:

```ts
map.addSource('usa', { ...dynamicMapSource(service), attribution: 'Esri sample service', maxzoom: 18 });
```

A raster tile source cannot change its URL parameters in place. To change the layers or any other
option, give the source new tiles:

```ts
import type { RasterTileSource } from 'maplibre-gl';

map.getSource<RasterTileSource>('usa')?.setTiles(dynamicMapSource(service, { layers: [2] }).tiles);
```

### Single image

```ts
import { DynamicMapLayer } from 'maplibre-gl-esri-dynamic';

const usa = new DynamicMapLayer('usa', service, {
  layers: [2, 3],
  opacity: 0.8,
  debounce: 150,
  onError: (error) => console.warn(error),
});

map.on('load', () => usa.addTo(map));
```

`addTo` adds an image source and a raster layer, both with the id given to the constructor, and
requests the first image. Call it after the style has loaded. While the first image loads, the
layer shows a transparent placeholder.

`setOptions` merges new export options and requests a new image immediately:

```ts
usa.setOptions({ layers: [3], layerDefs: { 3: "state_name = 'Ohio'" } });
```

`remove` cancels any pending request, releases the current image and removes the layer and the
source from the map. The instance can be added again later with `addTo`.

## HiDPI rendering

On a screen with a device pixel ratio of 2, a 256 pixel tile is displayed over 256 CSS pixels but
512 physical pixels. Requesting a 256 pixel image produces a blurry result; requesting a 512 pixel
image at the default 96 DPI produces sharp but tiny symbols and labels.

This package scales the image size and the DPI together. For a pixel ratio of 2, a tile is
requested as `size=512,512&dpi=192`. The server draws twice as many pixels, and symbols and labels
keep their size on screen.

| Option | Default | Description |
|---|---|---|
| `pixelRatio` | `devicePixelRatio` | Image pixels per CSS pixel. Read when the source specification or the image is created. Set `1` to reduce the load on the server. |
| `dpi` | `96` | Dots per inch of one CSS pixel. The request uses `dpi * pixelRatio`. |
| `maxImageSize` | `4096` | `DynamicMapLayer` only. The largest image side the server accepts (ArcGIS Server's default `maxImageWidth` and `maxImageHeight`). The pixel ratio is lowered when needed to stay within it. |

If the service has a lower `maxImageWidth` or `maxImageHeight`, set `maxImageSize` to match.

## Layers and layer definitions

```ts
dynamicMapSource(service, {
  layers: [0, 2],
  layerDefs: { 0: 'pop2000 > 1000000', 2: "sub_region = 'Pacific'" },
});
```

| Option | Description |
|---|---|
| `layers` | The ids of the layers to draw, sent as `layers=show:0,2`. Without it, the service's default visibility applies. An empty array draws no layer. |
| `layerDefs` | A `where` clause per layer id, applied as if it were the layer's definition expression. Sent as JSON. |

## Time

For time-aware layers, `time` accepts an instant or an extent:

```ts
new DynamicMapLayer('events', serviceUrl, { time: new Date('2024-01-01') });
new DynamicMapLayer('events', serviceUrl, { time: [Date.UTC(2024, 0, 1), Date.UTC(2024, 11, 31)] });
new DynamicMapLayer('events', serviceUrl, { time: [Date.UTC(2024, 0, 1), null] }); // open end
```

Instants are epoch milliseconds or `Date` objects. In an extent, `null` leaves that end open.

## Tokens

Secured services take a token in the `token` option:

```ts
const secured = new DynamicMapLayer('secured', securedServiceUrl, { token });
```

The token is sent as a URL parameter on every request, as ArcGIS Server expects. Errors thrown by
the package name the operation without its query string, so tokens do not end up in logs. When
the server rejects the token, it answers with an error object, and the package throws an
`ArcGISError` with `code` 498 (invalid token) or 499 (token required). With `DynamicMapLayer`, the
error is passed to `onError`.

When the token expires, update it with `setOptions({ token: newToken })`, or for tiles, with
`setTiles` as shown above.

## Other parameters

| Option | Default | Description |
|---|---|---|
| `format` | `png32` | The image format, for example `png8`, `jpg` or `png32`. |
| `transparent` | `true` | Whether the background is transparent. |
| `params` | | Any other parameter of the operation, as `{ name: value }`. These override the parameters the package sets. |

For example, `dynamicLayers` (styling the service's layers on the fly) is passed through `params`:

```ts
dynamicMapSource(service, { params: { dynamicLayers: JSON.stringify(dynamicLayers) } });
```

## Limitations

| Case | Behavior |
|---|---|
| Projections other than Web Mercator | Images are always requested in Web Mercator (`bboxSR=3857`, `imageSR=3857`), which MapLibre displays. |
| Views across the antimeridian | The image is requested for the extent as it is. |
| `query` and `find` operations | Out of scope; use the REST API directly. |

## Related

- [Identify](./identify.md)
- [API reference](./api.md#maplibre-gl-esri-dynamic)
