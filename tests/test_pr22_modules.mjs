/**
 * Offline KidNet — Automated Unit Tests for PR #22:
 * Connect-the-Dots Challenge Expansion (3 Difficulty Tiers, Alphabet/Skip Modes
 * & 24 Richer Vector Figures).
 *
 * Verifies:
 * 1. Expanded figure catalog (`>= 20`, exact 24 distinct figures) preserving all
 *    12 legacy figure IDs, valid normalized coordinates strictly inside safe
 *    margins `[0.06..0.94]`, sequential `1..N` numbering, zero duplicate
 *    consecutive points, and zero self-intersecting edges.
 * 2. Minimum inter-dot Euclidean distance (`>= 0.055` normalized and `>= 40px`
 *    on `800×600` canvas) across all pairs in every tier so labels never collide.
 * 3. All 3 difficulty tiers (`easy`, `medium`, `hard`) with tier-appropriate
 *    dot count ranges, snap radii, `hard` containing `>= 24`-dot puzzles, and
 *    exact hint/pulse mechanics (`easy`: always, `medium`: 6s idle or manual,
 *    `hard`: NO automatic pulsing hint — manual 💡 Hint only).
 * 4. Sequence label generators for `1-2-3` (`numbers`), `2-4-6` (`skip2`), and
 *    localized Bulgarian Cyrillic (`А, Б, В...`) / English (`A, B, C...`)
 *    alphabet modes, plus localized mode badges and clean overflow handling.
 * 5. Pre-Reader inline SVG thumbnail renderer (`renderFigureThumbnailSvg`) with
 *    zero external URLs across all 24 figures.
 * 6. Caregiver `"Ages 3–4"` preset in `ui_prefs.js` includes `connect_dots` as
 *    visible by default and keeps all 24 activities cleanly partitioned.
 * 7. 100% BG/EN i18n parity across `bg.json`, `en.json`, `bg.js`, `en.js` for
 *    all 24 figures, 3 tiers, and 3 modes.
 * 8. Fail-closed state & signed SHA-256 JSON Backup backward compatibility.
 * 9. Service Worker `kidnet-offline-v24`, Range 206 preservation, Caregiver
 *    `v24` fallback, CSS `>= 48px` touch targets, and Case B incremental audio
 *    pack parity (`822` MP3 clips: `413` BG + `409` EN; `123` WebP untouched).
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
  DOTS_CANVAS_W,
  DOTS_CANVAS_H,
  MEDIUM_IDLE_HINT_MS,
  CONNECT_DOT_TIERS,
  CONNECT_DOT_SEQUENCE_MODES,
  CONNECT_DOT_TEMPLATES,
  BG_DOT_ALPHABET,
  EN_DOT_ALPHABET,
  getTierConfig,
  getTemplatesByTier,
  getSequenceModeBadge,
  getDotSequenceLabel,
  getDotSequenceLabels,
  getMinimumInterDotDistance,
  hasSelfIntersectingEdges,
  shouldShowTargetPulse,
  renderFigureThumbnailSvg,
  validateConnectDotsTemplate,
  createConnectDotsState,
  tryConnectDot,
} = await import('../js/modules/connect_dots.js');

const {
  AGES_3_4_VISIBLE_ACTIVITIES,
  AGES_3_4_HIDDEN_ACTIVITIES,
  computeHomeMenuView,
} = await import('../js/core/ui_prefs.js');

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

function getByPath(obj, keyPath) {
  return keyPath
    .split('.')
    .reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj);
}

/* ---------- 1. Expanded Figure Library & Geometry Validation ---------- */

test('Connect-the-Dots catalog has >= 20 (exact 24) unique, non-intersecting figures inside safe margins', () => {
  assert.ok(CONNECT_DOT_TEMPLATES.length >= 20, 'Must contain at least 20 figures');
  assert.equal(CONNECT_DOT_TEMPLATES.length, 24);

  const ids = CONNECT_DOT_TEMPLATES.map((tpl) => tpl.id);
  assert.equal(new Set(ids).size, CONNECT_DOT_TEMPLATES.length, 'Figure IDs must be unique');

  // All 12 legacy figure IDs preserved intact
  const legacyIds = [
    'star',
    'house',
    'boat',
    'heart',
    'fish',
    'crown',
    'rocket',
    'butterfly',
    'pine_tree',
    'dinosaur',
    'car',
    'cat',
  ];
  for (const legacyId of legacyIds) {
    assert.ok(ids.includes(legacyId), `Legacy figure ID missing: ${legacyId}`);
  }

  for (const tpl of CONNECT_DOT_TEMPLATES) {
    const check = validateConnectDotsTemplate(tpl);
    assert.equal(
      check.valid,
      true,
      `Template ${tpl.id} failed validation: ${check.errors.join('; ')}`,
    );

    assert.equal(
      hasSelfIntersectingEdges(tpl),
      false,
      `Template ${tpl.id} has self-intersecting silhouette edges`,
    );

    for (let i = 0; i < tpl.dots.length; i += 1) {
      const dot = tpl.dots[i];
      assert.equal(dot.n, i + 1);
      assert.ok(dot.x >= 0.06 && dot.x <= 0.94, `${tpl.id} dot ${dot.n} x out of safe margin`);
      assert.ok(dot.y >= 0.06 && dot.y <= 0.94, `${tpl.id} dot ${dot.n} y out of safe margin`);
      if (i > 0) {
        const prev = tpl.dots[i - 1];
        assert.equal(
          prev.x === dot.x && prev.y === dot.y,
          false,
          `${tpl.id} has duplicate consecutive points at #${i} and #${i + 1}`,
        );
      }
    }
  }
});

/* ---------- 2. Minimum Inter-Dot Distance Prevents Colliding Labels ---------- */

test('Every figure across all 3 tiers maintains readable minimum inter-dot spacing', () => {
  assert.equal(DOTS_CANVAS_W, 800);
  assert.equal(DOTS_CANVAS_H, 600);

  for (const tpl of CONNECT_DOT_TEMPLATES) {
    const { minNormDist, minPixelDist, pair } = getMinimumInterDotDistance(tpl);
    assert.ok(
      minNormDist >= 0.055,
      `Template ${tpl.id} (${tpl.tier}) dots ${JSON.stringify(pair)} too close: norm=${minNormDist.toFixed(3)}`,
    );
    assert.ok(
      minPixelDist >= 40,
      `Template ${tpl.id} (${tpl.tier}) dots ${JSON.stringify(pair)} too close: px=${minPixelDist.toFixed(1)}`,
    );
  }
});

/* ---------- 3. Three Difficulty Tiers & Hint / Snap Rules ---------- */

test('All 3 difficulty tiers (easy, medium, hard) have valid figures, tightening hit radii, and exact hint rules', () => {
  assert.equal(CONNECT_DOT_TIERS.length, 3);
  assert.deepEqual(
    CONNECT_DOT_TIERS.map((tier) => tier.id),
    ['easy', 'medium', 'hard'],
  );

  const easy = getTierConfig('easy');
  const medium = getTierConfig('medium');
  const hard = getTierConfig('hard');

  assert.equal(easy.stars, '⭐');
  assert.equal(medium.stars, '⭐⭐');
  assert.equal(hard.stars, '⭐⭐⭐');
  assert.ok(easy.hitRadius > medium.hitRadius && medium.hitRadius > hard.hitRadius);

  const easyTpls = getTemplatesByTier('easy');
  const medTpls = getTemplatesByTier('medium');
  const hardTpls = getTemplatesByTier('hard');

  assert.ok(easyTpls.length >= 6);
  assert.ok(medTpls.length >= 6);
  assert.ok(hardTpls.length >= 6);

  for (const tpl of easyTpls) {
    assert.ok(tpl.dots.length >= 6 && tpl.dots.length <= 12, `Easy ${tpl.id} has ${tpl.dots.length} dots`);
  }
  for (const tpl of medTpls) {
    assert.ok(tpl.dots.length >= 14 && tpl.dots.length <= 22, `Medium ${tpl.id} has ${tpl.dots.length} dots`);
  }
  for (const tpl of hardTpls) {
    assert.ok(tpl.dots.length >= 24 && tpl.dots.length <= 36, `Hard ${tpl.id} has ${tpl.dots.length} dots`);
  }
  assert.ok(hardTpls.some((tpl) => tpl.dots.length >= 30), 'Hard tier should include a 30+ dot challenge');

  // Hint/pulse rules per tier
  const sampleHard = hardTpls[0];
  const activeState = createConnectDotsState(sampleHard, { mode: 'numbers' });
  const hintedState = { ...activeState, hintActive: true };

  // Easy: always pulses immediately
  assert.equal(shouldShowTargetPulse('easy', activeState, 1000, 1000), true);

  // Medium: off right after tap, turns on after MEDIUM_IDLE_HINT_MS (6000ms) or manual Hint
  assert.equal(MEDIUM_IDLE_HINT_MS, 6000);
  assert.equal(shouldShowTargetPulse('medium', activeState, 1000 + 2000, 1000), false);
  assert.equal(shouldShowTargetPulse('medium', activeState, 1000 + 6000, 1000), true);
  assert.equal(shouldShowTargetPulse('medium', hintedState, 1000, 1000), true);

  // Hard: NEVER auto-pulses even after 60s idle; pulses ONLY when manual Hint is active
  assert.equal(hard.autoHintMode, 'manual');
  assert.equal(hard.idleHintMs, null);
  assert.equal(shouldShowTargetPulse('hard', activeState, 1000, 1000), false);
  assert.equal(shouldShowTargetPulse('hard', activeState, 1000 + 60_000, 1000), false);
  assert.equal(shouldShowTargetPulse('hard', hintedState, 1000, 1000), true);

  // Completed puzzle never pulses
  let doneState = activeState;
  for (let n = 1; n <= sampleHard.dots.length; n += 1) {
    doneState = tryConnectDot(doneState, n).state;
  }
  assert.equal(doneState.completed, true);
  assert.equal(shouldShowTargetPulse('easy', doneState, 1000, 0), false);
});

/* ---------- 4. Sequence Label Generators (1-2-3, 2-4-6, BG/EN Alphabet) ---------- */

test('Sequence label generators produce exact 1-2-3, 2-4-6, BG Cyrillic, and EN Alphabet labels', () => {
  assert.equal(CONNECT_DOT_SEQUENCE_MODES.length, 3);
  assert.equal(BG_DOT_ALPHABET.length, 30);
  assert.equal(EN_DOT_ALPHABET.length, 26);

  // Visual badges
  assert.equal(getSequenceModeBadge('numbers', 'bg'), '1-2-3');
  assert.equal(getSequenceModeBadge('skip2', 'en'), '2-4-6');
  assert.equal(getSequenceModeBadge('alphabet', 'bg'), 'А-Б-В');
  assert.equal(getSequenceModeBadge('alphabet', 'en'), 'A-B-C');

  // 1-2-3 sequential up to 36
  const numLabels = getDotSequenceLabels(36, 'numbers', 'bg');
  assert.equal(numLabels.length, 36);
  assert.equal(numLabels[0], '1');
  assert.equal(numLabels[19], '20');
  assert.equal(numLabels[35], '36');

  // 2-4-6 skip-counting by 2s
  assert.deepEqual(getDotSequenceLabels(6, 'skip2', 'en'), ['2', '4', '6', '8', '10', '12']);
  assert.equal(getDotSequenceLabel(33, 'skip2', 'bg'), '66');

  // Bulgarian Cyrillic alphabet А..Я + safe overflow А2, Б2, В2
  const bgAlpha = getDotSequenceLabels(33, 'alphabet', 'bg');
  assert.deepEqual(bgAlpha.slice(0, 6), ['А', 'Б', 'В', 'Г', 'Д', 'Е']);
  assert.equal(bgAlpha[29], 'Я');
  assert.deepEqual(bgAlpha.slice(30, 33), ['А2', 'Б2', 'В2']);
  assert.equal(new Set(bgAlpha).size, 33);

  // English alphabet A..Z + safe overflow A2, B2, C2
  const enAlpha = getDotSequenceLabels(29, 'alphabet', 'en');
  assert.deepEqual(enAlpha.slice(0, 6), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.equal(enAlpha[25], 'Z');
  assert.deepEqual(enAlpha.slice(26, 29), ['A2', 'B2', 'C2']);
  assert.equal(new Set(enAlpha).size, 29);

  // Invalid mode fails closed to numbers
  const safeState = createConnectDotsState(CONNECT_DOT_TEMPLATES[0], { mode: 'invalid_mode' });
  assert.equal(safeState.mode, 'numbers');
});

/* ---------- 5. Pre-Reader Visual SVG Thumbnails ---------- */

test('renderFigureThumbnailSvg generates clean offline inline SVG thumbnails for all 24 figures', () => {
  for (const tpl of CONNECT_DOT_TEMPLATES) {
    const svg = renderFigureThumbnailSvg(tpl);
    assert.ok(svg.includes('<svg') && svg.includes('<polygon') && svg.includes('</svg>'));
    assert.equal(/https?:\/\//i.test(svg), false, `External URL in thumbnail SVG for ${tpl.id}`);
  }
});

/* ---------- 6. Caregiver "Ages 3–4" Preset Includes connect_dots ---------- */

test('connect_dots is visible in the default Ages 3–4 preset and home menu view', () => {
  assert.equal(AGES_3_4_VISIBLE_ACTIVITIES.includes('connect_dots'), true);
  assert.equal(AGES_3_4_HIDDEN_ACTIVITIES.includes('connect_dots'), false);

  const view = computeHomeMenuView({
    hiddenActivities: AGES_3_4_HIDDEN_ACTIVITIES,
    activeCategory: 'all',
  });
  assert.equal(
    view.allVisibleActivities.some((item) => item.id === 'connect_dots'),
    true,
    'connect_dots must appear in Ages 3–4 visual home menu',
  );
});

/* ---------- 7. BG/EN i18n Key Parity Across JSON & JS Mirrors ---------- */

test('All PR #22 Connect-the-Dots figure, tier, and mode keys have 100% BG/EN parity across JSON & JS', () => {
  const requiredKeys = [
    'create.connectDots.chooseMode',
    'create.connectDots.tiers.easy',
    'create.connectDots.tiers.medium',
    'create.connectDots.tiers.hard',
    'create.connectDots.modes.numbers',
    'create.connectDots.modes.skip2',
    'create.connectDots.modes.alphabet',
    ...CONNECT_DOT_TEMPLATES.map((tpl) => tpl.labelKey),
    ...CONNECT_DOT_TEMPLATES.map((tpl) => tpl.audioKey),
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

/* ---------- 8. Backward Compatibility: Legacy State & Signed SHA-256 Backups ---------- */

test('Legacy localStorage state and signed SHA-256 JSON Backups remain 100% compatible', async () => {
  globalThis.localStorage.clear();
  await initState();
  awardActivityStar('connect_dots', 3);

  const exported = serializeBackupJson(getState(), '2026-12-31T14:00:00.000Z');
  const validated = validateBackupJson(exported);
  assert.equal(validated.ok, true);

  // Legacy pre-PR #22 signed backup still imports cleanly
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
      totalStars: 6,
      unlockedStickerIds: [STICKER_IDS[0], STICKER_IDS[1]],
      placedStickers: [],
    },
    dailyMission: createDailyMissionState('2026-12-30', 1, 'all'),
    activityStats: {
      byActivity: {
        connect_dots: { rounds: 4, stars: 4, lastPlayedAt: 1700000000000 },
      },
      lastActivityId: 'connect_dots',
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
  assert.equal(getState().rewards.totalStars, 6);
  assert.equal(getState().activityStats.byActivity.connect_dots.stars, 4);
});

/* ---------- 9. Service Worker v23, CSS Touch Targets & Case B Incremental Audio ---------- */

test('SW v24 precache parity, Range 206, CSS >= 48px targets, and exact Case B audio/photo counts hold', () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  assert.match(swText, /const CACHE_NAME = 'kidnet-offline-v24';/);
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v24/);

  const cssText = fs.readFileSync(path.join(REPO_ROOT, 'css', 'styles.css'), 'utf-8');
  assert.match(cssText, /\.dots-tier-btn\s*\{[\s\S]*?min-height:\s*48px;/);
  assert.match(cssText, /\.dots-mode-btn\s*\{[\s\S]*?min-height:\s*48px;/);
  assert.match(cssText, /\.dots-action-btn\s*\{[\s\S]*?min-height:\s*48px;/);
  assert.match(cssText, /\.dots-figure-pill\s*\{[\s\S]*?min-height:\s*52px;/);

  // Case B incremental audio: 798 existing + 24 new (12 BG + 12 EN) = 822 MP3 clips; 123 WebP photos untouched
  const bgCount = Object.keys(AUDIO_MANIFEST.clips.bg).length;
  const enCount = Object.keys(AUDIO_MANIFEST.clips.en).length;
  assert.equal(bgCount, 413);
  assert.equal(enCount, 409);
  assert.equal(bgCount + enCount, 822);
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);

  // Every single Connect-the-Dots figure has a non-empty MP3 on disk for both BG and EN
  for (const lang of ['bg', 'en']) {
    for (const tpl of CONNECT_DOT_TEMPLATES) {
      const clipRel = AUDIO_MANIFEST.clips[lang][tpl.audioKey];
      assert.ok(
        typeof clipRel === 'string' && clipRel.endsWith('.mp3'),
        `Missing manifest entry ${lang}/${tpl.audioKey}`,
      );
      const absPath = path.join(REPO_ROOT, clipRel);
      assert.equal(fs.existsSync(absPath), true, `Missing MP3 on disk: ${clipRel}`);
      assert.ok(fs.statSync(absPath).size > 0, `Empty MP3 file: ${clipRel}`);
    }
  }
});
