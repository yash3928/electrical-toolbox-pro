const CACHE_NAME = 'electric-toolbox-pwa-v10.20.3';
const APP_ASSETS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './database.js',
  './tariff.json',
  './manifest.json',
  './icon-lightning.svg',
  './icon-lightning-192.png',
  './icon-lightning-512.png',
  './apple-touch-icon.png',
  './favicon.png',
  './favicon-16.png',
  './favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Cache only real app files; a missing optional asset must not block installation.
    await Promise.all(APP_ASSETS.map(async (url) => {
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (response.ok) await cache.put(url, response);
      } catch (_) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('electric-toolbox-pwa-') && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    try {
      const response = await fetch(event.request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(event.request, response.clone()).catch(() => {});
      }
      return response;
    } catch (_) {
      return cached || caches.match('./index.html');
    }
  })());
});
