/**
 * Offline KidNet — Learn Sub-module: Word Builder BG/EN (PR #10).
 *
 * Preschool spelling & phonics game reusing 100% existing assets:
 * - Zero new photos: 18 short BG words (3–5 Cyrillic letters) and 18 short EN
 *   words (3–5 Latin letters) mapped directly to verified entries in the
 *   111-photo offline WebP encyclopedia catalog (`js/core/media.js`).
 * - Zero new letter or word MP3 clips: tapping any letter tile plays its
 *   existing Alphabet Explorer MP3 clip (`learn.alphabet.letters.XX`), and
 *   completing a word plays its existing encyclopedia MP3 clip.
 * - Two difficulty levels:
 *   1. Easy (1 missing letter): pre-filled word with 1 open slot + 4 choices.
 *   2. Medium (whole word): all slots open + guaranteed-scrambled letter tiles.
 * - Tap-to-place, tap placed slot to return letter, and glowing Hint button.
 * - Completing a 5-word round awards a Sticker Album star via `awardActivityStar`.
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playSuccess,
  playGentleError,
  playCelebrate,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import {
  preloadPhotoManifest,
  renderMediaVisualHtml,
  attachMediaBehaviors,
} from '../core/media.js';
import { awardActivityStar, recordModuleMastery } from '../core/state.js';
import { createQuestionScaffold } from '../core/scaffolding.js';
import { getAlphabetData } from './alphabet.js';
import { ANIMAL_SVGS, NATURE_WONDER_SVGS } from '../data/space_animal_svgs.js';
import { VEHICLES } from './vehicles.js';
import { renderSolarThumbSvg } from './deep_space.js';

/** Number of words in one completed Word Builder round. */
export const WORD_ROUND_LENGTH = 5;

/** Supported difficulty levels. */
export const WORD_DIFFICULTIES = ['easy', 'medium'];

/**
 * Curated BG (18 words) and EN (18 words) 3–5 letter preschool word banks.
 * Every entry maps strictly to an existing WebP photo in `assets/photos/` and
 * an existing spoken MP3 clip in `assets/audio/manifest.json`.
 */
export const WORD_BANK = {
  bg: [
    { id: 'lion', word: 'ЛЪВ', photoKey: 'animals.lion', audioKey: 'learn.animalKingdom.animals.lion', titleKey: 'learn.animalKingdom.animals.lion.name' },
    { id: 'whale', word: 'КИТ', photoKey: 'animals.whale', audioKey: 'learn.animalKingdom.animals.whale', titleKey: 'learn.animalKingdom.animals.whale.name' },
    { id: 'horse', word: 'КОН', photoKey: 'animals.horse', audioKey: 'learn.animalKingdom.animals.horse', titleKey: 'learn.animalKingdom.animals.horse.name' },
    { id: 'crab', word: 'РАК', photoKey: 'animals.crab', audioKey: 'learn.animalKingdom.animals.crab', titleKey: 'learn.animalKingdom.animals.crab.name' },
    { id: 'elephant', word: 'СЛОН', photoKey: 'animals.elephant', audioKey: 'learn.animalKingdom.animals.elephant', titleKey: 'learn.animalKingdom.animals.elephant.name' },
    { id: 'wolf', word: 'ВЪЛК', photoKey: 'animals.wolf', audioKey: 'learn.animalKingdom.animals.wolf', titleKey: 'learn.animalKingdom.animals.wolf.name' },
    { id: 'frog', word: 'ЖАБА', photoKey: 'animals.frog', audioKey: 'learn.animalKingdom.animals.frog', titleKey: 'learn.animalKingdom.animals.frog.name' },
    { id: 'dog', word: 'КУЧЕ', photoKey: 'animals.dog', audioKey: 'learn.animalKingdom.animals.dog', titleKey: 'learn.animalKingdom.animals.dog.name' },
    { id: 'rabbit', word: 'ЗАЕК', photoKey: 'animals.rabbit', audioKey: 'learn.animalKingdom.animals.rabbit', titleKey: 'learn.animalKingdom.animals.rabbit.name' },
    { id: 'goat', word: 'КОЗА', photoKey: 'animals.goat', audioKey: 'learn.animalKingdom.animals.goat', titleKey: 'learn.animalKingdom.animals.goat.name' },
    { id: 'sheep', word: 'ОВЦА', photoKey: 'animals.sheep', audioKey: 'learn.animalKingdom.animals.sheep', titleKey: 'learn.animalKingdom.animals.sheep.name' },
    { id: 'eagle', word: 'ОРЕЛ', photoKey: 'animals.eagle', audioKey: 'learn.animalKingdom.animals.eagle', titleKey: 'learn.animalKingdom.animals.eagle.name' },
    { id: 'train', word: 'ВЛАК', photoKey: 'vehicles.train', audioKey: 'explore.vehicles.items.train', titleKey: 'explore.vehicles.items.train.name' },
    { id: 'crane', word: 'КРАН', photoKey: 'vehicles.crane', audioKey: 'explore.vehicles.items.crane', titleKey: 'explore.vehicles.items.crane.name' },
    { id: 'rainbow', word: 'ДЪГА', photoKey: 'nature_wonders.rainbow', audioKey: 'learn.categories.nature_wonders.items.rainbow', titleKey: 'learn.categories.nature_wonders.items.rainbow.name' },
    { id: 'mars', word: 'МАРС', photoKey: 'space.mars', audioKey: 'explore.objects.mars', titleKey: 'explore.objects.mars.name' },
    { id: 'bear', word: 'МЕЧКА', photoKey: 'animals.bear', audioKey: 'learn.animalKingdom.animals.bear', titleKey: 'learn.animalKingdom.animals.bear.name' },
    { id: 'cat', word: 'КОТКА', photoKey: 'animals.cat', audioKey: 'learn.animalKingdom.animals.cat', titleKey: 'learn.animalKingdom.animals.cat.name' },
  ],
  en: [
    { id: 'cat', word: 'CAT', photoKey: 'animals.cat', audioKey: 'learn.animalKingdom.animals.cat', titleKey: 'learn.animalKingdom.animals.cat.name' },
    { id: 'dog', word: 'DOG', photoKey: 'animals.dog', audioKey: 'learn.animalKingdom.animals.dog', titleKey: 'learn.animalKingdom.animals.dog.name' },
    { id: 'owl', word: 'OWL', photoKey: 'animals.owl', audioKey: 'learn.animalKingdom.animals.owl', titleKey: 'learn.animalKingdom.animals.owl.name' },
    { id: 'bee', word: 'BEE', photoKey: 'animals.bee', audioKey: 'learn.animalKingdom.animals.bee', titleKey: 'learn.animalKingdom.animals.bee.name' },
    { id: 'cow', word: 'COW', photoKey: 'animals.cow', audioKey: 'learn.animalKingdom.animals.cow', titleKey: 'learn.animalKingdom.animals.cow.name' },
    { id: 'pig', word: 'PIG', photoKey: 'animals.pig', audioKey: 'learn.animalKingdom.animals.pig', titleKey: 'learn.animalKingdom.animals.pig.name' },
    { id: 'ant', word: 'ANT', photoKey: 'animals.ant', audioKey: 'learn.animalKingdom.animals.ant', titleKey: 'learn.animalKingdom.animals.ant.name' },
    { id: 'lion', word: 'LION', photoKey: 'animals.lion', audioKey: 'learn.animalKingdom.animals.lion', titleKey: 'learn.animalKingdom.animals.lion.name' },
    { id: 'bear', word: 'BEAR', photoKey: 'animals.bear', audioKey: 'learn.animalKingdom.animals.bear', titleKey: 'learn.animalKingdom.animals.bear.name' },
    { id: 'frog', word: 'FROG', photoKey: 'animals.frog', audioKey: 'learn.animalKingdom.animals.frog', titleKey: 'learn.animalKingdom.animals.frog.name' },
    { id: 'wolf', word: 'WOLF', photoKey: 'animals.wolf', audioKey: 'learn.animalKingdom.animals.wolf', titleKey: 'learn.animalKingdom.animals.wolf.name' },
    { id: 'duck', word: 'DUCK', photoKey: 'animals.duck', audioKey: 'learn.animalKingdom.animals.duck', titleKey: 'learn.animalKingdom.animals.duck.name' },
    { id: 'crab', word: 'CRAB', photoKey: 'animals.crab', audioKey: 'learn.animalKingdom.animals.crab', titleKey: 'learn.animalKingdom.animals.crab.name' },
    { id: 'boat', word: 'BOAT', photoKey: 'vehicles.boat', audioKey: 'explore.vehicles.items.boat', titleKey: 'explore.vehicles.items.boat.name' },
    { id: 'mars', word: 'MARS', photoKey: 'space.mars', audioKey: 'explore.objects.mars', titleKey: 'explore.objects.mars.name' },
    { id: 'tram', word: 'TRAM', photoKey: 'vehicles.tram', audioKey: 'explore.vehicles.items.tram', titleKey: 'explore.vehicles.items.tram.name' },
    { id: 'train', word: 'TRAIN', photoKey: 'vehicles.train', audioKey: 'explore.vehicles.items.train', titleKey: 'explore.vehicles.items.train.name' },
    { id: 'whale', word: 'WHALE', photoKey: 'animals.whale', audioKey: 'learn.animalKingdom.animals.whale', titleKey: 'learn.animalKingdom.animals.whale.name' },
  ],
};

const VEHICLE_SVG_BY_ID = new Map(VEHICLES.map((item) => [item.id, item.svg]));

/**
 * Resolve a crisp inline SVG fallback for any `photoKey` (`<category>.<id>`)
 * directly from data/leaf modules without circular imports.
 * @param {string} photoKey
 * @returns {string}
 */
function getFallbackSvgForPhotoKey(photoKey) {
  const [category, itemId] = String(photoKey || '').split('.');
  if (category === 'animals') return ANIMAL_SVGS[itemId] || '';
  if (category === 'nature_wonders') return NATURE_WONDER_SVGS[itemId] || '';
  if (category === 'vehicles') return VEHICLE_SVG_BY_ID.get(itemId) || '';
  if (category === 'space') return renderSolarThumbSvg(itemId);
  return '';
}

const AUTO_ADVANCE_MS = 1950;

/** Create a deterministic seeded PRNG in `[0, 1)`. */
function createSeededRng(seed) {
  let s = (Number(seed) || 1) >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Normalize optional RNG function or numeric seed into `() => number`. */
function normalizeRng(rng) {
  if (typeof rng === 'function') return rng;
  if (typeof rng === 'number' && Number.isFinite(rng)) return createSeededRng(rng);
  return Math.random;
}

/** Return the word bank array for `'bg'` or `'en'`. */
export function getWordBank(lang) {
  const key = lang === 'en' ? 'en' : 'bg';
  return WORD_BANK[key].slice();
}

/**
 * Look up the Alphabet Explorer entry (containing `audioKey` & `spoken`) for a
 * single uppercase letter on the given language.
 * @param {'bg' | 'en'} lang
 * @param {string} letter
 */
export function getLetterAudioEntry(lang, letter) {
  const upper = String(letter || '').toUpperCase();
  const alphabet = getAlphabetData(lang === 'en' ? 'en' : 'bg');
  return alphabet.find((entry) => entry.letter.toUpperCase() === upper) || null;
}

/**
 * Shuffle an array of letters deterministically so that the resulting order is
 * strictly different from the original word (whenever >= 2 distinct letters exist).
 * @param {readonly string[]} letters
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {string[]}
 */
export function shuffleDifferent(letters, rng = Math.random) {
  if (!Array.isArray(letters) || letters.length <= 1) {
    return Array.isArray(letters) ? letters.slice() : [];
  }
  const original = letters.join('');
  if (new Set(letters).size < 2) {
    return letters.slice();
  }
  const nextRand = normalizeRng(rng);

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const arr = letters.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.join('') !== original) {
      return arr;
    }
  }

  // Deterministic guaranteed fallback: rotate by 1 until different from original.
  for (let shift = 1; shift < letters.length; shift += 1) {
    const rotated = [...letters.slice(shift), ...letters.slice(0, shift)];
    if (rotated.join('') !== original) {
      return rotated;
    }
  }
  return letters.slice().reverse();
}

/**
 * Build a Word Builder task state for the given language, difficulty, and word.
 *
 * - `'easy'`: 1 missing letter slot + 4 unique letter choices (target + 3 distractors).
 * - `'medium'`: all letter slots empty + scrambled tiles strictly different from target.
 *
 * @param {'bg' | 'en'} lang
 * @param {'easy' | 'medium'} [difficulty='easy']
 * @param {number} [wordIndex=0]
 * @param {(() => number) | number} [rng=Math.random]
 */
export function createWordTask(lang, difficulty = 'easy', wordIndex = 0, rng = Math.random) {
  const safeLang = lang === 'en' ? 'en' : 'bg';
  const safeDiff = difficulty === 'medium' ? 'medium' : 'easy';
  const bank = getWordBank(safeLang);
  const safeIdx = Number.isInteger(wordIndex)
    ? ((wordIndex % bank.length) + bank.length) % bank.length
    : 0;
  const entry = bank[safeIdx];
  const letters = Array.from(entry.word);
  const nextRand = normalizeRng(rng);

  if (safeDiff === 'easy') {
    const missingIndex = Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * letters.length);
    const targetLetter = letters[missingIndex];
    const alphabetLetters = getAlphabetData(safeLang).map((item) => item.letter);

    const distractorPool = alphabetLetters.filter((ch) => ch !== targetLetter);
    const choiceSet = new Set([targetLetter]);
    let safety = 0;
    while (choiceSet.size < 4 && safety < 64) {
      safety += 1;
      const pick =
        distractorPool[Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * distractorPool.length)];
      if (pick) choiceSet.add(pick);
    }

    const choiceLetters = Array.from(choiceSet);
    for (let i = choiceLetters.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * (i + 1));
      [choiceLetters[i], choiceLetters[j]] = [choiceLetters[j], choiceLetters[i]];
    }

    const slots = letters.map((ch, idx) => ({
      slotIndex: idx,
      expected: ch,
      letter: idx === missingIndex ? null : ch,
      tileId: null,
      locked: idx !== missingIndex,
    }));

    const tiles = choiceLetters.map((ch, idx) => ({
      tileId: `tile_${idx}`,
      letter: ch,
      used: false,
    }));

    return {
      lang: safeLang,
      difficulty: 'easy',
      entry,
      word: entry.word,
      letters,
      missingIndex,
      slots,
      tiles,
      solved: false,
      wrongEasyTileIds: [],
    };
  }

  // Medium: whole word scrambled differently from original spelling.
  const scrambled = shuffleDifferent(letters, nextRand);
  const slots = letters.map((ch, idx) => ({
    slotIndex: idx,
    expected: ch,
    letter: null,
    tileId: null,
    locked: false,
  }));
  const tiles = scrambled.map((ch, idx) => ({
    tileId: `tile_${idx}`,
    letter: ch,
    used: false,
  }));

  return {
    lang: safeLang,
    difficulty: 'medium',
    entry,
    word: entry.word,
    letters,
    missingIndex: -1,
    slots,
    tiles,
    solved: false,
    wrongEasyTileIds: [],
  };
}

/**
 * Return true iff every slot is filled and the assembled word equals `task.word`.
 * @param {ReturnType<typeof createWordTask>} task
 * @returns {boolean}
 */
export function isWordCompleteAndCorrect(task) {
  if (!task || !Array.isArray(task.slots) || task.slots.length === 0) {
    return false;
  }
  const assembled = task.slots.map((s) => s.letter || '').join('');
  return assembled.length === task.word.length && assembled === task.word;
}

/**
 * Place a tray tile into the first empty slot and evaluate completion.
 * - In `'easy'` mode, tapping a distractor rejects gently (`'wrong_easy'`) without
 *   consuming the slot; tapping the target letter solves the word (`'correct'`).
 * - In `'medium'` mode, tapping any unused tile fills the leftmost empty slot;
 *   when all slots are filled, returns `'correct'` or `'mismatch_full'`.
 *
 * @param {ReturnType<typeof createWordTask>} task
 * @param {string} tileId
 * @returns {{
 *   accepted: boolean,
 *   outcome: 'ignored' | 'wrong_easy' | 'placed' | 'correct' | 'mismatch_full',
 *   state: ReturnType<typeof createWordTask>
 * }}
 */
export function placeLetterTile(task, tileId) {
  if (!task || task.solved) {
    return { accepted: false, outcome: 'ignored', state: task };
  }
  const tile = task.tiles.find((item) => item.tileId === tileId);
  if (!tile || tile.used) {
    return { accepted: false, outcome: 'ignored', state: task };
  }
  const emptyIdx = task.slots.findIndex((slot) => slot.letter === null);
  if (emptyIdx < 0) {
    return { accepted: false, outcome: 'ignored', state: task };
  }

  if (task.difficulty === 'easy') {
    const expected = task.slots[emptyIdx].expected;
    if (tile.letter !== expected) {
      const nextWrong = task.wrongEasyTileIds.includes(tileId)
        ? task.wrongEasyTileIds
        : [...task.wrongEasyTileIds, tileId];
      return {
        accepted: false,
        outcome: 'wrong_easy',
        state: {
          ...task,
          wrongEasyTileIds: nextWrong,
        },
      };
    }
  }

  const nextSlots = task.slots.map((slot, idx) =>
    idx === emptyIdx ? { ...slot, letter: tile.letter, tileId: tile.tileId } : { ...slot },
  );
  const nextTiles = task.tiles.map((item) =>
    item.tileId === tileId ? { ...item, used: true } : { ...item },
  );

  const nextState = {
    ...task,
    slots: nextSlots,
    tiles: nextTiles,
    solved: false,
  };

  if (isWordCompleteAndCorrect(nextState)) {
    nextState.solved = true;
    return { accepted: true, outcome: 'correct', state: nextState };
  }

  const allFilled = nextSlots.every((slot) => slot.letter !== null);
  return {
    accepted: true,
    outcome: allFilled ? 'mismatch_full' : 'placed',
    state: nextState,
  };
}

/**
 * Remove a placed (non-locked) letter from `slotIndex` back into the tile tray.
 * @param {ReturnType<typeof createWordTask>} task
 * @param {number} slotIndex
 * @returns {{ removed: boolean, state: ReturnType<typeof createWordTask> }}
 */
export function removeSlotLetter(task, slotIndex) {
  if (!task || task.solved || !Number.isInteger(slotIndex)) {
    return { removed: false, state: task };
  }
  const slot = task.slots[slotIndex];
  if (!slot || slot.locked || slot.letter === null || !slot.tileId) {
    return { removed: false, state: task };
  }
  const freedTileId = slot.tileId;
  const nextSlots = task.slots.map((s, idx) =>
    idx === slotIndex ? { ...s, letter: null, tileId: null } : { ...s },
  );
  const nextTiles = task.tiles.map((item) =>
    item.tileId === freedTileId ? { ...item, used: false } : { ...item },
  );
  return {
    removed: true,
    state: {
      ...task,
      slots: nextSlots,
      tiles: nextTiles,
    },
  };
}

/**
 * Determine which unused tray tile (or misplaced slot) should be highlighted by Hint.
 * Returns `{ tileId: string | null, removeSlotIndex: number | null }`.
 * @param {ReturnType<typeof createWordTask>} task
 */
export function getHintTarget(task) {
  if (!task || task.solved) {
    return { tileId: null, removeSlotIndex: null };
  }
  const emptyIdx = task.slots.findIndex((slot) => slot.letter === null);
  if (emptyIdx >= 0) {
    const neededLetter = task.slots[emptyIdx].expected;
    const matchTile = task.tiles.find((item) => !item.used && item.letter === neededLetter);
    if (matchTile) {
      return { tileId: matchTile.tileId, removeSlotIndex: null };
    }
  }
  // If all slots are filled (or needed letter was placed in the wrong slot), suggest removing the first misplaced slot.
  const wrongSlot = task.slots.find((slot) => !slot.locked && slot.letter !== null && slot.letter !== slot.expected);
  if (wrongSlot) {
    return { tileId: null, removeSlotIndex: wrongSlot.slotIndex };
  }
  return { tileId: null, removeSlotIndex: null };
}

/**
 * Mount the Word Builder BG/EN sub-module into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountWordBuilder(container) {
  let difficulty = 'easy'; // 'easy' | 'medium'
  let seedCounter = 1;
  let roundOrder = [];
  let taskIndex = 0;
  let roundCompleted = false;
  let currentTask = null;
  let questionScaffold = null;
  let mediumErrorCount = 0;
  let roundAssistedCount = 0;
  let hintedTileId = null;
  let hintedSlotIndex = null;
  let feedbackText = '';
  let feedbackKind = '';
  let advanceTimer = null;
  let mounted = true;

  const clearTimer = () => {
    if (advanceTimer !== null) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  };

  const buildRoundOrder = (lang) => {
    const bank = getWordBank(lang);
    const indices = bank.map((_, i) => i);
    const rng = createSeededRng((Date.now() + seedCounter * 313) >>> 0);
    seedCounter += 1;
    for (let i = indices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.min(0.999999, Math.max(0, rng())) * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return indices.slice(0, WORD_ROUND_LENGTH);
  };

  const loadCurrentWord = () => {
    clearTimer();
    const lang = getLang();
    const wordIdx = roundOrder[taskIndex] ?? 0;
    const seed = (Date.now() + seedCounter * 179) >>> 0;
    seedCounter += 1;
    currentTask = createWordTask(lang, difficulty, wordIdx, seed);
    mediumErrorCount = 0;
    if (currentTask.difficulty === 'easy' && currentTask.missingIndex >= 0) {
      const targetChar = currentTask.letters[currentTask.missingIndex];
      const correctTileIdx = currentTask.tiles.findIndex((tile) => tile.letter === targetChar);
      questionScaffold = createQuestionScaffold(currentTask.tiles.length, correctTileIdx);
    } else {
      questionScaffold = null;
    }
    hintedTileId = null;
    hintedSlotIndex = null;
    feedbackText = '';
    feedbackKind = '';
  };

  const startFreshRound = ({ announcePrompt = false } = {}) => {
    roundOrder = buildRoundOrder(getLang());
    taskIndex = 0;
    roundCompleted = false;
    roundAssistedCount = 0;
    loadCurrentWord();
    render();
    if (announcePrompt) {
      void speakKey('learn.wordBuilder.prompt', t('learn.wordBuilder.prompt'), getLang());
    }
  };

  const speakLetter = (letter) => {
    const lang = getLang();
    const entry = getLetterAudioEntry(lang, letter);
    if (entry) {
      void speakKey(entry.audioKey, entry.spoken || entry.letter, lang);
    }
  };

  const speakCurrentWord = () => {
    if (!currentTask) return;
    const lang = getLang();
    void speakKey(currentTask.entry.audioKey, t(currentTask.entry.titleKey), lang);
  };

  const renderProgressDots = () => {
    const dots = [];
    for (let i = 0; i < WORD_ROUND_LENGTH; i += 1) {
      const done = roundCompleted || i < taskIndex || (i === taskIndex && currentTask && currentTask.solved);
      const current = !roundCompleted && i === taskIndex && !(currentTask && currentTask.solved);
      dots.push(
        `<span class="logic-step-dot ${done ? 'done' : ''} ${current ? 'current' : ''}" aria-hidden="true">${done ? '★' : i + 1}</span>`,
      );
    }
    return `<div class="logic-step-dots" aria-label="${t('learn.wordBuilder.wordCounter', { current: Math.min(taskIndex + 1, WORD_ROUND_LENGTH), total: WORD_ROUND_LENGTH })}">${dots.join('')}</div>`;
  };

  const renderTaskBody = () => {
    const fallbackSvg = getFallbackSvgForPhotoKey(currentTask.entry.photoKey);
    const wordTitle = t(currentTask.entry.titleKey);
    const photoHtml = renderMediaVisualHtml({
      photoKey: currentTask.entry.photoKey,
      alt: wordTitle,
      title: wordTitle,
      fallbackSvg,
      mode: 'photo',
      variant: 'hero',
      zoomable: false,
      className: 'wb-photo-frame',
    });

    const allFilledWrong =
      !currentTask.solved && currentTask.slots.every((slot) => slot.letter !== null);

    const slotsHtml = currentTask.slots
      .map((slot) => {
        const isMismatch = allFilledWrong && !slot.locked && slot.letter !== slot.expected;
        const isRemovable = !slot.locked && slot.letter !== null && !currentTask.solved;
        const isHintRemove = hintedSlotIndex === slot.slotIndex;
        return `
          <button
            type="button"
            class="wb-slot ${slot.letter ? 'filled' : 'empty'} ${slot.locked ? 'locked' : ''} ${currentTask.solved ? 'solved' : ''} ${isMismatch ? 'mismatch' : ''} ${isHintRemove ? 'is-hinted' : ''}"
            data-slot-idx="${slot.slotIndex}"
            ${isRemovable ? '' : 'disabled'}
            aria-label="${slot.letter || t('learn.wordBuilder.emptySlot')}"
          >
            ${slot.letter || ''}
          </button>`;
      })
      .join('');

    const scaffoldSnap = questionScaffold
      ? questionScaffold.getSnapshot()
      : { hintActive: mediumErrorCount >= 2, eliminatedIndices: [] };
    const tilesHtml = currentTask.tiles
      .map((tile, idx) => {
        const isWrongEasy = currentTask.wrongEasyTileIds.includes(tile.tileId);
        const isHinted = hintedTileId === tile.tileId;
        const isDimmed =
          !currentTask.solved &&
          currentTask.difficulty === 'easy' &&
          scaffoldSnap.eliminatedIndices.includes(idx);
        return `
          <button
            type="button"
            class="wb-tile ${tile.used ? 'used' : ''} ${isWrongEasy ? 'wrong' : ''} ${isHinted ? 'is-hinted' : ''} ${isDimmed ? 'is-scaffold-dimmed' : ''}"
            data-tile-id="${tile.tileId}"
            data-tile-idx="${idx}"
            ${tile.used || currentTask.solved || isDimmed ? 'disabled' : ''}
            aria-label="${tile.letter}"
          >
            ${tile.letter}
          </button>`;
      })
      .join('');

    const scaffoldHintHtml =
      !currentTask.solved && scaffoldSnap.hintActive
        ? `<div class="scaffold-hint-pill" role="status">💡 ${t('scaffolding.tryRemaining')}</div>`
        : '';

    return `
      <div class="wb-stage">
        <div class="wb-photo-card">
          ${photoHtml}
          <div class="wb-photo-actions">
            <button type="button" id="btn-wb-listen" class="pill-btn accent-btn">
              🔊 ${t('learn.wordBuilder.hearWord')}
            </button>
            <button type="button" id="btn-wb-hint" class="pill-btn secondary-btn" ${currentTask.solved ? 'disabled' : ''}>
              💡 ${t('learn.wordBuilder.hintBtn')}
            </button>
          </div>
        </div>

        <div class="wb-slots-row ${currentTask.solved ? 'is-solved' : ''}" role="group" aria-label="${t('learn.wordBuilder.slotsLabel')}">
          ${slotsHtml}
        </div>

        ${scaffoldHintHtml}

        <div class="wb-tiles-tray" role="group" aria-label="${t('learn.wordBuilder.lettersLabel')}">
          ${tilesHtml}
        </div>

        <div id="wb-feedback" class="feedback-banner ${feedbackKind}" aria-live="polite">${feedbackText}</div>
      </div>
    `;
  };

  const renderRoundWin = () => `
    <div class="celebration-box wb-win-box">
      <h2 class="puzzle-win-title">🌟 ${t('learn.wordBuilder.roundWin')}</h2>
      <p style="margin:0 0 18px; font-size:1.15rem; font-weight:700;">${t('learn.wordBuilder.roundWinSub')}</p>
      <div class="tool-group" style="justify-content:center;">
        <button type="button" id="btn-wb-replay" class="pill-btn primary-btn">${t('common.playAgain')}</button>
        <button type="button" id="btn-wb-switch" class="pill-btn accent-btn">
          ${difficulty === 'easy' ? t('learn.wordBuilder.levels.medium') : t('learn.wordBuilder.levels.easy')}
        </button>
      </div>
    </div>
  `;

  const render = () => {
    if (!mounted) return;
    container.innerHTML = `
      <div class="wb-panel">
        <div class="logic-mode-header">
          <div class="puzzle-cats-bar" role="group" aria-label="${t('learn.wordBuilder.chooseLevel')}">
            <button
              type="button"
              class="puzzle-cat-btn ${difficulty === 'easy' ? 'active' : ''}"
              data-wb-level="easy"
              aria-pressed="${difficulty === 'easy' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🌱</span>
              <span>${t('learn.wordBuilder.levels.easy')}</span>
            </button>
            <button
              type="button"
              class="puzzle-cat-btn ${difficulty === 'medium' ? 'active' : ''}"
              data-wb-level="medium"
              aria-pressed="${difficulty === 'medium' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🚀</span>
              <span>${t('learn.wordBuilder.levels.medium')}</span>
            </button>
          </div>
          ${renderProgressDots()}
        </div>

        ${roundCompleted ? renderRoundWin() : renderTaskBody()}
      </div>
    `;

    attachMediaBehaviors(container);

    container.querySelectorAll('[data-wb-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLevel = btn.getAttribute('data-wb-level');
        if (!nextLevel || nextLevel === difficulty) return;
        playPop();
        stopSpeech();
        difficulty = nextLevel;
        startFreshRound({ announcePrompt: false });
      });
    });

    container.querySelector('#btn-wb-listen')?.addEventListener('click', () => {
      playPop();
      speakCurrentWord();
    });

    container.querySelector('#btn-wb-hint')?.addEventListener('click', () => {
      if (!currentTask || currentTask.solved) return;
      playPop();
      const target = getHintTarget(currentTask);
      hintedTileId = target.tileId;
      hintedSlotIndex = target.removeSlotIndex;
      feedbackText = target.removeSlotIndex !== null
        ? t('learn.wordBuilder.tapSlotToRemove')
        : t('learn.wordBuilder.hintShown');
      feedbackKind = '';
      render();
    });

    container.querySelector('#btn-wb-replay')?.addEventListener('click', () => {
      playPop();
      stopSpeech();
      startFreshRound({ announcePrompt: false });
    });

    container.querySelector('#btn-wb-switch')?.addEventListener('click', () => {
      playPop();
      stopSpeech();
      difficulty = difficulty === 'easy' ? 'medium' : 'easy';
      startFreshRound({ announcePrompt: false });
    });

    if (!roundCompleted && currentTask) {
      container.querySelectorAll('.wb-slot[data-slot-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-slot-idx'));
          const res = removeSlotLetter(currentTask, idx);
          if (!res.removed) return;
          currentTask = res.state;
          hintedTileId = null;
          hintedSlotIndex = null;
          feedbackText = '';
          feedbackKind = '';
          playPop();
          render();
        });
      });

      container.querySelectorAll('.wb-tile[data-tile-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          const tileId = btn.getAttribute('data-tile-id');
          const tileIdx = Number(btn.getAttribute('data-tile-idx'));
          const tile = currentTask.tiles.find((item) => item.tileId === tileId);
          if (!tile || tile.used || currentTask.solved) return;

          const res = placeLetterTile(currentTask, tileId);
          currentTask = res.state;
          hintedTileId = null;
          hintedSlotIndex = null;

          if (res.outcome === 'correct') {
            if (questionScaffold) {
              const { wasAssisted } = questionScaffold.recordSuccess();
              if (wasAssisted) roundAssistedCount += 1;
            } else if (mediumErrorCount >= 2) {
              roundAssistedCount += 1;
            }
            playSuccess();
            feedbackText = `${t('learn.quizCorrect')} ${currentTask.word}!`;
            feedbackKind = 'ok';
            render();
            speakCurrentWord();

            clearTimer();
            advanceTimer = window.setTimeout(() => {
              advanceTimer = null;
              if (!mounted) return;
              if (taskIndex + 1 >= WORD_ROUND_LENGTH) {
                roundCompleted = true;
                playCelebrate();
                recordModuleMastery('word_builder', roundAssistedCount);
                awardActivityStar('word_builder', 1);
                void speakKey('learn.wordBuilder.roundWin', t('learn.wordBuilder.roundWin'), getLang());
                render();
              } else {
                taskIndex += 1;
                loadCurrentWord();
                render();
              }
            }, AUTO_ADVANCE_MS);
            return;
          }

          if (res.outcome === 'wrong_easy') {
            let hintNow = false;
            if (questionScaffold) {
              hintNow = questionScaffold.recordError(tileIdx).hintActive;
            }
            playGentleError();
            speakLetter(tile.letter);
            feedbackText = hintNow ? t('scaffolding.tryRemaining') : t('learn.quizTryAgain');
            feedbackKind = 'try';
            render();
            return;
          }

          if (res.outcome === 'mismatch_full') {
            mediumErrorCount += 1;
            if (mediumErrorCount >= 2) {
              const target = getHintTarget(currentTask);
              hintedTileId = target.tileId;
              hintedSlotIndex = target.removeSlotIndex;
            }
            playGentleError();
            feedbackText =
              mediumErrorCount >= 2
                ? t('scaffolding.tryRemaining')
                : t('learn.wordBuilder.tryMoveLetter');
            feedbackKind = 'try';
            render();
            return;
          }

          if (res.outcome === 'placed') {
            playPop();
            speakLetter(tile.letter);
            feedbackText = '';
            feedbackKind = '';
            render();
          }
        });
      });
    }
  };

  void preloadPhotoManifest();
  startFreshRound({ announcePrompt: true });

  return () => {
    mounted = false;
    clearTimer();
    stopSpeech();
  };
}
