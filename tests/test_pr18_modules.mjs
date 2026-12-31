/**
 * Unit & integration tests for Offline KidNet PR #18 (Visual-First Kid Menu,
 * Pre-Reader Mode & Caregiver Activity Visibility Filter):
 * - Default `uiPrefs` (`preReaderMode: true`, `hiddenActivities: []`) and
 *   fail-closed sanitization of corrupted, unknown, or duplicate IDs.
 * - Hard floor invariant: at least 3 of the 24 activities MUST remain visible
 *   at all times across `sanitizeHiddenActivities`, `toggleActivityVisibility`,
 *   and `updateSettings`.
 * - "Ages 3–4" preset validity (exact 12 visible / 12 hidden complement of all
 *   24 canonical IDs, >= 3 visible) and "Show All (24)" reset.
 * - Visual-First Home & Category Filter integration: auto-hides empty category
 *   pills, falls back to `'all'` when the active category becomes empty, and
 *   ships crisp offline inline SVGs (0 external URLs) for all 24 activities.
 * - Daily Mission integration: NEVER schedules any activity in `hiddenActivities`,
 *   even when an entire bucket or 21/24 activities are hidden.
 * - Backward compatibility: legacy `localStorage` and legacy signed SHA-256
 *   JSON Backups without `uiPrefs` load cleanly with safe defaults; signed
 *   backups with unknown/corrupted IDs in `hiddenActivities` ignore invalid IDs
 *   and preserve >= 3 visible; new PR #18 backups round-trip `uiPrefs` cleanly.
 * - BG/EN i18n parity for all new PR #18 strings (JSON + JS mirrors), DOM/CSS
 *   invariants, Service Worker `v19` precache parity + Range 206, and untouched
 *   media counts (772 MP3 clips + 123 WebP photos).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const STORAGE_KEY = 'kidnet_state_v1';

/** Minimal spec-compliant in-memory localStorage mock for pure Node tests. */
function installMockLocalStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(String(key), String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  return store;
}

installMockLocalStorage();

import bgDict from '../js/i18n/bg.js';
import enDict from '../js/i18n/en.js';

const {
  MIN_VISIBLE_ACTIVITIES,
  TOTAL_ACTIVITIES_COUNT,
  MAX_HIDDEN_ACTIVITIES,
  DEFAULT_PRE_READER_MODE,
  AGES_3_4_VISIBLE_ACTIVITIES,
  AGES_3_4_HIDDEN_ACTIVITIES,
  HOME_CATEGORIES,
  VISUAL_HOME_ACTIVITY_CATALOG,
  createDefaultUiPrefs,
  sanitizeHiddenActivities,
  sanitizeUiPrefs,
  getVisibleActivityCount,
  toggleActivityVisibility,
  getActivityPresetHiddenIds,
  detectActiveActivityPreset,
  computeHomeMenuView,
} = await import('../js/core/ui_prefs.js');

const {
  DAILY_MISSION_CATALOG,
  DAILY_MISSION_ACTIVITY_IDS,
  isValidActivityId,
  getDailyMissionActivities,
  createDailyMissionState,
  sanitizeDailyMissionState,
} = await import('../js/core/daily_mission.js');

const { STICKER_IDS } = await import('../js/data/sticker_svgs.js');

const {
  initState,
  getState,
  updateSettings,
  changePin,
  verifyPin,
  awardActivityStar,
  applyValidatedBackup,
} = await import('../js/core/state.js');

const {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  BACKUP_ERROR_CODES,
  computeBackupChecksum,
  createBackupEnvelope,
  serializeBackupJson,
  validateBackupJson,
} = await import('../js/core/backup.js');

/* ---------- 1. Default uiPrefs & Fail-Closed Sanitization ---------- */

test('uiPrefs defaults to preReaderMode=true, hiddenActivities=[] and sanitizes corrupted inputs fail-closed', async () => {
  assert.equal(MIN_VISIBLE_ACTIVITIES, 3);
  assert.equal(TOTAL_ACTIVITIES_COUNT, 24);
  assert.equal(MAX_HIDDEN_ACTIVITIES, 21);
  assert.equal(DEFAULT_PRE_READER_MODE, true);
  assert.deepEqual(createDefaultUiPrefs(), {
    preReaderMode: true,
    hiddenActivities: [],
  });

  // Fresh initState yields exact PR #18 defaults
  globalThis.localStorage.clear();
  const initial = await initState();
  assert.deepEqual(initial.uiPrefs, {
    preReaderMode: true,
    hiddenActivities: [],
  });

  // Corrupted top-level uiPrefs values fail closed cleanly
  assert.deepEqual(sanitizeUiPrefs(undefined), { preReaderMode: true, hiddenActivities: [] });
  assert.deepEqual(sanitizeUiPrefs(null), { preReaderMode: true, hiddenActivities: [] });
  assert.deepEqual(sanitizeUiPrefs('bad'), { preReaderMode: true, hiddenActivities: [] });
  assert.deepEqual(sanitizeUiPrefs([]), { preReaderMode: true, hiddenActivities: [] });
  assert.deepEqual(sanitizeUiPrefs({ preReaderMode: 'yes', hiddenActivities: 42 }), {
    preReaderMode: true,
    hiddenActivities: [],
  });

  // Unknown, non-string, and duplicate activity IDs are ignored cleanly
  const cleaned = sanitizeHiddenActivities([
    'word_builder',
    'unknown_game_xyz',
    null,
    123,
    'word_builder',
    'robot_coder',
    '',
  ]);
  assert.deepEqual(cleaned, ['word_builder', 'robot_coder']);
});

/* ---------- 2. Minimum 3 Visible Activities Hard Floor Invariant ---------- */

test('Minimum 3 visible activities invariant prevents hiding all 24 via sanitizer, toggle, and state', async () => {
  // 1. Attempting to sanitize all 24 activities clamps to max 21 hidden (leaving >= 3 visible)
  const clampedAll = sanitizeHiddenActivities([...DAILY_MISSION_ACTIVITY_IDS]);
  assert.equal(clampedAll.length, MAX_HIDDEN_ACTIVITIES);
  assert.equal(getVisibleActivityCount(clampedAll), MIN_VISIBLE_ACTIVITIES);
  assert.ok(TOTAL_ACTIVITIES_COUNT - clampedAll.length >= 3);

  // 2. Attempting to sanitize 22 or 23 hidden activities clamps to 21 hidden (3 visible)
  const clamped22 = sanitizeHiddenActivities(DAILY_MISSION_ACTIVITY_IDS.slice(0, 22));
  assert.equal(clamped22.length, 21);
  assert.equal(getVisibleActivityCount(clamped22), 3);

  // 3. toggleActivityVisibility refuses to hide a 22nd activity once only 3 remain visible
  const twentyOneHidden = DAILY_MISSION_ACTIVITY_IDS.slice(0, 21);
  const remainingThree = DAILY_MISSION_ACTIVITY_IDS.slice(21);
  assert.equal(remainingThree.length, 3);

  const refused = toggleActivityVisibility(twentyOneHidden, remainingThree[0], false);
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'min_visible_floor');
  assert.equal(refused.visibleCount, 3);
  assert.equal(refused.hiddenActivities.length, 21);

  // Re-enabling a hidden activity succeeds immediately
  const reEnabled = toggleActivityVisibility(twentyOneHidden, twentyOneHidden[0], true);
  assert.equal(reEnabled.ok, true);
  assert.equal(reEnabled.visibleCount, 4);
  assert.equal(reEnabled.hiddenActivities.includes(twentyOneHidden[0]), false);

  // Unknown activity ID is rejected cleanly
  const badId = toggleActivityVisibility([], 'not_a_real_activity', false);
  assert.equal(badId.ok, false);
  assert.equal(badId.reason, 'invalid_id');

  // 4. State updateSettings enforces the >= 3 floor even if caller passes all 24 IDs
  globalThis.localStorage.clear();
  await initState();
  updateSettings({
    uiPrefs: {
      preReaderMode: false,
      hiddenActivities: [...DAILY_MISSION_ACTIVITY_IDS],
    },
  });
  const afterState = getState();
  assert.equal(afterState.uiPrefs.preReaderMode, false);
  assert.equal(afterState.uiPrefs.hiddenActivities.length, 21);
  assert.equal(getVisibleActivityCount(afterState.uiPrefs.hiddenActivities), 3);
});

/* ---------- 3. Ages 3–4 Preset & Show All (24) Reset ---------- */

test('Ages 3–4 preset and Show All (24) reset are strictly valid and partition all 24 activities', () => {
  assert.equal(AGES_3_4_VISIBLE_ACTIVITIES.length, 13);
  assert.equal(AGES_3_4_HIDDEN_ACTIVITIES.length, 11);
  assert.ok(AGES_3_4_VISIBLE_ACTIVITIES.length >= MIN_VISIBLE_ACTIVITIES);

  const visibleSet = new Set(AGES_3_4_VISIBLE_ACTIVITIES);
  const hiddenSet = new Set(AGES_3_4_HIDDEN_ACTIVITIES);
  assert.equal(visibleSet.size, 13);
  assert.equal(hiddenSet.size, 11);

  // Every ID exists in DAILY_MISSION_CATALOG, sets are disjoint, and union = all 24
  for (const id of AGES_3_4_VISIBLE_ACTIVITIES) {
    assert.equal(isValidActivityId(id), true, `Invalid visible preset ID: ${id}`);
    assert.equal(hiddenSet.has(id), false, `Overlap in Ages 3–4 preset for ${id}`);
  }
  for (const id of AGES_3_4_HIDDEN_ACTIVITIES) {
    assert.equal(isValidActivityId(id), true, `Invalid hidden preset ID: ${id}`);
  }
  assert.equal(visibleSet.size + hiddenSet.size, TOTAL_ACTIVITIES_COUNT);

  // Connect-the-Dots is visible in Ages 3–4 preset (PR #22); advanced reading/phonics/math/coding stay hidden
  assert.equal(visibleSet.has('connect_dots'), true, 'Expected connect_dots visible in Ages 3–4 preset');
  for (const advancedId of ['word_builder', 'phonics_syllables', 'visual_math', 'robot_coder', 'logic_patterns']) {
    assert.equal(hiddenSet.has(advancedId), true, `Expected ${advancedId} hidden in Ages 3–4 preset`);
  }

  // Preset helpers & active preset detection
  const preset34 = getActivityPresetHiddenIds('3-4');
  assert.deepEqual(preset34, [...AGES_3_4_HIDDEN_ACTIVITIES]);
  assert.equal(detectActiveActivityPreset(preset34), '3-4');

  const presetAll = getActivityPresetHiddenIds('all');
  assert.deepEqual(presetAll, []);
  assert.equal(detectActiveActivityPreset(presetAll), 'all');

  assert.equal(detectActiveActivityPreset(['word_builder']), 'custom');
});

/* ---------- 4. Visual-First Home Catalog & Category Filter Bar ---------- */

test('Visual Home catalog covers all 24 activities with offline SVGs and auto-hides empty categories', () => {
  assert.equal(VISUAL_HOME_ACTIVITY_CATALOG.length, 24);
  assert.equal(HOME_CATEGORIES.length, 5); // all + create + play + learn + explore

  for (const item of VISUAL_HOME_ACTIVITY_CATALOG) {
    assert.equal(isValidActivityId(item.id), true);
    assert.ok(item.svg.includes('<svg') && item.svg.includes('</svg>'), `Missing inline SVG for ${item.id}`);
    assert.equal(/https?:\/\//i.test(item.svg), false, `External URL found in SVG for ${item.id}`);
  }

  // All visible: 24 cards, all 5 category pills shown
  const fullView = computeHomeMenuView({ hiddenActivities: [], activeCategory: 'all' });
  assert.equal(fullView.allVisibleActivities.length, 24);
  assert.equal(fullView.filteredActivities.length, 24);
  assert.equal(fullView.visibleCategories.length, 5);
  assert.equal(fullView.resolvedCategory, 'all');

  // Filtering by 'create' shows only the 4 create activities
  const createView = computeHomeMenuView({ hiddenActivities: [], activeCategory: 'create' });
  assert.equal(createView.resolvedCategory, 'create');
  assert.equal(createView.filteredActivities.length, 4);
  assert.ok(createView.filteredActivities.every((a) => a.category === 'create'));

  // Hiding all 3 'explore' activities hides the 'explore' pill and falls back to 'all'
  const exploreIds = VISUAL_HOME_ACTIVITY_CATALOG.filter((a) => a.category === 'explore').map((a) => a.id);
  const noExploreView = computeHomeMenuView({
    hiddenActivities: exploreIds,
    activeCategory: 'explore',
  });
  assert.equal(noExploreView.visibleCategories.some((c) => c.id === 'explore'), false);
  assert.equal(noExploreView.resolvedCategory, 'all');
  assert.equal(noExploreView.filteredActivities.length, 21);

  // Ages 3–4 preset keeps all 4 categories non-empty (13 visible total including connect_dots)
  const preset34View = computeHomeMenuView({
    hiddenActivities: AGES_3_4_HIDDEN_ACTIVITIES,
    activeCategory: 'all',
  });
  assert.equal(preset34View.allVisibleActivities.length, 13);
  assert.equal(preset34View.visibleCategories.length, 5);
});

/* ---------- 5. Daily Mission Respects hiddenActivities ---------- */

test('Daily Mission strictly excludes hiddenActivities across dates, presets, hidden buckets, and 3-activity floor', async () => {
  // 1. Ages 3–4 preset across an entire 31-day month never schedules any hidden activity
  const hidden34Set = new Set(AGES_3_4_HIDDEN_ACTIVITIES);
  for (let day = 1; day <= 31; day += 1) {
    const dateKey = `2026-10-${String(day).padStart(2, '0')}`;
    const picks = getDailyMissionActivities(dateKey, 'all', AGES_3_4_HIDDEN_ACTIVITIES);
    assert.equal(picks.length, 3);
    assert.equal(new Set(picks).size, 3);
    for (const id of picks) {
      assert.equal(hidden34Set.has(id), false, `Daily Mission scheduled hidden activity ${id} on ${dateKey}`);
    }
  }

  // 2. Hiding the entire 'create' bucket still yields 3 unique non-hidden activities
  const allCreateIds = DAILY_MISSION_CATALOG.filter((e) => e.bucket === 'create').map((e) => e.id);
  const createHiddenSet = new Set(allCreateIds);
  const noCreatePicks = getDailyMissionActivities('2026-12-31', 'all', allCreateIds);
  assert.equal(noCreatePicks.length, 3);
  assert.equal(new Set(noCreatePicks).size, 3);
  for (const id of noCreatePicks) {
    assert.equal(createHiddenSet.has(id), false);
  }

  // 3. Hiding 21 of 24 activities leaves exactly 3 visible -> Daily Mission picks exactly those 3
  const keepThree = ['puzzles', 'tracing', 'dinosaurs'];
  const hideTwentyOne = DAILY_MISSION_ACTIVITY_IDS.filter((id) => !keepThree.includes(id));
  assert.equal(hideTwentyOne.length, 21);
  const exactThreePicks = getDailyMissionActivities('2026-12-31', 'all', hideTwentyOne);
  assert.equal(exactThreePicks.length, 3);
  assert.deepEqual(new Set(exactThreePicks), new Set(keepThree));

  // 4. Live state updateSettings recalculates Daily Mission immediately when activities are hidden
  globalThis.localStorage.clear();
  await initState();
  const beforeMission = getState().dailyMission.activityIds;
  // Hide all 3 of today's currently scheduled activities
  updateSettings({
    uiPrefs: {
      hiddenActivities: beforeMission,
    },
  });
  const afterMission = getState().dailyMission.activityIds;
  assert.equal(afterMission.length, 3);
  assert.equal(new Set(afterMission).size, 3);
  for (const hiddenId of beforeMission) {
    assert.equal(
      afterMission.includes(hiddenId),
      false,
      `Live Daily Mission still contained newly hidden activity ${hiddenId}`,
    );
  }

  // sanitizeDailyMissionState respects hiddenActivities directly
  const sanitizedMission = sanitizeDailyMissionState(
    createDailyMissionState('2026-11-15', 1, 'all', []),
    '2026-11-15',
    'all',
    AGES_3_4_HIDDEN_ACTIVITIES,
  );
  for (const id of sanitizedMission.activityIds) {
    assert.equal(hidden34Set.has(id), false);
  }
});

/* ---------- 6. Backward Compatibility: Legacy localStorage & Signed SHA-256 Backups ---------- */

test('Backward compatibility: legacy localStorage & signed SHA-256 backups load cleanly, and PR #18 backups round-trip uiPrefs', async () => {
  // 1. Legacy localStorage state missing uiPrefs loads with safe PR #18 defaults without data loss
  globalThis.localStorage.clear();
  await initState();
  await changePin('4321');
  awardActivityStar('puzzles', 2);

  const rawStored = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY));
  delete rawStored.uiPrefs;
  globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(rawStored));

  const reloaded = await initState();
  assert.deepEqual(reloaded.uiPrefs, { preReaderMode: true, hiddenActivities: [] });
  assert.equal(reloaded.rewards.totalStars, 2);
  assert.equal((await verifyPin('4321')).ok, true);

  // 2. Legacy signed SHA-256 JSON Backup (pre-PR #18, no uiPrefs) imports cleanly with safe defaults
  const legacyPayload = {
    settings: {
      lang: 'en',
      soundEnabled: true,
      ttsEnabled: true,
      sfxEnabled: true,
      ageProfile: 'all',
      dailyLimitSec: 1800,
      enabledModules: { explore: true, learn: true, play: true, create: true },
    },
    rewards: {
      totalStars: 8,
      unlockedStickerIds: [STICKER_IDS[0], STICKER_IDS[1], STICKER_IDS[2]],
      placedStickers: [],
    },
    dailyMission: createDailyMissionState('2026-12-28', 2, 'all'),
    activityStats: {
      byActivity: {
        puzzles: { rounds: 3, stars: 3, lastPlayedAt: 1700000000000 },
      },
      lastActivityId: 'puzzles',
      lastActivityAt: 1700000000000,
    },
  };
  const legacyEnvelope = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt: '2026-12-28T10:00:00.000Z',
    payload: legacyPayload,
    checksum: computeBackupChecksum(legacyPayload),
  };

  // Pre-set non-default uiPrefs to prove legacy import restores defaults cleanly
  updateSettings({
    uiPrefs: {
      preReaderMode: false,
      hiddenActivities: ['word_builder', 'robot_coder'],
    },
  });

  const legacyCheck = validateBackupJson(JSON.stringify(legacyEnvelope));
  assert.equal(legacyCheck.ok, true, `Legacy backup rejected: ${legacyCheck.errorDetail || ''}`);
  assert.deepEqual(legacyCheck.payload.settings.uiPrefs, {
    preReaderMode: true,
    hiddenActivities: [],
  });
  assert.equal(applyValidatedBackup(legacyCheck.payload), true);
  assert.deepEqual(getState().uiPrefs, { preReaderMode: true, hiddenActivities: [] });
  assert.equal(getState().rewards.totalStars, 8);

  // 3. Full PR #18 backup round-trip preserves preReaderMode + hiddenActivities + excludes PIN
  updateSettings({
    uiPrefs: {
      preReaderMode: false,
      hiddenActivities: [...AGES_3_4_HIDDEN_ACTIVITIES],
    },
  });
  const exportedJson = serializeBackupJson(getState(), '2026-12-31T12:00:00.000Z');
  assert.equal(exportedJson.includes('4321'), false);

  globalThis.localStorage.clear();
  await initState();
  await changePin('9876');
  assert.deepEqual(getState().uiPrefs, { preReaderMode: true, hiddenActivities: [] });

  const pr18Check = validateBackupJson(exportedJson);
  assert.equal(pr18Check.ok, true);
  assert.equal(pr18Check.payload.settings.uiPrefs.preReaderMode, false);
  assert.deepEqual(pr18Check.payload.settings.uiPrefs.hiddenActivities, [...AGES_3_4_HIDDEN_ACTIVITIES]);
  assert.equal(applyValidatedBackup(pr18Check.payload), true);

  const restored = getState();
  assert.equal(restored.uiPrefs.preReaderMode, false);
  assert.deepEqual(restored.uiPrefs.hiddenActivities, [...AGES_3_4_HIDDEN_ACTIVITIES]);
  // Daily Mission after restore also excludes hidden activities
  const hiddenSet = new Set(AGES_3_4_HIDDEN_ACTIVITIES);
  for (const id of restored.dailyMission.activityIds) {
    assert.equal(hiddenSet.has(id), false);
  }
  // Receiving device PIN untouched
  assert.equal((await verifyPin('9876')).ok, true);

  // 4. Signed backup containing unknown/corrupted activity IDs in hiddenActivities ignores them & enforces >= 3 floor
  const noisyEnv = createBackupEnvelope(getState());
  noisyEnv.payload.settings.uiPrefs = {
    preReaderMode: true,
    hiddenActivities: ['ghost_activity', ...DAILY_MISSION_ACTIVITY_IDS, 999],
  };
  noisyEnv.checksum = computeBackupChecksum(noisyEnv.payload);
  const noisyCheck = validateBackupJson(JSON.stringify(noisyEnv));
  assert.equal(noisyCheck.ok, true);
  assert.equal(noisyCheck.payload.settings.uiPrefs.hiddenActivities.length, MAX_HIDDEN_ACTIVITIES);
  assert.equal(getVisibleActivityCount(noisyCheck.payload.settings.uiPrefs.hiddenActivities), 3);

  // 5. Structurally invalid uiPrefs (non-boolean preReaderMode) fails closed
  const badTypeEnv = createBackupEnvelope(getState());
  badTypeEnv.payload.settings.uiPrefs = { preReaderMode: 'invalid', hiddenActivities: [] };
  badTypeEnv.checksum = computeBackupChecksum(badTypeEnv.payload);
  const badTypeCheck = validateBackupJson(JSON.stringify(badTypeEnv));
  assert.equal(badTypeCheck.ok, false);
  assert.equal(badTypeCheck.errorCode, BACKUP_ERROR_CODES.INVALID_PAYLOAD);
});

/* ---------- 7. i18n Parity, Visual-First DOM/CSS & Service Worker v19 ---------- */

test('BG/EN i18n parity for all PR #18 Caregiver & Home keys across JSON and JS mirrors', () => {
  const bgJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'bg.json'), 'utf-8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'en.json'), 'utf-8'));

  const caregiverKeys = [
    'menuFilterTitle',
    'menuFilterDesc',
    'preReaderToggle',
    'presetAges34',
    'presetShowAll',
    'minVisibleError',
    'presetApplied34',
    'presetAppliedAll',
  ];

  for (const key of caregiverKeys) {
    assert.equal(typeof bgJson.caregiver[key], 'string');
    assert.ok(bgJson.caregiver[key].trim().length > 0, `Empty bg.json caregiver.${key}`);
    assert.equal(typeof enJson.caregiver[key], 'string');
    assert.ok(enJson.caregiver[key].trim().length > 0, `Empty en.json caregiver.${key}`);
    assert.equal(bgDict.caregiver[key], bgJson.caregiver[key], `bg.js mismatch for caregiver.${key}`);
    assert.equal(enDict.caregiver[key], enJson.caregiver[key], `en.js mismatch for caregiver.${key}`);
  }

  // Exact required Caregiver copy
  assert.equal(bgJson.caregiver.preReaderToggle, 'Режим без текст (за 3–4 г.)');
  assert.equal(enJson.caregiver.preReaderToggle, 'Pre-Reader Mode (Hide Menu Text)');
  assert.equal(bgJson.caregiver.presetAges34, '3–4 год.');
  assert.equal(enJson.caregiver.presetAges34, 'Ages 3–4');
  assert.equal(bgJson.caregiver.presetShowAll, 'Всички (24)');
  assert.equal(enJson.caregiver.presetShowAll, 'Show All (24)');

  const categoryKeys = ['all', 'create', 'play', 'learn', 'explore'];
  assert.equal(typeof bgJson.home.categoryBarLabel, 'string');
  assert.equal(typeof enJson.home.categoryBarLabel, 'string');
  assert.equal(bgDict.home.categoryBarLabel, bgJson.home.categoryBarLabel);
  assert.equal(enDict.home.categoryBarLabel, enJson.home.categoryBarLabel);
  for (const catKey of categoryKeys) {
    assert.ok(bgJson.home.categories[catKey]?.length > 0);
    assert.ok(enJson.home.categories[catKey]?.length > 0);
    assert.equal(bgDict.home.categories[catKey], bgJson.home.categories[catKey]);
    assert.equal(enDict.home.categories[catKey], enJson.home.categories[catKey]);
  }
});

test('HTML/CSS visual-first menu hooks, Service Worker v19 parity, Range 206 & untouched 772 MP3 / 123 WebP media', () => {
  const htmlText = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf-8');
  assert.match(htmlText, /id="home-category-bar"/);
  assert.match(htmlText, /id="toggle-pre-reader-mode"/);
  assert.match(htmlText, /id="btn-preset-ages-3-4"/);
  assert.match(htmlText, /id="btn-preset-show-all"/);
  assert.match(htmlText, /id="dash-visible-activities-count"/);
  assert.match(htmlText, /id="dash-activity-visibility-list"/);

  const cssText = fs.readFileSync(path.join(REPO_ROOT, 'css', 'styles.css'), 'utf-8');
  assert.match(cssText, /body\.pre-reader-mode\s+\.activity-card-title/);
  assert.match(cssText, /body\.pre-reader-mode\s+\.category-pill-label/);
  assert.match(cssText, /\.category-pill\s*\{[\s\S]*?min-width:\s*64px;[\s\S]*?min-height:\s*58px;/);
  assert.match(cssText, /\.activity-card-visual\s*\{[\s\S]*?width:\s*72%;/);

  // Service Worker v19+ precache parity & Range 206 preservation
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 19, 'Expected SW cache version >= v19');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.includes('./js/core/ui_prefs.js'), 'Missing ./js/core/ui_prefs.js in sw.js PRECACHE_ASSETS');

  for (const rel of entries) {
    assert.ok(rel.startsWith('./'), `SW asset must be subpath-safe: ${rel}`);
    if (rel === './') continue;
    assert.equal(fs.existsSync(path.join(REPO_ROOT, rel.slice(2))), true, `Missing SW asset: ${rel}`);
  }

  for (const dirName of ['core', 'modules']) {
    const jsFiles = fs
      .readdirSync(path.join(REPO_ROOT, 'js', dirName))
      .filter((f) => f.endsWith('.js'));
    for (const file of jsFiles) {
      assert.ok(
        entries.includes(`./js/${dirName}/${file}`),
        `File js/${dirName}/${file} missing from sw.js PRECACHE_ASSETS`,
      );
    }
  }

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v\d+/);

  // Audio pack includes all 772 baseline clips (plus any incremental PR #20+ clips) and 123 WebP photos
  const audioManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
  );
  const bgClips = Object.keys(audioManifest.clips.bg).length;
  const enClips = Object.keys(audioManifest.clips.en).length;
  assert.ok(bgClips + enClips >= 772, `Expected >= 772 MP3 clips, got ${bgClips + enClips}`);

  const photoManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
  );
  assert.equal(Object.keys(photoManifest.photos).length, 123);
});
