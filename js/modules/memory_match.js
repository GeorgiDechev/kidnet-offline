/**
 * Offline KidNet — Play Sub-module: Real-Photo Memory Match (PR #9).
 *
 * Dynamically reuses all 111 offline WebP encyclopedia photos across 4 themes
 * (Animals, Space, Vehicles, Nature Wonders) plus "All", with crisp inline SVG
 * fallbacks via `js/core/media.js` and existing BG/EN MP3 voice clips.
 *
 * Features:
 * - 3 preschool difficulty tiers: Easy (3×2 = 3 pairs), Medium (4×3 = 6 pairs),
 *   and Hard (4×4 = 8 pairs).
 * - Smooth CSS 3D card flip animations respecting `prefers-reduced-motion`.
 * - Strict input lock during pair comparison and 2-second Peek preview so rapid
 *   toddler taps never trigger race conditions.
 * - Reuses existing encyclopedia MP3 clips to pronounce every matched pair's
 *   object on BG/EN with zero duplicated audio assets.
 * - Pure exported logic (`PHOTO_CARD_CATALOG`, `getMemoryPool`,
 *   `fisherYatesShuffle`, `createMemoryDeck`, `createMemoryGameState`,
 *   `flipMemoryCard`, `resolveMemoryMismatch`) for Node unit testing.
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
import { awardActivityStar } from '../core/state.js';
import { ANIMALS } from './animal_kingdom.js';
import { SOLAR_KEYS, DEEP_SPACE_OBJECTS, renderSolarThumbSvg } from './deep_space.js';
import { VEHICLES } from './vehicles.js';
import { NATURE_WONDERS } from './learn.js';

/** Available Memory Match themes covering all 111 real WebP photos. */
export const MEMORY_THEMES = [
  { id: 'all', labelKey: 'play.memory.themes.all', icon: '🌟' },
  { id: 'animals', labelKey: 'play.memory.themes.animals', icon: '🦁' },
  { id: 'space', labelKey: 'play.memory.themes.space', icon: '🪐' },
  { id: 'vehicles', labelKey: 'play.memory.themes.vehicles', icon: '🚒' },
  { id: 'nature_wonders', labelKey: 'play.memory.themes.nature_wonders', icon: '🌈' },
];

/** Difficulty tiers: Easy (3×2), Medium (4×3), Hard (4×4), Expert (4×5). */
export const MEMORY_DIFFICULTIES = [
  { id: 'easy', labelKey: 'play.memory.levels.easy', stars: '⭐', pairs: 3, cols: 3, rows: 2 },
  { id: 'medium', labelKey: 'play.memory.levels.medium', stars: '⭐⭐', pairs: 6, cols: 4, rows: 3 },
  { id: 'hard', labelKey: 'play.memory.levels.hard', stars: '⭐⭐', pairs: 8, cols: 4, rows: 4 },
  { id: 'expert', labelKey: 'play.memory.levels.expert', stars: '⭐⭐⭐', pairs: 10, cols: 5, rows: 4 },
];

const PEEK_DURATION_MS = 2000;
const MISMATCH_DELAY_MS = 820;

/**
 * Unified 111-item real-photo catalog reusing existing encyclopedia modules,
 * photoKeys, SVG fallbacks, localized name keys, and existing MP3 audio keys.
 */
export const PHOTO_CARD_CATALOG = [
  ...ANIMALS.map((item) => ({
    id: `animals.${item.id}`,
    itemId: item.id,
    category: 'animals',
    subGroup: item.groupId,
    photoKey: item.photoKey,
    titleKey: `learn.animalKingdom.animals.${item.id}.name`,
    audioKey: item.audioKey,
    svg: item.svg,
  })),
  ...SOLAR_KEYS.map((key) => ({
    id: `space.${key}`,
    itemId: key,
    category: 'space',
    subGroup: 'space',
    photoKey: `space.${key}`,
    titleKey: `explore.objects.${key}.name`,
    audioKey: `explore.objects.${key}`,
    svg: renderSolarThumbSvg(key),
  })),
  ...DEEP_SPACE_OBJECTS.map((item) => ({
    id: `space.${item.id}`,
    itemId: item.id,
    category: 'space',
    subGroup: 'space',
    photoKey: item.photoKey,
    titleKey: `explore.deepSpace.items.${item.id}.name`,
    audioKey: item.audioKey,
    svg: item.svg,
  })),
  ...VEHICLES.map((item) => ({
    id: `vehicles.${item.id}`,
    itemId: item.id,
    category: 'vehicles',
    subGroup: 'vehicles',
    photoKey: item.photoKey,
    titleKey: `explore.vehicles.items.${item.id}.name`,
    audioKey: item.audioKey,
    svg: item.svg,
  })),
  ...NATURE_WONDERS.map((item) => ({
    id: `nature_wonders.${item.id}`,
    itemId: item.id,
    category: 'nature_wonders',
    subGroup: 'nature_wonders',
    photoKey: item.photoKey,
    titleKey: `learn.categories.nature_wonders.items.${item.id}.name`,
    audioKey: item.audioKey,
    svg: item.svg,
  })),
];

/** Create a deterministic seeded PRNG in `[0, 1)`. */
function createSeededRng(seed) {
  let s = (Number(seed) || 1) >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Normalize an optional RNG function or numeric seed into `() => number`. */
function normalizeRng(rng) {
  if (typeof rng === 'function') return rng;
  if (typeof rng === 'number' && Number.isFinite(rng)) return createSeededRng(rng);
  return Math.random;
}

/**
 * Unbiased Fisher-Yates shuffle returning a new shuffled shallow copy.
 * @template T
 * @param {readonly T[]} items
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {T[]}
 */
export function fisherYatesShuffle(items, rng = Math.random) {
  if (!Array.isArray(items)) {
    return [];
  }
  const nextRand = normalizeRng(rng);
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const r = Math.min(0.999999999, Math.max(0, nextRand()));
    const j = Math.floor(r * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Return the pool of catalog items belonging to `themeId` (fail-closed to `'all'`).
 * @param {string} [themeId='all']
 * @returns {typeof PHOTO_CARD_CATALOG}
 */
export function getMemoryPool(themeId = 'all') {
  if (themeId === 'all' || typeof themeId !== 'string') {
    return PHOTO_CARD_CATALOG.slice();
  }
  const filtered = PHOTO_CARD_CATALOG.filter((item) => item.category === themeId);
  return filtered.length >= 8 ? filtered : PHOTO_CARD_CATALOG.slice();
}

/**
 * Build a valid Memory Match deck with exact card counts for 3×2, 4×3, or 4×4
 * and strictly zero duplicate pairs.
 *
 * @param {string} [themeId='all']
 * @param {string} [difficultyId='easy']
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {{
 *   themeId: string,
 *   difficultyId: string,
 *   cols: number,
 *   rows: number,
 *   totalPairs: number,
 *   cards: Array<{
 *     cardIndex: number,
 *     pairId: string,
 *     copy: 0 | 1,
 *     photoKey: string,
 *     category: string,
 *     titleKey: string,
 *     audioKey: string,
 *     svg: string
 *   }>
 * }}
 */
export function createMemoryDeck(themeId = 'all', difficultyId = 'easy', rng = Math.random) {
  const safeTheme = MEMORY_THEMES.some((th) => th.id === themeId) ? themeId : 'all';
  const tier =
    MEMORY_DIFFICULTIES.find((item) => item.id === difficultyId) || MEMORY_DIFFICULTIES[0];
  const nextRand = normalizeRng(rng);

  const pool = getMemoryPool(safeTheme);
  const shuffledPool = fisherYatesShuffle(pool, nextRand);

  // Deduplicate defensively by `id` before slicing `tier.pairs` distinct items.
  // If a narrow theme (e.g. nature_wonders with 8 photos) has fewer items than
  // `tier.pairs` (10 for 4×5), top up cleanly from the rest of the offline catalog.
  const selected = [];
  const seenIds = new Set();
  for (const item of shuffledPool) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    selected.push(item);
    if (selected.length >= tier.pairs) break;
  }
  if (selected.length < tier.pairs) {
    const fallbackPool = fisherYatesShuffle(PHOTO_CARD_CATALOG, nextRand);
    for (const item of fallbackPool) {
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      selected.push(item);
      if (selected.length >= tier.pairs) break;
    }
  }

  const doubled = [];
  for (const item of selected) {
    doubled.push({
      pairId: item.id,
      copy: 0,
      photoKey: item.photoKey,
      category: item.category,
      titleKey: item.titleKey,
      audioKey: item.audioKey,
      svg: item.svg,
    });
    doubled.push({
      pairId: item.id,
      copy: 1,
      photoKey: item.photoKey,
      category: item.category,
      titleKey: item.titleKey,
      audioKey: item.audioKey,
      svg: item.svg,
    });
  }

  const shuffledCards = fisherYatesShuffle(doubled, nextRand).map((card, idx) => ({
    ...card,
    cardIndex: idx,
  }));

  return {
    themeId: safeTheme,
    difficultyId: tier.id,
    cols: tier.cols,
    rows: tier.rows,
    totalPairs: selected.length,
    cards: shuffledCards,
  };
}

/**
 * Initialize a pure immutable-friendly Memory Match game state from a deck.
 * @param {ReturnType<typeof createMemoryDeck>} deck
 */
export function createMemoryGameState(deck) {
  return {
    deck,
    flippedIndices: [],
    matchedPairIds: [],
    moves: 0,
    locked: false,
    peeking: false,
    completed: false,
    lastMatchedPairId: null,
  };
}

/**
 * Pure state transition when a child taps card at `cardIndex`.
 * Strictly enforces input lock (`locked` / `peeking`), bounds checks, and
 * already-matched/already-flipped guards so rapid taps cannot race.
 *
 * @param {ReturnType<typeof createMemoryGameState>} state
 * @param {number} cardIndex
 * @returns {{
 *   state: ReturnType<typeof createMemoryGameState>,
 *   outcome: 'ignored' | 'first' | 'match' | 'mismatch' | 'win',
 *   matchedCard: object | null
 * }}
 */
export function flipMemoryCard(state, cardIndex) {
  if (
    !state ||
    state.locked ||
    state.peeking ||
    state.completed ||
    !Number.isInteger(cardIndex) ||
    cardIndex < 0 ||
    cardIndex >= state.deck.cards.length
  ) {
    return { state, outcome: 'ignored', matchedCard: null };
  }

  const card = state.deck.cards[cardIndex];
  if (
    state.matchedPairIds.includes(card.pairId) ||
    state.flippedIndices.includes(cardIndex)
  ) {
    return { state, outcome: 'ignored', matchedCard: null };
  }

  const nextFlipped = [...state.flippedIndices, cardIndex];
  if (nextFlipped.length === 1) {
    return {
      state: {
        ...state,
        flippedIndices: nextFlipped,
      },
      outcome: 'first',
      matchedCard: null,
    };
  }

  // Second card flipped: evaluate match and increment moves counter.
  const firstCard = state.deck.cards[nextFlipped[0]];
  const secondCard = card;
  const nextMoves = state.moves + 1;

  if (firstCard.pairId === secondCard.pairId) {
    const nextMatched = [...state.matchedPairIds, firstCard.pairId];
    const completed = nextMatched.length >= state.deck.totalPairs;
    return {
      state: {
        ...state,
        flippedIndices: [],
        matchedPairIds: nextMatched,
        moves: nextMoves,
        locked: false,
        completed,
        lastMatchedPairId: firstCard.pairId,
      },
      outcome: completed ? 'win' : 'match',
      matchedCard: firstCard,
    };
  }

  // Mismatch: engage strict input lock until caller resolves mismatch timer.
  return {
    state: {
      ...state,
      flippedIndices: nextFlipped,
      moves: nextMoves,
      locked: true,
    },
    outcome: 'mismatch',
    matchedCard: null,
  };
}

/**
 * Unlock the board and hide mismatched cards after the brief comparison pause.
 * @param {ReturnType<typeof createMemoryGameState>} state
 */
export function resolveMemoryMismatch(state) {
  if (!state) return state;
  return {
    ...state,
    flippedIndices: [],
    locked: false,
  };
}

/**
 * Mount the Real-Photo Memory Match sub-module into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountMemoryMatch(container) {
  let themeId = 'all';
  let difficultyId = 'easy';
  let seedCounter = 1;
  let gameState = null;
  let mismatchTimer = null;
  let peekTimer = null;
  let justMatchedPairId = null;
  let matchFlashTimer = null;
  let mounted = true;

  const clearTimers = () => {
    if (mismatchTimer !== null) {
      clearTimeout(mismatchTimer);
      mismatchTimer = null;
    }
    if (peekTimer !== null) {
      clearTimeout(peekTimer);
      peekTimer = null;
    }
    if (matchFlashTimer !== null) {
      clearTimeout(matchFlashTimer);
      matchFlashTimer = null;
    }
  };

  const startNewGame = () => {
    clearTimers();
    justMatchedPairId = null;
    const deck = createMemoryDeck(themeId, difficultyId, Date.now() + seedCounter * 131);
    seedCounter += 1;
    gameState = createMemoryGameState(deck);
  };

  const triggerPeek = () => {
    if (!gameState || gameState.peeking || gameState.locked || gameState.completed) {
      return;
    }
    clearTimers();
    playPop();
    gameState = {
      ...gameState,
      flippedIndices: [],
      peeking: true,
      locked: true,
    };
    render();
    void speakKey('play.memory.peekSpoken', t('play.memory.peekSpoken'), getLang());
    peekTimer = window.setTimeout(() => {
      peekTimer = null;
      if (!mounted || !gameState) return;
      gameState = {
        ...gameState,
        peeking: false,
        locked: false,
      };
      render();
    }, PEEK_DURATION_MS);
  };

  const render = () => {
    if (!mounted || !gameState) return;
    const { deck, flippedIndices, matchedPairIds, moves, peeking, completed, lastMatchedPairId } =
      gameState;
    const matchedSet = new Set(matchedPairIds);

    const themesHtml = MEMORY_THEMES.map(
      (th) => `
        <button
          type="button"
          class="puzzle-cat-btn ${th.id === themeId ? 'active' : ''}"
          data-mem-theme="${th.id}"
          aria-pressed="${th.id === themeId ? 'true' : 'false'}"
        >
          <span aria-hidden="true">${th.icon}</span>
          <span>${t(th.labelKey)}</span>
        </button>`,
    ).join('');

    const tiersHtml = MEMORY_DIFFICULTIES.map(
      (tier) => `
        <button
          type="button"
          class="tier-btn memory-tier-btn ${tier.id === difficultyId ? 'active' : ''}"
          data-mem-tier="${tier.id}"
          aria-pressed="${tier.id === difficultyId ? 'true' : 'false'}"
          aria-label="${t(tier.labelKey)}"
        >
          <span class="tier-stars" aria-hidden="true">${tier.stars}</span>
          <span class="tier-count" aria-hidden="true">${tier.rows}×${tier.cols}</span>
          <span class="tier-text-label">${t(tier.labelKey)}</span>
        </button>`,
    ).join('');

    const cardsHtml = deck.cards
      .map((card) => {
        const isMatched = matchedSet.has(card.pairId);
        const isFlipped = peeking || isMatched || flippedIndices.includes(card.cardIndex);
        const isJustMatched = isMatched && justMatchedPairId === card.pairId;
        const cardTitle = t(card.titleKey);
        const visualHtml = renderMediaVisualHtml({
          photoKey: card.photoKey,
          alt: cardTitle,
          title: cardTitle,
          fallbackSvg: card.svg,
          mode: 'photo',
          variant: 'thumb',
          zoomable: false,
          className: 'memory-photo-frame',
        });

        return `
          <button
            type="button"
            class="memory-card memory-photo-card ${isFlipped ? 'flipped' : ''} ${isMatched ? 'matched' : ''} ${isJustMatched ? 'just-matched' : ''}"
            data-card-idx="${card.cardIndex}"
            aria-label="${isFlipped ? cardTitle : t('play.memory.cardHidden', { num: card.cardIndex + 1 })}"
            aria-pressed="${isFlipped ? 'true' : 'false'}"
            ${isMatched ? 'disabled' : ''}
          >
            <div class="memory-card-inner">
              <div class="memory-face memory-front" aria-hidden="true">
                <svg viewBox="0 0 40 40" width="38" height="38">
                  <path d="M20 4l4.5 9.5L35 15l-7.5 7 2 10.5L20 27.5 10.5 32.5l2-10.5L5 15l10.5-1.5z" fill="currentColor"/>
                </svg>
              </div>
              <div class="memory-face memory-back memory-photo-back">
                ${visualHtml}
                <span class="memory-card-caption">${cardTitle}</span>
              </div>
            </div>
          </button>`;
      })
      .join('');

    const lastCard = lastMatchedPairId
      ? deck.cards.find((c) => c.pairId === lastMatchedPairId)
      : null;
    const matchStatusHtml =
      lastCard && !completed
        ? `<div class="memory-match-toast" role="status" aria-live="polite">✨ ${t('play.memory.pairFound', { name: t(lastCard.titleKey) })}</div>`
        : '';

    const winHtml = completed
      ? `
        <div class="celebration-box memory-win-box">
          <h2 class="puzzle-win-title">🎉 ${t('play.memoryWinTitle')}</h2>
          <p style="margin:0 0 16px; font-size:1.15rem; font-weight:700;">${t('play.memoryWinMsg', { moves })}</p>
          <button type="button" id="btn-memory-replay" class="pill-btn primary-btn">${t('play.memory.newGame')}</button>
        </div>`
      : '';

    container.innerHTML = `
      <div class="memory-studio">
        <div class="puzzle-cats-bar" role="group" aria-label="${t('play.memory.chooseTheme')}">
          ${themesHtml}
        </div>
        <div class="game-controls memory-controls">
          <div class="tool-group memory-tier-group" role="group" aria-label="${t('play.memory.chooseDifficulty')}">${tiersHtml}</div>
          <div class="tool-group">
            <span class="timer-chip">${t('play.memory.pairsCounter', { found: matchedPairIds.length, total: deck.totalPairs })}</span>
            <span class="timer-chip">${t('play.moves', { count: moves })}</span>
          </div>
          <div class="tool-group">
            <button
              type="button"
              id="btn-memory-peek"
              class="pill-btn accent-btn"
              ${peeking || completed ? 'disabled' : ''}
            >
              👀 ${t('play.memory.peekBtn')}
            </button>
            <button type="button" id="btn-memory-restart" class="pill-btn secondary-btn">
              🔄 ${t('play.memory.newGame')}
            </button>
          </div>
        </div>
        ${matchStatusHtml}
        <div class="memory-board memory-photo-board cols-${deck.cols} rows-${deck.rows} ${peeking ? 'is-peeking' : ''}">
          ${cardsHtml}
        </div>
        ${winHtml}
      </div>
    `;

    attachMediaBehaviors(container);

    container.querySelectorAll('[data-mem-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTheme = btn.getAttribute('data-mem-theme');
        if (!nextTheme || nextTheme === themeId) return;
        playPop();
        stopSpeech();
        themeId = nextTheme;
        startNewGame();
        render();
      });
    });

    container.querySelectorAll('[data-mem-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTier = btn.getAttribute('data-mem-tier');
        if (!nextTier || nextTier === difficultyId) return;
        playPop();
        stopSpeech();
        difficultyId = nextTier;
        startNewGame();
        render();
      });
    });

    const handleRestart = () => {
      playPop();
      stopSpeech();
      startNewGame();
      render();
    };
    container.querySelector('#btn-memory-restart')?.addEventListener('click', handleRestart);
    container.querySelector('#btn-memory-replay')?.addEventListener('click', handleRestart);
    container.querySelector('#btn-memory-peek')?.addEventListener('click', triggerPeek);

    container.querySelectorAll('.memory-card[data-card-idx]').forEach((cardBtn) => {
      cardBtn.addEventListener('click', () => {
        const idx = Number(cardBtn.getAttribute('data-card-idx'));
        const res = flipMemoryCard(gameState, idx);
        if (res.outcome === 'ignored') {
          return;
        }
        gameState = res.state;

        if (res.outcome === 'first') {
          playPop();
          cardBtn.classList.add('flipped');
          cardBtn.setAttribute('aria-pressed', 'true');
          return;
        }

        if (res.outcome === 'match' || res.outcome === 'win') {
          justMatchedPairId = res.matchedCard ? res.matchedCard.pairId : null;
          if (matchFlashTimer !== null) {
            clearTimeout(matchFlashTimer);
          }
          matchFlashTimer = window.setTimeout(() => {
            matchFlashTimer = null;
            justMatchedPairId = null;
          }, 900);

          if (res.outcome === 'win') {
            playCelebrate();
            awardActivityStar('memory', 1);
            void speakKey('play.memoryWinTitle', t('play.memoryWinTitle'), getLang());
          } else {
            playSuccess();
            if (res.matchedCard) {
              void speakKey(
                res.matchedCard.audioKey,
                t(res.matchedCard.titleKey),
                getLang(),
              );
            }
          }
          render();
          return;
        }

        if (res.outcome === 'mismatch') {
          playGentleError();
          cardBtn.classList.add('flipped');
          cardBtn.setAttribute('aria-pressed', 'true');
          mismatchTimer = window.setTimeout(() => {
            mismatchTimer = null;
            if (!mounted || !gameState) return;
            gameState = resolveMemoryMismatch(gameState);
            render();
          }, MISMATCH_DELAY_MS);
        }
      });
    });
  };

  void preloadPhotoManifest();
  startNewGame();
  render();

  return () => {
    mounted = false;
    clearTimers();
    stopSpeech();
  };
}
