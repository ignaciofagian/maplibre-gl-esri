#!/usr/bin/env node
// Builds the live demo: each package's example as a static page, plus the landing page.
//
//   node scripts/build-demo.mjs [--base /maplibre-gl-esri/]
//
// Output goes to demo-dist/; `npm run demo:deploy` publishes it to GitHub Pages.

import { cpSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const PACKAGES = ['maplibre-gl-esri-renderers', 'maplibre-gl-esri-dynamic', 'maplibre-gl-esri-features'];

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const baseIndex = process.argv.indexOf('--base');
const base = baseIndex === -1 ? '/maplibre-gl-esri/' : process.argv[baseIndex + 1];
const out = join(root, 'demo-dist');

rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'demo'), out, { recursive: true });
cpSync(join(root, 'docs', 'images'), join(out, 'images'), { recursive: true });

for (const name of PACKAGES) {
  await build({
    configFile: false,
    root: join(root, 'packages', name, 'example'),
    base: `${base}${name}/`,
    logLevel: 'warn',
    // MapLibre alone is about 800 kB minified.
    build: { outDir: join(out, name), emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  });
  console.log(`built ${name}`);
}
