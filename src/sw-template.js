/* Service worker Darius: офлайн-кэш всей сборки. Генерируется при сборке (vite.config.ts). */
const VERSION = '__VERSION__';
const CACHE = `darius-${VERSION}`;
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('darius-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

// Сначала свой кэш (только своей версии — страница и файлы всегда из одной сборки), затем сеть.
// ignoreVary: модульный скрипт запрашивается с заголовком Origin, а сервер может прислать Vary: Origin.
const MATCH = { ignoreSearch: true, ignoreVary: true };

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const key = req.mode === 'navigate' ? './' : req;
  event.respondWith(
    caches.open(CACHE).then((c) => c.match(key, MATCH)).then((r) => r || fetch(req)),
  );
});
