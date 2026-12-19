# maplibre-gl-esri

ArcGIS symbology and services in [MapLibre GL JS](https://maplibre.org).

ArcGIS layers carry their own cartography: renderers, symbols, labels and scale ranges defined by
the author of the service. MapLibre GL JS can load ArcGIS data, but it does not understand that
cartography, and it cannot display MapServer dynamic services. This repository provides two small,
focused plugins that close both gaps. They have no runtime dependencies, do not import MapLibre
themselves, and work with MapLibre GL JS 4 and later.

## Packages

| Package | Description |
|---|---|
| [`maplibre-gl-esri-renderers`](./packages/maplibre-gl-esri-renderers) | Converts an ArcGIS layer's renderer, Esri and CIM symbols, and labels into MapLibre style layers and images, and builds its legend. |
| [`maplibre-gl-esri-dynamic`](./packages/maplibre-gl-esri-dynamic) | Displays MapServer dynamic services through `export`, as tiles or as a single image per view, and runs `identify` with GeoJSON geometries. |

The packages are independent. Use either one, or both together.

## Screenshots

`maplibre-gl-esri-renderers`: the World Regions layer of Esri's `WorldTimeZones` sample service,
drawn by MapLibre with the layer's own unique value renderer, CIM symbols and labels. The panel
is built from `legend()`.

![World Regions drawn by MapLibre, with its legend](./docs/images/renderers-world-regions.png)

`maplibre-gl-esri-dynamic`: Esri's `USA` sample MapServer drawn as one image per view, and the
result of `identify` on the States layer, with the returned geometry outlined.

![The USA MapServer drawn as one image per view](./docs/images/dynamic-usa-image.png)

![An identify result on the States layer](./docs/images/dynamic-identify.png)

## Installation

```sh
npm install maplibre-gl-esri-renderers
npm install maplibre-gl-esri-dynamic
```

Both packages ship an ES module, a UMD build and TypeScript declarations.

## Usage

### maplibre-gl-esri-renderers

```ts
import { addStyleImages, layerToStyle } from 'maplibre-gl-esri-renderers';

const layerUrl = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/WorldTimeZones/MapServer/2';

map.on('load', async () => {
  const layer = await fetch(`${layerUrl}?f=json&returnAdvancedSymbols=true`).then((response) => response.json());
  map.addSource('regions', { type: 'geojson', data: `${layerUrl}/query?where=1%3D1&outFields=*&outSR=4326&f=geojson` });

  const { layers, images, warnings } = layerToStyle(layer, { source: 'regions', id: 'regions' });
  warnings.forEach((warning) => console.warn(warning));
  await addStyleImages(map, images);
  for (const styleLayer of layers) map.addLayer(styleLayer);
});
```

### maplibre-gl-esri-dynamic

```ts
import { DynamicMapLayer, identify } from 'maplibre-gl-esri-dynamic';

const service = 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/USA/MapServer';
const usa = new DynamicMapLayer('usa', service, { layers: [2, 3], opacity: 0.8 });

map.on('load', () => usa.addTo(map));
map.on('click', async (event) => {
  const results = await identify(service, { lngLat: event.lngLat, map, layers: [2], returnGeometry: true });
  console.log(results);
});
```

A complete walkthrough is in [Getting started](./docs/getting-started.md).

## Compatibility

| Requirement | Supported versions |
|---|---|
| MapLibre GL JS | 4 and later (optional peer dependency) |
| Browsers | ES2022 support: Chrome and Edge 107, Firefox 104, Safari 16 or later |
| Node.js | 20.19 or later, for the functions that do not need a map, and for development |
| ArcGIS Server | MapServer and FeatureServer layer resources (renderers); MapServer `export` and `identify` (dynamic) |

## Documentation

- [Getting started](./docs/getting-started.md)
- `maplibre-gl-esri-renderers`
  - [Renderers and symbols](./docs/renderers.md)
  - [Labels](./docs/labels.md)
  - [Legend](./docs/legend.md)
  - [Warnings and approximations](./docs/warnings.md)
- `maplibre-gl-esri-dynamic`
  - [Dynamic services](./docs/dynamic-services.md)
  - [Identify](./docs/identify.md)
- [API reference](./docs/api.md)
- [Architecture](./docs/architecture.md)
- [Frequently asked questions](./docs/faq.md)

## Development

The repository is an npm workspaces monorepo and requires Node.js 20.19 or later (see
[`.nvmrc`](./.nvmrc)).

```sh
npm install          # installs every workspace
npm run lint         # ESLint over the whole repository
npm run typecheck    # sources, tests and examples of every package
npm test             # unit tests (Vitest) of every package
npm run build        # dist/ of every package: ES module, UMD build and type declarations
```

Each package has an example map, served by Vite:

```sh
npm run dev -w maplibre-gl-esri-renderers
npm run dev -w maplibre-gl-esri-dynamic
```

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a
pull request. Report security issues as described in [SECURITY.md](./SECURITY.md), not in public
issues.

## License

[MIT](./LICENSE)
