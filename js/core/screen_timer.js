/**
 * Offline KidNet — Gentle Screen-Time State Machine & Visibility Controller (PR #11, Module B).
 *
 * Implements a pure, deterministic screen-time state machine designed for
 * stress-free preschool tablet transitions:
 * - Presets: Off (`0`), 15 min, 20 min, 30 min, 45 min + session reset.
 * - Phases: `'disabled'` | `'running'` | `'warning_2m'` | `'locked'`.
 * - Active-only accounting: pauses cleanly when `document.hidden` is true
 *   (`visibilitychange`) or when a caregiver modal is open.
 * - Clock-jump protection: clamps every tick delta to `[0..MAX_TICK_DELTA_SEC]`
 *   seconds (default 5s) so device sleep/wake or NTP clock shifts never
 *   abruptly expire a child's session.
 * - Soft 2-minute warning: triggers at most once per session when
 *   `limitSec > 120` and remaining time drops to `<= 120` seconds.
 * - Parent unlock/extension: supports `+10 min`, `+15 min`, or disabling the
 *   timer for today cleanly.
 */

export const SESSION_LIMIT_PRESETS_SEC = Object.freeze([0, 900, 1200, 1800, 2700]);
export const WARNING_THRESHOLD_SEC = 120;
export const MAX_TICK_DELTA_SEC = 5;
export const MAX_DAILY_LIMIT_SEC = 86400;

export const TIMER_PHASES = Object.freeze({
  DISABLED: 'disabled',
  RUNNING: 'running',
  WARNING_2M: 'warning_2m',
  LOCKED: 'locked',
});

/**
 * Clamp a raw millisecond tick delta to `[0 .. maxDeltaSec * 1000]`.
 * Protects against system clock jumps (both forward sleep/wake and backward NTP).
 * @param {number} rawDeltaMs
 * @param {number} [maxDeltaSec=MAX_TICK_DELTA_SEC]
 * @returns {number} Clamped non-negative milliseconds
 */
export function clampTickDeltaMs(rawDeltaMs, maxDeltaSec = MAX_TICK_DELTA_SEC) {
  if (typeof rawDeltaMs !== 'number' || !Number.isFinite(rawDeltaMs) || rawDeltaMs <= 0) {
    return 0;
  }
  const safeMaxMs = Math.max(1, Number(maxDeltaSec) || MAX_TICK_DELTA_SEC) * 1000;
  return Math.min(safeMaxMs, rawDeltaMs);
}

/**
 * Compute remaining session seconds (`0` when unlimited or exhausted).
 * @param {{ limitSec: number, usedSec: number }} state
 * @returns {number}
 */
export function getRemainingSeconds(state) {
  const limitSec = Number(state?.limitSec) || 0;
  const usedSec = Math.max(0, Number(state?.usedSec) || 0);
  if (limitSec <= 0) {
    return 0;
  }
  return Math.max(0, limitSec - usedSec);
}

/**
 * Derive the canonical screen-time phase from `(limitSec, usedSec, isLocked)`.
 * @param {{ limitSec: number, usedSec: number, isLocked: boolean }} state
 * @returns {'disabled' | 'running' | 'warning_2m' | 'locked'}
 */
export function computeTimerPhase({ limitSec, usedSec, isLocked }) {
  if (Boolean(isLocked)) {
    return TIMER_PHASES.LOCKED;
  }
  const safeLimit = Number.isFinite(limitSec) ? Math.max(0, Math.floor(limitSec)) : 0;
  const safeUsed = Number.isFinite(usedSec) ? Math.max(0, Math.floor(usedSec)) : 0;
  if (safeLimit === 0) {
    return TIMER_PHASES.DISABLED;
  }
  const remaining = Math.max(0, safeLimit - safeUsed);
  if (remaining <= 0) {
    return TIMER_PHASES.LOCKED;
  }
  if (safeLimit > WARNING_THRESHOLD_SEC && remaining <= WARNING_THRESHOLD_SEC) {
    return TIMER_PHASES.WARNING_2M;
  }
  return TIMER_PHASES.RUNNING;
}

/**
 * Create a clean screen-timer state machine snapshot.
 * @param {{
 *   limitSec?: number,
 *   usedSec?: number,
 *   isLocked?: boolean,
 *   warningShownForSession?: boolean,
 *   lastTickMs?: number | null,
 *   carryMs?: number
 * }} [init]
 */
export function createScreenTimerState(init = {}) {
  const limitSec =
    typeof init.limitSec === 'number' && Number.isFinite(init.limitSec)
      ? Math.max(0, Math.min(MAX_DAILY_LIMIT_SEC, Math.floor(init.limitSec)))
      : 1800;
  const usedSec =
    typeof init.usedSec === 'number' && Number.isFinite(init.usedSec)
      ? Math.max(0, Math.min(MAX_DAILY_LIMIT_SEC * 2, Math.floor(init.usedSec)))
      : 0;
  const isLocked = Boolean(init.isLocked) || (limitSec > 0 && usedSec >= limitSec);
  const phase = computeTimerPhase({ limitSec, usedSec, isLocked });
  const warningShownForSession = Boolean(init.warningShownForSession);
  const lastTickMs =
    typeof init.lastTickMs === 'number' && Number.isFinite(init.lastTickMs) ? init.lastTickMs : null;
  const carryMs =
    typeof init.carryMs === 'number' && Number.isFinite(init.carryMs) && init.carryMs >= 0
      ? init.carryMs % 1000
      : 0;

  return {
    limitSec,
    usedSec,
    isLocked,
    warningShownForSession,
    lastTickMs,
    carryMs,
    phase,
  };
}

/**
 * Advance the screen-timer state machine by one tick at wall-clock `nowMs`.
 *
 * Guarantees:
 * - Pauses cleanly when `isHidden` or `isPausedByCaregiver` is true (anchoring
 *   `lastTickMs = nowMs` so hidden time never counts upon resume).
 * - Clamps clock jumps to `MAX_TICK_DELTA_SEC` seconds per tick.
 * - Fires `shouldTriggerWarning` at most once per session when entering
 *   `warning_2m` (and only when `limitSec > WARNING_THRESHOLD_SEC`).
 * - Transitions cleanly to `locked` (`justLocked: true`) when `usedSec >= limitSec`.
 *
 * @param {ReturnType<typeof createScreenTimerState>} prevState
 * @param {{ nowMs: number, isHidden?: boolean, isPausedByCaregiver?: boolean }} tick
 * @returns {{
 *   state: ReturnType<typeof createScreenTimerState>,
 *   deltaSecApplied: number,
 *   shouldTriggerWarning: boolean,
 *   justLocked: boolean
 * }}
 */
export function stepScreenTimer(prevState, { nowMs, isHidden = false, isPausedByCaregiver = false }) {
  const base = createScreenTimerState(prevState);
  const validNow = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();

  if (isHidden || isPausedByCaregiver || base.isLocked || base.limitSec === 0) {
    return {
      state: {
        ...base,
        lastTickMs: validNow,
        phase: computeTimerPhase(base),
      },
      deltaSecApplied: 0,
      shouldTriggerWarning: false,
      justLocked: false,
    };
  }

  if (base.lastTickMs === null) {
    const phase = computeTimerPhase(base);
    const shouldTriggerWarning = phase === TIMER_PHASES.WARNING_2M && !base.warningShownForSession;
    return {
      state: {
        ...base,
        lastTickMs: validNow,
        warningShownForSession: base.warningShownForSession || shouldTriggerWarning,
        phase,
      },
      deltaSecApplied: 0,
      shouldTriggerWarning,
      justLocked: false,
    };
  }

  const rawDeltaMs = validNow - base.lastTickMs;
  const clampedMs = clampTickDeltaMs(rawDeltaMs, MAX_TICK_DELTA_SEC);
  const totalMs = base.carryMs + clampedMs;
  const wholeSec = Math.floor(totalMs / 1000);
  const nextCarryMs = totalMs % 1000;

  const nextUsedSec = Math.min(MAX_DAILY_LIMIT_SEC * 2, base.usedSec + wholeSec);
  const reachedLimit = base.limitSec > 0 && nextUsedSec >= base.limitSec;
  const nextIsLocked = base.isLocked || reachedLimit;
  const justLocked = !base.isLocked && nextIsLocked;
  const nextPhase = computeTimerPhase({
    limitSec: base.limitSec,
    usedSec: nextUsedSec,
    isLocked: nextIsLocked,
  });
  const shouldTriggerWarning =
    !nextIsLocked && nextPhase === TIMER_PHASES.WARNING_2M && !base.warningShownForSession;

  return {
    state: {
      limitSec: base.limitSec,
      usedSec: nextUsedSec,
      isLocked: nextIsLocked,
      warningShownForSession: base.warningShownForSession || shouldTriggerWarning,
      lastTickMs: validNow,
      carryMs: nextCarryMs,
      phase: nextPhase,
    },
    deltaSecApplied: wholeSec,
    shouldTriggerWarning,
    justLocked,
  };
}

/**
 * Extend the session limit by `minutes` (`+10` or `+15`) and lift any break lock.
 * Resets the 2-minute warning latch if the new remaining time exceeds 2 minutes.
 * @param {ReturnType<typeof createScreenTimerState>} prevState
 * @param {number} minutes
 */
export function extendScreenTimer(prevState, minutes) {
  const base = createScreenTimerState(prevState);
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    return base;
  }
  const addSec = Math.round(minutes * 60);
  const nextLimitSec =
    base.limitSec > 0
      ? Math.min(MAX_DAILY_LIMIT_SEC, Math.max(base.limitSec, base.usedSec) + addSec)
      : 0;
  const nextRemaining = nextLimitSec > 0 ? Math.max(0, nextLimitSec - base.usedSec) : 0;
  const nextWarningShown =
    nextLimitSec > 0 && nextRemaining <= WARNING_THRESHOLD_SEC ? base.warningShownForSession : false;

  return createScreenTimerState({
    limitSec: nextLimitSec,
    usedSec: base.usedSec,
    isLocked: false,
    warningShownForSession: nextWarningShown,
    lastTickMs: null,
    carryMs: 0,
  });
}

/**
 * Update the session limit in seconds (`0` disables the timer cleanly).
 * @param {ReturnType<typeof createScreenTimerState>} prevState
 * @param {number} limitSec
 */
export function setScreenTimerLimit(prevState, limitSec) {
  const base = createScreenTimerState(prevState);
  if (
    typeof limitSec !== 'number' ||
    !Number.isInteger(limitSec) ||
    limitSec < 0 ||
    limitSec > MAX_DAILY_LIMIT_SEC
  ) {
    return base;
  }
  const nextIsLocked = limitSec > 0 && base.usedSec >= limitSec;
  const nextRemaining = limitSec > 0 ? Math.max(0, limitSec - base.usedSec) : 0;
  const nextWarningShown =
    limitSec > WARNING_THRESHOLD_SEC && nextRemaining <= WARNING_THRESHOLD_SEC
      ? base.warningShownForSession
      : false;

  return createScreenTimerState({
    limitSec,
    usedSec: base.usedSec,
    isLocked: nextIsLocked,
    warningShownForSession: nextWarningShown,
    lastTickMs: null,
    carryMs: 0,
  });
}

/**
 * Reset the current session timer to 0 used seconds and clear lock/warning flags.
 * @param {ReturnType<typeof createScreenTimerState>} prevState
 */
export function resetScreenTimerSession(prevState) {
  const base = createScreenTimerState(prevState);
  return createScreenTimerState({
    limitSec: base.limitSec,
    usedSec: 0,
    isLocked: false,
    warningShownForSession: false,
    lastTickMs: null,
    carryMs: 0,
  });
}

/**
 * Disable the screen timer for the rest of today (`limitSec = 0`) and unlock.
 * @param {ReturnType<typeof createScreenTimerState>} prevState
 */
export function disableScreenTimerForToday(prevState) {
  const base = createScreenTimerState(prevState);
  return createScreenTimerState({
    limitSec: 0,
    usedSec: base.usedSec,
    isLocked: false,
    warningShownForSession: false,
    lastTickMs: null,
    carryMs: 0,
  });
}

/**
 * Attach a live visibility-aware screen-time ticker in the browser.
 * Handles `visibilitychange` immediately so locking/minimizing a tablet pauses
 * accounting with zero clock-drift leaks on resume.
 *
 * @param {{
 *   getPersistedTimer: () => { limitSec: number, usedSec: number, isLocked: boolean, warningShownForSession: boolean },
 *   isPausedByCaregiver: () => boolean,
 *   onApplyDelta: (deltaSec: number, meta: { shouldTriggerWarning: boolean, justLocked: boolean, phase: string }) => void,
 *   intervalMs?: number
 * }} opts
 * @returns {{ syncFromState: () => void, stop: () => void }}
 */
export function attachScreenTimer({
  getPersistedTimer,
  isPausedByCaregiver,
  onApplyDelta,
  intervalMs = 1000,
}) {
  let lastTickMs = Date.now();
  let carryMs = 0;

  const syncFromState = () => {
    lastTickMs = Date.now();
    carryMs = 0;
  };

  const handleTick = () => {
    const persisted = getPersistedTimer();
    const current = createScreenTimerState({
      ...persisted,
      lastTickMs,
      carryMs,
    });
    const isHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
    const step = stepScreenTimer(current, {
      nowMs: Date.now(),
      isHidden,
      isPausedByCaregiver: Boolean(isPausedByCaregiver()),
    });
    lastTickMs = step.state.lastTickMs;
    carryMs = step.state.carryMs;

    if (step.deltaSecApplied > 0 || step.shouldTriggerWarning || step.justLocked) {
      onApplyDelta(step.deltaSecApplied, {
        shouldTriggerWarning: step.shouldTriggerWarning,
        justLocked: step.justLocked,
        phase: step.state.phase,
      });
    }
  };

  const onVisibilityChange = () => {
    // Anchor wall clock on every hide/show edge so background time is strictly ignored.
    lastTickMs = Date.now();
    if (typeof document !== 'undefined' && document.hidden) {
      carryMs = 0;
    }
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  const timerId = globalThis.setInterval(handleTick, Math.max(250, intervalMs));

  return {
    syncFromState,
    stop() {
      globalThis.clearInterval(timerId);
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    },
  };
}
