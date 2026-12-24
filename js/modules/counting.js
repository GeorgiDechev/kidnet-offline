/**
 * Offline KidNet — Learn Sub-module: Counting 1–10 Studio.
 *
 * Interactive visual counting studio supporting 4 switchable SVG object themes
 * (stars, apples, rockets, dinosaurs), sequential pop-in animations, spoken
 * numbers (1–10), and a "Count & Tap!" 4-choice mini-challenge.
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playSuccess,
  playGentleError,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { COUNTING_THEME_SVGS } from '../data/svg_library.js';

export const COUNTING_THEMES = ['stars', 'apples', 'rockets', 'dinosaurs'];

/** Deterministic LCG helper for reproducible quiz rounds. */
function nextRand(state) {
  const next = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return { state: next, value: next };
}

/**
 * Deterministically generate a "Count & Tap!" challenge round.
 * Always yields a count in `1..10` and 4 distinct choices containing `count`.
 * @param {number} seed
 * @param {string} [theme='stars']
 * @returns {{ count: number, theme: string, choices: number[] }}
 */
export function generateCountingRound(seed, theme = 'stars') {
  const safeTheme = COUNTING_THEMES.includes(theme) ? theme : COUNTING_THEMES[0];
  let rng = (Number(seed) || 1) >>> 0;
  let r = nextRand(rng);
  rng = r.state;
  const count = (r.value % 10) + 1;

  const picked = new Set([count]);
  while (picked.size < 4) {
    r = nextRand(rng);
    rng = r.state;
    picked.add((r.value % 10) + 1);
  }

  const choices = Array.from(picked);
  for (let i = choices.length - 1; i > 0; i -= 1) {
    r = nextRand(rng);
    rng = r.state;
    const j = r.value % (i + 1);
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  return { count, theme: safeTheme, choices };
}

/**
 * Mount the Counting 1–10 studio into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountCounting(container) {
  let mode = 'explore'; // 'explore' | 'quiz'
  let activeTheme = 'stars';
  let selectedCount = 3;
  let quizSeed = (Date.now() + 31) & 0x7fffffff;
  let quizRound = generateCountingRound(quizSeed, activeTheme);
  let quizStars = 0;
  let quizSolved = false;
  let nextTimerId = null;

  const clearTimer = () => {
    if (nextTimerId !== null) {
      clearTimeout(nextTimerId);
      nextTimerId = null;
    }
  };

  const renderAnimatedObjects = (count, theme) => {
    const svg = COUNTING_THEME_SVGS[theme] || COUNTING_THEME_SVGS.stars;
    const items = [];
    for (let i = 0; i < count; i += 1) {
      const delayMs = i * 70;
      items.push(
        `<span class="count-object pop-in-item" style="animation-delay:${delayMs}ms;">${svg}</span>`,
      );
    }
    return `<div class="count-stage">${items.join('')}</div>`;
  };

  const render = () => {
    const modeBar = `
      <div class="game-controls">
        <button type="button" class="tier-btn ${mode === 'explore' ? 'active' : ''}" data-count-mode="explore">
          ${t('learn.counting.modeExplore')}
        </button>
        <button type="button" class="tier-btn ${mode === 'quiz' ? 'active' : ''}" data-count-mode="quiz">
          ${t('learn.counting.modeQuiz')}
        </button>
      </div>
    `;

    const themeBar = `
      <div class="count-theme-bar">
        ${COUNTING_THEMES.map(
          (theme) => `
            <button type="button" class="count-theme-btn ${theme === activeTheme ? 'active' : ''}" data-theme="${theme}">
              <span class="count-theme-icon">${COUNTING_THEME_SVGS[theme]}</span>
              <span>${t(`learn.counting.themes.${theme}`)}</span>
            </button>`,
        ).join('')}
      </div>
    `;

    let bodyHtml = '';
    if (mode === 'explore') {
      const numBtns = [];
      for (let n = 1; n <= 10; n += 1) {
        numBtns.push(
          `<button type="button" class="count-num-btn ${n === selectedCount ? 'active' : ''}" data-num="${n}">${n}</button>`,
        );
      }

      bodyHtml = `
        <p class="activity-hint">${t('learn.counting.hint')}</p>
        <div class="count-num-grid">${numBtns.join('')}</div>
        <div class="count-selected-header">
          <span class="count-big-digit">${selectedCount}</span>
          <span class="count-big-word">${t(`learn.counting.numbers.${selectedCount}`)}</span>
          <button type="button" id="btn-count-listen" class="pill-btn accent-btn">${t('common.listen')}</button>
        </div>
        ${renderAnimatedObjects(selectedCount, activeTheme)}
      `;
    } else {
      const choiceBtns = quizRound.choices
        .map(
          (num) => `
            <button type="button" class="count-choice-btn" data-choice-num="${num}">${num}</button>`,
        )
        .join('');

      bodyHtml = `
        <div class="quiz-card">
          <div class="game-controls">
            <span class="timer-chip">${t('learn.counting.starsLabel', { count: quizStars })}</span>
          </div>
          <h2 class="quiz-question">${t('learn.counting.quizPrompt')}</h2>
          ${renderAnimatedObjects(quizRound.count, activeTheme)}
          <div class="count-choices-grid">${choiceBtns}</div>
          <div id="count-quiz-feedback" class="feedback-banner" aria-live="polite"></div>
        </div>
      `;
    }

    container.innerHTML = `${modeBar}${themeBar}${bodyHtml}`;

    container.querySelectorAll('[data-count-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-count-mode');
        if (nextMode === mode) return;
        clearTimer();
        playPop();
        mode = nextMode;
        if (mode === 'quiz') {
          quizSeed = (quizSeed + 53) >>> 0;
          quizRound = generateCountingRound(quizSeed, activeTheme);
          quizSolved = false;
          render();
          void speakKey('learn.counting.quizPrompt', t('learn.counting.quizPrompt'), getLang());
        } else {
          render();
        }
      });
    });

    container.querySelectorAll('.count-theme-btn[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTheme = btn.getAttribute('data-theme');
        if (!nextTheme || !COUNTING_THEMES.includes(nextTheme)) return;
        playPop();
        activeTheme = nextTheme;
        quizRound = { ...quizRound, theme: activeTheme };
        render();
      });
    });

    if (mode === 'explore') {
      container.querySelectorAll('.count-num-btn[data-num]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const n = Number(btn.getAttribute('data-num'));
          if (n < 1 || n > 10) return;
          selectedCount = n;
          playPop();
          render();
          void speakKey(`learn.counting.numbers.${n}`, t(`learn.counting.numbers.${n}`), getLang());
        });
      });

      container.querySelector('#btn-count-listen')?.addEventListener('click', () => {
        playPop();
        void speakKey(
          `learn.counting.numbers.${selectedCount}`,
          t(`learn.counting.numbers.${selectedCount}`),
          getLang(),
        );
      });
    } else {
      container.querySelectorAll('.count-choice-btn[data-choice-num]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (quizSolved) return;
          const picked = Number(btn.getAttribute('data-choice-num'));
          const feedback = container.querySelector('#count-quiz-feedback');
          if (picked === quizRound.count) {
            quizSolved = true;
            quizStars += 1;
            btn.classList.add('correct');
            playSuccess();
            if (feedback) {
              feedback.className = 'feedback-banner ok';
              feedback.textContent = t('learn.quizCorrect');
            }
            void speakKey('learn.quizCorrect', t('learn.quizCorrect'), getLang());
            clearTimer();
            nextTimerId = window.setTimeout(() => {
              nextTimerId = null;
              quizSeed = (quizSeed + 71) >>> 0;
              quizRound = generateCountingRound(quizSeed, activeTheme);
              quizSolved = false;
              render();
            }, 1150);
          } else {
            btn.classList.remove('wobble');
            void btn.offsetWidth;
            btn.classList.add('wrong', 'wobble');
            playGentleError();
            if (feedback) {
              feedback.className = 'feedback-banner try';
              feedback.textContent = t('learn.quizTryAgain');
            }
            void speakKey('learn.quizTryAgain', t('learn.quizTryAgain'), getLang());
          }
        });
      });
    }
  };

  render();

  return () => {
    clearTimer();
    stopSpeech();
  };
}
