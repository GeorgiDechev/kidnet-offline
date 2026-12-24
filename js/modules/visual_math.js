/**
 * Offline KidNet — Learn Sub-module: Visual Math up to 10 (PR #10).
 *
 * Preschool addition (`a + b <= 10`) and subtraction (`a - b >= 0`) studio
 * designed for ages 4–6:
 * - Renders crisp inline SVG object groups (apples, stars, balloons, hearts,
 *   cars) cycling automatically between tasks for visual variety.
 * - Addition displays two clear object groups separated by `+`.
 * - Subtraction displays `a` objects with the last `b` objects visually faded
 *   and gently crossed out so children can count the remaining items directly.
 * - Generates 4 large unique numeric answer choices strictly in `[0..10]`.
 * - "Hear the Problem" speaks the equation offline by sequencing existing MP3
 *   clips (`1–10`) plus minimal incremental clips (`0`, `plus`, `minus`, `equals`).
 * - Completing a 5-task round awards a Sticker Album star via `awardActivityStar`.
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playSuccess,
  playGentleError,
  playCelebrate,
  speakKey,
  speakKeySequence,
  stopSpeech,
} from '../core/audio.js';
import { awardActivityStar, recordModuleMastery } from '../core/state.js';
import { createQuestionScaffold } from '../core/scaffolding.js';

/** Number of correct tasks required to finish one Visual Math round. */
export const MATH_ROUND_LENGTH = 5;

/** Supported math modes. */
export const MATH_MODES = ['add', 'sub'];

/** Five rotating inline SVG object themes. */
export const MATH_THEMES = ['apples', 'stars', 'balloons', 'hearts', 'cars'];

/** Crisp inline SVG illustrations for Visual Math object groups (zero external assets). */
export const MATH_THEME_SVGS = {
  apples: `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
    <path d="M32 16c1-6 6-10 11-10-1 6-5 10-11 10z" fill="#22C55E" stroke="#15803D" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M32 18c-8-5-20 2-20 15 0 13 9 23 16 23 2 0 4-1 4-1s2 1 4 1c7 0 16-10 16-23 0-13-12-20-20-15z" fill="#EF4444" stroke="#991B1B" stroke-width="2.6" stroke-linejoin="round"/>
    <ellipse cx="23" cy="29" rx="3.5" ry="6" fill="#FCA5A5" opacity="0.65" transform="rotate(-18 23 29)"/>
  </svg>`,
  stars: `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
    <path d="M32 6l7.5 16.5L58 24.5 44.5 37l3.5 18.5L32 46.5 16 55.5 19.5 37 6 24.5l18.5-2z" fill="#FACC15" stroke="#A16207" stroke-width="2.8" stroke-linejoin="round"/>
    <circle cx="28" cy="26" r="3" fill="#FEF9C3"/>
  </svg>`,
  balloons: `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
    <path d="M32 48c0 5-3 7 1 11" fill="none" stroke="#64748B" stroke-width="2.4" stroke-linecap="round"/>
    <polygon points="28,46 36,46 32,51" fill="#0284C7"/>
    <ellipse cx="32" cy="26" rx="18" ry="21" fill="#38BDF8" stroke="#0369A1" stroke-width="2.6"/>
    <ellipse cx="25" cy="19" rx="4" ry="7" fill="#E0F2FE" opacity="0.8" transform="rotate(-18 25 19)"/>
  </svg>`,
  hearts: `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
    <path d="M32 54S10 40 10 23a12 12 0 0 1 22-6.5A12 12 0 0 1 54 23c0 17-22 31-22 31z" fill="#EC4899" stroke="#9D174D" stroke-width="2.8" stroke-linejoin="round"/>
    <ellipse cx="22" cy="22" rx="3.2" ry="5.5" fill="#FBCFE8" opacity="0.7" transform="rotate(-24 22 22)"/>
  </svg>`,
  cars: `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
    <path d="M12 36l6-12c2-4 5-6 10-6h10c5 0 8 2 10 6l5 12h3a4 4 0 0 1 4 4v6H4v-6a4 4 0 0 1 4-4h4z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M21 24h22l4 10H17l4-10z" fill="#DBEAFE" stroke="#1E3A8A" stroke-width="2"/>
    <circle cx="18" cy="48" r="6.5" fill="#1E293B" stroke="#0F172A" stroke-width="2"/>
    <circle cx="18" cy="48" r="2.5" fill="#CBD5E1"/>
    <circle cx="46" cy="48" r="6.5" fill="#1E293B" stroke="#0F172A" stroke-width="2"/>
    <circle cx="46" cy="48" r="2.5" fill="#CBD5E1"/>
  </svg>`,
};

const AUTO_ADVANCE_MS = 1550;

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

/** Pick an integer uniformly in `[min, max]`. */
function randInt(min, max, nextRand) {
  const span = max - min + 1;
  return min + Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * span);
}

/**
 * Return the local audio manifest key for any integer in `[0..10]`.
 * Reuses `learn.counting.numbers.1..10` and uses `learn.visualMath.zero` for `0`.
 * @param {number} n
 * @returns {string}
 */
export function getNumberAudioKey(n) {
  const safe = Number.isInteger(n) ? Math.max(0, Math.min(10, n)) : 0;
  return safe === 0 ? 'learn.visualMath.zero' : `learn.counting.numbers.${safe}`;
}

/**
 * Deterministically generate strictly 4 unique answer options in `[0..10]`
 * containing `answer`, preferring nearby plausible distractors.
 *
 * @param {number} answer Integer in `[0..10]`
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {number[]}
 */
export function generateMathOptions(answer, rng = Math.random) {
  const safeAnswer = Number.isInteger(answer) ? Math.max(0, Math.min(10, answer)) : 0;
  const nextRand = normalizeRng(rng);

  // Build nearby candidate pool first so distractors feel educational and fair.
  const nearby = [safeAnswer - 1, safeAnswer + 1, safeAnswer - 2, safeAnswer + 2, safeAnswer - 3, safeAnswer + 3]
    .filter((n) => n >= 0 && n <= 10 && n !== safeAnswer);

  // Shuffle nearby pool deterministically.
  for (let i = nearby.length - 1; i > 0; i -= 1) {
    const j = randInt(0, i, nextRand);
    [nearby[i], nearby[j]] = [nearby[j], nearby[i]];
  }

  const picked = new Set([safeAnswer]);
  for (const cand of nearby) {
    if (picked.size >= 4) break;
    picked.add(cand);
  }

  // Fallback sweep across `[0..10]` guaranteeing 4 unique valid choices.
  for (let n = 0; n <= 10 && picked.size < 4; n += 1) {
    picked.add(n);
  }

  const options = Array.from(picked);
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = randInt(0, i, nextRand);
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

/**
 * Generate a single deterministic Visual Math task within preschool bounds:
 * - Addition (`'add'`): `a >= 1, b >= 1, a + b <= 10`
 * - Subtraction (`'sub'`): `a in [1..10], b >= 1, a - b >= 0`
 *
 * @param {'add' | 'sub'} [mode='add']
 * @param {(() => number) | number} [rng=Math.random]
 * @param {number} [themeIndex=0]
 * @returns {{
 *   mode: 'add' | 'sub',
 *   operator: '+' | '−',
 *   a: number,
 *   b: number,
 *   answer: number,
 *   options: number[],
 *   theme: string,
 *   equationKeys: string[]
 * }}
 */
export function createMathTask(mode = 'add', rng = Math.random, themeIndex = 0) {
  const safeMode = mode === 'sub' ? 'sub' : 'add';
  const nextRand = normalizeRng(rng);

  let a;
  let b;
  let answer;
  let operator;
  let opKey;

  if (safeMode === 'add') {
    a = randInt(1, 9, nextRand);
    b = randInt(1, 10 - a, nextRand);
    answer = a + b;
    operator = '+';
    opKey = 'learn.visualMath.plus';
  } else {
    a = randInt(1, 10, nextRand);
    b = randInt(1, a, nextRand);
    answer = a - b;
    operator = '−';
    opKey = 'learn.visualMath.minus';
  }

  const safeThemeIdx = Number.isInteger(themeIndex)
    ? ((themeIndex % MATH_THEMES.length) + MATH_THEMES.length) % MATH_THEMES.length
    : 0;
  const theme = MATH_THEMES[safeThemeIdx];
  const options = generateMathOptions(answer, nextRand);

  return {
    mode: safeMode,
    operator,
    a,
    b,
    answer,
    options,
    theme,
    equationKeys: [
      getNumberAudioKey(a),
      opKey,
      getNumberAudioKey(b),
      'learn.visualMath.equals',
    ],
  };
}

/**
 * Check whether `choice` equals the task's correct answer.
 * @param {ReturnType<typeof createMathTask>} task
 * @param {number} choice
 * @returns {boolean}
 */
export function checkMathAnswer(task, choice) {
  return Boolean(task && Number.isInteger(choice) && choice === task.answer);
}

/**
 * Mount the Visual Math up to 10 studio inside `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountVisualMath(container) {
  let mode = 'add'; // 'add' | 'sub'
  let seedCounter = 1;
  let themeCounter = 0;
  let taskIndex = 0;
  let roundCompleted = false;
  let taskSolved = false;
  let wrongChoices = new Set();
  let currentTask = null;
  let questionScaffold = null;
  let roundAssistedCount = 0;
  let advanceTimer = null;
  let mounted = true;

  const clearTimer = () => {
    if (advanceTimer !== null) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  };

  const speakEquation = (includeAnswer = false) => {
    if (!currentTask) return;
    const keys = includeAnswer
      ? [...currentTask.equationKeys, getNumberAudioKey(currentTask.answer)]
      : currentTask.equationKeys;
    const items = keys.map((key) => ({ key, fallbackText: t(key) }));
    void speakKeySequence(items, getLang());
  };

  const buildNextTask = () => {
    clearTimer();
    taskSolved = false;
    wrongChoices = new Set();
    const seed = (Date.now() + seedCounter * 251) >>> 0;
    seedCounter += 1;
    currentTask = createMathTask(mode, seed, themeCounter);
    themeCounter += 1;
    const correctIdx = currentTask.options.indexOf(currentTask.answer);
    questionScaffold = createQuestionScaffold(currentTask.options.length, correctIdx);
  };

  const startFreshRound = ({ announcePrompt = false } = {}) => {
    taskIndex = 0;
    roundCompleted = false;
    roundAssistedCount = 0;
    buildNextTask();
    render();
    if (announcePrompt) {
      void speakKey('learn.visualMath.prompt', t('learn.visualMath.prompt'), getLang());
    }
  };

  const renderProgressDots = () => {
    const dots = [];
    for (let i = 0; i < MATH_ROUND_LENGTH; i += 1) {
      const done = roundCompleted || i < taskIndex || (i === taskIndex && taskSolved);
      const current = !roundCompleted && i === taskIndex && !taskSolved;
      dots.push(
        `<span class="logic-step-dot ${done ? 'done' : ''} ${current ? 'current' : ''}" aria-hidden="true">${done ? '★' : i + 1}</span>`,
      );
    }
    return `<div class="logic-step-dots" aria-label="${t('learn.visualMath.taskCounter', { current: Math.min(taskIndex + 1, MATH_ROUND_LENGTH), total: MATH_ROUND_LENGTH })}">${dots.join('')}</div>`;
  };

  const renderVisualGroup = () => {
    const svg = MATH_THEME_SVGS[currentTask.theme] || MATH_THEME_SVGS.apples;
    const scaffoldPulseClass =
      !taskSolved && questionScaffold && questionScaffold.getSnapshot().hintActive
        ? ' is-scaffold-pulse'
        : '';

    if (currentTask.mode === 'add') {
      const groupA = Array.from({ length: currentTask.a }, (_, idx) => (
        `<span class="vmath-item pop-in-item" style="animation-delay:${idx * 45}ms;">${svg}</span>`
      )).join('');
      const groupB = Array.from({ length: currentTask.b }, (_, idx) => (
        `<span class="vmath-item pop-in-item" style="animation-delay:${(currentTask.a + idx) * 45}ms;">${svg}</span>`
      )).join('');

      return `
        <div class="vmath-visual-stage vmath-stage-add${scaffoldPulseClass}">
          <div class="vmath-group" aria-label="${currentTask.a}">${groupA}</div>
          <span class="vmath-op-pill" aria-hidden="true">+</span>
          <div class="vmath-group" aria-label="${currentTask.b}">${groupB}</div>
        </div>
      `;
    }

    // Subtraction: show all `a` objects, marking the last `b` as gently crossed out.
    const remainingCount = currentTask.a - currentTask.b;
    const itemsHtml = Array.from({ length: currentTask.a }, (_, idx) => {
      const isRemoved = idx >= remainingCount;
      return `
        <span class="vmath-item pop-in-item ${isRemoved ? 'math-item-removed' : 'math-item-kept'}" style="animation-delay:${idx * 45}ms;">
          ${svg}
          ${isRemoved ? '<span class="vmath-cross-line" aria-hidden="true"></span>' : ''}
        </span>`;
    }).join('');

    return `
      <div class="vmath-visual-stage vmath-stage-sub${scaffoldPulseClass}">
        <div class="vmath-group vmath-group-wide" aria-label="${currentTask.a} ${currentTask.operator} ${currentTask.b}">
          ${itemsHtml}
        </div>
      </div>
    `;
  };

  const renderTaskBody = () => {
    const scaffoldSnap = questionScaffold ? questionScaffold.getSnapshot() : { hintActive: false, eliminatedIndices: [] };
    const optionsHtml = currentTask.options
      .map((opt, idx) => {
        const isCorrectShown = taskSolved && opt === currentTask.answer;
        const isWrong = wrongChoices.has(opt);
        const isDimmed = !taskSolved && scaffoldSnap.eliminatedIndices.includes(idx);
        return `
          <button
            type="button"
            class="vmath-choice-btn ${isCorrectShown ? 'correct' : ''} ${isWrong ? 'wrong' : ''} ${isDimmed ? 'is-scaffold-dimmed' : ''}"
            data-math-choice="${opt}"
            data-math-idx="${idx}"
            ${taskSolved || isDimmed ? 'disabled' : ''}
          >
            ${opt}
          </button>`;
      })
      .join('');

    const scaffoldHintHtml =
      !taskSolved && scaffoldSnap.hintActive
        ? `<div class="scaffold-hint-pill" role="status">💡 ${t('scaffolding.countAndTryRemaining')}</div>`
        : '';

    const feedbackText = taskSolved
      ? t('learn.quizCorrect')
      : wrongChoices.size > 0
        ? (scaffoldSnap.hintActive ? t('scaffolding.tryRemaining') : t('learn.quizTryAgain'))
        : '';
    const feedbackClass = taskSolved ? 'ok' : wrongChoices.size > 0 ? 'try' : '';

    return `
      <div class="vmath-equation-bar">
        <div class="vmath-equation" aria-live="polite">
          <span class="vmath-eq-num">${currentTask.a}</span>
          <span class="vmath-eq-op">${currentTask.operator}</span>
          <span class="vmath-eq-num">${currentTask.b}</span>
          <span class="vmath-eq-op">=</span>
          <span class="vmath-eq-ans ${taskSolved ? 'solved' : ''}">${taskSolved ? currentTask.answer : '?'}</span>
        </div>
        <button type="button" id="btn-vmath-hear" class="pill-btn accent-btn">
          🔊 ${t('learn.visualMath.hearBtn')}
        </button>
      </div>

      ${renderVisualGroup()}
      ${scaffoldHintHtml}

      <div class="vmath-choices-grid" role="group" aria-label="${t('learn.visualMath.chooseAnswer')}">
        ${optionsHtml}
      </div>

      <div id="vmath-feedback" class="feedback-banner ${feedbackClass}" aria-live="polite">${feedbackText}</div>
    `;
  };

  const renderRoundWin = () => `
    <div class="celebration-box vmath-win-box">
      <h2 class="puzzle-win-title">🌟 ${t('learn.visualMath.roundWin')}</h2>
      <p style="margin:0 0 18px; font-size:1.15rem; font-weight:700;">${t('learn.visualMath.roundWinSub')}</p>
      <div class="tool-group" style="justify-content:center;">
        <button type="button" id="btn-vmath-replay" class="pill-btn primary-btn">${t('common.playAgain')}</button>
        <button type="button" id="btn-vmath-switch" class="pill-btn accent-btn">
          ${mode === 'add' ? t('learn.visualMath.modes.sub') : t('learn.visualMath.modes.add')}
        </button>
      </div>
    </div>
  `;

  const render = () => {
    if (!mounted) return;
    container.innerHTML = `
      <div class="vmath-panel">
        <div class="logic-mode-header">
          <div class="puzzle-cats-bar" role="group" aria-label="${t('learn.visualMath.chooseMode')}">
            <button
              type="button"
              class="puzzle-cat-btn ${mode === 'add' ? 'active' : ''}"
              data-math-mode="add"
              aria-pressed="${mode === 'add' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">➕</span>
              <span>${t('learn.visualMath.modes.add')}</span>
            </button>
            <button
              type="button"
              class="puzzle-cat-btn ${mode === 'sub' ? 'active' : ''}"
              data-math-mode="sub"
              aria-pressed="${mode === 'sub' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">➖</span>
              <span>${t('learn.visualMath.modes.sub')}</span>
            </button>
          </div>
          ${renderProgressDots()}
        </div>

        ${roundCompleted ? renderRoundWin() : renderTaskBody()}
      </div>
    `;

    container.querySelectorAll('[data-math-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-math-mode');
        if (!nextMode || nextMode === mode) return;
        playPop();
        stopSpeech();
        mode = nextMode;
        startFreshRound({ announcePrompt: false });
      });
    });

    container.querySelector('#btn-vmath-hear')?.addEventListener('click', () => {
      playPop();
      speakEquation(taskSolved);
    });

    container.querySelector('#btn-vmath-replay')?.addEventListener('click', () => {
      playPop();
      stopSpeech();
      startFreshRound({ announcePrompt: false });
    });

    container.querySelector('#btn-vmath-switch')?.addEventListener('click', () => {
      playPop();
      stopSpeech();
      mode = mode === 'add' ? 'sub' : 'add';
      startFreshRound({ announcePrompt: false });
    });

    if (!roundCompleted) {
      container.querySelectorAll('[data-math-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (taskSolved || btn.disabled) return;
          const picked = Number(btn.getAttribute('data-math-choice'));
          const pickedIdx = Number(btn.getAttribute('data-math-idx'));
          if (checkMathAnswer(currentTask, picked)) {
            taskSolved = true;
            if (questionScaffold) {
              const { wasAssisted } = questionScaffold.recordSuccess();
              if (wasAssisted) roundAssistedCount += 1;
            }
            playSuccess();
            render();
            void speakKey('learn.quizCorrect', t('learn.quizCorrect'), getLang());

            clearTimer();
            advanceTimer = window.setTimeout(() => {
              advanceTimer = null;
              if (!mounted) return;
              if (taskIndex + 1 >= MATH_ROUND_LENGTH) {
                roundCompleted = true;
                playCelebrate();
                recordModuleMastery('visual_math', roundAssistedCount);
                awardActivityStar('visual_math', 1);
                void speakKey('learn.visualMath.roundWin', t('learn.visualMath.roundWin'), getLang());
                render();
              } else {
                taskIndex += 1;
                buildNextTask();
                render();
              }
            }, AUTO_ADVANCE_MS);
          } else {
            wrongChoices.add(picked);
            if (questionScaffold) {
              questionScaffold.recordError(pickedIdx);
            }
            playGentleError();
            void speakKey('learn.quizTryAgain', t('learn.quizTryAgain'), getLang());
            render();
          }
        });
      });
    }
  };

  startFreshRound({ announcePrompt: true });

  return () => {
    mounted = false;
    clearTimer();
    stopSpeech();
  };
}
