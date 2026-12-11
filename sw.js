/* GTArge service worker: offline spelen na het eerste bezoek */
const CACHE = 'gtarge-v1';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'assets/arge-logo.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/core.js', 'js/sprites.js', 'js/maps.js', 'js/content.js', 'js/game.js', 'js/missions.js', 'js/render.js', 'js/ui.js', 'js/main.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // netwerk eerst (altijd de nieuwste versie), cache als terugvaloptie
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
