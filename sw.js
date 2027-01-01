const CACHE_NAME = 'ops-pwa-v6-exp24-design53-doors2-plans3-web1-books4-shop1';
const SHELL_ASSETS = [
  '/app.html',
  '/index.html',
  '/calculators.html',
  '/design-system.css',
  '/ops-design.css',
  '/ops-design.js',
  '/ops-circle.css',
  '/ops-circle.js',
  '/ops-plan.js',
  '/plans.js',
  '/plan-doors.js',
  '/home.css',
  '/home-model.js',
  '/home-scene.js',
  '/marketing.js',
  '/assets/fonts/dm-sans-latin-wght-normal.woff2',
  '/assets/fonts/newsreader-latin-wght-normal.woff2',
  '/ops-exp2.js',
  '/quick-note.js',
  '/visual-3d.js',
  '/widget.js',
  '/co-build.js',
  '/auth-gate.js',
  '/web-handover.js',
  '/ops-trust-layer.js',
  '/manifest.json',
  '/assets/ops-pwa-192.png',
  '/assets/ops-pwa-512.png',
];

const API_PREFIXES = [
  '/api/', '/auth/', '/exp2/', '/v2/', '/ledger/', '/profit/', '/ads/',
  '/tax/', '/cobuild/', '/demo/', '/shopify/', '/billing/', '/feedback',
  '/ops-hq/', '/version', '/release-manifest', '/health',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {})));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'CLEAR_USER_CACHE') {
    caches.delete(CACHE_NAME).catch(() => {});
  }
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== 'GET'
    || url.origin !== self.location.origin
    || API_PREFIXES.some((p) => url.pathname.startsWith(p))
  ) {
    return;
  }
  event.respondWith(
    fetch(event.request) // _headers decide: pages are always fetched, scripts and styles are checked for changes
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: false }))
  );
});
