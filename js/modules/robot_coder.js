/**
 * Offline KidNet — Play Sub-module: Pre-Coding "Robot Explorer" (PR #16).
 *
 * Gentle Bee-Bot / Kodable-lite directional sequencing & computational thinking
 * game for ages 4.5–6 with ZERO new WebP photos (100% crisp inline SVG):
 *
 * - 12 progressive, deterministically BFS-verified levels:
 *   * Levels 1–4  (4×4, Easy): straight paths & 1 turn (3–4 commands, 0–2 obstacles)
 *   * Levels 5–8  (4×4, Medium): 2–3 turns & craters (5–6 commands)
 *   * Levels 9–12 (5×5, Challenge): mini-mazes with craters (7–8 commands)
 * - 4 large colorful arrow buttons (UP ↑, RIGHT →, DOWN ↓, LEFT ←) build a
 *   numbered horizontal Command Tape (`1, 2, 3...`).
 * - Controls: "Go ▶" (animated execution with strict input lock), "Step"
 *   (single-step visual debugging), "Undo ⌫", "Clear", and "Hint 💡" (computes
 *   the BFS shortest path from the current program state and highlights ONLY
 *   the next 1 correct arrow).
 * - Non-punishing debugging: hitting an obstacle or wall plays `playGentleTryAgain()`,
 *   highlights the exact failing step (`is-error-step`) in the tape, returns
 *   the robot to start, and PRESERVES the command tape so the child can fix it!
 * - Gentle scaffolding: after 2 failed attempts on the same level, the Hint
 *   button pulses visually (`is-hint-pulse`).
 * - Awards 1 Sticker Album star every 3 completed levels (`awardActivityStar('robot_coder', 1)`)
 *   and tracks mastery via `recordModuleMastery('robot_coder', ...)`.
 * - Clean lifecycle: generation counter + `registerAudioStopHook` immediately
 *   stop animations on tab switch, restart, or Break-Time overlay.
 */

import { getLang, t } from '../core/i18n.js';
import { speakKey, stopSpeech, registerAudioStopHook } from '../core/audio.js';
import {
  playTap,
  playSuccess,
  playGentleTryAgain,
  playCelebration,
} from '../core/sfx.js';
import { awardActivityStar, recordModuleMastery } from '../core/state.js';

/** Canonical movement directions for Robot Explorer. */
export const ROBOT_DIRECTIONS = Object.freeze(['UP', 'RIGHT', 'DOWN', 'LEFT']);

/** Row/column delta and display arrow for each direction. */
export const DIRECTION_META = Object.freeze({
  UP: Object.freeze({ dr: -1, dc: 0, arrow: '↑', color: '#2563EB', angle: 0 }),
  RIGHT: Object.freeze({ dr: 0, dc: 1, arrow: '→', color: '#16A34A', angle: 90 }),
  DOWN: Object.freeze({ dr: 1, dc: 0, arrow: '↓', color: '#EA580C', angle: 180 }),
  LEFT: Object.freeze({ dr: 0, dc: -1, arrow: '←', color: '#9333EA', angle: 270 }),
});

/** Number of completed levels needed to award 1 Sticker Album star. */
export const ROBOT_LEVELS_PER_STAR = 3;

/** Step animation delay during "Go ▶" execution (ms). */
const STEP_ANIMATION_MS = 450;

/**
 * 12 progressive, deterministically BFS-solvable levels spanning 4×4 Easy,
 * 4×4 Medium, and 5×5 Challenge grids across alternating Space & Garden themes.
 */
export const ROBOT_LEVELS = Object.freeze([
  // Levels 1–4: 4×4 Easy (straight paths & 1 turn, 0–2 obstacles)
  Object.freeze({
    id: 1,
    size: 4,
    tier: 'easy',
    theme: 'space',
    start: Object.freeze({ row: 1, col: 0 }),
    goal: Object.freeze({ row: 1, col: 3 }),
    obstacles: Object.freeze([]),
    maxCommands: 8,
  }),
  Object.freeze({
    id: 2,
    size: 4,
    tier: 'easy',
    theme: 'garden',
    start: Object.freeze({ row: 3, col: 1 }),
    goal: Object.freeze({ row: 0, col: 1 }),
    obstacles: Object.freeze([]),
    maxCommands: 8,
  }),
  Object.freeze({
    id: 3,
    size: 4,
    tier: 'easy',
    theme: 'space',
    start: Object.freeze({ row: 2, col: 0 }),
    goal: Object.freeze({ row: 0, col: 2 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 1, col: 0 }),
      Object.freeze({ row: 1, col: 1 }),
    ]),
    maxCommands: 8,
  }),
  Object.freeze({
    id: 4,
    size: 4,
    tier: 'easy',
    theme: 'garden',
    start: Object.freeze({ row: 0, col: 0 }),
    goal: Object.freeze({ row: 2, col: 2 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 1, col: 0 }),
      Object.freeze({ row: 1, col: 1 }),
    ]),
    maxCommands: 8,
  }),

  // Levels 5–8: 4×4 Medium (2–3 turns, obstacles/craters, 5–6 commands)
  Object.freeze({
    id: 5,
    size: 4,
    tier: 'medium',
    theme: 'space',
    start: Object.freeze({ row: 3, col: 0 }),
    goal: Object.freeze({ row: 1, col: 3 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 2, col: 0 }),
      Object.freeze({ row: 3, col: 2 }),
      Object.freeze({ row: 1, col: 1 }),
    ]),
    maxCommands: 10,
  }),
  Object.freeze({
    id: 6,
    size: 4,
    tier: 'medium',
    theme: 'garden',
    start: Object.freeze({ row: 0, col: 0 }),
    goal: Object.freeze({ row: 2, col: 3 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 1, col: 0 }),
      Object.freeze({ row: 1, col: 1 }),
      Object.freeze({ row: 0, col: 3 }),
    ]),
    maxCommands: 10,
  }),
  Object.freeze({
    id: 7,
    size: 4,
    tier: 'medium',
    theme: 'space',
    start: Object.freeze({ row: 3, col: 3 }),
    goal: Object.freeze({ row: 0, col: 0 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 2, col: 3 }),
      Object.freeze({ row: 2, col: 2 }),
      Object.freeze({ row: 1, col: 1 }),
      Object.freeze({ row: 0, col: 2 }),
    ]),
    maxCommands: 10,
  }),
  Object.freeze({
    id: 8,
    size: 4,
    tier: 'medium',
    theme: 'garden',
    start: Object.freeze({ row: 0, col: 3 }),
    goal: Object.freeze({ row: 3, col: 0 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 0, col: 1 }),
      Object.freeze({ row: 1, col: 3 }),
      Object.freeze({ row: 2, col: 2 }),
      Object.freeze({ row: 2, col: 1 }),
    ]),
    maxCommands: 10,
  }),

  // Levels 9–12: 5×5 Challenge (mini-mazes with craters, 7–8 commands)
  Object.freeze({
    id: 9,
    size: 5,
    tier: 'challenge',
    theme: 'space',
    start: Object.freeze({ row: 4, col: 0 }),
    goal: Object.freeze({ row: 0, col: 3 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 3, col: 0 }),
      Object.freeze({ row: 3, col: 1 }),
      Object.freeze({ row: 1, col: 1 }),
      Object.freeze({ row: 1, col: 2 }),
      Object.freeze({ row: 2, col: 4 }),
    ]),
    maxCommands: 12,
  }),
  Object.freeze({
    id: 10,
    size: 5,
    tier: 'challenge',
    theme: 'garden',
    start: Object.freeze({ row: 0, col: 0 }),
    goal: Object.freeze({ row: 3, col: 4 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 1, col: 0 }),
      Object.freeze({ row: 1, col: 1 }),
      Object.freeze({ row: 0, col: 3 }),
      Object.freeze({ row: 2, col: 2 }),
      Object.freeze({ row: 2, col: 3 }),
      Object.freeze({ row: 4, col: 2 }),
    ]),
    maxCommands: 12,
  }),
  Object.freeze({
    id: 11,
    size: 5,
    tier: 'challenge',
    theme: 'space',
    start: Object.freeze({ row: 4, col: 4 }),
    goal: Object.freeze({ row: 0, col: 0 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 3, col: 4 }),
      Object.freeze({ row: 3, col: 3 }),
      Object.freeze({ row: 2, col: 1 }),
      Object.freeze({ row: 1, col: 1 }),
      Object.freeze({ row: 1, col: 2 }),
      Object.freeze({ row: 0, col: 3 }),
    ]),
    maxCommands: 12,
  }),
  Object.freeze({
    id: 12,
    size: 5,
    tier: 'challenge',
    theme: 'garden',
    start: Object.freeze({ row: 4, col: 0 }),
    goal: Object.freeze({ row: 0, col: 4 }),
    obstacles: Object.freeze([
      Object.freeze({ row: 3, col: 0 }),
      Object.freeze({ row: 3, col: 1 }),
      Object.freeze({ row: 2, col: 3 }),
      Object.freeze({ row: 1, col: 1 }),
      Object.freeze({ row: 1, col: 2 }),
      Object.freeze({ row: 1, col: 3 }),
      Object.freeze({ row: 4, col: 3 }),
    ]),
    maxCommands: 12,
  }),
]);

/** Look up a level by its 1-based numeric ID (falls back cleanly to Level 1). */
export function getRobotLevelById(id) {
  return ROBOT_LEVELS.find((lvl) => lvl.id === id) || ROBOT_LEVELS[0];
}

/** Return true if `(row, col)` is strictly inside `[0..size-1]`. */
export function isCellInBounds(size, row, col) {
  return (
    Number.isInteger(size) &&
    size >= 2 &&
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < size &&
    col >= 0 &&
    col < size
  );
}

/** Build a fast lookup Set (`"r,c"`) of obstacles for a level. */
function makeObstacleSet(level) {
  const set = new Set();
  if (level && Array.isArray(level.obstacles)) {
    for (const obs of level.obstacles) {
      set.add(`${obs.row},${obs.col}`);
    }
  }
  return set;
}

/**
 * Validate structural integrity of a Robot Explorer level definition.
 * @param {typeof ROBOT_LEVELS[number]} level
 * @returns {boolean}
 */
export function isValidRobotLevel(level) {
  if (!level || typeof level !== 'object') return false;
  if (level.size !== 4 && level.size !== 5) return false;
  if (!level.start || !level.goal) return false;
  if (!isCellInBounds(level.size, level.start.row, level.start.col)) return false;
  if (!isCellInBounds(level.size, level.goal.row, level.goal.col)) return false;
  if (level.start.row === level.goal.row && level.start.col === level.goal.col) return false;
  if (!Array.isArray(level.obstacles)) return false;

  const seen = new Set();
  for (const obs of level.obstacles) {
    if (!obs || !isCellInBounds(level.size, obs.row, obs.col)) return false;
    if (obs.row === level.start.row && obs.col === level.start.col) return false;
    if (obs.row === level.goal.row && obs.col === level.goal.col) return false;
    const key = `${obs.row},${obs.col}`;
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return Number.isInteger(level.maxCommands) && level.maxCommands >= 1;
}

/**
 * Compute the exact shortest path from `fromPos` to `level.goal` using Breadth-First Search.
 * Returns an array of `ROBOT_DIRECTIONS`, or `null` if unreachable.
 *
 * @param {typeof ROBOT_LEVELS[number]} level
 * @param {{ row: number, col: number }} [fromPos]
 * @returns {Array<'UP' | 'RIGHT' | 'DOWN' | 'LEFT'> | null}
 */
export function findShortestPathBFS(level, fromPos = level?.start) {
  if (!level || !fromPos || !isCellInBounds(level.size, fromPos.row, fromPos.col)) {
    return null;
  }
  const obstacles = makeObstacleSet(level);
  if (obstacles.has(`${fromPos.row},${fromPos.col}`)) {
    return null;
  }
  if (fromPos.row === level.goal.row && fromPos.col === level.goal.col) {
    return [];
  }

  const queue = [{ row: fromPos.row, col: fromPos.col, path: [] }];
  const visited = new Set([`${fromPos.row},${fromPos.col}`]);

  while (queue.length > 0) {
    const current = queue.shift();
    for (const dir of ROBOT_DIRECTIONS) {
      const { dr, dc } = DIRECTION_META[dir];
      const nr = current.row + dr;
      const nc = current.col + dc;
      const key = `${nr},${nc}`;
      if (!isCellInBounds(level.size, nr, nc) || obstacles.has(key) || visited.has(key)) {
        continue;
      }
      const nextPath = [...current.path, dir];
      if (nr === level.goal.row && nc === level.goal.col) {
        return nextPath;
      }
      visited.add(key);
      queue.push({ row: nr, col: nc, path: nextPath });
    }
  }
  return null;
}

/**
 * Pure deterministic simulator for executing a command sequence on `level`.
 * Reports exact step trace, success detection, or exact `failedStepIndex` on
 * wall/obstacle collision without mutating the input `program` array.
 *
 * @param {typeof ROBOT_LEVELS[number]} level
 * @param {readonly string[]} program
 * @returns {{
 *   status: 'success' | 'failed' | 'incomplete',
 *   reason: 'out_of_bounds' | 'obstacle' | 'invalid_command' | null,
 *   failedStepIndex: number | null,
 *   finalPos: { row: number, col: number },
 *   hitPos: { row: number, col: number } | null,
 *   reachedGoal: boolean,
 *   completedAtStep: number | null,
 *   trace: Array<{ stepIndex: number, command: string, row: number, col: number, ok: boolean }>
 * }}
 */
export function simulateRobotProgram(level, program) {
  const safeProgram = Array.isArray(program) ? program : [];
  const obstacles = makeObstacleSet(level);
  let row = level.start.row;
  let col = level.start.col;
  const trace = [];

  for (let i = 0; i < safeProgram.length; i += 1) {
    const cmd = safeProgram[i];
    const meta = DIRECTION_META[cmd];
    if (!meta) {
      return {
        status: 'failed',
        reason: 'invalid_command',
        failedStepIndex: i,
        finalPos: { row, col },
        hitPos: null,
        reachedGoal: false,
        completedAtStep: null,
        trace,
      };
    }

    const nr = row + meta.dr;
    const nc = col + meta.dc;
    if (!isCellInBounds(level.size, nr, nc)) {
      trace.push({ stepIndex: i, command: cmd, row: nr, col: nc, ok: false });
      return {
        status: 'failed',
        reason: 'out_of_bounds',
        failedStepIndex: i,
        finalPos: { row, col },
        hitPos: { row: nr, col: nc },
        reachedGoal: false,
        completedAtStep: null,
        trace,
      };
    }

    if (obstacles.has(`${nr},${nc}`)) {
      trace.push({ stepIndex: i, command: cmd, row: nr, col: nc, ok: false });
      return {
        status: 'failed',
        reason: 'obstacle',
        failedStepIndex: i,
        finalPos: { row, col },
        hitPos: { row: nr, col: nc },
        reachedGoal: false,
        completedAtStep: null,
        trace,
      };
    }

    row = nr;
    col = nc;
    trace.push({ stepIndex: i, command: cmd, row, col, ok: true });

    if (row === level.goal.row && col === level.goal.col) {
      return {
        status: 'success',
        reason: null,
        failedStepIndex: null,
        finalPos: { row, col },
        hitPos: null,
        reachedGoal: true,
        completedAtStep: i,
        trace,
      };
    }
  }

  return {
    status: 'incomplete',
    reason: null,
    failedStepIndex: null,
    finalPos: { row, col },
    hitPos: null,
    reachedGoal: false,
    completedAtStep: null,
    trace,
  };
}

/**
 * Compute a gentle 1-step BFS hint from the current state of the child's program:
 * - If the current program already reaches the star -> `{ action: 'run', direction: null }`.
 * - If the current program has no errors yet -> BFS from its endpoint and return
 *   ONLY the next 1 arrow (`{ action: 'add', direction }`).
 * - If the current program hits an obstacle/wall -> highlight `failedStepIndex`
 *   AND compute the valid BFS arrow from the last valid position before the error
 *   (`{ action: 'fix', direction, failedStepIndex }`).
 *
 * @param {typeof ROBOT_LEVELS[number]} level
 * @param {readonly string[]} program
 */
export function computeRobotHint(level, program) {
  const sim = simulateRobotProgram(level, program);
  if (sim.status === 'success') {
    return {
      action: 'run',
      direction: null,
      failedStepIndex: null,
      remainingPath: [],
    };
  }
  const path = findShortestPathBFS(level, sim.finalPos);
  if (sim.status === 'failed') {
    return {
      action: 'fix',
      direction: path && path.length > 0 ? path[0] : null,
      failedStepIndex: sim.failedStepIndex,
      remainingPath: path || [],
    };
  }
  return {
    action: 'add',
    direction: path && path.length > 0 ? path[0] : null,
    failedStepIndex: null,
    remainingPath: path || [],
  };
}

/** Inline SVG for the friendly Explorer Robot. */
function renderRobotSvg(facing = 'RIGHT', mood = 'happy') {
  const eyeStyle =
    mood === 'bump'
      ? '<path d="M24 34l6 6M30 34l-6 6M42 34l6 6M48 34l-6 6" stroke="#1E293B" stroke-width="2.6" stroke-linecap="round"/>'
      : '<circle cx="28" cy="37" r="4" fill="#38BDF8"/><circle cx="44" cy="37" r="4" fill="#38BDF8"/><circle cx="29" cy="36" r="1.4" fill="#FFFFFF"/><circle cx="45" cy="36" r="1.4" fill="#FFFFFF"/>';
  const mouth =
    mood === 'win'
      ? '<path d="M28 46q8 7 16 0" fill="none" stroke="#34D399" stroke-width="3" stroke-linecap="round"/>'
      : mood === 'bump'
        ? '<path d="M30 48q6-4 12 0" fill="none" stroke="#FBBF24" stroke-width="2.6" stroke-linecap="round"/>'
        : '<path d="M30 46q6 4 12 0" fill="none" stroke="#38BDF8" stroke-width="2.6" stroke-linecap="round"/>';
  const dirArrow = DIRECTION_META[facing]?.arrow || '→';
  return `
    <svg class="robot-sprite-svg mood-${mood}" viewBox="0 0 72 72" width="58" height="58" aria-hidden="true">
      <line x1="36" y1="8" x2="36" y2="18" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="36" cy="8" r="5" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
      <rect x="14" y="18" width="44" height="36" rx="12" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3"/>
      <rect x="20" y="26" width="32" height="24" rx="7" fill="#0F172A"/>
      ${eyeStyle}
      ${mouth}
      <rect x="18" y="54" width="12" height="10" rx="4" fill="#1E293B"/>
      <rect x="42" y="54" width="12" height="10" rx="4" fill="#1E293B"/>
      <rect x="8" y="30" width="6" height="14" rx="3" fill="#F59E0B"/>
      <rect x="58" y="30" width="6" height="14" rx="3" fill="#F59E0B"/>
      <text x="36" y="68" text-anchor="middle" fill="#1E3A8A" font-size="11" font-weight="900">${dirArrow}</text>
    </svg>
  `;
}

/** Inline SVG for the glowing Star Goal. */
function renderStarGoalSvg() {
  return `
    <svg class="robot-goal-svg" viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
      <circle cx="32" cy="32" r="26" fill="#FEF08A" opacity="0.45"/>
      <path d="M32 7l7.5 16 17.5 2-12.8 12 3.3 17.5L32 46l-15.5 8.5 3.3-17.5L7 25l17.5-2z"
        fill="#FACC15" stroke="#CA8A04" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="27" cy="28" r="2.2" fill="#92400E"/>
      <circle cx="37" cy="28" r="2.2" fill="#92400E"/>
      <path d="M28 34q4 3 8 0" fill="none" stroke="#92400E" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `;
}

/** Inline SVG for a Space Crater or Garden Rock obstacle. */
function renderObstacleSvg(theme) {
  if (theme === 'garden') {
    return `
      <svg class="robot-obs-svg" viewBox="0 0 64 64" width="48" height="48" aria-hidden="true">
        <path d="M10 48c2-18 12-28 24-28 14 0 22 10 22 28z" fill="#94A3B8" stroke="#475569" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="26" cy="34" rx="5" ry="3" fill="#CBD5E1"/>
        <circle cx="46" cy="44" r="6" fill="#22C55E" stroke="#166534" stroke-width="2"/>
        <circle cx="16" cy="46" r="5" fill="#4ADE80" stroke="#166534" stroke-width="2"/>
      </svg>`;
  }
  return `
    <svg class="robot-obs-svg" viewBox="0 0 64 64" width="48" height="48" aria-hidden="true">
      <ellipse cx="32" cy="36" rx="24" ry="18" fill="#64748B" stroke="#334155" stroke-width="3"/>
      <ellipse cx="32" cy="34" rx="16" ry="10" fill="#475569"/>
      <circle cx="22" cy="28" r="4" fill="#94A3B8"/>
      <circle cx="44" cy="38" r="3.5" fill="#94A3B8"/>
    </svg>`;
}

/**
 * Mount the Pre-Coding "Robot Explorer" sub-module into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountRobotCoder(container) {
  let currentLevelId = 1;
  let program = [];
  let robotPos = { ...getRobotLevelById(1).start };
  let robotFacing = 'RIGHT';
  let robotMood = 'happy'; // 'happy' | 'bump' | 'win'
  let visitedCells = new Set();
  let isRunning = false;
  let activeStepIndex = -1;
  let errorStepIndex = -1;
  let stepCursor = 0; // Tracks single-step "Step" mode progress
  let failedAttemptsOnLevel = 0;
  let hintUsedOnLevel = false;
  let hintedDirection = null;
  let levelSolved = false;
  let completedLevels = new Set();
  let batchCompletedCount = 0;
  let batchAssistedCount = 0;
  let feedbackText = '';
  let feedbackKind = '';

  let runGeneration = 0;
  let timers = [];
  let mounted = true;

  const clearRunTimers = () => {
    for (const id of timers) {
      clearTimeout(id);
    }
    timers = [];
  };

  const cancelActiveRun = () => {
    runGeneration += 1;
    clearRunTimers();
    isRunning = false;
    activeStepIndex = -1;
  };

  const unregisterAudioHook = registerAudioStopHook(() => {
    cancelActiveRun();
  });

  const isReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const resetRobotToStart = ({ clearErrors = false } = {}) => {
    const level = getRobotLevelById(currentLevelId);
    robotPos = { row: level.start.row, col: level.start.col };
    robotFacing = 'RIGHT';
    robotMood = 'happy';
    visitedCells = new Set([`${level.start.row},${level.start.col}`]);
    activeStepIndex = -1;
    stepCursor = 0;
    if (clearErrors) {
      errorStepIndex = -1;
    }
  };

  const loadLevel = (levelId, { announce = false } = {}) => {
    cancelActiveRun();
    const level = getRobotLevelById(levelId);
    currentLevelId = level.id;
    program = [];
    failedAttemptsOnLevel = 0;
    hintUsedOnLevel = false;
    hintedDirection = null;
    levelSolved = false;
    feedbackText = '';
    feedbackKind = '';
    resetRobotToStart({ clearErrors: true });
    render();
    if (announce) {
      void speakKey('play.robotCoder.prompt', t('play.robotCoder.prompt'), getLang());
    }
  };

  const handleLevelWin = () => {
    levelSolved = true;
    robotMood = 'win';
    activeStepIndex = -1;
    errorStepIndex = -1;
    hintedDirection = null;
    isRunning = false;

    const wasNew = !completedLevels.has(currentLevelId);
    completedLevels.add(currentLevelId);
    if (wasNew) {
      batchCompletedCount += 1;
      if (hintUsedOnLevel || failedAttemptsOnLevel >= 2) {
        batchAssistedCount += 1;
      }
      if (batchCompletedCount >= ROBOT_LEVELS_PER_STAR) {
        recordModuleMastery('robot_coder', batchAssistedCount);
        awardActivityStar('robot_coder', 1);
        batchCompletedCount = 0;
        batchAssistedCount = 0;
      }
    }

    playCelebration();
    feedbackText = t('play.robotCoder.levelWin');
    feedbackKind = 'ok';
    void speakKey('play.robotCoder.levelWin', t('play.robotCoder.levelWin'), getLang());
    render();
  };

  const handleStepFailure = (failedIdx, reason) => {
    const gen = runGeneration;
    isRunning = false;
    activeStepIndex = -1;
    errorStepIndex = failedIdx;
    robotMood = 'bump';
    failedAttemptsOnLevel += 1;
    stepCursor = 0;
    playGentleTryAgain();
    feedbackText =
      reason === 'out_of_bounds'
        ? t('play.robotCoder.outOfBounds', { step: failedIdx + 1 })
        : t('play.robotCoder.hitObstacle', { step: failedIdx + 1 });
    feedbackKind = 'try';
    void speakKey('play.robotCoder.tryAgain', t('play.robotCoder.tryAgain'), getLang());
    render();

    // Gently return robot to start while strictly preserving the child's command tape!
    const id = window.setTimeout(() => {
      timers = timers.filter((item) => item !== id);
      if (!mounted || gen !== runGeneration || levelSolved) return;
      const level = getRobotLevelById(currentLevelId);
      robotPos = { row: level.start.row, col: level.start.col };
      robotMood = 'happy';
      visitedCells = new Set([`${level.start.row},${level.start.col}`]);
      render();
    }, 680);
    timers.push(id);
  };

  const runFullProgram = () => {
    if (isRunning || levelSolved) return;
    if (program.length === 0) {
      playGentleTryAgain();
      feedbackText = t('play.robotCoder.emptyTape');
      feedbackKind = 'try';
      render();
      return;
    }

    cancelActiveRun();
    const gen = runGeneration;
    const level = getRobotLevelById(currentLevelId);
    const sim = simulateRobotProgram(level, program);
    resetRobotToStart({ clearErrors: true });
    hintedDirection = null;
    isRunning = true;
    feedbackText = t('play.robotCoder.running');
    feedbackKind = '';
    render();

    const delayMs = isReducedMotion() ? 160 : STEP_ANIMATION_MS;

    const executeStepAt = (idx) => {
      if (!mounted || gen !== runGeneration) return;
      if (idx >= sim.trace.length) {
        isRunning = false;
        activeStepIndex = -1;
        failedAttemptsOnLevel += 1;
        playGentleTryAgain();
        feedbackText = t('play.robotCoder.notThereYet');
        feedbackKind = 'try';
        render();
        return;
      }

      const step = sim.trace[idx];
      activeStepIndex = step.stepIndex;
      robotFacing = step.command;

      if (!step.ok) {
        handleStepFailure(step.stepIndex, sim.reason);
        return;
      }

      robotPos = { row: step.row, col: step.col };
      visitedCells.add(`${step.row},${step.col}`);
      playTap();
      render();

      if (sim.status === 'success' && sim.completedAtStep === step.stepIndex) {
        const winTimer = window.setTimeout(() => {
          timers = timers.filter((item) => item !== winTimer);
          if (!mounted || gen !== runGeneration) return;
          handleLevelWin();
        }, Math.min(280, delayMs));
        timers.push(winTimer);
        return;
      }

      const nextTimer = window.setTimeout(() => {
        timers = timers.filter((item) => item !== nextTimer);
        executeStepAt(idx + 1);
      }, delayMs);
      timers.push(nextTimer);
    };

    const startTimer = window.setTimeout(() => {
      timers = timers.filter((item) => item !== startTimer);
      executeStepAt(0);
    }, 180);
    timers.push(startTimer);
  };

  const runSingleStep = () => {
    if (isRunning || levelSolved) return;
    if (program.length === 0) {
      playGentleTryAgain();
      feedbackText = t('play.robotCoder.emptyTape');
      feedbackKind = 'try';
      render();
      return;
    }

    const level = getRobotLevelById(currentLevelId);
    const sim = simulateRobotProgram(level, program);
    if (stepCursor >= sim.trace.length) {
      resetRobotToStart({ clearErrors: true });
    }

    const step = sim.trace[stepCursor];
    if (!step) return;
    errorStepIndex = -1;
    hintedDirection = null;
    activeStepIndex = step.stepIndex;
    robotFacing = step.command;

    if (!step.ok) {
      handleStepFailure(step.stepIndex, sim.reason);
      return;
    }

    robotPos = { row: step.row, col: step.col };
    visitedCells.add(`${step.row},${step.col}`);
    stepCursor += 1;

    if (sim.status === 'success' && sim.completedAtStep === step.stepIndex) {
      handleLevelWin();
      return;
    }

    playTap();
    feedbackText = t('play.robotCoder.stepProgress', {
      current: stepCursor,
      total: program.length,
    });
    feedbackKind = '';
    render();
  };

  const renderLevelSelector = () => {
    const buttons = ROBOT_LEVELS.map((lvl) => {
      const isCurrent = lvl.id === currentLevelId;
      const isDone = completedLevels.has(lvl.id);
      return `
        <button
          type="button"
          class="robot-level-btn tier-${lvl.tier} ${isCurrent ? 'active' : ''} ${isDone ? 'done' : ''}"
          data-robot-level="${lvl.id}"
          ${isRunning ? 'disabled' : ''}
          aria-pressed="${isCurrent ? 'true' : 'false'}"
          aria-label="${t('play.robotCoder.levelLabel', { num: lvl.id })}"
        >
          <span>${lvl.id}</span>
          ${isDone ? '<span class="robot-level-check" aria-hidden="true">✓</span>' : ''}
        </button>`;
    }).join('');

    const currentLvl = getRobotLevelById(currentLevelId);
    const tierLabel = t(`play.robotCoder.tiers.${currentLvl.tier}`);
    return `
      <div class="robot-level-header">
        <div class="robot-level-title-row">
          <span class="robot-tier-pill tier-${currentLvl.tier}">${tierLabel} (${currentLvl.size}×${currentLvl.size})</span>
          <span class="timer-chip">${t('play.robotCoder.levelLabel', { num: currentLevelId })} / ${ROBOT_LEVELS.length}</span>
        </div>
        <div class="robot-level-strip" role="group" aria-label="${t('play.robotCoder.chooseLevel')}">
          ${buttons}
        </div>
      </div>
    `;
  };

  const renderGridBoard = () => {
    const level = getRobotLevelById(currentLevelId);
    const obsSet = makeObstacleSet(level);
    const cells = [];
    for (let r = 0; r < level.size; r += 1) {
      for (let c = 0; c < level.size; c += 1) {
        const key = `${r},${c}`;
        const isRobot = robotPos.row === r && robotPos.col === c;
        const isGoal = level.goal.row === r && level.goal.col === c;
        const isStart = level.start.row === r && level.start.col === c;
        const isObs = obsSet.has(key);
        const isVisited = visitedCells.has(key) && !isRobot;

        let content = '';
        if (isObs) {
          content = renderObstacleSvg(level.theme);
        } else if (isRobot) {
          content = renderRobotSvg(robotFacing, robotMood);
        } else if (isGoal) {
          content = renderStarGoalSvg();
        } else if (isVisited) {
          content = '<span class="robot-trail-dot" aria-hidden="true"></span>';
        }

        cells.push(`
          <div
            class="robot-cell ${isObs ? 'is-obstacle' : ''} ${isGoal ? 'is-goal' : ''} ${isStart ? 'is-start' : ''} ${isRobot ? 'has-robot' : ''}"
            data-rc="${r}-${c}"
          >
            ${content}
          </div>`);
      }
    }

    return `
      <div class="robot-board theme-${level.theme} size-${level.size}" role="img" aria-label="${t('play.robotCoder.boardLabel', { size: level.size })}">
        ${cells.join('')}
      </div>
    `;
  };

  const renderCommandTape = () => {
    const level = getRobotLevelById(currentLevelId);
    const chipsHtml =
      program.length === 0
        ? `<span class="robot-tape-placeholder">${t('play.robotCoder.tapePlaceholder')}</span>`
        : program
            .map((dir, idx) => {
              const meta = DIRECTION_META[dir];
              const isActive = activeStepIndex === idx;
              const isError = errorStepIndex === idx;
              return `
                <button
                  type="button"
                  class="robot-tape-chip dir-${dir.toLowerCase()} ${isActive ? 'is-active-step' : ''} ${isError ? 'is-error-step' : ''}"
                  data-remove-step="${idx}"
                  ${isRunning || levelSolved ? 'disabled' : ''}
                  aria-label="${idx + 1}. ${t(`play.robotCoder.dirs.${dir.toLowerCase()}`)}"
                  title="${t('play.robotCoder.tapToRemove')}"
                >
                  <span class="robot-tape-num">${idx + 1}</span>
                  <span class="robot-tape-arrow">${meta.arrow}</span>
                </button>`;
            })
            .join('');

    return `
      <div class="robot-tape-section">
        <div class="robot-tape-head">
          <span class="robot-tape-label">${t('play.robotCoder.tapeTitle')}</span>
          <span class="robot-tape-count">${program.length}/${level.maxCommands}</span>
        </div>
        <div class="robot-tape" role="list" aria-label="${t('play.robotCoder.tapeTitle')}">
          ${chipsHtml}
        </div>
      </div>
    `;
  };

  const renderControls = () => {
    const level = getRobotLevelById(currentLevelId);
    const tapeFull = program.length >= level.maxCommands;
    const pulseHint = failedAttemptsOnLevel >= 2 && !levelSolved && !isRunning;

    const arrowBtns = ROBOT_DIRECTIONS.map((dir) => {
      const meta = DIRECTION_META[dir];
      const lower = dir.toLowerCase();
      const isHinted = hintedDirection === dir && !levelSolved;
      return `
        <button
          type="button"
          class="robot-dir-btn dir-${lower} ${isHinted ? 'is-hint-arrow' : ''}"
          data-add-dir="${dir}"
          ${isRunning || levelSolved || tapeFull ? 'disabled' : ''}
          aria-label="${t(`play.robotCoder.dirs.${lower}`)}"
        >
          <span class="robot-dir-arrow" aria-hidden="true">${meta.arrow}</span>
          <span class="robot-dir-name">${t(`play.robotCoder.dirs.${lower}`)}</span>
        </button>`;
    }).join('');

    const winNextBtn = levelSolved
      ? `
        <div class="robot-win-actions">
          ${
            currentLevelId < ROBOT_LEVELS.length
              ? `<button type="button" id="btn-robot-next-level" class="pill-btn primary-btn">🚀 ${t('play.robotCoder.nextLevel')}</button>`
              : `<button type="button" id="btn-robot-restart-all" class="pill-btn primary-btn">🏆 ${t('common.playAgain')}</button>`
          }
          <button type="button" id="btn-robot-replay-level" class="pill-btn secondary-btn">${t('common.playAgain')}</button>
        </div>`
      : '';

    return `
      <div class="robot-pad-wrap">
        <div class="robot-arrows-row" role="group" aria-label="${t('play.robotCoder.arrowsLabel')}">
          ${arrowBtns}
        </div>

        <div class="robot-actions-row">
          <button type="button" id="btn-robot-run" class="pill-btn primary-btn robot-run-btn" ${isRunning || levelSolved ? 'disabled' : ''}>
            ▶ ${t('play.robotCoder.runBtn')}
          </button>
          <button type="button" id="btn-robot-step" class="pill-btn accent-btn" ${isRunning || levelSolved ? 'disabled' : ''}>
            ⏭ ${t('play.robotCoder.stepBtn')}
          </button>
          <button type="button" id="btn-robot-undo" class="pill-btn secondary-btn" ${isRunning || levelSolved || program.length === 0 ? 'disabled' : ''}>
            ⌫ ${t('play.robotCoder.undoBtn')}
          </button>
          <button type="button" id="btn-robot-clear" class="pill-btn secondary-btn" ${isRunning || levelSolved || program.length === 0 ? 'disabled' : ''}>
            🧹 ${t('play.robotCoder.clearBtn')}
          </button>
          <button type="button" id="btn-robot-hint" class="pill-btn secondary-btn ${pulseHint ? 'is-hint-pulse' : ''}" ${isRunning || levelSolved ? 'disabled' : ''}>
            💡 ${t('play.robotCoder.hintBtn')}
          </button>
        </div>
        ${winNextBtn}
      </div>
    `;
  };

  const render = () => {
    if (!mounted) return;
    container.innerHTML = `
      <div class="robot-panel">
        ${renderLevelSelector()}
        <p class="activity-hint" style="margin:0 0 12px;">${t('play.robotCoder.prompt')}</p>
        <div class="robot-workspace">
          <div class="robot-board-col">
            ${renderGridBoard()}
          </div>
          <div class="robot-control-col">
            ${renderCommandTape()}
            ${renderControls()}
            <div id="robot-feedback" class="feedback-banner ${feedbackKind}" aria-live="polite">${feedbackText}</div>
          </div>
        </div>
      </div>
    `;

    // Level selector
    container.querySelectorAll('[data-robot-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isRunning) return;
        const nextId = Number(btn.getAttribute('data-robot-level'));
        if (!Number.isInteger(nextId) || nextId === currentLevelId) return;
        playTap();
        stopSpeech();
        loadLevel(nextId, { announce: false });
      });
    });

    // Add direction buttons
    container.querySelectorAll('[data-add-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isRunning || levelSolved) return;
        const level = getRobotLevelById(currentLevelId);
        if (program.length >= level.maxCommands) return;
        const dir = btn.getAttribute('data-add-dir');
        if (!DIRECTION_META[dir]) return;
        playTap();
        program = [...program, dir];
        errorStepIndex = -1;
        hintedDirection = null;
        if (stepCursor > 0) {
          resetRobotToStart({ clearErrors: true });
        }
        feedbackText = '';
        feedbackKind = '';
        render();
      });
    });

    // Tap step chip on tape to remove it directly
    container.querySelectorAll('[data-remove-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isRunning || levelSolved) return;
        const idx = Number(btn.getAttribute('data-remove-step'));
        if (!Number.isInteger(idx) || idx < 0 || idx >= program.length) return;
        playTap();
        program = program.filter((_, i) => i !== idx);
        hintedDirection = null;
        resetRobotToStart({ clearErrors: true });
        feedbackText = '';
        feedbackKind = '';
        render();
      });
    });

    container.querySelector('#btn-robot-run')?.addEventListener('click', () => {
      runFullProgram();
    });

    container.querySelector('#btn-robot-step')?.addEventListener('click', () => {
      runSingleStep();
    });

    container.querySelector('#btn-robot-undo')?.addEventListener('click', () => {
      if (isRunning || levelSolved || program.length === 0) return;
      playTap();
      program = program.slice(0, -1);
      hintedDirection = null;
      resetRobotToStart({ clearErrors: true });
      feedbackText = '';
      feedbackKind = '';
      render();
    });

    container.querySelector('#btn-robot-clear')?.addEventListener('click', () => {
      if (isRunning || levelSolved || program.length === 0) return;
      playTap();
      program = [];
      hintedDirection = null;
      resetRobotToStart({ clearErrors: true });
      feedbackText = '';
      feedbackKind = '';
      render();
    });

    container.querySelector('#btn-robot-hint')?.addEventListener('click', () => {
      if (isRunning || levelSolved) return;
      playTap();
      const level = getRobotLevelById(currentLevelId);
      const hint = computeRobotHint(level, program);
      hintUsedOnLevel = true;

      if (hint.action === 'run') {
        hintedDirection = null;
        feedbackText = t('play.robotCoder.hintReadyRun');
        feedbackKind = 'ok';
      } else if (hint.action === 'fix') {
        errorStepIndex = hint.failedStepIndex;
        hintedDirection = hint.direction;
        const dirLabel = hint.direction
          ? t(`play.robotCoder.dirs.${hint.direction.toLowerCase()}`)
          : '';
        feedbackText = t('play.robotCoder.hintFixStep', {
          step: (hint.failedStepIndex ?? 0) + 1,
          dir: dirLabel,
        });
        feedbackKind = 'try';
        void speakKey('play.robotCoder.hintSpoken', t('play.robotCoder.hintSpoken'), getLang());
      } else if (hint.direction) {
        hintedDirection = hint.direction;
        const dirLabel = t(`play.robotCoder.dirs.${hint.direction.toLowerCase()}`);
        feedbackText = t('play.robotCoder.hintAddArrow', {
          arrow: DIRECTION_META[hint.direction].arrow,
          dir: dirLabel,
        });
        feedbackKind = '';
        void speakKey('play.robotCoder.hintSpoken', t('play.robotCoder.hintSpoken'), getLang());
      }
      render();
    });

    container.querySelector('#btn-robot-next-level')?.addEventListener('click', () => {
      playTap();
      stopSpeech();
      loadLevel(Math.min(ROBOT_LEVELS.length, currentLevelId + 1), { announce: false });
    });

    container.querySelector('#btn-robot-replay-level')?.addEventListener('click', () => {
      playTap();
      stopSpeech();
      loadLevel(currentLevelId, { announce: false });
    });

    container.querySelector('#btn-robot-restart-all')?.addEventListener('click', () => {
      playTap();
      stopSpeech();
      loadLevel(1, { announce: false });
    });
  };

  loadLevel(1, { announce: true });

  return () => {
    mounted = false;
    cancelActiveRun();
    unregisterAudioHook();
    stopSpeech();
  };
}
