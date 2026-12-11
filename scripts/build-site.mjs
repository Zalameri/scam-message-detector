// Copies exactly the files the app needs into _site/ (used by the GitHub Pages workflow).
// The file list is read from sw.js (the same list the service worker caches), so the two cannot drift apart.
import { readFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function siteFiles(root) {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const block = /const FILES = \[([\s\S]*?)\];/.exec(sw);
  if (!block) throw new Error('FILES list not found in sw.js');
  const files = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './');
  return [...new Set([...files, 'sw.js'])];
}

export function buildSite(root, out) {
  rmSync(out, { recursive: true, force: true });
  for (const f of siteFiles(root)) {
    mkdirSync(dirname(join(out, f)), { recursive: true });
    copyFileSync(join(root, f), join(out, f));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  buildSite(root, join(root, '_site'));
  console.log('site written to _site/');
}
