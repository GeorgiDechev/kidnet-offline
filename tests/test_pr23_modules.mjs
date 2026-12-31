/**
 * Offline KidNet — Automated Unit Tests for PR #23:
 * Tracing Studio Challenge Expansion (3 Precision Tiers, Ghost-Guide Mode &
 * 13 Complex Pre-Writing Patterns & Multi-Stroke Figures).
 *
 * Verifies:
 * 1. `TRACING_DIFFICULTY_TIERS` (`easy`, `medium`, `hard`) with monotonically
 *    tightening corridor tolerances (`easy > medium > hard`), exact relative
 *    ratios (medium ~72–78%, hard ~52–60% of easy), Ghost-Guide + waypoints
 *    enabled on `hard`, animated rail on `easy` only, and monotonically stricter
 *    coverage + on-path accuracy thresholds.
 * 2. Off-track scribble rejection on `hard` (whole-canvas scribbling that hits
 *    100% of checkpoints fails accuracy gating) vs accurate stylus trace
 *    acceptance across every new challenge template, plus backward-compatible
 *    legacy numeric tolerance evaluation.
 * 3. All 13 newly added challenge tracing items (`spiral`, `figure_eight`,
 *    `sharp_zigzag`, `double_wave`, `loops`, `castle_steps`, `hexagon`,
 *    `diamond`, `crescent`, `crown_trace`, `house_trace`, `rocket_trace`,
 *    `boat_trace`) have globally unique IDs, preserve all 77 legacy templates,
 *    use valid non-empty multi-point strokes strictly within `[0.08..0.92]`,
 *    produce clean offline SVG thumbnails, and expose valid Ghost-Guide waypoints.
 * 4. Fail-closed saved tracing preferences & legacy signed SHA-256 JSON Backup
 *    backward compatibility (defaulting cleanly to `'easy'` when `difficulty`
 *    is missing or corrupted).
 * 5. 100% BG/EN i18n parity across `bg.json`, `en.json`, `bg.js`, `en.js` for
 *    all PR #23 tier, pack, hint, and challenge item labels.
 * 6. Service Worker `kidnet-offline-v25`, Range `206`, Caregiver `v25` fallback,
 *    CSS `>= 48px` touch targets, preserved `pointer_guard.js` & 13-color
 *    `TRACING_COLOR_PALETTE`, and Case A exact audio/photo asset invariance
 *    (`822` MP3 clips: `413` BG + `409` EN; `123` WebP photos untouched).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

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

import bgJs from '../js/i18n/bg.js';
import enJs from '../js/i18n/en.js';

const BG_JSON = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'bg.json'), 'utf-8'));
const EN_JSON = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'en.json'), 'utf-8'));
const AUDIO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
);
const PHOTO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
);

const {
  DEFAULT_TOLERANCE,
  COMPLETION_THRESHOLD,
  TRACING_PREFS_STORAGE_KEY,
  TRACING_DIFFICULTY_ORDER,
  TRACING_DIFFICULTY_TIERS,
  TRACING_TEMPLATES,
  normalizeTracingDifficulty,
  getTracingDifficultyConfig,
  sanitizeTracingPrefs,
  loadSavedTracingDifficulty,
  saveTracingDifficulty,
  distanceToTemplate,
  isPointWithinCorridor,
  getTemplateWaypoints,
  renderTracingThumbnailSvg,
  sampleTemplateCheckpoints,
  evaluateTracingProgress,
  getTemplatesForPack,
} = await import('../js/modules/tracing.js');

const { initState, getState, awardActivityStar, applyValidatedBackup } = await import(
  '../js/core/state.js'
);
const {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  computeBackupChecksum,
  validateBackupJson,
  serializeBackupJson,
} = await import('../js/core/backup.js');
const { createDailyMissionState } = await import('../js/core/daily_mission.js');
const { STICKER_IDS } = await import('../js/data/sticker_svgs.js');
const { TRACING_COLOR_PALETTE } = await import('../js/core/palette.js');

function getByPath(obj, keyPath) {
  return keyPath
    .split('.')
    .reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj);
}

/* ---------- 1. Three Precision / Difficulty Tiers & Monotonic Tightening ---------- */

test('TRACING_DIFFICULTY_TIERS enforces monotonic corridor tightening, Ghost-Guide on hard, and stricter thresholds', () => {
  assert.deepEqual(TRACING_DIFFICULTY_ORDER, ['easy', 'medium', 'hard']);

  const easy = TRACING_DIFFICULTY_TIERS.easy;
  const medium = TRACING_DIFFICULTY_TIERS.medium;
  const hard = TRACING_DIFFICULTY_TIERS.hard;

  assert.equal(easy.stars, '⭐');
  assert.equal(medium.stars, '⭐⭐');
  assert.equal(hard.stars, '⭐⭐⭐');

  // Monotonically tightening corridor tolerance: easy > medium > hard
  assert.equal(easy.tolerance, DEFAULT_TOLERANCE);
  assert.ok(easy.tolerance > medium.tolerance, 'Easy tolerance must exceed Medium');
  assert.ok(medium.tolerance > hard.tolerance, 'Medium tolerance must exceed Hard');

  const medRatio = medium.tolerance / easy.tolerance;
  const hardRatio = hard.tolerance / easy.tolerance;
  assert.ok(
    medRatio >= 0.72 && medRatio <= 0.78,
    `Medium tolerance ratio (${medRatio.toFixed(3)}) must be within 72%–78% of Easy`,
  );
  assert.ok(
    hardRatio >= 0.52 && hardRatio <= 0.6,
    `Hard tolerance ratio (${hardRatio.toFixed(3)}) must be within 52%–60% of Easy`,
  );

  // Monotonically stricter completion coverage & on-path accuracy thresholds
  assert.equal(easy.completionThreshold, COMPLETION_THRESHOLD);
  assert.ok(
    easy.completionThreshold < medium.completionThreshold &&
      medium.completionThreshold < hard.completionThreshold,
  );
  assert.ok(easy.minAccuracy < medium.minAccuracy && medium.minAccuracy < hard.minAccuracy);
  assert.ok(hard.minAccuracy >= 0.65, 'Hard tier must require high on-path accuracy');

  // Visual guide configuration per tier
  assert.equal(easy.ghostGuide, false);
  assert.equal(easy.showAnimatedRail, true);
  assert.equal(easy.showDirectionArrow, true);

  assert.equal(medium.ghostGuide, false);
  assert.equal(medium.showAnimatedRail, false);
  assert.equal(medium.showStartMarker, true);
  assert.ok(medium.guideLineWidth < easy.guideLineWidth);

  assert.equal(hard.ghostGuide, true);
  assert.equal(hard.showAnimatedRail, false);
  assert.equal(hard.showWaypoints, true);
  assert.equal(hard.trackHaloWidth, 0);
  assert.ok(hard.guideLineAlpha <= 0.35, 'Ghost Guide outline must be very faint');

  // Normalization fails closed to easy
  assert.equal(normalizeTracingDifficulty('easy'), 'easy');
  assert.equal(normalizeTracingDifficulty('medium'), 'medium');
  assert.equal(normalizeTracingDifficulty('hard'), 'hard');
  assert.equal(normalizeTracingDifficulty('extreme'), 'easy');
  assert.equal(normalizeTracingDifficulty(null), 'easy');
  assert.equal(normalizeTracingDifficulty(undefined), 'easy');
  assert.equal(getTracingDifficultyConfig('invalid').id, 'easy');
});

/* ---------- 2. Off-Track Scribble Rejection on Hard vs Accurate Trace Acceptance ---------- */

test('Hard tier rejects whole-screen sloppy scribbling while accepting accurate stylus traces', () => {
  // Construct a dense full-screen scribble covering [0.04..0.96] x [0.04..0.96]
  // that hits ~100% of every template's checkpoints but puts most strokes off-track.
  const scribblePoints = [];
  for (let gx = 0.04; gx <= 0.96; gx += 0.04) {
    for (let gy = 0.04; gy <= 0.96; gy += 0.04) {
      scribblePoints.push({ x: gx, y: gy });
    }
  }

  const testTargets = [
    TRACING_TEMPLATES.lines[0],
    TRACING_TEMPLATES.shapes[0],
    ...TRACING_TEMPLATES.challenges,
  ];

  for (const tpl of testTargets) {
    // 1. Sloppy scribbling on HARD must NOT auto-complete even when coverage is high
    const scribbleHard = evaluateTracingProgress(scribblePoints, tpl, 'hard');
    assert.ok(
      scribbleHard.coverage >= 0.88,
      `Sanity check: full-screen scribble should cover checkpoints on ${tpl.id}`,
    );
    assert.ok(
      scribbleHard.accuracy < TRACING_DIFFICULTY_TIERS.hard.minAccuracy,
      `Expected scribble accuracy < ${TRACING_DIFFICULTY_TIERS.hard.minAccuracy} on ${tpl.id}, got ${scribbleHard.accuracy.toFixed(3)}`,
    );
    assert.equal(
      scribbleHard.completed,
      false,
      `Hard tier MUST reject whole-screen scribbling on ${tpl.id}`,
    );
    assert.equal(scribbleHard.needsBetterAccuracy, true);

    // 2. Accurate stylus trace with realistic hand jitter (+/- 0.02) MUST complete on all 3 tiers
    const checkpoints = sampleTemplateCheckpoints(tpl, 0.035);
    const accurateTrace = checkpoints.map((cp, idx) => ({
      x: cp.x + (idx % 2 === 0 ? 0.016 : -0.016),
      y: cp.y + (idx % 3 === 0 ? -0.014 : 0.014),
    }));

    for (const tierId of TRACING_DIFFICULTY_ORDER) {
      const res = evaluateTracingProgress(accurateTrace, tpl, tierId);
      assert.equal(
        res.completed,
        true,
        `Accurate stylus trace should complete ${tpl.id} on ${tierId} (cov=${res.coverage.toFixed(2)}, acc=${res.accuracy.toFixed(2)})`,
      );
      assert.ok(res.accuracy >= 0.9, `Accurate trace accuracy too low on ${tpl.id}/${tierId}`);
    }

    // 3. Off-corridor parallel shift (distance 0.095: inside Easy 0.12, outside Hard 0.068)
    // Shift vertically for horizontal-dominant paths, horizontally otherwise, so the shift is off-path.
    const isHorizontalLine = tpl.id === 'line_horizontal' || tpl.id === 'double_wave';
    const offsetTrace = checkpoints.map((cp) => ({
      x: isHorizontalLine ? cp.x : Math.min(0.99, cp.x + 0.095),
      y: isHorizontalLine ? Math.min(0.99, cp.y + 0.095) : cp.y,
    }));
    const easyOffsetRes = evaluateTracingProgress(offsetTrace, tpl, 'easy');
    const hardOffsetRes = evaluateTracingProgress(offsetTrace, tpl, 'hard');
    assert.equal(easyOffsetRes.completed, true, `Easy should accept 0.095 offset on ${tpl.id}`);
    assert.equal(hardOffsetRes.completed, false, `Hard must reject 0.095 offset on ${tpl.id}`);
  }

  // Corridor helper checks
  const straight = TRACING_TEMPLATES.lines[0]; // y = 0.5, x in [0.15..0.85]
  assert.equal(distanceToTemplate({ x: 0.5, y: 0.5 }, straight), 0);
  assert.equal(isPointWithinCorridor({ x: 0.5, y: 0.55 }, straight, 'hard').withinCorridor, true);
  assert.equal(isPointWithinCorridor({ x: 0.5, y: 0.59 }, straight, 'hard').withinCorridor, false);
  assert.equal(isPointWithinCorridor({ x: 0.5, y: 0.59 }, straight, 'easy').withinCorridor, true);
});

/* ---------- 3. 13 New Challenging Patterns & Multi-Stroke Figures ---------- */

test('Challenges pack adds >= 12 (exact 13) unique, safe-bounded items with SVG thumbnails & waypoints', () => {
  const challenges = TRACING_TEMPLATES.challenges;
  assert.ok(Array.isArray(challenges) && challenges.length >= 12);
  assert.equal(challenges.length, 13);
  assert.deepEqual(getTemplatesForPack('challenges', 'bg'), challenges);
  assert.deepEqual(getTemplatesForPack('challenges', 'en'), challenges);

  // Required new IDs (6 complex pre-writing patterns + 7 complex multi-stroke figures)
  const expectedNewIds = [
    'spiral',
    'figure_eight',
    'sharp_zigzag',
    'double_wave',
    'loops',
    'castle_steps',
    'hexagon',
    'diamond',
    'crescent',
    'crown_trace',
    'house_trace',
    'rocket_trace',
    'boat_trace',
  ];
  const challengeIds = challenges.map((tpl) => tpl.id);
  for (const id of expectedNewIds) {
    assert.ok(challengeIds.includes(id), `Missing required challenge tracing ID: ${id}`);
  }

  // All 77 legacy items preserved untouched and globally unique IDs across every pack
  assert.equal(TRACING_TEMPLATES.lines.length, 6);
  assert.equal(TRACING_TEMPLATES.shapes.length, 5);
  assert.equal(TRACING_TEMPLATES.numbers.length, 10);
  assert.equal(TRACING_TEMPLATES.lettersBg.length, 30);
  assert.equal(TRACING_TEMPLATES.lettersEn.length, 26);

  const allTemplates = [
    ...TRACING_TEMPLATES.lines,
    ...TRACING_TEMPLATES.shapes,
    ...TRACING_TEMPLATES.challenges,
    ...TRACING_TEMPLATES.numbers,
    ...TRACING_TEMPLATES.lettersBg,
    ...TRACING_TEMPLATES.lettersEn,
  ];
  const allIds = allTemplates.map((tpl) => tpl.id);
  assert.equal(new Set(allIds).size, allIds.length, 'All tracing template IDs must be globally unique');

  // Verify every new challenge item geometry, bounds, SVG thumbnail, waypoints, and existing audioKey
  const multiStrokeExpected = ['double_wave', 'crescent', 'crown_trace', 'house_trace', 'rocket_trace', 'boat_trace'];
  for (const tpl of challenges) {
    assert.ok(Array.isArray(tpl.strokes) && tpl.strokes.length >= 1, `${tpl.id} must have strokes`);
    if (multiStrokeExpected.includes(tpl.id)) {
      assert.ok(tpl.strokes.length >= 2, `${tpl.id} should be multi-stroke`);
    }

    for (const stroke of tpl.strokes) {
      assert.ok(Array.isArray(stroke) && stroke.length >= 2, `Stroke too short in ${tpl.id}`);
      for (const [x, y] of stroke) {
        assert.ok(
          Number.isFinite(x) && Number.isFinite(y),
          `Non-finite coordinate in ${tpl.id}`,
        );
        assert.ok(
          x >= 0.08 && x <= 0.92 && y >= 0.08 && y <= 0.92,
          `${tpl.id} point [${x}, ${y}] violates safe canvas margin [0.08..0.92]`,
        );
      }
    }

    // Inline SVG thumbnail preview
    const svg = renderTracingThumbnailSvg(tpl);
    assert.ok(svg.includes('<svg') && svg.includes('<polyline') && svg.includes('</svg>'));
    assert.equal(/https?:\/\//i.test(svg), false, `External URL forbidden in thumbnail for ${tpl.id}`);

    // Ghost-Guide waypoints
    const waypoints = getTemplateWaypoints(tpl);
    assert.ok(waypoints.length >= 2, `${tpl.id} must produce at least 2 Ghost-Guide waypoints`);

    // Case A audio key exists in manifest for both BG & EN
    assert.ok(AUDIO_MANIFEST.clips.bg[tpl.audioKey], `Missing BG audio key ${tpl.audioKey} for ${tpl.id}`);
    assert.ok(AUDIO_MANIFEST.clips.en[tpl.audioKey], `Missing EN audio key ${tpl.audioKey} for ${tpl.id}`);
  }
});

/* ---------- 4. Fail-Closed Saved Tracing Prefs & Signed SHA-256 Backup Compatibility ---------- */

test('Saved tracing preferences fail closed when missing/corrupted and legacy SHA-256 backups remain valid', async () => {
  globalThis.localStorage.clear();

  // Absent key -> defaults cleanly to easy
  assert.equal(loadSavedTracingDifficulty(), 'easy');

  // Valid persistence round-trip
  assert.equal(saveTracingDifficulty('hard'), 'hard');
  assert.equal(loadSavedTracingDifficulty(), 'hard');
  assert.equal(saveTracingDifficulty('medium'), 'medium');
  assert.equal(loadSavedTracingDifficulty(), 'medium');

  // Legacy object without difficulty field -> defaults cleanly to easy
  globalThis.localStorage.setItem(TRACING_PREFS_STORAGE_KEY, JSON.stringify({ pack: 'shapes', index: 2 }));
  assert.equal(loadSavedTracingDifficulty(), 'easy');

  // Corrupted JSON or invalid difficulty values -> fail closed cleanly to easy
  for (const badRaw of ['{bad-json', 'null', '[]', '{"difficulty":"godmode"}', '{"difficulty":42}']) {
    globalThis.localStorage.setItem(TRACING_PREFS_STORAGE_KEY, badRaw);
    assert.equal(loadSavedTracingDifficulty(), 'easy');
  }
  assert.deepEqual(sanitizeTracingPrefs(null), { difficulty: 'easy' });
  assert.deepEqual(sanitizeTracingPrefs({ difficulty: 'nope' }), { difficulty: 'easy' });

  // Signed SHA-256 JSON Backup round-trip + legacy backup import compatibility
  await initState();
  awardActivityStar('tracing', 2);

  const exported = serializeBackupJson(getState(), '2026-12-31T15:00:00.000Z');
  const validated = validateBackupJson(exported);
  assert.equal(validated.ok, true);

  const legacyPayload = {
    settings: {
      lang: 'bg',
      soundEnabled: true,
      ttsEnabled: true,
      sfxEnabled: true,
      ageProfile: 'all',
      dailyLimitSec: 1800,
      enabledModules: { explore: true, learn: true, play: true, create: true },
    },
    rewards: {
      totalStars: 5,
      unlockedStickerIds: [STICKER_IDS[0], STICKER_IDS[1]],
      placedStickers: [],
    },
    dailyMission: createDailyMissionState('2026-12-30', 1, 'all'),
    activityStats: {
      byActivity: {
        tracing: { rounds: 3, stars: 3, lastPlayedAt: 1700000000000 },
      },
      lastActivityId: 'tracing',
      lastActivityAt: 1700000000000,
    },
  };
  const legacyEnvelope = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt: '2026-12-30T10:00:00.000Z',
    payload: legacyPayload,
    checksum: computeBackupChecksum(legacyPayload),
  };

  const legacyCheck = validateBackupJson(JSON.stringify(legacyEnvelope));
  assert.equal(legacyCheck.ok, true, `Legacy backup rejected: ${legacyCheck.errorDetail || ''}`);
  assert.equal(applyValidatedBackup(legacyCheck.payload), true);
  assert.equal(getState().rewards.totalStars, 5);
  assert.equal(getState().activityStats.byActivity.tracing.stars, 3);
});

/* ---------- 5. 100% BG/EN i18n Parity Across JSON & JS Mirrors ---------- */

test('All PR #23 Tracing Studio difficulty, ghost-guide, and challenge shape i18n keys match across BG/EN JSON & JS', () => {
  const requiredKeys = [
    'create.tracing.hintGhost',
    'create.tracing.stayOnPathHint',
    'create.tracing.chooseDifficulty',
    'create.tracing.ghostGuideBadge',
    'create.tracing.tiers.easy',
    'create.tracing.tiers.medium',
    'create.tracing.tiers.hard',
    'create.tracing.packs.challenges',
    ...TRACING_TEMPLATES.challenges.map((tpl) => tpl.labelKey),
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

/* ---------- 6. SW v25, Range 206, CSS >= 48px Targets, Palette/Guard & Case A Audio Invariance ---------- */

test('SW v25, Range 206, CSS >= 48px touch targets, stylus palm guard, 13-color palette, and Case A audio invariance hold', () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  assert.match(swText, /const CACHE_NAME = 'kidnet-offline-v25';/);
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v25/);

  const tracingSrc = fs.readFileSync(path.join(REPO_ROOT, 'js', 'modules', 'tracing.js'), 'utf-8');
  assert.match(tracingSrc, /createPointerGuard/);
  assert.match(tracingSrc, /TRACING_COLOR_PALETTE/);
  assert.match(tracingSrc, /announceColorSwatch/);
  assert.equal(TRACING_COLOR_PALETTE.length, 13);

  const cssText = fs.readFileSync(path.join(REPO_ROOT, 'css', 'styles.css'), 'utf-8');
  assert.match(cssText, /\.tracing-tier-btn\s*\{[\s\S]*?min-height:\s*48px;/);
  assert.match(cssText, /\.tracing-pack-btn\s*\{[\s\S]*?min-height:\s*48px;/);
  assert.match(cssText, /\.tracing-item-pill--visual\s*\{[\s\S]*?min-height:\s*52px;/);

  // Case A audio policy: 822 MP3 clips (413 BG + 409 EN) and 123 WebP photos completely untouched
  const bgCount = Object.keys(AUDIO_MANIFEST.clips.bg).length;
  const enCount = Object.keys(AUDIO_MANIFEST.clips.en).length;
  assert.equal(bgCount, 413);
  assert.equal(enCount, 409);
  assert.equal(bgCount + enCount, 822);
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);
});
