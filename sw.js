'use strict';
// Keeps the whole app on the phone so it opens without a connection. Change VERSION whenever a file changes.
const VERSION = 'gym-3';
const FILES = ['./', 'index.html', 'app.js', 'figures.js', 'foods.js', 'store.js', 'manifest.webmanifest', 'fonts/hebrew.woff2', 'fonts/latin.woff2', 'vendor/zxing.js', 'vendor/zxing_reader.wasm', 'icons/192.png', 'icons/512.png', 'icons/apple.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(async f => {
  // The version in the address keeps an older copy on the way here from being stored as the new one.
  const r = await fetch(new Request(`${f}?v=${VERSION}`, { cache: 'reload' }));
  if (!r.ok) throw new Error(f);
  await c.put(f, r);
}))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('gym-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await c.match('./')) || fetch(e.request)));
});
