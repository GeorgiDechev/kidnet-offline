/**
 * Offline KidNet — Play Sub-module: Shadow Match Game.
 *
 * Displays a high-contrast dark silhouette of a vehicle, dinosaur, or animal
 * at the top and 4 colorful candidate cards below. Tapping the matching card
 * illuminates the silhouette with a joyful chime and gentle praise.
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playSuccess,
  playGentleError,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { SHADOW_ITEMS } from '../data/svg_library.js';
import { awardActivityStar } from '../core/state.js';

/** Deterministic LCG helper for reproducible round generation. */
function nextRand(state) {
  const next = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return { state: next, value: next };
}

/**
 * Deterministically generate a Shadow Match round.
 * Clamps `optionCount` to 3..4 and guarantees distinct options containing `target`.
 * @param {number} roundIndex
 * @param {number} [optionCount=4]
 * @returns {{ target: { id: string, group: string, svg: string }, options: Array<{ id: string, group: string, svg: string }> }}
 */
export function generateShadowRound(roundIndex, optionCount = 4) {
  const count = Math.max(3, Math.min(4, Math.floor(optionCount)));
  const safeRound = Math.abs(Math.floor(Number(roundIndex) || 0));
  const targetIdx = safeRound % SHADOW_ITEMS.length;
  const target = SHADOW_ITEMS[targetIdx];

  let rng = (safeRound * 2654435761 + 1013904223) >>> 0;
  const pickedIndices = new Set([targetIdx]);
  while (pickedIndices.size < count) {
    const r = nextRand(rng);
    rng = r.state;
    pickedIndices.add(r.value % SHADOW_ITEMS.length);
  }

  const options = Array.from(pickedIndices).map((idx) => SHADOW_ITEMS[idx]);
  for (let i = options.length - 1; i > 0; i -= 1) {
    const r = nextRand(rng);
    rng = r.state;
    const j = r.value % (i + 1);
    [options[i], options[j]] = [options[j], options[i]];
  }

  return { target, options };
}

/**
 * Mount the Shadow Match game into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountShadowMatch(container) {
  let roundIndex = 0;
  let stars = 0;
  let solved = false;
  let advanceTimerId = null;

  const clearTimer = () => {
    if (advanceTimerId !== null) {
      clearTimeout(advanceTimerId);
      advanceTimerId = null;
    }
  };

  const render = () => {
    const round = generateShadowRound(roundIndex, 4);
    const optionsHtml = round.options
      .map(
        (item) => `
          <button
            type="button"
            class="shadow-option-card"
            data-shadow-id="${item.id}"
            aria-label="${item.id}"
          >
            ${item.svg}
          </button>`,
      )
      .join('');

    container.innerHTML = `
      <div class="shadow-panel">
        <div class="game-controls">
          <span class="quiz-progress">${t('play.shadow.roundLabel', { current: roundIndex + 1 })}</span>
          <span class="timer-chip">${t('play.shadow.starsLabel', { score: stars })}</span>
        </div>
        <h2 class="quiz-question">${t('play.shadow.prompt')}</h2>
        <div class="shadow-stage ${solved ? 'revealed' : ''}" id="shadow-target-stage">
          <div class="shadow-silhouette ${solved ? 'revealed' : ''}">
            ${round.target.svg}
          </div>
        </div>
        <div class="shadow-options-grid">${optionsHtml}</div>
        <div id="shadow-feedback" class="feedback-banner" aria-live="polite"></div>
        <div style="text-align:center;">
          <button type="button" id="btn-shadow-next" class="pill-btn primary-btn" ${solved ? '' : 'hidden'}>
            ${t('play.shadow.nextRound')}
          </button>
        </div>
      </div>
    `;

    container.querySelectorAll('.shadow-option-card[data-shadow-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (solved) return;
        const pickedId = btn.getAttribute('data-shadow-id');
        const feedback = container.querySelector('#shadow-feedback');
        if (pickedId === round.target.id) {
          solved = true;
          stars += 1;
          btn.classList.add('correct', 'bounce-pop');
          const stage = container.querySelector('#shadow-target-stage');
          const silhouette = container.querySelector('.shadow-silhouette');
          stage?.classList.add('revealed');
          silhouette?.classList.add('revealed');
          playSuccess();
          awardActivityStar('shadow_match', 1);
          if (feedback) {
            feedback.className = 'feedback-banner ok';
            feedback.textContent = t('play.shadow.correct');
          }
          void speakKey('play.oddCorrect', t('play.shadow.correct'), getLang());
          const nextBtn = container.querySelector('#btn-shadow-next');
          if (nextBtn) nextBtn.hidden = false;

          clearTimer();
          advanceTimerId = window.setTimeout(() => {
            advanceTimerId = null;
            roundIndex += 1;
            solved = false;
            render();
          }, 1350);
        } else {
          btn.classList.remove('wobble');
          void btn.offsetWidth;
          btn.classList.add('wrong', 'wobble');
          playGentleError();
          if (feedback) {
            feedback.className = 'feedback-banner try';
            feedback.textContent = t('play.shadow.tryAgain');
          }
        }
      });
    });

    container.querySelector('#btn-shadow-next')?.addEventListener('click', () => {
      clearTimer();
      playPop();
      roundIndex += 1;
      solved = false;
      render();
    });
  };

  render();
  void speakKey('play.shadow.prompt', t('play.shadow.prompt'), getLang());

  return () => {
    clearTimer();
    stopSpeech();
  };
}
