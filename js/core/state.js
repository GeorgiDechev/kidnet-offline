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

import { sha256Hex as sha256PureJsHex } from './sha256.js';
import { STICKER_IDS, STICKER_PAGE_IDS } from '../data/sticker_svgs.js';
import {
  DAILY_MISSION_BONUS_STARS,
  createDailyMissionState,
  sanitizeDailyMissionState,
  recordDailyMissionActivity,
  isValidActivityId,
} from './daily_mission.js';
import { WARNING_THRESHOLD_SEC } from './screen_timer.js';
import { DEFAULT_AGE_PROFILE, isValidAgeProfile, normalizeAgeProfile } from './age_filter.js';
import {
  DEFAULT_PINNED_ACTIVITIES,
  normalizePinnedActivities,
} from './kid_home.js';
import {
  createDefaultUiPrefs,
  sanitizeHiddenActivities,
  sanitizeUiPrefs,
} from './ui_prefs.js';
import {
  createDefaultScaffoldingMastery,
  sanitizeScaffoldingMastery,
  updateModuleMastery,
  isScaffoldModuleId,
} from './scaffolding.js';
import { playCelebration } from './sfx.js';

const STORAGE_KEY = 'kidnet_state_v1';
const SANDBOX_STORAGE_KEY = 'kidnet_sticker_sandbox_v1';
const SCHEMA_VERSION = 1;
const DEFAULT_PIN_PLAINTEXT = '1234';
const DEFAULT_DAILY_LIMIT_SEC = 1800; // 30 minutes
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;
const MODULE_KEYS = ['explore', 'learn', 'play', 'create'];
const VALID_LANGS = ['bg', 'en'];
const HEX_REGEX = /^[0-9a-f]+$/;
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const STARS_PER_STICKER = 2;
const MAX_PLACED_STICKERS = 80;
const VALID_STICKER_ID_SET = new Set(STICKER_IDS);
const VALID_PAGE_ID_SET = new Set(STICKER_PAGE_IDS);

const GALLERY_DB_NAME = 'kidnet_gallery_v1';
const GALLERY_DB_VERSION = 1;
const GALLERY_STORE_NAME = 'drawings';
const MAX_GALLERY_ITEMS = 24;

let currentState = null;
const listeners = new Set();
let hasWarnedCryptoFallback = false;
let onStickerUnlockedCallback = null;
let onDailyMissionCompletedCallback = null;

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
 * Delegates to the standalone verified implementation in `./sha256.js`.
 * @param {Uint8Array} data
 * @returns {string}
 */
function sha256FallbackHex(data) {
  return sha256PureJsHex(data);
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
 * Create a brand-new fail-closed default rewards object for the Sticker Album.
 * @returns {{ totalStars: number, unlockedStickerIds: string[], placedStickers: Array<{ id: string, pageId: string, x: number, y: number, scale: number }> }}
 */
function createDefaultRewards() {
  return {
    totalStars: 0,
    unlockedStickerIds: [],
    placedStickers: [],
  };
}

/**
 * Create a brand-new fail-closed default local activity statistics object.
 * @returns {{ byActivity: Record<string, { rounds: number, stars: number, lastPlayedAt: number }>, lastActivityId: string | null, lastActivityAt: number }}
 */
function createDefaultActivityStats() {
  return {
    byActivity: {},
    lastActivityId: null,
    lastActivityAt: 0,
  };
}

/**
 * Create a brand-new fail-closed default state object.
 * @returns {Promise<object>}
 */
async function createDefaultState() {
  const todayKey = getLocalDateKey();
  return {
    schemaVersion: SCHEMA_VERSION,
    dateKey: todayKey,
    dailyLimitSec: DEFAULT_DAILY_LIMIT_SEC,
    usedSec: 0,
    isLocked: false,
    warningShownForSession: false,
    enabledModules: {
      explore: true,
      learn: true,
      play: true,
      create: true,
    },
    lang: 'bg',
    soundEnabled: true,
    ttsEnabled: true,
    sfxEnabled: true,
    ageProfile: DEFAULT_AGE_PROFILE,
    kidSimpleHome: false,
    kidHomeLockNav: false,
    pinnedActivities: [...DEFAULT_PINNED_ACTIVITIES],
    uiPrefs: createDefaultUiPrefs(),
    pin: await createPinRecord(DEFAULT_PIN_PLAINTEXT, true),
    rewards: createDefaultRewards(),
    dailyMission: createDailyMissionState(todayKey, 0, DEFAULT_AGE_PROFILE, []),
    activityStats: createDefaultActivityStats(),
    scaffoldingMastery: createDefaultScaffoldingMastery(),
  };
}

/**
 * Strictly validate and sanitize a persisted `rewards` payload.
 * Missing `rewards` (upgrading from earlier versions) initializes cleanly;
 * corrupted or tampered `rewards` fail closed to safe defaults without
 * disturbing timer or PIN state.
 * @param {unknown} rawRewards
 * @returns {{ totalStars: number, unlockedStickerIds: string[], placedStickers: Array<{ id: string, pageId: string, x: number, y: number, scale: number }> }}
 */
function sanitizeRewards(rawRewards) {
  if (rawRewards === undefined) {
    return createDefaultRewards();
  }
  if (typeof rawRewards !== 'object' || rawRewards === null || Array.isArray(rawRewards)) {
    console.error('[KidNet State] Corrupted rewards payload; failing closed to default rewards.');
    return createDefaultRewards();
  }

  let totalStars = 0;
  if (isNonNegInt(rawRewards.totalStars) && rawRewards.totalStars <= 1_000_000) {
    totalStars = rawRewards.totalStars;
  } else {
    console.error('[KidNet State] Invalid rewards.totalStars; failing closed to 0:', rawRewards.totalStars);
  }

  const unlockedSet = new Set();
  if (Array.isArray(rawRewards.unlockedStickerIds)) {
    for (const id of rawRewards.unlockedStickerIds) {
      if (typeof id === 'string' && VALID_STICKER_ID_SET.has(id)) {
        unlockedSet.add(id);
      } else {
        console.warn('[KidNet State] Skipping invalid unlocked sticker ID:', id);
      }
    }
  } else if (rawRewards.unlockedStickerIds !== undefined) {
    console.error('[KidNet State] Corrupted rewards.unlockedStickerIds; failing closed to [].');
  }

  const placedStickers = [];
  if (Array.isArray(rawRewards.placedStickers)) {
    for (const entry of rawRewards.placedStickers) {
      if (placedStickers.length >= MAX_PLACED_STICKERS) {
        break;
      }
      if (
        typeof entry === 'object' &&
        entry !== null &&
        typeof entry.id === 'string' &&
        VALID_STICKER_ID_SET.has(entry.id) &&
        typeof entry.pageId === 'string' &&
        VALID_PAGE_ID_SET.has(entry.pageId) &&
        typeof entry.x === 'number' &&
        Number.isFinite(entry.x) &&
        typeof entry.y === 'number' &&
        Number.isFinite(entry.y) &&
        typeof entry.scale === 'number' &&
        Number.isFinite(entry.scale)
      ) {
        placedStickers.push({
          id: entry.id,
          pageId: entry.pageId,
          x: Math.max(4, Math.min(96, entry.x)),
          y: Math.max(6, Math.min(94, entry.y)),
          scale: Math.max(0.5, Math.min(1.8, entry.scale)),
        });
      } else {
        console.warn('[KidNet State] Skipping invalid placed sticker entry:', entry);
      }
    }
  } else if (rawRewards.placedStickers !== undefined) {
    console.error('[KidNet State] Corrupted rewards.placedStickers; failing closed to [].');
  }

  return {
    totalStars,
    unlockedStickerIds: Array.from(unlockedSet),
    placedStickers,
  };
}

/**
 * Strictly validate and sanitize persisted local `activityStats`.
 * Upgrades missing stats cleanly and fails closed on corrupted entries without
 * affecting rewards, timer, or PIN state.
 * @param {unknown} rawStats
 * @returns {{ byActivity: Record<string, { rounds: number, stars: number, lastPlayedAt: number }>, lastActivityId: string | null, lastActivityAt: number }}
 */
function sanitizeActivityStats(rawStats) {
  if (rawStats === undefined) {
    return createDefaultActivityStats();
  }
  if (typeof rawStats !== 'object' || rawStats === null || Array.isArray(rawStats)) {
    console.error('[KidNet State] Corrupted activityStats payload; failing closed to defaults.');
    return createDefaultActivityStats();
  }

  const byActivity = {};
  if (
    typeof rawStats.byActivity === 'object' &&
    rawStats.byActivity !== null &&
    !Array.isArray(rawStats.byActivity)
  ) {
    for (const [actId, rec] of Object.entries(rawStats.byActivity)) {
      if (!isValidActivityId(actId) || typeof rec !== 'object' || rec === null || Array.isArray(rec)) {
        continue;
      }
      byActivity[actId] = {
        rounds: isNonNegInt(rec.rounds) && rec.rounds <= 1_000_000 ? rec.rounds : 0,
        stars: isNonNegInt(rec.stars) && rec.stars <= 1_000_000 ? rec.stars : 0,
        lastPlayedAt: isNonNegInt(rec.lastPlayedAt) ? rec.lastPlayedAt : 0,
      };
    }
  }

  const lastActivityId = isValidActivityId(rawStats.lastActivityId) ? rawStats.lastActivityId : null;
  const lastActivityAt = isNonNegInt(rawStats.lastActivityAt) ? rawStats.lastActivityAt : 0;

  return {
    byActivity,
    lastActivityId,
    lastActivityAt,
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
  const clonedByActivity = {};
  for (const [actId, rec] of Object.entries(currentState.activityStats.byActivity)) {
    clonedByActivity[actId] = { ...rec };
  }
  const clonedMastery = {};
  const rawMastery = sanitizeScaffoldingMastery(currentState.scaffoldingMastery);
  for (const [modId, rec] of Object.entries(rawMastery)) {
    clonedMastery[modId] = { ...rec };
  }
  const safeUiPrefs = sanitizeUiPrefs(currentState.uiPrefs);
  return {
    ...currentState,
    warningShownForSession: Boolean(currentState.warningShownForSession),
    sfxEnabled: typeof currentState.sfxEnabled === 'boolean' ? currentState.sfxEnabled : true,
    ageProfile: normalizeAgeProfile(currentState.ageProfile),
    kidSimpleHome: Boolean(currentState.kidSimpleHome),
    kidHomeLockNav: Boolean(currentState.kidHomeLockNav),
    pinnedActivities: normalizePinnedActivities(currentState.pinnedActivities),
    uiPrefs: {
      preReaderMode: Boolean(safeUiPrefs.preReaderMode),
      hiddenActivities: [...safeUiPrefs.hiddenActivities],
    },
    enabledModules: { ...currentState.enabledModules },
    pin: {
      isDefaultPin: currentState.pin.isDefaultPin,
      failedAttempts: currentState.pin.failedAttempts,
      lockoutUntilMs: currentState.pin.lockoutUntilMs,
    },
    rewards: {
      totalStars: currentState.rewards.totalStars,
      unlockedStickerIds: [...currentState.rewards.unlockedStickerIds],
      placedStickers: currentState.rewards.placedStickers.map((entry) => ({ ...entry })),
    },
    dailyMission: {
      dateKey: currentState.dailyMission.dateKey,
      activityIds: [...currentState.dailyMission.activityIds],
      completedIds: [...currentState.dailyMission.completedIds],
      bonusClaimed: Boolean(currentState.dailyMission.bonusClaimed),
      totalMissionsCompleted: currentState.dailyMission.totalMissionsCompleted,
    },
    activityStats: {
      byActivity: clonedByActivity,
      lastActivityId: currentState.activityStats.lastActivityId,
      lastActivityAt: currentState.activityStats.lastActivityAt,
    },
    scaffoldingMastery: clonedMastery,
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

  const todayKey = getLocalDateKey();
  const normalizedAgeProfile = normalizeAgeProfile(parsed.ageProfile);
  let normalizedSfxEnabled = true;
  if (typeof parsed.sfxEnabled === 'boolean') {
    normalizedSfxEnabled = parsed.sfxEnabled;
  } else if (parsed.sfxEnabled !== undefined) {
    console.warn(
      '[KidNet State] Invalid persisted sfxEnabled; failing closed to true:',
      parsed.sfxEnabled,
    );
  }

  let normalizedKidSimpleHome = false;
  if (typeof parsed.kidSimpleHome === 'boolean') {
    normalizedKidSimpleHome = parsed.kidSimpleHome;
  } else if (parsed.kidSimpleHome !== undefined) {
    console.warn(
      '[KidNet State] Invalid persisted kidSimpleHome; failing closed to false:',
      parsed.kidSimpleHome,
    );
  }

  let normalizedKidHomeLockNav = false;
  if (typeof parsed.kidHomeLockNav === 'boolean') {
    normalizedKidHomeLockNav = parsed.kidHomeLockNav;
  } else if (parsed.kidHomeLockNav !== undefined) {
    console.warn(
      '[KidNet State] Invalid persisted kidHomeLockNav; failing closed to false:',
      parsed.kidHomeLockNav,
    );
  }

  const normalizedPinnedActivities = normalizePinnedActivities(parsed.pinnedActivities);
  const normalizedUiPrefs = sanitizeUiPrefs(parsed.uiPrefs);

  currentState = {
    ...parsed,
    warningShownForSession: Boolean(parsed.warningShownForSession),
    sfxEnabled: normalizedSfxEnabled,
    ageProfile: normalizedAgeProfile,
    kidSimpleHome: normalizedKidSimpleHome,
    kidHomeLockNav: normalizedKidHomeLockNav,
    pinnedActivities: normalizedPinnedActivities,
    uiPrefs: normalizedUiPrefs,
    rewards: sanitizeRewards(parsed.rewards),
    dailyMission: sanitizeDailyMissionState(
      parsed.dailyMission,
      todayKey,
      normalizedAgeProfile,
      normalizedUiPrefs.hiddenActivities,
    ),
    activityStats: sanitizeActivityStats(parsed.activityStats),
    scaffoldingMastery: sanitizeScaffoldingMastery(parsed.scaffoldingMastery),
  };

  // Reset daily screen-time ONLY when the local calendar date changes.
  if (currentState.dateKey !== todayKey) {
    currentState.dateKey = todayKey;
    currentState.usedSec = 0;
    currentState.isLocked = false;
    currentState.warningShownForSession = false;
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
  return applyActiveTimerDelta(1).justLocked;
}

/**
 * Advance active screen time by a clamped non-negative integer delta in seconds,
 * handle midnight calendar rollover (both timer and Daily Mission), optionally
 * latch the once-per-session 2-minute warning flag, and enforce the break lock.
 *
 * @param {number} deltaSec
 * @param {{ markWarningShown?: boolean }} [options]
 * @returns {{ justLocked: boolean, rolledOver: boolean }}
 */
export function applyActiveTimerDelta(deltaSec, options = {}) {
  if (!currentState) {
    return { justLocked: false, rolledOver: false };
  }

  // Handle midnight rollover while the tablet stays open.
  const todayKey = getLocalDateKey();
  let rolledOver = false;
  if (currentState.dateKey !== todayKey) {
    currentState.dateKey = todayKey;
    currentState.usedSec = 0;
    currentState.isLocked = false;
    currentState.warningShownForSession = false;
    currentState.dailyMission = sanitizeDailyMissionState(
      currentState.dailyMission,
      todayKey,
      currentState.ageProfile,
      sanitizeUiPrefs(currentState.uiPrefs).hiddenActivities,
    );
    rolledOver = true;
  }

  if (currentState.isLocked) {
    if (rolledOver) {
      persistState();
      notify();
    }
    return { justLocked: false, rolledOver };
  }

  const safeDelta =
    typeof deltaSec === 'number' && Number.isInteger(deltaSec) && deltaSec > 0
      ? Math.min(5, deltaSec)
      : 0;

  if (safeDelta > 0) {
    currentState.usedSec = Math.min(86400 * 2, currentState.usedSec + safeDelta);
  }
  if (options.markWarningShown) {
    currentState.warningShownForSession = true;
  }

  let justLocked = false;
  if (currentState.dailyLimitSec > 0 && currentState.usedSec >= currentState.dailyLimitSec) {
    currentState.isLocked = true;
    justLocked = true;
  }

  if (safeDelta > 0 || options.markWarningShown || justLocked || rolledOver) {
    persistState();
    notify();
  }
  return { justLocked, rolledOver };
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
  if (
    currentState.dailyLimitSec === 0 ||
    currentState.dailyLimitSec - currentState.usedSec > WARNING_THRESHOLD_SEC
  ) {
    currentState.warningShownForSession = false;
  }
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
  currentState.warningShownForSession = false;
  persistState();
  notify();
}

/**
 * Disable the screen-time limit for the rest of today (`dailyLimitSec = 0`)
 * and immediately lift any active break lock.
 */
export function disableTimerForToday() {
  if (!currentState) {
    return;
  }
  currentState.dailyLimitSec = 0;
  currentState.isLocked = false;
  currentState.warningShownForSession = false;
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
  if (seconds === 0 || seconds - currentState.usedSec > WARNING_THRESHOLD_SEC) {
    currentState.warningShownForSession = false;
  }
  persistState();
  notify();
}

/**
 * Update general caregiver preferences (`lang`, `soundEnabled`, `ttsEnabled`, `sfxEnabled`, `ageProfile`, `kidSimpleHome`, `kidHomeLockNav`, `pinnedActivities`, `enabledModules`).
 * @param {{ lang?: string, soundEnabled?: boolean, ttsEnabled?: boolean, sfxEnabled?: boolean, ageProfile?: string, kidSimpleHome?: boolean, kidHomeLockNav?: boolean, pinnedActivities?: string[], enabledModules?: Record<string, boolean> }} partial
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
  if (typeof partial.sfxEnabled === 'boolean') {
    currentState.sfxEnabled = partial.sfxEnabled;
  }
  if (typeof partial.kidSimpleHome === 'boolean') {
    currentState.kidSimpleHome = partial.kidSimpleHome;
  }
  if (typeof partial.kidHomeLockNav === 'boolean') {
    currentState.kidHomeLockNav = partial.kidHomeLockNav;
  }
  if (partial.pinnedActivities !== undefined) {
    currentState.pinnedActivities = normalizePinnedActivities(partial.pinnedActivities);
  }
  if (partial.uiPrefs !== undefined && typeof partial.uiPrefs === 'object' && partial.uiPrefs !== null && !Array.isArray(partial.uiPrefs)) {
    const prevUi = sanitizeUiPrefs(currentState.uiPrefs);
    const nextPreReader =
      typeof partial.uiPrefs.preReaderMode === 'boolean'
        ? partial.uiPrefs.preReaderMode
        : prevUi.preReaderMode;
    const nextHidden =
      partial.uiPrefs.hiddenActivities !== undefined
        ? sanitizeHiddenActivities(partial.uiPrefs.hiddenActivities)
        : prevUi.hiddenActivities;
    const hiddenChanged =
      nextHidden.length !== prevUi.hiddenActivities.length ||
      nextHidden.some((id, idx) => prevUi.hiddenActivities[idx] !== id);
    currentState.uiPrefs = {
      preReaderMode: nextPreReader,
      hiddenActivities: nextHidden,
    };
    if (hiddenChanged) {
      currentState.dailyMission = sanitizeDailyMissionState(
        currentState.dailyMission,
        getLocalDateKey(),
        currentState.ageProfile,
        nextHidden,
      );
    }
  }
  if (partial.ageProfile !== undefined) {
    if (isValidAgeProfile(partial.ageProfile)) {
      if (currentState.ageProfile !== partial.ageProfile) {
        currentState.ageProfile = partial.ageProfile;
        currentState.dailyMission = sanitizeDailyMissionState(
          currentState.dailyMission,
          getLocalDateKey(),
          currentState.ageProfile,
          sanitizeUiPrefs(currentState.uiPrefs).hiddenActivities,
        );
      }
    } else {
      console.error('[KidNet State] Rejected unsupported ageProfile:', partial.ageProfile);
    }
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

/* ---------- Cross-App Sticker Album Rewards ---------- */

/**
 * Register a UI notification hook fired whenever `awardActivityStar` unlocks
 * one or more new stickers.
 * @param {((newlyUnlockedIds: string[], sourceModule: string) => void) | null} callback
 */
export function setOnStickerUnlocked(callback) {
  onStickerUnlockedCallback = typeof callback === 'function' ? callback : null;
}

/**
 * Register a UI notification hook fired when the child completes all 3/3
 * Daily Mission activities for the current local calendar day.
 * @param {((info: { dateKey: string, totalMissionsCompleted: number, bonusStars: number, bonusStickers: string[] }) => void) | null} callback
 */
export function setOnDailyMissionCompleted(callback) {
  onDailyMissionCompletedCallback = typeof callback === 'function' ? callback : null;
}

/**
 * Deterministically unlock any stickers earned by `currentState.rewards.totalStars`
 * (every 2 stars, up to 36 unique stickers). Returns newly unlocked IDs.
 * @returns {string[]}
 */
function unlockDueStickers() {
  const targetUnlocked = Math.min(
    STICKER_IDS.length,
    Math.floor(currentState.rewards.totalStars / STARS_PER_STICKER),
  );
  const owned = new Set(currentState.rewards.unlockedStickerIds);
  const newlyUnlocked = [];

  for (const stickerId of STICKER_IDS) {
    if (owned.size >= targetUnlocked) {
      break;
    }
    if (!owned.has(stickerId)) {
      owned.add(stickerId);
      currentState.rewards.unlockedStickerIds.push(stickerId);
      newlyUnlocked.push(stickerId);
    }
  }
  return newlyUnlocked;
}

/**
 * Award star(s) for completing an activity and deterministically unlock the
 * next locked sticker every 2 total stars earned (never creating duplicates).
 * Also updates local per-activity statistics and automatically tracks progress
 * toward today's 3-activity Daily Mission (granting a once-per-day bonus reward
 * upon reaching 3/3).
 *
 * Safe to invoke even before `initState()` (returns a zeroed result fail-closed).
 *
 * @param {string} sourceModule
 * @param {number} [count=1]
 * @param {{ quiet?: boolean }} [options]
 * @returns {{ totalStars: number, newlyUnlocked: string[], unlockedStickerIds: string[], dailyMissionCompleted: boolean, dailyMissionBonusStickers: string[] }}
 */
export function awardActivityStar(sourceModule, count = 1, options = {}) {
  if (!currentState) {
    return {
      totalStars: 0,
      newlyUnlocked: [],
      unlockedStickerIds: [],
      dailyMissionCompleted: false,
      dailyMissionBonusStickers: [],
    };
  }
  const quiet = Boolean(options && options.quiet);
  const safeCount = Number.isFinite(count) ? Math.max(1, Math.min(20, Math.floor(count))) : 1;
  currentState.rewards.totalStars = Math.min(1_000_000, currentState.rewards.totalStars + safeCount);

  const newlyUnlocked = unlockDueStickers();

  // Track 100% local per-module activity statistics for Caregiver Dashboard.
  const activityId = String(sourceModule || '');
  const nowMs = Date.now();
  if (isValidActivityId(activityId)) {
    const prevRec = currentState.activityStats.byActivity[activityId] || {
      rounds: 0,
      stars: 0,
      lastPlayedAt: 0,
    };
    currentState.activityStats.byActivity[activityId] = {
      rounds: Math.min(1_000_000, prevRec.rounds + 1),
      stars: Math.min(1_000_000, prevRec.stars + safeCount),
      lastPlayedAt: nowMs,
    };
    currentState.activityStats.lastActivityId = activityId;
    currentState.activityStats.lastActivityAt = nowMs;
  }

  // Automatically record Daily Mission progress & idempotently grant 3/3 bonus once per day.
  const todayKey = getLocalDateKey();
  const missionStep = recordDailyMissionActivity(
    currentState.dailyMission,
    activityId,
    todayKey,
    currentState.ageProfile,
    sanitizeUiPrefs(currentState.uiPrefs).hiddenActivities,
  );
  currentState.dailyMission = missionStep.state;

  let bonusStickers = [];
  if (missionStep.bonusAwarded) {
    currentState.rewards.totalStars = Math.min(
      1_000_000,
      currentState.rewards.totalStars + DAILY_MISSION_BONUS_STARS,
    );
    bonusStickers = unlockDueStickers();
    newlyUnlocked.push(...bonusStickers);
  }

  persistState();
  notify();

  if (!quiet && (missionStep.missionJustCompleted || newlyUnlocked.length > 0)) {
    playCelebration();
  }

  if (missionStep.missionJustCompleted && onDailyMissionCompletedCallback) {
    try {
      onDailyMissionCompletedCallback({
        dateKey: currentState.dailyMission.dateKey,
        totalMissionsCompleted: currentState.dailyMission.totalMissionsCompleted,
        bonusStars: DAILY_MISSION_BONUS_STARS,
        bonusStickers: bonusStickers.slice(),
        quiet,
      });
    } catch (error) {
      console.error('[KidNet State] Daily Mission completion handler failed:', error);
    }
  } else if (newlyUnlocked.length > 0 && onStickerUnlockedCallback) {
    try {
      onStickerUnlockedCallback(newlyUnlocked.slice(), String(sourceModule || 'activity'), { quiet });
    } catch (error) {
      console.error('[KidNet State] Sticker unlock notification handler failed:', error);
    }
  }

  return {
    totalStars: currentState.rewards.totalStars,
    newlyUnlocked,
    unlockedStickerIds: [...currentState.rewards.unlockedStickerIds],
    dailyMissionCompleted: missionStep.missionJustCompleted,
    dailyMissionBonusStickers: bonusStickers,
  };
}

/**
 * Stamp an unlocked sticker onto an album page's illustrated background scene.
 * @param {string} stickerId
 * @param {string} pageId
 * @param {number} x Horizontal percent in `[6..94]`
 * @param {number} y Vertical percent in `[10..90]`
 * @param {number} [scale=1]
 * @returns {boolean}
 */
export function placeSticker(stickerId, pageId, x, y, scale = 1) {
  if (!currentState) {
    return false;
  }
  if (
    !VALID_STICKER_ID_SET.has(stickerId) ||
    !VALID_PAGE_ID_SET.has(pageId) ||
    !currentState.rewards.unlockedStickerIds.includes(stickerId)
  ) {
    return false;
  }
  const safeX = Number.isFinite(x) ? Math.max(6, Math.min(94, Math.round(x * 10) / 10)) : 50;
  const safeY = Number.isFinite(y) ? Math.max(10, Math.min(90, Math.round(y * 10) / 10)) : 50;
  const safeScale = Number.isFinite(scale) ? Math.max(0.6, Math.min(1.6, scale)) : 1;

  if (currentState.rewards.placedStickers.length >= MAX_PLACED_STICKERS) {
    currentState.rewards.placedStickers.shift();
  }
  currentState.rewards.placedStickers.push({
    id: stickerId,
    pageId,
    x: safeX,
    y: safeY,
    scale: safeScale,
  });
  persistState();
  notify();
  return true;
}

/**
 * Update position or scale of a placed sticker by its global array index.
 * @param {number} placedIndex
 * @param {{ x?: number, y?: number, scale?: number }} patch
 * @returns {boolean}
 */
export function updatePlacedSticker(placedIndex, patch) {
  if (!currentState || !Number.isInteger(placedIndex)) {
    return false;
  }
  const entry = currentState.rewards.placedStickers[placedIndex];
  if (!entry || typeof patch !== 'object' || patch === null) {
    return false;
  }
  if (typeof patch.x === 'number' && Number.isFinite(patch.x)) {
    entry.x = Math.max(6, Math.min(94, Math.round(patch.x * 10) / 10));
  }
  if (typeof patch.y === 'number' && Number.isFinite(patch.y)) {
    entry.y = Math.max(10, Math.min(90, Math.round(patch.y * 10) / 10));
  }
  if (typeof patch.scale === 'number' && Number.isFinite(patch.scale)) {
    entry.scale = Math.max(0.6, Math.min(1.6, Math.round(patch.scale * 100) / 100));
  }
  persistState();
  notify();
  return true;
}

/**
 * Remove a single placed sticker by its global array index.
 * @param {number} placedIndex
 * @returns {boolean}
 */
export function removePlacedSticker(placedIndex) {
  if (!currentState || !Number.isInteger(placedIndex)) {
    return false;
  }
  if (placedIndex < 0 || placedIndex >= currentState.rewards.placedStickers.length) {
    return false;
  }
  currentState.rewards.placedStickers.splice(placedIndex, 1);
  persistState();
  notify();
  return true;
}

/**
 * Clear all placed stickers on a specific album page without revoking unlocks.
 * @param {string} pageId
 */
export function clearPageStickers(pageId) {
  if (!currentState || !VALID_PAGE_ID_SET.has(pageId)) {
    return;
  }
  currentState.rewards.placedStickers = currentState.rewards.placedStickers.filter(
    (entry) => entry.pageId !== pageId,
  );
  persistState();
  notify();
}

/**
 * Record adaptive scaffolding mastery progress for an integrated quiz module
 * after completing a round (`roundAssistedCount` = number of assisted tasks).
 * Safe to invoke even before `initState()` (returns null fail-closed).
 *
 * @param {string} moduleId
 * @param {number} roundAssistedCount
 * @returns {ReturnType<typeof updateModuleMastery> | null}
 */
export function recordModuleMastery(moduleId, roundAssistedCount) {
  if (!currentState || !isScaffoldModuleId(moduleId)) {
    return null;
  }
  const masteryMap = sanitizeScaffoldingMastery(currentState.scaffoldingMastery);
  const nextRec = updateModuleMastery(masteryMap[moduleId], roundAssistedCount);
  masteryMap[moduleId] = nextRec;
  currentState.scaffoldingMastery = masteryMap;
  persistState();
  notify();
  return { ...nextRec };
}

/**
 * Read the current fail-closed adaptive scaffolding mastery record for `moduleId`.
 * @param {string} moduleId
 * @returns {ReturnType<typeof updateModuleMastery> | null}
 */
export function getModuleMastery(moduleId) {
  if (!currentState || !isScaffoldModuleId(moduleId)) {
    return null;
  }
  const masteryMap = sanitizeScaffoldingMastery(currentState.scaffoldingMastery);
  return { ...masteryMap[moduleId] };
}

/**
 * Reset all Sticker Album progress (stars, unlocks, and placed scenes),
 * local module activity statistics, and Daily Mission progress while
 * leaving caregiver PIN, timer, and settings completely untouched.
 */
export function resetStickerAlbum() {
  if (!currentState) {
    return;
  }
  const todayKey = getLocalDateKey();
  currentState.rewards = createDefaultRewards();
  currentState.activityStats = createDefaultActivityStats();
  currentState.dailyMission = createDailyMissionState(
    todayKey,
    0,
    currentState.ageProfile,
    sanitizeUiPrefs(currentState.uiPrefs).hiddenActivities,
  );
  currentState.scaffoldingMastery = createDefaultScaffoldingMastery();
  try {
    localStorage.removeItem(SANDBOX_STORAGE_KEY);
  } catch (error) {
    console.warn('[KidNet State] Failed to clear Sticker Sandbox storage during reset:', error);
  }
  persistState();
  notify();
}

/**
 * Atomically apply a strictly pre-validated backup payload (from `validateBackupJson`)
 * into persisted state without touching caregiver PIN credentials.
 *
 * @param {object} normalizedPayload
 * @returns {boolean}
 */
export function applyValidatedBackup(normalizedPayload) {
  if (!currentState || typeof normalizedPayload !== 'object' || normalizedPayload === null) {
    return false;
  }
  const { settings, rewards, dailyMission, activityStats, scaffoldingMastery } = normalizedPayload;
  if (!settings || !rewards || !dailyMission || !activityStats) {
    return false;
  }

  const todayKey = getLocalDateKey();
  const nextAgeProfile = normalizeAgeProfile(settings.ageProfile);
  const nextSfxEnabled =
    typeof settings.sfxEnabled === 'boolean' ? settings.sfxEnabled : true;
  const nextKidSimpleHome =
    typeof settings.kidSimpleHome === 'boolean' ? settings.kidSimpleHome : false;
  const nextKidHomeLockNav =
    typeof settings.kidHomeLockNav === 'boolean' ? settings.kidHomeLockNav : false;
  const nextPinnedActivities = normalizePinnedActivities(settings.pinnedActivities);
  const nextUiPrefs = sanitizeUiPrefs(settings.uiPrefs);
  const rawMastery =
    activityStats.scaffoldingMastery !== undefined
      ? activityStats.scaffoldingMastery
      : scaffoldingMastery;
  const nextState = {
    ...currentState,
    lang: settings.lang,
    soundEnabled: settings.soundEnabled,
    ttsEnabled: settings.ttsEnabled,
    sfxEnabled: nextSfxEnabled,
    ageProfile: nextAgeProfile,
    kidSimpleHome: nextKidSimpleHome,
    kidHomeLockNav: nextKidHomeLockNav,
    pinnedActivities: nextPinnedActivities,
    uiPrefs: nextUiPrefs,
    dailyLimitSec: settings.dailyLimitSec,
    enabledModules: { ...settings.enabledModules },
    rewards: sanitizeRewards(rewards),
    dailyMission: sanitizeDailyMissionState(
      dailyMission,
      todayKey,
      nextAgeProfile,
      nextUiPrefs.hiddenActivities,
    ),
    activityStats: sanitizeActivityStats(activityStats),
    scaffoldingMastery: sanitizeScaffoldingMastery(rawMastery),
  };

  nextState.isLocked = nextState.dailyLimitSec > 0 && nextState.usedSec >= nextState.dailyLimitSec;
  if (
    nextState.dailyLimitSec === 0 ||
    nextState.dailyLimitSec - nextState.usedSec > WARNING_THRESHOLD_SEC
  ) {
    nextState.warningShownForSession = false;
  }

  currentState = nextState;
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
