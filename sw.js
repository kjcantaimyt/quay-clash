// Offline support for the installable web app build. Network-first for the
// game's own files (so updates arrive immediately), falling back to the cache
// when offline. Online play still needs a connection, of course.
const CACHE = 'quay-clash-1.4.0';
const SHELL = ['./', './index.html', './style.css', './manifest.webmanifest', './src/main.js', './assets/icons/icon-192.png', './assets/voice/manifest.json', './assets/sfx/manifest.json', './assets/music/manifest.json'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/health' || u.pathname.startsWith('/ws')) return;
  e.respondWith(fetch(e.request).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))));
});
