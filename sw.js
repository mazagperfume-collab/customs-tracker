/* ============================================================
   Service Worker — تشغيل بدون إنترنت
   عند نشر تحديث: غيّر CACHE_VERSION
   ============================================================ */

const CACHE_VERSION = 'takhlees-v28';

const ASSETS = [
  './',
  './index.html',
  './css/app.css',
  './js/main.js',
  './js/util.js',
  './js/db.js',
  './js/store.js',
  './js/calc.js',
  './js/schema.js',
  './js/install.js',
  './js/attach.js',
  './js/views/home.js',
  './js/views/files.js',
  './js/views/file.js',
  './js/views/form.js',
  './js/views/settings.js',
  './js/views/reports.js',
  './js/views/guarantees.js',
  './js/views/settlements.js',
  './js/views/settlement.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
    })
  );
});
