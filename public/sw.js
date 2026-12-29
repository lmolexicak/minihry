const CACHE_NAME = 'minihry-v11';

const PRECACHE_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/css/style.css?v=9',
  '/js/app.js?v=9',
  '/js/storage.js',
  '/js/sound.js',
  '/js/icons-svg.js',
  '/js/games/tictactoe-engine.js',
  '/js/games/tictactoe-ui.js',
  '/js/games/logik-engine.js',
  '/js/games/logik-ui.js',
  '/js/games/sudoku-engine.js',
  '/js/games/sudoku-ui.js',
  '/js/games/mlyn-engine.js',
  '/js/games/mlyn-ui.js',
  '/js/games/dots-engine.js',
  '/js/games/dots-ui.js',
  '/js/games/mancala-engine.js',
  '/js/games/mancala-ui.js'
];

function cleanResponse(response) {
  if (!response || !response.redirected) {
    return response;
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = cleanResponse(res.clone());
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy));
            return cleanResponse(res);
          }
          return caches.match('/').then((cached) => (cached ? cleanResponse(cached) : cleanResponse(res)));
        })
        .catch(() => caches.match('/').then(cleanResponse))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((res) => {
        if (res && res.ok && res.type === 'basic' && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return res;
      });
    })
  );
});
