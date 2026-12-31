/**
 * Offline KidNet — Cache-First Service Worker.
 *
 * Precaches every local application asset and all 192 local neural audio clips
 * so tablets can run Offline KidNet 100% offline in airplane mode immediately
 * after installation. Cross-origin requests fail closed.
 *
 * Subpath-safe routing: every asset URL is resolved against
 * `self.registration.scope` so the app works identically at root (`/`) and
 * under GitHub Pages subpaths (e.g. `/kidnet-offline/`).
 *
 * Version bump invariant: increment CACHE_NAME whenever any precached file
 * changes so the activate handler removes stale caches cleanly.
 */

importScripts('./js/core/sw_range.js');

const CACHE_NAME = 'kidnet-offline-v23';
const AUDIO_PRECACHE_CONCURRENCY = 5;
const PROGRESS_BROADCAST_INTERVAL = 8;

/** Exact list of local static assets required for a 100% offline boot. */
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/audio/manifest.json',
  './assets/photos/manifest.json',
  './css/styles.css',
  './js/app.js',
  './js/core/audio.js',
  './js/core/sfx.js',
  './js/core/age_filter.js',
  './js/core/kid_home.js',
  './js/core/ui_prefs.js',
  './js/core/scaffolding.js',
  './js/core/media.js',
  './js/core/palette.js',
  './js/core/pointer_guard.js',
  './js/core/i18n.js',
  './js/core/sha256.js',
  './js/core/daily_mission.js',
  './js/core/screen_timer.js',
  './js/core/backup.js',
  './js/core/artwork_store.js',
  './js/core/state.js',
  './js/core/caregiver.js',
  './js/core/sw_range.js',
  './js/data/svg_library.js',
  './js/data/space_animal_svgs.js',
  './js/data/sticker_svgs.js',
  './js/i18n/bg.json',
  './js/i18n/en.json',
  './js/i18n/bg.js',
  './js/i18n/en.js',
  './js/modules/explore.js',
  './js/modules/deep_space.js',
  './js/modules/vehicles.js',
  './js/modules/dinosaurs.js',
  './js/modules/bedtime_stories.js',
  './js/modules/learn.js',
  './js/modules/animal_kingdom.js',
  './js/modules/professions.js',
  './js/modules/alphabet.js',
  './js/modules/phonics_syllables.js',
  './js/modules/word_builder.js',
  './js/modules/counting.js',
  './js/modules/visual_math.js',
  './js/modules/number_match.js',
  './js/modules/size_order.js',
  './js/modules/play.js',
  './js/modules/memory_match.js',
  './js/modules/logic_patterns.js',
  './js/modules/puzzles.js',
  './js/modules/tangram.js',
  './js/modules/robot_coder.js',
  './js/modules/seasons_dressup.js',
  './js/modules/shadow_match.js',
  './js/modules/sorting.js',
  './js/modules/maze.js',
  './js/modules/create.js',
  './js/modules/tracing.js',
  './js/modules/connect_dots.js',
  './js/modules/music_studio.js',
  './js/modules/coloring.js',
  './js/modules/stickers.js',
  './js/modules/sticker_sandbox.js',
  './js/modules/color_lab.js',
];

let activePrecachePromise = null;
let lastPrecacheError = null;

/**
 * Resolve a relative asset path strictly against `self.registration.scope`.
 * Ensures subpath deployments such as `/kidnet-offline/` never leak root `/` URLs.
 * @param {string} relPath
 * @returns {string}
 */
function resolveScopeUrl(relPath) {
  const scopeBase = (self.registration && self.registration.scope) || self.location.href;
  return new URL(relPath, scopeBase).href;
}

/** Return the list of scope-resolved core static asset URLs. */
function getCorePrecacheUrls() {
  return PRECACHE_ASSETS.map((relPath) => resolveScopeUrl(relPath));
}

/**
 * Create a clean same-origin GET Request without Range headers so Cache Storage
 * stores full `200 OK` payloads consistently.
 * @param {string} url
 * @returns {Request}
 */
function makeCanonicalRequest(url) {
  return new Request(url, { method: 'GET', credentials: 'same-origin' });
}

/**
 * Check whether `url` is already stored in `cache` with a valid `200 OK` status.
 * @param {Cache} cache
 * @param {string} url
 * @returns {Promise<boolean>}
 */
async function hasValidCachedEntry(cache, url) {
  const cached = await cache.match(makeCanonicalRequest(url), { ignoreSearch: true });
  return Boolean(cached && cached.status === 200);
}

/**
 * Load `assets/audio/manifest.json` (preferring Cache Storage, falling back to
 * network) and extract the sorted list of validated scope-resolved MP3 URLs.
 * @param {Cache} cache
 * @returns {Promise<string[]>}
 */
async function loadAudioClipUrls(cache) {
  const manifestUrl = resolveScopeUrl('./assets/audio/manifest.json');
  const manifestReq = makeCanonicalRequest(manifestUrl);

  let response = await cache.match(manifestReq, { ignoreSearch: true });
  if (!response || response.status !== 200) {
    try {
      const fetched = await fetch(manifestReq);
      if (fetched && fetched.status === 200 && fetched.type === 'basic') {
        await cache.put(manifestReq, fetched.clone());
        response = fetched;
      }
    } catch (error) {
      console.warn('[KidNet SW] Could not fetch audio manifest:', error);
      return [];
    }
  }

  if (!response) {
    return [];
  }

  let data;
  try {
    data = await response.clone().json();
  } catch (error) {
    console.error('[KidNet SW] Failed to parse audio manifest JSON:', error);
    return [];
  }

  if (!data || typeof data.clips !== 'object' || data.clips === null) {
    return [];
  }

  const uniqueUrls = new Set();
  for (const langClips of Object.values(data.clips)) {
    if (!langClips || typeof langClips !== 'object') {
      continue;
    }
    for (const relPath of Object.values(langClips)) {
      if (
        typeof relPath === 'string' &&
        relPath.startsWith('assets/audio/') &&
        relPath.endsWith('.mp3') &&
        !relPath.includes('..') &&
        !relPath.includes('://')
      ) {
        uniqueUrls.add(resolveScopeUrl(`./${relPath}`));
      }
    }
  }

  return Array.from(uniqueUrls).sort();
}

/**
 * Load `assets/photos/manifest.json` (preferring Cache Storage, falling back to
 * network) and extract the sorted list of validated scope-resolved WebP URLs.
 * @param {Cache} cache
 * @returns {Promise<string[]>}
 */
async function loadPhotoAssetUrls(cache) {
  const manifestUrl = resolveScopeUrl('./assets/photos/manifest.json');
  const manifestReq = makeCanonicalRequest(manifestUrl);

  let response = await cache.match(manifestReq, { ignoreSearch: true });
  if (!response || response.status !== 200) {
    try {
      const fetched = await fetch(manifestReq);
      if (fetched && fetched.status === 200 && fetched.type === 'basic') {
        await cache.put(manifestReq, fetched.clone());
        response = fetched;
      }
    } catch (error) {
      console.warn('[KidNet SW] Could not fetch photo manifest:', error);
      return [];
    }
  }

  if (!response) {
    return [];
  }

  let data;
  try {
    data = await response.clone().json();
  } catch (error) {
    console.error('[KidNet SW] Failed to parse photo manifest JSON:', error);
    return [];
  }

  if (!data || typeof data.photos !== 'object' || data.photos === null) {
    return [];
  }

  const uniqueUrls = new Set();
  for (const entry of Object.values(data.photos)) {
    const relPath = entry && typeof entry === 'object' ? entry.path : null;
    if (
      typeof relPath === 'string' &&
      relPath.startsWith('assets/photos/') &&
      relPath.endsWith('.webp') &&
      !relPath.includes('..') &&
      !relPath.includes('://')
    ) {
      uniqueUrls.add(resolveScopeUrl(`./${relPath}`));
    }
  }

  return Array.from(uniqueUrls).sort();
}

/**
 * Compute live offline cache readiness counters for core assets, audio clips, and photos.
 * @returns {Promise<{
 *   type: string,
 *   ready: boolean,
 *   cachedCore: number,
 *   totalCore: number,
 *   cachedAudio: number,
 *   totalAudio: number,
 *   cachedPhotos: number,
 *   totalPhotos: number,
 *   cacheVersion: string,
 *   inProgress: boolean,
 *   error: string | null
 * }>}
 */
async function getOfflineStatus() {
  const cache = await caches.open(CACHE_NAME);
  const coreUrls = getCorePrecacheUrls();
  const audioUrls = await loadAudioClipUrls(cache);
  const photoUrls = await loadPhotoAssetUrls(cache);

  let cachedCore = 0;
  for (const url of coreUrls) {
    if (await hasValidCachedEntry(cache, url)) {
      cachedCore += 1;
    }
  }

  let cachedAudio = 0;
  for (const url of audioUrls) {
    if (await hasValidCachedEntry(cache, url)) {
      cachedAudio += 1;
    }
  }

  let cachedPhotos = 0;
  for (const url of photoUrls) {
    if (await hasValidCachedEntry(cache, url)) {
      cachedPhotos += 1;
    }
  }

  const totalCore = coreUrls.length;
  const totalAudio = audioUrls.length;
  const totalPhotos = photoUrls.length;
  const ready =
    totalCore > 0 &&
    cachedCore === totalCore &&
    totalAudio > 0 &&
    cachedAudio === totalAudio &&
    totalPhotos > 0 &&
    cachedPhotos === totalPhotos;

  return {
    type: 'KIDNET_OFFLINE_STATUS',
    ready,
    cachedCore,
    totalCore,
    cachedAudio,
    totalAudio,
    cachedPhotos,
    totalPhotos,
    cacheVersion: CACHE_NAME,
    inProgress: Boolean(activePrecachePromise),
    error: lastPrecacheError,
  };
}

/**
 * Broadcast an offline readiness snapshot to every open KidNet window client.
 * @param {object} status
 */
async function broadcastOfflineStatus(status) {
  try {
    const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
    for (const client of clients) {
      client.postMessage(status);
    }
  } catch (error) {
    console.warn('[KidNet SW] Failed to broadcast offline status to clients:', error);
  }
}

/**
 * Reply cleanly to a page `postMessage` request via `MessageChannel` port or `event.source`.
 * @param {ExtendableMessageEvent} event
 * @param {object} payload
 */
function replyToMessage(event, payload) {
  if (event.ports && event.ports[0]) {
    event.ports[0].postMessage(payload);
    return;
  }
  if (event.source && typeof event.source.postMessage === 'function') {
    event.source.postMessage(payload);
  }
}

/**
 * Fetch and cache a single same-origin asset if not already validly cached.
 * @param {Cache} cache
 * @param {string} url
 * @returns {Promise<boolean>} True if present in cache after this call.
 */
async function ensureAssetCached(cache, url) {
  if (await hasValidCachedEntry(cache, url)) {
    return true;
  }
  const req = makeCanonicalRequest(url);
  const response = await fetch(req);
  if (!response || response.status !== 200 || response.type !== 'basic') {
    throw new Error(`Unexpected response ${response ? response.status : 'none'} for ${url}`);
  }
  await cache.put(req, response);
  return true;
}

/**
 * Deterministically precache all core assets and all 192 local MP3 clips using
 * bounded concurrency (`AUDIO_PRECACHE_CONCURRENCY`), skipping already-cached
 * valid `200 OK` entries and broadcasting live progress updates.
 *
 * Deduplicates concurrent runs via `activePrecachePromise`.
 * @param {{ broadcast?: boolean }} [options]
 */
function precacheAllAssets({ broadcast = true } = {}) {
  if (activePrecachePromise) {
    return activePrecachePromise;
  }

  lastPrecacheError = null;

  const run = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const coreUrls = getCorePrecacheUrls();

    // Ensure every core asset (including manifest.json) is cached first.
    let cachedCore = 0;
    for (const url of coreUrls) {
      try {
        await ensureAssetCached(cache, url);
        cachedCore += 1;
      } catch (error) {
        console.warn('[KidNet SW] Core asset precache failed:', url, error);
        lastPrecacheError = error instanceof Error ? error.message : String(error);
      }
    }

    const audioUrls = await loadAudioClipUrls(cache);
    const photoUrls = await loadPhotoAssetUrls(cache);
    const totalCore = coreUrls.length;
    const totalAudio = audioUrls.length;
    const totalPhotos = photoUrls.length;

    // Partition into already-cached vs pending media so repeat syncs are instant.
    const pendingItems = [];
    let cachedAudio = 0;
    for (const url of audioUrls) {
      if (await hasValidCachedEntry(cache, url)) {
        cachedAudio += 1;
      } else {
        pendingItems.push({ kind: 'audio', url });
      }
    }

    let cachedPhotos = 0;
    for (const url of photoUrls) {
      if (await hasValidCachedEntry(cache, url)) {
        cachedPhotos += 1;
      } else {
        pendingItems.push({ kind: 'photo', url });
      }
    }

    const emitProgress = async (inProgress) => {
      if (!broadcast) {
        return;
      }
      await broadcastOfflineStatus({
        type: 'KIDNET_OFFLINE_STATUS',
        ready:
          totalCore > 0 &&
          cachedCore === totalCore &&
          totalAudio > 0 &&
          cachedAudio === totalAudio &&
          totalPhotos > 0 &&
          cachedPhotos === totalPhotos,
        cachedCore,
        totalCore,
        cachedAudio,
        totalAudio,
        cachedPhotos,
        totalPhotos,
        cacheVersion: CACHE_NAME,
        inProgress,
        error: lastPrecacheError,
      });
    };

    await emitProgress(pendingItems.length > 0);

    // Bounded worker pool (4-6 concurrent fetches) avoids overwhelming mobile Chrome.
    let nextIndex = 0;
    let newlyCachedCount = 0;

    async function worker() {
      while (nextIndex < pendingItems.length) {
        const currentIdx = nextIndex;
        nextIndex += 1;
        const item = pendingItems[currentIdx];
        try {
          await ensureAssetCached(cache, item.url);
          if (item.kind === 'photo') {
            cachedPhotos += 1;
          } else {
            cachedAudio += 1;
          }
          newlyCachedCount += 1;
          if (newlyCachedCount % PROGRESS_BROADCAST_INTERVAL === 0) {
            await emitProgress(true);
          }
        } catch (error) {
          console.warn(`[KidNet SW] ${item.kind} precache failed:`, item.url, error);
          lastPrecacheError = error instanceof Error ? error.message : String(error);
        }
      }
    }

    const workerCount = Math.min(AUDIO_PRECACHE_CONCURRENCY, pendingItems.length);
    if (workerCount > 0) {
      const workers = [];
      for (let i = 0; i < workerCount; i += 1) {
        workers.push(worker());
      }
      await Promise.all(workers);
    }

    const finalStatus = {
      type: 'KIDNET_OFFLINE_STATUS',
      ready:
        totalCore > 0 &&
        cachedCore === totalCore &&
        totalAudio > 0 &&
        cachedAudio === totalAudio &&
        totalPhotos > 0 &&
        cachedPhotos === totalPhotos,
      cachedCore,
      totalCore,
      cachedAudio,
      totalAudio,
      cachedPhotos,
      totalPhotos,
      cacheVersion: CACHE_NAME,
      inProgress: false,
      error: lastPrecacheError,
    };

    if (broadcast) {
      await broadcastOfflineStatus(finalStatus);
    }
    return finalStatus;
  })();

  activePrecachePromise = run.finally(() => {
    activePrecachePromise = null;
  });

  return activePrecachePromise;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(getCorePrecacheUrls()))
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
      .then(() =>
        precacheAllAssets({ broadcast: true }).catch((error) => {
          // Never fail SW activation if device is already offline during background clip sync.
          console.warn('[KidNet SW] Background audio precache incomplete on activate:', error);
        }),
      )
      .catch((error) => {
        console.error('[KidNet SW] Cache cleanup failed during activate:', error);
        throw error;
      }),
  );
});

self.addEventListener('message', (event) => {
  const messageType =
    typeof event.data === 'string'
      ? event.data
      : event.data && typeof event.data.type === 'string'
        ? event.data.type
        : null;

  if (messageType === 'KIDNET_GET_OFFLINE_STATUS') {
    event.waitUntil(
      getOfflineStatus()
        .then((status) => replyToMessage(event, status))
        .catch((error) => {
          console.error('[KidNet SW] Failed to compute offline status:', error);
          replyToMessage(event, {
            type: 'KIDNET_OFFLINE_STATUS',
            ready: false,
            cachedCore: 0,
            totalCore: PRECACHE_ASSETS.length,
            cachedAudio: 0,
            totalAudio: 0,
            cachedPhotos: 0,
            totalPhotos: 0,
            cacheVersion: CACHE_NAME,
            inProgress: false,
            error: error instanceof Error ? error.message : String(error),
          });
        }),
    );
    return;
  }

  if (messageType === 'KIDNET_PRECACHE_ALL') {
    event.waitUntil(
      precacheAllAssets({ broadcast: true })
        .then((status) => replyToMessage(event, status))
        .catch((error) => {
          console.error('[KidNet SW] Explicit precacheAll failed:', error);
          replyToMessage(event, {
            type: 'KIDNET_OFFLINE_STATUS',
            ready: false,
            cachedCore: 0,
            totalCore: PRECACHE_ASSETS.length,
            cachedAudio: 0,
            totalAudio: 0,
            cachedPhotos: 0,
            totalPhotos: 0,
            cacheVersion: CACHE_NAME,
            inProgress: false,
            error: error instanceof Error ? error.message : String(error),
          });
        }),
    );
  }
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
  // MP3 responses cache cleanly in Cache Storage for offline playback, then
  // slice into 206 Partial Content whenever a Range header is requested.
  const audioScopePrefix = resolveScopeUrl('./assets/audio/');
  const isLocalAudioClip =
    requestUrl.href.startsWith(audioScopePrefix) && requestUrl.pathname.endsWith('.mp3');
  const rangeHeader = request.headers.get('range');
  const cacheRequest = isLocalAudioClip ? makeCanonicalRequest(requestUrl.href) : request;

  event.respondWith(
    caches
      .match(cacheRequest, { ignoreSearch: true })
      .then((cachedResponse) => {
        if (cachedResponse) {
          if (isLocalAudioClip && rangeHeader) {
            return self.KidNetSwRange.buildRangeResponse(cachedResponse, rangeHeader);
          }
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
            if (
              isLocalAudioClip &&
              rangeHeader &&
              networkResponse &&
              networkResponse.status === 200
            ) {
              return self.KidNetSwRange.buildRangeResponse(networkResponse, rangeHeader);
            }
            return networkResponse;
          })
          .catch((networkError) => {
            console.warn('[KidNet SW] Offline fallback triggered for:', requestUrl.href, networkError);
            if (request.mode === 'navigate') {
              return caches.match(resolveScopeUrl('./index.html'));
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
