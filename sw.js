/**
 * Offline KidNet — Cache-First Service Worker.
 *
 * Precaches every local application asset so tablets can run Offline KidNet
 * completely offline after the first load. Cross-origin requests fail closed.
 *
 * Version bump invariant: increment CACHE_NAME whenever any precached file
 * changes so the activate handler removes stale caches cleanly.
 */

const CACHE_NAME = 'kidnet-offline-v4';

/** Exact list of local static assets required for a 100% offline boot. */
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icons/icon.svg',
  './assets/audio/manifest.json',
  './css/styles.css',
  './js/app.js',
  './js/core/audio.js',
  './js/core/i18n.js',
  './js/core/sha256.js',
  './js/core/state.js',
  './js/core/caregiver.js',
  './js/data/svg_library.js',
  './js/i18n/bg.json',
  './js/i18n/en.json',
  './js/i18n/bg.js',
  './js/i18n/en.js',
  './js/modules/explore.js',
  './js/modules/vehicles.js',
  './js/modules/learn.js',
  './js/modules/alphabet.js',
  './js/modules/counting.js',
  './js/modules/play.js',
  './js/modules/shadow_match.js',
  './js/modules/sorting.js',
  './js/modules/create.js',
  './js/modules/coloring.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
      .catch((error) => {
        console.error('[KidNet SW] Precache failed during install:', error);
        throw error;
      }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim())
      .catch((error) => {
        console.error('[KidNet SW] Cache cleanup failed during activate:', error);
        throw error;
      }),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle GET requests; fail closed on non-GET fetches outside the app.
  if (request.method !== 'GET') {
    return;
  }

  let requestUrl;
  try {
    requestUrl = new URL(request.url);
  } catch (error) {
    console.error('[KidNet SW] Invalid request URL rejected:', request.url, error);
    event.respondWith(Response.error());
    return;
  }

  // Hard fail-closed policy: block every cross-origin request.
  if (requestUrl.origin !== self.location.origin) {
    console.warn('[KidNet SW] Blocked cross-origin request:', requestUrl.href);
    event.respondWith(Response.error());
    return;
  }

  // Normalize local audio clip requests without Range headers so full 200 OK
  // MP3 responses cache cleanly in Cache Storage for offline playback.
  const isLocalAudioClip =
    requestUrl.pathname.includes('/assets/audio/') && requestUrl.pathname.endsWith('.mp3');
  const cacheRequest = isLocalAudioClip
    ? new Request(requestUrl.href, { method: 'GET', credentials: 'same-origin' })
    : request;

  event.respondWith(
    caches
      .match(cacheRequest, { ignoreSearch: true })
      .then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(cacheRequest)
          .then((networkResponse) => {
            if (
              networkResponse &&
              networkResponse.status === 200 &&
              networkResponse.type === 'basic'
            ) {
              const responseClone = networkResponse.clone();
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(cacheRequest, responseClone))
                .catch((cacheError) => {
                  console.error('[KidNet SW] Failed to cache response:', requestUrl.href, cacheError);
                });
            }
            return networkResponse;
          })
          .catch((networkError) => {
            console.warn('[KidNet SW] Offline fallback triggered for:', requestUrl.href, networkError);
            if (request.mode === 'navigate') {
              return caches.match('./index.html');
            }
            return Response.error();
          });
      })
      .catch((error) => {
        console.error('[KidNet SW] Fetch handler error:', requestUrl.href, error);
        return Response.error();
      }),
  );
});
