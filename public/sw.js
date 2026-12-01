/* Ricota service worker: keeps the app shell and every compendium page you
 * have opened available offline. Supabase (other origin) is never cached. */
const VERSION = 'ricota-2.2.1';
const SHELL = `${VERSION}-shell`;
const STATIC = `${VERSION}-static`;
const DATA = 'ricota-pf2e-data-v1';
const KEEP = [SHELL, STATIC, DATA];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(['/', '/manifest.webmanifest']))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const put = (cacheName, request, response) => {
  if (response && response.ok && response.type === 'basic') {
    const copy = response.clone();
    caches.open(cacheName).then((cache) => cache.put(request, copy));
  }
  return response;
};

// Compendium data: answer from cache at once, refresh in the background.
const staleWhileRevalidate = (event, cacheName) =>
  caches.open(cacheName).then((cache) =>
    cache.match(event.request).then((hit) => {
      const fresh = fetch(event.request)
        .then((res) => put(cacheName, event.request, res))
        .catch(() => hit);
      if (hit) {
        event.waitUntil(fresh.then(() => undefined));
        return hit;
      }
      return fresh;
    }),
  );

// Hashed bundles never change: cache first.
const cacheFirst = (event, cacheName) =>
  caches
    .match(event.request)
    .then((hit) => hit || fetch(event.request).then((res) => put(cacheName, event.request, res)));

// Pages: always try the network so updates arrive; fall back to the shell.
const networkFirstPage = (event) =>
  fetch(event.request)
    .then((res) => put(SHELL, '/', res))
    .catch(() => caches.match('/', { cacheName: SHELL }).then((hit) => hit || Response.error()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') return event.respondWith(networkFirstPage(event));
  if (url.pathname.startsWith('/pf2e-data/')) return event.respondWith(staleWhileRevalidate(event, DATA));
  if (url.pathname.startsWith('/_expo/') || url.pathname.startsWith('/assets/'))
    return event.respondWith(cacheFirst(event, STATIC));
  if (
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/favicon.ico'
  )
    return event.respondWith(staleWhileRevalidate(event, STATIC));
});
