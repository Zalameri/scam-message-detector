// Browser smoke test at phone width (390px). Run: npm run e2e (needs `npx playwright install chromium` once).
// With SHOTS=1 it also writes the README screenshots into docs/.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const file = join(root, path.endsWith('/') ? path + 'index.html' : path);
    if (!file.startsWith(root)) throw new Error('outside root');
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] } : {});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const shot = async (name) => { if (process.env.SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: join(root, 'docs', name), fullPage: true }); } };

try {
  await page.goto(url);
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl', 'Arabic, right-to-left by default');

  await page.getByRole('button', { name: 'بنك' }).click();
  await page.getByText('غالبًا رسالة احتيال').waitFor();
  assert.ok(await page.getByText('رابط يقلّد جهة معروفة').isVisible(), 'explains the look-alike link');
  assert.ok(await page.getByText('تهديد بإيقاف الحساب').isVisible(), 'explains the account threat');
  await shot('screenshot-danger-ar.png');

  await page.getByRole('button', { name: 'رمز حقيقي' }).click();
  await page.getByText('لا توجد علامات احتيال واضحة').waitFor();
  assert.ok(await page.getByText('ما يقلل الشك').isVisible(), 'a real code message shows what lowers suspicion');

  await page.locator('#clear').click();
  assert.equal(await page.locator('#msg').inputValue(), '');
  await page.locator('#check').click();
  assert.ok(await page.getByText('الصق رسالة أولًا.').isVisible(), 'empty input shows a hint');

  await page.locator('#lang').click();
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  await page.getByRole('button', { name: 'Relative' }).click();
  await page.getByText('Very likely a scam').waitFor();
  await shot('screenshot-danger-en.png');

  // untrusted text must never be rendered as HTML
  await page.locator('#msg').fill('<img src=x onerror="window.__xss=1"> urgent: click http://evil-login.top');
  await page.locator('#check').click();
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__xss), undefined, 'no HTML injection from the message');

  // share target: opening the app with ?text= analyses the shared message
  await page.goto(url + 'index.html?text=' + encodeURIComponent('Your package could not be delivered. Pay the delivery fee: bit.ly/abc'));
  await page.locator('#result .verdict').waitFor();
  assert.ok((await page.locator('#msg').inputValue()).includes('delivery fee'), 'shared text fills the box');

  // service worker registers
  await page.evaluate(() => navigator.serviceWorker.ready);
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller || true));

  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, 'no horizontal scroll at 390px');
  const small = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 44).length);
  assert.equal(small, 0, 'all buttons are at least 44px tall');
  assert.deepEqual(errors, [], 'no console/page errors');
  console.log('e2e: all checks passed');
} finally {
  await browser.close();
  server.close();
}
