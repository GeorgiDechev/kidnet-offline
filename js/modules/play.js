/**
 * Offline KidNet — Module 3: Calm Offline Games (Play).
 *
 * Includes two gentle preschool games with zero timers or harsh penalties:
 * 1. Memory Match — 3 difficulty tiers (2x3, 3x4, 4x4) with custom SVG tiles.
 * 2. Odd-One-Out Logic — Deterministically generated visual puzzles cycling
 *    through clear shape, color, and icon differences.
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
import { mountShadowMatch } from './shadow_match.js';
import { mountSorting } from './sorting.js';
import { mountMaze } from './maze.js';
import { mountPuzzles } from './puzzles.js';
import { mountMemoryMatch } from './memory_match.js';
import { mountLogicPatterns } from './logic_patterns.js';
import { mountSeasonsDressup } from './seasons_dressup.js';
import { mountTangram } from './tangram.js';
import { mountRobotCoder } from './robot_coder.js';
import { awardActivityStar, getState } from '../core/state.js';
import {
  getAllowedSubtabs,
  isSubtabRecommendedForAge,
  resolveSafeSubtab,
} from '../core/age_filter.js';
import { playTap } from '../core/sfx.js';

/** 8 distinct space & animal SVG tokens used in Memory Match (up to 4x4 = 8 pairs). */
const MEMORY_TOKENS = [
  {
    key: 'rocket',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68"><path d="M40 10c14 14 16 30 14 48H26c-2-18 0-34 14-48z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3"/><circle cx="40" cy="36" r="8" fill="#E0F2FE" stroke="#1E3A8A" stroke-width="2.5"/><path d="M32 58l8 12 8-12z" fill="#F97316"/></svg>',
  },
  {
    key: 'star',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68"><path d="M40 10l9 20 22 2-17 15 5 22-19-11-19 11 5-22-17-15 22-2z" fill="#FACC15" stroke="#A16207" stroke-width="3" stroke-linejoin="round"/></svg>',
  },
  {
    key: 'moon',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68"><path d="M48 14a28 28 0 1 0 18 46 22 22 0 1 1-18-46z" fill="#FDE047" stroke="#CA8A04" stroke-width="3" stroke-linejoin="round"/></svg>',
  },
  {
    key: 'fish',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68"><path d="M16 40c10-18 32-18 42 0-10 18-32 18-42 0z" fill="#06B6D4" stroke="#155E75" stroke-width="3"/><polygon points="56,40 70,26 70,54" fill="#0891B2" stroke="#155E75" stroke-width="3"/><circle cx="28" cy="36" r="3" fill="#0F172A"/></svg>',
  },
  {
    key: 'heart',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68"><path d="M40 66S14 50 14 30a14 14 0 0 1 26-8 14 14 0 0 1 26 8c0 20-26 36-26 36z" fill="#F43F5E" stroke="#9F1239" stroke-width="3"/></svg>',
  },
  {
    key: 'leaf',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68"><path d="M18 62c0-28 18-44 44-44 0 26-16 44-44 44z" fill="#22C55E" stroke="#166534" stroke-width="3"/><path d="M18 62l28-28" stroke="#DCFCE7" stroke-width="3" stroke-linecap="round"/></svg>',
  },
  {
    key: 'planet',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68"><ellipse cx="40" cy="40" rx="32" ry="9" fill="none" stroke="#A855F7" stroke-width="5" transform="rotate(-18 40 40)"/><circle cx="40" cy="40" r="18" fill="#8B5CF6" stroke="#5B21B6" stroke-width="3"/></svg>',
  },
  {
    key: 'sun',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68"><circle cx="40" cy="40" r="18" fill="#FB923C" stroke="#C2410C" stroke-width="3"/><path d="M40 10v8M40 62v8M10 40h8M62 40h8M19 19l6 6M55 55l6 6M61 19l-6 6M25 55l-6 6" stroke="#EA580C" stroke-width="4" stroke-linecap="round"/></svg>',
  },
];

const MEMORY_TIERS = [
  { id: 'easy', labelKey: 'play.tierEasy', pairs: 3, cols: 3 },
  { id: 'medium', labelKey: 'play.tierMedium', pairs: 6, cols: 4 },
  { id: 'hard', labelKey: 'play.tierHard', pairs: 8, cols: 4 },
];

/** Deterministic Fisher-Yates shuffle using a simple seeded LCG. */
function shuffleArray(items, seed) {
  const arr = items.slice();
  let s = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Draw a simple crisp shape SVG for the Odd-One-Out logic puzzles. */
function renderOddShape(shape, color) {
  switch (shape) {
    case 'circle':
      return `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true"><circle cx="50" cy="50" r="34" fill="${color}" stroke="#1E293B" stroke-width="4"/></svg>`;
    case 'square':
      return `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true"><rect x="18" y="18" width="64" height="64" rx="12" fill="${color}" stroke="#1E293B" stroke-width="4"/></svg>`;
    case 'triangle':
      return `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true"><polygon points="50,14 86,82 14,82" fill="${color}" stroke="#1E293B" stroke-width="4" stroke-linejoin="round"/></svg>`;
    case 'star':
      return `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true"><path d="M50 12l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" fill="${color}" stroke="#1E293B" stroke-width="4" stroke-linejoin="round"/></svg>`;
    case 'diamond':
    default:
      return `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true"><polygon points="50,12 86,50 50,88 14,50" fill="${color}" stroke="#1E293B" stroke-width="4" stroke-linejoin="round"/></svg>`;
  }
}

/**
 * Deterministically generate Odd-One-Out puzzle #roundIndex (0-based).
 * Always places 3 identical shapes and 1 clearly different shape or color.
 * @param {number} roundIndex
 */
function generateOddPuzzle(roundIndex) {
  const shapes = ['circle', 'square', 'triangle', 'star', 'diamond'];
  const colors = ['#3B82F6', '#EF4444', '#16A34A', '#F59E0B', '#A855F7'];

  const baseShape = shapes[roundIndex % shapes.length];
  const baseColor = colors[(roundIndex * 2) % colors.length];
  const varyColor = roundIndex % 2 === 1;

  const oddShape = varyColor ? baseShape : shapes[(roundIndex + 1) % shapes.length];
  const oddColor = varyColor ? colors[(roundIndex * 2 + 1) % colors.length] : baseColor;
  const oddPos = (roundIndex * 3 + 1) % 4;

  const tiles = [0, 1, 2, 3].map((idx) => ({
    index: idx,
    isOdd: idx === oddPos,
    svg: renderOddShape(idx === oddPos ? oddShape : baseShape, idx === oddPos ? oddColor : baseColor),
  }));
  return { tiles, oddPos };
}

/**
 * Mount the Calm Offline Games module into `container`.
 * @param {HTMLElement} container
 * @param {{ announceWelcome?: boolean }} [options]
 * @returns {() => void} Cleanup callback invoked on unmount.
 */
export function mountPlay(container, options = {}) {
  const playTabIds = ['memory', 'patterns', 'puzzles', 'tangram', 'robotCoder', 'seasonsDressup', 'shadow', 'sorting', 'maze'];
  const validPlayGames = [...playTabIds, 'odd'];
  const getAgeProfile = () => {
    try {
      return getState().ageProfile || 'all';
    } catch (error) {
      console.warn('[KidNet Play] State unavailable while reading ageProfile; using "all":', error);
      return 'all';
    }
  };
  let activeGame =
    options.initialSubtab === 'odd'
      ? 'odd'
      : resolveSafeSubtab('play', options.initialSubtab, playTabIds, getAgeProfile()); // 'memory' | 'patterns' | 'puzzles' | 'odd' | 'shadow' | 'sorting' | 'maze'
  let unmountSub = null;

  // Memory Match state
  let tierId = 'easy';
  let seedCounter = 1;
  let deck = [];
  let flippedIndices = [];
  let matchedSet = new Set();
  let moves = 0;
  let lockBoard = false;
  let mismatchTimer = null;

  // Odd-One-Out state
  let oddRound = 0;
  let oddScore = 0;
  let oddSolved = false;

  const cleanupSub = () => {
    if (unmountSub) {
      unmountSub();
      unmountSub = null;
    }
  };

  const clearTimers = () => {
    if (mismatchTimer !== null) {
      clearTimeout(mismatchTimer);
      mismatchTimer = null;
    }
  };

  const buildMemoryDeck = () => {
    clearTimers();
    const tier = MEMORY_TIERS.find((item) => item.id === tierId) || MEMORY_TIERS[0];
    const selectedTokens = MEMORY_TOKENS.slice(0, tier.pairs);
    const doubled = [...selectedTokens, ...selectedTokens];
    deck = shuffleArray(doubled, Date.now() + seedCounter * 97);
    seedCounter += 1;
    flippedIndices = [];
    matchedSet = new Set();
    moves = 0;
    lockBoard = false;
  };

  const renderMemory = () => {
    const tier = MEMORY_TIERS.find((item) => item.id === tierId) || MEMORY_TIERS[0];
    const allMatched = deck.length > 0 && matchedSet.size === deck.length;

    const tiersHtml = MEMORY_TIERS.map(
      (item) => `
        <button type="button" class="tier-btn ${item.id === tierId ? 'active' : ''}" data-tier="${item.id}">
          ${t(item.labelKey)}
        </button>`,
    ).join('');

    const cardsHtml = deck
      .map((token, idx) => {
        const isFlipped = flippedIndices.includes(idx);
        const isMatched = matchedSet.has(idx);
        return `
          <button
            type="button"
            class="memory-card ${isFlipped ? 'flipped' : ''} ${isMatched ? 'matched' : ''}"
            data-idx="${idx}"
            aria-label="${token.key}"
            ${isMatched ? 'disabled' : ''}
          >
            <div class="memory-card-inner">
              <div class="memory-face memory-front" aria-hidden="true">
                <svg viewBox="0 0 40 40" width="38" height="38">
                  <path d="M20 4l4.5 9.5L35 15l-7.5 7 2 10.5L20 27.5 10.5 32.5l2-10.5L5 15l10.5-1.5z" fill="currentColor"/>
                </svg>
              </div>
              <div class="memory-face memory-back">${token.svg}</div>
            </div>
          </button>`;
      })
      .join('');

    const winHtml = allMatched
      ? `
        <div class="celebration-box">
          <h2 style="margin:0 0 8px; font-size:1.85rem; font-weight:900;">${t('play.memoryWinTitle')}</h2>
          <p style="margin:0 0 16px; font-size:1.15rem; font-weight:700;">${t('play.memoryWinMsg', { moves })}</p>
          <button type="button" id="btn-memory-replay" class="pill-btn primary-btn">${t('common.playAgain')}</button>
        </div>`
      : '';

    return `
      <div class="game-controls">
        ${tiersHtml}
        <span class="timer-chip">${t('play.moves', { count: moves })}</span>
        <button type="button" id="btn-memory-restart" class="pill-btn secondary-btn">${t('common.playAgain')}</button>
      </div>
      <div class="memory-board cols-${tier.cols}">${cardsHtml}</div>
      ${winHtml}
    `;
  };

  const renderOdd = () => {
    const puzzle = generateOddPuzzle(oddRound);
    const tilesHtml = puzzle.tiles
      .map(
        (tile) => `
          <button type="button" class="odd-tile" data-odd-idx="${tile.index}">
            ${tile.svg}
          </button>`,
      )
      .join('');

    return `
      <div style="text-align:center; margin-bottom:14px;">
        <div class="game-controls" style="margin-bottom:10px;">
          <span class="quiz-progress">${t('play.oddRound', { current: oddRound + 1 })}</span>
          <span class="timer-chip">${t('play.oddScore', { score: oddScore })}</span>
        </div>
        <h2 style="margin:0; font-size:1.5rem; font-weight:900;">${t('play.oddPrompt')}</h2>
      </div>
      <div class="odd-grid">${tilesHtml}</div>
      <div id="odd-feedback" class="feedback-banner" aria-live="polite"></div>
      <div style="text-align:center;">
        <button type="button" id="btn-odd-next" class="pill-btn primary-btn" ${oddSolved ? '' : 'hidden'}>${t('play.nextPuzzle')}</button>
      </div>
    `;
  };

  const render = () => {
    cleanupSub();
    const ageProfile = getAgeProfile();
    const visibleTabs = getAllowedSubtabs('play', playTabIds, ageProfile);
    if (activeGame !== 'odd') {
      activeGame = resolveSafeSubtab('play', activeGame, playTabIds, ageProfile);
    }

    const tabsHtml = visibleTabs
      .map((gameId) => {
        const recBadge = isSubtabRecommendedForAge('play', gameId, ageProfile)
          ? '<span class="age-rec-badge" aria-hidden="true">5–6 ★</span>'
          : '';
        return `<button type="button" class="subtab-btn ${activeGame === gameId ? 'active' : ''}" data-game="${gameId}">${t(`play.tabs.${gameId}`)}${recBadge}</button>`;
      })
      .join('');

    const isInlineGame = activeGame === 'odd';
    container.innerHTML = `
      <div class="subtab-bar">${tabsHtml}</div>
      <div class="module-panel" id="play-subview">${isInlineGame ? renderOdd() : ''}</div>
    `;

    container.querySelectorAll('.subtab-btn[data-game]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearTimers();
        playTap();
        const nextGame = btn.getAttribute('data-game');
        if (!nextGame || nextGame === activeGame) {
          return;
        }
        activeGame = nextGame;
        stopSpeech();
        render();
        if (activeGame === 'odd') {
          void speakKey('play.oddPrompt', t('play.oddPrompt'), getLang());
        }
      });
    });

    if (activeGame === 'memory') {
      const host = container.querySelector('#play-subview');
      if (host) unmountSub = mountMemoryMatch(host);
      return;
    }

    if (activeGame === 'patterns') {
      const host = container.querySelector('#play-subview');
      if (host) unmountSub = mountLogicPatterns(host);
      return;
    }

    if (activeGame === 'puzzles') {
      const host = container.querySelector('#play-subview');
      if (host) unmountSub = mountPuzzles(host);
      return;
    }

    if (activeGame === 'tangram') {
      const host = container.querySelector('#play-subview');
      if (host) unmountSub = mountTangram(host);
      return;
    }

    if (activeGame === 'robotCoder') {
      const host = container.querySelector('#play-subview');
      if (host) unmountSub = mountRobotCoder(host);
      return;
    }

    if (activeGame === 'seasonsDressup') {
      const host = container.querySelector('#play-subview');
      if (host) unmountSub = mountSeasonsDressup(host);
      return;
    }

    if (activeGame === 'shadow') {
      const host = container.querySelector('#play-subview');
      if (host) unmountSub = mountShadowMatch(host);
      return;
    }

    if (activeGame === 'sorting') {
      const host = container.querySelector('#play-subview');
      if (host) unmountSub = mountSorting(host);
      return;
    }

    if (activeGame === 'maze') {
      const host = container.querySelector('#play-subview');
      if (host) unmountSub = mountMaze(host);
      return;
    }

    if (activeGame === 'memory') {
      container.querySelectorAll('.tier-btn[data-tier]').forEach((btn) => {
        btn.addEventListener('click', () => {
          playPop();
          tierId = btn.getAttribute('data-tier');
          buildMemoryDeck();
          render();
        });
      });

      const restart = () => {
        playPop();
        buildMemoryDeck();
        render();
      };
      container.querySelector('#btn-memory-restart')?.addEventListener('click', restart);
      container.querySelector('#btn-memory-replay')?.addEventListener('click', restart);

      container.querySelectorAll('.memory-card[data-idx]').forEach((card) => {
        card.addEventListener('click', () => {
          if (lockBoard) {
            return;
          }
          const idx = Number(card.getAttribute('data-idx'));
          if (matchedSet.has(idx) || flippedIndices.includes(idx)) {
            return;
          }
          playPop();
          flippedIndices.push(idx);
          card.classList.add('flipped');

          if (flippedIndices.length === 2) {
            moves += 1;
            const [firstIdx, secondIdx] = flippedIndices;
            if (deck[firstIdx].key === deck[secondIdx].key) {
              matchedSet.add(firstIdx);
              matchedSet.add(secondIdx);
              flippedIndices = [];
              if (matchedSet.size === deck.length) {
                playCelebrate();
                awardActivityStar('memory', 1);
                void speakKey('play.memoryWinTitle', t('play.memoryWinTitle'), getLang());
              } else {
                playSuccess();
              }
              render();
            } else {
              lockBoard = true;
              mismatchTimer = window.setTimeout(() => {
                mismatchTimer = null;
                flippedIndices = [];
                lockBoard = false;
                render();
              }, 780);
            }
          }
        });
      });
    } else {
      const puzzle = generateOddPuzzle(oddRound);
      container.querySelectorAll('.odd-tile[data-odd-idx]').forEach((tileBtn) => {
        tileBtn.addEventListener('click', () => {
          if (oddSolved) {
            return;
          }
          const idx = Number(tileBtn.getAttribute('data-odd-idx'));
          const feedback = container.querySelector('#odd-feedback');
          if (idx === puzzle.oddPos) {
            oddSolved = true;
            oddScore += 1;
            tileBtn.classList.add('correct');
            playSuccess();
            if (feedback) {
              feedback.className = 'feedback-banner ok';
              feedback.textContent = t('play.oddCorrect');
            }
            void speakKey('play.oddCorrect', t('play.oddCorrect'), getLang());
            const nextBtn = container.querySelector('#btn-odd-next');
            if (nextBtn) {
              nextBtn.hidden = false;
            }
          } else {
            tileBtn.classList.add('wrong');
            playGentleError();
            if (feedback) {
              feedback.className = 'feedback-banner try';
              feedback.textContent = t('play.oddTryAgain');
            }
            void speakKey('play.oddTryAgain', t('play.oddTryAgain'), getLang());
          }
        });
      });

      container.querySelector('#btn-odd-next')?.addEventListener('click', () => {
        playPop();
        oddRound += 1;
        oddSolved = false;
        render();
      });
    }
  };

  buildMemoryDeck();
  render();
  if (options.announceWelcome !== false) {
    void speakKey(
      'welcome.play',
      `${t('modules.play.title')}. ${t('modules.play.desc')}.`,
      getLang(),
    );
  }

  return () => {
    clearTimers();
    cleanupSub();
    stopSpeech();
  };
}
