/**
 * Offline KidNet — Play Sub-module: Logic Patterns (PR #9).
 *
 * Two algorithmically generated preschool logic games with infinite
 * replayability and zero new image files:
 * 1. "What Comes Next?" (Sequence Completion):
 *    - 4–5 crisp inline SVG shape/color/icon elements with 1 missing slot at
 *      the end and 3–4 large touch choice buttons.
 *    - 3 progressive levels: `ABAB` (Easy), `AAB / ABB` (Medium), `ABC` (Hard)
 *      with deterministic distractor logic guaranteeing strictly one unique
 *      correct answer.
 * 2. "Odd One Out" (Real-Photo Classification):
 *    - 2×2 grid of 4 large cards reusing all 111 offline WebP encyclopedia
 *      photos and their exact classifications (`mammals`, `farm_pets`, `birds`,
 *      `reptiles_amphibians`, `marine`, `insects`, `space`, `vehicles`,
 *      `nature_wonders`).
 *    - Strictly guarantees 3 cards from one group and 1 card from a contrasting
 *      category, with BG/EN visual + voice explanation on every correct answer.
 *
 * Completing a 5-task series finishes the round and awards a Sticker Album star.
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
import { PHOTO_CARD_CATALOG, fisherYatesShuffle } from './memory_match.js';

/** Number of tasks in one completed Logic Patterns round. */
export const ROUND_LENGTH = 5;

/** The 3 progressive sequence pattern levels. */
export const PATTERN_LEVELS = [
  { id: 'abab', labelKey: 'play.patterns.levels.abab', choiceCount: 3 },
  { id: 'aab_abb', labelKey: 'play.patterns.levels.aab_abb', choiceCount: 4 },
  { id: 'abc', labelKey: 'play.patterns.levels.abc', choiceCount: 4 },
];

/**
 * 8 high-contrast, colorblind-friendly inline SVG tokens combining distinct
 * shapes AND distinct colors for unambiguous preschool pattern recognition.
 */
export const PATTERN_TOKENS = [
  {
    id: 'star_yellow',
    labelKey: 'play.patterns.tokens.star',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true"><path d="M40 8l9.5 20.5L72 31 55.5 46.5 60 69 40 58 20 69l4.5-22.5L8 31l22.5-2.5z" fill="#FACC15" stroke="#A16207" stroke-width="3.5" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'circle_blue',
    labelKey: 'play.patterns.tokens.circle',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true"><circle cx="40" cy="40" r="28" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3.5"/><circle cx="31" cy="30" r="7" fill="#93C5FD" opacity="0.75"/></svg>',
  },
  {
    id: 'heart_red',
    labelKey: 'play.patterns.tokens.heart',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true"><path d="M40 68S12 51 12 29a15 15 0 0 1 28-8 15 15 0 0 1 28 8c0 22-28 39-28 39z" fill="#EF4444" stroke="#991B1B" stroke-width="3.5" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'triangle_green',
    labelKey: 'play.patterns.tokens.triangle',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true"><polygon points="40,10 70,66 10,66" fill="#22C55E" stroke="#166534" stroke-width="3.5" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'diamond_purple',
    labelKey: 'play.patterns.tokens.diamond',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true"><polygon points="40,8 70,40 40,72 10,40" fill="#A855F7" stroke="#581C87" stroke-width="3.5" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'square_orange',
    labelKey: 'play.patterns.tokens.square',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true"><rect x="14" y="14" width="52" height="52" rx="11" fill="#F97316" stroke="#9A3412" stroke-width="3.5"/></svg>',
  },
  {
    id: 'moon_teal',
    labelKey: 'play.patterns.tokens.moon',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true"><path d="M49 12a29 29 0 1 0 18 48 22 22 0 1 1-18-48z" fill="#06B6D4" stroke="#155E75" stroke-width="3.5" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'flower_pink',
    labelKey: 'play.patterns.tokens.flower',
    svg: '<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true"><circle cx="40" cy="20" r="12" fill="#EC4899" stroke="#9D174D" stroke-width="2.5"/><circle cx="59" cy="34" r="12" fill="#EC4899" stroke="#9D174D" stroke-width="2.5"/><circle cx="52" cy="56" r="12" fill="#EC4899" stroke="#9D174D" stroke-width="2.5"/><circle cx="28" cy="56" r="12" fill="#EC4899" stroke="#9D174D" stroke-width="2.5"/><circle cx="21" cy="34" r="12" fill="#EC4899" stroke="#9D174D" stroke-width="2.5"/><circle cx="40" cy="40" r="12" fill="#FDE047" stroke="#A16207" stroke-width="2.5"/></svg>',
  },
];

/**
 * Classification groups backing Real-Photo Odd One Out (all 111 WebP photos).
 * Every group has at least 8 distinct real photos and maps to a top-level
 * `category` so the odd card is always drawn from a strictly disjoint category.
 */
export const ODD_GROUPS = [
  { id: 'mammals', category: 'animals', explainKey: 'play.patterns.explain.mammals' },
  { id: 'farm_pets', category: 'animals', explainKey: 'play.patterns.explain.farm_pets' },
  { id: 'birds', category: 'animals', explainKey: 'play.patterns.explain.birds' },
  { id: 'reptiles_amphibians', category: 'animals', explainKey: 'play.patterns.explain.reptiles_amphibians' },
  { id: 'marine', category: 'animals', explainKey: 'play.patterns.explain.marine' },
  { id: 'insects', category: 'animals', explainKey: 'play.patterns.explain.insects' },
  { id: 'space', category: 'space', explainKey: 'play.patterns.explain.space' },
  { id: 'vehicles', category: 'vehicles', explainKey: 'play.patterns.explain.vehicles' },
  { id: 'nature_wonders', category: 'nature_wonders', explainKey: 'play.patterns.explain.nature_wonders' },
];

const AUTO_ADVANCE_DELAY_MS = 1750;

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

/**
 * Pure algorithmic generator for Sequence Completion ("What Comes Next?").
 *
 * Guarantees:
 * - Sequence length is 4 (`ABAB`) or 5 (`AAB`, `ABB`, `ABC`) with an
 *   unambiguous next element.
 * - Choices contain 3 (`ABAB`) or 4 (`AAB`/`ABB`/`ABC`) strictly unique tokens.
 * - Exactly 1 choice matches `answer` (`choices[correctIndex].id === answer.id`).
 *
 * @param {'abab' | 'aab_abb' | 'abc'} [levelId='abab']
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {{
 *   levelId: 'abab' | 'aab_abb' | 'abc',
 *   patternType: 'ABAB' | 'AAB' | 'ABB' | 'ABC',
 *   sequence: Array<typeof PATTERN_TOKENS[number]>,
 *   answer: typeof PATTERN_TOKENS[number],
 *   choices: Array<typeof PATTERN_TOKENS[number]>,
 *   correctIndex: number
 * }}
 */
export function createSequenceTask(levelId = 'abab', rng = Math.random) {
  const safeLevel = PATTERN_LEVELS.some((l) => l.id === levelId) ? levelId : 'abab';
  const nextRand = normalizeRng(rng);
  const shuffledTokens = fisherYatesShuffle(PATTERN_TOKENS, nextRand);

  const [tokA, tokB, tokC, tokD] = shuffledTokens;

  let patternType;
  let sequence;
  let answer;
  let candidateDistractors;
  let choiceCount;

  if (safeLevel === 'abab') {
    patternType = 'ABAB';
    sequence = [tokA, tokB, tokA, tokB];
    answer = tokA;
    candidateDistractors = [tokB, tokC, tokD];
    choiceCount = 3;
  } else if (safeLevel === 'aab_abb') {
    const useAab = nextRand() < 0.5;
    if (useAab) {
      patternType = 'AAB';
      sequence = [tokA, tokA, tokB, tokA, tokA];
      answer = tokB;
      candidateDistractors = [tokA, tokC, tokD];
    } else {
      patternType = 'ABB';
      sequence = [tokA, tokB, tokB, tokA, tokB];
      answer = tokB;
      candidateDistractors = [tokA, tokC, tokD];
    }
    choiceCount = 4;
  } else {
    patternType = 'ABC';
    sequence = [tokA, tokB, tokC, tokA, tokB];
    answer = tokC;
    candidateDistractors = [tokA, tokB, tokD];
    choiceCount = 4;
  }

  // Strictly guarantee no distractor duplicates the answer or another distractor.
  const uniqueChoices = [answer];
  const seen = new Set([answer.id]);
  for (const distractor of candidateDistractors) {
    if (uniqueChoices.length >= choiceCount) break;
    if (!seen.has(distractor.id)) {
      seen.add(distractor.id);
      uniqueChoices.push(distractor);
    }
  }

  const choices = fisherYatesShuffle(uniqueChoices, nextRand);
  const correctIndex = choices.findIndex((c) => c.id === answer.id);

  return {
    levelId: safeLevel,
    patternType,
    sequence,
    answer,
    choices,
    correctIndex,
  };
}

/**
 * Validate a child's choice index for a Sequence Completion task.
 * @param {ReturnType<typeof createSequenceTask>} task
 * @param {number} choiceIndex
 * @returns {boolean}
 */
export function checkSequenceAnswer(task, choiceIndex) {
  return Boolean(
    task &&
      Number.isInteger(choiceIndex) &&
      choiceIndex >= 0 &&
      choiceIndex < task.choices.length &&
      choiceIndex === task.correctIndex,
  );
}

/**
 * Return all catalog items belonging to a specific Odd-One-Out group.
 * @param {string} groupId
 */
export function getItemsForOddGroup(groupId) {
  return PHOTO_CARD_CATALOG.filter((item) => item.subGroup === groupId);
}

/**
 * Pure algorithmic generator for Real-Photo Odd One Out (3 + 1 categories).
 *
 * Strictly selects 3 distinct real photos from one classification group
 * (`mainGroupId`) and 1 distinct real photo from a contrasting top-level
 * category (`oddCategory !== mainCategory`) so preschool players always have
 * a clear, unmistakable visual distinction.
 *
 * @param {(() => number) | number} [rng=Math.random]
 * @param {string | null} [excludeGroupId=null]
 * @returns {{
 *   mainGroupId: string,
 *   oddGroupId: string,
 *   mainCategory: string,
 *   oddCategory: string,
 *   explainKey: string,
 *   items: Array<typeof PHOTO_CARD_CATALOG[number] & { isOdd: boolean }>,
 *   oddIndex: number
 * }}
 */
export function createOddOneOutTask(rng = Math.random, excludeGroupId = null) {
  const nextRand = normalizeRng(rng);
  const eligibleMainGroups = ODD_GROUPS.filter(
    (g) => g.id !== excludeGroupId && getItemsForOddGroup(g.id).length >= 3,
  );
  const mainPool = eligibleMainGroups.length > 0 ? eligibleMainGroups : ODD_GROUPS;
  const mainGroup = mainPool[Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * mainPool.length)];

  // Pick the odd group from a strictly different top-level category (zero ambiguity).
  const contrastingGroups = ODD_GROUPS.filter(
    (g) => g.category !== mainGroup.category && getItemsForOddGroup(g.id).length >= 1,
  );
  const oddGroup =
    contrastingGroups[
      Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * contrastingGroups.length)
    ];

  const mainItems = fisherYatesShuffle(getItemsForOddGroup(mainGroup.id), nextRand)
    .slice(0, 3)
    .map((item) => ({ ...item, isOdd: false }));

  const oddCandidates = fisherYatesShuffle(getItemsForOddGroup(oddGroup.id), nextRand);
  const oddItem = { ...oddCandidates[0], isOdd: true };

  const items = fisherYatesShuffle([...mainItems, oddItem], nextRand);
  const oddIndex = items.findIndex((item) => item.isOdd);

  return {
    mainGroupId: mainGroup.id,
    oddGroupId: oddGroup.id,
    mainCategory: mainGroup.category,
    oddCategory: oddGroup.category,
    explainKey: mainGroup.explainKey,
    items,
    oddIndex,
  };
}

/**
 * Validate a child's choice index for an Odd-One-Out task.
 * @param {ReturnType<typeof createOddOneOutTask>} task
 * @param {number} itemIndex
 * @returns {boolean}
 */
export function checkOddOneOutAnswer(task, itemIndex) {
  return Boolean(
    task &&
      Number.isInteger(itemIndex) &&
      itemIndex >= 0 &&
      itemIndex < task.items.length &&
      itemIndex === task.oddIndex,
  );
}

/**
 * Mount the Logic Patterns sub-module into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountLogicPatterns(container) {
  let activeMode = 'sequence'; // 'sequence' | 'odd'
  let levelId = 'abab';
  let seedCounter = 1;
  let taskIndex = 0; // 0 .. ROUND_LENGTH - 1
  let roundCompleted = false;
  let taskSolved = false;
  let wrongIndices = new Set();
  let lastOddGroupId = null;
  let currentTask = null;
  let questionScaffold = null;
  let roundAssistedCount = 0;
  let autoAdvanceTimer = null;
  let mounted = true;

  const clearTimers = () => {
    if (autoAdvanceTimer !== null) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
  };

  const generateNextTask = () => {
    clearTimers();
    taskSolved = false;
    wrongIndices = new Set();
    const seed = Date.now() + seedCounter * 197;
    seedCounter += 1;
    if (activeMode === 'sequence') {
      currentTask = createSequenceTask(levelId, seed);
      questionScaffold = createQuestionScaffold(currentTask.choices.length, currentTask.correctIndex);
    } else {
      currentTask = createOddOneOutTask(seed, lastOddGroupId);
      lastOddGroupId = currentTask.mainGroupId;
      questionScaffold = createQuestionScaffold(currentTask.items.length, currentTask.oddIndex);
    }
  };

  const startFreshRound = ({ speakPrompt = false } = {}) => {
    taskIndex = 0;
    roundCompleted = false;
    roundAssistedCount = 0;
    generateNextTask();
    render();
    if (speakPrompt) {
      const promptKey =
        activeMode === 'sequence' ? 'play.patterns.seqPrompt' : 'play.patterns.oddPrompt';
      void speakKey(promptKey, t(promptKey), getLang());
    }
  };

  const advanceAfterCorrect = () => {
    clearTimers();
    if (taskIndex + 1 >= ROUND_LENGTH) {
      autoAdvanceTimer = window.setTimeout(() => {
        autoAdvanceTimer = null;
        if (!mounted) return;
        roundCompleted = true;
        playCelebrate();
        recordModuleMastery('logic_patterns', roundAssistedCount);
        awardActivityStar('logic_patterns', 1);
        void speakKey('play.patterns.roundWin', t('play.patterns.roundWin'), getLang());
        render();
      }, AUTO_ADVANCE_DELAY_MS);
    } else {
      autoAdvanceTimer = window.setTimeout(() => {
        autoAdvanceTimer = null;
        if (!mounted) return;
        taskIndex += 1;
        generateNextTask();
        render();
      }, AUTO_ADVANCE_DELAY_MS);
    }
  };

  const renderProgressDots = () => {
    const dots = [];
    for (let i = 0; i < ROUND_LENGTH; i += 1) {
      const isDone = roundCompleted || i < taskIndex || (i === taskIndex && taskSolved);
      const isCurrent = !roundCompleted && i === taskIndex && !taskSolved;
      dots.push(
        `<span class="logic-step-dot ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''}" aria-hidden="true">${isDone ? '★' : i + 1}</span>`,
      );
    }
    return `<div class="logic-step-dots" aria-label="${t('play.patterns.taskCounter', { current: Math.min(taskIndex + 1, ROUND_LENGTH), total: ROUND_LENGTH })}">${dots.join('')}</div>`;
  };

  const renderSequenceBody = () => {
    const task = currentTask;
    const levelsHtml = PATTERN_LEVELS.map(
      (lvl) => `
        <button
          type="button"
          class="tier-btn ${lvl.id === levelId ? 'active' : ''}"
          data-pattern-level="${lvl.id}"
          aria-pressed="${lvl.id === levelId ? 'true' : 'false'}"
        >
          ${t(lvl.labelKey)}
        </button>`,
    ).join('');

    const stripItemsHtml = task.sequence
      .map(
        (tok) => `
          <div class="pattern-slot" aria-label="${t(tok.labelKey)}">
            ${tok.svg}
          </div>`,
      )
      .join('');

    const answerSlotHtml = taskSolved
      ? `<div class="pattern-slot pattern-slot-missing solved" aria-label="${t(task.answer.labelKey)}">${task.answer.svg}</div>`
      : `<div class="pattern-slot pattern-slot-missing" aria-label="${t('play.patterns.missingSlot')}"><span class="pattern-question-mark">?</span></div>`;

    const scaffoldSnap = questionScaffold
      ? questionScaffold.getSnapshot()
      : { hintActive: false, eliminatedIndices: [] };
    const choicesHtml = task.choices
      .map((choice, idx) => {
        const isCorrectShown = taskSolved && idx === task.correctIndex;
        const isWrong = wrongIndices.has(idx);
        const isDimmed = !taskSolved && scaffoldSnap.eliminatedIndices.includes(idx);
        return `
          <button
            type="button"
            class="pattern-choice-btn ${isCorrectShown ? 'correct' : ''} ${isWrong ? 'wrong' : ''} ${isDimmed ? 'is-scaffold-dimmed' : ''}"
            data-seq-choice="${idx}"
            aria-label="${t(choice.labelKey)}"
            ${taskSolved || isDimmed ? 'disabled' : ''}
          >
            ${choice.svg}
          </button>`;
      })
      .join('');

    const scaffoldHintHtml =
      !taskSolved && scaffoldSnap.hintActive
        ? `<div class="scaffold-hint-pill" role="status">💡 ${t('scaffolding.tryRemaining')}</div>`
        : '';

    const feedbackText = taskSolved
      ? t('play.patterns.seqCorrect')
      : wrongIndices.size > 0
        ? (scaffoldSnap.hintActive ? t('scaffolding.tryRemaining') : t('play.oddTryAgain'))
        : '';
    const feedbackClass = taskSolved ? 'ok' : wrongIndices.size > 0 ? 'try' : '';

    return `
      <div class="game-controls">
        <div class="tool-group">${levelsHtml}</div>
        <button type="button" id="btn-logic-listen" class="pill-btn accent-btn">🔊 ${t('common.listen')}</button>
      </div>
      <div class="logic-prompt-wrap">
        <h2 class="logic-prompt-title">${t('play.patterns.seqPrompt')}</h2>
        <span class="logic-pattern-badge">${task.patternType}</span>
      </div>
      <div class="pattern-sequence-strip" role="list">
        ${stripItemsHtml}
        ${answerSlotHtml}
      </div>
      ${scaffoldHintHtml}
      <div class="pattern-choices-grid">
        ${choicesHtml}
      </div>
      <div id="logic-feedback" class="feedback-banner ${feedbackClass}" aria-live="polite">${feedbackText}</div>
    `;
  };

  const renderOddBody = () => {
    const task = currentTask;
    const oddItem = task.items[task.oddIndex];
    const oddItemTitle = t(oddItem.titleKey);

    const scaffoldSnap = questionScaffold
      ? questionScaffold.getSnapshot()
      : { hintActive: false, eliminatedIndices: [] };
    const cardsHtml = task.items
      .map((item, idx) => {
        const title = t(item.titleKey);
        const isCorrectShown = taskSolved && idx === task.oddIndex;
        const isGroupHighlighted = taskSolved && idx !== task.oddIndex;
        const isWrong = wrongIndices.has(idx);
        const isDimmed = !taskSolved && scaffoldSnap.eliminatedIndices.includes(idx);
        const visualHtml = renderMediaVisualHtml({
          photoKey: item.photoKey,
          alt: title,
          title,
          fallbackSvg: item.svg,
          mode: 'photo',
          variant: 'thumb',
          zoomable: false,
          className: 'odd-photo-frame',
        });

        return `
          <button
            type="button"
            class="odd-photo-card ${isCorrectShown ? 'correct' : ''} ${isGroupHighlighted ? 'same-group' : ''} ${isWrong ? 'wrong' : ''} ${isDimmed ? 'is-scaffold-dimmed' : ''}"
            data-odd-choice="${idx}"
            aria-label="${title}"
            ${taskSolved || isDimmed ? 'disabled' : ''}
          >
            ${visualHtml}
            <span class="odd-photo-caption">${title}</span>
          </button>`;
      })
      .join('');

    const scaffoldHintHtml =
      !taskSolved && scaffoldSnap.hintActive
        ? `<div class="scaffold-hint-pill" role="status">💡 ${t('scaffolding.tryRemaining')}</div>`
        : '';

    const feedbackText = taskSolved
      ? `${t(task.explainKey)} (${oddItemTitle})`
      : wrongIndices.size > 0
        ? (scaffoldSnap.hintActive ? t('scaffolding.tryRemaining') : t('play.oddTryAgain'))
        : '';
    const feedbackClass = taskSolved ? 'ok' : wrongIndices.size > 0 ? 'try' : '';

    return `
      <div class="game-controls">
        <span class="quiz-progress">${t('play.patterns.taskCounter', { current: taskIndex + 1, total: ROUND_LENGTH })}</span>
        <button type="button" id="btn-logic-listen" class="pill-btn accent-btn">🔊 ${t('common.listen')}</button>
      </div>
      <div class="logic-prompt-wrap">
        <h2 class="logic-prompt-title">${t('play.patterns.oddPrompt')}</h2>
      </div>
      ${scaffoldHintHtml}
      <div class="odd-photo-grid">
        ${cardsHtml}
      </div>
      <div id="logic-feedback" class="feedback-banner ${feedbackClass}" aria-live="polite">${feedbackText}</div>
    `;
  };

  const renderRoundWin = () => `
    <div class="celebration-box logic-win-box">
      <h2 class="puzzle-win-title">🌟 ${t('play.patterns.roundWin')}</h2>
      <p style="margin:0 0 16px; font-size:1.15rem; font-weight:700;">${t('play.patterns.roundWinSub')}</p>
      <div class="tool-group" style="justify-content:center;">
        <button type="button" id="btn-logic-new-round" class="pill-btn primary-btn">${t('play.patterns.newRound')}</button>
        <button type="button" id="btn-logic-switch-mode" class="pill-btn accent-btn">
          ${activeMode === 'sequence' ? t('play.patterns.modes.odd') : t('play.patterns.modes.sequence')}
        </button>
      </div>
    </div>
  `;

  const render = () => {
    if (!mounted) return;
    const bodyHtml = roundCompleted
      ? renderRoundWin()
      : activeMode === 'sequence'
        ? renderSequenceBody()
        : renderOddBody();

    container.innerHTML = `
      <div class="logic-patterns-panel">
        <div class="logic-mode-header">
          <div class="puzzle-cats-bar" role="group" aria-label="${t('play.patterns.chooseMode')}">
            <button
              type="button"
              class="puzzle-cat-btn ${activeMode === 'sequence' ? 'active' : ''}"
              data-logic-mode="sequence"
              aria-pressed="${activeMode === 'sequence' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🧩</span>
              <span>${t('play.patterns.modes.sequence')}</span>
            </button>
            <button
              type="button"
              class="puzzle-cat-btn ${activeMode === 'odd' ? 'active' : ''}"
              data-logic-mode="odd"
              aria-pressed="${activeMode === 'odd' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🔎</span>
              <span>${t('play.patterns.modes.odd')}</span>
            </button>
          </div>
          ${renderProgressDots()}
        </div>
        ${bodyHtml}
      </div>
    `;

    attachMediaBehaviors(container);

    container.querySelectorAll('[data-logic-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-logic-mode');
        if (!nextMode || nextMode === activeMode) return;
        playPop();
        stopSpeech();
        activeMode = nextMode;
        startFreshRound({ speakPrompt: true });
      });
    });

    container.querySelectorAll('[data-pattern-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLevel = btn.getAttribute('data-pattern-level');
        if (!nextLevel || nextLevel === levelId) return;
        playPop();
        stopSpeech();
        levelId = nextLevel;
        startFreshRound({ speakPrompt: false });
      });
    });

    container.querySelector('#btn-logic-listen')?.addEventListener('click', () => {
      playPop();
      const promptKey =
        activeMode === 'sequence' ? 'play.patterns.seqPrompt' : 'play.patterns.oddPrompt';
      void speakKey(promptKey, t(promptKey), getLang());
    });

    container.querySelector('#btn-logic-new-round')?.addEventListener('click', () => {
      playPop();
      stopSpeech();
      startFreshRound({ speakPrompt: true });
    });

    container.querySelector('#btn-logic-switch-mode')?.addEventListener('click', () => {
      playPop();
      stopSpeech();
      activeMode = activeMode === 'sequence' ? 'odd' : 'sequence';
      startFreshRound({ speakPrompt: true });
    });

    if (!roundCompleted && activeMode === 'sequence') {
      container.querySelectorAll('[data-seq-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (taskSolved || btn.disabled) return;
          const idx = Number(btn.getAttribute('data-seq-choice'));
          if (checkSequenceAnswer(currentTask, idx)) {
            taskSolved = true;
            if (questionScaffold) {
              const { wasAssisted } = questionScaffold.recordSuccess();
              if (wasAssisted) roundAssistedCount += 1;
            }
            playSuccess();
            void speakKey('play.patterns.seqCorrect', t('play.patterns.seqCorrect'), getLang());
            render();
            advanceAfterCorrect();
          } else {
            wrongIndices.add(idx);
            if (questionScaffold) {
              questionScaffold.recordError(idx);
            }
            playGentleError();
            void speakKey('play.oddTryAgain', t('play.oddTryAgain'), getLang());
            render();
          }
        });
      });
    } else if (!roundCompleted && activeMode === 'odd') {
      container.querySelectorAll('[data-odd-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (taskSolved || btn.disabled) return;
          const idx = Number(btn.getAttribute('data-odd-choice'));
          if (checkOddOneOutAnswer(currentTask, idx)) {
            taskSolved = true;
            if (questionScaffold) {
              const { wasAssisted } = questionScaffold.recordSuccess();
              if (wasAssisted) roundAssistedCount += 1;
            }
            playSuccess();
            void speakKey(currentTask.explainKey, t(currentTask.explainKey), getLang());
            render();
            advanceAfterCorrect();
          } else {
            wrongIndices.add(idx);
            if (questionScaffold) {
              questionScaffold.recordError(idx);
            }
            playGentleError();
            void speakKey('play.oddTryAgain', t('play.oddTryAgain'), getLang());
            render();
          }
        });
      });
    }
  };

  void preloadPhotoManifest();
  startFreshRound({ speakPrompt: true });

  return () => {
    mounted = false;
    clearTimers();
    stopSpeech();
  };
}
