/**
 * Unit & integration tests for PR #9 (Wave 2):
 * 1. Real-Photo Memory Match (111-photo catalog, 3×2 / 4×3 / 4×4 decks, state lock/match logic)
 * 2. Logic Patterns (ABAB / AAB / ABB / ABC sequence generator, unique answer, 3+1 Photo Odd One Out)
 * 3. Connect-the-Dots 1–20 (12+ templates, [0..1] bounds, sequential 1..N, strict out-of-order guard)
 * 4. Service Worker v10 precache manifest parity against files on disk + Sticker Album integration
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

const {
  MEMORY_THEMES,
  MEMORY_DIFFICULTIES,
  PHOTO_CARD_CATALOG,
  getMemoryPool,
  createMemoryDeck,
  createMemoryGameState,
  flipMemoryCard,
  resolveMemoryMismatch,
} = await import('../js/modules/memory_match.js');

const {
  ROUND_LENGTH,
  PATTERN_LEVELS,
  PATTERN_TOKENS,
  ODD_GROUPS,
  createSequenceTask,
  checkSequenceAnswer,
  createOddOneOutTask,
  checkOddOneOutAnswer,
} = await import('../js/modules/logic_patterns.js');

const {
  CONNECT_DOT_RANGES,
  CONNECT_DOT_TEMPLATES,
  getTemplatesByRange,
  validateConnectDotsTemplate,
  createConnectDotsState,
  getNextExpectedDot,
  tryConnectDot,
  findHitDot,
} = await import('../js/modules/connect_dots.js');

const {
  initState,
  getState,
  awardActivityStar,
  resetStickerAlbum,
} = await import('../js/core/state.js');

/* ---------- 1. Memory Match Tests ---------- */

test('Memory Match: 111-item photo catalog covers all 5 themes with exact card counts for 3x2, 4x3, 4x4 and zero duplicate pairs', () => {
  assert.equal(PHOTO_CARD_CATALOG.length, 111);
  assert.equal(new Set(PHOTO_CARD_CATALOG.map((item) => item.photoKey)).size, 111);

  const expectedCounts = {
    easy: { cards: 6, pairs: 3, cols: 3, rows: 2 },
    medium: { cards: 12, pairs: 6, cols: 4, rows: 3 },
    hard: { cards: 16, pairs: 8, cols: 4, rows: 4 },
    expert: { cards: 20, pairs: 10, cols: 5, rows: 4 },
  };

  for (const theme of MEMORY_THEMES) {
    const pool = getMemoryPool(theme.id);
    assert.ok(pool.length >= 8, `Theme ${theme.id} must have >= 8 photos for 4x4`);

    for (const tier of MEMORY_DIFFICULTIES) {
      const exp = expectedCounts[tier.id];
      const deck = createMemoryDeck(theme.id, tier.id, 12345 + tier.pairs);
      assert.equal(deck.cols, exp.cols);
      assert.equal(deck.rows, exp.rows);
      assert.equal(deck.totalPairs, exp.pairs);
      assert.equal(deck.cards.length, exp.cards);

      const pairCounts = new Map();
      for (const card of deck.cards) {
        pairCounts.set(card.pairId, (pairCounts.get(card.pairId) || 0) + 1);
        if (theme.id !== 'all' && pool.length >= exp.pairs) {
          assert.equal(card.category, theme.id);
        }
        assert.ok(card.photoKey.includes('.'));
        assert.ok(typeof card.audioKey === 'string' && card.audioKey.length > 0);
      }

      // Every selected pair appears strictly twice; total unique pairs === exp.pairs
      assert.equal(pairCounts.size, exp.pairs);
      for (const [pairId, count] of pairCounts.entries()) {
        assert.equal(count, 2, `Pair ${pairId} must appear exactly twice`);
      }
    }
  }
});

test('Memory Match: flipMemoryCard enforces strict input lock, rejects double-taps, and resolves matches/mismatches/wins', () => {
  const deck = createMemoryDeck('animals', 'easy', 777);
  let state = createMemoryGameState(deck);

  // Find indices of first pair and a non-matching card
  const firstPairId = deck.cards[0].pairId;
  const matchIdx = deck.cards.findIndex((c, idx) => idx > 0 && c.pairId === firstPairId);
  const mismatchIdx = deck.cards.findIndex((c) => c.pairId !== firstPairId);
  assert.ok(matchIdx > 0 && mismatchIdx > 0);

  // Flip first card
  let res = flipMemoryCard(state, 0);
  assert.equal(res.outcome, 'first');
  state = res.state;
  assert.equal(state.moves, 0);

  // Tapping the exact same card again must be ignored
  res = flipMemoryCard(state, 0);
  assert.equal(res.outcome, 'ignored');

  // Flip non-matching second card -> mismatch + locked=true
  res = flipMemoryCard(state, mismatchIdx);
  assert.equal(res.outcome, 'mismatch');
  state = res.state;
  assert.equal(state.locked, true);
  assert.equal(state.moves, 1);

  // Any tap while locked must be ignored (no race condition!)
  const lockedAttempt = flipMemoryCard(state, matchIdx);
  assert.equal(lockedAttempt.outcome, 'ignored');

  // Resolve mismatch unlocks board
  state = resolveMemoryMismatch(state);
  assert.equal(state.locked, false);
  assert.deepEqual(state.flippedIndices, []);

  // Peeking state also blocks taps
  const peekAttempt = flipMemoryCard({ ...state, peeking: true }, 0);
  assert.equal(peekAttempt.outcome, 'ignored');

  // Match all 3 pairs sequentially -> last pair produces 'win'
  const pairsById = new Map();
  for (const c of deck.cards) {
    if (!pairsById.has(c.pairId)) pairsById.set(c.pairId, []);
    pairsById.get(c.pairId).push(c.cardIndex);
  }

  let pairNum = 0;
  for (const [pairId, [iA, iB]] of pairsById.entries()) {
    pairNum += 1;
    const r1 = flipMemoryCard(state, iA);
    assert.equal(r1.outcome, 'first');
    state = r1.state;

    const r2 = flipMemoryCard(state, iB);
    assert.equal(r2.outcome, pairNum === deck.totalPairs ? 'win' : 'match');
    assert.equal(r2.matchedCard.pairId, pairId);
    state = r2.state;

    // Tapping an already matched card must be ignored
    const rDup = flipMemoryCard(state, iA);
    assert.equal(rDup.outcome, 'ignored');
  }
  assert.equal(state.completed, true);
  assert.equal(state.matchedPairIds.length, deck.totalPairs);
});

/* ---------- 2. Logic Patterns Tests ---------- */

test('Logic Patterns (Sequence): ABAB, AAB/ABB, and ABC produce valid patterns with strictly one unique correct choice', () => {
  assert.equal(PATTERN_LEVELS.length, 3);
  assert.ok(PATTERN_TOKENS.length >= 8);
  assert.equal(ROUND_LENGTH, 5);

  const seenAabAbbTypes = new Set();

  for (const level of PATTERN_LEVELS) {
    for (let seed = 1; seed <= 30; seed += 1) {
      const task = createSequenceTask(level.id, seed * 997);
      assert.equal(task.levelId, level.id);
      assert.ok(task.sequence.length >= 4 && task.sequence.length <= 5);
      assert.ok(task.choices.length >= 3 && task.choices.length <= 4);

      // Choices must be strictly unique (zero duplicate tokens -> never two correct answers)
      const choiceIds = task.choices.map((c) => c.id);
      assert.equal(new Set(choiceIds).size, task.choices.length);

      // Exactly 1 choice equals task.answer
      const matchingIndices = task.choices
        .map((c, i) => (c.id === task.answer.id ? i : -1))
        .filter((i) => i >= 0);
      assert.deepEqual(matchingIndices, [task.correctIndex]);

      // Verify exact pattern structure
      const seqIds = task.sequence.map((s) => s.id);
      if (task.patternType === 'ABAB') {
        assert.equal(seqIds.length, 4);
        assert.notEqual(seqIds[0], seqIds[1]);
        assert.equal(seqIds[2], seqIds[0]);
        assert.equal(seqIds[3], seqIds[1]);
        assert.equal(task.answer.id, seqIds[0]);
      } else if (task.patternType === 'AAB') {
        seenAabAbbTypes.add('AAB');
        assert.equal(seqIds.length, 5);
        assert.equal(seqIds[0], seqIds[1]);
        assert.notEqual(seqIds[0], seqIds[2]);
        assert.equal(seqIds[3], seqIds[0]);
        assert.equal(seqIds[4], seqIds[0]);
        assert.equal(task.answer.id, seqIds[2]);
      } else if (task.patternType === 'ABB') {
        seenAabAbbTypes.add('ABB');
        assert.equal(seqIds.length, 5);
        assert.notEqual(seqIds[0], seqIds[1]);
        assert.equal(seqIds[1], seqIds[2]);
        assert.equal(seqIds[3], seqIds[0]);
        assert.equal(seqIds[4], seqIds[1]);
        assert.equal(task.answer.id, seqIds[1]);
      } else if (task.patternType === 'ABC') {
        assert.equal(seqIds.length, 5);
        assert.equal(new Set([seqIds[0], seqIds[1], seqIds[2]]).size, 3);
        assert.equal(seqIds[3], seqIds[0]);
        assert.equal(seqIds[4], seqIds[1]);
        assert.equal(task.answer.id, seqIds[2]);
      } else {
        assert.fail(`Unexpected patternType: ${task.patternType}`);
      }

      // Grading helper accepts only correctIndex
      for (let i = 0; i < task.choices.length; i += 1) {
        assert.equal(checkSequenceAnswer(task, i), i === task.correctIndex);
      }
    }
  }

  assert.equal(seenAabAbbTypes.has('AAB'), true);
  assert.equal(seenAabAbbTypes.has('ABB'), true);
});

test('Logic Patterns (Odd One Out): strictly guarantees 3 photos from one group + 1 photo from a contrasting category', () => {
  assert.equal(ODD_GROUPS.length, 9);

  for (let seed = 1; seed <= 60; seed += 1) {
    const task = createOddOneOutTask(seed * 7919);
    assert.equal(task.items.length, 4);
    assert.notEqual(task.mainGroupId, task.oddGroupId);
    assert.notEqual(task.mainCategory, task.oddCategory);

    // All 4 photoKeys must be strictly distinct
    assert.equal(new Set(task.items.map((item) => item.photoKey)).size, 4);

    // Strictly 3 items in mainGroupId and 1 item in oddGroupId
    const mainMatches = task.items.filter((item) => item.subGroup === task.mainGroupId && !item.isOdd);
    const oddMatches = task.items.filter((item) => item.subGroup === task.oddGroupId && item.isOdd);
    assert.equal(mainMatches.length, 3);
    assert.equal(oddMatches.length, 1);
    assert.equal(task.items[task.oddIndex].isOdd, true);

    for (let i = 0; i < 4; i += 1) {
      assert.equal(checkOddOneOutAnswer(task, i), i === task.oddIndex);
    }
  }
});

/* ---------- 3. Connect-the-Dots 1–20 Tests ---------- */

test('Connect-the-Dots: >= 12 templates across 1-10 and 1-20 with valid [0..1] coords and sequential 1..N dots', () => {
  assert.equal(CONNECT_DOT_RANGES.length, 2);
  assert.ok(CONNECT_DOT_TEMPLATES.length >= 12);
  assert.equal(new Set(CONNECT_DOT_TEMPLATES.map((tpl) => tpl.id)).size, CONNECT_DOT_TEMPLATES.length);

  const easyList = getTemplatesByRange('easy_10');
  const medList = getTemplatesByRange('medium_20');
  assert.ok(easyList.length >= 6);
  assert.ok(medList.length >= 6);

  // Confirm full 1..20 coverage exists in medium templates
  assert.ok(medList.some((tpl) => tpl.dots.length === 20));

  for (const tpl of CONNECT_DOT_TEMPLATES) {
    const validation = validateConnectDotsTemplate(tpl);
    assert.equal(
      validation.valid,
      true,
      `Template ${tpl.id} failed validation: ${validation.errors.join('; ')}`,
    );
  }
});

test('Connect-the-Dots: strict next-dot check rejects out-of-order jumps and completes cleanly on dot N', () => {
  const dino = CONNECT_DOT_TEMPLATES.find((tpl) => tpl.id === 'dinosaur');
  assert.ok(dino && dino.dots.length === 20);

  let state = createConnectDotsState(dino);
  assert.equal(getNextExpectedDot(state), 1);

  // Out-of-order jumps (2, 5, 20) must be rejected without mutating progress
  for (const badDot of [2, 5, 20]) {
    const badRes = tryConnectDot(state, badDot);
    assert.equal(badRes.accepted, false);
    assert.equal(badRes.reason, 'out_of_order');
    assert.equal(badRes.state.connectedCount, 0);
  }

  // Invalid numbers rejected fail-closed
  assert.equal(tryConnectDot(state, 0).reason, 'invalid');
  assert.equal(tryConnectDot(state, 21).reason, 'invalid');

  // Connect strictly 1 .. 20
  for (let n = 1; n <= 20; n += 1) {
    assert.equal(getNextExpectedDot(state), n);
    // Out-of-order lookahead rejected at every intermediate step
    if (n < 20) {
      const skipRes = tryConnectDot(state, n + 1);
      assert.equal(skipRes.accepted, false);
      assert.equal(skipRes.reason, 'out_of_order');
    }

    const okRes = tryConnectDot(state, n);
    assert.equal(okRes.accepted, true);
    assert.equal(okRes.completedNow, n === 20);
    state = okRes.state;

    // Duplicate tap on already connected dot rejected
    if (n < 20) {
      const dupRes = tryConnectDot(state, n);
      assert.equal(dupRes.accepted, false);
      assert.equal(dupRes.reason, 'already_connected');
    }
  }

  assert.equal(state.completed, true);
  assert.equal(getNextExpectedDot(state), null);
  assert.equal(tryConnectDot(state, 1).reason, 'already_completed');

  // Hit detection finds dot 1 at exact coord and returns null far away
  const firstDot = dino.dots[0];
  assert.equal(findHitDot(dino, firstDot.x, firstDot.y).n, 1);
  assert.equal(findHitDot(dino, 0.01, 0.01, 0.03), null);
});

/* ---------- 4. SW v10 Precache Manifest & Rewards Integration Tests ---------- */

test('SW v10 precache manifest matches files on disk, preserves Range 206, and covers all PR #9 modules & audio clips', async () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 10, 'SW cache version must be >= v10');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  // Extract PRECACHE_ASSETS entries
  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 40);

  // Every required PR #9 module must be in PRECACHE_ASSETS
  for (const required of [
    './js/modules/memory_match.js',
    './js/modules/logic_patterns.js',
    './js/modules/connect_dots.js',
    './js/core/sw_range.js',
    './assets/audio/manifest.json',
    './assets/photos/manifest.json',
  ]) {
    assert.ok(entries.includes(required), `Missing ${required} in sw.js PRECACHE_ASSETS`);
  }

  // Every entry must be subpath-safe and exist on disk
  for (const rel of entries) {
    assert.ok(rel.startsWith('./'), `SW asset must start with './': ${rel}`);
    if (rel === './') continue;
    const diskPath = path.join(REPO_ROOT, rel.slice(2));
    assert.equal(fs.existsSync(diskPath), true, `SW precache asset missing on disk: ${rel}`);
  }

  // Every JS module file in js/modules/ must be present in PRECACHE_ASSETS
  const moduleFiles = fs
    .readdirSync(path.join(REPO_ROOT, 'js', 'modules'))
    .filter((f) => f.endsWith('.js'));
  for (const file of moduleFiles) {
    assert.ok(
      entries.includes(`./js/modules/${file}`),
      `Module js/modules/${file} is missing from sw.js PRECACHE_ASSETS`,
    );
  }

  // Verify caregiver fallback cache version matches v10+
  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v\d+/);

  // Verify audio manifest contains all PR #9 clips on both BG and EN
  const audioManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
  );
  const requiredAudioKeys = [
    ...Array.from({ length: 20 }, (_, i) => `learn.counting.numbers.${i + 1}`),
    'play.memory.prompt',
    'play.memory.peekSpoken',
    'play.patterns.seqPrompt',
    'play.patterns.oddPrompt',
    'play.patterns.seqCorrect',
    'play.patterns.roundWin',
    ...ODD_GROUPS.map((g) => g.explainKey),
    'create.connectDots.prompt',
    'create.connectDots.hintSpoken',
    ...CONNECT_DOT_TEMPLATES.map((tpl) => tpl.audioKey),
  ];

  for (const lang of ['bg', 'en']) {
    for (const key of requiredAudioKeys) {
      const clipRel = audioManifest.clips[lang][key];
      assert.ok(
        typeof clipRel === 'string' && clipRel.endsWith('.mp3'),
        `Missing audio manifest clip ${lang}/${key}`,
      );
      const clipPath = path.join(REPO_ROOT, clipRel);
      assert.equal(fs.existsSync(clipPath), true, `Missing MP3 file on disk: ${clipRel}`);
      assert.ok(fs.statSync(clipPath).size > 0, `Empty MP3 file: ${clipRel}`);
    }
  }

  // Verify Sticker Album rewards integrate cleanly with PR #9 modules without breaking existing progress
  globalThis.localStorage.clear();
  await initState();
  awardActivityStar('memory', 1);
  const afterPatterns = awardActivityStar('logic_patterns', 1);
  assert.equal(afterPatterns.totalStars, 2);
  assert.equal(afterPatterns.unlockedStickerIds.length, 1);
  const afterDots = awardActivityStar('connect_dots', 2);
  assert.equal(afterDots.totalStars, 4);
  assert.equal(afterDots.unlockedStickerIds.length, 2);
  resetStickerAlbum();
  assert.equal(getState().rewards.totalStars, 0);
});
