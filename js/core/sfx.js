/**
 * Offline KidNet — Web Audio Micro Sound Effects Engine (PR #12, Module C).
 *
 * Synthesizes gentle, warm, kid-friendly UI micro-effects entirely in memory
 * via the Web Audio API (0 KB audio files, 0 external requests):
 *   - `playTap()`            : Soft wooden "pop" on button / card / sticker interaction.
 *   - `playSuccess()`        : Bright ascending 2-note bell chime on correct answer.
 *   - `playCelebration()`    : Gentle joyful arpeggio on round completion / new sticker / mission.
 *   - `playGentleTryAgain()` : Very soft, non-punishing low tone on retry.
 *
 * Safety & fail-closed invariants:
 * - Protected master `GainNode` keeps volume calm and never drowns out speech MP3s.
 * - Strictly respects the caregiver `sfxEnabled` toggle (`setSfxEnabled`).
 * - Registers an automatic stop hook with `audio.js` (`registerAudioStopHook`)
 *   so `stopAllAudio()` on Break-Time overlay silences active nodes immediately.
 * - Never throws when `AudioContext` / `webkitAudioContext` is unavailable (e.g.
 *   headless tests or restricted environments); fails closed cleanly.
 */

import { registerAudioStopHook } from './audio.js';

export const MASTER_SFX_GAIN = 0.22;

let sfxEnabled = true;
let sfxSuppressed = false;
let sfxAudioCtx = null;
let masterGainNode = null;
let warnedUnavailable = false;
let stopHookRegistered = false;

/**
 * Update whether Web Audio micro-effects are enabled.
 * Suspends any running context cleanly when disabled.
 * @param {boolean} enabled
 */
export function setSfxEnabled(enabled) {
  sfxEnabled = Boolean(enabled);
  if (!sfxEnabled) {
    stopSfx();
  }
}

/**
 * Return whether Web Audio micro-effects are currently enabled.
 * @returns {boolean}
 */
export function isSfxEnabled() {
  return sfxEnabled;
}

/**
 * Temporarily suppress all Web Audio micro-effects (e.g. while Bedtime Stories
 * Night Mode is active) without altering the caregiver's persisted `sfxEnabled`
 * preference. Suspends any active SFX context immediately when suppressed.
 * @param {boolean} suppressed
 */
export function setSfxSuppressed(suppressed) {
  sfxSuppressed = Boolean(suppressed);
  if (sfxSuppressed) {
    stopSfx();
  }
}

/**
 * Return whether Web Audio micro-effects are temporarily suppressed (Night Mode).
 * @returns {boolean}
 */
export function isSfxSuppressed() {
  return sfxSuppressed;
}

/**
 * Immediately silence and suspend the SFX `AudioContext` (invoked when
 * `sfxEnabled` turns off or when `stopAllAudio()` triggers on Break-Time lock).
 */
export function stopSfx() {
  if (!sfxAudioCtx) {
    return;
  }
  try {
    if (masterGainNode && masterGainNode.gain && typeof sfxAudioCtx.currentTime === 'number') {
      const now = sfxAudioCtx.currentTime;
      masterGainNode.gain.cancelScheduledValues(now);
      masterGainNode.gain.setValueAtTime(0.0001, now);
    }
    if (sfxAudioCtx.state === 'running' && typeof sfxAudioCtx.suspend === 'function') {
      sfxAudioCtx.suspend().catch((error) => {
        console.warn('[KidNet SFX] AudioContext suspend warning:', error);
      });
    }
  } catch (error) {
    console.warn('[KidNet SFX] Failed to stop SFX context gracefully:', error);
  }
}

/**
 * Lazily obtain or resume the dedicated SFX `AudioContext` and protected
 * master `GainNode`. Returns `null` fail-closed when disabled or unsupported.
 * @returns {{ ctx: AudioContext, master: GainNode } | null}
 */
function ensureSfxContext() {
  if (!sfxEnabled || sfxSuppressed) {
    return null;
  }

  const AudioCtor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (typeof AudioCtor !== 'function') {
    if (!warnedUnavailable) {
      warnedUnavailable = true;
      console.info('[KidNet SFX] Web Audio API unavailable; micro-effects running silently.');
    }
    return null;
  }

  if (!sfxAudioCtx) {
    try {
      sfxAudioCtx = new AudioCtor();
      masterGainNode = sfxAudioCtx.createGain();
      masterGainNode.gain.setValueAtTime(MASTER_SFX_GAIN, sfxAudioCtx.currentTime || 0);
      masterGainNode.connect(sfxAudioCtx.destination);
      if (!stopHookRegistered) {
        stopHookRegistered = true;
        registerAudioStopHook(() => stopSfx());
      }
    } catch (error) {
      console.warn('[KidNet SFX] Failed to create AudioContext; failing closed:', error);
      sfxAudioCtx = null;
      masterGainNode = null;
      return null;
    }
  }

  try {
    if (sfxAudioCtx.state === 'suspended' && typeof sfxAudioCtx.resume === 'function') {
      sfxAudioCtx.resume().catch((error) => {
        console.warn('[KidNet SFX] AudioContext resume deferred until user gesture:', error);
      });
    }
    if (masterGainNode && masterGainNode.gain && typeof sfxAudioCtx.currentTime === 'number') {
      const now = sfxAudioCtx.currentTime;
      masterGainNode.gain.cancelScheduledValues(now);
      masterGainNode.gain.setValueAtTime(MASTER_SFX_GAIN, now);
    }
  } catch (error) {
    console.warn('[KidNet SFX] Failed to prepare AudioContext:', error);
    return null;
  }

  return { ctx: sfxAudioCtx, master: masterGainNode };
}

/**
 * Schedule a single softly enveloped note routed through the protected master gain.
 * @param {object} opts
 * @param {number} opts.freq
 * @param {number} [opts.endFreq]
 * @param {number} [opts.duration=0.14]
 * @param {OscillatorType} [opts.type='sine']
 * @param {number} [opts.gain=0.45] Relative gain before MASTER_SFX_GAIN scaling
 * @param {number} [opts.delay=0]
 * @returns {boolean} True if scheduled successfully, false if skipped/unavailable.
 */
function scheduleSfxNote({ freq, endFreq, duration = 0.14, type = 'sine', gain = 0.45, delay = 0 }) {
  const ready = ensureSfxContext();
  if (!ready) {
    return false;
  }
  const { ctx, master } = ready;
  try {
    const startTime = (ctx.currentTime || 0) + Math.max(0, delay);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), startTime);
    if (typeof endFreq === 'number' && Number.isFinite(endFreq)) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }

    const clampedGain = Math.max(0.01, Math.min(0.8, gain));
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(clampedGain, startTime + Math.min(0.018, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(master);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
    return true;
  } catch (error) {
    console.warn('[KidNet SFX] Failed to schedule SFX note:', error);
    return false;
  }
}

/**
 * Soft wooden "pop" for button clicks, card taps, and sticker placement.
 * @returns {boolean}
 */
export function playTap() {
  return scheduleSfxNote({
    freq: 380,
    endFreq: 560,
    duration: 0.085,
    type: 'sine',
    gain: 0.42,
    delay: 0,
  });
}

/**
 * Bright ascending 2-note bell chime for correct answers and placements.
 * @returns {boolean}
 */
export function playSuccess() {
  const a = scheduleSfxNote({
    freq: 523.25, // C5
    duration: 0.16,
    type: 'triangle',
    gain: 0.48,
    delay: 0,
  });
  const b = scheduleSfxNote({
    freq: 783.99, // G5
    duration: 0.24,
    type: 'triangle',
    gain: 0.5,
    delay: 0.1,
  });
  return a || b;
}

/**
 * Short gentle pentatonic arpeggio for completed rounds, new stickers, and daily missions.
 * @returns {boolean}
 */
export function playCelebration() {
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6
  let played = false;
  notes.forEach((freq, idx) => {
    const ok = scheduleSfxNote({
      freq,
      duration: 0.22,
      type: 'triangle',
      gain: 0.45,
      delay: idx * 0.085,
    });
    if (ok) {
      played = true;
    }
  });
  return played;
}

/**
 * Very soft, non-punishing low tone for gentle retry feedback.
 * @returns {boolean}
 */
export function playGentleTryAgain() {
  const a = scheduleSfxNote({
    freq: 295,
    endFreq: 255,
    duration: 0.15,
    type: 'sine',
    gain: 0.34,
    delay: 0,
  });
  const b = scheduleSfxNote({
    freq: 245,
    endFreq: 215,
    duration: 0.18,
    type: 'sine',
    gain: 0.32,
    delay: 0.12,
  });
  return a || b;
}

/**
 * Reset internal AudioContext references (primarily for deterministic unit testing).
 */
export function _resetSfxForTests() {
  sfxAudioCtx = null;
  masterGainNode = null;
  warnedUnavailable = false;
  sfxEnabled = true;
  sfxSuppressed = false;
}
