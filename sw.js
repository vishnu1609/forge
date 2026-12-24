const CACHE_NAME = 'forge-v26';
const ASSETS = [
  './',
  './index.html',
  './diet.html',
  './manifest.json',
  './forge.css',
  './forge-lifts.js',
  './forge-athlete.js',
  './athlete.bin',
  './athlete-skin.webp',
  './athlete-norm.webp',
  './athlete-kit.webp',
  './forge-motion.js',
  './forge-store.js',
  './forge.js',
  './forge-health.js',
  './forge-coach.js',
  './forge-food.js', './forge-tune.js',
  './forge-whoop.js', './forge-week.js', './forge-photos.js', './forge-share.js', './forge-voice.js', './forge-scan.js', './forge-remind.js',
  './icons/panther-face.png'
];

// Install — cache core assets
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
  );
  self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch — network first, cache fallback (so Supabase always gets fresh data)
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Skip Supabase API calls — always go to network
  if (url.hostname.includes('supabase') || url.hostname.endsWith('openfoodfacts.org')) return;

  // Skip non-GET requests
  if (e.request.method !== 'GET') return;

  e.respondWith(
    /* always ask the server if FORGE's own files changed, so an update shows on the next open, not 10 minutes later */
    (url.origin === self.location.origin ? fetch(e.request, { cache: 'no-cache' }) : fetch(e.request))
      .then(response => {
        // Cache successful responses
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(e.request))
  );
});
