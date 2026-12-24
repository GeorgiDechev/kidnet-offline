/**
 * Offline KidNet — Learn Sub-module: Number-to-Count Matching.
 *
 * Preschool number recognition and subitizing game supporting:
 * - 2 difficulty tiers: 1–5 (4 pairs/round) and 1–10 (5 pairs/round)
 * - 5 switchable visual themes (stars, apples, rockets, dinosaurs, cars)
 * - Dual tablet/stylus controls:
 *   1. Draw a live glowing SVG curve with finger or stylus (`PointerEvent`)
 *   2. Tap-to-connect (tap numeral -> tap matching quantity, or vice versa)
 * - Reuses existing neural number voice clips (`learn.counting.numbers.1..10`)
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
import { NUMBER_MATCH_THEME_SVGS } from '../data/svg_library.js';
import { awardActivityStar } from '../core/state.js';

export const NUMBER_MATCH_LEVELS = [
  { id: 'easy', min: 1, max: 5, pairs: 4, labelKey: 'learn.numberMatch.levels.easy' },
  { id: 'hard', min: 1, max: 10, pairs: 5, labelKey: 'learn.numberMatch.levels.hard' },
];

export const NUMBER_MATCH_THEMES = ['stars', 'apples', 'rockets', 'dinosaurs', 'cars'];

const LINE_COLORS = ['#4F46E5', '#16A34A', '#EA580C', '#DB2777', '#0284C7'];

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

/** Fisher-Yates shuffle returning a new array. */
function shuffleWithRng(items, nextRand) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(Math.max(0, nextRand()) * (i + 1)));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Pure round generator for Number-to-Count Matching.
 * Guarantees strictly distinct target counts within the level's `[min..max]`,
 * exact 1-to-1 bijection between `numerals` and `quantities`, and independent
 * shuffling so columns are never trivially aligned row-for-row.
 *
 * @param {'easy'|'hard'} [level='easy']
 * @param {string} [theme='stars']
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {{
 *   level: string,
 *   min: number,
 *   max: number,
 *   pairCount: number,
 *   theme: string,
 *   numerals: Array<{ id: string, count: number }>,
 *   quantities: Array<{ id: string, count: number, theme: string }>
 * }}
 */
export function createNumberMatchRound(level = 'easy', theme = 'stars', rng = Math.random) {
  const cfg = NUMBER_MATCH_LEVELS.find((lvl) => lvl.id === level) || NUMBER_MATCH_LEVELS[0];
  const safeTheme = NUMBER_MATCH_THEMES.includes(theme) ? theme : NUMBER_MATCH_THEMES[0];
  const nextRand = normalizeRng(rng);

  const pool = [];
  for (let n = cfg.min; n <= cfg.max; n += 1) {
    pool.push(n);
  }

  const chosen = shuffleWithRng(pool, nextRand).slice(0, cfg.pairs);
  const leftOrder = shuffleWithRng(chosen, nextRand);
  let rightOrder = shuffleWithRng(chosen, nextRand);

  // Guarantee the right column is not identical in order to the left column
  if (rightOrder.length >= 2 && rightOrder.every((val, idx) => val === leftOrder[idx])) {
    rightOrder = rightOrder.slice();
    [rightOrder[0], rightOrder[1]] = [rightOrder[1], rightOrder[0]];
  }

  return {
    level: cfg.id,
    min: cfg.min,
    max: cfg.max,
    pairCount: cfg.pairs,
    theme: safeTheme,
    numerals: leftOrder.map((count) => ({ id: `num-${count}`, count })),
    quantities: rightOrder.map((count) => ({ id: `qty-${count}`, count, theme: safeTheme })),
  };
}

/**
 * Validate whether a numeral card count matches a quantity card count.
 * @param {number} leftCount
 * @param {number} rightCount
 * @returns {boolean}
 */
export function isNumberMatchValid(leftCount, rightCount) {
  return Number.isInteger(leftCount) && Number.isInteger(rightCount) && leftCount === rightCount;
}

/**
 * Split a quantity `1..10` into scannable preschool rows so a 4-year-old can
 * count effortlessly without visual crowding.
 * @param {number} count
 * @returns {number[]}
 */
function getScannableRowCounts(count) {
  if (count <= 4) return [count];
  if (count === 5) return [3, 2];
  if (count === 6) return [3, 3];
  if (count === 7) return [4, 3];
  if (count === 8) return [4, 4];
  if (count === 9) return [5, 4];
  return [5, 5];
}

/** Render a filled golden star SVG for round completion. */
function renderRewardStar() {
  return `<svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true">
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"
      fill="#FACC15" stroke="#CA8A04" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`;
}

/** Build a smooth cubic Bezier curve string between two stage coordinates. */
function makeCurvePath(x1, y1, x2, y2) {
  const dx = Math.max(44, Math.abs(x2 - x1) * 0.48);
  const cx1 = x1 < x2 ? x1 + dx : x1 - dx;
  const cx2 = x1 < x2 ? x2 - dx : x2 + dx;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${y1.toFixed(1)}, ${cx2.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

/**
 * Mount the Number-to-Count Matching activity into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountNumberMatch(container) {
  let levelId = 'easy';
  let activeTheme = 'stars';
  let seedCounter = (Date.now() & 0x7fffffff) || 37;
  let round = null;
  let matchedMap = new Map(); // count -> colorHex
  let selectedCard = null; // { side: 'left'|'right', count: number } | null
  let stars = 0;
  let roundComplete = false;
  let winClipIdx = 0;
  let nextTimerId = null;
  let activeCleanupFns = [];

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const clearTimer = () => {
    if (nextTimerId !== null) {
      clearTimeout(nextTimerId);
      nextTimerId = null;
    }
  };

  const cleanupListeners = () => {
    activeCleanupFns.forEach((fn) => fn());
    activeCleanupFns = [];
  };

  const startNewRound = () => {
    clearTimer();
    seedCounter = (seedCounter + 7919) >>> 0;
    round = createNumberMatchRound(levelId, activeTheme, createSeededRng(seedCounter));
    matchedMap = new Map();
    selectedCard = null;
    roundComplete = false;
  };

  /** Compute anchor point of a card relative to the `.nm-board` stage. */
  const getCardAnchor = (boardEl, cardEl, side) => {
    const boardRect = boardEl.getBoundingClientRect();
    const cardRect = cardEl.getBoundingClientRect();
    const x = side === 'left' ? cardRect.right - boardRect.left - 8 : cardRect.left - boardRect.left + 8;
    const y = cardRect.top + cardRect.height / 2 - boardRect.top;
    return { x, y };
  };

  /** Redraw all locked SVG connector lines cleanly to match current layout size. */
  const redrawLockedLines = () => {
    const boardEl = container.querySelector('#nm-board');
    const svgEl = container.querySelector('#nm-lines-svg');
    const lockedLayer = container.querySelector('#nm-locked-lines');
    if (!boardEl || !svgEl || !lockedLayer) return;

    const rect = boardEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      svgEl.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
    }

    lockedLayer.innerHTML = '';
    matchedMap.forEach((color, count) => {
      const leftCard = boardEl.querySelector(`.nm-card[data-side="left"][data-count="${count}"]`);
      const rightCard = boardEl.querySelector(`.nm-card[data-side="right"][data-count="${count}"]`);
      if (!leftCard || !rightCard) return;

      const p1 = getCardAnchor(boardEl, leftCard, 'left');
      const p2 = getCardAnchor(boardEl, rightCard, 'right');
      const d = makeCurvePath(p1.x, p1.y, p2.x, p2.y);

      const glow = document.createElementNS(SVG_NS, 'path');
      glow.setAttribute('d', d);
      glow.setAttribute('fill', 'none');
      glow.setAttribute('stroke', color);
      glow.setAttribute('stroke-width', '14');
      glow.setAttribute('stroke-linecap', 'round');
      glow.setAttribute('opacity', '0.24');

      const line = document.createElementNS(SVG_NS, 'path');
      line.setAttribute('d', d);
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', color);
      line.setAttribute('stroke-width', '6.5');
      line.setAttribute('stroke-linecap', 'round');

      const dot1 = document.createElementNS(SVG_NS, 'circle');
      dot1.setAttribute('cx', String(p1.x));
      dot1.setAttribute('cy', String(p1.y));
      dot1.setAttribute('r', '7');
      dot1.setAttribute('fill', color);

      const dot2 = document.createElementNS(SVG_NS, 'circle');
      dot2.setAttribute('cx', String(p2.x));
      dot2.setAttribute('cy', String(p2.y));
      dot2.setAttribute('r', '7');
      dot2.setAttribute('fill', color);

      lockedLayer.appendChild(glow);
      lockedLayer.appendChild(line);
      lockedLayer.appendChild(dot1);
      lockedLayer.appendChild(dot2);
    });
  };

  /** Update temporary live drag curve inside `#nm-live-line`. */
  const setLiveLine = (p1, p2) => {
    const livePath = container.querySelector('#nm-live-line');
    const liveGlow = container.querySelector('#nm-live-glow');
    if (!livePath || !liveGlow) return;
    if (!p1 || !p2) {
      livePath.setAttribute('d', '');
      liveGlow.setAttribute('d', '');
      return;
    }
    const d = makeCurvePath(p1.x, p1.y, p2.x, p2.y);
    liveGlow.setAttribute('d', d);
    livePath.setAttribute('d', d);
  };

  /** Evaluate an attempted match between a left numeral count and right quantity count. */
  const evaluateAttempt = (leftCount, rightCount) => {
    const boardEl = container.querySelector('#nm-board');
    const feedbackEl = container.querySelector('#nm-feedback');
    if (!boardEl) return;

    const leftCard = boardEl.querySelector(`.nm-card[data-side="left"][data-count="${leftCount}"]`);
    const rightCard = boardEl.querySelector(`.nm-card[data-side="right"][data-count="${rightCount}"]`);

    if (isNumberMatchValid(leftCount, rightCount)) {
      const color = LINE_COLORS[matchedMap.size % LINE_COLORS.length];
      matchedMap.set(leftCount, color);
      selectedCard = null;

      [leftCard, rightCard].forEach((el) => {
        if (!el) return;
        el.classList.remove('selected', 'wrong', 'wobble', 'drag-target');
        el.classList.add('matched', 'bounce-pop');
        el.style.borderColor = color;
      });

      redrawLockedLines();

      if (matchedMap.size === round.pairCount) {
        roundComplete = true;
        stars += 1;
        playCelebrate();
        awardActivityStar('number_match', 1);
        const winKey = `learn.numberMatch.wins.${winClipIdx % 2}`;
        winClipIdx += 1;
        render();
        void speakKey(winKey, t(winKey), getLang());
        clearTimer();
        nextTimerId = window.setTimeout(() => {
          nextTimerId = null;
          startNewRound();
          render();
        }, 2800);
      } else {
        playSuccess();
        if (feedbackEl) {
          feedbackEl.className = 'feedback-banner ok';
          feedbackEl.textContent = `${leftCount} — ${t(`learn.counting.numbers.${leftCount}`)}!`;
        }
        void speakKey(
          `learn.counting.numbers.${leftCount}`,
          t(`learn.counting.numbers.${leftCount}`),
          getLang(),
        );
      }
    } else {
      selectedCard = null;
      boardEl.querySelectorAll('.nm-card.selected').forEach((el) => el.classList.remove('selected'));
      [leftCard, rightCard].forEach((el) => {
        if (!el) return;
        el.classList.remove('wobble');
        void el.offsetWidth;
        el.classList.add('wrong', 'wobble');
        window.setTimeout(() => {
          el.classList.remove('wrong', 'wobble');
        }, 520);
      });
      playGentleError();
      if (feedbackEl) {
        feedbackEl.className = 'feedback-banner try';
        feedbackEl.textContent = t('learn.numberMatch.tryAgain');
      }
    }
  };

  /** Render neat scannable SVG rows for a quantity card. */
  const renderQuantityIcons = (count, theme) => {
    const svg = NUMBER_MATCH_THEME_SVGS[theme] || NUMBER_MATCH_THEME_SVGS.stars;
    const rows = getScannableRowCounts(count);
    const compactClass = count >= 7 ? 'compact' : '';
    return rows
      .map(
        (rowCount) => `
          <div class="nm-qty-row ${compactClass}">
            ${Array.from({ length: rowCount }, () => `<span class="nm-qty-icon">${svg}</span>`).join('')}
          </div>`,
      )
      .join('');
  };

  const render = () => {
    cleanupListeners();

    const levelBtns = NUMBER_MATCH_LEVELS.map(
      (lvl) => `
        <button type="button" class="tier-btn ${lvl.id === levelId ? 'active' : ''}" data-nm-level="${lvl.id}">
          ${t(lvl.labelKey)}
        </button>`,
    ).join('');

    const themeBtns = NUMBER_MATCH_THEMES.map(
      (th) => `
        <button type="button" class="count-theme-btn ${th === activeTheme ? 'active' : ''}" data-nm-theme="${th}">
          <span class="count-theme-icon">${NUMBER_MATCH_THEME_SVGS[th]}</span>
          <span>${t(`learn.numberMatch.themes.${th}`)}</span>
        </button>`,
    ).join('');

    const leftCardsHtml = round.numerals
      .map((item) => {
        const matchedColor = matchedMap.get(item.count);
        const isSelected = selectedCard && selectedCard.side === 'left' && selectedCard.count === item.count;
        const styleAttr = matchedColor ? `style="border-color:${matchedColor};"` : '';
        return `
          <button
            type="button"
            class="nm-card nm-num-card ${matchedColor ? 'matched' : ''} ${isSelected ? 'selected' : ''}"
            data-side="left"
            data-count="${item.count}"
            ${styleAttr}
            aria-label="${item.count}"
          >
            <span class="nm-big-digit">${item.count}</span>
            <span class="nm-anchor-dot" aria-hidden="true"></span>
          </button>`;
      })
      .join('');

    const rightCardsHtml = round.quantities
      .map((item) => {
        const matchedColor = matchedMap.get(item.count);
        const isSelected = selectedCard && selectedCard.side === 'right' && selectedCard.count === item.count;
        const styleAttr = matchedColor ? `style="border-color:${matchedColor};"` : '';
        return `
          <button
            type="button"
            class="nm-card nm-qty-card ${matchedColor ? 'matched' : ''} ${isSelected ? 'selected' : ''}"
            data-side="right"
            data-count="${item.count}"
            ${styleAttr}
            aria-label="${item.count}"
          >
            <span class="nm-anchor-dot" aria-hidden="true"></span>
            <div class="nm-qty-group">${renderQuantityIcons(item.count, activeTheme)}</div>
          </button>`;
      })
      .join('');

    const celebrationHtml = roundComplete
      ? `
        <div class="celebration-box nm-win-box bounce-pop">
          <div class="stars-row" aria-hidden="true">
            ${renderRewardStar()}${renderRewardStar()}${renderRewardStar()}
          </div>
          <h2 style="margin:0 0 12px; font-size:1.7rem; font-weight:900;">${t('learn.numberMatch.wins.0')}</h2>
          <button type="button" id="btn-nm-next" class="pill-btn primary-btn">
            ${t('learn.numberMatch.nextRound')}
          </button>
        </div>`
      : '';

    container.innerHTML = `
      <div class="nm-panel">
        <div class="game-controls">
          ${levelBtns}
          <span class="timer-chip">${t('learn.numberMatch.starsLabel', { count: stars })}</span>
        </div>

        <div class="count-theme-bar">${themeBtns}</div>

        <h2 class="quiz-question" style="margin-bottom:4px;">${t('learn.numberMatch.prompt')}</h2>
        <p class="activity-hint" style="margin-top:0;">${t('learn.numberMatch.hint')}</p>

        <div class="nm-board" id="nm-board">
          <div class="nm-column nm-col-left">${leftCardsHtml}</div>
          <div class="nm-column nm-col-right">${rightCardsHtml}</div>
          <svg class="nm-lines-svg" id="nm-lines-svg" aria-hidden="true">
            <g id="nm-locked-lines"></g>
            <path id="nm-live-glow" d="" fill="none" stroke="#6366F1" stroke-width="15" stroke-linecap="round" opacity="0.28"/>
            <path id="nm-live-line" d="" fill="none" stroke="#4F46E5" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="10 8"/>
          </svg>
        </div>

        <div id="nm-feedback" class="feedback-banner" aria-live="polite"></div>
        ${celebrationHtml}
      </div>
    `;

    // Wire difficulty buttons
    container.querySelectorAll('[data-nm-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLevel = btn.getAttribute('data-nm-level');
        if (!nextLevel || nextLevel === levelId) return;
        playPop();
        levelId = nextLevel;
        startNewRound();
        render();
      });
    });

    // Wire theme pills
    container.querySelectorAll('[data-nm-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTheme = btn.getAttribute('data-nm-theme');
        if (!nextTheme || nextTheme === activeTheme) return;
        playPop();
        activeTheme = nextTheme;
        round = {
          ...round,
          theme: activeTheme,
          quantities: round.quantities.map((q) => ({ ...q, theme: activeTheme })),
        };
        render();
      });
    });

    // Wire Next Round button
    container.querySelector('#btn-nm-next')?.addEventListener('click', () => {
      clearTimer();
      playPop();
      startNewRound();
      render();
    });

    // Wire dual interaction: Finger/Stylus Line-Draw + Tap-to-Connect
    const boardEl = container.querySelector('#nm-board');
    if (boardEl) {
      let dragState = null;

      /** Generous drop hit-test against opposite-side unmatched cards (+/- 20px padding). */
      const findOppositeCardAt = (originSide, clientX, clientY) => {
        const targetSide = originSide === 'left' ? 'right' : 'left';
        const candidates = boardEl.querySelectorAll(`.nm-card[data-side="${targetSide}"]:not(.matched)`);
        const pad = 20;
        let bestCard = null;
        let bestDist = Infinity;
        candidates.forEach((card) => {
          const r = card.getBoundingClientRect();
          if (
            clientX >= r.left - pad &&
            clientX <= r.right + pad &&
            clientY >= r.top - pad &&
            clientY <= r.bottom + pad
          ) {
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            const d = Math.hypot(clientX - cx, clientY - cy);
            if (d < bestDist) {
              bestDist = d;
              bestCard = card;
            }
          }
        });
        return bestCard;
      };

      const clearDragHighlight = () => {
        boardEl.querySelectorAll('.nm-card.drag-target').forEach((el) => el.classList.remove('drag-target'));
      };

      const handleTapCard = (side, count, cardEl) => {
        if (roundComplete || matchedMap.has(count)) return;
        if (!selectedCard) {
          selectedCard = { side, count };
          playPop();
          cardEl.classList.add('selected');
          return;
        }
        if (selectedCard.side === side && selectedCard.count === count) {
          selectedCard = null;
          playPop();
          cardEl.classList.remove('selected');
          return;
        }
        if (selectedCard.side === side) {
          boardEl.querySelectorAll('.nm-card.selected').forEach((el) => el.classList.remove('selected'));
          selectedCard = { side, count };
          playPop();
          cardEl.classList.add('selected');
          return;
        }
        const leftCount = side === 'left' ? count : selectedCard.count;
        const rightCount = side === 'right' ? count : selectedCard.count;
        evaluateAttempt(leftCount, rightCount);
      };

      boardEl.querySelectorAll('.nm-card').forEach((cardEl) => {
        cardEl.addEventListener('pointerdown', (event) => {
          if (roundComplete) return;
          if (event.button !== 0 && event.pointerType === 'mouse') return;
          const side = cardEl.getAttribute('data-side');
          const count = Number(cardEl.getAttribute('data-count'));
          if (!side || matchedMap.has(count)) return;

          event.preventDefault();
          const anchor = getCardAnchor(boardEl, cardEl, side);
          dragState = {
            pointerId: event.pointerId,
            side,
            count,
            cardEl,
            startClientX: event.clientX,
            startClientY: event.clientY,
            anchor,
            isDragging: false,
            hoveredTarget: null,
          };
          try {
            cardEl.setPointerCapture(event.pointerId);
          } catch (error) {
            console.warn('[KidNet NumberMatch] setPointerCapture skipped:', error);
          }
        });
      });

      const onPointerMove = (event) => {
        if (!dragState || dragState.pointerId !== event.pointerId) return;
        const moveDist = Math.hypot(
          event.clientX - dragState.startClientX,
          event.clientY - dragState.startClientY,
        );
        if (!dragState.isDragging && moveDist > 10) {
          dragState.isDragging = true;
          playPop();
          boardEl.querySelectorAll('.nm-card.selected').forEach((el) => el.classList.remove('selected'));
          selectedCard = null;
          dragState.cardEl.classList.add('selected');
        }
        if (!dragState.isDragging) return;

        const boardRect = boardEl.getBoundingClientRect();
        const curPt = {
          x: event.clientX - boardRect.left,
          y: event.clientY - boardRect.top,
        };
        const hitCard = findOppositeCardAt(dragState.side, event.clientX, event.clientY);
        clearDragHighlight();
        dragState.hoveredTarget = hitCard;
        if (hitCard) {
          hitCard.classList.add('drag-target');
          const targetSide = hitCard.getAttribute('data-side');
          setLiveLine(dragState.anchor, getCardAnchor(boardEl, hitCard, targetSide));
        } else {
          setLiveLine(dragState.anchor, curPt);
        }
      };

      const finishPointer = (event) => {
        if (!dragState || dragState.pointerId !== event.pointerId) return;
        const state = dragState;
        dragState = null;
        clearDragHighlight();
        setLiveLine(null, null);

        if (!state.isDragging) {
          // Short tap -> Tap-to-Connect flow
          handleTapCard(state.side, state.count, state.cardEl);
          return;
        }

        state.cardEl.classList.remove('selected');
        const dropCard =
          state.hoveredTarget || findOppositeCardAt(state.side, event.clientX, event.clientY);
        if (!dropCard) {
          return;
        }
        const dropCount = Number(dropCard.getAttribute('data-count'));
        const leftCount = state.side === 'left' ? state.count : dropCount;
        const rightCount = state.side === 'right' ? state.count : dropCount;
        evaluateAttempt(leftCount, rightCount);
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', finishPointer);
      window.addEventListener('pointercancel', finishPointer);
      window.addEventListener('resize', redrawLockedLines);

      activeCleanupFns.push(() => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', finishPointer);
        window.removeEventListener('pointercancel', finishPointer);
        window.removeEventListener('resize', redrawLockedLines);
      });

      // Defer line coordinate sync to next animation frame after DOM layout settles
      const rafId = window.requestAnimationFrame(() => redrawLockedLines());
      activeCleanupFns.push(() => window.cancelAnimationFrame(rafId));
    }
  };

  startNewRound();
  render();
  void speakKey('learn.numberMatch.prompt', t('learn.numberMatch.prompt'), getLang());

  return () => {
    clearTimer();
    cleanupListeners();
    stopSpeech();
  };
}
