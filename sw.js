// Lets the game open without internet. Online visits always get the newest files;
// the saved copy is used when the network is not available or answers with an error page
// (for example a "checking your browser" or "blocked" page in front of the site).
const CACHE = 'chess-buddies-v1';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/main.js', 'js/engine.js', 'js/ai.js', 'js/ai-worker.js', 'js/computer.js', 'js/art.js', 'js/i18n.js', 'js/sound.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('chess-buddies-') && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = () => cache.match(request, { ignoreSearch: true });
    let fresh;
    try {
      fresh = await fetch(request);
    } catch (err) {
      const copy = await saved();
      if (copy) return copy;
      throw err;
    }
    if (fresh.ok) {
      event.waitUntil(cache.put(request, fresh.clone()));
      return fresh;
    }
    return (await saved()) ?? fresh;
  })());
});
