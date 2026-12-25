// Offline cache for Flight Arcade. When adding a game: add its file to FILES and bump VERSION.
const VERSION = 'flight-arcade-v10';
const FILES = [
  './', 'cloud-orchard.html', 'accessibility.css', 'controls.js', 'index.html', 'dots.html', 'runner.html', 'platformer.html', 'launcher.html', 'climber.html', 'maze.html', 'know-us.html', 'last-gate.html', 'brick-burst.html', 'sky-puck.html', 'chess.html', 'wordsmith.html', 'words.js',
  'wildward/', 'wildward/index.html', 'wildward/app.js', 'wildward/style.css', 'wildward/manifest.webmanifest',
  'manifest.webmanifest', 'icon-512.png', 'apple-touch-icon.png',
];

// 'reload' skips the browser's 10-minute HTTP cache, so an update never stores old files under the new VERSION.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

// Other sites can share this address's storage: remove only this arcade's own old caches.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('flight-arcade-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache first (works in airplane mode). Cached files never change under one VERSION: refreshing them
// one by one could pair a new page with an old script, or put an old copy back after an update.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(VERSION).then(cache => cache.match(e.request, {ignoreSearch: true})).catch(() => null)
    .then(hit => hit || fetch(e.request).catch(() => new Response('Offline and not cached yet', {status: 503}))));
});
