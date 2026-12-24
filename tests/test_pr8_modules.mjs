/**
 * Unit tests for PR 8: Real-Photo Puzzles, Stylus Tracing Studio, and
 * Cross-App Offline Sticker Album (state rewards + fail-closed recovery).
 */

import test from 'node:test';
import assert from 'node:assert/strict';

const STORAGE_KEY = 'kidnet_state_v1';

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

const {
  createPuzzleRound,
  isPieceCorrect,
  isPuzzleSolved,
  PHOTO_WIDTH,
  PHOTO_HEIGHT,
} = await import('../js/modules/puzzles.js');

const {
  TRACING_TEMPLATES,
  sampleTemplateCheckpoints,
  evaluateTracingProgress,
  getTemplatesForPack,
} = await import('../js/modules/tracing.js');

const {
  STICKER_PAGES,
  STICKER_CATALOG,
  STICKER_IDS,
  getStarsRemainingForSticker,
} = await import('../js/modules/stickers.js');

const {
  initState,
  getState,
  tickActiveSecond,
  changePin,
  verifyPin,
  awardActivityStar,
  placeSticker,
  clearPageStickers,
  resetStickerAlbum,
} = await import('../js/core/state.js');

/* ---------- 1. Real-Photo Puzzles Tests ---------- */

test('createPuzzleRound builds exact 2x2, 3x2, and 3x3 grids with valid 4:3 crops and non-solved tray', () => {
  const configs = [
    { cols: 2, rows: 2, expected: 4, photoKey: 'animals.lion' },
    { cols: 3, rows: 2, expected: 6, photoKey: 'space.saturn' },
    { cols: 3, rows: 3, expected: 9, photoKey: 'vehicles.fire_truck' },
  ];

  for (const cfg of configs) {
    for (let seed = 1; seed <= 12; seed += 1) {
      const round = createPuzzleRound(cfg.photoKey, cfg.cols, cfg.rows, seed * 31337);
      assert.equal(round.photoKey, cfg.photoKey);
      assert.equal(round.cols, cfg.cols);
      assert.equal(round.rows, cfg.rows);
      assert.equal(round.totalPieces, cfg.expected);
      assert.equal(round.pieces.length, cfg.expected);
      assert.equal(round.tray.length, cfg.expected);
      assert.equal(round.boardState.length, cfg.expected);

      // Verify exact crop coordinates cover the 640x480 image cleanly
      const expectedW = Math.round((PHOTO_WIDTH / cfg.cols) * 100) / 100;
      const expectedH = Math.round((PHOTO_HEIGHT / cfg.rows) * 100) / 100;
      const seenSlots = new Set();

      for (const piece of round.pieces) {
        seenSlots.add(piece.slotIndex);
        assert.equal(piece.crop.width, expectedW);
        assert.equal(piece.crop.height, expectedH);
        assert.ok(piece.crop.x >= 0 && piece.crop.x + piece.crop.width <= PHOTO_WIDTH + 0.05);
        assert.ok(piece.crop.y >= 0 && piece.crop.y + piece.crop.height <= PHOTO_HEIGHT + 0.05);
        assert.equal(isPieceCorrect(piece, piece.slotIndex), true);
        assert.equal(isPieceCorrect(piece, (piece.slotIndex + 1) % cfg.expected), false);
      }
      assert.equal(seenSlots.size, cfg.expected);

      // Tray shuffle must NEVER start already solved
      assert.equal(isPuzzleSolved(round.tray), false);
      assert.equal(isPuzzleSolved(round.boardState), false);
    }
  }
});

test('isPuzzleSolved returns true only when every slot holds its exact matching piece', () => {
  const round = createPuzzleRound('nature_wonders.rainbow', 3, 2, 42);
  const board = round.boardState.slice();

  for (let i = 0; i < round.pieces.length - 1; i += 1) {
    board[i] = round.pieces[i];
    assert.equal(isPuzzleSolved(board), false);
  }

  // Wrong piece in last slot must still be false
  board[round.pieces.length - 1] = round.pieces[0];
  assert.equal(isPuzzleSolved(board), false);

  // Correct piece completes puzzle
  board[round.pieces.length - 1] = round.pieces[round.pieces.length - 1];
  assert.equal(isPuzzleSolved(board), true);
});

/* ---------- 2. Stylus Tracing Studio Tests ---------- */

test('TRACING_TEMPLATES provides complete counts for lines, shapes, 1-10, 30 BG, and 26 EN letters', () => {
  assert.equal(TRACING_TEMPLATES.lines.length, 6);
  assert.equal(TRACING_TEMPLATES.shapes.length, 5);
  assert.equal(TRACING_TEMPLATES.numbers.length, 10);
  assert.equal(TRACING_TEMPLATES.lettersBg.length, 30);
  assert.equal(TRACING_TEMPLATES.lettersEn.length, 26);

  assert.equal(getTemplatesForPack('letters', 'bg').length, 30);
  assert.equal(getTemplatesForPack('letters', 'en').length, 26);

  const bgLetters = TRACING_TEMPLATES.lettersBg.map((l) => l.label).join('');
  assert.equal(bgLetters, 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЬЮЯ');

  const enLetters = TRACING_TEMPLATES.lettersEn.map((l) => l.label).join('');
  assert.equal(enLetters, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');

  const allTemplates = [
    ...TRACING_TEMPLATES.lines,
    ...TRACING_TEMPLATES.shapes,
    ...TRACING_TEMPLATES.numbers,
    ...TRACING_TEMPLATES.lettersBg,
    ...TRACING_TEMPLATES.lettersEn,
  ];

  for (const tpl of allTemplates) {
    assert.ok(Array.isArray(tpl.strokes) && tpl.strokes.length >= 1, `Missing strokes for ${tpl.id}`);
    for (const stroke of tpl.strokes) {
      assert.ok(stroke.length >= 2, `Stroke too short in ${tpl.id}`);
      for (const [x, y] of stroke) {
        assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1, `Out-of-bounds point in ${tpl.id}: [${x},${y}]`);
      }
    }
  }
});

test('evaluateTracingProgress scores empty/off-path < 0.2 and accurate guide traces >= 0.8', () => {
  const sampleTemplates = [
    TRACING_TEMPLATES.lines[0],
    TRACING_TEMPLATES.lines[3],
    TRACING_TEMPLATES.shapes[0],
    TRACING_TEMPLATES.shapes[3],
    TRACING_TEMPLATES.numbers[9],
    TRACING_TEMPLATES.lettersBg[0],
    TRACING_TEMPLATES.lettersBg[29],
    TRACING_TEMPLATES.lettersEn[0],
    TRACING_TEMPLATES.lettersEn[25],
  ];

  for (const tpl of sampleTemplates) {
    // Empty trace
    const emptyRes = evaluateTracingProgress([], tpl);
    assert.equal(emptyRes.coverage, 0);
    assert.equal(emptyRes.completed, false);

    // Off-path trace clustered in top-left corner far from guide
    const offPath = [
      { x: 0.01, y: 0.01 },
      { x: 0.02, y: 0.02 },
      { x: 0.01, y: 0.03 },
    ];
    const offRes = evaluateTracingProgress(offPath, tpl);
    assert.ok(offRes.coverage < 0.2, `Expected off-path < 0.2 for ${tpl.id}, got ${offRes.coverage}`);
    assert.equal(offRes.completed, false);

    // Accurate preschool trace with slight realistic hand jitter (+/- 0.03)
    const checkpoints = sampleTemplateCheckpoints(tpl);
    const traced = checkpoints.map((cp, idx) => ({
      x: cp.x + (idx % 2 === 0 ? 0.02 : -0.02),
      y: cp.y + (idx % 3 === 0 ? -0.02 : 0.015),
    }));
    const goodRes = evaluateTracingProgress(traced, tpl);
    assert.ok(goodRes.coverage >= 0.8, `Expected accurate trace >= 0.8 for ${tpl.id}, got ${goodRes.coverage}`);
    assert.equal(goodRes.completed, true);
  }
});

/* ---------- 3. Sticker Album & Fail-Closed Rewards Tests ---------- */

test('STICKER_CATALOG has strictly 36 unique stickers across 4 pages (9x4) with valid inline SVGs', () => {
  assert.equal(STICKER_PAGES.length, 4);
  assert.equal(STICKER_CATALOG.length, 36);
  assert.equal(new Set(STICKER_IDS).size, 36);

  for (const page of STICKER_PAGES) {
    const pageItems = STICKER_CATALOG.filter((s) => s.pageId === page.id);
    assert.equal(pageItems.length, 9, `Expected 9 stickers on page ${page.id}`);
  }

  for (const sticker of STICKER_CATALOG) {
    assert.ok(typeof sticker.svg === 'string' && sticker.svg.includes('<svg') && sticker.svg.includes('</svg>'));
    assert.ok(!/https?:\/\//i.test(sticker.svg), `External URL forbidden in sticker ${sticker.id}`);
  }
});

test('awardActivityStar unlocks deterministically every 2 stars without duplicates and supports placement/reset', async () => {
  globalThis.localStorage.clear();
  await initState();

  assert.equal(getState().rewards.totalStars, 0);
  assert.equal(getState().rewards.unlockedStickerIds.length, 0);

  // 1st star -> 0 unlocks yet
  const r1 = awardActivityStar('puzzles', 1);
  assert.equal(r1.totalStars, 1);
  assert.deepEqual(r1.newlyUnlocked, []);
  assert.equal(getStarsRemainingForSticker(STICKER_IDS[0], 1), 1);

  // 2nd star -> unlocks 1st sticker deterministically
  const r2 = awardActivityStar('tracing', 1);
  assert.equal(r2.totalStars, 2);
  assert.deepEqual(r2.newlyUnlocked, [STICKER_IDS[0]]);

  // 4th star -> unlocks 2nd sticker
  awardActivityStar('maze', 1);
  const r4 = awardActivityStar('memory', 1);
  assert.equal(r4.totalStars, 4);
  assert.deepEqual(r4.newlyUnlocked, [STICKER_IDS[1]]);

  // Placement works only for unlocked stickers
  assert.equal(placeSticker(STICKER_IDS[0], 'space', 40, 50, 1), true);
  assert.equal(placeSticker(STICKER_IDS[10], 'animals', 40, 50, 1), false);
  assert.equal(getState().rewards.placedStickers.length, 1);

  clearPageStickers('space');
  assert.equal(getState().rewards.placedStickers.length, 0);

  // Earning enough stars unlocks all 36 without ever duplicating
  for (let i = 0; i < 40; i += 1) {
    awardActivityStar('space_quiz', 2);
  }
  const fullRewards = getState().rewards;
  assert.equal(fullRewards.unlockedStickerIds.length, 36);
  assert.equal(new Set(fullRewards.unlockedStickerIds).size, 36);

  // Resetting album clears stars/stickers without touching timer or PIN
  await changePin('5678');
  tickActiveSecond();
  resetStickerAlbum();
  const afterReset = getState();
  assert.equal(afterReset.rewards.totalStars, 0);
  assert.equal(afterReset.rewards.unlockedStickerIds.length, 0);
  assert.equal(afterReset.usedSec, 1);
  assert.equal((await verifyPin('5678')).ok, true);
});

test('corrupted persisted rewards JSON fails closed to safe defaults without breaking timer or PIN', async () => {
  globalThis.localStorage.clear();
  await initState();
  await changePin('4321');
  tickActiveSecond();
  tickActiveSecond();

  const corruptedRewardsPayloads = [
    'not-an-object',
    null,
    ['bad'],
    { totalStars: -99, unlockedStickerIds: 'corrupt', placedStickers: 'corrupt' },
    {
      totalStars: 'NaN',
      unlockedStickerIds: ['not_a_real_sticker', 123, STICKER_IDS[0], STICKER_IDS[0]],
      placedStickers: [{ id: 'fake', pageId: 'bad', x: 'NaN', y: 50, scale: 1 }],
    },
  ];

  for (const badRewards of corruptedRewardsPayloads) {
    const raw = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY));
    raw.rewards = badRewards;
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));

    const recovered = await initState();
    // Timer and custom PIN must survive untouched!
    assert.equal(recovered.usedSec, 2);
    assert.equal(recovered.pin.isDefaultPin, false);
    assert.equal((await verifyPin('4321')).ok, true);

    // Rewards must be strictly valid & fail-closed
    assert.ok(Number.isInteger(recovered.rewards.totalStars) && recovered.rewards.totalStars >= 0);
    assert.ok(Array.isArray(recovered.rewards.unlockedStickerIds));
    assert.ok(Array.isArray(recovered.rewards.placedStickers));
    assert.equal(
      new Set(recovered.rewards.unlockedStickerIds).size,
      recovered.rewards.unlockedStickerIds.length,
    );
    for (const id of recovered.rewards.unlockedStickerIds) {
      assert.ok(STICKER_IDS.includes(id));
    }
    assert.equal(recovered.rewards.placedStickers.length, 0);
  }
});
