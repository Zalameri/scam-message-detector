import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));

test('manifest: installable on a phone (name, standalone, theme, real icons)', () => {
  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.display, 'standalone');
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  assert.ok(manifest.icons.some((i: { purpose: string }) => i.purpose === 'maskable'));
  for (const i of manifest.icons) assert.ok(existsSync(join(root, i.src)), `${i.src} exists`);
});

test('manifest: share target lets the Android share menu send a message to the app', () => {
  assert.equal(manifest.share_target.method, 'GET');
  assert.equal(manifest.share_target.params.text, 'text');
});

test('index.html links the manifest and the compiled app', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /rel="manifest"/);
  assert.match(html, /dist\/app\.js/);
  assert.match(html, /name="viewport"/);
});

test('service worker pre-caches every source module (so the app opens offline)', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  for (const f of ['app', 'lib/analyze', 'lib/bayes', 'lib/normalize', 'lib/rules', 'lib/urls', 'data/samples', 'data/training']) {
    assert.ok(sw.includes(`dist/${f}.js`), `sw.js lists dist/${f}.js`);
    assert.ok(existsSync(join(root, 'src', `${f}.ts`)), `src/${f}.ts exists`);
  }
});
