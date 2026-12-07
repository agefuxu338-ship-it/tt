importScripts('./offline-index.js');

const prefix = 'studio-shell-' + self.registration.scope + '|';
const cacheName = prefix + self.studioShell.version;
const files = new Set(self.studioShell.files.map(file => new URL(file, self.registration.scope).href));
const entry = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...files].map(url => new Request(url, {cache:'reload'})))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.hash = ''; // Every symbol in an SVG shares the same cached file.
  const isEntry = request.mode === 'navigate' &&
    (url.pathname === new URL(self.registration.scope).pathname || url.pathname === new URL(entry).pathname);
  const key = isEntry ? entry : url.href;
  if (!files.has(key)) return;
  event.respondWith(caches.open(cacheName).then(async cache => await cache.match(key) || fetch(request)));
});
