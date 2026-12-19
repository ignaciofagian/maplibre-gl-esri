# Releasing

Releases are published manually from a maintainer's machine. There is no automated pipeline: every
check below runs locally, and nothing is published unless all of them pass.

Each package is versioned and released independently. Tags have the form `<package>@<version>`,
for example `maplibre-gl-esri-renderers@0.1.0`.

## Prerequisites

- Node.js 20.19 or later and a clean working tree on `main`, up to date with `origin/main`.
- An npm account with publish rights for the package, logged in with `npm login`
  (`npm whoami` shows the account).
- Two-factor authentication enabled on the npm account; `npm publish` asks for a one-time code.

## Before the first release

The packages are marked `"private": true` so that they cannot be published by accident. Before the
first release, remove that line from `packages/<name>/package.json`. If the packages are still
synchronized from their source monorepo with `npm run sync`, remove it there too, or the next sync
will restore it.

## Steps

1. Synchronize and install, if the packages are developed in the source monorepo:

   ```sh
   npm run sync -- "<path to the source monorepo>"
   npm install
   ```

2. Run every check:

   ```sh
   npm run lint
   npm run typecheck
   npm test
   npm run build
   npm pack --dry-run -w maplibre-gl-esri-renderers
   npm pack --dry-run -w maplibre-gl-esri-dynamic
   npm pack --dry-run -w maplibre-gl-esri-features
   ```

   Review the file list that `npm pack --dry-run` prints: it should contain `dist/`, `README.md`,
   `LICENSE`, `CHANGELOG.md` and `package.json`, and nothing else.

3. Bump the version in `packages/<name>/package.json`, following [Semantic Versioning](https://semver.org/).
   While the major version is 0, breaking changes increase the minor version.

4. In `packages/<name>/CHANGELOG.md`, move the unreleased entries under the new version and replace
   `(unreleased)` with the release date (`YYYY-MM-DD`).

5. Rebuild, so that `dist/` matches the new version, and commit:

   ```sh
   npm run build
   git add packages/<name>/package.json packages/<name>/CHANGELOG.md
   git commit -m "chore(<scope>): release <version>"
   ```

   `<scope>` is `renderers`, `dynamic` or `features`.

6. Publish from the repository root:

   ```sh
   npm publish --access public -w maplibre-gl-esri-renderers
   npm publish --access public -w maplibre-gl-esri-dynamic
   npm publish --access public -w maplibre-gl-esri-features
   ```

   Publish only the packages being released. To review the exact tarball first, run
   `npm publish --dry-run -w <package>`.

7. Tag the release commit and push the commit and the tag:

   ```sh
   git tag maplibre-gl-esri-renderers@<version>
   git push origin main
   git push origin maplibre-gl-esri-renderers@<version>
   ```

8. Verify the package page on npmjs.com (version, README and files), and optionally create a
   GitHub release from the tag with the CHANGELOG entries as its notes.

## MapLibre plugins page

The plugins page of the MapLibre GL JS documentation (https://maplibre.org/maplibre-gl-js/docs/plugins/)
is generated from the README of [`maplibre/awesome-maplibre`](https://github.com/maplibre/awesome-maplibre):
the build copies the block between `<!-- [JAVASCRIPT-PLUGINS]:BEGIN -->` and
`<!-- [JAVASCRIPT-PLUGINS]:END -->`. To be listed, open a pull request against
`maplibre/awesome-maplibre`, file `README.md`. Entries have the form `- [name](url) - Description.`
and are sorted alphabetically within each section.

Proposed entries, to submit once the packages are on npm:

Under `## Map Rendering Plugins`:

```md
- [maplibre-gl-esri-renderers](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/packages/maplibre-gl-esri-renderers) - Draws ArcGIS layers with the symbology the server publishes: renderers, visual variables, Esri and CIM symbols and labels become MapLibre style layers and images.
```

Under `## Layer Types Plugins`:

```md
- [maplibre-gl-esri-dynamic](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/packages/maplibre-gl-esri-dynamic) - Displays ArcGIS MapServer dynamic services, as tiles or as one HiDPI image per view, and identifies features with GeoJSON geometries.
- [maplibre-gl-esri-features](https://github.com/ignaciofagian/maplibre-gl-esri/tree/main/packages/maplibre-gl-esri-features) - Loads the features of ArcGIS FeatureServer and MapServer layers in view into a GeoJSON source, by tiles: quantized PBF queries in parallel, cached per zoom tier.
```

Pull request title: `Add maplibre-gl-esri-renderers, maplibre-gl-esri-dynamic and maplibre-gl-esri-features`.

## Live demo

The demo at https://ignaciofagian.github.io/maplibre-gl-esri/ is built from each package's
`example/` and served by GitHub Pages from the `gh-pages` branch. Update it after a release:

```sh
npm run demo
npm run demo:deploy
```
