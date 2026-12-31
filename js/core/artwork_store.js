/**
 * Offline KidNet — Dedicated IndexedDB Artwork Store (PR #21 "My Gallery").
 *
 * Stores child creations from Free Sketchpad and Tap-to-Color locally in
 * IndexedDB (`kidnet-artworks-v1`, object store `artworks`, keyed by `id` with
 * a `createdAt` index). Never stores base64 images inside `localStorage` or
 * bloats signed SHA-256 JSON Backups.
 *
 * Guarantees:
 * - Hard FIFO capacity cap (`MAX_ARTWORKS = 24`): saving beyond 24 artworks
 *   automatically evicts the oldest record(s) cleanly inside the store.
 * - Compact offline image encoding (`image/webp` Blob preferred with safe
 *   `image/png` and data-URL fallbacks where Canvas WebP export is absent).
 * - Fail-closed error handling: if IndexedDB is unavailable, blocked in
 *   private mode, or throws `QuotaExceededError`, every method resolves
 *   gracefully (`[]`, `null`, `0`, or `{ ok: false, reason }`) without
 *   crashing the app.
 * - Lossless one-time legacy migration (`migrateLegacyGallery`) that imports
 *   any legacy `localStorage` gallery entries (and any legacy `kidnet_gallery_v1`
 *   IndexedDB drawings) respecting the 24-item cap and freeing legacy storage
 *   only after IndexedDB writes succeed.
 * - Injectable storage adapter (`createMemoryArtworkAdapter`) for deterministic
 *   Node.js unit testing.
 */

export const ARTWORK_DB_NAME = 'kidnet-artworks-v1';
export const ARTWORK_DB_VERSION = 1;
export const ARTWORK_STORE_NAME = 'artworks';
export const ARTWORK_CREATED_INDEX = 'createdAt';
export const MAX_ARTWORKS = 24;

export const VALID_ARTWORK_SOURCES = Object.freeze(['sketchpad', 'coloring']);
export const VALID_ARTWORK_MIME_TYPES = Object.freeze(['image/webp', 'image/png']);
export const LEGACY_LOCALSTORAGE_GALLERY_KEYS = Object.freeze([
  'kidnet_gallery_v1',
  'kidnet_artworks_v1',
  'kidnet_drawings_v1',
]);

const LEGACY_IDB_DB_NAME = 'kidnet_gallery_v1';
const LEGACY_IDB_STORE_NAME = 'drawings';

const WEBP_DATA_URL_PREFIX = 'data:image/webp;base64,';
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
const MAX_DIMENSION_PX = 8192;

const changeListeners = new Set();

/**
 * Subscribe to artwork store mutations (save, delete, clear, migrate).
 * @param {() => void} listener
 * @returns {() => void} Unsubscribe callback.
 */
export function onArtworksChanged(listener) {
  if (typeof listener !== 'function') {
    return () => {};
  }
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

/**
 * Notify all registered UI listeners that saved artworks changed.
 */
function notifyArtworksChanged() {
  for (const listener of changeListeners) {
    try {
      listener();
    } catch (error) {
      console.warn('[KidNet ArtworkStore] Listener callback failed:', error);
    }
  }
}

/**
 * Generate a collision-resistant unique artwork ID offline.
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
function generateArtworkId(nowMs = Date.now()) {
  const bytes = new Uint8Array(6);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `art_${Math.floor(nowMs)}_${hex}`;
}

/**
 * Detect whether a value is a valid non-empty Blob-like object.
 * Works in both browsers (`Blob`) and Node.js (`Blob` / structured mocks).
 * @param {unknown} value
 * @returns {boolean}
 */
function isBlobLike(value) {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return value.size > 0;
  }
  return (
    typeof value.size === 'number' &&
    Number.isFinite(value.size) &&
    value.size > 0 &&
    typeof value.type === 'string' &&
    typeof value.arrayBuffer === 'function'
  );
}

/**
 * Infer a validated MIME type (`image/webp` or `image/png`) from a data URL, Blob, or explicit hint.
 * @param {unknown} blobOrDataUrl
 * @param {unknown} [explicitMime]
 * @returns {'image/webp' | 'image/png' | null}
 */
export function resolveSafeMimeType(blobOrDataUrl, explicitMime) {
  if (typeof blobOrDataUrl === 'string') {
    if (blobOrDataUrl.startsWith(WEBP_DATA_URL_PREFIX) && blobOrDataUrl.length > WEBP_DATA_URL_PREFIX.length) {
      return 'image/webp';
    }
    if (blobOrDataUrl.startsWith(PNG_DATA_URL_PREFIX) && blobOrDataUrl.length > PNG_DATA_URL_PREFIX.length) {
      return 'image/png';
    }
    return null;
  }
  if (isBlobLike(blobOrDataUrl)) {
    const blobType = String(blobOrDataUrl.type || '').toLowerCase();
    if (VALID_ARTWORK_MIME_TYPES.includes(blobType)) {
      return /** @type {'image/webp' | 'image/png'} */ (blobType);
    }
    if (typeof explicitMime === 'string' && VALID_ARTWORK_MIME_TYPES.includes(explicitMime)) {
      return /** @type {'image/webp' | 'image/png'} */ (explicitMime);
    }
    return 'image/png';
  }
  return null;
}

/**
 * Normalize a positive integer canvas dimension within safe bounds.
 * @param {unknown} value
 * @param {number} [fallback=1200]
 * @returns {number}
 */
function normalizeDimension(value, fallback = 1200) {
  const num = Number(value);
  if (Number.isFinite(num) && num > 0 && num <= MAX_DIMENSION_PX) {
    return Math.round(num);
  }
  return fallback;
}

/**
 * Strictly validate an artwork record read from or written to storage.
 * @param {unknown} record
 * @returns {boolean}
 */
export function isValidArtworkRecord(record) {
  if (typeof record !== 'object' || record === null || Array.isArray(record)) {
    return false;
  }
  if (typeof record.id !== 'string' || record.id.trim().length === 0) {
    return false;
  }
  if (!VALID_ARTWORK_SOURCES.includes(record.source)) {
    return false;
  }
  if (record.templateId !== null && record.templateId !== undefined) {
    if (typeof record.templateId !== 'string' || record.templateId.trim().length === 0) {
      return false;
    }
  }
  const detectedMime = resolveSafeMimeType(record.blobOrDataUrl, record.mimeType);
  if (!detectedMime || !VALID_ARTWORK_MIME_TYPES.includes(record.mimeType)) {
    return false;
  }
  if (
    typeof record.width !== 'number' ||
    !Number.isFinite(record.width) ||
    record.width <= 0 ||
    record.width > MAX_DIMENSION_PX
  ) {
    return false;
  }
  if (
    typeof record.height !== 'number' ||
    !Number.isFinite(record.height) ||
    record.height <= 0 ||
    record.height > MAX_DIMENSION_PX
  ) {
    return false;
  }
  if (
    typeof record.createdAt !== 'number' ||
    !Number.isFinite(record.createdAt) ||
    record.createdAt < 0
  ) {
    return false;
  }
  return true;
}

/**
 * Sanitize and normalize raw input (or a legacy drawing entry) into a valid
 * `ArtworkRecord`, failing closed (`null`) if image payload is invalid.
 * @param {unknown} raw
 * @param {{ defaultSource?: 'sketchpad' | 'coloring', nowMs?: number }} [options]
 * @returns {{
 *   id: string,
 *   source: 'sketchpad' | 'coloring',
 *   templateId: string | null,
 *   mimeType: 'image/webp' | 'image/png',
 *   blobOrDataUrl: Blob | string,
 *   width: number,
 *   height: number,
 *   createdAt: number
 * } | null}
 */
export function normalizeArtworkInput(raw, options = {}) {
  const fallbackSource = options.defaultSource === 'coloring' ? 'coloring' : 'sketchpad';
  const fallbackNow =
    typeof options.nowMs === 'number' && Number.isFinite(options.nowMs) && options.nowMs >= 0
      ? Math.floor(options.nowMs)
      : Date.now();

  if (typeof raw === 'string') {
    const mimeType = resolveSafeMimeType(raw);
    if (!mimeType) {
      return null;
    }
    return {
      id: generateArtworkId(fallbackNow),
      source: fallbackSource,
      templateId: null,
      mimeType,
      blobOrDataUrl: raw,
      width: 1200,
      height: 750,
      createdAt: fallbackNow,
    };
  }

  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }

  const payload =
    raw.blobOrDataUrl !== undefined
      ? raw.blobOrDataUrl
      : raw.blob !== undefined
        ? raw.blob
        : raw.dataUrl !== undefined
          ? raw.dataUrl
          : raw.image;

  const mimeType = resolveSafeMimeType(payload, raw.mimeType);
  if (!mimeType) {
    return null;
  }

  const source = VALID_ARTWORK_SOURCES.includes(raw.source) ? raw.source : fallbackSource;
  const templateId =
    typeof raw.templateId === 'string' && raw.templateId.trim().length > 0
      ? raw.templateId.trim()
      : null;

  const createdAt =
    typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) && raw.createdAt >= 0
      ? Math.floor(raw.createdAt)
      : fallbackNow;

  const id =
    typeof raw.id === 'string' && raw.id.trim().length > 0
      ? raw.id.trim()
      : generateArtworkId(createdAt);

  const defaultW = source === 'coloring' ? 1200 : 1200;
  const defaultH = source === 'coloring' ? 840 : 750;

  return {
    id,
    source,
    templateId,
    mimeType,
    blobOrDataUrl: payload,
    width: normalizeDimension(raw.width, defaultW),
    height: normalizeDimension(raw.height, defaultH),
    createdAt,
  };
}

/**
 * Classify a storage error into a stable structured failure reason.
 * @param {unknown} error
 * @returns {string}
 */
export function classifyStorageError(error) {
  if (!error) {
    return 'storage_error';
  }
  const name = typeof error === 'object' && error !== null ? String(error.name || '') : '';
  const msg = typeof error === 'object' && error !== null ? String(error.message || '') : String(error);
  const combined = `${name} ${msg}`.toLowerCase();

  if (combined.includes('quotaexceeded') || combined.includes('quota')) {
    return 'quota_exceeded';
  }
  if (combined.includes('security') || combined.includes('private') || combined.includes('blocked')) {
    return 'storage_blocked';
  }
  if (combined.includes('unavailable') || combined.includes('not supported')) {
    return 'indexeddb_unavailable';
  }
  return 'storage_error';
}

/**
 * Sort artworks newest-first deterministically (`createdAt` desc, `id` desc tie-breaker).
 * @template {{ createdAt: number, id: string }} T
 * @param {T[]} items
 * @returns {T[]}
 */
function sortNewestFirst(items) {
  return [...items].sort((a, b) => {
    if (b.createdAt !== a.createdAt) {
      return b.createdAt - a.createdAt;
    }
    return b.id.localeCompare(a.id);
  });
}

/**
 * Create a browser IndexedDB storage adapter for `kidnet-artworks-v1`.
 * Every operation fails closed cleanly and closes its `IDBDatabase` handle.
 *
 * @param {{
 *   indexedDBImpl?: IDBFactory | null,
 *   dbName?: string,
 *   dbVersion?: number,
 *   storeName?: string
 * }} [options]
 */
export function createIndexedDbAdapter(options = {}) {
  const dbName = options.dbName || ARTWORK_DB_NAME;
  const dbVersion = options.dbVersion || ARTWORK_DB_VERSION;
  const storeName = options.storeName || ARTWORK_STORE_NAME;

  const getIdb = () => {
    if (options.indexedDBImpl !== undefined) {
      return options.indexedDBImpl;
    }
    return typeof globalThis.indexedDB !== 'undefined' ? globalThis.indexedDB : null;
  };

  const openDb = () =>
    new Promise((resolve, reject) => {
      const idb = getIdb();
      if (!idb || typeof idb.open !== 'function') {
        const err = new Error('IndexedDB is unavailable in this browser context.');
        err.name = 'IndexedDBUnavailableError';
        reject(err);
        return;
      }

      let request;
      try {
        request = idb.open(dbName, dbVersion);
      } catch (error) {
        reject(error);
        return;
      }

      request.onupgradeneeded = () => {
        const db = request.result;
        let store;
        if (!db.objectStoreNames.contains(storeName)) {
          store = db.createObjectStore(storeName, { keyPath: 'id' });
        } else {
          store = request.transaction.objectStore(storeName);
        }
        if (store && !store.indexNames.contains(ARTWORK_CREATED_INDEX)) {
          store.createIndex(ARTWORK_CREATED_INDEX, ARTWORK_CREATED_INDEX, { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Failed to open artwork IndexedDB.'));
      request.onblocked = () => {
        const err = new Error('Artwork IndexedDB open request was blocked.');
        err.name = 'SecurityError';
        reject(err);
      };
    });

  return {
    isAvailable() {
      const idb = getIdb();
      return Boolean(idb && typeof idb.open === 'function');
    },

    async put(record) {
      const db = await openDb();
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).put(record);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error || new Error('Failed to store artwork record.'));
          tx.onabort = () => reject(tx.error || new Error('Artwork write transaction aborted.'));
        });
      } finally {
        db.close();
      }
    },

    async get(id) {
      const db = await openDb();
      try {
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).get(id);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => reject(req.error || new Error('Failed to read artwork record.'));
        });
      } finally {
        db.close();
      }
    },

    async getAll() {
      const db = await openDb();
      try {
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).getAll();
          req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
          req.onerror = () => reject(req.error || new Error('Failed to list artwork records.'));
        });
      } finally {
        db.close();
      }
    },

    async delete(id) {
      const db = await openDb();
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error || new Error('Failed to delete artwork record.'));
          tx.onabort = () => reject(tx.error || new Error('Artwork delete transaction aborted.'));
        });
      } finally {
        db.close();
      }
    },

    async deleteMany(ids) {
      if (!Array.isArray(ids) || ids.length === 0) {
        return;
      }
      const db = await openDb();
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          for (const id of ids) {
            store.delete(id);
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error || new Error('Failed to prune artwork records.'));
          tx.onabort = () => reject(tx.error || new Error('Artwork prune transaction aborted.'));
        });
      } finally {
        db.close();
      }
    },

    async clear() {
      const db = await openDb();
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error || new Error('Failed to clear artwork store.'));
          tx.onabort = () => reject(tx.error || new Error('Artwork clear transaction aborted.'));
        });
      } finally {
        db.close();
      }
    },
  };
}

/**
 * Create an injectable in-memory storage adapter for Node.js unit tests and
 * deterministic fault-injection testing (unavailable DB, QuotaExceededError, etc.).
 *
 * @param {{
 *   available?: boolean,
 *   failOn?: 'put' | 'get' | 'getAll' | 'delete' | 'deleteMany' | 'clear' | 'all' | null,
 *   errorName?: string,
 *   errorMessage?: string
 * }} [options]
 */
export function createMemoryArtworkAdapter(options = {}) {
  const available = options.available !== false;
  const records = new Map();
  let failOn = options.failOn || null;
  let errorName = options.errorName || 'StorageError';
  let errorMessage = options.errorMessage || 'Simulated IndexedDB storage error.';

  const maybeFail = (op) => {
    if (!available) {
      const err = new Error('IndexedDB is unavailable in this test environment.');
      err.name = 'IndexedDBUnavailableError';
      throw err;
    }
    if (failOn === 'all' || failOn === op) {
      const err = new Error(errorMessage);
      err.name = errorName;
      throw err;
    }
  };

  return {
    isAvailable() {
      return available;
    },
    setFailure(nextFailOn, nextErrorName = 'StorageError', nextErrorMessage = 'Simulated error.') {
      failOn = nextFailOn;
      errorName = nextErrorName;
      errorMessage = nextErrorMessage;
    },
    async put(record) {
      maybeFail('put');
      records.set(record.id, { ...record });
    },
    async get(id) {
      maybeFail('get');
      const found = records.get(id);
      return found ? { ...found } : null;
    },
    async getAll() {
      maybeFail('getAll');
      return Array.from(records.values()).map((rec) => ({ ...rec }));
    },
    async delete(id) {
      maybeFail('delete');
      records.delete(id);
    },
    async deleteMany(ids) {
      maybeFail('deleteMany');
      for (const id of ids) {
        records.delete(id);
      }
    },
    async clear() {
      maybeFail('clear');
      records.clear();
    },
  };
}

/**
 * Create a high-level fail-closed Artwork Store bound to an adapter
 * (defaults to browser IndexedDB `kidnet-artworks-v1`).
 *
 * @param {ReturnType<typeof createIndexedDbAdapter> | ReturnType<typeof createMemoryArtworkAdapter>} [adapter]
 * @param {{ maxArtworks?: number, emitChanges?: boolean }} [options]
 */
export function createArtworkStore(adapter = createIndexedDbAdapter(), options = {}) {
  const maxArtworks =
    typeof options.maxArtworks === 'number' &&
    Number.isInteger(options.maxArtworks) &&
    options.maxArtworks > 0
      ? options.maxArtworks
      : MAX_ARTWORKS;
  const shouldEmit = options.emitChanges !== false;

  /**
   * Read and filter valid artwork records sorted newest-first.
   * Never throws; returns `{ ok: false, reason, items: [] }` on failure.
   */
  const readValidSorted = async () => {
    if (!adapter || typeof adapter.isAvailable !== 'function' || !adapter.isAvailable()) {
      return { ok: false, reason: 'indexeddb_unavailable', items: [] };
    }
    try {
      const rawItems = await adapter.getAll();
      const valid = (Array.isArray(rawItems) ? rawItems : []).filter((item) => {
        const ok = isValidArtworkRecord(item);
        if (!ok) {
          console.warn('[KidNet ArtworkStore] Skipping invalid artwork record:', item);
        }
        return ok;
      });
      return { ok: true, reason: null, items: sortNewestFirst(valid) };
    } catch (error) {
      const reason = classifyStorageError(error);
      console.warn('[KidNet ArtworkStore] Failed to read artworks (failing closed):', reason, error);
      return { ok: false, reason, items: [] };
    }
  };

  /**
   * Enforce the hard FIFO capacity cap (`MAX_ARTWORKS = 24`), evicting the
   * oldest records beyond `maxArtworks`.
   * @returns {Promise<string[]>} Evicted artwork IDs.
   */
  const enforceCapacityCap = async () => {
    const readRes = await readValidSorted();
    if (!readRes.ok || readRes.items.length <= maxArtworks) {
      return [];
    }
    const toEvict = readRes.items.slice(maxArtworks).map((item) => item.id);
    if (toEvict.length > 0) {
      await adapter.deleteMany(toEvict);
    }
    return toEvict;
  };

  return {
    MAX_ARTWORKS: maxArtworks,

    /**
     * Save a new artwork to IndexedDB and automatically evict oldest item(s)
     * whenever the store exceeds `MAX_ARTWORKS` (24).
     * Never throws; returns `{ ok: true, artwork, evictedIds }` or `{ ok: false, reason }`.
     * @param {object | string} input
     */
    async saveArtwork(input) {
      const record = normalizeArtworkInput(input);
      if (!record || !isValidArtworkRecord(record)) {
        return { ok: false, reason: 'invalid_artwork' };
      }
      if (!adapter || typeof adapter.isAvailable !== 'function' || !adapter.isAvailable()) {
        return { ok: false, reason: 'indexeddb_unavailable' };
      }
      try {
        await adapter.put(record);
        const evictedIds = await enforceCapacityCap();
        if (shouldEmit) {
          notifyArtworksChanged();
        }
        return { ok: true, artwork: record, evictedIds };
      } catch (error) {
        const reason = classifyStorageError(error);
        console.warn('[KidNet ArtworkStore] Failed to save artwork (failing closed):', reason, error);
        return { ok: false, reason };
      }
    },

    /**
     * List all valid saved artworks sorted newest-first (`[]` on failure).
     * @returns {Promise<Array<{
     *   id: string,
     *   source: 'sketchpad' | 'coloring',
     *   templateId: string | null,
     *   mimeType: 'image/webp' | 'image/png',
     *   blobOrDataUrl: Blob | string,
     *   width: number,
     *   height: number,
     *   createdAt: number
     * }>>}
     */
    async listArtworks() {
      const res = await readValidSorted();
      return res.items;
    },

    /**
     * Retrieve a single saved artwork by ID (`null` if missing or unavailable).
     * @param {string} id
     */
    async getArtwork(id) {
      if (typeof id !== 'string' || id.trim().length === 0) {
        return null;
      }
      if (!adapter || typeof adapter.isAvailable !== 'function' || !adapter.isAvailable()) {
        return null;
      }
      try {
        const found = await adapter.get(id.trim());
        return isValidArtworkRecord(found) ? found : null;
      } catch (error) {
        console.warn('[KidNet ArtworkStore] Failed to get artwork (failing closed):', error);
        return null;
      }
    },

    /**
     * Delete a single saved artwork by ID.
     * @param {string} id
     * @returns {Promise<{ ok: true, deleted: boolean } | { ok: false, reason: string }>}
     */
    async deleteArtwork(id) {
      if (typeof id !== 'string' || id.trim().length === 0) {
        return { ok: false, reason: 'invalid_id' };
      }
      if (!adapter || typeof adapter.isAvailable !== 'function' || !adapter.isAvailable()) {
        return { ok: false, reason: 'indexeddb_unavailable' };
      }
      try {
        const existing = await adapter.get(id.trim());
        await adapter.delete(id.trim());
        if (shouldEmit) {
          notifyArtworksChanged();
        }
        return { ok: true, deleted: Boolean(existing) };
      } catch (error) {
        const reason = classifyStorageError(error);
        console.warn('[KidNet ArtworkStore] Failed to delete artwork (failing closed):', reason, error);
        return { ok: false, reason };
      }
    },

    /**
     * Clear all artworks from IndexedDB without touching `localStorage`, stars,
     * stickers, timer, or PIN settings.
     * @returns {Promise<{ ok: true } | { ok: false, reason: string }>}
     */
    async clearArtworks() {
      if (!adapter || typeof adapter.isAvailable !== 'function' || !adapter.isAvailable()) {
        return { ok: false, reason: 'indexeddb_unavailable' };
      }
      try {
        await adapter.clear();
        if (shouldEmit) {
          notifyArtworksChanged();
        }
        return { ok: true };
      } catch (error) {
        const reason = classifyStorageError(error);
        console.warn('[KidNet ArtworkStore] Failed to clear artworks (failing closed):', reason, error);
        return { ok: false, reason };
      }
    },

    /**
     * Return the current saved artwork count (`0` fail-closed on error).
     * @returns {Promise<number>}
     */
    async countArtworks() {
      const res = await readValidSorted();
      return res.items.length;
    },

    /**
     * Lossless one-time migration helper that imports legacy gallery items
     * (e.g. from `localStorage`) into IndexedDB while deduplicating by `id`
     * and enforcing the 24-item FIFO cap.
     *
     * Safety invariant: if `options.storage` & `options.storageKey` are
     * provided, the legacy `localStorage` key is removed ONLY after all
     * IndexedDB writes succeed — never on failure (zero data loss).
     *
     * @param {unknown[] | undefined} legacyItems
     * @param {{
     *   storage?: Storage | { getItem: (k: string) => string | null, removeItem: (k: string) => void } | null,
     *   storageKey?: string,
     *   storageKeys?: readonly string[],
     *   defaultSource?: 'sketchpad' | 'coloring'
     * }} [migrateOptions]
     * @returns {Promise<{
     *   ok: boolean,
     *   reason?: string,
     *   migratedCount: number,
     *   skippedCount: number,
     *   clearedStorageKeys: string[]
     * }>}
     */
    async migrateLegacyGallery(legacyItems, migrateOptions = {}) {
      if (!adapter || typeof adapter.isAvailable !== 'function' || !adapter.isAvailable()) {
        return {
          ok: false,
          reason: 'indexeddb_unavailable',
          migratedCount: 0,
          skippedCount: 0,
          clearedStorageKeys: [],
        };
      }

      const storage =
        migrateOptions.storage !== undefined
          ? migrateOptions.storage
          : typeof globalThis.localStorage !== 'undefined'
            ? globalThis.localStorage
            : null;

      /** @type {Array<{ key: string | null, items: unknown[] }>} */
      const batches = [];

      if (Array.isArray(legacyItems)) {
        batches.push({
          key: typeof migrateOptions.storageKey === 'string' ? migrateOptions.storageKey : null,
          items: legacyItems,
        });
      } else if (legacyItems === undefined && storage && typeof storage.getItem === 'function') {
        const keysToInspect = Array.isArray(migrateOptions.storageKeys)
          ? migrateOptions.storageKeys
          : migrateOptions.storageKey
            ? [migrateOptions.storageKey]
            : LEGACY_LOCALSTORAGE_GALLERY_KEYS;

        for (const key of keysToInspect) {
          try {
            const raw = storage.getItem(key);
            if (!raw) {
              continue;
            }
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              batches.push({ key, items: parsed });
            } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.items)) {
              batches.push({ key, items: parsed.items });
            }
          } catch (error) {
            console.warn(`[KidNet ArtworkStore] Ignoring malformed legacy gallery key "${key}":`, error);
          }
        }
      } else {
        return {
          ok: true,
          migratedCount: 0,
          skippedCount: 0,
          clearedStorageKeys: [],
        };
      }

      if (batches.length === 0) {
        return {
          ok: true,
          migratedCount: 0,
          skippedCount: 0,
          clearedStorageKeys: [],
        };
      }

      const existingRead = await readValidSorted();
      if (!existingRead.ok) {
        return {
          ok: false,
          reason: existingRead.reason || 'storage_error',
          migratedCount: 0,
          skippedCount: 0,
          clearedStorageKeys: [],
        };
      }

      const existingById = new Map(existingRead.items.map((item) => [item.id, item]));
      const seenIncomingIds = new Set();
      const candidates = [];
      let skippedCount = 0;

      for (const batch of batches) {
        for (let idx = 0; idx < batch.items.length; idx += 1) {
          const normalized = normalizeArtworkInput(batch.items[idx], {
            defaultSource: migrateOptions.defaultSource || 'sketchpad',
            nowMs: Date.now() - (batch.items.length - idx),
          });
          if (!normalized || !isValidArtworkRecord(normalized)) {
            skippedCount += 1;
            continue;
          }
          if (existingById.has(normalized.id) || seenIncomingIds.has(normalized.id)) {
            skippedCount += 1;
            continue;
          }
          seenIncomingIds.add(normalized.id);
          candidates.push(normalized);
        }
      }

      // Combine existing + candidates, keep newest `maxArtworks`, and write only surviving new items.
      const combined = sortNewestFirst([...existingRead.items, ...candidates]);
      const surviving = combined.slice(0, maxArtworks);
      const survivingIds = new Set(surviving.map((item) => item.id));
      const toWrite = candidates.filter((item) => survivingIds.has(item.id));
      const toEvictExisting = existingRead.items
        .filter((item) => !survivingIds.has(item.id))
        .map((item) => item.id);

      let migratedCount = 0;
      try {
        for (const rec of toWrite) {
          await adapter.put(rec);
          migratedCount += 1;
        }
        if (toEvictExisting.length > 0) {
          await adapter.deleteMany(toEvictExisting);
        }
      } catch (error) {
        const reason = classifyStorageError(error);
        console.warn('[KidNet ArtworkStore] Legacy gallery migration write failed (preserving legacy storage):', reason, error);
        return {
          ok: false,
          reason,
          migratedCount,
          skippedCount,
          clearedStorageKeys: [],
        };
      }

      // Only clear legacy localStorage key(s) after all IndexedDB writes succeeded.
      const clearedStorageKeys = [];
      if (storage && typeof storage.removeItem === 'function') {
        for (const batch of batches) {
          if (batch.key) {
            try {
              storage.removeItem(batch.key);
              clearedStorageKeys.push(batch.key);
            } catch (error) {
              console.warn(`[KidNet ArtworkStore] Could not remove legacy key "${batch.key}":`, error);
            }
          }
        }
      }

      if (migratedCount > 0 && shouldEmit) {
        notifyArtworksChanged();
      }

      return {
        ok: true,
        migratedCount,
        skippedCount,
        clearedStorageKeys,
      };
    },
  };
}

/**
 * Migrate any drawings stored in the legacy PR #1–#20 IndexedDB database
 * (`kidnet_gallery_v1` / `drawings` store) into the new `kidnet-artworks-v1`
 * store cleanly without creating an empty legacy DB if it never existed.
 *
 * @param {ReturnType<typeof createArtworkStore>} targetStore
 * @param {IDBFactory | null} [indexedDBImpl]
 */
async function migrateLegacyIdbDrawings(
  targetStore,
  indexedDBImpl = typeof globalThis.indexedDB !== 'undefined' ? globalThis.indexedDB : null,
) {
  if (!indexedDBImpl || typeof indexedDBImpl.open !== 'function') {
    return;
  }

  // If the browser exposes `indexedDB.databases()`, skip opening if the legacy DB doesn't exist.
  if (typeof indexedDBImpl.databases === 'function') {
    try {
      const dbs = await indexedDBImpl.databases();
      if (Array.isArray(dbs) && !dbs.some((entry) => entry && entry.name === LEGACY_IDB_DB_NAME)) {
        return;
      }
    } catch {
      // Proceed cautiously below with abort-on-upgrade guard.
    }
  }

  let legacyDb = null;
  try {
    legacyDb = await new Promise((resolve, reject) => {
      const req = indexedDBImpl.open(LEGACY_IDB_DB_NAME, 1);
      let abortedBecauseMissing = false;
      req.onupgradeneeded = () => {
        // Legacy DB did not exist previously — abort so we don't create an empty shell DB.
        abortedBecauseMissing = true;
        try {
          req.transaction.abort();
        } catch {
          // Ignore abort errors.
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        if (abortedBecauseMissing) {
          resolve(null);
          return;
        }
        reject(req.error || new Error('Failed to open legacy gallery DB.'));
      };
    });

    if (!legacyDb || !legacyDb.objectStoreNames.contains(LEGACY_IDB_STORE_NAME)) {
      return;
    }

    const legacyRecords = await new Promise((resolve, reject) => {
      const tx = legacyDb.transaction(LEGACY_IDB_STORE_NAME, 'readonly');
      const getAllReq = tx.objectStore(LEGACY_IDB_STORE_NAME).getAll();
      getAllReq.onsuccess = () => resolve(Array.isArray(getAllReq.result) ? getAllReq.result : []);
      getAllReq.onerror = () => reject(getAllReq.error || new Error('Failed to read legacy drawings.'));
    });

    if (legacyRecords.length === 0) {
      return;
    }

    const res = await targetStore.migrateLegacyGallery(legacyRecords, {
      storage: null,
      defaultSource: 'sketchpad',
    });

    if (res.ok) {
      await new Promise((resolve) => {
        try {
          const tx = legacyDb.transaction(LEGACY_IDB_STORE_NAME, 'readwrite');
          tx.objectStore(LEGACY_IDB_STORE_NAME).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
  } catch (error) {
    console.warn('[KidNet ArtworkStore] Legacy IndexedDB migration skipped:', error);
  } finally {
    if (legacyDb) {
      try {
        legacyDb.close();
      } catch {
        // Ignore close errors.
      }
    }
  }
}

/**
 * Encode an HTMLCanvasElement into a compact offline image (`image/webp` Blob
 * preferred, with automatic fallback to `image/png` Blob or data URL when
 * Canvas WebP export is unsupported).
 *
 * @param {HTMLCanvasElement} canvas
 * @param {{ quality?: number }} [options]
 * @returns {Promise<{
 *   blobOrDataUrl: Blob | string,
 *   mimeType: 'image/webp' | 'image/png',
 *   width: number,
 *   height: number
 * }>}
 */
export async function encodeCanvasForStorage(canvas, options = {}) {
  const quality =
    typeof options.quality === 'number' && options.quality > 0 && options.quality <= 1
      ? options.quality
      : 0.86;
  const width = normalizeDimension(canvas?.width, 1200);
  const height = normalizeDimension(canvas?.height, 750);

  if (canvas && typeof canvas.toBlob === 'function') {
    const webpBlob = await new Promise((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob || null), 'image/webp', quality);
      } catch {
        resolve(null);
      }
    });
    if (webpBlob && isBlobLike(webpBlob) && String(webpBlob.type).toLowerCase() === 'image/webp') {
      return {
        blobOrDataUrl: webpBlob,
        mimeType: 'image/webp',
        width,
        height,
      };
    }

    const pngBlob = await new Promise((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob || null), 'image/png');
      } catch {
        resolve(null);
      }
    });
    if (pngBlob && isBlobLike(pngBlob)) {
      return {
        blobOrDataUrl: pngBlob,
        mimeType: 'image/png',
        width,
        height,
      };
    }
  }

  if (canvas && typeof canvas.toDataURL === 'function') {
    try {
      const webpUrl = canvas.toDataURL('image/webp', quality);
      if (typeof webpUrl === 'string' && webpUrl.startsWith(WEBP_DATA_URL_PREFIX)) {
        return {
          blobOrDataUrl: webpUrl,
          mimeType: 'image/webp',
          width,
          height,
        };
      }
    } catch {
      // Fall through to PNG data URL.
    }
    const pngUrl = canvas.toDataURL('image/png');
    return {
      blobOrDataUrl: pngUrl,
      mimeType: 'image/png',
      width,
      height,
    };
  }

  throw new Error('Canvas cannot be encoded for offline storage.');
}

/**
 * Resolve a displayable image URL (`blob:` or `data:`) from an artwork record.
 * Call `revokeArtworkPreviewUrl(result)` when the UI element is torn down to
 * avoid leaking object URLs.
 *
 * @param {{ blobOrDataUrl: Blob | string }} artwork
 * @returns {{ url: string, isObjectUrl: boolean } | null}
 */
export function resolveArtworkPreviewUrl(artwork) {
  if (!artwork) {
    return null;
  }
  if (typeof artwork.blobOrDataUrl === 'string' && artwork.blobOrDataUrl.startsWith('data:image/')) {
    return { url: artwork.blobOrDataUrl, isObjectUrl: false };
  }
  if (
    isBlobLike(artwork.blobOrDataUrl) &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  ) {
    try {
      const objectUrl = URL.createObjectURL(artwork.blobOrDataUrl);
      return { url: objectUrl, isObjectUrl: true };
    } catch (error) {
      console.warn('[KidNet ArtworkStore] Failed to create object URL for artwork:', error);
      return null;
    }
  }
  return null;
}

/**
 * Safely revoke an object URL returned by `resolveArtworkPreviewUrl`.
 * @param {{ url?: string, isObjectUrl?: boolean } | string | null} handle
 */
export function revokeArtworkPreviewUrl(handle) {
  if (!handle || typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
    return;
  }
  const url = typeof handle === 'string' ? handle : handle.isObjectUrl ? handle.url : null;
  if (typeof url === 'string' && url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke errors.
    }
  }
}

/* ---------- Default Browser Singleton Store ---------- */

const defaultStore = createArtworkStore(createIndexedDbAdapter());
let legacyMigrationPromise = null;

/**
 * Run one-time lossless migration from any legacy `localStorage` gallery key
 * and the legacy `kidnet_gallery_v1` IndexedDB store into `kidnet-artworks-v1`.
 * Memoized so it executes at most once per page load.
 */
export function ensureLegacyGalleryMigrated() {
  if (!legacyMigrationPromise) {
    legacyMigrationPromise = (async () => {
      await defaultStore.migrateLegacyGallery(undefined);
      await migrateLegacyIdbDrawings(defaultStore);
    })().catch((error) => {
      console.warn('[KidNet ArtworkStore] One-time legacy migration warning:', error);
    });
  }
  return legacyMigrationPromise;
}

export async function saveArtwork(input) {
  await ensureLegacyGalleryMigrated();
  return defaultStore.saveArtwork(input);
}

export async function listArtworks() {
  await ensureLegacyGalleryMigrated();
  return defaultStore.listArtworks();
}

export async function getArtwork(id) {
  await ensureLegacyGalleryMigrated();
  return defaultStore.getArtwork(id);
}

export async function deleteArtwork(id) {
  await ensureLegacyGalleryMigrated();
  return defaultStore.deleteArtwork(id);
}

export async function clearArtworks() {
  await ensureLegacyGalleryMigrated();
  return defaultStore.clearArtworks();
}

export async function countArtworks() {
  await ensureLegacyGalleryMigrated();
  return defaultStore.countArtworks();
}

export async function migrateLegacyGallery(legacyItems, options) {
  return defaultStore.migrateLegacyGallery(legacyItems, options);
}
