const CACHE_NAME = 'electrical-toolbox-v10.59.2';
const APP_ASSETS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './database.js',
  './tariff.json',
  './assets/menu-integrated-materials.webp',
  './assets/menu-individual-materials.webp',
  './assets/menu-calculator.webp',
  './assets/menu-converter.webp',
  './assets/menu-saving.webp',
  './assets/menu-catalog.webp',
  './assets/menu-guide.webp',
  './assets/menu-tariff.webp',
  './assets/catalog/01-cable.jpg',
  './assets/catalog/02-terminal-block.jpg',
  './assets/catalog/03-crimping-tool.jpg',
  './assets/catalog/04-multimeter.jpg',
  './assets/catalog/05-strut-channel.jpg',
  './assets/catalog/06-clamp.jpg',
  './assets/catalog/07-conduit.jpg',
  './assets/catalog/08-long-nose-pliers.jpg',
  './assets/catalog/09-insulated-screwdriver.jpg',
  './assets/catalog/10-ct.jpg',
  './assets/catalog/11-pt.jpg',
  './assets/catalog/12-push-button.jpg',
  './assets/catalog/13-float-switch.jpg',
  './assets/catalog/14-limit-switch.jpg',
  './assets/catalog/15-contactor.jpg',
  './assets/catalog/16-mccb.jpg',
  './assets/catalog/tool-long-nose-pliers.jpg',
  './assets/catalog/tool-diagonal-cutter.jpg',
  './assets/catalog/tool-combination-pliers.jpg',
  './assets/catalog/tool-wire-stripper.jpg',
  './assets/catalog/tool-manual-crimper.jpg',
  './assets/catalog/tool-hydraulic-crimper.jpg',
  './assets/catalog/tool-cable-cutter.jpg',
  './assets/catalog/tool-insulated-screwdriver-set.jpg',
  './assets/catalog/tool-precision-screwdriver-set.jpg',
  './assets/catalog/tool-digital-multimeter.jpg',
  './assets/catalog/tool-clamp-meter.jpg',
  './assets/catalog/tool-voltage-tester.jpg',
  './assets/catalog/tool-phase-sequence-tester.jpg',
  './assets/catalog/tool-insulation-tester.jpg',
  './assets/catalog/tool-loop-calibrator.jpg',
  './assets/catalog/tool-signal-generator.jpg',
  './assets/equipment/ig5a.svg', './assets/equipment/is7.svg', './assets/equipment/s100.svg', './assets/equipment/h100.svg', './assets/equipment/g100.svg', './assets/equipment/eocr_analog.svg', './assets/equipment/eocr_digital.svg',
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
