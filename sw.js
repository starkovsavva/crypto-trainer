const root = new URL('./', self.location.href).href;
const prefix = `crypto-trainer:${encodeURIComponent(root)}:v`;
const version = prefix + '3'; // Bump whenever any file below changes.
const shell = new Set([
  'index.html', 'style.css', 'app.js', 'engine.js', 'icons.js', 'app.webmanifest',
  'assets/bank.json', 'assets/ru.woff2', 'assets/latin.woff2',
  'assets/logo.svg', 'assets/alps.webp', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/diagrams/backup.png', 'assets/diagrams/equal-blocks.png', 'assets/diagrams/hybrid.png',
  ...Array.from({ length: 15 }, (_, i) => `assets/originals/image${i + 1}.png`)
].map(path => root + path));

// Install atomically. Leave the prior worker active while its tabs are open.
self.addEventListener('install', event => {
  const requests = [...shell].map(url => new Request(url, {
    cache: 'reload', mode: 'same-origin', redirect: 'error'
  }));
  event.waitUntil(caches.open(version).then(cache => cache.addAll(requests)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== version)
      .map(k => caches.delete(k)));
    if (self.registration.scope === root) await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.hash = '';
  if (request.mode === 'navigate') url.search = '';
  const key = url.href === root ? root + 'index.html' : url.href;
  if (!shell.has(key)) return;
  event.respondWith(caches.match(key, { cacheName: version })
    .then(response => response || fetch(request)));
});
