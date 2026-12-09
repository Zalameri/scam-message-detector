// Service worker: caches the app files so the detector opens offline.
const CACHE = 'scam-detector-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'dist/app.js', 'dist/lib/analyze.js', 'dist/lib/bayes.js', 'dist/lib/normalize.js', 'dist/lib/rules.js', 'dist/lib/urls.js',
  'dist/data/samples.js', 'dist/data/training.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // ignoreSearch: the share target opens index.html?text=..., which must still be served from the cache offline
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).catch(() => caches.match('index.html'))));
});
