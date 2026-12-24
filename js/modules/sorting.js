/**
 * Offline KidNet — Play Sub-module: Shape & Color Sorting Game.
 *
 * Two toddler-friendly modes: Sort by Color (Red, Blue, Yellow, Green baskets)
 * and Sort by Shape (Circle, Square, Triangle, Star baskets). Supports both
 * direct tap-the-basket (primary interaction) and finger/stylus drag-and-drop.
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playSuccess,
  playGentleError,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { renderSortShapeSvg, renderBasketShapeIcon } from '../data/svg_library.js';
import { awardActivityStar } from '../core/state.js';

export const SORT_COLORS = [
  { id: 'red', hex: '#EF4444' },
  { id: 'blue', hex: '#3B82F6' },
  { id: 'yellow', hex: '#FACC15' },
  { id: 'green', hex: '#22C55E' },
];

export const SORT_SHAPES = ['circle', 'square', 'triangle', 'star'];

/**
 * Deterministically generate a sorting round for `'color'` or `'shape'` mode.
 * @param {'color'|'shape'} mode
 * @param {number} roundIndex
 */
export function generateSortingRound(mode, roundIndex) {
  const safeMode = mode === 'shape' ? 'shape' : 'color';
  const safeIdx = Math.abs(Math.floor(Number(roundIndex) || 0));

  const colorObj = SORT_COLORS[safeIdx % SORT_COLORS.length];
  const shape = SORT_SHAPES[(safeIdx * 3 + 1) % SORT_SHAPES.length];

  const baskets =
    safeMode === 'color'
      ? SORT_COLORS.map((c) => ({ id: c.id, kind: 'color', hex: c.hex, shape: 'circle' }))
      : SORT_SHAPES.map((s) => ({ id: s, kind: 'shape', hex: '#6366F1', shape: s }));

  const expectedBasketId = safeMode === 'color' ? colorObj.id : shape;

  return {
    mode: safeMode,
    item: {
      color: colorObj.id,
      colorHex: colorObj.hex,
      shape,
      svg: renderSortShapeSvg(shape, colorObj.hex, 118),
    },
    baskets,
    expectedBasketId,
  };
}

/**
 * Validate whether the chosen basket matches the active sorting rule.
 * @param {{ expectedBasketId: string }} round
 * @param {string} basketId
 * @returns {boolean}
 */
export function checkSortingAnswer(round, basketId) {
  return Boolean(round && typeof basketId === 'string' && round.expectedBasketId === basketId);
}

/**
 * Mount the Shape & Color Sorting game into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountSorting(container) {
  let mode = 'color'; // 'color' | 'shape'
  let roundIndex = 0;
  let stars = 0;
  let solved = false;
  let nextTimerId = null;
  let activeDragCleanup = null;

  const clearTimer = () => {
    if (nextTimerId !== null) {
      clearTimeout(nextTimerId);
      nextTimerId = null;
    }
  };

  const cleanupDrag = () => {
    if (activeDragCleanup) {
      activeDragCleanup();
      activeDragCleanup = null;
    }
  };

  const speakModePrompt = () => {
    if (mode === 'color') {
      void speakKey('play.sorting.promptColor', t('play.sorting.promptColor'), getLang());
    } else {
      void speakKey('play.sorting.promptShape', t('play.sorting.promptShape'), getLang());
    }
  };

  const handlePickBasket = (basketId, basketEl, round) => {
    if (solved) return;
    const feedback = container.querySelector('#sorting-feedback');
    if (checkSortingAnswer(round, basketId)) {
      solved = true;
      stars += 1;
      basketEl?.classList.add('correct', 'bounce-pop');
      container.querySelector('#sorting-item-card')?.classList.add('bounce-pop');
      playSuccess();
      awardActivityStar('sorting', 1);
      if (feedback) {
        feedback.className = 'feedback-banner ok';
        feedback.textContent = t('play.sorting.correct');
      }
      clearTimer();
      nextTimerId = window.setTimeout(() => {
        nextTimerId = null;
        roundIndex += 1;
        solved = false;
        render();
      }, 950);
    } else {
      if (basketEl) {
        basketEl.classList.remove('wobble');
        void basketEl.offsetWidth;
        basketEl.classList.add('wrong', 'wobble');
      }
      playGentleError();
      if (feedback) {
        feedback.className = 'feedback-banner try';
        feedback.textContent = t('play.sorting.tryAgain');
      }
    }
  };

  const render = () => {
    cleanupDrag();
    const round = generateSortingRound(mode, roundIndex);
    const promptText =
      mode === 'color' ? t('play.sorting.promptColor') : t('play.sorting.promptShape');

    const basketsHtml = round.baskets
      .map((basket) => {
        const label =
          basket.kind === 'color'
            ? t(`play.sorting.colors.${basket.id}`)
            : t(`play.sorting.shapes.${basket.id}`);
        const styleAttr =
          basket.kind === 'color'
            ? `style="border-color:${basket.hex}; background:${basket.hex}22;"`
            : '';
        const iconHtml =
          basket.kind === 'color'
            ? `<span class="sort-basket-dot" style="background:${basket.hex};"></span>`
            : renderBasketShapeIcon(basket.shape, basket.hex);
        return `
          <button
            type="button"
            class="sort-basket"
            data-basket-id="${basket.id}"
            ${styleAttr}
            aria-label="${label}"
          >
            <span class="sort-basket-icon">${iconHtml}</span>
            <span class="sort-basket-label">${label}</span>
          </button>`;
      })
      .join('');

    container.innerHTML = `
      <div class="sorting-panel">
        <div class="game-controls">
          <button type="button" class="tier-btn ${mode === 'color' ? 'active' : ''}" data-sort-mode="color">
            ${t('play.sorting.modeColor')}
          </button>
          <button type="button" class="tier-btn ${mode === 'shape' ? 'active' : ''}" data-sort-mode="shape">
            ${t('play.sorting.modeShape')}
          </button>
          <span class="timer-chip">${t('play.sorting.starsLabel', { score: stars })}</span>
        </div>
        <h2 class="quiz-question" style="margin-bottom:6px;">${promptText}</h2>
        <p class="activity-hint" style="margin-top:0;">${t('play.sorting.hint')}</p>
        <div class="sort-item-stage">
          <div id="sorting-item-card" class="sort-item-card" role="img" aria-label="${round.item.color} ${round.item.shape}">
            ${round.item.svg}
          </div>
        </div>
        <div class="sort-baskets-grid">${basketsHtml}</div>
        <div id="sorting-feedback" class="feedback-banner" aria-live="polite"></div>
      </div>
    `;

    container.querySelectorAll('[data-sort-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-sort-mode');
        if (nextMode === mode) return;
        clearTimer();
        playPop();
        mode = nextMode;
        roundIndex = 0;
        solved = false;
        render();
        speakModePrompt();
      });
    });

    container.querySelectorAll('.sort-basket[data-basket-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-basket-id');
        if (id) {
          handlePickBasket(id, btn, round);
        }
      });
    });

    // Optional finger/stylus drag-and-drop alongside direct basket tapping.
    const itemCard = container.querySelector('#sorting-item-card');
    if (itemCard) {
      let draggingPointerId = null;
      let startX = 0;
      let startY = 0;
      let hoveredBasket = null;

      const onPointerMove = (event) => {
        if (draggingPointerId !== event.pointerId) return;
        const dx = event.clientX - startX;
        const dy = event.clientY - startY;
        itemCard.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;

        const prevVisibility = itemCard.style.pointerEvents;
        itemCard.style.pointerEvents = 'none';
        const hit = document.elementFromPoint(event.clientX, event.clientY);
        itemCard.style.pointerEvents = prevVisibility;

        const nextBasket = hit ? hit.closest('.sort-basket') : null;
        if (hoveredBasket && hoveredBasket !== nextBasket) {
          hoveredBasket.classList.remove('drag-over');
        }
        hoveredBasket = nextBasket;
        if (hoveredBasket) {
          hoveredBasket.classList.add('drag-over');
        }
      };

      const finishDrag = (event) => {
        if (draggingPointerId !== event.pointerId) return;
        draggingPointerId = null;
        itemCard.classList.remove('dragging');
        itemCard.style.transform = '';
        if (hoveredBasket) {
          const basketEl = hoveredBasket;
          const id = basketEl.getAttribute('data-basket-id');
          basketEl.classList.remove('drag-over');
          hoveredBasket = null;
          if (id) {
            handlePickBasket(id, basketEl, round);
          }
        }
      };

      itemCard.addEventListener('pointerdown', (event) => {
        if (solved || draggingPointerId !== null) return;
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        event.preventDefault();
        draggingPointerId = event.pointerId;
        startX = event.clientX;
        startY = event.clientY;
        itemCard.classList.add('dragging');
        try {
          itemCard.setPointerCapture(event.pointerId);
        } catch (error) {
          console.warn('[KidNet Sorting] setPointerCapture skipped:', error);
        }
      });

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', finishDrag);

      activeDragCleanup = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', finishDrag);
        window.removeEventListener('pointercancel', finishDrag);
      };
    }
  };

  render();
  speakModePrompt();

  return () => {
    clearTimer();
    cleanupDrag();
    stopSpeech();
  };
}
