// Offline cache for Flight Arcade. When adding a game: add its file to FILES and bump VERSION.
const VERSION = 'flight-arcade-v8';
const FILES = [
  './', 'cloud-orchard.html', 'accessibility.css', 'controls.js', 'index.html', 'dots.html', 'runner.html', 'platformer.html', 'launcher.html', 'climber.html', 'maze.html', 'know-us.html', 'last-gate.html', 'brick-burst.html', 'sky-puck.html', 'chess.html', 'wordsmith.html', 'words.js',
  'wildward/index.html', 'wildward/app.js', 'wildward/style.css', 'wildward/manifest.webmanifest',
  'manifest.webmanifest', 'icon-512.png', 'apple-touch-icon.png',
];

// 'reload' skips the browser's 10-minute HTTP cache, so an update never stores old files under the new VERSION.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache first (works in airplane mode); refresh the cache in the background when online.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(e.request, {ignoreSearch: true});
    const net = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || new Response('Offline and not cached yet', {status: 503});
  }));
});
