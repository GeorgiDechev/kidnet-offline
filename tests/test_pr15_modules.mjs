/**
 * Unit & integration tests for Offline KidNet PR #15 (Wave 4:
 * Kid-Simple Home, Adaptive Scaffolding & Montessori Open-Ended Play):
 * - Module A (`js/core/kid_home.js` + `backup.js` + `state.js`):
 *   pinnedActivities validation & fail-closed normalization (4–6 valid IDs),
 *   backward compatibility with PR #14 JSON backup without PR #15 fields, and
 *   full PR #15 export/import roundtrip.
 * - Module B (`js/core/scaffolding.js` + `state.js` + `backup.js`):
 *   0 & 1 error eliminate 0 options; 2nd consecutive error eliminates 1 wrong
 *   option (3 choices) or 2 wrong options (4+ choices) and NEVER eliminates
 *   correctIndex; adaptive tier rises after 3 flawless rounds and lowers gently
 *   after 2 heavily assisted rounds; caregiver stats expose mastery badges.
 * - Module C1 (`js/modules/tangram.js`):
 *   8 silhouettes with 4–6 valid pieces inside board bounds, snap-to-slot
 *   matching by shape & radius, completion detection, and 45°/90° rotation.
 * - Module C2 (`js/modules/color_lab.js`):
 *   strict commutativity (`mix(A, B) === mix(B, A)`), deterministic primary &
 *   tint pairs (`orange`, `green`, `purple`, `pink`, `lightBlue`, `gray`, `brown`),
 *   same-color identity, and fail-closed `null` on invalid inputs.
 * - Integration: `age_filter.js` (`all`, `3-4`, `5-6`), `daily_mission.js` (22
 *   activities), SW v16 precache manifest vs disk (123 WebP + all MP3 clips),
 *   and HTTP Range 206 preservation.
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

import bgDict from '../js/i18n/bg.js';
import enDict from '../js/i18n/en.js';

const {
  SCAFFOLD_MODULE_IDS,
  ADAPTIVE_TIERS,
  createDefaultModuleMastery,
  createQuestionScaffold,
  updateModuleMastery,
  getMasteryBadgeStatus,
  sanitizeScaffoldingMastery,
} = await import('../js/core/scaffolding.js');

const {
  MIN_PINNED_ACTIVITIES,
  MAX_PINNED_ACTIVITIES,
  DEFAULT_PINNED_ACTIVITIES,
  KID_HOME_ACTIVITY_CATALOG,
  isValidPinnedActivities,
  normalizePinnedActivities,
  getVisiblePinnedActivities,
  resolvePinnableActivityId,
} = await import('../js/core/kid_home.js');

const {
  TANGRAM_BOARD_WIDTH,
  TANGRAM_BOARD_HEIGHT,
  TANGRAM_SNAP_RADIUS,
  TANGRAM_SHAPE_TYPES,
  TANGRAM_SILHOUETTES,
  getSilhouetteById,
  isPointInBoard,
  findMatchingSlot,
  isSilhouetteComplete,
  rotatePieceAngle,
} = await import('../js/modules/tangram.js');

const {
  BASE_COLORS,
  BASE_COLOR_IDS,
  COLOR_CHALLENGE_RECIPES,
  isValidBaseColor,
  mixColors,
  checkColorChallenge,
} = await import('../js/modules/color_lab.js');

const {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  BACKUP_ERROR_CODES,
  computeBackupChecksum,
  createBackupEnvelope,
  serializeBackupJson,
  validateBackupJson,
  buildCaregiverStats,
} = await import('../js/core/backup.js');

const {
  DAILY_MISSION_CATALOG,
  isValidActivityId,
  createDailyMissionState,
  getDailyMissionActivities,
} = await import('../js/core/daily_mission.js');

const {
  MODULE_AGE_BANDS,
  isSubtabAllowedForAge,
  isActivityAllowedForAge,
} = await import('../js/core/age_filter.js');

const {
  initState,
  getState,
  updateSettings,
  awardActivityStar,
  recordModuleMastery,
  getModuleMastery,
  applyValidatedBackup,
} = await import('../js/core/state.js');

const PHOTO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
);
const AUDIO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
);

/* ---------- 1. Module B: Adaptive Scaffolding & Anti-Guessing Engine ---------- */

test('Scaffolding: 0 & 1 error eliminate nothing; 2nd error eliminates 1 (of 3) or 2 (of 4+) wrong options and NEVER correctIndex', () => {
  // Case A: 3 options, correctIndex = 1
  const s3 = createQuestionScaffold(3, 1);
  assert.equal(s3.getSnapshot().hintActive, false);
  assert.deepEqual(s3.getSnapshot().eliminatedIndices, []);

  // 1st error -> no elimination yet
  const e1 = s3.recordError(0);
  assert.equal(e1.consecutiveErrors, 1);
  assert.equal(e1.hintActive, false);
  assert.deepEqual(e1.eliminatedIndices, []);

  // 2nd error -> eliminates strictly 1 wrong option, never index 1, leaving >= 1 distractor
  const e2 = s3.recordError(2);
  assert.equal(e2.consecutiveErrors, 2);
  assert.equal(e2.hintActive, true);
  assert.equal(e2.eliminatedIndices.length, 1);
  assert.equal(e2.eliminatedIndices.includes(1), false);
  assert.equal(s3.isEliminated(1), false);
  assert.equal(3 - e2.eliminatedIndices.length, 2); // correct + 1 distractor

  // Success reports wasAssisted=true and resets question cleanly
  const done3 = s3.recordSuccess();
  assert.equal(done3.wasAssisted, true);
  assert.equal(s3.getSnapshot().consecutiveErrors, 0);
  assert.equal(s3.getSnapshot().hintActive, false);
  assert.deepEqual(s3.getSnapshot().eliminatedIndices, []);

  // Case B: 4 options across every possible correctIndex (0..3)
  for (let correctIdx = 0; correctIdx < 4; correctIdx += 1) {
    const s4 = createQuestionScaffold(4, correctIdx);
    const wrongIdxA = (correctIdx + 1) % 4;
    const wrongIdxB = (correctIdx + 2) % 4;

    assert.deepEqual(s4.recordError(wrongIdxA).eliminatedIndices, []);
    const afterTwo = s4.recordError(wrongIdxB);
    assert.equal(afterTwo.hintActive, true);
    assert.equal(afterTwo.eliminatedIndices.length, 2);
    assert.equal(afterTwo.eliminatedIndices.includes(correctIdx), false);
    assert.equal(new Set(afterTwo.eliminatedIndices).size, 2);
    assert.equal(4 - afterTwo.eliminatedIndices.length, 2); // correct + 1 distractor
  }

  // Case C: 5 options -> eliminates strictly 2 wrong options and preserves correctIndex
  const s5 = createQuestionScaffold(5, 3);
  s5.recordError(0);
  const afterTwo5 = s5.recordError(1);
  assert.equal(afterTwo5.eliminatedIndices.length, 2);
  assert.equal(afterTwo5.eliminatedIndices.includes(3), false);

  // Case D: flawless or 1-error success reports wasAssisted=false
  const sClean = createQuestionScaffold(4, 2);
  sClean.recordError(0);
  assert.equal(sClean.recordSuccess().wasAssisted, false);
});

test('Scaffolding Mastery: promotes after 3 flawless rounds, lowers gently after 2 heavily assisted rounds, and exposes Caregiver badge', async () => {
  assert.deepEqual(ADAPTIVE_TIERS, ['easy', 'standard', 'challenge']);
  for (const id of ['visual_math', 'logic_patterns', 'professions', 'word_builder']) {
    assert.ok(SCAFFOLD_MODULE_IDS.includes(id), `Expected ${id} in SCAFFOLD_MODULE_IDS`);
  }

  // Start at 'standard': 3 flawless rounds -> promotes to 'challenge'
  let m = createDefaultModuleMastery();
  assert.equal(m.recommendedTier, 'standard');
  m = updateModuleMastery(m, 0);
  assert.equal(m.flawlessStreak, 1);
  assert.equal(m.recommendedTier, 'standard');
  m = updateModuleMastery(m, 0);
  assert.equal(m.flawlessStreak, 2);
  assert.equal(m.recommendedTier, 'standard');
  m = updateModuleMastery(m, 0);
  assert.equal(m.recommendedTier, 'challenge');
  assert.equal(m.flawlessStreak, 0);
  assert.equal(getMasteryBadgeStatus(m), 'confident');

  // 2 consecutive heavily assisted rounds (>= 2 hints) -> lowers 'challenge' -> 'standard'
  m = updateModuleMastery(m, 2);
  assert.equal(m.recommendedTier, 'challenge');
  assert.equal(m.assistedStreak, 1);
  m = updateModuleMastery(m, 3);
  assert.equal(m.recommendedTier, 'standard');
  assert.equal(m.assistedStreak, 0);

  // 2 more consecutive heavily assisted rounds -> lowers 'standard' -> 'easy'
  m = updateModuleMastery(m, 2);
  m = updateModuleMastery(m, 2);
  assert.equal(m.recommendedTier, 'easy');
  assert.equal(getMasteryBadgeStatus(m), 'needs_hints');

  // Clamped at 'easy' (never underflows)
  m = updateModuleMastery(m, 2);
  m = updateModuleMastery(m, 2);
  assert.equal(m.recommendedTier, 'easy');

  // 3 flawless rounds promote 'easy' -> 'standard'
  m = updateModuleMastery(m, 0);
  m = updateModuleMastery(m, 0);
  m = updateModuleMastery(m, 0);
  assert.equal(m.recommendedTier, 'standard');

  // Corrupted persisted mastery fails closed cleanly
  const sanitized = sanitizeScaffoldingMastery({
    visual_math: { assistedRounds: -5, recommendedTier: 'impossible' },
    unknown_mod: { totalRounds: 99 },
  });
  assert.equal(sanitized.visual_math.assistedRounds, 0);
  assert.equal(sanitized.visual_math.recommendedTier, 'standard');
  assert.equal(Object.prototype.hasOwnProperty.call(sanitized, 'unknown_mod'), false);

  // Integration with state.js + buildCaregiverStats
  globalThis.localStorage.clear();
  await initState();
  recordModuleMastery('visual_math', 0);
  recordModuleMastery('visual_math', 0);
  recordModuleMastery('visual_math', 0);
  awardActivityStar('visual_math', 1);
  assert.equal(getModuleMastery('visual_math').recommendedTier, 'challenge');

  const stats = buildCaregiverStats(getState());
  const vmRow = stats.items.find((item) => item.id === 'visual_math');
  assert.ok(vmRow);
  assert.equal(vmRow.masteryStatus, 'confident');
});

/* ---------- 2. Module A: Kid-Simple Home & Backup Compatibility ---------- */

test('Kid-Simple Home: validates & normalizes pinnedActivities (4–6 valid IDs) fail-closed', () => {
  assert.equal(MIN_PINNED_ACTIVITIES, 4);
  assert.equal(MAX_PINNED_ACTIVITIES, 6);
  assert.equal(DEFAULT_PINNED_ACTIVITIES.length, 6);
  assert.equal(isValidPinnedActivities([...DEFAULT_PINNED_ACTIVITIES]), true);

  // Valid 4-activity subset accepted verbatim
  const fourValid = ['puzzles', 'dinosaurs', 'tangram', 'color_lab'];
  assert.equal(isValidPinnedActivities(fourValid), true);
  assert.deepEqual(normalizePinnedActivities(fourValid), fourValid);

  // Alias 'memory_match' resolves cleanly to canonical 'memory'
  assert.equal(resolvePinnableActivityId('memory_match'), 'memory');
  assert.deepEqual(
    normalizePinnedActivities(['puzzles', 'dinosaurs', 'memory_match', 'tangram']),
    ['puzzles', 'dinosaurs', 'memory', 'tangram'],
  );

  // < 4 activities fails closed to DEFAULT_PINNED_ACTIVITIES
  assert.equal(isValidPinnedActivities(['puzzles', 'dinosaurs', 'tangram']), false);
  assert.deepEqual(normalizePinnedActivities(['puzzles', 'dinosaurs', 'tangram']), [
    ...DEFAULT_PINNED_ACTIVITIES,
  ]);

  // > 6 activities fails closed to DEFAULT_PINNED_ACTIVITIES
  const sevenIds = ['puzzles', 'dinosaurs', 'memory', 'music_studio', 'tangram', 'color_lab', 'maze'];
  assert.equal(isValidPinnedActivities(sevenIds), false);
  assert.deepEqual(normalizePinnedActivities(sevenIds), [...DEFAULT_PINNED_ACTIVITIES]);

  // Invalid IDs or non-arrays fail closed to DEFAULT_PINNED_ACTIVITIES
  assert.equal(isValidPinnedActivities(['puzzles', 'dinosaurs', 'tangram', 'fake_game']), false);
  assert.deepEqual(normalizePinnedActivities(['puzzles', 'dinosaurs', 'tangram', 'fake_game']), [
    ...DEFAULT_PINNED_ACTIVITIES,
  ]);
  assert.deepEqual(normalizePinnedActivities(null), [...DEFAULT_PINNED_ACTIVITIES]);
  assert.deepEqual(normalizePinnedActivities('invalid'), [...DEFAULT_PINNED_ACTIVITIES]);

  // Every catalog entry has valid inline SVG (0 external URLs) and BG/EN labels
  for (const item of KID_HOME_ACTIVITY_CATALOG) {
    assert.ok(item.svg.includes('<svg') && item.svg.includes('</svg>'));
    assert.equal(/https?:\/\//i.test(item.svg), false);
    const key = item.labelKey.split('.')[1];
    assert.ok(typeof bgDict.activities[key] === 'string' && bgDict.activities[key].length > 0);
    assert.ok(typeof enDict.activities[key] === 'string' && enDict.activities[key].length > 0);
  }

  // Respects enabledModules and ageProfile filters
  const visible = getVisiblePinnedActivities(
    ['puzzles', 'dinosaurs', 'word_builder', 'tangram'],
    { explore: false, learn: true, play: true, create: true },
    '3-4',
  );
  assert.deepEqual(
    visible.map((v) => v.id),
    ['puzzles', 'tangram'],
  );
});

test('Backup Compatibility: imports legacy PR #14 JSON backup cleanly and roundtrips PR #15 Kid-Simple Home fields', async () => {
  globalThis.localStorage.clear();
  await initState();

  // Authentic PR #14 payload WITHOUT kidSimpleHome, kidHomeLockNav, pinnedActivities, scaffoldingMastery
  const pr14Payload = {
    settings: {
      lang: 'bg',
      soundEnabled: true,
      ttsEnabled: true,
      sfxEnabled: true,
      ageProfile: '3-4',
      dailyLimitSec: 1800,
      enabledModules: { explore: true, learn: true, play: true, create: true },
    },
    rewards: {
      totalStars: 6,
      unlockedStickerIds: ['rocket', 'astronaut', 'saturn'],
      placedStickers: [],
    },
    dailyMission: createDailyMissionState('2026-12-25', 2, '3-4'),
    activityStats: {
      byActivity: {
        bedtime_stories: { rounds: 2, stars: 2, lastPlayedAt: 1700000000000 },
      },
      lastActivityId: 'bedtime_stories',
      lastActivityAt: 1700000000000,
    },
  };
  const pr14Envelope = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt: '2026-12-25T00:00:00.000Z',
    payload: pr14Payload,
    checksum: computeBackupChecksum(pr14Payload),
  };

  // Pre-set non-default Kid-Simple Home state to prove legacy import applies fail-closed defaults
  updateSettings({
    kidSimpleHome: true,
    kidHomeLockNav: true,
    pinnedActivities: ['puzzles', 'dinosaurs', 'tangram', 'color_lab'],
  });

  const legacyCheck = validateBackupJson(JSON.stringify(pr14Envelope));
  assert.equal(legacyCheck.ok, true);
  assert.equal(legacyCheck.payload.settings.kidSimpleHome, false);
  assert.equal(legacyCheck.payload.settings.kidHomeLockNav, false);
  assert.deepEqual(legacyCheck.payload.settings.pinnedActivities, [...DEFAULT_PINNED_ACTIVITIES]);
  assert.equal(applyValidatedBackup(legacyCheck.payload), true);
  assert.equal(getState().kidSimpleHome, false);
  assert.equal(getState().kidHomeLockNav, false);
  assert.deepEqual(getState().pinnedActivities, [...DEFAULT_PINNED_ACTIVITIES]);

  // Full PR #15 roundtrip
  const customPinned = ['puzzles', 'tangram', 'color_lab', 'music_studio', 'dinosaurs'];
  updateSettings({
    kidSimpleHome: true,
    kidHomeLockNav: true,
    pinnedActivities: customPinned,
  });
  recordModuleMastery('professions', 0);
  recordModuleMastery('professions', 0);
  recordModuleMastery('professions', 0);
  const exported = serializeBackupJson(getState(), '2026-12-25T02:00:00.000Z');

  globalThis.localStorage.clear();
  await initState();
  assert.equal(getState().kidSimpleHome, false);

  const check15 = validateBackupJson(exported);
  assert.equal(check15.ok, true);
  assert.equal(check15.payload.settings.kidSimpleHome, true);
  assert.equal(check15.payload.settings.kidHomeLockNav, true);
  assert.deepEqual(check15.payload.settings.pinnedActivities, customPinned);
  assert.equal(applyValidatedBackup(check15.payload), true);
  assert.equal(getState().kidSimpleHome, true);
  assert.equal(getState().kidHomeLockNav, true);
  assert.deepEqual(getState().pinnedActivities, customPinned);
  assert.equal(getModuleMastery('professions').recommendedTier, 'challenge');

  // Re-signed backup with invalid pinnedActivities (< 4 items) fails closed strictly
  const badPinnedEnv = createBackupEnvelope(getState());
  badPinnedEnv.payload.settings.pinnedActivities = ['puzzles', 'tangram'];
  badPinnedEnv.checksum = computeBackupChecksum(badPinnedEnv.payload);
  const badRes = validateBackupJson(JSON.stringify(badPinnedEnv));
  assert.equal(badRes.ok, false);
  assert.equal(badRes.errorCode, BACKUP_ERROR_CODES.INVALID_PAYLOAD);
});

/* ---------- 3. Module C1: Montessori Tangram & Geometric Builder ---------- */

test('Tangram: all silhouettes (>= 8, preserving original 8) have 4–6 valid bounded pieces, audio clips, snap-to-slot & completion logic', () => {
  assert.ok(TANGRAM_SILHOUETTES.length >= 8);
  assert.equal(new Set(TANGRAM_SILHOUETTES.map((s) => s.id)).size, TANGRAM_SILHOUETTES.length);
  for (const orig of ['house', 'rocket', 'fish', 'cat', 'pine_tree', 'boat', 'butterfly', 'dinosaur']) {
    assert.ok(getSilhouetteById(orig), `Original tangram silhouette "${orig}" must remain intact`);
  }

  for (const sil of TANGRAM_SILHOUETTES) {
    assert.equal(getSilhouetteById(sil.id), sil);
    assert.ok(
      sil.slots.length >= 4 && sil.slots.length <= 6,
      `Silhouette ${sil.id} must have 4–6 pieces (got ${sil.slots.length})`,
    );
    assert.equal(new Set(sil.slots.map((s) => s.slotId)).size, sil.slots.length);

    // Every slot has valid shape, dimensions, and center strictly within board bounds
    for (const slot of sil.slots) {
      assert.ok(TANGRAM_SHAPE_TYPES.includes(slot.shape), `Invalid shape ${slot.shape}`);
      assert.ok(slot.w > 0 && slot.h > 0);
      assert.equal(isPointInBoard(slot.x, slot.y), true, `Out-of-bounds center in ${sil.id}.${slot.slotId}`);
      assert.ok(slot.x - slot.w / 2 >= 0 && slot.x + slot.w / 2 <= TANGRAM_BOARD_WIDTH);
      assert.ok(slot.y - slot.h / 2 >= 0 && slot.y + slot.h / 2 <= TANGRAM_BOARD_HEIGHT);
    }

    // Reused neural audio clip & BG/EN figure names exist
    for (const dict of [bgDict, enDict]) {
      const lbl = dict.play.tangram.figures[sil.id];
      assert.ok(typeof lbl === 'string' && lbl.length > 0);
    }
    for (const lang of ['bg', 'en']) {
      const clipRel = AUDIO_MANIFEST.clips[lang][sil.audioKey];
      assert.ok(typeof clipRel === 'string' && clipRel.endsWith('.mp3'), `Missing tangram clip ${lang}/${sil.audioKey}`);
      assert.equal(fs.existsSync(path.join(REPO_ROOT, clipRel)), true);
    }
  }

  // Snap-to-slot validation & completion detection on House silhouette
  const house = getSilhouetteById('house');
  const wallPiece = house.slots.find((s) => s.slotId === 'wall');
  const roofPiece = house.slots.find((s) => s.slotId === 'roof');

  // Near correct slot -> snaps cleanly
  const snapped = findMatchingSlot(house, wallPiece, [], wallPiece.x + 20, wallPiece.y - 15);
  assert.equal(snapped?.slotId, 'wall');

  // Too far from slot -> returns null
  assert.equal(findMatchingSlot(house, wallPiece, [], wallPiece.x + TANGRAM_SNAP_RADIUS + 30, wallPiece.y), null);

  // Wrong shape near roof slot -> returns null
  assert.equal(findMatchingSlot(house, wallPiece, [], roofPiece.x, roofPiece.y), null);

  // Already placed slot -> returns null
  assert.equal(findMatchingSlot(house, wallPiece, ['wall'], wallPiece.x, wallPiece.y), null);

  // Completion detection
  assert.equal(isSilhouetteComplete(house, ['wall', 'roof']), false);
  assert.equal(isSilhouetteComplete(house, ['wall', 'roof', 'door', 'window']), true);

  // Rotation normalization
  assert.equal(rotatePieceAngle(0, 45), 45);
  assert.equal(rotatePieceAngle(315, 45), 0);
  assert.equal(rotatePieceAngle(270, 90), 0);
  assert.equal(rotatePieceAngle(-45, 0), 315);
});

/* ---------- 4. Module C2: Montessori Color Mixing Lab ---------- */

test('Color Lab: strictly commutative mixing, deterministic primary/tint pairs, and fail-closed invalid inputs', () => {
  assert.equal(BASE_COLORS.length, 5);
  assert.deepEqual(BASE_COLOR_IDS, ['red', 'yellow', 'blue', 'white', 'black']);
  assert.ok(COLOR_CHALLENGE_RECIPES.length >= 6);

  // Exhaustive commutativity across all 25 pairs
  for (const a of BASE_COLOR_IDS) {
    assert.equal(isValidBaseColor(a), true);
    assert.equal(mixColors(a, a)?.id, a, `Same-color mix failed for ${a}`);
    for (const b of BASE_COLOR_IDS) {
      const ab = mixColors(a, b);
      const ba = mixColors(b, a);
      assert.ok(ab && ba, `Expected valid result for ${a} + ${b}`);
      assert.deepEqual(ab, ba, `Mixing must be commutative for (${a}, ${b})`);
    }
  }

  // Deterministic expected results for all core color pairs
  assert.equal(mixColors('red', 'yellow')?.id, 'orange');
  assert.equal(mixColors('blue', 'yellow')?.id, 'green');
  assert.equal(mixColors('red', 'blue')?.id, 'purple');
  assert.equal(mixColors('red', 'white')?.id, 'pink');
  assert.equal(mixColors('blue', 'white')?.id, 'lightBlue');
  assert.equal(mixColors('white', 'black')?.id, 'gray');
  assert.equal(mixColors('yellow', 'black')?.id, 'brown');

  // Challenge matcher
  assert.equal(checkColorChallenge(mixColors('red', 'yellow'), 'orange'), true);
  assert.equal(checkColorChallenge(mixColors('red', 'blue'), 'orange'), false);

  // Fail-closed on invalid inputs
  assert.equal(isValidBaseColor('neon'), false);
  assert.equal(mixColors('red', 'neon'), null);
  assert.equal(mixColors(null, 'blue'), null);
  assert.equal(mixColors(undefined, undefined), null);
  assert.equal(mixColors(123, 'yellow'), null);
});

/* ---------- 5. System Integration: Age Filter, Daily Mission (22) & SW v16 ---------- */

test('System Integration: tangram & color_lab allowed in all/3-4/5-6, 22 daily mission activities, and SW v16 matches disk', () => {
  assert.ok(Object.prototype.hasOwnProperty.call(MODULE_AGE_BANDS, 'play.tangram'));
  assert.ok(Object.prototype.hasOwnProperty.call(MODULE_AGE_BANDS, 'create.colorLab'));
  assert.equal(isValidActivityId('tangram'), true);
  assert.equal(isValidActivityId('color_lab'), true);
  assert.ok(DAILY_MISSION_CATALOG.length >= 22);

  for (const profile of ['all', '3-4', '5-6']) {
    assert.equal(isSubtabAllowedForAge('play', 'tangram', profile), true);
    assert.equal(isSubtabAllowedForAge('create', 'colorLab', profile), true);
    assert.equal(isActivityAllowedForAge('tangram', profile), true);
    assert.equal(isActivityAllowedForAge('color_lab', profile), true);

    const picks = getDailyMissionActivities('2026-12-25', profile);
    assert.equal(picks.length, 3);
    assert.equal(new Set(picks).size, 3);
  }

  // SW v16 precache manifest verification
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 16, 'Expected SW cache version >= v16');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const required of [
    './js/core/kid_home.js',
    './js/core/scaffolding.js',
    './js/modules/tangram.js',
    './js/modules/color_lab.js',
  ]) {
    assert.ok(entries.includes(required), `Missing ${required} in sw.js PRECACHE_ASSETS`);
  }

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

  // Strict media budget: exactly 123 WebP photos (0 new) & 16 new PR #15 MP3 clips
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);

  const pr15AudioKeys = [
    'play.tangram.prompt',
    'create.colorLab.prompt',
    'create.colorLab.colors.orange',
    'create.colorLab.colors.green',
    'create.colorLab.colors.purple',
    'create.colorLab.colors.pink',
    'create.colorLab.colors.lightBlue',
    'create.colorLab.colors.gray',
  ];

  for (const lang of ['bg', 'en']) {
    for (const key of pr15AudioKeys) {
      const clipRel = AUDIO_MANIFEST.clips[lang][key];
      assert.ok(
        typeof clipRel === 'string' && clipRel.endsWith('.mp3'),
        `Missing PR #15 audio clip ${lang}/${key}`,
      );
      const clipPath = path.join(REPO_ROOT, clipRel);
      assert.equal(fs.existsSync(clipPath), true, `Missing PR #15 MP3 on disk: ${clipRel}`);
      assert.ok(fs.statSync(clipPath).size > 0, `Empty PR #15 MP3: ${clipRel}`);
    }
  }
});
