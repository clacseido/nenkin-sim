const CACHE_PREFIX = 'nenkin-sim-';
const CACHE = CACHE_PREFIX + 'v1';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => {
    const obsolete = keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE);
    return Promise.all(obsolete.map((key) => caches.delete(key)));
  }).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});
