/**
 * Offline KidNet — Adaptive Scaffolding & Anti-Guessing Engine (PR #15, Module B).
 *
 * Pure, deterministic helpers that stop mechanical button-mashing and gently
 * guide 3–6-year-old learners toward real comprehension:
 *
 * 1. Per-question Scaffolding (`createQuestionScaffold`):
 *    - 0 or 1 error: lets the child try freely without narrowing choices.
 *    - >= 2 consecutive errors: activates `hintActive = true` and deterministically
 *      dims/eliminates 1 wrong option (for 3 choices) or 2 wrong options (for 4+
 *      choices) while NEVER eliminating the correct answer and always preserving
 *      at least 1 remaining distractor.
 *    - On success (`recordSuccess`): reports `wasAssisted` (`true` when scaffolding
 *      activated or >= 2 errors occurred) and resets question state cleanly.
 *
 * 2. Per-module Mastery & Adaptive Tier (`updateModuleMastery`):
 *    - Tracks compact fail-closed per-module stats:
 *      `{ assistedRounds, flawlessStreak, assistedStreak, totalRounds, recommendedTier }`
 *      where `recommendedTier` is `'easy' | 'standard' | 'challenge'`.
 *    - 3 consecutive flawless rounds (`roundAssistedCount === 0`) promote
 *      `recommendedTier` by 1 step (`easy -> standard -> challenge`).
 *    - 2 consecutive rounds with >= 2 assisted tasks gently lower
 *      `recommendedTier` by 1 step (`challenge -> standard -> easy`).
 *
 * Strictly pure, deterministic, zero network calls, fail-closed on invalid input.
 */

export const SCAFFOLD_MODULE_IDS = Object.freeze([
  'visual_math',
  'logic_patterns',
  'professions',
  'word_builder',
  'phonics_syllables',
  'robot_coder',
]);

export const ADAPTIVE_TIERS = Object.freeze(['easy', 'standard', 'challenge']);
export const DEFAULT_ADAPTIVE_TIER = 'standard';
export const FLAWLESS_PROMOTE_STREAK = 3;
export const ASSISTED_DEMOTE_STREAK = 2;
export const HEAVY_ASSIST_THRESHOLD = 2;

const SCAFFOLD_MODULE_SET = new Set(SCAFFOLD_MODULE_IDS);
const ADAPTIVE_TIER_SET = new Set(ADAPTIVE_TIERS);
const MAX_STAT_COUNTER = 1_000_000;

/**
 * Return true if `moduleId` is an integrated scaffolding quiz module ID.
 * @param {unknown} moduleId
 * @returns {boolean}
 */
export function isScaffoldModuleId(moduleId) {
  return typeof moduleId === 'string' && SCAFFOLD_MODULE_SET.has(moduleId);
}

/**
 * Return true if `tier` is a valid adaptive difficulty tier.
 * @param {unknown} tier
 * @returns {boolean}
 */
export function isValidAdaptiveTier(tier) {
  return typeof tier === 'string' && ADAPTIVE_TIER_SET.has(tier);
}

/**
 * Create a clean fail-closed default mastery record for a single quiz module.
 * @returns {{
 *   assistedRounds: number,
 *   flawlessStreak: number,
 *   assistedStreak: number,
 *   totalRounds: number,
 *   recommendedTier: 'easy' | 'standard' | 'challenge'
 * }}
 */
export function createDefaultModuleMastery() {
  return {
    assistedRounds: 0,
    flawlessStreak: 0,
    assistedStreak: 0,
    totalRounds: 0,
    recommendedTier: DEFAULT_ADAPTIVE_TIER,
  };
}

/**
 * Create a clean fail-closed mastery map across all scaffolding modules.
 * @returns {Record<string, ReturnType<typeof createDefaultModuleMastery>>}
 */
export function createDefaultScaffoldingMastery() {
  const out = {};
  for (const id of SCAFFOLD_MODULE_IDS) {
    out[id] = createDefaultModuleMastery();
  }
  return out;
}

/**
 * Validate and clamp a non-negative integer counter fail-closed.
 * @param {unknown} value
 * @returns {number}
 */
function sanitizeCounter(value) {
  if (typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 0) {
    return Math.min(MAX_STAT_COUNTER, value);
  }
  return 0;
}

/**
 * Strictly sanitize a single module's mastery record fail-closed.
 * @param {unknown} raw
 * @returns {ReturnType<typeof createDefaultModuleMastery>}
 */
export function sanitizeModuleMastery(raw) {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return createDefaultModuleMastery();
  }
  return {
    assistedRounds: sanitizeCounter(raw.assistedRounds),
    flawlessStreak: sanitizeCounter(raw.flawlessStreak),
    assistedStreak: sanitizeCounter(raw.assistedStreak),
    totalRounds: sanitizeCounter(raw.totalRounds),
    recommendedTier: isValidAdaptiveTier(raw.recommendedTier)
      ? raw.recommendedTier
      : DEFAULT_ADAPTIVE_TIER,
  };
}

/**
 * Strictly sanitize persisted `scaffoldingMastery` object across all integrated modules.
 * Unknown module keys are discarded and corrupted entries fail closed to defaults.
 * @param {unknown} raw
 * @returns {Record<string, ReturnType<typeof createDefaultModuleMastery>>}
 */
export function sanitizeScaffoldingMastery(raw) {
  const result = createDefaultScaffoldingMastery();
  if (raw === undefined) {
    return result;
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    console.error('[KidNet Scaffolding] Corrupted scaffoldingMastery payload; failing closed to defaults.');
    return result;
  }
  for (const id of SCAFFOLD_MODULE_IDS) {
    if (Object.prototype.hasOwnProperty.call(raw, id)) {
      result[id] = sanitizeModuleMastery(raw[id]);
    }
  }
  return result;
}

/**
 * Deterministically compute how many wrong options to eliminate once
 * scaffolding activates (`consecutiveErrors >= 2`):
 * - 3 options  -> eliminate 1 wrong option (leaves correct + 1 distractor)
 * - 4+ options -> eliminate 2 wrong options (leaves correct + >= 1 distractor)
 * - <= 2 options -> eliminate 0 options (always preserve at least 1 distractor)
 *
 * @param {number} optionsCount
 * @returns {number}
 */
export function computeEliminationCount(optionsCount) {
  if (!Number.isInteger(optionsCount) || optionsCount <= 2) {
    return 0;
  }
  const desired = optionsCount === 3 ? 1 : 2;
  return Math.min(desired, optionsCount - 2);
}

/**
 * Create a deterministic per-question Adaptive Scaffolding controller.
 *
 * @param {number} optionsCount Total number of answer options (>= 2)
 * @param {number} correctIndex 0-based index of the correct option
 * @returns {{
 *   recordError: (wrongIndex: number) => {
 *     consecutiveErrors: number,
 *     hintActive: boolean,
 *     eliminatedIndices: number[],
 *     wasAssisted: boolean
 *   },
 *   recordSuccess: () => { wasAssisted: boolean, consecutiveErrors: number },
 *   isEliminated: (index: number) => boolean,
 *   getSnapshot: () => {
 *     optionsCount: number,
 *     correctIndex: number,
 *     consecutiveErrors: number,
 *     hintActive: boolean,
 *     eliminatedIndices: number[],
 *     wasAssisted: boolean
 *   }
 * }}
 */
export function createQuestionScaffold(optionsCount, correctIndex) {
  const safeCount =
    Number.isInteger(optionsCount) && optionsCount >= 2 ? optionsCount : 2;
  const safeCorrect =
    Number.isInteger(correctIndex) && correctIndex >= 0 && correctIndex < safeCount
      ? correctIndex
      : 0;

  let consecutiveErrors = 0;
  let hintActive = false;
  let wasAssisted = false;
  /** @type {number[]} */
  let tappedWrongOrder = [];
  /** @type {number[]} */
  let eliminatedIndices = [];

  const buildEliminatedIndices = () => {
    const targetCount = computeEliminationCount(safeCount);
    if (targetCount <= 0) {
      return [];
    }

    const picked = [];
    const pickedSet = new Set();

    // 1. Prioritize already-tapped wrong indices deterministically (never the correct index).
    for (const idx of tappedWrongOrder) {
      if (picked.length >= targetCount) break;
      if (idx !== safeCorrect && idx >= 0 && idx < safeCount && !pickedSet.has(idx)) {
        pickedSet.add(idx);
        picked.push(idx);
      }
    }

    // 2. Fill remaining slots deterministically in ascending index order (never the correct index).
    for (let idx = 0; idx < safeCount && picked.length < targetCount; idx += 1) {
      if (idx !== safeCorrect && !pickedSet.has(idx)) {
        pickedSet.add(idx);
        picked.push(idx);
      }
    }

    return picked.sort((a, b) => a - b);
  };

  const getSnapshot = () => ({
    optionsCount: safeCount,
    correctIndex: safeCorrect,
    consecutiveErrors,
    hintActive,
    eliminatedIndices: eliminatedIndices.slice(),
    wasAssisted,
  });

  const recordError = (wrongIndex) => {
    if (
      Number.isInteger(wrongIndex) &&
      wrongIndex >= 0 &&
      wrongIndex < safeCount &&
      wrongIndex !== safeCorrect
    ) {
      if (!tappedWrongOrder.includes(wrongIndex)) {
        tappedWrongOrder.push(wrongIndex);
      }
    }

    consecutiveErrors += 1;
    if (consecutiveErrors >= 2) {
      hintActive = true;
      wasAssisted = true;
      if (eliminatedIndices.length === 0) {
        eliminatedIndices = buildEliminatedIndices();
      }
    }

    return {
      consecutiveErrors,
      hintActive,
      eliminatedIndices: eliminatedIndices.slice(),
      wasAssisted,
    };
  };

  const recordSuccess = () => {
    const result = {
      wasAssisted: Boolean(wasAssisted || hintActive || consecutiveErrors >= 2),
      consecutiveErrors,
    };
    consecutiveErrors = 0;
    hintActive = false;
    wasAssisted = false;
    tappedWrongOrder = [];
    eliminatedIndices = [];
    return result;
  };

  const isEliminated = (index) => eliminatedIndices.includes(index);

  return {
    recordError,
    recordSuccess,
    isEliminated,
    getSnapshot,
  };
}

/**
 * Pure transition updating a module's mastery record after completing one round.
 *
 * Rules:
 * - `roundAssistedCount === 0` (flawless round): increments `flawlessStreak`,
 *   resets `assistedStreak`; reaching 3 promotes `recommendedTier` by 1 step
 *   and resets `flawlessStreak` to 0.
 * - `roundAssistedCount > 0`: increments `assistedRounds` and resets `flawlessStreak`.
 * - `roundAssistedCount >= 2` (heavy hints in round): increments `assistedStreak`;
 *   reaching 2 gently lowers `recommendedTier` by 1 step and resets `assistedStreak` to 0.
 *
 * @param {unknown} prevMastery
 * @param {number} roundAssistedCount Number of assisted tasks in the finished round
 * @returns {ReturnType<typeof createDefaultModuleMastery>}
 */
export function updateModuleMastery(prevMastery, roundAssistedCount) {
  const current = sanitizeModuleMastery(prevMastery);
  const safeAssisted =
    typeof roundAssistedCount === 'number' &&
    Number.isInteger(roundAssistedCount) &&
    Number.isFinite(roundAssistedCount) &&
    roundAssistedCount >= 0
      ? roundAssistedCount
      : 0;

  let { assistedRounds, flawlessStreak, assistedStreak, totalRounds, recommendedTier } = current;
  totalRounds = Math.min(MAX_STAT_COUNTER, totalRounds + 1);

  const tierIndex = ADAPTIVE_TIERS.indexOf(recommendedTier);

  if (safeAssisted === 0) {
    flawlessStreak = Math.min(MAX_STAT_COUNTER, flawlessStreak + 1);
    assistedStreak = 0;
    if (flawlessStreak >= FLAWLESS_PROMOTE_STREAK) {
      if (tierIndex < ADAPTIVE_TIERS.length - 1) {
        recommendedTier = ADAPTIVE_TIERS[tierIndex + 1];
      }
      flawlessStreak = 0;
    }
  } else {
    assistedRounds = Math.min(MAX_STAT_COUNTER, assistedRounds + 1);
    flawlessStreak = 0;
    if (safeAssisted >= HEAVY_ASSIST_THRESHOLD) {
      assistedStreak = Math.min(MAX_STAT_COUNTER, assistedStreak + 1);
      if (assistedStreak >= ASSISTED_DEMOTE_STREAK) {
        if (tierIndex > 0) {
          recommendedTier = ADAPTIVE_TIERS[tierIndex - 1];
        }
        assistedStreak = 0;
      }
    } else {
      assistedStreak = 0;
    }
  }

  return {
    assistedRounds,
    flawlessStreak,
    assistedStreak,
    totalRounds,
    recommendedTier,
  };
}

/**
 * Compute a gentle caregiver mastery badge classification for an integrated module.
 * Returns `'confident' | 'in_progress' | 'needs_hints' | null`.
 *
 * @param {unknown} mastery
 * @returns {'confident' | 'in_progress' | 'needs_hints' | null}
 */
export function getMasteryBadgeStatus(mastery) {
  const rec = sanitizeModuleMastery(mastery);
  if (rec.totalRounds === 0) {
    return null;
  }
  if (rec.recommendedTier === 'challenge' || (rec.flawlessStreak >= 2 && rec.recommendedTier !== 'easy')) {
    return 'confident';
  }
  if (
    rec.recommendedTier === 'easy' ||
    rec.assistedStreak >= 1 ||
    (rec.totalRounds >= 2 && rec.assistedRounds / rec.totalRounds >= 0.5)
  ) {
    return 'needs_hints';
  }
  return 'in_progress';
}
