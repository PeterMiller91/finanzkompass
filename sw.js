// Service Worker: App-Dateien für den Offline-Betrieb zwischenspeichern.
// Eigene Dateien: erst Netz, dann Cache – so kommt ein "git pull" auf dem Server sofort an.
// CDN (Texterkennung, Schrift): erst Cache, dann Netz.
// Bei Änderungen an der Liste VERSION erhöhen.

const VERSION = 'fk-v1';
const SHELL = [
  './', 'index.html', 'app.html', 'manifest.webmanifest',
  'css/style.css', 'css/mobile.css',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/icon-maskable.png',
  'src/main.js', 'src/mobile.js', 'src/analysis.js', 'src/categories.js', 'src/entries.js', 'src/format.js',
  'src/importer.js', 'src/insights.js', 'src/normalize.js', 'src/ocr.js', 'src/projection.js',
  'src/receipt.js', 'src/sample.js', 'src/storage.js',
];
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  if (url.origin !== self.location.origin) return;
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
