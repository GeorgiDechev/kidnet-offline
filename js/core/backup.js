/**
 * Offline KidNet — Local Caregiver Statistics & Fail-Closed JSON Backup (PR #11, Module C).
 *
 * Provides:
 * 1. 100% local module-by-module activity statistics (`buildCaregiverStats`)
 *    summarizing total stars, unlocked stickers (`X/36`), completed daily
 *    missions, per-module rounds/stars bars, and last played activity.
 * 2. Versioned offline JSON Export (`createBackupEnvelope`, `serializeBackupJson`,
 *    `downloadBackupFile`) signed with the existing pure-JS FIPS 180-4 SHA-256
 *    implementation (`./sha256.js`) over canonicalized JSON. Caregiver PIN
 *    credentials (plaintext, salt, or hash) are NEVER exported.
 * 3. Strictly Fail-Closed JSON Import (`validateBackupJson`): enforces size
 *    limit (<= 512 KiB), JSON validity, app identifier (`"kidnet-offline"`),
 *    supported `schemaVersion`, exact pure-JS SHA-256 checksum match, and full
 *    type/range validation of every field BEFORE any state mutation occurs.
 */

import { sha256Hex } from './sha256.js';
import { STICKER_IDS, STICKER_PAGE_IDS } from '../data/sticker_svgs.js';
import {
  DAILY_MISSION_CATALOG,
  DAILY_MISSION_TARGET_COUNT,
  getActivityMeta,
  isValidActivityId,
  isValidDateKey,
} from './daily_mission.js';
import { DEFAULT_AGE_PROFILE, isValidAgeProfile, normalizeAgeProfile } from './age_filter.js';
import {
  DEFAULT_PINNED_ACTIVITIES,
  isValidPinnedActivities,
  normalizePinnedActivities,
} from './kid_home.js';
import {
  createDefaultUiPrefs,
  sanitizeHiddenActivities,
  sanitizeUiPrefs,
} from './ui_prefs.js';
import {
  getMasteryBadgeStatus,
  isScaffoldModuleId,
  sanitizeScaffoldingMastery,
} from './scaffolding.js';

export const BACKUP_APP_ID = 'kidnet-offline';
export const BACKUP_SCHEMA_VERSION = 1;
export const MAX_BACKUP_BYTES = 512 * 1024; // 512 KiB

export const BACKUP_ERROR_CODES = Object.freeze({
  TOO_LARGE: 'TOO_LARGE',
  INVALID_JSON: 'INVALID_JSON',
  INVALID_APP: 'INVALID_APP',
  UNSUPPORTED_VERSION: 'UNSUPPORTED_VERSION',
  INVALID_CHECKSUM: 'INVALID_CHECKSUM',
  CHECKSUM_MISMATCH: 'CHECKSUM_MISMATCH',
  INVALID_PAYLOAD: 'INVALID_PAYLOAD',
});

const MODULE_KEYS = ['explore', 'learn', 'play', 'create'];
const VALID_LANGS = ['bg', 'en'];
const HEX64_REGEX = /^[0-9a-f]{64}$/;
const VALID_STICKER_SET = new Set(STICKER_IDS);
const VALID_PAGE_SET = new Set(STICKER_PAGE_IDS);
const MAX_PLACED_STICKERS = 80;
const MAX_STARS = 1_000_000;
const MAX_ROUNDS = 1_000_000;
const MAX_MISSIONS = 100_000;
const MAX_DAILY_LIMIT_SEC = 86400;

/**
 * Return true if `value` is a non-null plain JSON object (not an array).
 * @param {unknown} value
 * @returns {boolean}
 */
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Return true if `value` is a finite non-negative integer within `[0..max]`.
 * @param {unknown} value
 * @param {number} max
 * @returns {boolean}
 */
function isBoundedInt(value, max) {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 0 && value <= max;
}

/**
 * Constant-time string comparison for 64-char SHA-256 hex digests.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function constantTimeEqual(a, b) {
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
 * Recursively normalize a JSON value with deterministically sorted object keys
 * so SHA-256 checksums are invariant to key insertion order.
 * @param {unknown} value
 * @returns {string}
 */
export function canonicalizeJson(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  const pairs = keys
    .filter((key) => value[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${canonicalizeJson(value[key])}`);
  return `{${pairs.join(',')}}`;
}

/**
 * Compute the pure-JS FIPS 180-4 SHA-256 hex digest of a backup payload.
 * @param {object} payload
 * @returns {string}
 */
export function computeBackupChecksum(payload) {
  return sha256Hex(canonicalizeJson(payload));
}

/**
 * Build a clean local backup filename (`kidnet-backup-YYYY-MM-DD.json`).
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function getBackupFilename(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `kidnet-backup-${year}-${month}-${day}.json`;
}

/**
 * Extract the non-sensitive portable backup payload from live application state.
 * Strictly excludes caregiver PIN hashes, salts, and lockout metadata.
 * @param {object} state
 * @returns {object}
 */
export function extractBackupPayload(state) {
  const enabledModules = {};
  for (const key of MODULE_KEYS) {
    enabledModules[key] = Boolean(state?.enabledModules?.[key]);
  }

  const rewards = state?.rewards || {};
  const unlockedStickerIds = Array.isArray(rewards.unlockedStickerIds)
    ? Array.from(new Set(rewards.unlockedStickerIds.filter((id) => VALID_STICKER_SET.has(id))))
    : [];
  const placedStickers = Array.isArray(rewards.placedStickers)
    ? rewards.placedStickers
        .slice(0, MAX_PLACED_STICKERS)
        .filter(
          (entry) =>
            isPlainObject(entry) &&
            VALID_STICKER_SET.has(entry.id) &&
            VALID_PAGE_SET.has(entry.pageId) &&
            typeof entry.x === 'number' &&
            Number.isFinite(entry.x) &&
            typeof entry.y === 'number' &&
            Number.isFinite(entry.y) &&
            typeof entry.scale === 'number' &&
            Number.isFinite(entry.scale),
        )
        .map((entry) => ({
          id: entry.id,
          pageId: entry.pageId,
          x: Math.max(4, Math.min(96, entry.x)),
          y: Math.max(6, Math.min(94, entry.y)),
          scale: Math.max(0.5, Math.min(1.8, entry.scale)),
        }))
    : [];

  const dm = state?.dailyMission || {};
  const dmActivityIds = Array.isArray(dm.activityIds)
    ? dm.activityIds.filter((id) => isValidActivityId(id)).slice(0, DAILY_MISSION_TARGET_COUNT)
    : [];
  const dmCompletedSet = new Set(Array.isArray(dm.completedIds) ? dm.completedIds : []);
  const dmCompletedIds = dmActivityIds.filter((id) => dmCompletedSet.has(id));

  const rawStats = state?.activityStats || {};
  const byActivity = {};
  if (isPlainObject(rawStats.byActivity)) {
    for (const [actId, rec] of Object.entries(rawStats.byActivity)) {
      if (!isValidActivityId(actId) || !isPlainObject(rec)) {
        continue;
      }
      byActivity[actId] = {
        rounds: isBoundedInt(rec.rounds, MAX_ROUNDS) ? rec.rounds : 0,
        stars: isBoundedInt(rec.stars, MAX_STARS) ? rec.stars : 0,
        lastPlayedAt: isBoundedInt(rec.lastPlayedAt, Number.MAX_SAFE_INTEGER) ? rec.lastPlayedAt : 0,
      };
    }
  }

  return {
    settings: {
      lang: VALID_LANGS.includes(state?.lang) ? state.lang : 'bg',
      soundEnabled: Boolean(state?.soundEnabled),
      ttsEnabled: Boolean(state?.ttsEnabled),
      sfxEnabled: typeof state?.sfxEnabled === 'boolean' ? state.sfxEnabled : true,
      ageProfile: normalizeAgeProfile(state?.ageProfile),
      kidSimpleHome: Boolean(state?.kidSimpleHome),
      kidHomeLockNav: Boolean(state?.kidHomeLockNav),
      pinnedActivities: normalizePinnedActivities(state?.pinnedActivities),
      uiPrefs: sanitizeUiPrefs(state?.uiPrefs),
      dailyLimitSec: isBoundedInt(state?.dailyLimitSec, MAX_DAILY_LIMIT_SEC)
        ? state.dailyLimitSec
        : 1800,
      enabledModules,
    },
    rewards: {
      totalStars: isBoundedInt(rewards.totalStars, MAX_STARS) ? rewards.totalStars : 0,
      unlockedStickerIds,
      placedStickers,
    },
    dailyMission: {
      dateKey: isValidDateKey(dm.dateKey) ? dm.dateKey : isValidDateKey(state?.dateKey) ? state.dateKey : '2026-01-01',
      activityIds: dmActivityIds,
      completedIds: dmCompletedIds,
      bonusClaimed: Boolean(dm.bonusClaimed && dmCompletedIds.length === DAILY_MISSION_TARGET_COUNT),
      totalMissionsCompleted: isBoundedInt(dm.totalMissionsCompleted, MAX_MISSIONS)
        ? dm.totalMissionsCompleted
        : 0,
    },
    activityStats: {
      byActivity,
      lastActivityId: isValidActivityId(rawStats.lastActivityId) ? rawStats.lastActivityId : null,
      lastActivityAt: isBoundedInt(rawStats.lastActivityAt, Number.MAX_SAFE_INTEGER)
        ? rawStats.lastActivityAt
        : 0,
      scaffoldingMastery: sanitizeScaffoldingMastery(state?.scaffoldingMastery),
    },
  };
}

/**
 * Create a signed, versioned backup envelope ready for JSON serialization.
 * @param {object} state
 * @param {string} [exportedAtIso]
 * @returns {{
 *   schemaVersion: number,
 *   app: string,
 *   exportedAt: string,
 *   payload: object,
 *   checksum: string
 * }}
 */
export function createBackupEnvelope(state, exportedAtIso = new Date().toISOString()) {
  const payload = extractBackupPayload(state);
  const checksum = computeBackupChecksum(payload);
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt: typeof exportedAtIso === 'string' && exportedAtIso.length > 0
      ? exportedAtIso
      : new Date().toISOString(),
    payload,
    checksum,
  };
}

/**
 * Serialize a signed backup envelope into formatted UTF-8 JSON.
 * @param {object} state
 * @param {string} [exportedAtIso]
 * @returns {string}
 */
export function serializeBackupJson(state, exportedAtIso) {
  return `${JSON.stringify(createBackupEnvelope(state, exportedAtIso), null, 2)}\n`;
}

/**
 * Strictly validate every field of a decoded backup `payload`.
 * Rejects any unexpected types, out-of-range values, or unknown sticker/activity IDs.
 * @param {unknown} payload
 * @returns {{ ok: true, normalizedPayload: object } | { ok: false, reason: string }}
 */
function validateBackupPayload(payload) {
  if (!isPlainObject(payload)) {
    return { ok: false, reason: 'payload must be an object' };
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'pin')) {
    return { ok: false, reason: 'payload must not contain sensitive pin credentials' };
  }

  // 1. Validate settings
  const settings = payload.settings;
  if (!isPlainObject(settings)) {
    return { ok: false, reason: 'missing settings object' };
  }
  if (!VALID_LANGS.includes(settings.lang)) {
    return { ok: false, reason: 'invalid settings.lang' };
  }
  if (typeof settings.soundEnabled !== 'boolean' || typeof settings.ttsEnabled !== 'boolean') {
    return { ok: false, reason: 'invalid settings audio booleans' };
  }
  // Backward-compatible optional PR #12 fields: fail closed to defaults when absent,
  // reject strictly if present with an invalid type or value.
  let normalizedSfxEnabled = true;
  if (settings.sfxEnabled !== undefined) {
    if (typeof settings.sfxEnabled !== 'boolean') {
      return { ok: false, reason: 'invalid settings.sfxEnabled' };
    }
    normalizedSfxEnabled = settings.sfxEnabled;
  }
  let normalizedAgeProfile = DEFAULT_AGE_PROFILE;
  if (settings.ageProfile !== undefined) {
    if (!isValidAgeProfile(settings.ageProfile)) {
      return { ok: false, reason: 'invalid settings.ageProfile' };
    }
    normalizedAgeProfile = settings.ageProfile;
  }
  // Backward-compatible optional PR #15 Kid-Simple Home fields:
  // fail closed to defaults when absent (older PR #11-#14 backups),
  // reject strictly if present with an invalid type or invalid pinned list.
  let normalizedKidSimpleHome = false;
  if (settings.kidSimpleHome !== undefined) {
    if (typeof settings.kidSimpleHome !== 'boolean') {
      return { ok: false, reason: 'invalid settings.kidSimpleHome' };
    }
    normalizedKidSimpleHome = settings.kidSimpleHome;
  }
  let normalizedKidHomeLockNav = false;
  if (settings.kidHomeLockNav !== undefined) {
    if (typeof settings.kidHomeLockNav !== 'boolean') {
      return { ok: false, reason: 'invalid settings.kidHomeLockNav' };
    }
    normalizedKidHomeLockNav = settings.kidHomeLockNav;
  }
  let normalizedPinnedActivities = [...DEFAULT_PINNED_ACTIVITIES];
  if (settings.pinnedActivities !== undefined) {
    if (!isValidPinnedActivities(settings.pinnedActivities)) {
      return { ok: false, reason: 'invalid settings.pinnedActivities' };
    }
    normalizedPinnedActivities = settings.pinnedActivities.slice();
  }
  // Backward-compatible optional PR #18 uiPrefs (preReaderMode & hiddenActivities):
  // legacy backups without uiPrefs default cleanly to { preReaderMode: true, hiddenActivities: [] };
  // when present, unknown/corrupted activity IDs are ignored and >= 3 visible floor is enforced.
  let normalizedUiPrefs = createDefaultUiPrefs();
  const rawUiPrefsSource =
    settings.uiPrefs !== undefined ? settings.uiPrefs : payload.uiPrefs;
  if (rawUiPrefsSource !== undefined) {
    if (!isPlainObject(rawUiPrefsSource)) {
      return { ok: false, reason: 'invalid settings.uiPrefs' };
    }
    if (
      rawUiPrefsSource.preReaderMode !== undefined &&
      typeof rawUiPrefsSource.preReaderMode !== 'boolean'
    ) {
      return { ok: false, reason: 'invalid settings.uiPrefs.preReaderMode' };
    }
    if (
      rawUiPrefsSource.hiddenActivities !== undefined &&
      !Array.isArray(rawUiPrefsSource.hiddenActivities)
    ) {
      return { ok: false, reason: 'invalid settings.uiPrefs.hiddenActivities' };
    }
    normalizedUiPrefs = {
      preReaderMode:
        typeof rawUiPrefsSource.preReaderMode === 'boolean'
          ? rawUiPrefsSource.preReaderMode
          : true,
      hiddenActivities: sanitizeHiddenActivities(rawUiPrefsSource.hiddenActivities),
    };
  }
  if (!isBoundedInt(settings.dailyLimitSec, MAX_DAILY_LIMIT_SEC)) {
    return { ok: false, reason: 'invalid settings.dailyLimitSec' };
  }
  if (!isPlainObject(settings.enabledModules)) {
    return { ok: false, reason: 'invalid settings.enabledModules' };
  }
  const enabledModules = {};
  for (const modKey of MODULE_KEYS) {
    if (typeof settings.enabledModules[modKey] !== 'boolean') {
      return { ok: false, reason: `invalid settings.enabledModules.${modKey}` };
    }
    enabledModules[modKey] = settings.enabledModules[modKey];
  }

  // 2. Validate rewards
  const rewards = payload.rewards;
  if (!isPlainObject(rewards)) {
    return { ok: false, reason: 'missing rewards object' };
  }
  if (!isBoundedInt(rewards.totalStars, MAX_STARS)) {
    return { ok: false, reason: 'invalid rewards.totalStars' };
  }
  if (!Array.isArray(rewards.unlockedStickerIds)) {
    return { ok: false, reason: 'invalid rewards.unlockedStickerIds' };
  }
  const unlockedSet = new Set();
  for (const stickerId of rewards.unlockedStickerIds) {
    if (typeof stickerId !== 'string' || !VALID_STICKER_SET.has(stickerId) || unlockedSet.has(stickerId)) {
      return { ok: false, reason: `invalid or duplicate sticker ID: ${String(stickerId)}` };
    }
    unlockedSet.add(stickerId);
  }
  if (!Array.isArray(rewards.placedStickers) || rewards.placedStickers.length > MAX_PLACED_STICKERS) {
    return { ok: false, reason: 'invalid rewards.placedStickers' };
  }
  const placedStickers = [];
  for (const entry of rewards.placedStickers) {
    if (
      !isPlainObject(entry) ||
      typeof entry.id !== 'string' ||
      !VALID_STICKER_SET.has(entry.id) ||
      typeof entry.pageId !== 'string' ||
      !VALID_PAGE_SET.has(entry.pageId) ||
      typeof entry.x !== 'number' ||
      !Number.isFinite(entry.x) ||
      entry.x < 4 ||
      entry.x > 96 ||
      typeof entry.y !== 'number' ||
      !Number.isFinite(entry.y) ||
      entry.y < 6 ||
      entry.y > 94 ||
      typeof entry.scale !== 'number' ||
      !Number.isFinite(entry.scale) ||
      entry.scale < 0.5 ||
      entry.scale > 1.8
    ) {
      return { ok: false, reason: 'invalid placed sticker entry' };
    }
    placedStickers.push({
      id: entry.id,
      pageId: entry.pageId,
      x: entry.x,
      y: entry.y,
      scale: entry.scale,
    });
  }

  // 3. Validate dailyMission
  const dm = payload.dailyMission;
  if (!isPlainObject(dm)) {
    return { ok: false, reason: 'missing dailyMission object' };
  }
  if (!isValidDateKey(dm.dateKey)) {
    return { ok: false, reason: 'invalid dailyMission.dateKey' };
  }
  if (!Array.isArray(dm.activityIds) || dm.activityIds.length !== DAILY_MISSION_TARGET_COUNT) {
    return { ok: false, reason: 'invalid dailyMission.activityIds length' };
  }
  const dmActSet = new Set();
  for (const actId of dm.activityIds) {
    if (!isValidActivityId(actId) || dmActSet.has(actId)) {
      return { ok: false, reason: `invalid or duplicate dailyMission activity ID: ${String(actId)}` };
    }
    dmActSet.add(actId);
  }
  if (!Array.isArray(dm.completedIds)) {
    return { ok: false, reason: 'invalid dailyMission.completedIds' };
  }
  const dmCompletedSet = new Set();
  for (const actId of dm.completedIds) {
    if (typeof actId !== 'string' || !dmActSet.has(actId) || dmCompletedSet.has(actId)) {
      return { ok: false, reason: `invalid dailyMission completed ID: ${String(actId)}` };
    }
    dmCompletedSet.add(actId);
  }
  if (typeof dm.bonusClaimed !== 'boolean') {
    return { ok: false, reason: 'invalid dailyMission.bonusClaimed' };
  }
  if (dm.bonusClaimed && dmCompletedSet.size < DAILY_MISSION_TARGET_COUNT) {
    return { ok: false, reason: 'dailyMission.bonusClaimed cannot be true before 3/3' };
  }
  if (!isBoundedInt(dm.totalMissionsCompleted, MAX_MISSIONS)) {
    return { ok: false, reason: 'invalid dailyMission.totalMissionsCompleted' };
  }

  // 4. Validate activityStats
  const stats = payload.activityStats;
  if (!isPlainObject(stats)) {
    return { ok: false, reason: 'missing activityStats object' };
  }
  if (!isPlainObject(stats.byActivity)) {
    return { ok: false, reason: 'invalid activityStats.byActivity' };
  }
  const byActivity = {};
  for (const [actId, rec] of Object.entries(stats.byActivity)) {
    if (!isValidActivityId(actId)) {
      return { ok: false, reason: `unknown activityStats ID: ${actId}` };
    }
    if (
      !isPlainObject(rec) ||
      !isBoundedInt(rec.rounds, MAX_ROUNDS) ||
      !isBoundedInt(rec.stars, MAX_STARS) ||
      !isBoundedInt(rec.lastPlayedAt, Number.MAX_SAFE_INTEGER)
    ) {
      return { ok: false, reason: `invalid activityStats entry for ${actId}` };
    }
    byActivity[actId] = {
      rounds: rec.rounds,
      stars: rec.stars,
      lastPlayedAt: rec.lastPlayedAt,
    };
  }
  if (stats.lastActivityId !== null && !isValidActivityId(stats.lastActivityId)) {
    return { ok: false, reason: 'invalid activityStats.lastActivityId' };
  }
  if (!isBoundedInt(stats.lastActivityAt, Number.MAX_SAFE_INTEGER)) {
    return { ok: false, reason: 'invalid activityStats.lastActivityAt' };
  }

  // Optional backward-compatible PR #15 scaffoldingMastery inside activityStats
  let normalizedMastery = sanitizeScaffoldingMastery(undefined);
  const rawMasterySource =
    stats.scaffoldingMastery !== undefined ? stats.scaffoldingMastery : payload.scaffoldingMastery;
  if (rawMasterySource !== undefined) {
    if (!isPlainObject(rawMasterySource)) {
      return { ok: false, reason: 'invalid scaffoldingMastery' };
    }
    normalizedMastery = sanitizeScaffoldingMastery(rawMasterySource);
  }

  return {
    ok: true,
    normalizedPayload: {
      settings: {
        lang: settings.lang,
        soundEnabled: settings.soundEnabled,
        ttsEnabled: settings.ttsEnabled,
        sfxEnabled: normalizedSfxEnabled,
        ageProfile: normalizedAgeProfile,
        kidSimpleHome: normalizedKidSimpleHome,
        kidHomeLockNav: normalizedKidHomeLockNav,
        pinnedActivities: normalizedPinnedActivities,
        uiPrefs: normalizedUiPrefs,
        dailyLimitSec: settings.dailyLimitSec,
        enabledModules,
      },
      rewards: {
        totalStars: rewards.totalStars,
        unlockedStickerIds: Array.from(unlockedSet),
        placedStickers,
      },
      dailyMission: {
        dateKey: dm.dateKey,
        activityIds: Array.from(dmActSet),
        completedIds: Array.from(dmCompletedSet),
        bonusClaimed: dm.bonusClaimed,
        totalMissionsCompleted: dm.totalMissionsCompleted,
      },
      activityStats: {
        byActivity,
        lastActivityId: stats.lastActivityId,
        lastActivityAt: stats.lastActivityAt,
        scaffoldingMastery: normalizedMastery,
      },
    },
  };
}

/**
 * Strictly validate an untrusted backup JSON string in exact fail-closed order:
 *   1. Size `<= 512 KiB`
 *   2. Valid JSON object
 *   3. `app === "kidnet-offline"`
 *   4. Supported `schemaVersion === 1`
 *   5. Exact pure-JS SHA-256 `checksum` match over canonicalized `payload`
 *   6. Full structural & type validation of all fields in `payload`
 *
 * Pure function — NEVER modifies `localStorage` or live state.
 *
 * @param {string} rawText
 * @param {number} [declaredByteSize]
 * @returns {{
 *   ok: true,
 *   payload: object,
 *   envelope: object
 * } | {
 *   ok: false,
 *   errorCode: string,
 *   errorDetail: string
 * }}
 */
export function validateBackupJson(rawText, declaredByteSize) {
  if (typeof declaredByteSize === 'number' && Number.isFinite(declaredByteSize) && declaredByteSize > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.TOO_LARGE,
      errorDetail: `Backup exceeds maximum size of ${MAX_BACKUP_BYTES} bytes.`,
    };
  }
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_JSON,
      errorDetail: 'Backup file is empty or unreadable.',
    };
  }
  const actualByteSize = new TextEncoder().encode(rawText).length;
  if (actualByteSize > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.TOO_LARGE,
      errorDetail: `Backup size (${actualByteSize} bytes) exceeds 512 KiB limit.`,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (error) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_JSON,
      errorDetail: error instanceof Error ? error.message : 'Malformed JSON.',
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_JSON,
      errorDetail: 'Backup root must be a JSON object.',
    };
  }

  if (parsed.app !== BACKUP_APP_ID) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_APP,
      errorDetail: `Unsupported app identifier: ${String(parsed.app)}.`,
    };
  }

  if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.UNSUPPORTED_VERSION,
      errorDetail: `Unsupported schemaVersion: ${String(parsed.schemaVersion)}.`,
    };
  }

  if (typeof parsed.checksum !== 'string' || !HEX64_REGEX.test(parsed.checksum)) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_CHECKSUM,
      errorDetail: 'Missing or malformed SHA-256 checksum.',
    };
  }

  if (!isPlainObject(parsed.payload)) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_PAYLOAD,
      errorDetail: 'Missing payload object.',
    };
  }

  const expectedChecksum = computeBackupChecksum(parsed.payload);
  if (!constantTimeEqual(expectedChecksum, parsed.checksum)) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.CHECKSUM_MISMATCH,
      errorDetail: 'SHA-256 checksum mismatch; backup file may be corrupted or modified.',
    };
  }

  const payloadCheck = validateBackupPayload(parsed.payload);
  if (!payloadCheck.ok) {
    return {
      ok: false,
      errorCode: BACKUP_ERROR_CODES.INVALID_PAYLOAD,
      errorDetail: payloadCheck.reason,
    };
  }

  return {
    ok: true,
    payload: payloadCheck.normalizedPayload,
    envelope: {
      schemaVersion: parsed.schemaVersion,
      app: parsed.app,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
      checksum: parsed.checksum,
    },
  };
}

/**
 * Trigger an offline local file download of the signed JSON backup using
 * `Blob` + `URL.createObjectURL` (zero network requests).
 * @param {object} state
 * @returns {{ filename: string, bytes: number }}
 */
export function downloadBackupFile(state) {
  const jsonText = serializeBackupJson(state);
  const filename = getBackupFilename();
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    globalThis.setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch (error) {
        console.warn('[KidNet Backup] URL.revokeObjectURL warning:', error);
      }
    }, 1000);
  }
  return { filename, bytes: blob.size };
}

/**
 * Build structured, 100% local caregiver statistics across all modules for the
 * Caregiver Dashboard statistics card.
 * @param {object} state
 * @returns {{
 *   totalStars: number,
 *   unlockedStickers: number,
 *   totalStickers: number,
 *   totalMissionsCompleted: number,
 *   todayMissionDone: number,
 *   todayMissionTarget: number,
 *   totalRounds: number,
 *   items: Array<{
 *     id: string,
 *     route: string,
 *     icon: string,
 *     labelKey: string,
 *     rounds: number,
 *     stars: number,
 *     lastPlayedAt: number,
 *     barPct: number
 *   }>,
 *   lastActivity: { id: string, icon: string, labelKey: string, at: number } | null
 * }}
 */
export function buildCaregiverStats(state) {
  const rewards = state?.rewards || {};
  const totalStars = Number(rewards.totalStars) || 0;
  const unlockedStickers = Array.isArray(rewards.unlockedStickerIds)
    ? rewards.unlockedStickerIds.length
    : 0;
  const totalStickers = STICKER_IDS.length;

  const dm = state?.dailyMission || {};
  const totalMissionsCompleted = Number(dm.totalMissionsCompleted) || 0;
  const todayMissionDone = Array.isArray(dm.completedIds) ? dm.completedIds.length : 0;

  const byActivity = isPlainObject(state?.activityStats?.byActivity)
    ? state.activityStats.byActivity
    : {};
  const masteryMap = sanitizeScaffoldingMastery(state?.scaffoldingMastery);

  let totalRounds = 0;
  const rawItems = DAILY_MISSION_CATALOG.map((meta) => {
    const rec = isPlainObject(byActivity[meta.id]) ? byActivity[meta.id] : null;
    const rounds = rec ? Math.max(0, Number(rec.rounds) || 0) : 0;
    const stars = rec ? Math.max(0, Number(rec.stars) || 0) : 0;
    const lastPlayedAt = rec ? Math.max(0, Number(rec.lastPlayedAt) || 0) : 0;
    const masteryStatus = isScaffoldModuleId(meta.id)
      ? getMasteryBadgeStatus(masteryMap[meta.id])
      : null;
    totalRounds += rounds;
    return {
      id: meta.id,
      route: meta.route,
      icon: meta.icon,
      labelKey: meta.labelKey,
      rounds,
      stars,
      lastPlayedAt,
      barPct: 0,
      masteryStatus,
    };
  });

  const activeItems = rawItems
    .filter((item) => item.rounds > 0 || item.stars > 0)
    .sort((a, b) => b.rounds - a.rounds || b.stars - a.stars || b.lastPlayedAt - a.lastPlayedAt);

  const maxRounds = activeItems.reduce((acc, item) => Math.max(acc, item.rounds, 1), 1);
  const items = activeItems.map((item) => ({
    ...item,
    barPct: Math.max(8, Math.min(100, Math.round((item.rounds / maxRounds) * 100))),
  }));

  const lastId = state?.activityStats?.lastActivityId;
  const lastAt = Number(state?.activityStats?.lastActivityAt) || 0;
  const lastMeta = typeof lastId === 'string' ? getActivityMeta(lastId) : null;
  const lastActivity = lastMeta
    ? {
        id: lastMeta.id,
        icon: lastMeta.icon,
        labelKey: lastMeta.labelKey,
        at: lastAt,
      }
    : null;

  return {
    totalStars,
    unlockedStickers,
    totalStickers,
    totalMissionsCompleted,
    todayMissionDone,
    todayMissionTarget: DAILY_MISSION_TARGET_COUNT,
    totalRounds,
    items,
    lastActivity,
  };
}
