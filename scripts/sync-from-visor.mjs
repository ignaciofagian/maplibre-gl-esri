#!/usr/bin/env node
// Copies the plugins from the visor monorepo, where they are developed today,
// into packages/, then patches each package.json with this repository's
// metadata. Safe to run again: managed entries are replaced, nothing else is.
//
//   node scripts/sync-from-visor.mjs [path/to/visor]
//
// The visor path defaults to $VISOR_PATH, then to ~/Downloads/app (1)/visor.

import { cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'ignaciofagian/maplibre-gl-esri';
const AUTHOR = 'Ignacio Fagian';
const PACKAGES = ['maplibre-gl-esri-renderers', 'maplibre-gl-esri-dynamic', 'maplibre-gl-esri-features'];

// Directories copied whole, and root files copied one by one.
const DIRS = ['src', 'tests', 'example'];
const FILES = ['package.json', 'README.md', 'CHANGELOG.md', 'LICENSE'];
const CONFIG = /^(tsconfig(\..+)?\.json|vite\.config\.[cm]?[jt]s|vitest\.config\.[cm]?[jt]s)$/;
const EXCLUDED = new Set(['node_modules', 'dist', '.vite']);

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const visor = resolve(process.argv[2] ?? process.env.VISOR_PATH ?? join(homedir(), 'Downloads', 'app (1)', 'visor'));

if (!existsSync(join(visor, 'packages'))) {
  console.error(`No packages/ folder in ${visor}. Pass the visor path as the first argument.`);
  process.exit(1);
}

/** Fields this repository owns; applied on top of the visor's package.json. */
function metadata(name) {
  return {
    author: AUTHOR,
    repository: { type: 'git', url: `git+https://github.com/${REPO}.git`, directory: `packages/${name}` },
    homepage: `https://github.com/${REPO}/tree/main/packages/${name}#readme`,
    bugs: { url: `https://github.com/${REPO}/issues` },
  };
}

/** Inserts the metadata right after `license`, keeping the rest of the key order. */
function patchPackageJson(file, name) {
  const source = JSON.parse(readFileSync(file, 'utf8'));
  const extra = metadata(name);
  const patched = {};
  for (const [key, value] of Object.entries(source)) {
    if (key in extra || key === 'publishConfig') continue;
    patched[key] = value;
    if (key === 'license') Object.assign(patched, extra);
  }
  if (!('author' in patched)) Object.assign(patched, extra);
  // Provenance is dropped: releases are published from a local machine.
  const { provenance: _provenance, ...publishConfig } = source.publishConfig ?? {};
  patched.publishConfig = { ...publishConfig, access: 'public' };
  writeFileSync(file, `${JSON.stringify(patched, null, 2)}\n`);
}

const skipExcluded = (src) => !EXCLUDED.has(basename(src)) && !src.endsWith('.tsbuildinfo');

for (const name of PACKAGES) {
  const from = join(visor, 'packages', name);
  const to = join(root, 'packages', name);
  if (!existsSync(from)) {
    console.error(`Missing ${from}`);
    process.exit(1);
  }

  const configs = readdirSync(from).filter((entry) => CONFIG.test(entry) && statSync(join(from, entry)).isFile());
  const managed = [...DIRS, ...FILES];

  // Remove what a previous sync wrote, so files deleted in the visor go away here too.
  if (existsSync(to)) {
    for (const entry of readdirSync(to)) {
      if (managed.includes(entry) || CONFIG.test(entry)) rmSync(join(to, entry), { recursive: true, force: true });
    }
  }

  let copied = 0;
  for (const entry of [...managed, ...configs]) {
    const source = join(from, entry);
    if (!existsSync(source)) {
      console.warn(`  ${name}: no ${entry} in the visor, skipped`);
      continue;
    }
    cpSync(source, join(to, entry), { recursive: true, filter: skipExcluded });
    copied++;
  }

  patchPackageJson(join(to, 'package.json'), name);
  console.log(`${name}: ${copied} entries copied from ${from}`);
}
