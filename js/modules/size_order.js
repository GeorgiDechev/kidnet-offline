/**
 * Offline KidNet — Learn Sub-module: Size Ordering (Smallest -> Medium -> Largest).
 *
 * Preschool visual size comparison game with 8 curated real-world sets:
 * 1. Mouse -> Dog -> Elephant
 * 2. Bicycle -> Car -> Rocket
 * 3. Moon -> Earth -> Sun
 * 4. Ant -> Frog -> Whale
 * 5. Sprout -> Flower -> Tree
 * 6. Chick -> Penguin -> Eagle
 * 7. Toy Car -> Bus -> Train
 * 8. Pebble -> Hill -> Mountain
 *
 * Supports both direct tap-to-place (fills active/next open pedestal) and
 * finger/stylus drag-and-drop (`PointerEvent`) onto the 3 growing pedestals.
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
import { SIZE_ORDER_SVGS } from '../data/svg_library.js';
import { awardActivityStar } from '../core/state.js';

const SIZE_TIERS = [
  { rank: 0, sizeKey: 'small', visualScale: 0.56 },
  { rank: 1, sizeKey: 'medium', visualScale: 0.78 },
  { rank: 2, sizeKey: 'large', visualScale: 1.0 },
];

/** 8 curated preschool Size Ordering sets, each ordered strictly [small, medium, large]. */
export const SIZE_ORDER_SETS = [
  { id: 'animals_land', items: ['mouse', 'dog', 'elephant'] },
  { id: 'transport_speed', items: ['bicycle', 'car', 'rocket'] },
  { id: 'space_bodies', items: ['moon', 'earth', 'sun'] },
  { id: 'water_creatures', items: ['ant', 'frog', 'whale'] },
  { id: 'plants', items: ['sprout', 'flower', 'tree'] },
  { id: 'birds', items: ['chick', 'penguin', 'eagle'] },
  { id: 'city_vehicles', items: ['toy_car', 'bus', 'train'] },
  { id: 'landforms', items: ['pebble', 'hill', 'mountain'] },
];

/** Deterministic seeded RNG in `[0, 1)`. */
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
 * Pure round generator for Size Ordering.
 * Cycles cleanly through all 8 curated sets, returns the strictly ordered
 * `[small, medium, large]` array with proportional scales + SVGs + i18n keys,
 * and a shuffled `choices` array guaranteed not to start already solved.
 *
 * @param {number} [roundIndex=0]
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {{
 *   setId: string,
 *   orderedItems: Array<{
 *     id: string,
 *     sizeRank: number,
 *     sizeKey: 'small'|'medium'|'large',
 *     labelKey: string,
 *     svg: string,
 *     visualScale: number
 *   }>,
 *   choices: Array<{
 *     id: string,
 *     sizeRank: number,
 *     sizeKey: 'small'|'medium'|'large',
 *     labelKey: string,
 *     svg: string,
 *     visualScale: number
 *   }>
 * }}
 */
export function createSizeOrderRound(roundIndex = 0, rng = Math.random) {
  const safeIdx = Math.abs(Math.floor(Number(roundIndex) || 0));
  const setDef = SIZE_ORDER_SETS[safeIdx % SIZE_ORDER_SETS.length];
  const nextRand = normalizeRng(rng);

  const orderedItems = setDef.items.map((itemId, idx) => {
    const tier = SIZE_TIERS[idx];
    return {
      id: itemId,
      sizeRank: tier.rank,
      sizeKey: tier.sizeKey,
      labelKey: `learn.sizeOrder.items.${itemId}`,
      svg: SIZE_ORDER_SVGS[itemId] || '',
      visualScale: tier.visualScale,
    };
  });

  const choices = orderedItems.slice();
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(Math.max(0, nextRand()) * (i + 1)));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  // Ensure choices never start already in [small, medium, large] order
  if (choices.every((item, idx) => item.sizeRank === idx)) {
    [choices[0], choices[2]] = [choices[2], choices[0]];
  }

  return {
    setId: setDef.id,
    orderedItems,
    choices,
  };
}

/**
 * Check whether placing `itemId` into `slotIndex` (`0=small, 1=medium, 2=large`)
 * matches the active round's true size order.
 *
 * @param {{ orderedItems: Array<{ id: string }> }} round
 * @param {number} slotIndex
 * @param {string} itemId
 * @returns {boolean}
 */
export function isSizePlacementCorrect(round, slotIndex, itemId) {
  if (!round || !Array.isArray(round.orderedItems) || round.orderedItems.length !== 3) {
    return false;
  }
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 2) {
    return false;
  }
  return typeof itemId === 'string' && round.orderedItems[slotIndex].id === itemId;
}

/**
 * Validate a complete 3-slot solution array `[smallId, mediumId, largeId]`.
 * @param {{ orderedItems: Array<{ id: string }> }} round
 * @param {Array<string | null>} placedIds
 * @returns {boolean}
 */
export function validateSizeOrderSolution(round, placedIds) {
  if (!Array.isArray(placedIds) || placedIds.length !== 3) {
    return false;
  }
  return placedIds.every((id, idx) => isSizePlacementCorrect(round, idx, id));
}

/** Render a filled golden reward star SVG. */
function renderRewardStar() {
  return `<svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true">
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"
      fill="#FACC15" stroke="#CA8A04" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`;
}

/**
 * Mount the Size Ordering activity into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountSizeOrder(container) {
  let roundIndex = 0;
  let seedCounter = (Date.now() & 0x7fffffff) || 53;
  let round = null;
  let placed = [null, null, null]; // item objects placed in slots 0, 1, 2
  let activeSlot = 0; // targeted open slot for tap-to-place
  let stars = 0;
  let solved = false;
  let winClipIdx = 0;
  let nextTimerId = null;
  let activeCleanupFns = [];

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

  const findNextOpenSlot = () => placed.findIndex((item) => item === null);

  const startRound = (nextIndex) => {
    clearTimer();
    roundIndex = nextIndex;
    seedCounter = (seedCounter + 104723) >>> 0;
    round = createSizeOrderRound(roundIndex, createSeededRng(seedCounter));
    placed = [null, null, null];
    activeSlot = 0;
    solved = false;
  };

  const attemptPlacement = (slotIdx, itemId, sourceCardEl, pedestalEl) => {
    if (solved || placed[slotIdx] !== null) return;
    const feedback = container.querySelector('#size-order-feedback');
    const itemObj = round.orderedItems.find((it) => it.id === itemId);
    if (!itemObj) return;

    if (isSizePlacementCorrect(round, slotIdx, itemId)) {
      placed[slotIdx] = itemObj;
      const nextOpen = findNextOpenSlot();
      activeSlot = nextOpen === -1 ? 0 : nextOpen;

      if (validateSizeOrderSolution(round, placed.map((it) => (it ? it.id : null)))) {
        solved = true;
        stars += 1;
        playCelebrate();
        awardActivityStar('size_order', 1);
        const winKey = `learn.sizeOrder.wins.${winClipIdx % 2}`;
        winClipIdx += 1;
        render();
        void speakKey(winKey, t(winKey), getLang());
        clearTimer();
        nextTimerId = window.setTimeout(() => {
          nextTimerId = null;
          startRound(roundIndex + 1);
          render();
        }, 2800);
      } else {
        playSuccess();
        render();
        const updatedFeedback = container.querySelector('#size-order-feedback');
        if (updatedFeedback) {
          updatedFeedback.className = 'feedback-banner ok';
          updatedFeedback.textContent = t('learn.sizeOrder.slotCorrect');
        }
      }
    } else {
      [sourceCardEl, pedestalEl].forEach((el) => {
        if (!el) return;
        el.classList.remove('wobble');
        void el.offsetWidth;
        el.classList.add('wrong', 'wobble');
        window.setTimeout(() => el.classList.remove('wrong', 'wobble'), 520);
      });
      playGentleError();
      if (feedback) {
        feedback.className = 'feedback-banner try';
        feedback.textContent = t('learn.sizeOrder.tryAgain');
      }
      void speakKey('learn.sizeOrder.tryAgain', t('learn.sizeOrder.tryAgain'), getLang());
    }
  };

  const render = () => {
    cleanupListeners();

    const placedIds = new Set(placed.filter(Boolean).map((it) => it.id));

    const pedestalsHtml = SIZE_TIERS.map((tier, idx) => {
      const placedItem = placed[idx];
      const isTarget = !solved && !placedItem && idx === activeSlot;
      const arrowHtml = idx < 2 ? '<span class="size-order-arrow" aria-hidden="true">→</span>' : '';
      const innerHtml = placedItem
        ? `
          <div class="size-svg-box bounce-pop" style="transform:scale(${placedItem.visualScale});">
            ${placedItem.svg}
          </div>
          <span class="size-item-name">${t(placedItem.labelKey)}</span>`
        : `<span class="size-slot-placeholder" aria-hidden="true">?</span>`;

      return `
        <div class="size-pedestal-wrap">
          <button
            type="button"
            class="size-pedestal size-pedestal-${tier.sizeKey} ${placedItem ? 'filled' : ''} ${isTarget ? 'active-target' : ''}"
            data-slot-idx="${idx}"
            aria-label="${t(`learn.sizeOrder.slots.${tier.sizeKey}`)}"
          >
            <div class="size-pedestal-body">${innerHtml}</div>
            <span class="size-pedestal-label">${t(`learn.sizeOrder.slots.${tier.sizeKey}`)}</span>
          </button>
          ${arrowHtml}
        </div>`;
    }).join('');

    const choicesHtml = round.choices
      .map((item) => {
        const isUsed = placedIds.has(item.id);
        return `
          <button
            type="button"
            class="size-choice-card ${isUsed ? 'placed' : ''}"
            data-item-id="${item.id}"
            ${isUsed ? 'disabled aria-hidden="true"' : ''}
            aria-label="${t(item.labelKey)}"
          >
            <div class="size-svg-stage">
              <div class="size-svg-box" style="transform:scale(${item.visualScale});">
                ${item.svg}
              </div>
            </div>
            <span class="size-item-name">${t(item.labelKey)}</span>
          </button>`;
      })
      .join('');

    const celebrationHtml = solved
      ? `
        <div class="celebration-box size-win-box bounce-pop">
          <div class="stars-row" aria-hidden="true">
            ${renderRewardStar()}${renderRewardStar()}${renderRewardStar()}
          </div>
          <h2 style="margin:0 0 12px; font-size:1.7rem; font-weight:900;">${t('learn.sizeOrder.wins.0')}</h2>
          <button type="button" id="btn-size-next" class="pill-btn primary-btn">
            ${t('learn.sizeOrder.nextSet')}
          </button>
        </div>`
      : '';

    container.innerHTML = `
      <div class="size-order-panel">
        <div class="game-controls">
          <span class="quiz-progress">${t('learn.sizeOrder.setProgress', {
            current: (roundIndex % SIZE_ORDER_SETS.length) + 1,
            total: SIZE_ORDER_SETS.length,
          })}</span>
          <span class="timer-chip">${t('learn.sizeOrder.starsLabel', { count: stars })}</span>
        </div>

        <h2 class="quiz-question" style="margin-bottom:4px;">${t('learn.sizeOrder.prompt')}</h2>
        <p class="activity-hint" style="margin-top:0;">${t('learn.sizeOrder.hint')}</p>

        <div class="size-pedestals-row" id="size-pedestals-row">${pedestalsHtml}</div>
        <div class="size-choices-row" id="size-choices-row">${choicesHtml}</div>
        <div id="size-order-feedback" class="feedback-banner" aria-live="polite"></div>
        ${celebrationHtml}
      </div>
    `;

    // Wire pedestal clicks so child can choose which open slot to fill next
    container.querySelectorAll('.size-pedestal[data-slot-idx]').forEach((pedestalBtn) => {
      pedestalBtn.addEventListener('click', () => {
        if (solved) return;
        const idx = Number(pedestalBtn.getAttribute('data-slot-idx'));
        if (placed[idx] !== null) return;
        playPop();
        activeSlot = idx;
        container.querySelectorAll('.size-pedestal').forEach((el) => {
          el.classList.toggle('active-target', Number(el.getAttribute('data-slot-idx')) === activeSlot);
        });
      });
    });

    // Wire Next Set button
    container.querySelector('#btn-size-next')?.addEventListener('click', () => {
      clearTimer();
      playPop();
      startRound(roundIndex + 1);
      render();
    });

    // Wire dual Tap-to-Place and Drag-and-Drop on each choice card
    let dragState = null;

    const findHoveredPedestal = (clientX, clientY) => {
      const pedestals = container.querySelectorAll('.size-pedestal:not(.filled)');
      const pad = 16;
      for (const el of pedestals) {
        const r = el.getBoundingClientRect();
        if (
          clientX >= r.left - pad &&
          clientX <= r.right + pad &&
          clientY >= r.top - pad &&
          clientY <= r.bottom + pad
        ) {
          return el;
        }
      }
      return null;
    };

    const clearHover = () => {
      container.querySelectorAll('.size-pedestal.drag-over').forEach((el) => el.classList.remove('drag-over'));
    };

    container.querySelectorAll('.size-choice-card[data-item-id]:not(.placed)').forEach((cardEl) => {
      cardEl.addEventListener('pointerdown', (event) => {
        if (solved || dragState) return;
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        const itemId = cardEl.getAttribute('data-item-id');
        if (!itemId) return;

        event.preventDefault();
        dragState = {
          pointerId: event.pointerId,
          itemId,
          cardEl,
          startX: event.clientX,
          startY: event.clientY,
          isDragging: false,
          hoveredPedestal: null,
        };
        try {
          cardEl.setPointerCapture(event.pointerId);
        } catch (error) {
          console.warn('[KidNet SizeOrder] setPointerCapture skipped:', error);
        }
      });
    });

    const onPointerMove = (event) => {
      if (!dragState || dragState.pointerId !== event.pointerId) return;
      const dx = event.clientX - dragState.startX;
      const dy = event.clientY - dragState.startY;
      if (!dragState.isDragging && Math.hypot(dx, dy) > 10) {
        dragState.isDragging = true;
        dragState.cardEl.classList.add('dragging');
      }
      if (!dragState.isDragging) return;

      dragState.cardEl.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
      const hitPedestal = findHoveredPedestal(event.clientX, event.clientY);
      clearHover();
      dragState.hoveredPedestal = hitPedestal;
      if (hitPedestal) {
        hitPedestal.classList.add('drag-over');
      }
    };

    const finishPointer = (event) => {
      if (!dragState || dragState.pointerId !== event.pointerId) return;
      const state = dragState;
      dragState = null;
      clearHover();
      state.cardEl.classList.remove('dragging');
      state.cardEl.style.transform = '';

      if (!state.isDragging) {
        // Direct tap -> place into active open slot
        const targetSlot = placed[activeSlot] === null ? activeSlot : findNextOpenSlot();
        if (targetSlot === -1) return;
        const pedestalEl = container.querySelector(`.size-pedestal[data-slot-idx="${targetSlot}"]`);
        attemptPlacement(targetSlot, state.itemId, state.cardEl, pedestalEl);
        return;
      }

      const dropPedestal = state.hoveredPedestal || findHoveredPedestal(event.clientX, event.clientY);
      if (dropPedestal) {
        const slotIdx = Number(dropPedestal.getAttribute('data-slot-idx'));
        attemptPlacement(slotIdx, state.itemId, state.cardEl, dropPedestal);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);

    activeCleanupFns.push(() => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishPointer);
      window.removeEventListener('pointercancel', finishPointer);
    });
  };

  startRound(0);
  render();
  void speakKey('learn.sizeOrder.prompt', t('learn.sizeOrder.prompt'), getLang());

  return () => {
    clearTimer();
    cleanupListeners();
    stopSpeech();
  };
}
