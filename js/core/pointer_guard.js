/**
 * Offline KidNet — Reusable Tablet Pointer Guard (Stylus Priority & Palm Rejection).
 *
 * Designed for Android tablets with active styluses (e.g. Lenovo Tab Pen Pro)
 * as well as direct finger drawing and desktop mouse input:
 *
 * 1. Single Active Pointer Lock:
 *    Tracks the active `pointerId` so accidental multi-touch never draws stray
 *    chords across the canvas.
 * 2. Stylus Priority Window:
 *    Whenever a `pointerType === 'pen'` event is observed (`pointerdown`,
 *    `pointermove`, or hover via `pointerenter`/`pointerover`), touch input is
 *    ignored during the active pen stroke and for a cooldown window (default
 *    700 ms) after pen `pointerup`/`pointercancel` (or hover). If a pen stroke
 *    begins while a touch pointer is active, the pen cleanly overrides touch.
 * 3. Large-Contact Palm Rejection:
 *    Rejects `pointerType === 'touch'` contacts with abnormally large contact
 *    dimensions (`width >= 40` or `height >= 40` CSS px, when non-zero) so a
 *    resting palm or wrist is ignored even before the stylus touches down.
 * 4. Normal Finger Support:
 *    Preserves responsive finger drawing whenever no stylus is active (outside
 *    the cooldown window) and contact area is normal.
 */

export const DEFAULT_PEN_COOLDOWN_MS = 700;
export const DEFAULT_PALM_CONTACT_PX = 40;

/**
 * Resolve a safe monotonic timestamp in milliseconds.
 * @returns {number}
 */
function defaultNowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/**
 * Return `true` when `event` is a touch contact whose non-zero contact box
 * exceeds the palm rejection threshold (`width >= maxContactPx` or
 * `height >= maxContactPx` CSS px).
 *
 * @param {{ pointerType?: string, width?: number, height?: number } | null | undefined} event
 * @param {number} [maxContactPx=DEFAULT_PALM_CONTACT_PX]
 * @returns {boolean}
 */
export function isLargePalmContact(event, maxContactPx = DEFAULT_PALM_CONTACT_PX) {
  if (!event || event.pointerType !== 'touch') {
    return false;
  }
  const threshold =
    typeof maxContactPx === 'number' && Number.isFinite(maxContactPx) && maxContactPx > 0
      ? maxContactPx
      : DEFAULT_PALM_CONTACT_PX;

  const w = typeof event.width === 'number' && Number.isFinite(event.width) ? event.width : 0;
  const h = typeof event.height === 'number' && Number.isFinite(event.height) ? event.height : 0;

  return (w > 0 && w >= threshold) || (h > 0 && h >= threshold);
}

/**
 * Create a stateful per-canvas PointerEvent guard for stylus priority,
 * large-contact palm rejection, and single active pointer locking.
 *
 * @param {{
 *   penCooldownMs?: number,
 *   palmContactPx?: number,
 *   now?: () => number
 * }} [options]
 */
export function createPointerGuard(options = {}) {
  const penCooldownMs =
    typeof options.penCooldownMs === 'number' &&
    Number.isFinite(options.penCooldownMs) &&
    options.penCooldownMs >= 0
      ? options.penCooldownMs
      : DEFAULT_PEN_COOLDOWN_MS;

  const palmContactPx =
    typeof options.palmContactPx === 'number' &&
    Number.isFinite(options.palmContactPx) &&
    options.palmContactPx > 0
      ? options.palmContactPx
      : DEFAULT_PALM_CONTACT_PX;

  const now = typeof options.now === 'function' ? options.now : defaultNowMs;

  /** @type {number | null} */
  let activePointerId = null;
  /** @type {string | null} */
  let activePointerType = null;
  /** @type {number} */
  let penPriorityUntilMs = -Infinity;

  const isPenPriorityActive = (timestampMs = now()) =>
    activePointerType === 'pen' || timestampMs < penPriorityUntilMs;

  /**
   * Record stylus presence on hover (`pointerenter` / `pointerover` / non-active `pointermove`)
   * so resting the palm before the stylus tip contacts the glass is rejected cleanly.
   * @param {{ pointerType?: string } | null | undefined} event
   * @returns {boolean} True if a pen event refreshed the stylus priority window.
   */
  const notePenActivity = (event) => {
    if (!event || event.pointerType !== 'pen') {
      return false;
    }
    const ts = now();
    penPriorityUntilMs = Math.max(penPriorityUntilMs, ts + penCooldownMs);
    if (activePointerType === 'touch') {
      // Stylus hovering or moving takes priority over an accidental touch/palm stroke.
      activePointerId = null;
      activePointerType = null;
    }
    return true;
  };

  /**
   * Evaluate a `pointerdown` event and acquire the active pointer lock if allowed.
   * @param {{ pointerId?: number, pointerType?: string, button?: number, width?: number, height?: number } | null | undefined} event
   * @returns {boolean} True when the stroke should begin for this pointer.
   */
  const handlePointerDown = (event) => {
    if (!event || typeof event.pointerId !== 'number') {
      return false;
    }
    const pointerType = typeof event.pointerType === 'string' ? event.pointerType : 'mouse';

    if (pointerType === 'mouse' && typeof event.button === 'number' && event.button !== 0) {
      return false;
    }

    const ts = now();

    if (pointerType === 'pen') {
      penPriorityUntilMs = Math.max(penPriorityUntilMs, ts + penCooldownMs);
      if (activePointerId !== null) {
        if (activePointerType === 'touch') {
          // Pen overrides any active touch/palm pointer immediately.
          activePointerId = event.pointerId;
          activePointerType = 'pen';
          return true;
        }
        return false;
      }
      activePointerId = event.pointerId;
      activePointerType = 'pen';
      return true;
    }

    if (pointerType === 'touch') {
      if (isPenPriorityActive(ts)) {
        return false;
      }
      if (isLargePalmContact(event, palmContactPx)) {
        return false;
      }
      if (activePointerId !== null) {
        return false;
      }
      activePointerId = event.pointerId;
      activePointerType = 'touch';
      return true;
    }

    // Mouse or other pointer types: enforce single active pointer lock.
    if (activePointerId !== null) {
      return false;
    }
    activePointerId = event.pointerId;
    activePointerType = pointerType;
    return true;
  };

  /**
   * Evaluate a `pointermove` event (including hover moves when no stroke is active).
   * @param {{ pointerId?: number, pointerType?: string } | null | undefined} event
   * @returns {boolean} True when the event belongs to the active drawing pointer.
   */
  const handlePointerMove = (event) => {
    if (!event || typeof event.pointerId !== 'number') {
      return false;
    }
    const ts = now();
    if (event.pointerType === 'pen') {
      penPriorityUntilMs = Math.max(penPriorityUntilMs, ts + penCooldownMs);
      if (activePointerType === 'touch') {
        activePointerId = null;
        activePointerType = null;
        return false;
      }
    }

    if (activePointerId === null || event.pointerId !== activePointerId) {
      return false;
    }

    if (activePointerType === 'touch' && ts < penPriorityUntilMs) {
      activePointerId = null;
      activePointerType = null;
      return false;
    }

    return true;
  };

  /**
   * Evaluate a `pointerup` or `pointercancel` event.
   * Starts/extends the stylus cooldown window whenever a pen lifts or cancels.
   * @param {{ pointerId?: number, pointerType?: string } | null | undefined} event
   * @returns {boolean} True when the active pointer stroke ended.
   */
  const handlePointerUp = (event) => {
    if (!event || typeof event.pointerId !== 'number') {
      return false;
    }
    const ts = now();
    if (event.pointerType === 'pen') {
      penPriorityUntilMs = Math.max(penPriorityUntilMs, ts + penCooldownMs);
    }
    if (activePointerId !== null && event.pointerId === activePointerId) {
      activePointerId = null;
      activePointerType = null;
      return true;
    }
    return false;
  };

  /**
   * Release only the active pointer lock (e.g. after single-tap stamp placement)
   * while preserving any active stylus cooldown window.
   */
  const releaseActivePointer = () => {
    activePointerId = null;
    activePointerType = null;
  };

  /**
   * Reset all lock and cooldown state.
   */
  const reset = () => {
    activePointerId = null;
    activePointerType = null;
    penPriorityUntilMs = -Infinity;
  };

  /**
   * Return a read-only snapshot of the guard's internal state.
   */
  const getState = () => {
    const ts = now();
    return {
      activePointerId,
      activePointerType,
      penPriorityUntilMs,
      penPriorityActive: isPenPriorityActive(ts),
    };
  };

  return {
    notePenActivity,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    releaseActivePointer,
    reset,
    isPenPriorityActive,
    getState,
  };
}
