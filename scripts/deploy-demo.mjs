#!/usr/bin/env node
// Publishes demo-dist/ to the gh-pages branch, which GitHub Pages serves.
// Run `npm run demo` first; pushes with the credentials of the local git.

import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'demo-dist');
if (!existsSync(join(out, 'index.html'))) {
  console.error('No demo-dist/index.html. Run `npm run demo` first.');
  process.exit(1);
}

const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' }).trim();
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const git = (...args) => execFileSync('git', args, { cwd: out, stdio: 'inherit' });

writeFileSync(join(out, '.nojekyll'), '');
rmSync(join(out, '.git'), { recursive: true, force: true });
try {
  git('init', '-q', '-b', 'gh-pages');
  git('add', '-A');
  git('commit', '-q', '-m', `Deploy demo from ${commit}`);
  git('push', '-q', '-f', remote, 'gh-pages');
} finally {
  rmSync(join(out, '.git'), { recursive: true, force: true });
}
console.log('Pushed to gh-pages; GitHub Pages updates in about a minute.');
