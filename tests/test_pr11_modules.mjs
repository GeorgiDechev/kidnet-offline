/**
 * Unit & integration tests for Offline KidNet PR #11 (Wave 2 FINAL):
 * - Module A: Daily Mission Engine (`js/core/daily_mission.js` + `state.js` integration)
 * - Module B: Gentle Screen-Time State Machine (`js/core/screen_timer.js`)
 * - Module C: Local Caregiver Statistics & Fail-Closed SHA-256 JSON Backup (`js/core/backup.js`)
 * - Integration: SW v12 precache manifest, Range 206 preservation, and PR #11 BG/EN MP3 clips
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
  DAILY_MISSION_CATALOG,
  DAILY_MISSION_ACTIVITY_IDS,
  DAILY_MISSION_TARGET_COUNT,
  DAILY_MISSION_BONUS_STARS,
  isValidDateKey,
  isValidActivityId,
  getActivityMeta,
  getDailyMissionActivities,
  createDailyMissionState,
  sanitizeDailyMissionState,
  recordDailyMissionActivity,
  getDailyMissionSummary,
} = await import('../js/core/daily_mission.js');

const {
  SESSION_LIMIT_PRESETS_SEC,
  WARNING_THRESHOLD_SEC,
  MAX_TICK_DELTA_SEC,
  TIMER_PHASES,
  clampTickDeltaMs,
  computeTimerPhase,
  createScreenTimerState,
  stepScreenTimer,
  extendScreenTimer,
  setScreenTimerLimit,
  resetScreenTimerSession,
  disableScreenTimerForToday,
} = await import('../js/core/screen_timer.js');

const {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  MAX_BACKUP_BYTES,
  BACKUP_ERROR_CODES,
  canonicalizeJson,
  computeBackupChecksum,
  createBackupEnvelope,
  serializeBackupJson,
  getBackupFilename,
  validateBackupJson,
  buildCaregiverStats,
} = await import('../js/core/backup.js');

const {
  initState,
  getState,
  getLocalDateKey,
  awardActivityStar,
  resetStickerAlbum,
  updateSettings,
  setDailyLimit,
  extendTimeMinutes,
  disableTimerForToday,
  changePin,
  verifyPin,
  placeSticker,
  applyValidatedBackup,
  tickActiveSecond,
} = await import('../js/core/state.js');

const { STICKER_IDS } = await import('../js/data/sticker_svgs.js');
const { sha256Hex } = await import('../js/core/sha256.js');

/* ---------- 1. Module A: Daily Mission Unit & Integration Tests ---------- */

test('Daily Mission: deterministic selection yields 3 unique valid balanced activity IDs per date', () => {
  assert.equal(DAILY_MISSION_TARGET_COUNT, 3);
  assert.equal(DAILY_MISSION_CATALOG.length, 16);
  assert.equal(isValidDateKey('2026-12-24'), true);
  assert.equal(isValidDateKey('2028-02-29'), true);
  assert.equal(isValidDateKey('2026-02-30'), false);
  assert.equal(isValidDateKey('not-a-date'), false);

  const sameDayA = getDailyMissionActivities('2026-12-24');
  const sameDayB = getDailyMissionActivities('2026-12-24');
  assert.deepEqual(sameDayA, sameDayB);

  const distinctSelections = new Set();
  for (let day = 1; day <= 31; day += 1) {
    const dateKey = `2026-07-${String(day).padStart(2, '0')}`;
    const picks = getDailyMissionActivities(dateKey);
    assert.equal(picks.length, 3, `Expected 3 activities for ${dateKey}`);
    assert.equal(new Set(picks).size, 3, `Duplicate activities selected for ${dateKey}: ${picks}`);
    const buckets = new Set();
    for (const id of picks) {
      assert.equal(isValidActivityId(id), true, `Invalid activity ID ${id}`);
      const meta = getActivityMeta(id);
      assert.ok(meta, `Missing metadata for ${id}`);
      buckets.add(meta.bucket);
    }
    assert.deepEqual(
      buckets,
      new Set(['learn', 'play', 'create']),
      `Daily mission must cover learn, play, and create for ${dateKey}`,
    );
    distinctSelections.add(picks.join(','));
  }
  assert.ok(distinctSelections.size >= 10, 'Expected strong day-to-day variety across a month');
});

test('Daily Mission: clean date rollover resets daily completion while preserving lifetime count', () => {
  const day1 = '2026-05-10';
  const day2 = '2026-05-11';
  let mission = createDailyMissionState(day1, 0);
  const picksDay1 = mission.activityIds;

  // Complete all 3 activities on day 1
  const r1 = recordDailyMissionActivity(mission, picksDay1[0], day1);
  assert.equal(r1.newlyCompletedActivity, true);
  assert.equal(r1.missionJustCompleted, false);
  mission = r1.state;

  // Idempotent repeat of activity 0 on same day
  const r1Dup = recordDailyMissionActivity(mission, picksDay1[0], day1);
  assert.equal(r1Dup.newlyCompletedActivity, false);
  assert.equal(r1Dup.missionJustCompleted, false);
  assert.equal(r1Dup.state.completedIds.length, 1);

  const r2 = recordDailyMissionActivity(mission, picksDay1[1], day1);
  assert.equal(r2.newlyCompletedActivity, true);
  assert.equal(r2.missionJustCompleted, false);
  mission = r2.state;

  const r3 = recordDailyMissionActivity(mission, picksDay1[2], day1);
  assert.equal(r3.newlyCompletedActivity, true);
  assert.equal(r3.missionJustCompleted, true);
  assert.equal(r3.bonusAwarded, true);
  assert.equal(r3.state.bonusClaimed, true);
  assert.equal(r3.state.totalMissionsCompleted, 1);
  mission = r3.state;

  // Re-completing any activity after 3/3 on same day must be strictly idempotent (no double bonus)
  const rExtra = recordDailyMissionActivity(mission, picksDay1[2], day1);
  assert.equal(rExtra.newlyCompletedActivity, false);
  assert.equal(rExtra.missionJustCompleted, false);
  assert.equal(rExtra.bonusAwarded, false);
  assert.equal(rExtra.state.totalMissionsCompleted, 1);

  // Roll over to next day: completedIds & bonusClaimed reset cleanly, lifetime total preserved
  const nextDay = sanitizeDailyMissionState(mission, day2);
  assert.equal(nextDay.dateKey, day2);
  assert.deepEqual(nextDay.activityIds, getDailyMissionActivities(day2));
  assert.deepEqual(nextDay.completedIds, []);
  assert.equal(nextDay.bonusClaimed, false);
  assert.equal(nextDay.totalMissionsCompleted, 1);
});

test('Daily Mission integrates with awardActivityStar for automatic 3/3 bonus reward (once per day)', async () => {
  globalThis.localStorage.clear();
  await initState();

  const initial = getState();
  const todayPicks = initial.dailyMission.activityIds;
  assert.equal(todayPicks.length, 3);

  const res1 = awardActivityStar(todayPicks[0], 1);
  assert.equal(res1.dailyMissionCompleted, false);
  assert.equal(getState().dailyMission.completedIds.length, 1);

  const res2 = awardActivityStar(todayPicks[1], 1);
  assert.equal(res2.dailyMissionCompleted, false);
  assert.equal(getState().dailyMission.completedIds.length, 2);

  // 3rd activity completes Daily Mission 3/3 -> awards +2 bonus stars & unlocks bonus sticker
  const res3 = awardActivityStar(todayPicks[2], 1);
  assert.equal(res3.dailyMissionCompleted, true);
  assert.equal(res3.totalStars, 3 + DAILY_MISSION_BONUS_STARS);
  assert.equal(res3.dailyMissionBonusStickers.length, 1);
  assert.equal(getState().dailyMission.bonusClaimed, true);
  assert.equal(getState().dailyMission.totalMissionsCompleted, 1);

  // Repeating today's activities must NOT re-award bonus or increment totalMissionsCompleted
  const resRepeat = awardActivityStar(todayPicks[2], 1);
  assert.equal(resRepeat.dailyMissionCompleted, false);
  assert.equal(resRepeat.dailyMissionBonusStickers.length, 0);
  assert.equal(resRepeat.totalStars, 4 + DAILY_MISSION_BONUS_STARS);
  assert.equal(getState().dailyMission.totalMissionsCompleted, 1);

  const summary = getDailyMissionSummary(getState().dailyMission, getState().enabledModules);
  assert.equal(summary.completedCount, 3);
  assert.equal(summary.isComplete, true);
  assert.equal(summary.items.every((item) => item.done), true);
});

/* ---------- 2. Module B: Gentle Screen-Time State Machine Unit Tests ---------- */

test('Screen Timer: state machine transitions (disabled / running / warning_2m / locked) & single warning', () => {
  assert.deepEqual(SESSION_LIMIT_PRESETS_SEC, [0, 900, 1200, 1800, 2700]);
  assert.equal(WARNING_THRESHOLD_SEC, 120);
  assert.equal(MAX_TICK_DELTA_SEC, 5);

  // Disabled state (limit = 0)
  let tState = createScreenTimerState({ limitSec: 0, usedSec: 0, isLocked: false });
  assert.equal(tState.phase, TIMER_PHASES.DISABLED);
  const disabledStep = stepScreenTimer(tState, { nowMs: 10_000, isHidden: false });
  assert.equal(disabledStep.deltaSecApplied, 0);
  assert.equal(disabledStep.state.phase, TIMER_PHASES.DISABLED);

  // Running -> warning_2m -> locked on a 15-minute (900s) session
  tState = createScreenTimerState({ limitSec: 900, usedSec: 778, isLocked: false, lastTickMs: 1000 });
  assert.equal(tState.phase, TIMER_PHASES.RUNNING);

  // +1s -> 779s used (121s remaining -> still running)
  let step = stepScreenTimer(tState, { nowMs: 2000, isHidden: false });
  assert.equal(step.deltaSecApplied, 1);
  assert.equal(step.shouldTriggerWarning, false);
  assert.equal(step.state.phase, TIMER_PHASES.RUNNING);
  tState = step.state;

  // +1s -> 780s used (120s remaining -> enters warning_2m & triggers warning ONCE)
  step = stepScreenTimer(tState, { nowMs: 3000, isHidden: false });
  assert.equal(step.deltaSecApplied, 1);
  assert.equal(step.shouldTriggerWarning, true);
  assert.equal(step.justLocked, false);
  assert.equal(step.state.phase, TIMER_PHASES.WARNING_2M);
  assert.equal(step.state.warningShownForSession, true);
  tState = step.state;

  // Next second inside warning_2m must NOT re-trigger voice warning
  step = stepScreenTimer(tState, { nowMs: 4000, isHidden: false });
  assert.equal(step.shouldTriggerWarning, false);
  assert.equal(step.state.phase, TIMER_PHASES.WARNING_2M);

  // Jump near expiry (899s used) and step +1s -> transitions to locked
  tState = createScreenTimerState({
    limitSec: 900,
    usedSec: 899,
    isLocked: false,
    warningShownForSession: true,
    lastTickMs: 10_000,
  });
  step = stepScreenTimer(tState, { nowMs: 11_000, isHidden: false });
  assert.equal(step.deltaSecApplied, 1);
  assert.equal(step.justLocked, true);
  assert.equal(step.state.isLocked, true);
  assert.equal(step.state.phase, TIMER_PHASES.LOCKED);

  // Short limit <= 120s must NOT trigger 2-minute warning
  const shortTimer = createScreenTimerState({ limitSec: 60, usedSec: 10, lastTickMs: 1000 });
  const shortStep = stepScreenTimer(shortTimer, { nowMs: 2000 });
  assert.equal(shortStep.state.phase, TIMER_PHASES.RUNNING);
  assert.equal(shortStep.shouldTriggerWarning, false);
});

test('Screen Timer: pauses on hidden tab, clamps system clock jumps, and supports +10/+15/disable/reset', () => {
  assert.equal(clampTickDeltaMs(-5000), 0);
  assert.equal(clampTickDeltaMs(0), 0);
  assert.equal(clampTickDeltaMs(1000), 1000);
  assert.equal(clampTickDeltaMs(3_600_000), MAX_TICK_DELTA_SEC * 1000);

  // Start at 100s used, t=1000
  let tState = createScreenTimerState({ limitSec: 1200, usedSec: 100, lastTickMs: 1000 });

  // Tablet goes to sleep / hidden tab for 20 minutes -> must apply 0s and anchor clock
  let step = stepScreenTimer(tState, { nowMs: 1_201_000, isHidden: true });
  assert.equal(step.deltaSecApplied, 0);
  assert.equal(step.state.usedSec, 100);
  assert.equal(step.state.lastTickMs, 1_201_000);
  tState = step.state;

  // Resume 1 second later -> advances strictly by 1s (no hidden-time leak)
  step = stepScreenTimer(tState, { nowMs: 1_202_000, isHidden: false });
  assert.equal(step.deltaSecApplied, 1);
  assert.equal(step.state.usedSec, 101);
  tState = step.state;

  // Sudden forward system clock jump (+10 minutes while visible) -> clamped to MAX_TICK_DELTA_SEC (5s)
  step = stepScreenTimer(tState, { nowMs: 1_802_000, isHidden: false });
  assert.equal(step.deltaSecApplied, MAX_TICK_DELTA_SEC);
  assert.equal(step.state.usedSec, 101 + MAX_TICK_DELTA_SEC);
  tState = step.state;

  // Sudden backward NTP clock jump -> 0s applied
  step = stepScreenTimer(tState, { nowMs: 1_000_000, isHidden: false });
  assert.equal(step.deltaSecApplied, 0);
  assert.equal(step.state.usedSec, 101 + MAX_TICK_DELTA_SEC);

  // Locked timer extended by +10 min -> unlocks and resets warning latch
  const locked = createScreenTimerState({
    limitSec: 900,
    usedSec: 900,
    isLocked: true,
    warningShownForSession: true,
  });
  const ext10 = extendScreenTimer(locked, 10);
  assert.equal(ext10.isLocked, false);
  assert.equal(ext10.limitSec, 1500);
  assert.equal(ext10.warningShownForSession, false);
  assert.equal(ext10.phase, TIMER_PHASES.RUNNING);

  const ext15 = extendScreenTimer(locked, 15);
  assert.equal(ext15.isLocked, false);
  assert.equal(ext15.limitSec, 1800);

  // Disable for today sets limitSec=0 and unlocks
  const disabled = disableScreenTimerForToday(locked);
  assert.equal(disabled.limitSec, 0);
  assert.equal(disabled.isLocked, false);
  assert.equal(disabled.phase, TIMER_PHASES.DISABLED);

  // Reset session zeros usedSec and clears lock/warning
  const reset = resetScreenTimerSession(locked);
  assert.equal(reset.usedSec, 0);
  assert.equal(reset.isLocked, false);
  assert.equal(reset.warningShownForSession, false);
  assert.equal(reset.limitSec, 900);

  // Changing limit works cleanly
  const changed = setScreenTimerLimit(reset, 1200);
  assert.equal(changed.limitSec, 1200);
  assert.equal(changed.phase, TIMER_PHASES.RUNNING);
});

/* ---------- 3. Module C: Caregiver Stats & Fail-Closed SHA-256 Backup Tests ---------- */

test('Backup: export -> import roundtrip validates pure-JS SHA-256 checksum and excludes PIN', async () => {
  globalThis.localStorage.clear();
  await initState();
  await changePin('7391');

  updateSettings({ lang: 'en', soundEnabled: true, ttsEnabled: false });
  setDailyLimit(1200); // 20 min
  awardActivityStar('visual_math', 2);
  awardActivityStar('memory', 2);
  awardActivityStar('music_studio', 1);
  placeSticker(STICKER_IDS[0], 'space', 45, 50, 1.1);

  const sourceState = getState();
  const envelope = createBackupEnvelope(sourceState, '2026-12-24T12:00:00.000Z');
  assert.equal(envelope.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(envelope.app, BACKUP_APP_ID);
  assert.match(envelope.checksum, /^[0-9a-f]{64}$/);
  assert.equal(envelope.checksum, sha256Hex(canonicalizeJson(envelope.payload)));
  assert.equal(Object.prototype.hasOwnProperty.call(envelope.payload, 'pin'), false);

  const serialized = serializeBackupJson(sourceState, '2026-12-24T12:00:00.000Z');
  assert.ok(!serialized.includes('7391'), 'Plaintext PIN must never appear in backup');
  assert.ok(!serialized.includes('saltHex'), 'PIN saltHex must never appear in backup');
  assert.ok(!serialized.includes('hashHex'), 'PIN hashHex must never appear in backup');

  const filename = getBackupFilename(new Date(2026, 11, 24));
  assert.equal(filename, 'kidnet-backup-2026-12-24.json');

  // Reordering keys in payload must still verify identically via canonical JSON SHA-256
  const reorderedEnvelope = {
    checksum: envelope.checksum,
    exportedAt: envelope.exportedAt,
    app: envelope.app,
    schemaVersion: envelope.schemaVersion,
    payload: {
      activityStats: envelope.payload.activityStats,
      dailyMission: envelope.payload.dailyMission,
      rewards: envelope.payload.rewards,
      settings: envelope.payload.settings,
    },
  };
  const reorderedValidation = validateBackupJson(JSON.stringify(reorderedEnvelope));
  assert.equal(reorderedValidation.ok, true);

  // Wipe and create a fresh device with a different PIN, then import backup
  globalThis.localStorage.clear();
  await initState();
  await changePin('2468');
  assert.equal(getState().rewards.totalStars, 0);

  const parsed = validateBackupJson(serialized);
  assert.equal(parsed.ok, true);
  assert.equal(applyValidatedBackup(parsed.payload), true);

  const restored = getState();
  assert.equal(restored.lang, 'en');
  assert.equal(restored.ttsEnabled, false);
  assert.equal(restored.dailyLimitSec, 1200);
  assert.equal(restored.rewards.totalStars, sourceState.rewards.totalStars);
  assert.deepEqual(restored.rewards.unlockedStickerIds, sourceState.rewards.unlockedStickerIds);
  assert.deepEqual(restored.rewards.placedStickers, sourceState.rewards.placedStickers);
  assert.equal(restored.activityStats.byActivity.visual_math.rounds, 1);
  assert.equal(restored.activityStats.byActivity.memory.rounds, 1);

  // Caregiver PIN on the receiving device MUST remain untouched (2468, NOT overwritten!)
  assert.equal((await verifyPin('2468')).ok, true);
  assert.equal((await verifyPin('7391')).ok, false);
});

test('Backup: strictly fail-closed rejection leaves localStorage and live state 100% untouched', async () => {
  globalThis.localStorage.clear();
  await initState();
  awardActivityStar('word_builder', 2);
  awardActivityStar('puzzles', 2);

  const snapshotBefore = globalThis.localStorage.getItem(STORAGE_KEY);
  const stateBefore = getState();
  const validEnvelope = createBackupEnvelope(stateBefore);

  // 1. Corrupted JSON
  const badJson = validateBackupJson('{broken-json');
  assert.equal(badJson.ok, false);
  assert.equal(badJson.errorCode, BACKUP_ERROR_CODES.INVALID_JSON);

  // 2. Tampered payload (modified stars without updating checksum)
  const tampered = structuredClone(validEnvelope);
  tampered.payload.rewards.totalStars = 9999;
  const tamperedRes = validateBackupJson(JSON.stringify(tampered));
  assert.equal(tamperedRes.ok, false);
  assert.equal(tamperedRes.errorCode, BACKUP_ERROR_CODES.CHECKSUM_MISMATCH);

  // 3. Wrong schemaVersion
  const wrongVersion = structuredClone(validEnvelope);
  wrongVersion.schemaVersion = 99;
  const wrongVerRes = validateBackupJson(JSON.stringify(wrongVersion));
  assert.equal(wrongVerRes.ok, false);
  assert.equal(wrongVerRes.errorCode, BACKUP_ERROR_CODES.UNSUPPORTED_VERSION);

  // 4. Wrong app identifier
  const wrongApp = structuredClone(validEnvelope);
  wrongApp.app = 'other-app';
  const wrongAppRes = validateBackupJson(JSON.stringify(wrongApp));
  assert.equal(wrongAppRes.ok, false);
  assert.equal(wrongAppRes.errorCode, BACKUP_ERROR_CODES.INVALID_APP);

  // 5. File exceeding 512 KiB
  const oversizedText = ' '.repeat(MAX_BACKUP_BYTES + 16);
  const oversizedRes = validateBackupJson(oversizedText, MAX_BACKUP_BYTES + 16);
  assert.equal(oversizedRes.ok, false);
  assert.equal(oversizedRes.errorCode, BACKUP_ERROR_CODES.TOO_LARGE);

  // 6. Invalid payload field even if attacker re-signs checksum (unknown sticker ID & injected pin)
  const badPayloadEnv = structuredClone(validEnvelope);
  badPayloadEnv.payload.rewards.unlockedStickerIds = ['not_a_real_sticker'];
  badPayloadEnv.checksum = computeBackupChecksum(badPayloadEnv.payload);
  const badPayloadRes = validateBackupJson(JSON.stringify(badPayloadEnv));
  assert.equal(badPayloadRes.ok, false);
  assert.equal(badPayloadRes.errorCode, BACKUP_ERROR_CODES.INVALID_PAYLOAD);

  const injectedPinEnv = structuredClone(validEnvelope);
  injectedPinEnv.payload.pin = { hashHex: 'a'.repeat(64) };
  injectedPinEnv.checksum = computeBackupChecksum(injectedPinEnv.payload);
  const injectedPinRes = validateBackupJson(JSON.stringify(injectedPinEnv));
  assert.equal(injectedPinRes.ok, false);
  assert.equal(injectedPinRes.errorCode, BACKUP_ERROR_CODES.INVALID_PAYLOAD);

  // Verify localStorage and live state are 100% identical to before all failed imports
  assert.equal(globalThis.localStorage.getItem(STORAGE_KEY), snapshotBefore);
  assert.deepEqual(getState(), stateBefore);
});

test('Caregiver Stats: summarizes per-module rounds/stars and respects Caregiver reset cleanly', async () => {
  globalThis.localStorage.clear();
  await initState();
  await changePin('5151');
  tickActiveSecond();

  awardActivityStar('memory', 1);
  awardActivityStar('memory', 1);
  awardActivityStar('visual_math', 1);

  const stats = buildCaregiverStats(getState());
  assert.equal(stats.totalStars, 3);
  assert.equal(stats.unlockedStickers, 1);
  assert.equal(stats.totalStickers, 36);
  assert.equal(stats.totalRounds, 3);
  assert.equal(stats.items[0].id, 'memory');
  assert.equal(stats.items[0].rounds, 2);
  assert.equal(stats.items[0].barPct, 100);
  assert.equal(stats.items[1].id, 'visual_math');
  assert.equal(stats.items[1].rounds, 1);
  assert.equal(stats.lastActivity?.id, 'visual_math');

  // Resetting album clears stars, stickers, daily missions & stats while keeping PIN and timer
  resetStickerAlbum();
  const afterReset = buildCaregiverStats(getState());
  assert.equal(afterReset.totalStars, 0);
  assert.equal(afterReset.unlockedStickers, 0);
  assert.equal(afterReset.totalRounds, 0);
  assert.equal(afterReset.totalMissionsCompleted, 0);
  assert.equal(afterReset.items.length, 0);
  assert.equal(afterReset.lastActivity, null);
  assert.equal(getState().usedSec, 1);
  assert.equal((await verifyPin('5151')).ok, true);

  // Also test state.js extendTimeMinutes & disableTimerForToday
  setDailyLimit(900);
  extendTimeMinutes(10);
  assert.equal(getState().dailyLimitSec, 1500);
  disableTimerForToday();
  assert.equal(getState().dailyLimitSec, 0);
  assert.equal(getState().isLocked, false);
});

/* ---------- 4. SW v12 Precache Manifest & PR #11 Audio Clips Integration Test ---------- */

test('SW v12 precache manifest matches disk, preserves Range 206, and covers PR #11 core modules & clips', () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 12, 'Expected SW cache version >= v12');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 48);

  for (const required of [
    './js/core/daily_mission.js',
    './js/core/screen_timer.js',
    './js/core/backup.js',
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
  const pr11AudioKeys = [
    'dailyMission.completeSpoken',
    'timer.warning2m',
    'timer.breakTime',
  ];

  for (const lang of ['bg', 'en']) {
    for (const key of pr11AudioKeys) {
      const clipRel = audioManifest.clips[lang][key];
      assert.ok(
        typeof clipRel === 'string' && clipRel.endsWith('.mp3'),
        `Missing PR #11 audio manifest clip ${lang}/${key}`,
      );
      const clipPath = path.join(REPO_ROOT, clipRel);
      assert.equal(fs.existsSync(clipPath), true, `Missing PR #11 MP3 on disk: ${clipRel}`);
      assert.ok(fs.statSync(clipPath).size > 0, `Empty PR #11 MP3: ${clipRel}`);
    }
  }

  // Verify every canonical activity ID has both BG and EN i18n translations
  const bgJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'bg.json'), 'utf-8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'en.json'), 'utf-8'));
  for (const id of DAILY_MISSION_ACTIVITY_IDS) {
    assert.ok(
      typeof bgJson.activities?.[id] === 'string' && bgJson.activities[id].length > 0,
      `Missing BG i18n label for activity ${id}`,
    );
    assert.ok(
      typeof enJson.activities?.[id] === 'string' && enJson.activities[id].length > 0,
      `Missing EN i18n label for activity ${id}`,
    );
  }
});
