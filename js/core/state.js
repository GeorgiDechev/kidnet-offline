/**
 * Offline KidNet — Fail-Closed State & Persistence Manager.
 *
 * Stores settings, screen-time accounting, and salted SHA-256 PIN credentials
 * in `localStorage` under a strictly validated schema. If persisted data is
 * missing, corrupted, or tampered with, the manager logs a structured error
 * and fails closed to safe defaults.
 *
 * Saved drawings from the Art Studio are persisted locally in `IndexedDB`.
 *
 * Security invariant: plaintext PINs are never stored anywhere. Default PIN
 * `1234` is salted and hashed on first run, and `isDefaultPin` remains true
 * until a caregiver replaces it.
 */

const STORAGE_KEY = 'kidnet_state_v1';
const SCHEMA_VERSION = 1;
const DEFAULT_PIN_PLAINTEXT = '1234';
const DEFAULT_DAILY_LIMIT_SEC = 1800; // 30 minutes
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;
const MODULE_KEYS = ['explore', 'learn', 'play', 'create'];
const VALID_LANGS = ['bg', 'en'];
const HEX_REGEX = /^[0-9a-f]+$/;
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const GALLERY_DB_NAME = 'kidnet_gallery_v1';
const GALLERY_DB_VERSION = 1;
const GALLERY_STORE_NAME = 'drawings';
const MAX_GALLERY_ITEMS = 24;

let currentState = null;
const listeners = new Set();
let hasWarnedCryptoFallback = false;

/**
 * Return today's local calendar date key as `YYYY-MM-DD`.
 * Screen-time resets strictly when this local date key changes.
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Encode raw bytes to lowercase hexadecimal.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

/**
 * Generate a cryptographically random 16-byte salt as lowercase hex.
 * @returns {string}
 */
function generateSaltHex() {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
    return bytesToHex(bytes);
  }
  console.error('[KidNet State] crypto.getRandomValues is unavailable; salt entropy degraded.');
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytesToHex(bytes);
}

/**
 * Pure-JS FIPS 180-4 SHA-256 fallback used ONLY when `crypto.subtle` is absent
 * (e.g., plain HTTP LAN preview on tablets, which browsers mark non-secure).
 * Matches `crypto.subtle.digest('SHA-256', ...)` byte-for-byte.
 * @param {Uint8Array} data
 * @returns {string}
 */
function sha256FallbackHex(data) {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  const W = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i += 1) {
    outView.setUint32(i * 4, H[i], false);
  }
  return bytesToHex(out);
}

/**
 * Compute SHA-256 hex digest using `crypto.subtle.digest` when available.
 * @param {string} text
 * @returns {Promise<string>}
 */
export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  if (globalThis.crypto && globalThis.crypto.subtle && typeof globalThis.crypto.subtle.digest === 'function') {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return bytesToHex(new Uint8Array(digest));
  }
  if (!hasWarnedCryptoFallback) {
    console.warn(
      '[KidNet State] crypto.subtle is unavailable on this origin; using FIPS 180-4 SHA-256 JS fallback.',
    );
    hasWarnedCryptoFallback = true;
  }
  return sha256FallbackHex(bytes);
}

/**
 * Build a salted SHA-256 PIN credential object.
 * @param {string} pinStr
 * @param {boolean} isDefaultPin
 * @returns {Promise<{ saltHex: string, hashHex: string, isDefaultPin: boolean, failedAttempts: number, lockoutUntilMs: number }>}
 */
async function createPinRecord(pinStr, isDefaultPin) {
  const saltHex = generateSaltHex();
  const hashHex = await sha256Hex(`${saltHex}:${pinStr}`);
  return {
    saltHex,
    hashHex,
    isDefaultPin,
    failedAttempts: 0,
    lockoutUntilMs: 0,
  };
}

/**
 * Create a brand-new fail-closed default state object.
 * @returns {Promise<object>}
 */
async function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    dateKey: getLocalDateKey(),
    dailyLimitSec: DEFAULT_DAILY_LIMIT_SEC,
    usedSec: 0,
    isLocked: false,
    enabledModules: {
      explore: true,
      learn: true,
      play: true,
      create: true,
    },
    lang: 'bg',
    soundEnabled: true,
    ttsEnabled: true,
    pin: await createPinRecord(DEFAULT_PIN_PLAINTEXT, true),
  };
}

/**
 * Return true if `value` is a finite non-negative integer.
 * @param {unknown} value
 * @returns {boolean}
 */
function isNonNegInt(value) {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 0;
}

/**
 * Strictly validate an untrusted state object read from `localStorage`.
 * Rejects tampered or malformed fields rather than guessing.
 * @param {unknown} raw
 * @returns {boolean}
 */
function isValidStateSchema(raw) {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return false;
  }
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return false;
  }
  if (typeof raw.dateKey !== 'string' || !DATE_KEY_REGEX.test(raw.dateKey)) {
    return false;
  }
  if (!isNonNegInt(raw.dailyLimitSec) || raw.dailyLimitSec > 86400) {
    return false;
  }
  if (!isNonNegInt(raw.usedSec) || raw.usedSec > 86400 * 2) {
    return false;
  }
  if (typeof raw.isLocked !== 'boolean') {
    return false;
  }
  if (!VALID_LANGS.includes(raw.lang)) {
    return false;
  }
  if (typeof raw.soundEnabled !== 'boolean' || typeof raw.ttsEnabled !== 'boolean') {
    return false;
  }

  const mods = raw.enabledModules;
  if (typeof mods !== 'object' || mods === null || Array.isArray(mods)) {
    return false;
  }
  for (const key of MODULE_KEYS) {
    if (typeof mods[key] !== 'boolean') {
      return false;
    }
  }

  const pin = raw.pin;
  if (typeof pin !== 'object' || pin === null || Array.isArray(pin)) {
    return false;
  }
  if (typeof pin.saltHex !== 'string' || pin.saltHex.length !== 32 || !HEX_REGEX.test(pin.saltHex)) {
    return false;
  }
  if (typeof pin.hashHex !== 'string' || pin.hashHex.length !== 64 || !HEX_REGEX.test(pin.hashHex)) {
    return false;
  }
  if (typeof pin.isDefaultPin !== 'boolean') {
    return false;
  }
  if (!isNonNegInt(pin.failedAttempts) || pin.failedAttempts > MAX_FAILED_ATTEMPTS) {
    return false;
  }
  if (!isNonNegInt(pin.lockoutUntilMs)) {
    return false;
  }

  return true;
}

/**
 * Persist current state to `localStorage`. Logs structured errors on failure.
 */
function persistState() {
  if (!currentState) {
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState));
  } catch (error) {
    console.error('[KidNet State] Failed to persist state to localStorage:', error);
  }
}

/**
 * Return a safe shallow-cloned snapshot of current state for consumers.
 * @returns {object}
 */
export function getState() {
  if (!currentState) {
    throw new Error('[KidNet State] getState() called before initState().');
  }
  return {
    ...currentState,
    enabledModules: { ...currentState.enabledModules },
    pin: {
      isDefaultPin: currentState.pin.isDefaultPin,
      failedAttempts: currentState.pin.failedAttempts,
      lockoutUntilMs: currentState.pin.lockoutUntilMs,
    },
  };
}

/**
 * Notify all subscribed UI listeners of a state change.
 */
function notify() {
  const snapshot = getState();
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch (error) {
      console.error('[KidNet State] Subscriber callback failed:', error);
    }
  }
}

/**
 * Subscribe to state updates. Returns an unsubscribe function.
 * @param {(state: object) => void} listener
 * @returns {() => void}
 */
export function subscribe(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Initialize persisted state, validate schema, apply calendar day rollover,
 * and enforce the break-time lock invariant.
 * @returns {Promise<object>}
 */
export async function initState() {
  let rawString = null;
  try {
    rawString = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    console.error('[KidNet State] localStorage read failed; using fail-closed defaults:', error);
  }

  if (rawString === null) {
    currentState = await createDefaultState();
    persistState();
    return getState();
  }

  let parsed;
  try {
    parsed = JSON.parse(rawString);
  } catch (error) {
    console.error('[KidNet State] Corrupted JSON in localStorage; resetting to safe defaults:', error);
    currentState = await createDefaultState();
    persistState();
    return getState();
  }

  if (!isValidStateSchema(parsed)) {
    console.error('[KidNet State] Schema validation failed for persisted state; resetting to safe defaults:', parsed);
    currentState = await createDefaultState();
    persistState();
    return getState();
  }

  currentState = parsed;

  // Reset daily screen-time ONLY when the local calendar date changes.
  const todayKey = getLocalDateKey();
  if (currentState.dateKey !== todayKey) {
    currentState.dateKey = todayKey;
    currentState.usedSec = 0;
    currentState.isLocked = false;
  }

  // Enforce lock invariant on boot (survives hard reloads).
  if (currentState.dailyLimitSec > 0 && currentState.usedSec >= currentState.dailyLimitSec) {
    currentState.isLocked = true;
  }

  persistState();
  return getState();
}

/**
 * Advance active screen time by one second and enforce the break-time lock.
 * @returns {boolean} True when the lock state transitioned to locked.
 */
export function tickActiveSecond() {
  if (!currentState) {
    return false;
  }

  // Handle midnight rollover while the tablet stays open.
  const todayKey = getLocalDateKey();
  if (currentState.dateKey !== todayKey) {
    currentState.dateKey = todayKey;
    currentState.usedSec = 0;
    currentState.isLocked = false;
  }

  if (currentState.isLocked) {
    return false;
  }

  currentState.usedSec += 1;
  let justLocked = false;
  if (currentState.dailyLimitSec > 0 && currentState.usedSec >= currentState.dailyLimitSec) {
    currentState.isLocked = true;
    justLocked = true;
  }

  persistState();
  notify();
  return justLocked;
}

/**
 * Extend today's limit by `minutes` relative to the larger of `dailyLimitSec` or `usedSec`
 * and unlock the break overlay immediately.
 * @param {number} minutes
 */
export function extendTimeMinutes(minutes) {
  if (!currentState || !Number.isFinite(minutes) || minutes <= 0) {
    return;
  }
  const addSec = Math.round(minutes * 60);
  if (currentState.dailyLimitSec > 0) {
    currentState.dailyLimitSec = Math.min(86400, Math.max(currentState.dailyLimitSec, currentState.usedSec) + addSec);
  }
  currentState.isLocked = false;
  persistState();
  notify();
}

/**
 * Reset today's accumulated screen time to zero and lift any active break lock.
 */
export function resetTodayTimer() {
  if (!currentState) {
    return;
  }
  currentState.dateKey = getLocalDateKey();
  currentState.usedSec = 0;
  currentState.isLocked = false;
  persistState();
  notify();
}

/**
 * Immediately engage the persistent break-time lock overlay (caregiver action).
 * Survives page reloads until unlocked with the caregiver PIN.
 */
export function startBreakNow() {
  if (!currentState) {
    return;
  }
  currentState.isLocked = true;
  persistState();
  notify();
}

/**
 * Update the daily screen-time limit in seconds (`0` means unlimited).
 * @param {number} seconds
 */
export function setDailyLimit(seconds) {
  if (!currentState || !isNonNegInt(seconds) || seconds > 86400) {
    console.error('[KidNet State] Invalid daily limit rejected:', seconds);
    return;
  }
  currentState.dailyLimitSec = seconds;
  currentState.isLocked = seconds > 0 && currentState.usedSec >= seconds;
  persistState();
  notify();
}

/**
 * Update general caregiver preferences (`lang`, `soundEnabled`, `ttsEnabled`, `enabledModules`).
 * @param {{ lang?: string, soundEnabled?: boolean, ttsEnabled?: boolean, enabledModules?: Record<string, boolean> }} partial
 */
export function updateSettings(partial) {
  if (!currentState || typeof partial !== 'object' || partial === null) {
    return;
  }
  if (partial.lang !== undefined) {
    if (VALID_LANGS.includes(partial.lang)) {
      currentState.lang = partial.lang;
    } else {
      console.error('[KidNet State] Rejected unsupported language:', partial.lang);
    }
  }
  if (typeof partial.soundEnabled === 'boolean') {
    currentState.soundEnabled = partial.soundEnabled;
  }
  if (typeof partial.ttsEnabled === 'boolean') {
    currentState.ttsEnabled = partial.ttsEnabled;
  }
  if (typeof partial.enabledModules === 'object' && partial.enabledModules !== null) {
    for (const key of MODULE_KEYS) {
      if (typeof partial.enabledModules[key] === 'boolean') {
        currentState.enabledModules[key] = partial.enabledModules[key];
      }
    }
  }
  persistState();
  notify();
}

/**
 * Compute remaining PIN lockout time in milliseconds.
 * @returns {number}
 */
export function getLockoutRemainingMs() {
  if (!currentState) {
    return 0;
  }
  const remaining = currentState.pin.lockoutUntilMs - Date.now();
  return remaining > 0 ? remaining : 0;
}

/**
 * Constant-time hex string equality check to avoid trivial timing leaks.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verify a candidate 4-digit PIN against the salted SHA-256 hash.
 * Enforces a persisted 30-second lockout after 5 consecutive failures.
 * @param {string} pinStr
 * @returns {Promise<{ ok: boolean, lockedOut: boolean, remainingMs: number, attemptsLeft: number }>}
 */
export async function verifyPin(pinStr) {
  if (!currentState) {
    throw new Error('[KidNet State] verifyPin() called before initState().');
  }

  const remainingMs = getLockoutRemainingMs();
  if (remainingMs > 0) {
    return { ok: false, lockedOut: true, remainingMs, attemptsLeft: 0 };
  }

  // Clear expired lockout cleanly before counting a fresh batch of attempts.
  if (currentState.pin.lockoutUntilMs > 0 && remainingMs === 0) {
    currentState.pin.lockoutUntilMs = 0;
    currentState.pin.failedAttempts = 0;
  }

  const candidateHash = await sha256Hex(`${currentState.pin.saltHex}:${String(pinStr)}`);
  if (timingSafeEqual(candidateHash, currentState.pin.hashHex)) {
    currentState.pin.failedAttempts = 0;
    currentState.pin.lockoutUntilMs = 0;
    persistState();
    notify();
    return { ok: true, lockedOut: false, remainingMs: 0, attemptsLeft: MAX_FAILED_ATTEMPTS };
  }

  currentState.pin.failedAttempts += 1;
  if (currentState.pin.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    currentState.pin.lockoutUntilMs = Date.now() + LOCKOUT_DURATION_MS;
    persistState();
    notify();
    return { ok: false, lockedOut: true, remainingMs: LOCKOUT_DURATION_MS, attemptsLeft: 0 };
  }

  persistState();
  notify();
  return {
    ok: false,
    lockedOut: false,
    remainingMs: 0,
    attemptsLeft: MAX_FAILED_ATTEMPTS - currentState.pin.failedAttempts,
  };
}

/**
 * Replace the caregiver PIN with a new 4-digit code stored as a salted SHA-256 hash.
 * @param {string} newPinStr
 * @returns {Promise<boolean>}
 */
export async function changePin(newPinStr) {
  if (!currentState || typeof newPinStr !== 'string' || !/^\d{4}$/.test(newPinStr)) {
    return false;
  }
  currentState.pin = await createPinRecord(newPinStr, false);
  persistState();
  notify();
  return true;
}

/* ---------- IndexedDB Drawings Gallery ---------- */

/**
 * Open (and upgrade if needed) the local IndexedDB database for saved drawings.
 * @returns {Promise<IDBDatabase>}
 */
function openGalleryDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }
    const request = indexedDB.open(GALLERY_DB_NAME, GALLERY_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(GALLERY_STORE_NAME)) {
        db.createObjectStore(GALLERY_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open gallery IndexedDB.'));
  });
}

/**
 * Validate a persisted drawing record read back from IndexedDB.
 * @param {unknown} item
 * @returns {boolean}
 */
function isValidDrawingRecord(item) {
  return (
    typeof item === 'object' &&
    item !== null &&
    typeof item.id === 'string' &&
    typeof item.createdAt === 'number' &&
    typeof item.dataUrl === 'string' &&
    item.dataUrl.startsWith('data:image/png;base64,') &&
    typeof item.width === 'number' &&
    typeof item.height === 'number'
  );
}

/**
 * Save a PNG drawing data URL to the local IndexedDB gallery, pruning old entries beyond 24.
 * @param {string} dataUrl
 * @param {number} width
 * @param {number} height
 * @returns {Promise<object>}
 */
export async function saveDrawing(dataUrl, width, height) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
    throw new Error('Only PNG data URLs can be stored in the gallery.');
  }
  const db = await openGalleryDb();
  const record = {
    id: `art_${Date.now()}_${generateSaltHex().slice(0, 8)}`,
    createdAt: Date.now(),
    dataUrl,
    width,
    height,
  };

  await new Promise((resolve, reject) => {
    const tx = db.transaction(GALLERY_STORE_NAME, 'readwrite');
    tx.objectStore(GALLERY_STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to write drawing record.'));
  });

  // Keep the gallery bounded so tablet storage stays clean.
  const all = await listDrawings();
  if (all.length > MAX_GALLERY_ITEMS) {
    const toRemove = all.slice(MAX_GALLERY_ITEMS);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE_NAME, 'readwrite');
      const store = tx.objectStore(GALLERY_STORE_NAME);
      for (const oldItem of toRemove) {
        store.delete(oldItem.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to prune old gallery drawings.'));
    });
  }

  db.close();
  return record;
}

/**
 * List all valid saved drawings from IndexedDB, newest first.
 * @returns {Promise<Array<{ id: string, createdAt: number, dataUrl: string, width: number, height: number }>>}
 */
export async function listDrawings() {
  const db = await openGalleryDb();
  try {
    const items = await new Promise((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE_NAME, 'readonly');
      const request = tx.objectStore(GALLERY_STORE_NAME).getAll();
      request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
      request.onerror = () => reject(request.error || new Error('Failed to read gallery drawings.'));
    });
    return items
      .filter((item) => {
        const valid = isValidDrawingRecord(item);
        if (!valid) {
          console.warn('[KidNet Gallery] Skipping invalid drawing record:', item);
        }
        return valid;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } finally {
    db.close();
  }
}

/**
 * Delete a saved drawing by ID from IndexedDB.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteDrawing(id) {
  if (typeof id !== 'string' || id.length === 0) {
    return;
  }
  const db = await openGalleryDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE_NAME, 'readwrite');
      tx.objectStore(GALLERY_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete drawing record.'));
    });
  } finally {
    db.close();
  }
}
