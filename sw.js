/* Hunch service worker — generated at build (see vite.config.ts). */
const VERSION = '4d2926413d';
const SHELL = `hunch-shell-${VERSION}`;
// Bump when already-published puzzle content is replaced, so devices drop the old copy.
const PUZZLES = 'hunch-puzzles-v4';
const BASE = "/"; // e.g. '/' or '/hunch/'
const PRECACHE = ["/","/assets/index-CyWPjaPo.js","/brand/polite-carrot-logo.svg","/brand/polite-carrot-name.svg","/favicon.ico","/icons/apple-touch-icon.png","/icons/favicon-32.png","/icons/favicon-96.png","/icons/icon-192.png","/icons/icon-512.png","/icons/icon-maskable-512.png","/icons/icon.svg","/index.html","/manifest.webmanifest"];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('hunch-shell-') && k !== SHELL) || (k.startsWith('hunch-puzzles-') && k !== PUZZLES)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Daily puzzles: cache-first, refreshed in the background. The app prefetches
  // tomorrow's file, so the next day's puzzle is available offline.
  if (url.pathname.startsWith(BASE + 'puzzles/')) {
    event.respondWith(
      caches.open(PUZZLES).then(async (cache) => {
        const cached = await cache.match(req, { ignoreSearch: true, ignoreVary: true });
        const network = fetch(req)
          .then((res) => {
            if (res.ok) cache.put(url.pathname, res.clone());
            return res;
          })
          .catch(() => cached || Response.error());
        if (cached) {
          event.waitUntil(network.catch(() => {}));
          return cached;
        }
        return network;
      }),
    );
    return;
  }

  // Answer pages and other static HTML: straight to the network.
  if (url.pathname.startsWith(BASE + 'answers/') || url.pathname.startsWith(BASE + 'd/')) return;

  // App shell: navigations are served index.html from cache (instant, offline);
  // a new deploy installs a new worker and is picked up on the next launch.
  if (req.mode === 'navigate') {
    event.respondWith(caches.match(BASE, { ignoreVary: true }).then((hit) => hit || fetch(req)));
    return;
  }
  event.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req)));
});
