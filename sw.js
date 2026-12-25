/* GTArge service worker: offline spelen na het eerste bezoek (de muziek van Radio Arge. wordt niet in de cache gezet: te groot) */
const CACHE = 'gtarge-v13';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'assets/arge-logo.svg', 'assets/arge-logo-pixel.png', 'assets/title-gtarge.png',
  'icons/icon-192.png', 'icons/icon-512.png', 'fonts/jersey-15-latin-400-normal.woff2', 'fonts/jersey-10-latin-400-normal.woff2',
  'js/core.js', 'js/audio.js', 'js/sprites.js', 'js/maps.js', 'js/content.js', 'js/game.js', 'js/extras.js', 'js/missions.js', 'js/tracks.js', 'js/radio.js', 'js/render.js',
  'js/vendor/three.min.js', 'js/r3d_tex.js', 'js/r3d_geo.js', 'js/r3d_world.js', 'js/r3d.js', 'js/r3d_dyn.js', 'js/ui.js', 'js/main.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // muziek (en alle 'Range'-verzoeken van audio/video) gaan rechtstreeks naar het netwerk
  if (req.headers.has('range') || /\/assets\/music\//.test(req.url)) return;
  // netwerk eerst (altijd de nieuwste versie), cache als terugvaloptie
  e.respondWith(fetch(req).then((r) => { if (r.ok && r.status === 200) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; }).catch(() => caches.match(req)));
});
