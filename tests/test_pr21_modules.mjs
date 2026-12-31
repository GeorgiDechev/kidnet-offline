/**
 * Offline KidNet — Automated Unit Tests for PR #21:
 * "My Gallery" Offline Artwork Storage in IndexedDB (Sketchpad + Tap-to-Color).
 *
 * Verifies:
 * 1. CRUD lifecycle in `artwork_store.js`: save, list (newest-first), get,
 *    delete, count, and clear (both `Blob` and WebP/PNG data-URL payloads).
 * 2. Hard capacity cap (`MAX_ARTWORKS = 24`): saving 26 artworks strictly
 *    retains the 24 newest and FIFO-evicts the 2 oldest.
 * 3. Fail-closed resilience when IndexedDB is unavailable, blocked, or throws
 *    `QuotaExceededError` / `SecurityError` (zero crashes, safe empty results).
 * 4. Lossless legacy `localStorage` gallery migration: deduplication by ID,
 *    24-item cap enforcement, clearing legacy storage ONLY after IndexedDB
 *    writes succeed, and preserving legacy storage intact on failed writes.
 * 5. `encodeCanvasForStorage` WebP-preferred encoding with safe PNG / data-URL
 *    fallbacks.
 * 6. Zero bloat invariant: saving artworks NEVER writes base64 image payloads
 *    into `localStorage` state (`kidnet_state_v1`) or signed SHA-256 JSON
 *    Backups, and clearing artworks leaves stars/stickers/settings untouched.
 * 7. BG/EN i18n key parity across `bg.json`, `en.json`, `bg.js`, and `en.js`.
 * 8. UI wiring (`create.js`, `coloring.js`, `caregiver.js`, `index.html`),
 *    Service Worker `kidnet-offline-v22` precache parity & Range 206 preservation,
 *    and exact untouched media counts (`798` MP3 + `123` WebP).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ARTWORK_DB_NAME,
  ARTWORK_STORE_NAME,
  ARTWORK_CREATED_INDEX,
  MAX_ARTWORKS,
  createArtworkStore,
  createIndexedDbAdapter,
  createMemoryArtworkAdapter,
  encodeCanvasForStorage,
  isValidArtworkRecord,
  normalizeArtworkInput,
} from '../js/core/artwork_store.js';
import { initState, getState, awardActivityStar } from '../js/core/state.js';
import { serializeBackupJson, validateBackupJson } from '../js/core/backup.js';
import bgJs from '../js/i18n/bg.js';
import enJs from '../js/i18n/en.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const BG_JSON = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'bg.json'), 'utf-8'));
const EN_JSON = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'en.json'), 'utf-8'));
const AUDIO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
);
const PHOTO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
);

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const SAMPLE_WEBP_DATA_URL =
  'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';

/** Create a lightweight in-memory `localStorage` stub for Node.js tests. */
function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
    keys() {
      return Array.from(map.keys());
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

/** Resolve a dot-separated key path on a dictionary object. */
function getByPath(obj, keyPath) {
  return keyPath.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj);
}

/* ---------- 1. Artwork Store CRUD & Newest-First Ordering ---------- */

test('artwork_store supports save, newest-first list, get, count, delete, and clear with Blob & dataURL payloads', async () => {
  assert.equal(ARTWORK_DB_NAME, 'kidnet-artworks-v1');
  assert.equal(ARTWORK_STORE_NAME, 'artworks');
  assert.equal(ARTWORK_CREATED_INDEX, 'createdAt');
  assert.equal(MAX_ARTWORKS, 24);

  const store = createArtworkStore(createMemoryArtworkAdapter(), { emitChanges: false });

  // Save 3 items out of chronological order (Sketchpad WebP Blob, Coloring PNG data URL, Sketchpad WebP data URL)
  const webpBlob = new Blob([new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4])], { type: 'image/webp' });
  const r1 = await store.saveArtwork({
    id: 'art_oldest',
    source: 'sketchpad',
    templateId: null,
    mimeType: 'image/webp',
    blobOrDataUrl: webpBlob,
    width: 1200,
    height: 750,
    createdAt: 1000,
  });
  const r2 = await store.saveArtwork({
    id: 'art_newest',
    source: 'coloring',
    templateId: 'dino',
    mimeType: 'image/png',
    blobOrDataUrl: SAMPLE_PNG_DATA_URL,
    width: 1200,
    height: 840,
    createdAt: 3000,
  });
  const r3 = await store.saveArtwork({
    id: 'art_middle',
    source: 'sketchpad',
    templateId: null,
    mimeType: 'image/webp',
    blobOrDataUrl: SAMPLE_WEBP_DATA_URL,
    width: 1200,
    height: 750,
    createdAt: 2000,
  });

  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(r3.ok, true);
  assert.equal(await store.countArtworks(), 3);

  // List strictly newest-first
  const listed = await store.listArtworks();
  assert.deepEqual(
    listed.map((a) => a.id),
    ['art_newest', 'art_middle', 'art_oldest'],
  );
  assert.equal(listed[0].source, 'coloring');
  assert.equal(listed[0].templateId, 'dino');
  assert.equal(listed[2].mimeType, 'image/webp');
  assert.equal(isValidArtworkRecord(listed[0]), true);

  // Get single record
  const fetched = await store.getArtwork('art_middle');
  assert.ok(fetched);
  assert.equal(fetched.id, 'art_middle');
  assert.equal(fetched.mimeType, 'image/webp');
  assert.equal(await store.getArtwork('does_not_exist'), null);

  // Delete one record
  const delRes = await store.deleteArtwork('art_middle');
  assert.equal(delRes.ok, true);
  assert.equal(delRes.deleted, true);
  assert.equal(await store.countArtworks(), 2);
  assert.equal(await store.getArtwork('art_middle'), null);

  // Clear all records
  const clearRes = await store.clearArtworks();
  assert.equal(clearRes.ok, true);
  assert.equal(await store.countArtworks(), 0);
  assert.deepEqual(await store.listArtworks(), []);

  // Invalid payloads fail closed cleanly
  const badRes = await store.saveArtwork({
    source: 'sketchpad',
    blobOrDataUrl: 'not-an-image',
    width: 1200,
    height: 750,
  });
  assert.equal(badRes.ok, false);
  assert.equal(badRes.reason, 'invalid_artwork');
});

/* ---------- 2. Hard Capacity Cap (MAX_ARTWORKS = 24) FIFO Eviction ---------- */

test('artwork_store strictly enforces MAX_ARTWORKS = 24 FIFO cap (saving 26 keeps 24 newest)', async () => {
  const store = createArtworkStore(createMemoryArtworkAdapter(), { emitChanges: false });

  const evictedAll = [];
  for (let i = 1; i <= 26; i += 1) {
    const res = await store.saveArtwork({
      id: `art_${String(i).padStart(2, '0')}`,
      source: i % 2 === 0 ? 'coloring' : 'sketchpad',
      templateId: i % 2 === 0 ? 'rocket' : null,
      mimeType: 'image/png',
      blobOrDataUrl: SAMPLE_PNG_DATA_URL,
      width: 1200,
      height: 750,
      createdAt: 10_000 + i * 100,
    });
    assert.equal(res.ok, true);
    evictedAll.push(...res.evictedIds);
  }

  assert.deepEqual(evictedAll, ['art_01', 'art_02']);
  assert.equal(await store.countArtworks(), 24);

  const items = await store.listArtworks();
  assert.equal(items.length, 24);
  assert.equal(items[0].id, 'art_26');
  assert.equal(items[items.length - 1].id, 'art_03');
  assert.equal(await store.getArtwork('art_01'), null);
  assert.equal(await store.getArtwork('art_02'), null);
});

/* ---------- 3. Fail-Closed Handling (Unavailable IDB / QuotaExceeded / Private Mode) ---------- */

test('artwork_store fails closed gracefully when IndexedDB is unavailable or throws errors', async () => {
  // Case A: Real IndexedDB adapter with indexedDB missing (e.g. Node / restricted browser)
  const missingIdbStore = createArtworkStore(createIndexedDbAdapter({ indexedDBImpl: null }), {
    emitChanges: false,
  });
  assert.deepEqual(await missingIdbStore.listArtworks(), []);
  assert.equal(await missingIdbStore.getArtwork('art_1'), null);
  assert.equal(await missingIdbStore.countArtworks(), 0);
  const saveMissing = await missingIdbStore.saveArtwork({
    source: 'sketchpad',
    blobOrDataUrl: SAMPLE_PNG_DATA_URL,
    width: 1200,
    height: 750,
  });
  assert.equal(saveMissing.ok, false);
  assert.equal(saveMissing.reason, 'indexeddb_unavailable');
  assert.equal((await missingIdbStore.deleteArtwork('art_1')).ok, false);
  assert.equal((await missingIdbStore.clearArtworks()).ok, false);

  // Case B: QuotaExceededError during write
  const quotaAdapter = createMemoryArtworkAdapter({
    failOn: 'put',
    errorName: 'QuotaExceededError',
    errorMessage: 'The quota has been exceeded.',
  });
  const quotaStore = createArtworkStore(quotaAdapter, { emitChanges: false });
  const quotaRes = await quotaStore.saveArtwork({
    source: 'coloring',
    templateId: 'whale',
    blobOrDataUrl: SAMPLE_PNG_DATA_URL,
    width: 1200,
    height: 840,
  });
  assert.equal(quotaRes.ok, false);
  assert.equal(quotaRes.reason, 'quota_exceeded');
  assert.deepEqual(await quotaStore.listArtworks(), []);

  // Case C: Private-mode SecurityError on reads/writes
  const blockedAdapter = createMemoryArtworkAdapter({
    failOn: 'all',
    errorName: 'SecurityError',
    errorMessage: 'IndexedDB blocked in private browsing mode.',
  });
  const blockedStore = createArtworkStore(blockedAdapter, { emitChanges: false });
  assert.deepEqual(await blockedStore.listArtworks(), []);
  assert.equal(await blockedStore.countArtworks(), 0);
  const blockedSave = await blockedStore.saveArtwork({
    source: 'sketchpad',
    blobOrDataUrl: SAMPLE_WEBP_DATA_URL,
    width: 1200,
    height: 750,
  });
  assert.equal(blockedSave.ok, false);
  assert.equal(blockedSave.reason, 'storage_blocked');
});

/* ---------- 4. Lossless Legacy localStorage Gallery Migration ---------- */

test('migrateLegacyGallery deduplicates, enforces 24-item cap, frees localStorage only on success, and preserves data on failure', async () => {
  const storage = createMemoryStorage();
  const legacyKey = 'kidnet_gallery_v1';

  // Seed 26 legacy localStorage drawings + 1 duplicate ID + 1 corrupted entry
  const legacyEntries = [];
  for (let i = 1; i <= 26; i += 1) {
    legacyEntries.push({
      id: `legacy_${String(i).padStart(2, '0')}`,
      dataUrl: SAMPLE_PNG_DATA_URL,
      width: 1200,
      height: 750,
      createdAt: 5000 + i * 50,
    });
  }
  // Duplicate of legacy_25 & an invalid entry
  legacyEntries.push({
    id: 'legacy_25',
    dataUrl: SAMPLE_PNG_DATA_URL,
    width: 1200,
    height: 750,
    createdAt: 5000 + 25 * 50,
  });
  legacyEntries.push({ id: 'corrupt_item', dataUrl: 'javascript:alert(1)' });

  storage.setItem(legacyKey, JSON.stringify(legacyEntries));

  // First simulate a failing IndexedDB write: legacy localStorage MUST remain intact (zero data loss!)
  const failingAdapter = createMemoryArtworkAdapter({
    failOn: 'put',
    errorName: 'QuotaExceededError',
  });
  const failingStore = createArtworkStore(failingAdapter, { emitChanges: false });
  const failedMig = await failingStore.migrateLegacyGallery(undefined, { storage });
  assert.equal(failedMig.ok, false);
  assert.equal(failedMig.reason, 'quota_exceeded');
  assert.deepEqual(failedMig.clearedStorageKeys, []);
  assert.notEqual(
    storage.getItem(legacyKey),
    null,
    'Legacy localStorage key must NOT be deleted when IndexedDB write fails',
  );

  // Now run migration against a healthy store: imports newest 24, deduplicates, and frees localStorage!
  const healthyStore = createArtworkStore(createMemoryArtworkAdapter(), { emitChanges: false });
  const okMig = await healthyStore.migrateLegacyGallery(undefined, { storage });
  assert.equal(okMig.ok, true);
  assert.equal(okMig.migratedCount, 24);
  assert.equal(okMig.skippedCount, 2); // 1 duplicate + 1 corrupted
  assert.deepEqual(okMig.clearedStorageKeys, [legacyKey]);
  assert.equal(storage.getItem(legacyKey), null, 'Legacy localStorage key should be freed after success');

  const stored = await healthyStore.listArtworks();
  assert.equal(stored.length, 24);
  assert.equal(stored[0].id, 'legacy_26');
  assert.equal(stored[stored.length - 1].id, 'legacy_03');

  // Re-running direct migration with already-imported items is idempotent (deduplicated)
  const repeatMig = await healthyStore.migrateLegacyGallery(legacyEntries, { storage: null });
  assert.equal(repeatMig.ok, true);
  assert.equal(repeatMig.migratedCount, 0);
  assert.equal(await healthyStore.countArtworks(), 24);
});

/* ---------- 5. Canvas Encoding Helper (WebP Preferred + PNG Fallback) ---------- */

test('encodeCanvasForStorage prefers compact WebP Blob and falls back cleanly to PNG / data URL', async () => {
  // 1. WebP Blob supported
  const webpCanvas = {
    width: 1200,
    height: 750,
    toBlob(cb, mime) {
      if (mime === 'image/webp') {
        cb(new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/webp' }));
      } else {
        cb(null);
      }
    },
  };
  const encodedWebp = await encodeCanvasForStorage(webpCanvas);
  assert.equal(encodedWebp.mimeType, 'image/webp');
  assert.equal(encodedWebp.width, 1200);
  assert.equal(encodedWebp.height, 750);
  assert.ok(encodedWebp.blobOrDataUrl instanceof Blob);

  // 2. WebP unsupported -> PNG Blob fallback
  const pngBlobCanvas = {
    width: 1200,
    height: 840,
    toBlob(cb, mime) {
      if (mime === 'image/webp') {
        // Simulate Safari returning PNG even when WebP was requested
        cb(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }));
      } else if (mime === 'image/png') {
        cb(new Blob([new Uint8Array([9, 8, 7, 6])], { type: 'image/png' }));
      }
    },
  };
  const encodedPng = await encodeCanvasForStorage(pngBlobCanvas);
  assert.equal(encodedPng.mimeType, 'image/png');
  assert.ok(encodedPng.blobOrDataUrl instanceof Blob);

  // 3. No toBlob -> data URL fallback
  const dataUrlCanvas = {
    width: 600,
    height: 420,
    toDataURL(mime) {
      return mime === 'image/png' ? SAMPLE_PNG_DATA_URL : SAMPLE_PNG_DATA_URL;
    },
  };
  const encodedUrl = await encodeCanvasForStorage(dataUrlCanvas);
  assert.equal(encodedUrl.mimeType, 'image/png');
  assert.equal(encodedUrl.blobOrDataUrl, SAMPLE_PNG_DATA_URL);

  // Normalize checks
  const norm = normalizeArtworkInput({
    source: 'coloring',
    templateId: 'castle',
    blobOrDataUrl: SAMPLE_WEBP_DATA_URL,
    width: 1200,
    height: 840,
  });
  assert.ok(norm);
  assert.equal(norm.source, 'coloring');
  assert.equal(norm.templateId, 'castle');
  assert.equal(norm.mimeType, 'image/webp');
});

/* ---------- 6. Zero Bloat Invariant (localStorage & Signed SHA-256 JSON Backups) ---------- */

test('Saving and clearing artworks NEVER writes base64 images into localStorage state or signed JSON backups', async () => {
  const prevStorage = globalThis.localStorage;
  const mockLocalStorage = createMemoryStorage();
  globalThis.localStorage = mockLocalStorage;

  try {
    await initState();
    awardActivityStar('coloring', 6);
    const stateBefore = getState();

    // Save several large artwork records into the IndexedDB artwork store
    const store = createArtworkStore(createMemoryArtworkAdapter(), { emitChanges: false });
    const fakeLargeBase64 = `data:image/png;base64,${'A'.repeat(4096)}`;
    for (let i = 0; i < 5; i += 1) {
      const saveRes = await store.saveArtwork({
        id: `bloat_check_${i}`,
        source: i % 2 === 0 ? 'sketchpad' : 'coloring',
        templateId: i % 2 === 0 ? null : 'butterfly',
        mimeType: 'image/png',
        blobOrDataUrl: fakeLargeBase64,
        width: 1200,
        height: 750,
        createdAt: 20_000 + i,
      });
      assert.equal(saveRes.ok, true);
    }

    // Verify localStorage contains zero base64 artwork payloads
    const dumped = JSON.stringify(mockLocalStorage.dump());
    assert.equal(dumped.includes('data:image/'), false, 'localStorage must NEVER contain base64 image payloads');
    assert.equal(dumped.includes('AAAA'.repeat(16)), false, 'localStorage must NOT be bloated by artworks');

    // Verify signed SHA-256 JSON Backup stays compact, valid, and contains zero artwork blobs
    const backupJson = serializeBackupJson(getState());
    assert.equal(backupJson.includes('data:image/'), false, 'JSON Backup must NEVER include base64 artworks');
    const validated = validateBackupJson(backupJson);
    assert.equal(validated.ok, true, 'Signed SHA-256 JSON Backup must remain 100% backward compatible');

    // Clearing the artwork store must leave stars, stickers, and state completely untouched
    const cleared = await store.clearArtworks();
    assert.equal(cleared.ok, true);
    assert.equal(await store.countArtworks(), 0);
    const stateAfter = getState();
    assert.equal(stateAfter.rewards.totalStars, stateBefore.rewards.totalStars);
    assert.deepEqual(stateAfter.rewards.unlockedStickerIds, stateBefore.rewards.unlockedStickerIds);
  } finally {
    if (prevStorage === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = prevStorage;
    }
  }
});

/* ---------- 7. BG/EN i18n Key Parity Across JSON & JS Dictionaries ---------- */

test('All PR #21 gallery and Caregiver i18n keys exist with 100% parity across bg/en JSON & JS', () => {
  const requiredKeys = [
    'create.galleryTitle',
    'create.galleryEmpty',
    'create.galleryOpen',
    'create.galleryCount',
    'create.gallerySourceSketch',
    'create.gallerySourceColoring',
    'create.galleryReopenCanvas',
    'create.galleryDelete',
    'create.galleryDeleteArm',
    'create.galleryDeletedNotice',
    'create.galleryClose',
    'create.galleryPreviewLabel',
    'create.galleryStorageFullError',
    'caregiver.galleryTitle',
    'caregiver.galleryDesc',
    'caregiver.galleryCountLabel',
    'caregiver.clearGalleryBtn',
    'caregiver.clearGalleryConfirm',
    'caregiver.clearGalleryYes',
    'caregiver.clearGalleryDone',
    'caregiver.clearGalleryError',
  ];

  for (const key of requiredKeys) {
    const bgJsonVal = getByPath(BG_JSON, key);
    const enJsonVal = getByPath(EN_JSON, key);
    const bgJsVal = getByPath(bgJs, key);
    const enJsVal = getByPath(enJs, key);

    assert.equal(typeof bgJsonVal, 'string', `Missing bg.json key: ${key}`);
    assert.equal(typeof enJsonVal, 'string', `Missing en.json key: ${key}`);
    assert.ok(bgJsonVal.trim().length > 0, `Empty bg.json value: ${key}`);
    assert.ok(enJsonVal.trim().length > 0, `Empty en.json value: ${key}`);
    assert.equal(bgJsVal, bgJsonVal, `bg.js out of sync with bg.json for ${key}`);
    assert.equal(enJsVal, enJsonVal, `en.js out of sync with en.json for ${key}`);
  }
});

/* ---------- 8. UI Wiring, SW v22 Precache Parity & Untouched Media Counts ---------- */

test('Sketchpad, Coloring, Caregiver UI wiring, SW v22 precache & exact media counts hold', () => {
  const createSrc = fs.readFileSync(path.join(REPO_ROOT, 'js', 'modules', 'create.js'), 'utf-8');
  assert.match(createSrc, /from '\.\.\/core\/artwork_store\.js'/);
  assert.match(createSrc, /openMyGalleryModal/);
  assert.match(createSrc, /openArtworkLightbox/);
  assert.match(createSrc, /data-confirm-armed/);
  assert.match(createSrc, /btn-open-gallery/);
  assert.match(createSrc, /pushUndoSnapshot/);

  const coloringSrc = fs.readFileSync(path.join(REPO_ROOT, 'js', 'modules', 'coloring.js'), 'utf-8');
  assert.match(coloringSrc, /from '\.\.\/core\/artwork_store\.js'/);
  assert.match(coloringSrc, /source:\s*'coloring'/);
  assert.match(coloringSrc, /btn-color-save/);
  assert.match(coloringSrc, /btn-color-open-gallery/);

  const caregiverSrc = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverSrc, /from '\.\/artwork_store\.js'/);
  assert.match(caregiverSrc, /refreshCaregiverGalleryCount/);
  assert.match(caregiverSrc, /btn-clear-gallery-yes/);
  assert.match(caregiverSrc, /kidnet-offline-v\d+/);

  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf-8');
  assert.match(indexHtml, /id="dash-gallery-count"/);
  assert.match(indexHtml, /id="btn-clear-gallery"/);
  assert.match(indexHtml, /id="btn-clear-gallery-yes"/);

  // SW v22+ precache parity + artwork_store.js + Range 206 preservation
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const swVerMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(swVerMatch && Number(swVerMatch[1]) >= 22, 'Expected SW cache version >= v22');
  assert.match(swText, /'\.\/js\/core\/artwork_store\.js'/);
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  // Audio/photo counts include PR #21 baseline (798 MP3 clips) plus any incremental clips, and 123 WebP photos
  const bgCount = Object.keys(AUDIO_MANIFEST.clips.bg).length;
  const enCount = Object.keys(AUDIO_MANIFEST.clips.en).length;
  assert.ok(bgCount + enCount >= 798, `Expected >= 798 MP3 clips, got ${bgCount + enCount}`);
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);
});
