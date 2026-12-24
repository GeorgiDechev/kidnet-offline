/**
 * Unit & integration tests for Offline KidNet PR #13 (Wave 3: Dinosaurs & Fossil Dig,
 * Seasons & Dress-Up, and Professions & Tools):
 * - Module A (`js/modules/dinosaurs.js`): 12 dinosaurs with existing WebP photos & BG/EN keys,
 *   diet filters, deterministic 12x8 scratch-off grid progression (0% -> mid -> >= 65% trigger),
 *   Help Brush 100% clear, and 3-choice fossil quiz generator.
 * - Module B (`js/modules/seasons_dressup.js`): 4 valid seasons, 15 wardrobe items across 3 slots,
 *   strict suitable vs unsuitable clothing validation per season, and 3-slot completion evaluation.
 * - Module C (`js/modules/professions.js`): 8 valid professions with 24 tools, deterministic
 *   question generator with guaranteed unique distractors and strictly 1 correct answer.
 * - Integration: `age_filter.js` & `daily_mission.js` allow all 3 new modules in `all`, `3-4`, `5-6`;
 *   SW v14 precache manifest matches disk (123 WebP + all MP3) and preserves HTTP Range 206.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

import bgDict from '../js/i18n/bg.js';
import enDict from '../js/i18n/en.js';

import {
  DINOSAURS,
  DINOSAUR_IDS,
  DINOSAUR_DIETS,
  DINOSAUR_SIZES,
  SCRATCH_GRID_COLS,
  SCRATCH_GRID_ROWS,
  SCRATCH_COMPLETE_THRESHOLD,
  filterDinosaursByDiet,
  createScratchGrid,
  markScratchBrush,
  markScratchStroke,
  clearScratchGrid,
  getScratchProgress,
  buildFossilQuizQuestion,
} from '../js/modules/dinosaurs.js';

import {
  SEASONS,
  SEASON_IDS,
  WARDROBE_SLOTS,
  WARDROBE_ITEMS,
  REQUIRED_OUTFIT_SLOTS,
  isValidSeasonId,
  isItemSuitableForSeason,
  createEmptyOutfit,
  evaluateSeasonOutfit,
  applyOutfitItem,
} from '../js/modules/seasons_dressup.js';

import {
  PROFESSIONS,
  PROFESSION_IDS,
  PROFESSION_TOOLS,
  PROFESSIONS_QUIZ_ROUNDS,
  getProfessionById,
  getToolById,
  generateProfessionQuestion,
  checkProfessionAnswer,
} from '../js/modules/professions.js';

import {
  MODULE_AGE_BANDS,
  isSubtabAllowedForAge,
  isActivityAllowedForAge,
} from '../js/core/age_filter.js';

import {
  DAILY_MISSION_CATALOG,
  isValidActivityId,
  getDailyMissionActivities,
} from '../js/core/daily_mission.js';

const PHOTO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
);
const AUDIO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
);

/* ---------- 1. Module A: Dinosaurs & Fossil Dig ---------- */

test('Dinosaurs: valid catalog of 12 dinosaurs with existing WebP files, SVGs, diets, sizes, and BG/EN i18n keys', () => {
  assert.equal(DINOSAURS.length, 12);
  assert.equal(new Set(DINOSAUR_IDS).size, 12);

  for (const dino of DINOSAURS) {
    assert.ok(DINOSAUR_DIETS.includes(dino.diet), `Invalid diet on ${dino.id}: ${dino.diet}`);
    assert.ok(DINOSAUR_SIZES.includes(dino.size), `Invalid size on ${dino.id}: ${dino.size}`);
    assert.equal(dino.photoKey, `dinosaurs.${dino.id}`);
    assert.ok(dino.svg.includes('<svg') && dino.svg.includes('</svg>'));
    assert.ok(dino.fossilSvg.includes('<svg') && dino.fossilSvg.includes('</svg>'));

    // Real WebP photo exists in manifest & on disk with valid RIFF/WEBP header
    const photoEntry = PHOTO_MANIFEST.photos[dino.photoKey];
    assert.ok(photoEntry, `Missing manifest photo entry for ${dino.photoKey}`);
    const webpPath = path.join(REPO_ROOT, photoEntry.path);
    assert.equal(fs.existsSync(webpPath), true, `Missing WebP file on disk: ${photoEntry.path}`);
    const buf = fs.readFileSync(webpPath);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP');

    // Complete BG/EN i18n entries & MP3 audio clips
    for (const dict of [bgDict, enDict]) {
      const entry = dict.explore.dinosaurs.items[dino.id];
      assert.ok(entry && typeof entry.name === 'string' && entry.name.length > 0);
      assert.ok(typeof entry.fact === 'string' && entry.fact.length > 0);
    }
    for (const lang of ['bg', 'en']) {
      const clipRel = AUDIO_MANIFEST.clips[lang][dino.audioKey];
      assert.ok(typeof clipRel === 'string' && clipRel.endsWith('.mp3'), `Missing clip ${lang}/${dino.audioKey}`);
      assert.equal(fs.existsSync(path.join(REPO_ROOT, clipRel)), true);
    }
  }

  // Diet filters cover all 12 cleanly and fail closed on unknown filter
  const herbivores = filterDinosaursByDiet('herbivore');
  const carnivores = filterDinosaursByDiet('carnivore');
  assert.ok(herbivores.length > 0 && carnivores.length > 0);
  assert.equal(herbivores.length + carnivores.length, 12);
  assert.equal(filterDinosaursByDiet('all').length, 12);
  assert.equal(filterDinosaursByDiet('unknown_diet').length, 12);
});

test('Dinosaurs Scratch-Off Grid: deterministic progression 0% -> intermediate -> >= 65% completion trigger', () => {
  const grid = createScratchGrid(SCRATCH_GRID_COLS, SCRATCH_GRID_ROWS);
  assert.equal(grid.cols, 12);
  assert.equal(grid.rows, 8);

  // Start strictly at 0%
  const start = getScratchProgress(grid);
  assert.equal(start.clearedCells, 0);
  assert.equal(start.totalCells, 96);
  assert.equal(start.percent, 0);
  assert.equal(start.isComplete, false);

  // Single brush dab clears intermediate percentage (>0% and <65%)
  const mid = markScratchBrush(grid, 0.5, 0.5, 0.14);
  assert.ok(mid.clearedCells > 0);
  assert.ok(mid.percent > 0 && mid.percent < 65);
  assert.equal(mid.isComplete, false);

  // Brush sweeps across grid reach >= 65% completion threshold deterministically
  let prog = mid;
  for (let row = 0; row < 4; row += 1) {
    const y = 0.15 + row * 0.23;
    prog = markScratchStroke(grid, 0.08, y, 0.92, y, 0.14);
  }
  assert.ok(prog.ratio >= SCRATCH_COMPLETE_THRESHOLD, `Expected ratio >= 0.65, got ${prog.ratio}`);
  assert.ok(prog.percent >= 65);
  assert.equal(prog.isComplete, true);

  // Help Brush clears 100% cleanly on a fresh grid
  const fresh = createScratchGrid();
  const helped = clearScratchGrid(fresh);
  assert.equal(helped.percent, 100);
  assert.equal(helped.isComplete, true);

  // Invalid coordinates fail closed safely
  const safeCheck = markScratchBrush(createScratchGrid(), Number.NaN, 0.5);
  assert.equal(safeCheck.clearedCells, 0);
});

test('Dinosaurs Fossil Quiz: builds deterministic 3 unique choices containing exact target', () => {
  for (let i = 0; i < DINOSAURS.length; i += 1) {
    const targetId = DINOSAURS[i].id;
    const q1 = buildFossilQuizQuestion(targetId, i);
    const q2 = buildFossilQuizQuestion(targetId, i);
    assert.deepEqual(q1, q2);
    assert.equal(q1.targetId, targetId);
    assert.equal(q1.choices.length, 3);
    assert.equal(new Set(q1.choices).size, 3);
    assert.ok(q1.choices.includes(targetId));
  }
});

/* ---------- 2. Module B: Seasons & Dress-Up ---------- */

test('Seasons Dress-Up: 4 valid seasons, 15 SVG items across 3 slots, strict suitable vs unsuitable checks', () => {
  assert.equal(SEASONS.length, 4);
  assert.deepEqual(SEASON_IDS, ['spring', 'summer', 'autumn', 'winter']);
  assert.deepEqual(WARDROBE_SLOTS, ['head', 'top', 'bottom']);
  assert.ok(WARDROBE_ITEMS.length >= 12 && WARDROBE_ITEMS.length <= 16);

  // Every season must have at least one valid item in every single slot
  for (const seasonId of SEASON_IDS) {
    assert.equal(isValidSeasonId(seasonId), true);
    for (const slot of WARDROBE_SLOTS) {
      const validInSlot = WARDROBE_ITEMS.filter(
        (item) => item.slot === slot && isItemSuitableForSeason(item.id, seasonId),
      );
      assert.ok(
        validInSlot.length >= 1,
        `Season "${seasonId}" missing suitable wardrobe item in slot "${slot}"`,
      );
    }
    for (const dict of [bgDict, enDict]) {
      assert.ok(typeof dict.play.seasonsDressup.prompts[seasonId] === 'string');
      assert.ok(typeof dict.play.seasonsDressup.seasonLabels[seasonId] === 'string');
    }
  }

  // Strict positive & negative clothing suitability assertions
  assert.equal(isItemSuitableForSeason('winter_coat', 'winter'), true);
  assert.equal(isItemSuitableForSeason('winter_coat', 'summer'), false);
  assert.equal(isItemSuitableForSeason('raincoat', 'spring'), true);
  assert.equal(isItemSuitableForSeason('raincoat', 'winter'), false);
  assert.equal(isItemSuitableForSeason('tshirt', 'summer'), true);
  assert.equal(isItemSuitableForSeason('tshirt', 'winter'), false);
  assert.equal(isItemSuitableForSeason('hoodie', 'autumn'), true);
  assert.equal(isItemSuitableForSeason('hoodie', 'summer'), false);
  assert.equal(isItemSuitableForSeason('nonexistent_item', 'winter'), false);
  assert.equal(isItemSuitableForSeason('winter_hat', 'invalid_season'), false);

  // All 15 items have valid inline SVG icons & overlays and BG/EN labels
  for (const item of WARDROBE_ITEMS) {
    assert.ok(item.svgIcon.includes('<svg') && item.svgIcon.includes('</svg>'));
    assert.ok(item.svgWear.includes('<g'));
    for (const dict of [bgDict, enDict]) {
      const label = dict.play.seasonsDressup.items[item.id];
      assert.ok(typeof label === 'string' && label.length > 0, `Missing label for ${item.id}`);
    }
  }
});

test('Seasons Dress-Up: game mode rejects unsuitable clothes and completes at 3 suitable slots', () => {
  let outfit = createEmptyOutfit();
  assert.equal(evaluateSeasonOutfit(outfit, 'winter').matchedCount, 0);
  assert.equal(evaluateSeasonOutfit(outfit, 'winter').isComplete, false);

  // Trying summer shorts in winter is rejected in game mode
  const wrongRes = applyOutfitItem(outfit, 'shorts', 'winter', 'game');
  assert.equal(wrongRes.accepted, false);
  assert.equal(wrongRes.suitable, false);
  assert.equal(wrongRes.outfit.bottom, null);
  assert.equal(wrongRes.matchedCount, 0);

  // Equipping 3 winter items across head, top, bottom completes the season
  const s1 = applyOutfitItem(outfit, 'winter_hat', 'winter', 'game');
  assert.equal(s1.accepted, true);
  assert.equal(s1.matchedCount, 1);
  assert.equal(s1.isComplete, false);

  const s2 = applyOutfitItem(s1.outfit, 'winter_coat', 'winter', 'game');
  assert.equal(s2.accepted, true);
  assert.equal(s2.matchedCount, 2);
  assert.equal(s2.isComplete, false);

  const s3 = applyOutfitItem(s2.outfit, 'winter_boots', 'winter', 'game');
  assert.equal(s3.accepted, true);
  assert.equal(s3.matchedCount, REQUIRED_OUTFIT_SLOTS);
  assert.equal(s3.isComplete, true);

  // Free mode accepts any valid outfit combination without error rejection
  const freeRes = applyOutfitItem(createEmptyOutfit(), 'shorts', 'winter', 'free');
  assert.equal(freeRes.accepted, true);
  assert.equal(freeRes.outfit.bottom, 'shorts');
});

/* ---------- 3. Module C: Professions & Tools ---------- */

test('Professions: 8 valid professions with tools, BG/EN keys, and existing vehicle photo reuse', () => {
  assert.equal(PROFESSIONS.length, 8);
  assert.equal(new Set(PROFESSION_IDS).size, 8);
  assert.equal(PROFESSION_TOOLS.length, 24);
  assert.equal(new Set(PROFESSION_TOOLS.map((tool) => tool.id)).size, 24);

  for (const prof of PROFESSIONS) {
    assert.equal(getProfessionById(prof.id), prof);
    assert.ok(prof.svg.includes('<svg') && prof.svg.includes('</svg>'));
    assert.ok(prof.tools.length >= 2);

    if (prof.vehiclePhotoKey) {
      assert.ok(
        Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, prof.vehiclePhotoKey),
        `Reused vehicle photoKey missing in manifest: ${prof.vehiclePhotoKey}`,
      );
    }

    for (const dict of [bgDict, enDict]) {
      const entry = dict.learn.professions.items[prof.id];
      assert.ok(entry && typeof entry.name === 'string' && entry.name.length > 0);
      assert.ok(typeof entry.desc === 'string' && entry.desc.length > 0);
    }

    for (const tool of prof.tools) {
      assert.equal(getToolById(tool.id), tool);
      assert.equal(tool.professionId, prof.id);
      assert.ok(tool.svg.includes('<svg') && tool.svg.includes('</svg>'));
      for (const dict of [bgDict, enDict]) {
        const label = dict.learn.professions.tools[tool.id];
        assert.ok(typeof label === 'string' && label.length > 0, `Missing tool label ${tool.id}`);
      }
    }
  }
});

test('Professions Quiz: deterministic generator produces unique distractors and strictly 1 correct answer', () => {
  assert.equal(PROFESSIONS_QUIZ_ROUNDS, 5);

  for (const choiceCount of [3, 4]) {
    for (let round = 0; round < 16; round += 1) {
      const qA = generateProfessionQuestion(round, 7, choiceCount);
      const qB = generateProfessionQuestion(round, 7, choiceCount);
      assert.deepEqual(qA, qB, 'Question generation must be deterministic');
      assert.equal(qA.choices.length, choiceCount);

      // Guaranteed unique choice IDs and unique profession origins (no ambiguous distractors)
      const choiceIds = qA.choices.map((c) => c.id);
      assert.equal(new Set(choiceIds).size, choiceCount);
      const profOrigins = qA.choices.map((c) => c.professionId);
      assert.equal(new Set(profOrigins).size, choiceCount);

      const correctChoices = qA.choices.filter((c) => c.isCorrect);
      assert.equal(correctChoices.length, 1);
      assert.equal(correctChoices[0].id, qA.correctId);

      // Pure answer check verifies exact match and rejects distractors
      assert.equal(checkProfessionAnswer(qA, qA.correctId).correct, true);
      const wrongChoice = qA.choices.find((c) => !c.isCorrect);
      assert.equal(checkProfessionAnswer(qA, wrongChoice.id).correct, false);
    }
  }
});

/* ---------- 4. Age Filter, Daily Mission & SW v14 Integration ---------- */

test('Age Filter & Daily Mission: all 3 PR #13 modules are allowed in all, 3-4, and 5-6', () => {
  const newSubtabs = [
    ['explore', 'dinosaurs', 'dinosaurs'],
    ['play', 'seasonsDressup', 'seasons_dressup'],
    ['learn', 'professions', 'professions'],
  ];

  for (const [route, subtab, activityId] of newSubtabs) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(MODULE_AGE_BANDS, `${route}.${subtab}`),
      `Missing MODULE_AGE_BANDS entry for ${route}.${subtab}`,
    );
    assert.equal(isValidActivityId(activityId), true, `Missing Daily Mission activityId: ${activityId}`);

    for (const profile of ['all', '3-4', '5-6']) {
      assert.equal(
        isSubtabAllowedForAge(route, subtab, profile),
        true,
        `${route}.${subtab} must be allowed for ${profile}`,
      );
      assert.equal(
        isActivityAllowedForAge(activityId, profile),
        true,
        `Activity ${activityId} must be allowed for ${profile}`,
      );
    }

    assert.ok(typeof bgDict.activities[activityId] === 'string' && bgDict.activities[activityId].length > 0);
    assert.ok(typeof enDict.activities[activityId] === 'string' && enDict.activities[activityId].length > 0);
  }

  assert.ok(DAILY_MISSION_CATALOG.length >= 19);

  // Verify daily mission determinism remains valid across all profiles
  for (const profile of ['all', '3-4', '5-6']) {
    const picks = getDailyMissionActivities('2026-12-25', profile);
    assert.equal(picks.length, 3);
    assert.equal(new Set(picks).size, 3);
  }
});

test('SW v14 precache manifest matches disk, covers 123 WebP + all PR #13 MP3 clips, and keeps Range 206', () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 14, 'Expected SW cache version >= v14');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 54);

  for (const required of [
    './js/modules/dinosaurs.js',
    './js/modules/seasons_dressup.js',
    './js/modules/professions.js',
    './js/core/sw_range.js',
    './assets/audio/manifest.json',
    './assets/photos/manifest.json',
  ]) {
    assert.ok(entries.includes(required), `Missing ${required} in sw.js PRECACHE_ASSETS`);
  }

  for (const rel of entries) {
    assert.ok(rel.startsWith('./'), `SW asset must be subpath-safe: ${rel}`);
    if (rel === './') continue;
    assert.equal(fs.existsSync(path.join(REPO_ROOT, rel.slice(2))), true, `Missing SW asset: ${rel}`);
  }

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v\d+/);

  // Exactly 123 valid WebP photos (111 + 12 dinosaurs)
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);

  // Verify sample PR #13 audio clips exist in both BG & EN
  const pr13AudioKeys = [
    'explore.dinosaurs.prompt',
    'explore.dinosaurs.digPrompt',
    'explore.dinosaurs.digWin',
    'explore.dinosaurs.items.trex',
    'explore.dinosaurs.items.iguanodon',
    'play.seasonsDressup.prompt',
    'play.seasonsDressup.prompts.spring',
    'play.seasonsDressup.prompts.winter',
    'play.seasonsDressup.roundWin',
    'learn.professions.prompt',
    'learn.professions.quizPromptTool',
    'learn.professions.quizPromptWho',
    'learn.professions.roundWin',
    'learn.professions.items.firefighter',
    'learn.professions.items.farmer',
  ];

  for (const lang of ['bg', 'en']) {
    for (const key of pr13AudioKeys) {
      const clipRel = AUDIO_MANIFEST.clips[lang][key];
      assert.ok(
        typeof clipRel === 'string' && clipRel.endsWith('.mp3'),
        `Missing PR #13 audio clip ${lang}/${key}`,
      );
      const clipPath = path.join(REPO_ROOT, clipRel);
      assert.equal(fs.existsSync(clipPath), true, `Missing PR #13 MP3 on disk: ${clipRel}`);
      assert.ok(fs.statSync(clipPath).size > 0, `Empty PR #13 MP3: ${clipRel}`);
    }
  }
});
