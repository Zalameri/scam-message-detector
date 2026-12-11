import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('site build: output holds every file the page and the service worker need', () => {
  execFileSync('npx', ['tsc'], { cwd: root });
  const out = mkdtempSync(join(tmpdir(), 'site-'));
  try {
    execFileSync('node', ['-e', `import('${join(root, 'scripts/build-site.mjs')}').then(m => m.buildSite('${root}', '${out}'))`]);
    for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'dist/app.js', 'css/style.css', 'icons/icon-512.png']) {
      assert.ok(existsSync(join(out, f)), `${f} is in the site`);
    }
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    for (const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
      const ref = m[1]!;
      if (/^(https?:|data:)/.test(ref)) continue;
      assert.ok(existsSync(join(out, ref)), `index.html references ${ref}, which must exist in the site`);
    }
    assert.ok(!existsSync(join(out, 'tests')), 'tests are not published');
    assert.ok(!existsSync(join(out, 'node_modules')), 'node_modules is not published');
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
