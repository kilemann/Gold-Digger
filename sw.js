// Gold Digger – service worker (offline). Bytt CACHE ved hver versjon.
const CACHE = 'gold-digger-0.10.0';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg',
  './src/main.js', './src/engine/constants.js', './src/engine/grid.js', './src/engine/physics.js',
  './src/engine/game.js', './src/engine/levels.js', './src/engine/stuck.js', './src/engine/replay.js', './src/ui/renderer.js', './src/ui/controls.js', './src/ui/miner.js', './src/ui/sound.js', './src/ui/haptics.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
