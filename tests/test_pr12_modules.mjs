/**
 * Unit & integration tests for Offline KidNet PR #12 (Wave 3: UX Polish, Age Filter & Sticker Sandbox):
 * - Module A: Parental Age Filter (`js/core/age_filter.js` + `daily_mission.js` + `state.js`)
 * - Module B: Sticker Sandbox (`js/modules/sticker_sandbox.js` + Caregiver reset)
 * - Module C: Web Audio Micro-Effects (`js/core/sfx.js` + `audio.js` stopAllAudio integration)
 * - Module D: Break-Time "Breathe with the Balloon" Rhythm (`js/core/screen_timer.js`)
 * - Backup Compatibility: PR #11 legacy backup import + PR #12 roundtrip (`js/core/backup.js`)
 * - Integration: SW v13 precache manifest, Range 206 preservation, and PR #12 BG/EN MP3 clips
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

/** Minimal in-memory localStorage mock for pure Node tests. */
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

const {
  AGE_PROFILES,
  DEFAULT_AGE_PROFILE,
  MODULE_AGE_BANDS,
  isValidAgeProfile,
  normalizeAgeProfile,
  isSubtabAllowedForAge,
  isSubtabRecommendedForAge,
  getAllowedSubtabs,
  resolveSafeSubtab,
  isActivityAllowedForAge,
} = await import('../js/core/age_filter.js');

const {
  getDailyMissionActivities,
  createDailyMissionState,
  sanitizeDailyMissionState,
} = await import('../js/core/daily_mission.js');

const {
  SANDBOX_STORAGE_KEY,
  SANDBOX_SCENES,
  SANDBOX_SCENE_IDS,
  STARTER_SANDBOX_STICKER_IDS,
  MAX_SANDBOX_STICKERS_PER_SCENE,
  MIN_NORM_COORD,
  MAX_NORM_COORD,
  MIN_STICKER_SCALE,
  MAX_STICKER_SCALE,
  clampNormCoord,
  clampStickerScale,
  createEmptySandboxState,
  parseSandboxState,
  loadSandboxState,
  saveSandboxState,
  resetSandboxState,
  getAvailableSandboxStickers,
  addStickerToScene,
  moveStickerInScene,
  scaleStickerInScene,
  flipStickerInScene,
  removeStickerFromScene,
  clearSandboxScene,
} = await import('../js/modules/sticker_sandbox.js');

const {
  setSfxEnabled,
  isSfxEnabled,
  stopSfx,
  playTap,
  playSuccess,
  playCelebration,
  playGentleTryAgain,
  _resetSfxForTests,
} = await import('../js/core/sfx.js');

const { stopAllAudio } = await import('../js/core/audio.js');

const {
  BREATHING_PHASES,
  BREATHING_TOTAL_CYCLES,
  BREATHING_CYCLE_MS,
  BREATHING_TOTAL_MS,
  getBreathingPhaseAtMs,
} = await import('../js/core/screen_timer.js');

const {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  BACKUP_ERROR_CODES,
  computeBackupChecksum,
  createBackupEnvelope,
  serializeBackupJson,
  validateBackupJson,
} = await import('../js/core/backup.js');

const {
  initState,
  getState,
  updateSettings,
  awardActivityStar,
  resetStickerAlbum,
  applyValidatedBackup,
} = await import('../js/core/state.js');

/* ---------- 1. Module A: Parental Age Filter & Daily Mission Integration ---------- */

test('Age Filter: validates profiles, fails closed to "all", and filters subtabs & safe fallback', () => {
  assert.deepEqual(AGE_PROFILES, ['all', '3-4', '5-6']);
  assert.equal(DEFAULT_AGE_PROFILE, 'all');
  assert.ok(Object.keys(MODULE_AGE_BANDS).length >= 20);

  assert.equal(isValidAgeProfile('all'), true);
  assert.equal(isValidAgeProfile('3-4'), true);
  assert.equal(isValidAgeProfile('5-6'), true);
  assert.equal(isValidAgeProfile('7-8'), false);
  assert.equal(isValidAgeProfile(''), false);
  assert.equal(isValidAgeProfile(null), false);
  assert.equal(isValidAgeProfile(42), false);

  // Fail-closed normalization
  assert.equal(normalizeAgeProfile('3-4'), '3-4');
  assert.equal(normalizeAgeProfile('5-6'), '5-6');
  assert.equal(normalizeAgeProfile('invalid-band'), 'all');
  assert.equal(normalizeAgeProfile(undefined), 'all');
  assert.equal(normalizeAgeProfile(null), 'all');

  // 3-4 hides wordBuilder, visualMath, patterns, connectDots
  assert.equal(isSubtabAllowedForAge('learn', 'wordBuilder', '3-4'), false);
  assert.equal(isSubtabAllowedForAge('learn', 'visualMath', '3-4'), false);
  assert.equal(isSubtabAllowedForAge('play', 'patterns', '3-4'), false);
  assert.equal(isSubtabAllowedForAge('create', 'connectDots', '3-4'), false);

  // 3-4 keeps gentle core modules visible
  assert.equal(isSubtabAllowedForAge('learn', 'discovery', '3-4'), true);
  assert.equal(isSubtabAllowedForAge('learn', 'counting', '3-4'), true);
  assert.equal(isSubtabAllowedForAge('play', 'memory', '3-4'), true);
  assert.equal(isSubtabAllowedForAge('create', 'sketch', '3-4'), true);
  assert.equal(isSubtabAllowedForAge('create', 'stickerSandbox', '3-4'), true);

  // 'all' and '5-6' show everything; '5-6' recommends preschool challenges
  assert.equal(isSubtabAllowedForAge('learn', 'wordBuilder', 'all'), true);
  assert.equal(isSubtabAllowedForAge('learn', 'wordBuilder', '5-6'), true);
  assert.equal(isSubtabRecommendedForAge('learn', 'wordBuilder', '5-6'), true);
  assert.equal(isSubtabRecommendedForAge('learn', 'visualMath', '5-6'), true);
  assert.equal(isSubtabRecommendedForAge('play', 'patterns', '5-6'), true);
  assert.equal(isSubtabRecommendedForAge('create', 'connectDots', '5-6'), true);
  assert.equal(isSubtabRecommendedForAge('learn', 'wordBuilder', 'all'), false);
  assert.equal(isSubtabRecommendedForAge('learn', 'wordBuilder', '3-4'), false);

  // Safe subtab fallback when active subtab becomes hidden
  const learnTabs = ['discovery', 'animalKingdom', 'alphabet', 'wordBuilder', 'counting', 'visualMath'];
  const allowedLearn34 = getAllowedSubtabs('learn', learnTabs, '3-4');
  assert.deepEqual(allowedLearn34, ['discovery', 'animalKingdom', 'alphabet', 'counting']);
  assert.equal(resolveSafeSubtab('learn', 'wordBuilder', learnTabs, '3-4'), 'discovery');
  assert.equal(resolveSafeSubtab('learn', 'visualMath', learnTabs, '3-4'), 'discovery');
  assert.equal(resolveSafeSubtab('learn', 'counting', learnTabs, '3-4'), 'counting');
  assert.equal(
    resolveSafeSubtab('create', 'connectDots', ['sketch', 'tracing', 'connectDots', 'stickerSandbox'], '3-4'),
    'sketch',
  );
});

test('Age Filter + Daily Mission: 3-4 profile NEVER selects hidden modules across 60 days & updates live in state', async () => {
  const hiddenFor34 = new Set(['word_builder', 'visual_math', 'logic_patterns', 'connect_dots']);

  for (let m = 1; m <= 2; m += 1) {
    for (let d = 1; d <= 30; d += 1) {
      const dateKey = `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const picks34 = getDailyMissionActivities(dateKey, '3-4');
      assert.equal(picks34.length, 3);
      assert.equal(new Set(picks34).size, 3);
      for (const actId of picks34) {
        assert.equal(
          hiddenFor34.has(actId),
          false,
          `Date ${dateKey} leaked hidden activity ${actId} into 3-4 Daily Mission`,
        );
        assert.equal(isActivityAllowedForAge(actId, '3-4'), true);
      }

      // Deterministic repeatability for same date & profile
      assert.deepEqual(picks34, getDailyMissionActivities(dateKey, '3-4'));
    }
  }

  // State integration: switching ageProfile to '3-4' immediately re-sanitizes today's Daily Mission
  globalThis.localStorage.clear();
  await initState();
  assert.equal(getState().ageProfile, 'all');

  updateSettings({ ageProfile: '3-4' });
  const state34 = getState();
  assert.equal(state34.ageProfile, '3-4');
  for (const actId of state34.dailyMission.activityIds) {
    assert.equal(hiddenFor34.has(actId), false);
    assert.equal(isActivityAllowedForAge(actId, '3-4'), true);
  }

  // Invalid ageProfile rejected without mutating state
  updateSettings({ ageProfile: 'invalid-age' });
  assert.equal(getState().ageProfile, '3-4');

  // sanitizeDailyMissionState drops tampered/disallowed activity IDs under '3-4'
  const cleanMission = sanitizeDailyMissionState(
    createDailyMissionState('2026-08-15', 2, 'all'),
    '2026-08-15',
    '3-4',
  );
  assert.equal(cleanMission.totalMissionsCompleted, 2);
  assert.equal(
    cleanMission.activityIds.every((id) => isActivityAllowedForAge(id, '3-4')),
    true,
  );
});

/* ---------- 2. Module B: Sticker Sandbox Unit & Persistence Tests ---------- */

test('Sticker Sandbox: 4 inline SVG scenes, starter palette, clamping, flip, 24 cap, fail-closed parse & reset', async () => {
  assert.deepEqual(SANDBOX_SCENE_IDS, ['space', 'jungle', 'ocean', 'city']);
  assert.equal(SANDBOX_SCENES.length, 4);
  for (const scene of SANDBOX_SCENES) {
    assert.ok(scene.svg.includes('<svg'), `Scene ${scene.id} must have inline SVG`);
    assert.equal(/https?:\/\//i.test(scene.svg), false, `Scene ${scene.id} must have 0 external URLs`);
  }

  // Palette falls back to 3 free starter stickers when child has 0 unlocks
  const starter = getAvailableSandboxStickers([]);
  assert.equal(starter.isStarterMode, true);
  assert.deepEqual(starter.stickerIds, [...STARTER_SANDBOX_STICKER_IDS]);
  assert.equal(starter.stickerIds.length, 3);

  const unlocked = getAvailableSandboxStickers(['rocket', 'saturn', 'nonexistent_id']);
  assert.equal(unlocked.isStarterMode, false);
  assert.deepEqual(unlocked.stickerIds, ['rocket', 'saturn']);

  // Coordinate & scale clamping
  assert.equal(clampNormCoord(-5), MIN_NORM_COORD);
  assert.equal(clampNormCoord(2.5), MAX_NORM_COORD);
  assert.equal(clampNormCoord(0.42), 0.42);
  assert.equal(clampNormCoord(Number.NaN), 0.5);
  assert.equal(clampNormCoord('bad'), 0.5);

  assert.equal(clampStickerScale(0.01), MIN_STICKER_SCALE);
  assert.equal(clampStickerScale(99), MAX_STICKER_SCALE);
  assert.equal(clampStickerScale(1.25), 1.25);
  assert.equal(clampStickerScale(Number.NaN), 1.0);

  // Add, move, scale, flip, remove, clear
  let sb = createEmptySandboxState();
  const added = addStickerToScene(sb, 'space', 'rocket', -0.5, 1.5, { scale: 5 });
  assert.equal(added.ok, true);
  assert.equal(added.item.x, MIN_NORM_COORD);
  assert.equal(added.item.y, MAX_NORM_COORD);
  assert.equal(added.item.scale, MAX_STICKER_SCALE);
  assert.equal(added.item.flipX, false);
  sb = added.state;

  const moved = moveStickerInScene(sb, 'space', added.item.instanceId, 0.35, 0.65);
  assert.equal(moved.ok, true);
  assert.equal(moved.state.scenes.space[0].x, 0.35);
  assert.equal(moved.state.scenes.space[0].y, 0.65);
  sb = moved.state;

  const scaledDown = scaleStickerInScene(sb, 'space', added.item.instanceId, -0.5);
  assert.equal(scaledDown.ok, true);
  assert.equal(scaledDown.state.scenes.space[0].scale, 1.3);
  sb = scaledDown.state;

  const flipped = flipStickerInScene(sb, 'space', added.item.instanceId);
  assert.equal(flipped.ok, true);
  assert.equal(flipped.state.scenes.space[0].flipX, true);
  sb = flipped.state;

  const removed = removeStickerFromScene(sb, 'space', added.item.instanceId);
  assert.equal(removed.ok, true);
  assert.equal(removed.state.scenes.space.length, 0);
  sb = removed.state;

  // Enforce hard 24-sticker cap per scene (25th rejected cleanly)
  for (let i = 0; i < MAX_SANDBOX_STICKERS_PER_SCENE; i += 1) {
    const res = addStickerToScene(sb, 'ocean', 'jumping_dolphin', 0.2 + (i % 5) * 0.15, 0.5);
    assert.equal(res.ok, true);
    sb = res.state;
  }
  assert.equal(sb.scenes.ocean.length, MAX_SANDBOX_STICKERS_PER_SCENE);

  const overflow = addStickerToScene(sb, 'ocean', 'rocket', 0.5, 0.5);
  assert.equal(overflow.ok, false);
  assert.equal(overflow.reason, 'scene_full');
  assert.equal(overflow.state.scenes.ocean.length, MAX_SANDBOX_STICKERS_PER_SCENE);

  // Other scenes remain independent
  const cityAdd = addStickerToScene(sb, 'city', 'fire_truck', 0.5, 0.8);
  assert.equal(cityAdd.ok, true);
  sb = cityAdd.state;
  assert.equal(sb.scenes.city.length, 1);

  // Save & load persistence roundtrip
  assert.equal(saveSandboxState(sb), true);
  const reloaded = loadSandboxState();
  assert.equal(reloaded.scenes.ocean.length, MAX_SANDBOX_STICKERS_PER_SCENE);
  assert.equal(reloaded.scenes.city.length, 1);

  // Clear one scene without affecting others
  const clearedOcean = clearSandboxScene(reloaded, 'ocean');
  assert.equal(clearedOcean.scenes.ocean.length, 0);
  assert.equal(clearedOcean.scenes.city.length, 1);

  // Fail-closed parse of corrupted JSON & tampered localStorage payloads
  globalThis.localStorage.setItem(SANDBOX_STORAGE_KEY, '{corrupted json');
  const recovered = loadSandboxState();
  assert.deepEqual(recovered, createEmptySandboxState());

  const tampered = parseSandboxState(
    JSON.stringify({
      version: 1,
      scenes: {
        space: [
          { instanceId: 'a', stickerId: 'not_a_real_sticker', x: 0.5, y: 0.5, scale: 1 },
          { instanceId: 'b', stickerId: 'rocket', x: 99, y: -10, scale: 99, flipX: true },
        ],
      },
    }),
  );
  assert.equal(tampered.scenes.space.length, 1);
  assert.equal(tampered.scenes.space[0].stickerId, 'rocket');
  assert.equal(tampered.scenes.space[0].x, MAX_NORM_COORD);
  assert.equal(tampered.scenes.space[0].y, MIN_NORM_COORD);
  assert.equal(tampered.scenes.space[0].scale, MAX_STICKER_SCALE);

  // Caregiver resetStickerAlbum cleans sandbox storage cleanly
  globalThis.localStorage.clear();
  await initState();
  saveSandboxState(cityAdd.state);
  assert.equal(loadSandboxState().scenes.city.length, 1);
  resetStickerAlbum();
  assert.equal(globalThis.localStorage.getItem(SANDBOX_STORAGE_KEY), null);
  assert.deepEqual(loadSandboxState(), createEmptySandboxState());

  // Direct resetSandboxState also clears cleanly
  saveSandboxState(cityAdd.state);
  assert.deepEqual(resetSandboxState(), createEmptySandboxState());
  assert.equal(globalThis.localStorage.getItem(SANDBOX_STORAGE_KEY), null);

  // Awarding a star from sticker_sandbox increments totalStars safely
  const starRes = awardActivityStar('sticker_sandbox', 1);
  assert.equal(starRes.totalStars, 1);
});

/* ---------- 3. Module C: Web Audio Micro-Effects (`sfx.js`) ---------- */

test('SFX: fails closed cleanly without AudioContext, respects sfxEnabled=false, and stops on stopAllAudio', () => {
  const prevAudioCtx = globalThis.AudioContext;
  const prevWebkitAudioCtx = globalThis.webkitAudioContext;

  try {
    // 1. Missing AudioContext -> never throws, returns false
    delete globalThis.AudioContext;
    delete globalThis.webkitAudioContext;
    _resetSfxForTests();
    setSfxEnabled(true);

    assert.equal(playTap(), false);
    assert.equal(playSuccess(), false);
    assert.equal(playCelebration(), false);
    assert.equal(playGentleTryAgain(), false);
    assert.doesNotThrow(() => stopSfx());

    // 2. With mock AudioContext -> schedules notes when enabled, silent when disabled
    let createdOscillators = 0;
    let suspendCalls = 0;

    class MockAudioContext {
      constructor() {
        this.state = 'running';
        this.currentTime = 1.0;
        this.destination = { kind: 'destination' };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime() {},
            linearRampToValueAtTime() {},
            exponentialRampToValueAtTime() {},
            cancelScheduledValues() {},
          },
          connect() {},
        };
      }
      createOscillator() {
        createdOscillators += 1;
        return {
          type: 'sine',
          frequency: {
            setValueAtTime() {},
            exponentialRampToValueAtTime() {},
          },
          connect() {},
          start() {},
          stop() {},
        };
      }
      resume() {
        this.state = 'running';
        return Promise.resolve();
      }
      suspend() {
        suspendCalls += 1;
        this.state = 'suspended';
        return Promise.resolve();
      }
    }

    globalThis.AudioContext = MockAudioContext;
    _resetSfxForTests();

    // Disabled -> 0 oscillators scheduled
    setSfxEnabled(false);
    assert.equal(isSfxEnabled(), false);
    assert.equal(playTap(), false);
    assert.equal(playSuccess(), false);
    assert.equal(playCelebration(), false);
    assert.equal(playGentleTryAgain(), false);
    assert.equal(createdOscillators, 0);

    // Enabled -> plays all 4 micro-effects cleanly
    setSfxEnabled(true);
    assert.equal(isSfxEnabled(), true);
    assert.equal(playTap(), true);
    assert.equal(playSuccess(), true);
    assert.equal(playCelebration(), true);
    assert.equal(playGentleTryAgain(), true);
    assert.equal(createdOscillators, 1 + 2 + 4 + 2);

    // stopAllAudio() (Break-Time overlay) suspends SFX context via registered hook
    stopAllAudio();
    assert.ok(suspendCalls >= 1, 'Expected stopAllAudio() to suspend SFX AudioContext');
  } finally {
    _resetSfxForTests();
    if (prevAudioCtx === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = prevAudioCtx;
    if (prevWebkitAudioCtx === undefined) delete globalThis.webkitAudioContext;
    else globalThis.webkitAudioContext = prevWebkitAudioCtx;
  }
});

/* ---------- 4. Module D: Break-Time "Breathe with the Balloon" Rhythm ---------- */

test('Break Breathing: follows 3s inhale -> 1s hold -> 3s exhale across 3 cycles cleanly', () => {
  assert.equal(BREATHING_PHASES.length, 3);
  assert.equal(BREATHING_TOTAL_CYCLES, 3);
  assert.equal(BREATHING_CYCLE_MS, 7000);
  assert.equal(BREATHING_TOTAL_MS, 21000);

  const p0 = getBreathingPhaseAtMs(0);
  assert.equal(p0.phase, 'inhale');
  assert.equal(p0.cycle, 1);
  assert.equal(p0.done, false);

  const pHold = getBreathingPhaseAtMs(3200);
  assert.equal(pHold.phase, 'hold');
  assert.equal(pHold.cycle, 1);

  const pExhale = getBreathingPhaseAtMs(4500);
  assert.equal(pExhale.phase, 'exhale');
  assert.equal(pExhale.cycle, 1);

  const pCycle2 = getBreathingPhaseAtMs(7500);
  assert.equal(pCycle2.phase, 'inhale');
  assert.equal(pCycle2.cycle, 2);

  const pCycle3Exhale = getBreathingPhaseAtMs(19000);
  assert.equal(pCycle3Exhale.phase, 'exhale');
  assert.equal(pCycle3Exhale.cycle, 3);
  assert.equal(pCycle3Exhale.done, false);

  const pDone = getBreathingPhaseAtMs(21000);
  assert.equal(pDone.phase, 'done');
  assert.equal(pDone.done, true);
  assert.equal(pDone.cycle, 3);
});

/* ---------- 5. Backup Backward Compatibility (PR #11 -> PR #12) & Roundtrip ---------- */

test('Backup: imports legacy PR #11 backup cleanly with safe defaults and roundtrips PR #12 fields', async () => {
  globalThis.localStorage.clear();
  await initState();

  // Construct an authentic PR #11 backup payload WITHOUT ageProfile or sfxEnabled
  const legacyPayload = {
    settings: {
      lang: 'en',
      soundEnabled: true,
      ttsEnabled: true,
      dailyLimitSec: 1200,
      enabledModules: { explore: true, learn: true, play: true, create: true },
    },
    rewards: {
      totalStars: 6,
      unlockedStickerIds: ['rocket', 'astronaut', 'saturn'],
      placedStickers: [],
    },
    dailyMission: createDailyMissionState('2026-12-24', 1, 'all'),
    activityStats: {
      byActivity: {
        memory: { rounds: 2, stars: 2, lastPlayedAt: 1700000000000 },
      },
      lastActivityId: 'memory',
      lastActivityAt: 1700000000000,
    },
  };
  const legacyEnvelope = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt: '2026-12-24T10:00:00.000Z',
    payload: legacyPayload,
    checksum: computeBackupChecksum(legacyPayload),
  };

  // Pre-set non-default values to prove legacy import applies fail-closed defaults ('all', true)
  updateSettings({ ageProfile: '3-4', sfxEnabled: false });
  const legacyCheck = validateBackupJson(JSON.stringify(legacyEnvelope));
  assert.equal(legacyCheck.ok, true);
  assert.equal(legacyCheck.payload.settings.ageProfile, 'all');
  assert.equal(legacyCheck.payload.settings.sfxEnabled, true);
  assert.equal(applyValidatedBackup(legacyCheck.payload), true);
  assert.equal(getState().ageProfile, 'all');
  assert.equal(getState().sfxEnabled, true);
  assert.equal(getState().rewards.totalStars, 6);

  // PR #12 roundtrip preserves ageProfile & sfxEnabled
  updateSettings({ ageProfile: '3-4', sfxEnabled: false });
  const exportedJson = serializeBackupJson(getState(), '2026-12-25T00:00:00.000Z');

  globalThis.localStorage.clear();
  await initState();
  assert.equal(getState().ageProfile, 'all');
  assert.equal(getState().sfxEnabled, true);

  const pr12Check = validateBackupJson(exportedJson);
  assert.equal(pr12Check.ok, true);
  assert.equal(pr12Check.payload.settings.ageProfile, '3-4');
  assert.equal(pr12Check.payload.settings.sfxEnabled, false);
  assert.equal(applyValidatedBackup(pr12Check.payload), true);
  assert.equal(getState().ageProfile, '3-4');
  assert.equal(getState().sfxEnabled, false);

  // Invalid ageProfile or sfxEnabled in a re-signed backup fails closed
  const badAgeEnv = createBackupEnvelope(getState());
  badAgeEnv.payload.settings.ageProfile = '9-12';
  badAgeEnv.checksum = computeBackupChecksum(badAgeEnv.payload);
  const badAgeRes = validateBackupJson(JSON.stringify(badAgeEnv));
  assert.equal(badAgeRes.ok, false);
  assert.equal(badAgeRes.errorCode, BACKUP_ERROR_CODES.INVALID_PAYLOAD);

  const badSfxEnv = createBackupEnvelope(getState());
  badSfxEnv.payload.settings.sfxEnabled = 'yes';
  badSfxEnv.checksum = computeBackupChecksum(badSfxEnv.payload);
  const badSfxRes = validateBackupJson(JSON.stringify(badSfxEnv));
  assert.equal(badSfxRes.ok, false);
  assert.equal(badSfxRes.errorCode, BACKUP_ERROR_CODES.INVALID_PAYLOAD);
});

/* ---------- 6. SW v13 Precache Manifest & PR #12 Audio Clips Integration ---------- */

test('SW v13 precache manifest matches disk, preserves Range 206, and covers PR #12 modules & clips', () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 13, 'Expected SW cache version >= v13');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 51);

  for (const required of [
    './js/core/age_filter.js',
    './js/core/sfx.js',
    './js/modules/sticker_sandbox.js',
    './js/core/sw_range.js',
    './assets/audio/manifest.json',
    './assets/photos/manifest.json',
  ]) {
    assert.ok(entries.includes(required), `Missing ${required} in sw.js PRECACHE_ASSETS`);
  }

  for (const rel of entries) {
    assert.ok(rel.startsWith('./'), `SW asset must be subpath-safe: ${rel}`);
    if (rel === './') continue;
    const diskPath = path.join(REPO_ROOT, rel.slice(2));
    assert.equal(fs.existsSync(diskPath), true, `Missing SW precache asset on disk: ${rel}`);
  }

  for (const dirName of ['core', 'modules']) {
    const jsFiles = fs
      .readdirSync(path.join(REPO_ROOT, 'js', dirName))
      .filter((f) => f.endsWith('.js'));
    for (const file of jsFiles) {
      assert.ok(
        entries.includes(`./js/${dirName}/${file}`),
        `File js/${dirName}/${file} is missing from sw.js PRECACHE_ASSETS`,
      );
    }
  }

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v\d+/);

  const audioManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
  );
  const pr12AudioKeys = [
    'create.stickerSandbox.prompt',
    'create.stickerSandbox.reward',
    'break.breathePrompt',
  ];

  for (const lang of ['bg', 'en']) {
    for (const key of pr12AudioKeys) {
      const clipRel = audioManifest.clips[lang][key];
      assert.ok(
        typeof clipRel === 'string' && clipRel.endsWith('.mp3'),
        `Missing PR #12 audio manifest clip ${lang}/${key}`,
      );
      const clipPath = path.join(REPO_ROOT, clipRel);
      assert.equal(fs.existsSync(clipPath), true, `Missing PR #12 MP3 on disk: ${clipRel}`);
      assert.ok(fs.statSync(clipPath).size > 0, `Empty PR #12 MP3: ${clipRel}`);
    }
  }
});
