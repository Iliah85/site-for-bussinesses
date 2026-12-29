/* Network first, so a new version shows up on the next open; the cache keeps the app working offline. */
const CACHE = 'hemo-studio-14';
const FILES = ['./', 'app.css', 'path.js', 'board.js', 'cloud.js', 'link.js', 'workers.js', 'app.js', 'manifest.webmanifest', 'icons/h-192.png', 'icons/h-512.png',
  'fonts/estedad-arabic-wght-normal.woff2', 'fonts/estedad-latin-wght-normal.woff2', 'fonts/handjet-arabic-wght-normal.woff2', 'fonts/handjet-latin-wght-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('hemo-studio-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => {
    if (r.ok && !e.request.url.includes('?')) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ||
    (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
