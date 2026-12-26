const CACHE_NAME = 'forge-v41';
const ASSETS = [
  './',
  './index.html',
  './diet.html',
  './manifest.json',
  './forge.css',
  './forge-data.js', './forge-log.js',
  './forge-lifts.js',
  './forge-athlete.js',
  './forge-story.js',
  './athlete.bin',
  './athlete-skin.webp',
  './athlete-norm.webp',
  './athlete-kit.webp',
  './forge-motion.js',
  './forge-store.js', './forge-day.js',
  './forge-act.js',
  './forge.js',
  './forge-health.js',
  './forge-coach.js',
  './forge-food.js', './forge-tune.js',
  './forge-whoop.js', './forge-week.js', './forge-photos.js', './forge-share.js', './forge-voice.js', './forge-scan.js', './forge-return.js', './forge-past.js', './forge-sound.js', './forge-rules.js', './forge-tips.js', './forge-rep.js', './forge-cam.js', './forge-pose.js', './forge-shop.js', './forge-safe.js', './forge-eat.js', './forge-why.js', './forge-visit.js', './forge-remind.js',
  './icons/panther-face.png'
];

/* the database library and the fonts come from other sites. Kept too, but a hiccup there must not stop FORGE from installing. */
const OTHER = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.0/dist/umd/supabase.min.js',
  'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@300;400;600;700;800;900&family=Space+Grotesk:wght@300;400;500;600;700&display=swap'
];
/* the camera's files are big, change rarely and load only when the camera is first opened. They live in their own store, which app updates leave alone */
const POSE = 'pose-v1';
const KEEP = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

/* save the whole version before using any of it, so files from two versions never mix */
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(async c => {
    await c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })));
    await Promise.all(OTHER.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => {})));
    await self.skipWaiting();
  }));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('forge-') && k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/* the phone's copy first: opens at once in airplane mode and on a weak gym signal. New versions arrive when sw.js changes. */
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), own = url.origin === self.location.origin;
  if (e.request.method !== 'GET' || !(own || KEEP.includes(url.hostname))) return;
  if (own && url.pathname.includes('/pose/')) { e.respondWith(caches.open(POSE).then(c => c.match(e.request, { ignoreSearch: true, ignoreVary: true })).then(hit => hit || fetch(e.request))); return; }
  e.respondWith(caches.open(CACHE_NAME).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: own, ignoreVary: true }); if (hit) return hit;
    try { const r = await fetch(e.request); if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; }
    catch (err) { if (e.request.mode === 'navigate') { const home = await c.match('./index.html'); if (home) return home; } throw err; }
  }));
});

/* a nudge carries no text. The words were saved by the app on this phone, so take the one that is due now */
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let n = null; try { const c = await caches.open('notes'), r = await c.match('./notes.json'), now = Date.now(); if (r) n = (await r.json()).filter(x => x.at <= now + 6e5 && x.at > now - 216e5).pop(); } catch { /* the plain message below still works */ }
    await self.registration.showNotification(n ? n.t : 'FORGE', { body: n ? n.s : 'Open FORGE for today’s call.', icon: './icons/icon-192.png', tag: 'forge' });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const w = l.find(c => c.url.startsWith(self.registration.scope)); return w ? w.focus() : self.clients.openWindow('./'); }));
});
