# Contributing

Contributions are welcome. Bug reports that include a service to reproduce them are particularly
valuable: ArcGIS services vary considerably, and a real `?f=json` response settles most questions.

## Setup

```sh
git clone https://github.com/ignaciofagian/maplibre-gl-esri.git
cd maplibre-gl-esri
npm install
```

Node.js 20.19 or later is required. The repository is an npm workspaces monorepo; each package
lives in `packages/<name>` with its own `package.json`, configuration, README and CHANGELOG.

Before opening a pull request, run the full set of checks locally:

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

Each package has an example map for manual testing (`npm run dev -w <package>`).

## Tests mirror `src/`

Every module has its tests at the same path under `tests/`: `src/renderers/class-breaks.ts` is
tested in `tests/renderers/class-breaks.test.ts`. Real service responses used as input go in
`tests/fixtures/`, trimmed to what the test needs. Tests never access the network; mock `fetch`
instead.

A bug fix must include a test that fails without the fix.

## Adding a case

Each kind of input has a single registry, so supporting a new case is usually one registry entry
plus its test. [docs/architecture.md](./docs/architecture.md) describes the registries and walks
through adding a symbol, a renderer and a label placement.

What cannot be drawn exactly should be approximated and reported through the `warnings` that the
functions return, never dropped silently. Document the behavior in [docs/](./docs) (in particular
[docs/warnings.md](./docs/warnings.md)) and add an entry to the package's `CHANGELOG.md` under the
unreleased version.

## Commits and pull requests

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/), with the
package as scope:

```
feat(renderers): support dictionary renderers
fix(dynamic): keep layerDefs when the view changes
docs: explain the release process
```

Keep each pull request focused on a single change. Describe what it fixes or adds and how it was
verified. For rendering changes, include a screenshot next to the image the server draws.

## Releases

Maintainers publish releases; see [RELEASING.md](./RELEASING.md).
