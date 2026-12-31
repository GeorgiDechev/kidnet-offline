/**
 * Offline KidNet — Play Sub-module: Real-Photo Jigsaw/Grid Puzzles.
 *
 * Powered dynamically by all 111 offline WebP real photos from PR 7 across
 * 4 categories (Animals, Space, Vehicles, Nature) plus a "Surprise / Random"
 * picker, with automatic inline SVG fallback if any image ever fails to load.
 *
 * Features:
 * - 3 preschool difficulty tiers: Easy (2x2 = 4), Medium (3x2 = 6), Hard (3x3 = 9).
 * - Pure exported logic (`createPuzzleRound`, `isPieceCorrect`, `isPuzzleSolved`)
 *   with exact 4:3 (640x480) crop rectangles and guaranteed non-solved tray order.
 * - Dual tablet/stylus controls: Magnetic Finger/Stylus Drag-and-Drop (`PointerEvent`,
 *   `touch-action: none`) AND Tap-to-Place.
 * - Friendly 2.5-second translucent "Peek" hint preview overlay.
 * - Victory celebration revealing the seamless complete photo and awarding stars
 *   toward the cross-app Sticker Album.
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
import { preloadPhotoManifest, getPhotoInfo } from '../core/media.js';
import { awardActivityStar } from '../core/state.js';

export const PHOTO_WIDTH = 640;
export const PHOTO_HEIGHT = 480;

export const PUZZLE_DIFFICULTIES = [
  { id: 'easy', cols: 2, rows: 2, stars: '⭐', labelKey: 'play.puzzles.levels.easy' },
  { id: 'medium', cols: 3, rows: 2, stars: '⭐', labelKey: 'play.puzzles.levels.medium' },
  { id: 'hard', cols: 3, rows: 3, stars: '⭐⭐', labelKey: 'play.puzzles.levels.hard' },
  { id: 'challenge', cols: 4, rows: 4, stars: '⭐⭐', labelKey: 'play.puzzles.levels.challenge' },
  { id: 'master', cols: 5, rows: 5, stars: '⭐⭐⭐', labelKey: 'play.puzzles.levels.master' },
];

export const PUZZLE_CATEGORIES = [
  { id: 'animals', labelKey: 'play.puzzles.categories.animals', icon: '🦁' },
  { id: 'space', labelKey: 'play.puzzles.categories.space', icon: '🪐' },
  { id: 'vehicles', labelKey: 'play.puzzles.categories.vehicles', icon: '🚒' },
  { id: 'nature_wonders', labelKey: 'play.puzzles.categories.nature_wonders', icon: '🌈' },
  { id: 'random', labelKey: 'play.puzzles.categories.random', icon: '🎲' },
];

/** Immediate fallback keys per category before `assets/photos/manifest.json` resolves. */
const FALLBACK_PHOTO_KEYS = {
  animals: [
    'animals.lion',
    'animals.elephant',
    'animals.panda',
    'animals.dolphin',
    'animals.owl',
    'animals.tiger',
    'animals.penguin',
    'animals.butterfly',
    'animals.giraffe',
    'animals.dog',
    'animals.cat',
    'animals.zebra',
  ],
  space: [
    'space.saturn',
    'space.earth',
    'space.jupiter',
    'space.mars',
    'space.moon',
    'space.nebula',
    'space.aurora',
    'space.sun',
    'space.andromeda',
    'space.astronaut_spacewalk',
  ],
  vehicles: [
    'vehicles.fire_truck',
    'vehicles.train',
    'vehicles.excavator',
    'vehicles.airplane',
    'vehicles.helicopter',
    'vehicles.hot_air_balloon',
    'vehicles.submarine',
    'vehicles.rocket',
    'vehicles.tractor',
  ],
  nature_wonders: [
    'nature_wonders.rainbow',
    'nature_wonders.volcano',
    'nature_wonders.waterfall',
    'nature_wonders.coral_reef',
    'nature_wonders.mountain',
    'nature_wonders.glacier',
    'nature_wonders.desert',
    'nature_wonders.rainforest',
  ],
};

const SOLAR_OBJECT_IDS = new Set([
  'sun',
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
]);

/** Deterministic seeded RNG helper in `[0, 1)`. */
function createSeededRng(seed) {
  let state = (Number(seed) || 1) >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Normalize optional RNG function or numeric seed into `() => number`. */
function normalizeRng(rng) {
  if (typeof rng === 'function') return rng;
  if (typeof rng === 'number' && Number.isFinite(rng)) return createSeededRng(rng);
  return Math.random;
}

/**
 * Pure round generator for Real-Photo Puzzles.
 *
 * Slices the `640×480` (`4:3`) photo into `cols × rows` exact non-overlapping
 * sub-rectangles and shuffles the tray using a derangement/guaranteed swap so
 * the initial tray is NEVER already in solved order.
 *
 * @param {string} photoKey Logical key (`<category>.<id>`, e.g. `'animals.lion'`).
 * @param {number} [cols=2]
 * @param {number} [rows=2]
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {{
 *   photoKey: string,
 *   cols: number,
 *   rows: number,
 *   totalPieces: number,
 *   pieces: Array<{
 *     id: string,
 *     slotIndex: number,
 *     col: number,
 *     row: number,
 *     crop: { x: number, y: number, width: number, height: number },
 *     norm: { x: number, y: number, width: number, height: number }
 *   }>,
 *   tray: Array<{
 *     id: string,
 *     slotIndex: number,
 *     col: number,
 *     row: number,
 *     crop: { x: number, y: number, width: number, height: number },
 *     norm: { x: number, y: number, width: number, height: number }
 *   }>,
 *   boardState: Array<null>
 * }}
 */
export function createPuzzleRound(photoKey, cols = 2, rows = 2, rng = Math.random) {
  const safePhotoKey =
    typeof photoKey === 'string' && photoKey.includes('.') ? photoKey : 'animals.lion';
  const safeCols = Math.max(2, Math.min(5, Math.floor(Number(cols) || 2)));
  const safeRows = Math.max(2, Math.min(5, Math.floor(Number(rows) || 2)));
  const nextRand = normalizeRng(rng);

  const pieceW = PHOTO_WIDTH / safeCols;
  const pieceH = PHOTO_HEIGHT / safeRows;
  const pieces = [];

  for (let row = 0; row < safeRows; row += 1) {
    for (let col = 0; col < safeCols; col += 1) {
      const slotIndex = row * safeCols + col;
      pieces.push({
        id: `piece-${slotIndex}`,
        slotIndex,
        col,
        row,
        crop: {
          x: Math.round(col * pieceW * 100) / 100,
          y: Math.round(row * pieceH * 100) / 100,
          width: Math.round(pieceW * 100) / 100,
          height: Math.round(pieceH * 100) / 100,
        },
        norm: {
          x: col / safeCols,
          y: row / safeRows,
          width: 1 / safeCols,
          height: 1 / safeRows,
        },
      });
    }
  }

  // Sattolo cycle produces a uniform random derangement so NO piece starts in its home index.
  const tray = pieces.slice();
  for (let i = tray.length - 1; i > 0; i -= 1) {
    const j = Math.min(i - 1, Math.floor(Math.max(0, nextRand()) * i));
    [tray[i], tray[j]] = [tray[j], tray[i]];
  }

  // Defensive invariant check: guarantee the tray is strictly never already solved.
  if (tray.length >= 2 && tray.every((piece, idx) => piece.slotIndex === idx)) {
    [tray[0], tray[1]] = [tray[1], tray[0]];
  }

  return {
    photoKey: safePhotoKey,
    cols: safeCols,
    rows: safeRows,
    totalPieces: pieces.length,
    pieces,
    tray,
    boardState: Array(pieces.length).fill(null),
  };
}

/**
 * Validate whether `piece` belongs in `slotIndex`.
 * @param {{ slotIndex?: number } | null | undefined} piece
 * @param {number} slotIndex
 * @returns {boolean}
 */
export function isPieceCorrect(piece, slotIndex) {
  return Boolean(
    piece &&
      typeof piece === 'object' &&
      Number.isInteger(piece.slotIndex) &&
      Number.isInteger(slotIndex) &&
      slotIndex >= 0 &&
      piece.slotIndex === slotIndex,
  );
}

/**
 * Return true when every slot on `boardState` contains its exact matching piece.
 * @param {Array<{ slotIndex?: number } | null>} boardState
 * @returns {boolean}
 */
export function isPuzzleSolved(boardState) {
  if (!Array.isArray(boardState) || boardState.length === 0) {
    return false;
  }
  return boardState.every((piece, slotIndex) => isPieceCorrect(piece, slotIndex));
}

/**
 * Map any `photoKey` (`animals.*`, `space.*`, `vehicles.*`, `nature_wonders.*`)
 * to its localized BG/EN display name from the existing i18n dictionary.
 * @param {string} photoKey
 * @returns {string}
 */
export function getPuzzlePhotoTitle(photoKey) {
  if (typeof photoKey !== 'string' || !photoKey.includes('.')) {
    return '';
  }
  const [category, itemId] = photoKey.split('.');
  if (category === 'animals') {
    return t(`learn.animalKingdom.animals.${itemId}.name`);
  }
  if (category === 'space') {
    if (SOLAR_OBJECT_IDS.has(itemId)) {
      return t(`explore.objects.${itemId}.name`);
    }
    return t(`explore.deepSpace.items.${itemId}.name`);
  }
  if (category === 'vehicles') {
    return t(`explore.vehicles.items.${itemId}.name`);
  }
  if (category === 'nature_wonders') {
    return t(`learn.categories.nature_wonders.items.${itemId}.name`);
  }
  return itemId;
}

/**
 * Build a bright, kid-friendly 4:3 inline SVG data URL fallback in case a local
 * WebP photo ever fails to load (so puzzles always remain 100% playable).
 * @param {string} photoKey
 * @returns {string}
 */
function buildCategoryFallbackDataUrl(photoKey) {
  const category = typeof photoKey === 'string' ? photoKey.split('.')[0] : 'animals';
  const palette = {
    animals: ['#DCFCE7', '#86EFAC', '#16A34A', '#FACC15'],
    space: ['#0F172A', '#312E81', '#38BDF8', '#FDE047'],
    vehicles: ['#DBEAFE', '#93C5FD', '#EF4444', '#FACC15'],
    nature_wonders: ['#FCE7F3', '#BAE6FD', '#0EA5E9', '#34D399'],
  }[category] || ['#EEF2FF', '#C7D2FE', '#4F46E5', '#FACC15'];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
    <rect width="640" height="480" fill="${palette[0]}"/>
    <circle cx="150" cy="130" r="82" fill="${palette[3]}" opacity="0.85"/>
    <path d="M0 330 Q180 250 360 320 T640 290 L640 480 L0 480 Z" fill="${palette[1]}"/>
    <circle cx="420" cy="240" r="110" fill="${palette[2]}" opacity="0.88"/>
    <polygon points="320,165 346,225 412,232 362,276 376,340 320,306 264,340 278,276 228,232 294,225" fill="#FFFFFF" opacity="0.9"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Render a filled golden star SVG for the victory banner. */
function renderVictoryStar() {
  return `<svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true">
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"
      fill="#FACC15" stroke="#CA8A04" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`;
}

/**
 * Mount the Real-Photo Jigsaw/Grid Puzzles sub-module into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountPuzzles(container) {
  let difficultyId = 'easy';
  let categoryId = 'animals';
  let catalogByCategory = {
    animals: FALLBACK_PHOTO_KEYS.animals.slice(),
    space: FALLBACK_PHOTO_KEYS.space.slice(),
    vehicles: FALLBACK_PHOTO_KEYS.vehicles.slice(),
    nature_wonders: FALLBACK_PHOTO_KEYS.nature_wonders.slice(),
  };

  let seedCounter = (Date.now() & 0x7fffffff) || 41;
  let lastPhotoKey = '';
  let round = null;
  let boardState = [];
  let selectedPieceId = null;
  let peeking = false;
  let solved = false;
  let stars = 0;
  let currentImageSrc = '';
  let lastSparkleSlot = -1;
  let peekTimerId = null;
  let sparkleTimerId = null;
  let activeCleanupFns = [];
  let unmounted = false;

  const getDifficulty = () =>
    PUZZLE_DIFFICULTIES.find((d) => d.id === difficultyId) || PUZZLE_DIFFICULTIES[0];

  const clearTimers = () => {
    if (peekTimerId !== null) {
      clearTimeout(peekTimerId);
      peekTimerId = null;
    }
    if (sparkleTimerId !== null) {
      clearTimeout(sparkleTimerId);
      sparkleTimerId = null;
    }
  };

  const cleanupListeners = () => {
    activeCleanupFns.forEach((fn) => fn());
    activeCleanupFns = [];
  };

  /** Pick a fresh photo key from the active category filter (or Random across all 111). */
  const pickNextPhotoKey = () => {
    let pool = [];
    if (categoryId === 'random') {
      pool = [
        ...catalogByCategory.animals,
        ...catalogByCategory.space,
        ...catalogByCategory.vehicles,
        ...catalogByCategory.nature_wonders,
      ];
    } else {
      pool = catalogByCategory[categoryId] || catalogByCategory.animals;
    }
    if (pool.length === 0) {
      return 'animals.lion';
    }
    const candidates = pool.length > 1 ? pool.filter((k) => k !== lastPhotoKey) : pool;
    seedCounter = (Math.imul(1664525, seedCounter) + 1013904223) >>> 0;
    const picked = candidates[seedCounter % candidates.length];
    lastPhotoKey = picked;
    return picked;
  };

  /** Prepare the image source URL with fail-closed SVG fallback detection. */
  const loadPhotoForRound = (photoKey) => {
    const info = getPhotoInfo(photoKey);
    const fallbackUrl = buildCategoryFallbackDataUrl(photoKey);
    currentImageSrc = info.url || fallbackUrl;

    if (info.url && typeof Image !== 'undefined') {
      const probe = new Image();
      probe.onerror = () => {
        if (unmounted || !round || round.photoKey !== photoKey) return;
        console.warn('[KidNet Puzzles] Real photo failed to load; using SVG fallback:', photoKey);
        currentImageSrc = fallbackUrl;
        render();
      };
      probe.src = info.url;
    }
  };

  const startNewRound = (explicitPhotoKey = null) => {
    clearTimers();
    const diff = getDifficulty();
    const photoKey = explicitPhotoKey || pickNextPhotoKey();
    seedCounter = (seedCounter + 7919) >>> 0;
    round = createPuzzleRound(photoKey, diff.cols, diff.rows, createSeededRng(seedCounter));
    boardState = round.boardState.slice();
    selectedPieceId = null;
    peeking = false;
    solved = false;
    lastSparkleSlot = -1;
    loadPhotoForRound(photoKey);
  };

  /** Build sliced `<img>` markup displaying one exact sub-rectangle of the 4:3 photo. */
  const renderPieceSliceHtml = (piece) => {
    const widthPct = round.cols * 100;
    const heightPct = round.rows * 100;
    const leftPct = -piece.col * 100;
    const topPct = -piece.row * 100;
    return `
      <span class="puzzle-slice-clip" aria-hidden="true">
        <img
          src="${currentImageSrc}"
          alt=""
          class="puzzle-slice-img"
          draggable="false"
          style="width:${widthPct}%; height:${heightPct}%; left:${leftPct}%; top:${topPct}%;"
        />
      </span>
    `;
  };

  /** Attempt to lock `piece` into `slotIndex` on the puzzle board. */
  const tryPlacePiece = (piece, slotIndex, slotEl = null) => {
    if (solved || !piece || boardState[slotIndex] !== null) {
      return false;
    }

    const feedback = container.querySelector('#puzzle-feedback');
    if (isPieceCorrect(piece, slotIndex)) {
      boardState[slotIndex] = piece;
      selectedPieceId = null;
      lastSparkleSlot = slotIndex;

      if (isPuzzleSolved(boardState)) {
        solved = true;
        peeking = false;
        stars += 1;
        clearTimers();
        playCelebrate();
        awardActivityStar('puzzles', 1);
        render();
        void speakKey('play.puzzles.win', t('play.puzzles.win'), getLang());
      } else {
        playSuccess();
        render();
        if (sparkleTimerId !== null) clearTimeout(sparkleTimerId);
        sparkleTimerId = window.setTimeout(() => {
          sparkleTimerId = null;
          lastSparkleSlot = -1;
          container
            .querySelectorAll('.puzzle-slot.just-snapped')
            .forEach((el) => el.classList.remove('just-snapped'));
        }, 650);
      }
      return true;
    }

    // Gentle non-punishing bounce back to tray
    playGentleError();
    if (slotEl) {
      slotEl.classList.remove('wobble');
      void slotEl.offsetWidth;
      slotEl.classList.add('wrong-try', 'wobble');
      window.setTimeout(() => slotEl.classList.remove('wrong-try', 'wobble'), 480);
    }
    if (feedback) {
      feedback.className = 'feedback-banner try';
      feedback.textContent = t('play.puzzles.tryOtherSlot');
    }
    return false;
  };

  const render = () => {
    cleanupListeners();
    if (!round) return;

    const photoTitle = getPuzzlePhotoTitle(round.photoKey);
    const placedIds = new Set(boardState.filter(Boolean).map((p) => p.id));
    const remainingTray = round.tray.filter((piece) => !placedIds.has(piece.id));

    const diffBtnsHtml = PUZZLE_DIFFICULTIES.map(
      (diff) => `
        <button
          type="button"
          class="tier-btn puzzle-tier-btn ${diff.id === difficultyId ? 'active' : ''}"
          data-puz-diff="${diff.id}"
          aria-pressed="${diff.id === difficultyId ? 'true' : 'false'}"
          aria-label="${t(diff.labelKey)}"
        >
          <span class="tier-stars" aria-hidden="true">${diff.stars}</span>
          <span class="tier-count" aria-hidden="true">${diff.cols}×${diff.rows}</span>
          <span class="tier-text-label">${t(diff.labelKey)}</span>
        </button>`,
    ).join('');

    const catBtnsHtml = PUZZLE_CATEGORIES.map(
      (cat) => `
        <button type="button" class="puzzle-cat-btn ${cat.id === categoryId ? 'active' : ''}" data-puz-cat="${cat.id}">
          <span aria-hidden="true">${cat.icon}</span>
          <span>${t(cat.labelKey)}</span>
        </button>`,
    ).join('');

    const pieceAspect = `${round.rows * 4} / ${round.cols * 3}`;

    const slotsHtml = boardState
      .map((placedPiece, slotIdx) => {
        const isFilled = Boolean(placedPiece);
        const justSnapped = slotIdx === lastSparkleSlot;
        return `
          <button
            type="button"
            class="puzzle-slot ${isFilled ? 'filled' : 'empty'} ${justSnapped ? 'just-snapped' : ''}"
            data-slot-idx="${slotIdx}"
            aria-label="${t('play.puzzles.slotLabel', { num: slotIdx + 1 })}"
            ${isFilled || solved ? 'disabled' : ''}
          >
            ${isFilled ? renderPieceSliceHtml(placedPiece) : `<span class="puzzle-slot-num">${slotIdx + 1}</span>`}
          </button>`;
      })
      .join('');

    const trayHtml = remainingTray
      .map((piece) => {
        const isSelected = selectedPieceId === piece.id;
        return `
          <button
            type="button"
            class="puzzle-tray-piece ${isSelected ? 'selected' : ''}"
            data-piece-id="${piece.id}"
            style="aspect-ratio:${pieceAspect};"
            aria-label="${t('play.puzzles.pieceLabel', { num: piece.slotIndex + 1 })}"
          >
            ${renderPieceSliceHtml(piece)}
          </button>`;
      })
      .join('');

    const victoryHtml = solved
      ? `
        <div class="celebration-box puzzle-win-box bounce-pop">
          <div class="stars-row" aria-hidden="true">
            ${renderVictoryStar()}${renderVictoryStar()}${renderVictoryStar()}
          </div>
          <h2 class="puzzle-win-title">${t('play.puzzles.win')} — ${photoTitle}</h2>
          <button type="button" id="btn-puzzle-next-win" class="pill-btn primary-btn">
            ${t('play.puzzles.nextBtn')}
          </button>
        </div>`
      : '';

    const isDenseGrid = round.cols >= 4 || round.rows >= 4;
    const isMasterGrid = round.cols >= 5 || round.rows >= 5;

    container.innerHTML = `
      <div class="puzzle-panel">
        <div class="game-controls">
          <div class="tool-group puzzle-tier-group" role="group" aria-label="${t('play.puzzles.chooseDifficulty')}">
            ${diffBtnsHtml}
          </div>
          <span class="timer-chip">${t('play.puzzles.starsLabel', { count: stars })}</span>
          <button type="button" id="btn-puzzle-peek" class="pill-btn accent-btn" ${solved ? 'disabled' : ''}>
            <span aria-hidden="true">👁️</span>
            <span>${t('play.puzzles.peekBtn')}</span>
          </button>
          <button type="button" id="btn-puzzle-new" class="pill-btn secondary-btn">
            ${t('play.puzzles.nextBtn')}
          </button>
        </div>

        <div class="puzzle-cats-bar" role="group" aria-label="${t('play.puzzles.chooseCategory')}">
          ${catBtnsHtml}
        </div>

        <div class="puzzle-heading-row">
          <h2 class="puzzle-photo-title">${photoTitle}</h2>
          <p class="activity-hint" style="margin:0;">${t('play.puzzles.controlsHint')}</p>
        </div>

        <div class="puzzle-workspace">
          <div
            id="puzzle-board"
            class="puzzle-board ${solved ? 'solved' : ''} ${peeking ? 'peeking' : ''} ${isDenseGrid ? 'puzzle-grid-dense' : ''} ${isMasterGrid ? 'puzzle-grid-5x5' : ''}"
            style="grid-template-columns:repeat(${round.cols}, minmax(0, 1fr)); grid-template-rows:repeat(${round.rows}, minmax(0, 1fr));"
          >
            <img
              src="${currentImageSrc}"
              alt="${photoTitle}"
              class="puzzle-ghost-preview"
              draggable="false"
            />
            ${slotsHtml}
          </div>

          ${
            !solved
              ? `<div class="puzzle-tray-wrap ${isDenseGrid ? 'puzzle-tray-wrap-dense' : ''}">
                  <div class="puzzle-tray-grid ${isDenseGrid ? 'puzzle-tray-dense' : ''} ${isMasterGrid ? 'puzzle-tray-5x5' : ''}" id="puzzle-tray">${trayHtml}</div>
                </div>`
              : ''
          }
        </div>

        <div id="puzzle-feedback" class="feedback-banner" aria-live="polite"></div>
        ${victoryHtml}
      </div>
    `;

    // Wire difficulty buttons
    container.querySelectorAll('[data-puz-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextDiff = btn.getAttribute('data-puz-diff');
        if (!nextDiff || nextDiff === difficultyId) return;
        playPop();
        difficultyId = nextDiff;
        startNewRound(round.photoKey);
        render();
      });
    });

    // Wire category filter buttons
    container.querySelectorAll('[data-puz-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextCat = btn.getAttribute('data-puz-cat');
        if (!nextCat) return;
        playPop();
        categoryId = nextCat;
        startNewRound();
        render();
      });
    });

    // Wire New / Next Puzzle buttons
    const onNextPuzzle = () => {
      playPop();
      stopSpeech();
      startNewRound();
      render();
    };
    container.querySelector('#btn-puzzle-new')?.addEventListener('click', onNextPuzzle);
    container.querySelector('#btn-puzzle-next-win')?.addEventListener('click', onNextPuzzle);

    // Wire Friendly 2.5s Translucent Peek Hint
    container.querySelector('#btn-puzzle-peek')?.addEventListener('click', () => {
      if (solved) return;
      playPop();
      peeking = true;
      const board = container.querySelector('#puzzle-board');
      board?.classList.add('peeking');
      void speakKey('play.puzzles.peekSpoken', t('play.puzzles.peekSpoken'), getLang());
      if (peekTimerId !== null) clearTimeout(peekTimerId);
      peekTimerId = window.setTimeout(() => {
        peekTimerId = null;
        peeking = false;
        container.querySelector('#puzzle-board')?.classList.remove('peeking');
      }, 2500);
    });

    // Wire board slot clicks for Tap-to-Place
    container.querySelectorAll('.puzzle-slot[data-slot-idx]').forEach((slotEl) => {
      slotEl.addEventListener('click', () => {
        if (solved || !selectedPieceId) return;
        const slotIdx = Number(slotEl.getAttribute('data-slot-idx'));
        const piece = round.pieces.find((p) => p.id === selectedPieceId);
        if (!piece) return;
        tryPlacePiece(piece, slotIdx, slotEl);
      });
    });

    // Wire Magnetic Drag-and-Drop + Tap-to-Select on every tray piece
    const boardEl = container.querySelector('#puzzle-board');
    if (boardEl && !solved) {
      let dragState = null;

      /**
       * Find the best drop slot for a dragged piece, applying a generous
       * magnetic snap bonus toward its exact matching slot for ages 3–6.
       */
      const findDropSlot = (piece, clientX, clientY) => {
        const emptySlots = Array.from(boardEl.querySelectorAll('.puzzle-slot.empty'));
        if (emptySlots.length === 0) return null;

        // First check generous magnetic snap directly to the matching slot!
        const matchSlot = emptySlots.find(
          (el) => Number(el.getAttribute('data-slot-idx')) === piece.slotIndex,
        );
        if (matchSlot) {
          const r = matchSlot.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const snapFactor = round.cols >= 5 ? 0.6 : round.cols >= 4 ? 0.64 : 0.68;
          const snapRadius = Math.max(r.width, r.height) * snapFactor;
          if (Math.hypot(clientX - cx, clientY - cy) <= snapRadius) {
            return matchSlot;
          }
        }

        // Otherwise check if dropped directly inside any other empty slot
        for (const el of emptySlots) {
          const r = el.getBoundingClientRect();
          if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
            return el;
          }
        }
        return null;
      };

      const clearDragHover = () => {
        boardEl
          .querySelectorAll('.puzzle-slot.drag-hover')
          .forEach((el) => el.classList.remove('drag-hover'));
      };

      container.querySelectorAll('.puzzle-tray-piece[data-piece-id]').forEach((pieceBtn) => {
        pieceBtn.addEventListener('pointerdown', (event) => {
          if (solved || dragState) return;
          if (event.button !== 0 && event.pointerType === 'mouse') return;
          const pieceId = pieceBtn.getAttribute('data-piece-id');
          const piece = round.pieces.find((p) => p.id === pieceId);
          if (!piece) return;

          event.preventDefault();
          const rect = pieceBtn.getBoundingClientRect();
          dragState = {
            pointerId: event.pointerId,
            piece,
            sourceEl: pieceBtn,
            startX: event.clientX,
            startY: event.clientY,
            width: rect.width,
            height: rect.height,
            isDragging: false,
            ghostEl: null,
            hoveredSlot: null,
          };

          try {
            pieceBtn.setPointerCapture(event.pointerId);
          } catch (error) {
            console.warn('[KidNet Puzzles] setPointerCapture skipped:', error);
          }
        });
      });

      const onPointerMove = (event) => {
        if (!dragState || dragState.pointerId !== event.pointerId) return;
        const dist = Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
        if (!dragState.isDragging && dist > 10) {
          dragState.isDragging = true;
          playPop();
          dragState.sourceEl.classList.add('is-dragging-source');

          const ghost = document.createElement('div');
          ghost.className = 'puzzle-drag-ghost';
          ghost.style.width = `${dragState.width}px`;
          ghost.style.height = `${dragState.height}px`;
          ghost.innerHTML = renderPieceSliceHtml(dragState.piece);
          document.body.appendChild(ghost);
          dragState.ghostEl = ghost;
        }
        if (!dragState.isDragging || !dragState.ghostEl) return;

        dragState.ghostEl.style.left = `${event.clientX - dragState.width / 2}px`;
        dragState.ghostEl.style.top = `${event.clientY - dragState.height / 2}px`;

        const targetSlot = findDropSlot(dragState.piece, event.clientX, event.clientY);
        clearDragHover();
        dragState.hoveredSlot = targetSlot;
        if (targetSlot) {
          targetSlot.classList.add('drag-hover');
        }
      };

      const finishPointer = (event) => {
        if (!dragState || dragState.pointerId !== event.pointerId) return;
        const st = dragState;
        dragState = null;
        clearDragHover();
        st.sourceEl.classList.remove('is-dragging-source');
        if (st.ghostEl) {
          st.ghostEl.remove();
        }

        if (!st.isDragging) {
          // Tap-to-Select piece in tray
          playPop();
          selectedPieceId = selectedPieceId === st.piece.id ? null : st.piece.id;
          container.querySelectorAll('.puzzle-tray-piece').forEach((btn) => {
            btn.classList.toggle('selected', btn.getAttribute('data-piece-id') === selectedPieceId);
          });
          return;
        }

        const dropSlot = st.hoveredSlot || findDropSlot(st.piece, event.clientX, event.clientY);
        if (dropSlot) {
          const slotIdx = Number(dropSlot.getAttribute('data-slot-idx'));
          tryPlacePiece(st.piece, slotIdx, dropSlot);
        } else {
          // Released outside board -> gently returns to tray
          playPop();
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', finishPointer);
      window.addEventListener('pointercancel', finishPointer);

      activeCleanupFns.push(() => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', finishPointer);
        window.removeEventListener('pointercancel', finishPointer);
        if (dragState && dragState.ghostEl) {
          dragState.ghostEl.remove();
        }
      });
    }
  };

  // Load full 111-photo catalog dynamically from `assets/photos/manifest.json`
  void preloadPhotoManifest().then((manifest) => {
    if (unmounted || !manifest || !manifest.photos) return;
    const grouped = {
      animals: [],
      space: [],
      vehicles: [],
      nature_wonders: [],
    };
    for (const photoKey of Object.keys(manifest.photos).sort()) {
      const cat = photoKey.split('.')[0];
      if (grouped[cat]) {
        grouped[cat].push(photoKey);
      }
    }
    if (grouped.animals.length > 0) {
      catalogByCategory = grouped;
    }
  });

  startNewRound();
  render();
  void speakKey('play.puzzles.prompt', t('play.puzzles.prompt'), getLang());

  return () => {
    unmounted = true;
    clearTimers();
    cleanupListeners();
    stopSpeech();
  };
}
