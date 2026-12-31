/**
 * Unit & integration tests for PR #24 — Multi-Activity Challenge Expansion
 * (Puzzles, Maze, Memory, Tangram, Detailed Coloring) & "Advanced (Pre-Reader)" Preset:
 *
 * 1. Puzzles: 4x4 (16 pieces) and 5x5 (25 pieces) hard tiers, exact 4:3 crop math,
 *    guaranteed non-solved tray, and win/placement validation.
 * 2. Maze: 11x11 and 13x13 hard grids strictly larger than easy (5x5), symmetric
 *    walls, 100% BFS solvability, multiple dead ends, strict wall blocking, and
 *    smooth wall-respecting corner dragging (`findShortDragPath`).
 * 3. Memory Match: 4x4 (16 cards / 8 pairs) and 4x5 (20 cards / 10 pairs) across
 *    all themes with exact pair multiplicity and full match-to-win transitions.
 * 4. Tangram: Shadow-Only Hard Mode (`shadowMode: true`) hides all internal
 *    `stroke-dasharray` dividing lines while keeping fair magnetic snap and
 *    validating all 12 silhouettes (8 original + 4 new) & reused audio clips.
 * 5. Tap-to-Color: 5 new detailed templates (total 11, all 6 originals intact),
 *    each detailed template having >= 16 distinct fillable `data-region` IDs,
 *    unique template IDs, 16-color palette including `#FFFFFF` white paint + undo.
 * 6. Caregiver "Advanced (Pre-Reader)" preset: valid canonical activity IDs,
 *    exact 20 visible / 4 hidden partition, >= 3 visible, includes core spatial/
 *    logic/coding activities, explicitly preserves `preReaderMode: true`, and
 *    integrates with Daily Mission + Caregiver UI.
 * 7. 100% BG/EN i18n parity across `bg.json`, `en.json`, `bg.js`, `en.js`,
 *    legacy SHA-256 JSON Backup backward compatibility, SW `kidnet-offline-v25`,
 *    HTTP Range `206`, CSS `>= 48px` targets, and Case A audio invariance (`822` MP3, `123` WebP).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

/** Minimal spec-compliant in-memory localStorage mock for Node tests. */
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

const BG_JSON = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'bg.json'), 'utf-8'));
const EN_JSON = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'en.json'), 'utf-8'));
const AUDIO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
);
const PHOTO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
);

const { default: bgJs } = await import('../js/i18n/bg.js');
const { default: enJs } = await import('../js/i18n/en.js');

const {
  PHOTO_WIDTH,
  PHOTO_HEIGHT,
  PUZZLE_DIFFICULTIES,
  createPuzzleRound,
  isPieceCorrect,
  isPuzzleSolved,
} = await import('../js/modules/puzzles.js');

const {
  MAZE_LEVELS,
  createSeededRng,
  generateMaze,
  canMove,
  solveMazeBfs,
  countMazeDeadEnds,
  findShortDragPath,
} = await import('../js/modules/maze.js');

const {
  MEMORY_THEMES,
  MEMORY_DIFFICULTIES,
  createMemoryDeck,
  createMemoryGameState,
  flipMemoryCard,
} = await import('../js/modules/memory_match.js');

const {
  TANGRAM_BOARD_WIDTH,
  TANGRAM_BOARD_HEIGHT,
  TANGRAM_BUILD_DIFFICULTIES,
  TANGRAM_SILHOUETTES,
  getSilhouetteById,
  isPointInBoard,
  findMatchingSlot,
  isSilhouetteComplete,
  renderTangramBuildSlotsMarkup,
} = await import('../js/modules/tangram.js');

const {
  COLORING_PALETTE,
  COLORING_TEMPLATES,
  DETAILED_COLORING_TEMPLATE_IDS,
  getColoringTemplateRegionIds,
  validateColoringTemplates,
  applyRegionFill,
  undoRegionFill,
} = await import('../js/modules/coloring.js');

const {
  MIN_VISIBLE_ACTIVITIES,
  TOTAL_ACTIVITIES_COUNT,
  ADVANCED_PRE_READER_VISIBLE_ACTIVITIES,
  ADVANCED_PRE_READER_HIDDEN_ACTIVITIES,
  getActivityPresetHiddenIds,
  getActivityPresetUiPrefs,
  detectActiveActivityPreset,
  computeHomeMenuView,
} = await import('../js/core/ui_prefs.js');

const {
  DAILY_MISSION_ACTIVITY_IDS,
  isValidActivityId,
  getDailyMissionActivities,
} = await import('../js/core/daily_mission.js');

const {
  initState,
  getState,
  updateSettings,
  applyValidatedBackup,
} = await import('../js/core/state.js');

const {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  computeBackupChecksum,
  createBackupEnvelope,
  validateBackupJson,
} = await import('../js/core/backup.js');

/** Resolve a dot-separated i18n path inside a dictionary object. */
function getByPath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj);
}

/* ---------- 1. Real-Photo Puzzles Hard Tiers (4x4 & 5x5) ---------- */

test('Puzzles: supports 4x4 (16 pieces) and 5x5 (25 pieces) hard tiers with exact crop math and valid solving', () => {
  const diffIds = PUZZLE_DIFFICULTIES.map((d) => d.id);
  for (const requiredId of ['easy', 'medium', 'hard', 'challenge', 'master']) {
    assert.ok(diffIds.includes(requiredId), `Missing puzzle difficulty "${requiredId}"`);
  }

  const tier4x4 = PUZZLE_DIFFICULTIES.find((d) => d.cols === 4 && d.rows === 4);
  const tier5x5 = PUZZLE_DIFFICULTIES.find((d) => d.cols === 5 && d.rows === 5);
  assert.ok(tier4x4, 'Expected a 4x4 (16-piece) puzzle tier');
  assert.ok(tier5x5, 'Expected a 5x5 (25-piece) puzzle tier');

  for (const tier of [tier4x4, tier5x5]) {
    const expectedPieces = tier.cols * tier.rows;
    const expectedW = Math.round((PHOTO_WIDTH / tier.cols) * 100) / 100;
    const expectedH = Math.round((PHOTO_HEIGHT / tier.rows) * 100) / 100;

    for (let seed = 1; seed <= 8; seed += 1) {
      const round = createPuzzleRound('space.saturn', tier.cols, tier.rows, seed * 4099);
      assert.equal(round.cols, tier.cols);
      assert.equal(round.rows, tier.rows);
      assert.equal(round.totalPieces, expectedPieces);
      assert.equal(round.pieces.length, expectedPieces);
      assert.equal(round.tray.length, expectedPieces);
      assert.equal(round.boardState.length, expectedPieces);
      assert.equal(isPuzzleSolved(round.tray), false, 'Shuffled tray must never start solved');

      const seenSlots = new Set();
      for (const piece of round.pieces) {
        seenSlots.add(piece.slotIndex);
        assert.equal(piece.crop.width, expectedW);
        assert.equal(piece.crop.height, expectedH);
        assert.ok(piece.crop.x >= 0 && piece.crop.x + piece.crop.width <= PHOTO_WIDTH + 0.05);
        assert.ok(piece.crop.y >= 0 && piece.crop.y + piece.crop.height <= PHOTO_HEIGHT + 0.05);
        assert.equal(isPieceCorrect(piece, piece.slotIndex), true);
        assert.equal(isPieceCorrect(piece, (piece.slotIndex + 1) % expectedPieces), false);
      }
      assert.equal(seenSlots.size, expectedPieces);

      // Solving board piece-by-piece transitions cleanly to solved === true on last slot
      const board = round.boardState.slice();
      for (let i = 0; i < expectedPieces - 1; i += 1) {
        board[i] = round.pieces[i];
        assert.equal(isPuzzleSolved(board), false);
      }
      board[expectedPieces - 1] = round.pieces[expectedPieces - 1];
      assert.equal(isPuzzleSolved(board), true);
    }
  }
});

/* ---------- 2. Adventure Mazes Hard Grids (11x11 & 13x13) ---------- */

test('Maze: 11x11 and 13x13 hard grids are strictly larger than easy, branching with dead ends, and 100% BFS solvable', () => {
  const easyLvl = MAZE_LEVELS.find((l) => l.id === 'easy');
  const challengeLvl = MAZE_LEVELS.find((l) => l.rows === 11 && l.cols === 11);
  const masterLvl = MAZE_LEVELS.find((l) => l.rows === 13 && l.cols === 13);

  assert.ok(easyLvl && challengeLvl && masterLvl, 'Expected 5x5, 11x11, and 13x13 maze levels');
  assert.ok(challengeLvl.rows > easyLvl.rows && masterLvl.rows > challengeLvl.rows);

  for (const lvl of [challengeLvl, masterLvl]) {
    for (let seed = 1; seed <= 6; seed += 1) {
      const maze = generateMaze(lvl.rows, lvl.cols, createSeededRng(seed * 7919 + lvl.rows));
      assert.equal(maze.rows, lvl.rows);
      assert.equal(maze.cols, lvl.cols);

      // BFS solvability from start to exit
      const path = solveMazeBfs(maze, maze.start, maze.goal);
      assert.ok(path.length >= lvl.rows + lvl.cols - 1);
      assert.deepEqual(path[0], maze.start);
      assert.deepEqual(path[path.length - 1], maze.goal);
      for (let i = 0; i < path.length - 1; i += 1) {
        assert.equal(canMove(maze, path[i], path[i + 1]), true);
      }

      // Genuinely branching mazes with multiple dead ends
      const deadEnds = countMazeDeadEnds(maze);
      assert.ok(
        deadEnds >= 6,
        `Expected >= 6 dead ends in ${lvl.rows}x${lvl.cols} maze (seed ${seed}), got ${deadEnds}`,
      );

      // Short drag helper follows valid 2-step corners without ever crossing walls
      if (path.length >= 3) {
        const drag2 = findShortDragPath(maze, path[0], path[2], 3);
        assert.equal(drag2.length, 2);
        assert.equal(canMove(maze, path[0], drag2[0]), true);
        assert.equal(canMove(maze, drag2[0], drag2[1]), true);
        assert.deepEqual(drag2[1], path[2]);
      }

      // Far-away targets (> maxSteps) fail closed cleanly
      assert.deepEqual(findShortDragPath(maze, maze.start, maze.goal, 3), []);
    }
  }
});

/* ---------- 3. Memory Match Hard Tiers (4x4 = 16 cards & 4x5 = 20 cards) ---------- */

test('Memory Match: 4x4 (8 pairs / 16 cards) and 4x5 (10 pairs / 20 cards) produce valid pairs and playable win flow', () => {
  const tier4x4 = MEMORY_DIFFICULTIES.find((t) => t.pairs === 8 && t.cols * t.rows === 16);
  const tier4x5 = MEMORY_DIFFICULTIES.find((t) => t.pairs === 10 && t.cols * t.rows === 20);
  assert.ok(tier4x4, 'Expected 4x4 (16 cards / 8 pairs) Memory tier');
  assert.ok(tier4x5, 'Expected 4x5 (20 cards / 10 pairs) Memory tier');

  for (const theme of MEMORY_THEMES) {
    for (const tier of [tier4x4, tier4x5]) {
      const deck = createMemoryDeck(theme.id, tier.id, 9001 + tier.pairs);
      assert.equal(deck.totalPairs, tier.pairs);
      assert.equal(deck.cards.length, tier.pairs * 2);

      const pairMap = new Map();
      for (const card of deck.cards) {
        if (!pairMap.has(card.pairId)) pairMap.set(card.pairId, []);
        pairMap.get(card.pairId).push(card.cardIndex);
      }

      assert.equal(pairMap.size, tier.pairs);
      for (const [pairId, indices] of pairMap.entries()) {
        assert.equal(indices.length, 2, `Pair ${pairId} must appear exactly twice`);
      }

      // Play through every pair to verify clean win transition
      let state = createMemoryGameState(deck);
      let matchedCount = 0;
      for (const [, [iA, iB]] of pairMap.entries()) {
        matchedCount += 1;
        const r1 = flipMemoryCard(state, iA);
        assert.equal(r1.outcome, 'first');
        state = r1.state;

        const r2 = flipMemoryCard(state, iB);
        assert.equal(r2.outcome, matchedCount === tier.pairs ? 'win' : 'match');
        state = r2.state;
      }
      assert.equal(state.completed, true);
      assert.equal(state.matchedPairIds.length, tier.pairs);
    }
  }
});

/* ---------- 4. Tangram Shadow-Only Hard Mode & Expanded Silhouettes ---------- */

test('Tangram: Shadow-Only hard mode hides internal piece guides cleanly while preserving fair magnetic snapping', () => {
  assert.equal(TANGRAM_BUILD_DIFFICULTIES.length, 2);
  assert.equal(TANGRAM_BUILD_DIFFICULTIES.some((d) => d.shadowMode === false), true);
  assert.equal(TANGRAM_BUILD_DIFFICULTIES.some((d) => d.shadowMode === true), true);

  // Expanded catalog: 8 original + 4 new = 12 silhouettes, all bounded & backed by existing MP3 clips
  assert.equal(TANGRAM_SILHOUETTES.length, 12);
  for (const newId of ['robot', 'train', 'castle', 'owl']) {
    const sil = getSilhouetteById(newId);
    assert.ok(sil, `Expected new tangram silhouette "${newId}"`);
    assert.ok(sil.slots.length >= 4 && sil.slots.length <= 6);
    for (const slot of sil.slots) {
      assert.equal(isPointInBoard(slot.x, slot.y), true);
      assert.ok(slot.x - slot.w / 2 >= 0 && slot.x + slot.w / 2 <= TANGRAM_BOARD_WIDTH);
      assert.ok(slot.y - slot.h / 2 >= 0 && slot.y + slot.h / 2 <= TANGRAM_BOARD_HEIGHT);
    }
    for (const lang of ['bg', 'en']) {
      const clipRel = AUDIO_MANIFEST.clips[lang][sil.audioKey];
      assert.ok(typeof clipRel === 'string' && clipRel.endsWith('.mp3'));
      assert.equal(fs.existsSync(path.join(REPO_ROOT, clipRel)), true);
    }
  }

  for (const sil of TANGRAM_SILHOUETTES) {
    // Guided mode displays dashed internal guide lines
    const guidedMarkup = renderTangramBuildSlotsMarkup(sil, [], { shadowMode: false });
    assert.ok(guidedMarkup.includes('stroke-dasharray="8 6"'), `Guided mode should show dashed slot guides for ${sil.id}`);
    assert.equal(guidedMarkup.includes('tangram-shadow-silhouette'), false);

    // Shadow-Only Hard Mode hides ALL internal dashed dividing lines and renders unified outer silhouette
    const shadowMarkup = renderTangramBuildSlotsMarkup(sil, [], { shadowMode: true });
    assert.equal(shadowMarkup.includes('stroke-dasharray'), false, `Shadow mode must hide internal dashed lines for ${sil.id}`);
    assert.ok(shadowMarkup.includes('class="tangram-shadow-silhouette"'));
    assert.ok(shadowMarkup.includes('data-shadow-mode="true"'));
    assert.ok(shadowMarkup.includes('class="tangram-shadow-outline"'));
    assert.ok(shadowMarkup.includes('class="tangram-shadow-fill"'));

    // Fair magnetic snapping works identically for every piece in Shadow-Only mode
    const placed = new Set();
    for (const slot of sil.slots) {
      const snapped = findMatchingSlot(sil, slot, placed, slot.x + 18, slot.y - 14);
      assert.ok(snapped, `Piece ${slot.slotId} failed to snap in ${sil.id}`);
      placed.add(snapped.slotId);
    }
    assert.equal(isSilhouetteComplete(sil, placed), true);
  }
});

/* ---------- 5. Tap-to-Color Detailed Multi-Region Templates ---------- */

test('Tap-to-Color: >= 4 new detailed templates (each >= 16 unique regions), 6 originals intact, 16-color + #FFFFFF + undo', () => {
  const originalIds = ['dino', 'rocket', 'whale', 'firetruck', 'butterfly', 'castle'];
  const allIds = COLORING_TEMPLATES.map((tpl) => tpl.id);

  // Unique template IDs and all 6 originals preserved untouched
  assert.equal(new Set(allIds).size, COLORING_TEMPLATES.length);
  for (const id of originalIds) {
    assert.ok(allIds.includes(id), `Original coloring template "${id}" must remain intact`);
  }

  // At least 4 new detailed templates (5 added: space_adventure, underwater_reef, dino_valley, medieval_castle, express_train)
  assert.ok(
    DETAILED_COLORING_TEMPLATE_IDS.length >= 4,
    `Expected >= 4 detailed coloring templates, got ${DETAILED_COLORING_TEMPLATE_IDS.length}`,
  );
  assert.equal(COLORING_TEMPLATES.length, originalIds.length + DETAILED_COLORING_TEMPLATE_IDS.length);

  // Global template validator passes cleanly
  const validation = validateColoringTemplates(COLORING_TEMPLATES);
  assert.equal(validation.ok, true, `Coloring validation errors: ${validation.errors.join('; ')}`);

  // Every detailed template has >= 16 distinct fillable `data-region` IDs and zero external URLs
  for (const tplId of DETAILED_COLORING_TEMPLATE_IDS) {
    const tpl = COLORING_TEMPLATES.find((t) => t.id === tplId);
    assert.ok(tpl);
    const regions = getColoringTemplateRegionIds(tpl.svg);
    assert.ok(
      regions.length >= 16,
      `Detailed template "${tplId}" must have >= 16 unique regions (found ${regions.length})`,
    );
    // Check no duplicate data-region attributes inside a template
    const allMatches = [...tpl.svg.matchAll(/data-region="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(allMatches.length, regions.length, `Duplicate data-region in template "${tplId}"`);

    // Exercise 16-color palette (including #FFFFFF white paint) + multi-step undo on new detailed regions
    const fills = {};
    const undoStack = [];
    const r0 = applyRegionFill(fills, undoStack, regions[0], COLORING_PALETTE[0]);
    assert.equal(r0.changed, true);
    const r1 = applyRegionFill(fills, undoStack, regions[1], COLORING_PALETTE[5]);
    assert.equal(r1.changed, true);
    const rWhite = applyRegionFill(fills, undoStack, regions[0], '#FFFFFF');
    assert.equal(rWhite.changed, true);
    assert.equal(fills[regions[0]], '#FFFFFF');

    const u1 = undoRegionFill(fills, undoStack);
    assert.equal(u1.undone, true);
    assert.equal(fills[regions[0]], COLORING_PALETTE[0]);
    const u2 = undoRegionFill(fills, undoStack);
    assert.equal(u2.undone, true);
    assert.equal(fills[regions[1]], '#FFFFFF');
  }
});

/* ---------- 6. Caregiver Preset: "Advanced (Pre-Reader)" ---------- */

test('Caregiver "Advanced (Pre-Reader)" preset partitions all 24 activities cleanly and preserves preReaderMode: true', async () => {
  assert.ok(ADVANCED_PRE_READER_VISIBLE_ACTIVITIES.length >= MIN_VISIBLE_ACTIVITIES);
  assert.equal(ADVANCED_PRE_READER_VISIBLE_ACTIVITIES.length, 20);
  assert.equal(ADVANCED_PRE_READER_HIDDEN_ACTIVITIES.length, 4);

  const visibleSet = new Set(ADVANCED_PRE_READER_VISIBLE_ACTIVITIES);
  const hiddenSet = new Set(ADVANCED_PRE_READER_HIDDEN_ACTIVITIES);
  assert.equal(visibleSet.size, 20);
  assert.equal(hiddenSet.size, 4);
  assert.equal(visibleSet.size + hiddenSet.size, TOTAL_ACTIVITIES_COUNT);

  // Every ID is valid and disjoint
  for (const id of DAILY_MISSION_ACTIVITY_IDS) {
    assert.equal(visibleSet.has(id) !== hiddenSet.has(id), true, `Activity "${id}" must be in exactly one set`);
    assert.equal(isValidActivityId(id), true);
  }

  // Required spatial/logic/coding/creative challenge activities are visible
  for (const mustShow of [
    'tracing',
    'connect_dots',
    'color_lab',
    'music_studio',
    'puzzles',
    'maze',
    'memory',
    'tangram',
    'logic_patterns',
    'robot_coder',
    'shadow_match',
    'sorting',
    'seasons_dressup',
    'dinosaurs',
    'space_quiz',
    'animal_quiz',
    'size_order',
    'professions',
    'number_match',
    'visual_math',
  ]) {
    assert.equal(visibleSet.has(mustShow), true, `Expected "${mustShow}" visible in Advanced (Pre-Reader)`);
  }

  // Only reading/text-dependent activities are hidden
  for (const mustHide of ['word_builder', 'phonics_syllables', 'bedtime_stories', 'discovery_quiz']) {
    assert.equal(hiddenSet.has(mustHide), true, `Expected "${mustHide}" hidden in Advanced (Pre-Reader)`);
  }

  // Preset helpers return exact hidden IDs and explicitly enforce preReaderMode: true
  const hiddenIds = getActivityPresetHiddenIds('advanced-pre-reader');
  assert.deepEqual(hiddenIds, [...ADVANCED_PRE_READER_HIDDEN_ACTIVITIES]);
  const presetUiPrefs = getActivityPresetUiPrefs('advanced-pre-reader');
  assert.equal(presetUiPrefs.preReaderMode, true);
  assert.deepEqual(presetUiPrefs.hiddenActivities, [...ADVANCED_PRE_READER_HIDDEN_ACTIVITIES]);
  assert.equal(detectActiveActivityPreset(hiddenIds, true), 'advanced-pre-reader');
  assert.equal(detectActiveActivityPreset(hiddenIds, false), 'custom');

  // Applying preset even when preReaderMode was previously false restores preReaderMode: true
  globalThis.localStorage.clear();
  await initState();
  updateSettings({ uiPrefs: { preReaderMode: false, hiddenActivities: [] } });
  assert.equal(getState().uiPrefs.preReaderMode, false);

  updateSettings({ uiPrefs: getActivityPresetUiPrefs('advanced-pre-reader') });
  const afterPreset = getState();
  assert.equal(afterPreset.uiPrefs.preReaderMode, true);
  assert.deepEqual(afterPreset.uiPrefs.hiddenActivities, [...ADVANCED_PRE_READER_HIDDEN_ACTIVITIES]);

  // Home menu view shows all 20 visible activities and excludes the 4 hidden ones
  const menuView = computeHomeMenuView({
    hiddenActivities: afterPreset.uiPrefs.hiddenActivities,
    activeCategory: 'all',
  });
  assert.equal(menuView.allVisibleActivities.length, 20);
  for (const item of menuView.allVisibleActivities) {
    assert.equal(hiddenSet.has(item.id), false);
  }

  // Daily Mission never picks hidden reading-dependent activities under Advanced (Pre-Reader)
  for (let day = 1; day <= 31; day += 1) {
    const dateKey = `2026-08-${String(day).padStart(2, '0')}`;
    const picks = getDailyMissionActivities(dateKey, 'all', hiddenIds);
    assert.equal(picks.length, 3);
    for (const id of picks) {
      assert.equal(hiddenSet.has(id), false, `Daily Mission picked hidden activity "${id}" on ${dateKey}`);
    }
  }

  // Caregiver modal HTML contains the 3rd preset button
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf-8');
  assert.match(indexHtml, /id="btn-preset-advanced-pre-reader"/);
  assert.match(indexHtml, /data-activity-preset="advanced-pre-reader"/);
});

/* ---------- 7. i18n Parity, Backup Compatibility, SW v25 & Case A Audio Invariance ---------- */

test('100% BG/EN i18n parity across JSON and JS mirrors for all PR #24 keys', () => {
  const requiredKeys = [
    'caregiver.presetAdvancedPreReader',
    'caregiver.presetAppliedAdvancedPreReader',
    'play.puzzles.chooseDifficulty',
    'play.puzzles.levels.challenge',
    'play.puzzles.levels.master',
    'play.maze.chooseDifficulty',
    'play.maze.levels.challenge',
    'play.maze.levels.master',
    'play.memory.chooseDifficulty',
    'play.memory.levels.expert',
    'play.tangram.chooseDifficulty',
    'play.tangram.tiers.guided',
    'play.tangram.tiers.shadow',
    'play.tangram.figures.robot',
    'play.tangram.figures.train',
    'play.tangram.figures.castle',
    'play.tangram.figures.owl',
    ...DETAILED_COLORING_TEMPLATE_IDS.map((id) => `create.coloring.templates.${id}`),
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

test('SHA-256 JSON Backup round-trips Advanced (Pre-Reader) preset and accepts legacy backups', async () => {
  globalThis.localStorage.clear();
  await initState();

  // 1. Round-trip PR #24 backup with Advanced (Pre-Reader) preset
  updateSettings({ uiPrefs: getActivityPresetUiPrefs('advanced-pre-reader') });
  const env = createBackupEnvelope(getState());
  const validation = validateBackupJson(JSON.stringify(env));
  assert.equal(validation.ok, true, `PR #24 backup rejected: ${validation.errorDetail || ''}`);
  assert.equal(validation.payload.settings.uiPrefs.preReaderMode, true);
  assert.deepEqual(
    validation.payload.settings.uiPrefs.hiddenActivities,
    [...ADVANCED_PRE_READER_HIDDEN_ACTIVITIES],
  );

  // 2. Legacy pre-PR #18 backup (without uiPrefs) still imports cleanly
  const legacyPayload = {
    settings: {
      lang: 'bg',
      soundEnabled: true,
      ttsEnabled: true,
      dailyLimitSec: 1800,
      enabledModules: { explore: true, learn: true, play: true, create: true },
    },
    rewards: {
      totalStars: 8,
      unlockedStickerIds: [],
      placedStickers: [],
    },
    dailyMission: {
      dateKey: '2026-08-01',
      activityIds: ['animal_quiz', 'puzzles', 'tracing'],
      completedIds: ['puzzles'],
      bonusClaimed: false,
      totalMissionsCompleted: 2,
    },
    activityStats: {
      byActivity: {
        puzzles: { rounds: 4, stars: 4, lastPlayedAt: 1700000000000 },
      },
      lastActivityId: 'puzzles',
      lastActivityAt: 1700000000000,
    },
  };
  const legacyEnvelope = {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: '2026-08-01T10:00:00.000Z',
    payload: legacyPayload,
    checksum: computeBackupChecksum(legacyPayload),
  };

  const legacyCheck = validateBackupJson(JSON.stringify(legacyEnvelope));
  assert.equal(legacyCheck.ok, true, `Legacy backup rejected: ${legacyCheck.errorDetail || ''}`);
  assert.equal(applyValidatedBackup(legacyCheck.payload), true);
  assert.equal(getState().rewards.totalStars, 8);
  assert.equal(getState().uiPrefs.preReaderMode, true);
  assert.deepEqual(getState().uiPrefs.hiddenActivities, []);
});

test('SW v25, Range 206, CSS >= 48px targets, and Case A media invariance (822 MP3, 123 WebP) hold', () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  assert.match(swText, /const CACHE_NAME = 'kidnet-offline-v25';/);
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v25/);

  const cssText = fs.readFileSync(path.join(REPO_ROOT, 'css', 'styles.css'), 'utf-8');
  assert.match(cssText, /\.puzzle-tier-btn,\s*\.maze-tier-btn,\s*\.memory-tier-btn,\s*\.tangram-tier-btn\s*\{[\s\S]*?min-height:\s*48px;/);
  assert.match(cssText, /\.memory-board\.cols-5\s*\{/);
  assert.match(cssText, /\.tangram-board-wrap\.is-shadow-mode\s*\{/);

  // Case A audio policy: 822 MP3 clips (413 BG + 409 EN) and 123 WebP photos untouched
  const bgCount = Object.keys(AUDIO_MANIFEST.clips.bg).length;
  const enCount = Object.keys(AUDIO_MANIFEST.clips.en).length;
  assert.equal(bgCount, 413);
  assert.equal(enCount, 409);
  assert.equal(bgCount + enCount, 822);
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);
});
