/**
 * Offline KidNet — Create Sub-module: Music Studio (PR #10).
 *
 * 100% generative Web Audio API musical playground (zero MP3 files for notes)
 * designed for ages 3–6 on touch tablets:
 * - Two switchable instruments across an 8-note C-major diatonic scale (C4–C5):
 *   1. Xylophone: 8 colorful wooden bars with bright percussive triangle/sine
 *      timbre and rapid exponential decay.
 *   2. Piano: 8 large touch-friendly rainbow-labeled keys with warmer harmonic
 *      piano timbre and smooth sustain.
 * - Protected master gain + DynamicsCompressorNode preventing clipping during
 *   rapid multi-finger taps, lazy `AudioContext.resume()` on first user gesture,
 *   and clean fail-closed fallback when Web Audio is unavailable.
 * - Sub-mode 1: Free Play + 4 Built-in Kids' Melodies with interactive "Guide Me"
 *   next-key highlighting and listenable demos.
 * - Sub-mode 2: Rhythm Memory ("Repeat the Melody" / Simon-Says) progressing
 *   from 2 → 3 → 4 → 5 notes with strict input locking during playback.
 * - Awards Sticker Album stars via `awardActivityStar('music_studio', 1)` on
 *   completing a guided melody or a 3-level Rhythm Memory series.
 */

import { getLang, t } from '../core/i18n.js';
import {
  isSoundEnabled,
  playPop,
  playSuccess,
  playGentleError,
  playCelebrate,
  speakKey,
  stopSpeech,
  registerAudioStopHook,
} from '../core/audio.js';
import { awardActivityStar } from '../core/state.js';

/** 8-note C-major diatonic scale from C4 (261.63 Hz) to C5 (523.25 Hz). */
export const MUSIC_NOTES = [
  { index: 0, noteId: 'C4', freq: 261.63, solfegeKey: 'create.musicStudio.notes.do', color: '#EF4444', barHeight: 270 },
  { index: 1, noteId: 'D4', freq: 293.66, solfegeKey: 'create.musicStudio.notes.re', color: '#F97316', barHeight: 252 },
  { index: 2, noteId: 'E4', freq: 329.63, solfegeKey: 'create.musicStudio.notes.mi', color: '#EAB308', barHeight: 234 },
  { index: 3, noteId: 'F4', freq: 349.23, solfegeKey: 'create.musicStudio.notes.fa', color: '#22C55E', barHeight: 216 },
  { index: 4, noteId: 'G4', freq: 392.0, solfegeKey: 'create.musicStudio.notes.sol', color: '#06B6D4', barHeight: 198 },
  { index: 5, noteId: 'A4', freq: 440.0, solfegeKey: 'create.musicStudio.notes.la', color: '#3B82F6', barHeight: 180 },
  { index: 6, noteId: 'B4', freq: 493.88, solfegeKey: 'create.musicStudio.notes.si', color: '#6366F1', barHeight: 162 },
  { index: 7, noteId: 'C5', freq: 523.25, solfegeKey: 'create.musicStudio.notes.doHigh', color: '#EC4899', barHeight: 144 },
];

/** Available generative Web Audio instruments. */
export const MUSIC_INSTRUMENTS = ['xylophone', 'piano'];

/** Available studio sub-modes. */
export const MUSIC_MODES = ['free', 'rhythm'];

/** 4 deterministic built-in kids' melodies using note indices in `[0..7]`. */
export const MUSIC_MELODIES = [
  {
    id: 'twinkle',
    labelKey: 'create.musicStudio.melodies.twinkle',
    icon: '⭐',
    tempoMs: 420,
    notes: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0],
  },
  {
    id: 'bunny',
    labelKey: 'create.musicStudio.melodies.bunny',
    icon: '🐰',
    tempoMs: 400,
    notes: [4, 2, 2, 4, 2, 2, 4, 5, 4, 3, 2, 1, 0],
  },
  {
    id: 'rainbow',
    labelKey: 'create.musicStudio.melodies.rainbow',
    icon: '🌈',
    tempoMs: 360,
    notes: [0, 1, 2, 3, 4, 5, 6, 7, 7, 6, 5, 4, 3, 2, 1, 0],
  },
  {
    id: 'ladder',
    labelKey: 'create.musicStudio.melodies.ladder',
    icon: '🎵',
    tempoMs: 390,
    notes: [0, 2, 4, 7, 4, 2, 0, 1, 3, 5, 4, 2, 0],
  },
];

/** Progressive Simon-Says sequence lengths (`2 -> 3 -> 4 -> 5`). */
export const RHYTHM_LEVEL_LENGTHS = [2, 3, 4, 5];

/** Number of successful rhythm levels required to earn a Sticker Album star. */
export const RHYTHM_STAR_TARGET = 3;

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
 * Retrieve a built-in melody definition by `melodyId` (or null if not found).
 * @param {string} melodyId
 */
export function getMelodyById(melodyId) {
  return MUSIC_MELODIES.find((item) => item.id === melodyId) || null;
}

/**
 * Initialize pure state for Guided "Follow Me" melody playback.
 * @param {string} melodyId
 * @returns {{ melodyId: string, notes: number[], stepIndex: number, completed: boolean }}
 */
export function createMelodyGuideState(melodyId) {
  const melody = getMelodyById(melodyId) || MUSIC_MELODIES[0];
  return {
    melodyId: melody.id,
    notes: melody.notes.slice(),
    stepIndex: 0,
    completed: false,
  };
}

/**
 * Process a tapped note in Guided "Follow Me" melody mode.
 * Only advances when `noteIndex` matches the highlighted next note.
 * @param {ReturnType<typeof createMelodyGuideState>} state
 * @param {number} noteIndex
 * @returns {{
 *   accepted: boolean,
 *   completedNow: boolean,
 *   expectedNote: number | null,
 *   state: ReturnType<typeof createMelodyGuideState>
 * }}
 */
export function stepMelodyGuide(state, noteIndex) {
  if (!state || !Array.isArray(state.notes) || state.completed) {
    return {
      accepted: false,
      completedNow: false,
      expectedNote: null,
      state,
    };
  }
  const expectedNote = state.notes[state.stepIndex];
  if (!Number.isInteger(noteIndex) || noteIndex < 0 || noteIndex >= MUSIC_NOTES.length) {
    return {
      accepted: false,
      completedNow: false,
      expectedNote,
      state,
    };
  }
  if (noteIndex !== expectedNote) {
    return {
      accepted: false,
      completedNow: false,
      expectedNote,
      state,
    };
  }
  const nextStep = state.stepIndex + 1;
  const completedNow = nextStep >= state.notes.length;
  return {
    accepted: true,
    completedNow,
    expectedNote: completedNow ? null : state.notes[nextStep],
    state: {
      ...state,
      stepIndex: nextStep,
      completed: completedNow,
    },
  };
}

/**
 * Generate a musical Rhythm Memory sequence of `length` note indices in `[0..7]`.
 * Avoids repeating the exact same note 3 times in a row so patterns stay playful.
 * @param {number} length
 * @param {(() => number) | number} [rng=Math.random]
 * @returns {number[]}
 */
export function generateRhythmSequence(length, rng = Math.random) {
  const safeLen = Number.isInteger(length) ? Math.max(1, Math.min(12, length)) : 2;
  const nextRand = normalizeRng(rng);
  const seq = [];
  for (let i = 0; i < safeLen; i += 1) {
    let pick = Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * MUSIC_NOTES.length);
    if (i >= 2 && seq[i - 1] === pick && seq[i - 2] === pick) {
      pick = (pick + 1 + Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * (MUSIC_NOTES.length - 1))) % MUSIC_NOTES.length;
    }
    seq.push(pick);
  }
  return seq;
}

/**
 * Create a pure Rhythm Memory game state for `levelIndex` (`0..3` -> lengths `2..5`).
 * Starts locked (`isDemoPlaying: true`, `status: 'demo'`) until demo finishes.
 * @param {number} [levelIndex=0]
 * @param {(() => number) | number} [rng=Math.random]
 * @param {number} [successfulLevels=0]
 * @param {boolean} [starAwarded=false]
 */
export function createRhythmState(levelIndex = 0, rng = Math.random, successfulLevels = 0, starAwarded = false) {
  const safeLevelIdx = Number.isInteger(levelIndex)
    ? Math.max(0, Math.min(RHYTHM_LEVEL_LENGTHS.length - 1, levelIndex))
    : 0;
  const seqLen = RHYTHM_LEVEL_LENGTHS[safeLevelIdx];
  return {
    levelIndex: safeLevelIdx,
    sequence: generateRhythmSequence(seqLen, rng),
    inputIndex: 0,
    isDemoPlaying: true,
    successfulLevels: Math.max(0, Number(successfulLevels) || 0),
    starAwarded: Boolean(starAwarded),
    status: 'demo', // 'demo' | 'input' | 'level_clear' | 'series_win' | 'all_clear' | 'error'
  };
}

/**
 * Toggle demo playback input lock cleanly.
 * @param {ReturnType<typeof createRhythmState>} state
 * @param {boolean} playing
 */
export function setRhythmDemoPlaying(state, playing) {
  if (!state) return state;
  const isDemo = Boolean(playing);
  return {
    ...state,
    isDemoPlaying: isDemo,
    inputIndex: isDemo ? 0 : state.inputIndex,
    status: isDemo ? 'demo' : 'input',
  };
}

/**
 * Validate a child's note tap in Rhythm Memory mode.
 * Strictly rejects taps while `isDemoPlaying` is true or status is not `'input'`.
 *
 * @param {ReturnType<typeof createRhythmState>} state
 * @param {number} noteIndex
 * @returns {{
 *   outcome: 'locked' | 'invalid' | 'step' | 'level_clear' | 'series_win' | 'all_clear' | 'wrong',
 *   awardStar: boolean,
 *   expectedNote: number | null,
 *   state: ReturnType<typeof createRhythmState>
 * }}
 */
export function submitRhythmNote(state, noteIndex) {
  if (!state || state.isDemoPlaying || state.status !== 'input') {
    return {
      outcome: 'locked',
      awardStar: false,
      expectedNote: null,
      state,
    };
  }
  if (!Number.isInteger(noteIndex) || noteIndex < 0 || noteIndex >= MUSIC_NOTES.length) {
    return {
      outcome: 'invalid',
      awardStar: false,
      expectedNote: state.sequence[state.inputIndex] ?? null,
      state,
    };
  }

  const expectedNote = state.sequence[state.inputIndex];
  if (noteIndex !== expectedNote) {
    return {
      outcome: 'wrong',
      awardStar: false,
      expectedNote,
      state: {
        ...state,
        inputIndex: 0,
        status: 'error',
      },
    };
  }

  const nextInputIndex = state.inputIndex + 1;
  if (nextInputIndex < state.sequence.length) {
    return {
      outcome: 'step',
      awardStar: false,
      expectedNote: state.sequence[nextInputIndex],
      state: {
        ...state,
        inputIndex: nextInputIndex,
        status: 'input',
      },
    };
  }

  const nextSuccessful = state.successfulLevels + 1;
  const awardStar = !state.starAwarded && nextSuccessful >= RHYTHM_STAR_TARGET;
  const isFinalLevel = state.levelIndex >= RHYTHM_LEVEL_LENGTHS.length - 1;
  const outcome = isFinalLevel ? 'all_clear' : awardStar ? 'series_win' : 'level_clear';

  return {
    outcome,
    awardStar,
    expectedNote: null,
    state: {
      ...state,
      inputIndex: nextInputIndex,
      successfulLevels: nextSuccessful,
      starAwarded: state.starAwarded || awardStar,
      status: outcome,
    },
  };
}

/**
 * Create a self-contained, clipping-safe Web Audio synthesizer for the
 * Xylophone and Piano instruments.
 *
 * - Lazily initializes `AudioContext` on first gesture and calls `resume()`.
 * - Routes voices through a `DynamicsCompressorNode` (when supported) and
 *   capped master `GainNode` so multi-finger tablet taps never clip.
 * - Fails closed gracefully (returns false, logs warning) if Web Audio API is
 *   unavailable or caregiver sound effects are disabled.
 */
export function createStudioSynth() {
  let ctx = null;
  let masterInput = null;
  let warnedUnavailable = false;

  const ensureContext = () => {
    if (!isSoundEnabled()) {
      return null;
    }
    const AudioCtor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtor) {
      if (!warnedUnavailable) {
        console.warn('[KidNet Music] Web Audio API unavailable; running visual-only fallback.');
        warnedUnavailable = true;
      }
      return null;
    }
    if (!ctx) {
      try {
        ctx = new AudioCtor();
        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.32, ctx.currentTime);

        if (typeof ctx.createDynamicsCompressor === 'function') {
          const compressor = ctx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-14, ctx.currentTime);
          compressor.knee.setValueAtTime(18, ctx.currentTime);
          compressor.ratio.setValueAtTime(6, ctx.currentTime);
          compressor.attack.setValueAtTime(0.003, ctx.currentTime);
          compressor.release.setValueAtTime(0.12, ctx.currentTime);
          masterGain.connect(compressor);
          compressor.connect(ctx.destination);
        } else {
          masterGain.connect(ctx.destination);
        }
        masterInput = masterGain;
      } catch (error) {
        console.error('[KidNet Music] Failed to initialize AudioContext:', error);
        ctx = null;
        masterInput = null;
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch((error) => {
        console.warn('[KidNet Music] AudioContext resume deferred until user gesture:', error);
      });
    }
    return ctx;
  };

  /**
   * Synthesize note `noteIndex` (`0..7`) using `'xylophone'` or `'piano'`.
   * @param {number} noteIndex
   * @param {'xylophone' | 'piano'} [instrument='xylophone']
   * @returns {boolean} True if scheduled successfully, false if unavailable/muted.
   */
  const playNote = (noteIndex, instrument = 'xylophone') => {
    if (!Number.isInteger(noteIndex) || noteIndex < 0 || noteIndex >= MUSIC_NOTES.length) {
      return false;
    }
    const audioContext = ensureContext();
    if (!audioContext || !masterInput) {
      return false;
    }
    const note = MUSIC_NOTES[noteIndex];
    const now = audioContext.currentTime;

    try {
      if (instrument === 'piano') {
        // Warm piano-like voice: fundamental triangle + gentle 2nd & 3rd sine harmonics.
        const fundOsc = audioContext.createOscillator();
        const harm2Osc = audioContext.createOscillator();
        const harm3Osc = audioContext.createOscillator();
        const voiceGain = audioContext.createGain();
        const harm2Gain = audioContext.createGain();
        const harm3Gain = audioContext.createGain();

        fundOsc.type = 'triangle';
        fundOsc.frequency.setValueAtTime(note.freq, now);

        harm2Osc.type = 'sine';
        harm2Osc.frequency.setValueAtTime(note.freq * 2, now);
        harm2Gain.gain.setValueAtTime(0.24, now);
        harm2Gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        harm3Osc.type = 'sine';
        harm3Osc.frequency.setValueAtTime(note.freq * 3, now);
        harm3Gain.gain.setValueAtTime(0.08, now);
        harm3Gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        voiceGain.gain.setValueAtTime(0.0001, now);
        voiceGain.gain.linearRampToValueAtTime(0.45, now + 0.012);
        voiceGain.gain.exponentialRampToValueAtTime(0.14, now + 0.22);
        voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

        fundOsc.connect(voiceGain);
        harm2Osc.connect(harm2Gain);
        harm2Gain.connect(voiceGain);
        harm3Osc.connect(harm3Gain);
        harm3Gain.connect(voiceGain);
        voiceGain.connect(masterInput);

        fundOsc.start(now);
        harm2Osc.start(now);
        harm3Osc.start(now);
        fundOsc.stop(now + 0.76);
        harm2Osc.stop(now + 0.48);
        harm3Osc.stop(now + 0.28);
        return true;
      }

      // Xylophone: bright percussive strike with crisp overtone & fast exponential decay.
      const mainOsc = audioContext.createOscillator();
      const overtoneOsc = audioContext.createOscillator();
      const strikeOsc = audioContext.createOscillator();
      const mainGain = audioContext.createGain();
      const overtoneGain = audioContext.createGain();
      const strikeGain = audioContext.createGain();

      mainOsc.type = 'triangle';
      mainOsc.frequency.setValueAtTime(note.freq, now);

      overtoneOsc.type = 'sine';
      overtoneOsc.frequency.setValueAtTime(note.freq * 2, now);

      strikeOsc.type = 'sine';
      strikeOsc.frequency.setValueAtTime(note.freq * 4, now);

      mainGain.gain.setValueAtTime(0.0001, now);
      mainGain.gain.linearRampToValueAtTime(0.52, now + 0.006);
      mainGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      overtoneGain.gain.setValueAtTime(0.0001, now);
      overtoneGain.gain.linearRampToValueAtTime(0.18, now + 0.005);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      strikeGain.gain.setValueAtTime(0.0001, now);
      strikeGain.gain.linearRampToValueAtTime(0.09, now + 0.003);
      strikeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      mainOsc.connect(mainGain);
      overtoneOsc.connect(overtoneGain);
      strikeOsc.connect(strikeGain);
      mainGain.connect(masterInput);
      overtoneGain.connect(masterInput);
      strikeGain.connect(masterInput);

      mainOsc.start(now);
      overtoneOsc.start(now);
      strikeOsc.start(now);
      mainOsc.stop(now + 0.45);
      overtoneOsc.stop(now + 0.19);
      strikeOsc.stop(now + 0.08);
      return true;
    } catch (error) {
      console.error('[KidNet Music] Failed to schedule note:', error);
      return false;
    }
  };

  /** Cleanly close the AudioContext when leaving Music Studio. */
  const dispose = () => {
    if (ctx && typeof ctx.close === 'function') {
      const closing = ctx;
      ctx = null;
      masterInput = null;
      closing.close().catch((error) => {
        console.warn('[KidNet Music] AudioContext close warning:', error);
      });
    } else {
      ctx = null;
      masterInput = null;
    }
  };

  return { playNote, dispose };
}

/**
 * Mount the Music Studio (Xylophone / Piano + Guided Melodies + Rhythm Memory)
 * inside `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountMusicStudio(container) {
  const synth = createStudioSynth();
  let instrument = 'xylophone'; // 'xylophone' | 'piano'
  let subMode = 'free'; // 'free' | 'rhythm'
  let activeMelodyId = null; // null | melody.id
  let melodyGuide = null;
  let isMelodyDemoPlaying = false;
  let rhythmSeed = (Date.now() & 0x7fffffff) || 101;
  let rhythmState = null;
  let feedbackText = '';
  let feedbackKind = ''; // '' | 'ok' | 'try'
  let mounted = true;
  let activeTimers = [];
  let keyListener = null;

  const schedule = (fn, ms) => {
    const id = window.setTimeout(() => {
      activeTimers = activeTimers.filter((tid) => tid !== id);
      if (mounted) fn();
    }, ms);
    activeTimers.push(id);
    return id;
  };

  const clearTimers = () => {
    for (const id of activeTimers) {
      clearTimeout(id);
    }
    activeTimers = [];
  };

  const detachKeyListener = () => {
    if (keyListener) {
      document.removeEventListener('keydown', keyListener);
      keyListener = null;
    }
  };

  const flashKeyElement = (noteIdx, durationMs = 220) => {
    const keyEl = container.querySelector(`.music-key[data-note-idx="${noteIdx}"]`);
    if (!keyEl) return;
    keyEl.classList.add('is-active');
    schedule(() => {
      keyEl.classList.remove('is-active');
    }, durationMs);
  };

  const playMelodyDemo = (melody) => {
    if (!melody || isMelodyDemoPlaying) return;
    clearTimers();
    isMelodyDemoPlaying = true;
    feedbackText = t('create.musicStudio.listenDemo');
    feedbackKind = '';
    render();

    melody.notes.forEach((noteIdx, step) => {
      schedule(() => {
        synth.playNote(noteIdx, instrument);
        flashKeyElement(noteIdx, Math.max(220, melody.tempoMs - 80));
      }, step * melody.tempoMs + 160);
    });

    schedule(() => {
      isMelodyDemoPlaying = false;
      feedbackText = t('create.musicStudio.guideHint');
      feedbackKind = '';
      render();
    }, melody.notes.length * melody.tempoMs + 340);
  };

  const playRhythmDemo = () => {
    if (!rhythmState) return;
    clearTimers();
    rhythmState = setRhythmDemoPlaying(rhythmState, true);
    feedbackText = t('create.musicStudio.watchListen');
    feedbackKind = '';
    render();

    const stepMs = 540;
    rhythmState.sequence.forEach((noteIdx, idx) => {
      schedule(() => {
        synth.playNote(noteIdx, instrument);
        flashKeyElement(noteIdx, 360);
      }, idx * stepMs + 280);
    });

    schedule(() => {
      if (!rhythmState) return;
      rhythmState = setRhythmDemoPlaying(rhythmState, false);
      feedbackText = t('create.musicStudio.yourTurn');
      feedbackKind = '';
      render();
    }, rhythmState.sequence.length * stepMs + 420);
  };

  const startRhythmLevel = (levelIdx, successfulLevels, starAwarded) => {
    clearTimers();
    rhythmSeed = (rhythmSeed + 137) >>> 0;
    rhythmState = createRhythmState(levelIdx, rhythmSeed, successfulLevels, starAwarded);
    playRhythmDemo();
  };

  const handleNoteInput = (noteIdx) => {
    if (subMode === 'free') {
      if (isMelodyDemoPlaying) {
        return; // Strict lock while demo melody plays.
      }
      synth.playNote(noteIdx, instrument);
      flashKeyElement(noteIdx, 210);

      if (melodyGuide && !melodyGuide.completed) {
        const res = stepMelodyGuide(melodyGuide, noteIdx);
        melodyGuide = res.state;
        if (res.completedNow) {
          feedbackText = t('create.musicStudio.win');
          feedbackKind = 'ok';
          playCelebrate();
          awardActivityStar('music_studio', 1);
          void speakKey('create.musicStudio.win', t('create.musicStudio.win'), getLang());
          render();
        } else if (res.accepted) {
          updateGuideHighlights();
        }
      }
      return;
    }

    // Rhythm Memory mode — strictly ignore taps during demo or between levels.
    if (!rhythmState || rhythmState.isDemoPlaying || rhythmState.status !== 'input') {
      return;
    }

    synth.playNote(noteIdx, instrument);
    flashKeyElement(noteIdx, 240);

    const res = submitRhythmNote(rhythmState, noteIdx);
    rhythmState = res.state;

    if (res.outcome === 'step') {
      updateRhythmProgressBar();
      return;
    }

    if (res.outcome === 'wrong') {
      playGentleError();
      feedbackText = t('create.musicStudio.rhythmRetry');
      feedbackKind = 'try';
      render();
      schedule(() => {
        playRhythmDemo();
      }, 950);
      return;
    }

    if (res.awardStar) {
      awardActivityStar('music_studio', 1);
    }

    if (res.outcome === 'all_clear') {
      playCelebrate();
      feedbackText = t('create.musicStudio.rhythmAllClear');
      feedbackKind = 'ok';
      void speakKey('create.musicStudio.win', t('create.musicStudio.win'), getLang());
      render();
      return;
    }

    if (res.outcome === 'series_win') {
      playCelebrate();
      feedbackText = t('create.musicStudio.rhythmStarEarned');
      feedbackKind = 'ok';
      void speakKey('create.musicStudio.win', t('create.musicStudio.win'), getLang());
      render();
      schedule(() => {
        if (!rhythmState) return;
        startRhythmLevel(rhythmState.levelIndex + 1, rhythmState.successfulLevels, rhythmState.starAwarded);
      }, 1750);
      return;
    }

    if (res.outcome === 'level_clear') {
      playSuccess();
      feedbackText = t('create.musicStudio.rhythmLevelClear');
      feedbackKind = 'ok';
      render();
      schedule(() => {
        if (!rhythmState) return;
        startRhythmLevel(rhythmState.levelIndex + 1, rhythmState.successfulLevels, rhythmState.starAwarded);
      }, 1150);
    }
  };

  /** Lightweight DOM update for guided next-key highlight without tearing down keys. */
  const updateGuideHighlights = () => {
    const expected =
      subMode === 'free' && melodyGuide && !melodyGuide.completed && !isMelodyDemoPlaying
        ? melodyGuide.notes[melodyGuide.stepIndex]
        : -1;
    container.querySelectorAll('.music-key[data-note-idx]').forEach((el) => {
      const idx = Number(el.getAttribute('data-note-idx'));
      el.classList.toggle('is-guided', idx === expected);
    });
    const progressEl = container.querySelector('#melody-step-counter');
    if (progressEl && melodyGuide) {
      progressEl.textContent = `${melodyGuide.stepIndex}/${melodyGuide.notes.length}`;
    }
  };

  /** Lightweight DOM update for Rhythm Memory tapped-note dots. */
  const updateRhythmProgressBar = () => {
    const wrap = container.querySelector('#rhythm-note-dots');
    if (!wrap || !rhythmState) return;
    wrap.innerHTML = rhythmState.sequence
      .map(
        (_, idx) =>
          `<span class="music-rhythm-dot ${idx < rhythmState.inputIndex ? 'filled' : ''}" aria-hidden="true"></span>`,
      )
      .join('');
  };

  const renderKeyboardHtml = () => {
    const isLocked =
      (subMode === 'free' && isMelodyDemoPlaying) ||
      (subMode === 'rhythm' && (!rhythmState || rhythmState.isDemoPlaying || rhythmState.status !== 'input'));
    const guidedIdx =
      subMode === 'free' && melodyGuide && !melodyGuide.completed && !isMelodyDemoPlaying
        ? melodyGuide.notes[melodyGuide.stepIndex]
        : -1;

    if (instrument === 'piano') {
      const keysHtml = MUSIC_NOTES.map((note) => {
        const solfege = t(note.solfegeKey);
        return `
          <button
            type="button"
            class="music-key piano-key ${guidedIdx === note.index ? 'is-guided' : ''}"
            data-note-idx="${note.index}"
            style="--key-accent:${note.color};"
            aria-label="${solfege} (${note.noteId})"
            ${isLocked ? 'data-locked="true"' : ''}
          >
            <span class="piano-key-cap" style="background:${note.color};" aria-hidden="true"></span>
            <span class="music-key-solfege">${solfege}</span>
            <span class="music-key-note">${note.noteId}</span>
          </button>`;
      }).join('');
      return `<div id="music-keyboard" class="music-keyboard music-piano-board ${isLocked ? 'is-locked' : ''}">${keysHtml}</div>`;
    }

    const barsHtml = MUSIC_NOTES.map((note) => {
      const solfege = t(note.solfegeKey);
      return `
        <button
          type="button"
          class="music-key xylo-studio-bar ${guidedIdx === note.index ? 'is-guided' : ''}"
          data-note-idx="${note.index}"
          style="background:${note.color}; --bar-h:${note.barHeight}px;"
          aria-label="${solfege} (${note.noteId})"
          ${isLocked ? 'data-locked="true"' : ''}
        >
          <span class="xylo-dot" aria-hidden="true"></span>
          <span class="music-key-solfege">${solfege}</span>
          <span class="music-key-note">${note.noteId}</span>
          <span class="xylo-dot" aria-hidden="true"></span>
        </button>`;
    }).join('');
    return `<div id="music-keyboard" class="music-keyboard music-xylo-board ${isLocked ? 'is-locked' : ''}">${barsHtml}</div>`;
  };

  const renderFreeControls = () => {
    const melodiesHtml = MUSIC_MELODIES.map(
      (mel) => `
        <button
          type="button"
          class="music-melody-btn ${activeMelodyId === mel.id ? 'active' : ''}"
          data-melody-id="${mel.id}"
          aria-pressed="${activeMelodyId === mel.id ? 'true' : 'false'}"
        >
          <span aria-hidden="true">${mel.icon}</span>
          <span>${t(mel.labelKey)}</span>
        </button>`,
    ).join('');

    const activeMelody = activeMelodyId ? getMelodyById(activeMelodyId) : null;
    const guideBar = activeMelody
      ? `
        <div class="music-guide-strip">
          <span class="quiz-progress">
            ${activeMelody.icon} ${t(activeMelody.labelKey)}
            <strong id="melody-step-counter">${melodyGuide ? `${melodyGuide.stepIndex}/${melodyGuide.notes.length}` : ''}</strong>
          </span>
          <button type="button" id="btn-melody-demo" class="pill-btn accent-btn" ${isMelodyDemoPlaying ? 'disabled' : ''}>
            🔊 ${t('create.musicStudio.playDemo')}
          </button>
          <button type="button" id="btn-melody-restart" class="pill-btn secondary-btn" ${isMelodyDemoPlaying ? 'disabled' : ''}>
            ${t('create.musicStudio.restartMelody')}
          </button>
          <button type="button" id="btn-melody-free" class="pill-btn secondary-btn">
            ${t('create.musicStudio.freePlayBtn')}
          </button>
        </div>`
      : '';

    return `
      <div class="music-melodies-bar" role="group" aria-label="${t('create.musicStudio.melodiesTitle')}">
        <span class="music-bar-label">${t('create.musicStudio.guideMeLabel')}:</span>
        ${melodiesHtml}
      </div>
      ${guideBar}
    `;
  };

  const renderRhythmControls = () => {
    if (!rhythmState) return '';
    const levelNum = rhythmState.levelIndex + 1;
    const totalLevels = RHYTHM_LEVEL_LENGTHS.length;
    const noteCount = rhythmState.sequence.length;
    const dotsHtml = rhythmState.sequence
      .map(
        (_, idx) =>
          `<span class="music-rhythm-dot ${idx < rhythmState.inputIndex ? 'filled' : ''}" aria-hidden="true"></span>`,
      )
      .join('');

    const statusBadge = rhythmState.isDemoPlaying
      ? t('create.musicStudio.watchListen')
      : rhythmState.status === 'all_clear'
        ? t('create.musicStudio.rhythmAllClear')
        : t('create.musicStudio.yourTurn');

    return `
      <div class="music-rhythm-bar">
        <span class="quiz-progress">${t('create.musicStudio.rhythmLevel', { level: levelNum, total: totalLevels, notes: noteCount })}</span>
        <div id="rhythm-note-dots" class="music-rhythm-dots" aria-hidden="true">${dotsHtml}</div>
        <div class="tool-group">
          <button
            type="button"
            id="btn-rhythm-replay"
            class="pill-btn accent-btn"
            ${rhythmState.isDemoPlaying || rhythmState.status === 'all_clear' ? 'disabled' : ''}
          >
            🔊 ${t('create.musicStudio.replaySeq')}
          </button>
          <button type="button" id="btn-rhythm-new" class="pill-btn primary-btn">
            ${t('create.musicStudio.newRhythm')}
          </button>
        </div>
      </div>
      <p class="music-rhythm-status">${statusBadge}</p>
    `;
  };

  const render = () => {
    if (!mounted) return;
    detachKeyListener();

    container.innerHTML = `
      <div class="music-studio-panel">
        <div class="music-top-bar">
          <div class="puzzle-cats-bar" role="group" aria-label="${t('create.musicStudio.chooseMode')}">
            <button
              type="button"
              class="puzzle-cat-btn ${subMode === 'free' ? 'active' : ''}"
              data-music-mode="free"
              aria-pressed="${subMode === 'free' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🎹</span>
              <span>${t('create.musicStudio.modes.free')}</span>
            </button>
            <button
              type="button"
              class="puzzle-cat-btn ${subMode === 'rhythm' ? 'active' : ''}"
              data-music-mode="rhythm"
              aria-pressed="${subMode === 'rhythm' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🧠</span>
              <span>${t('create.musicStudio.modes.rhythm')}</span>
            </button>
          </div>

          <div class="tool-group" role="group" aria-label="${t('create.musicStudio.chooseInstrument')}">
            <button
              type="button"
              class="tier-btn ${instrument === 'xylophone' ? 'active' : ''}"
              data-instrument="xylophone"
              aria-pressed="${instrument === 'xylophone' ? 'true' : 'false'}"
            >
              🌈 ${t('create.musicStudio.instruments.xylophone')}
            </button>
            <button
              type="button"
              class="tier-btn ${instrument === 'piano' ? 'active' : ''}"
              data-instrument="piano"
              aria-pressed="${instrument === 'piano' ? 'true' : 'false'}"
            >
              🎹 ${t('create.musicStudio.instruments.piano')}
            </button>
          </div>
        </div>

        ${subMode === 'free' ? renderFreeControls() : renderRhythmControls()}

        <div class="music-stage">
          ${renderKeyboardHtml()}
        </div>

        <div id="music-feedback" class="feedback-banner ${feedbackKind}" aria-live="polite">${feedbackText}</div>
      </div>
    `;

    // Mode switchers
    container.querySelectorAll('[data-music-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-music-mode');
        if (!nextMode || nextMode === subMode) return;
        clearTimers();
        isMelodyDemoPlaying = false;
        playPop();
        stopSpeech();
        subMode = nextMode;
        feedbackText = '';
        feedbackKind = '';
        if (subMode === 'rhythm') {
          void speakKey('create.musicStudio.rhythmPrompt', t('create.musicStudio.rhythmPrompt'), getLang());
          startRhythmLevel(0, 0, false);
        } else {
          rhythmState = null;
          render();
        }
      });
    });

    // Instrument switchers
    container.querySelectorAll('[data-instrument]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextInst = btn.getAttribute('data-instrument');
        if (!nextInst || nextInst === instrument || !MUSIC_INSTRUMENTS.includes(nextInst)) return;
        playPop();
        instrument = nextInst;
        render();
      });
    });

    // Guided melody buttons
    container.querySelectorAll('[data-melody-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const melId = btn.getAttribute('data-melody-id');
        const melody = getMelodyById(melId);
        if (!melody) return;
        clearTimers();
        isMelodyDemoPlaying = false;
        playPop();
        activeMelodyId = melody.id;
        melodyGuide = createMelodyGuideState(melody.id);
        feedbackText = t('create.musicStudio.guideHint');
        feedbackKind = '';
        render();
      });
    });

    container.querySelector('#btn-melody-demo')?.addEventListener('click', () => {
      const melody = activeMelodyId ? getMelodyById(activeMelodyId) : null;
      if (melody) {
        playMelodyDemo(melody);
      }
    });

    container.querySelector('#btn-melody-restart')?.addEventListener('click', () => {
      if (!activeMelodyId) return;
      clearTimers();
      isMelodyDemoPlaying = false;
      playPop();
      melodyGuide = createMelodyGuideState(activeMelodyId);
      feedbackText = t('create.musicStudio.guideHint');
      feedbackKind = '';
      render();
    });

    container.querySelector('#btn-melody-free')?.addEventListener('click', () => {
      clearTimers();
      isMelodyDemoPlaying = false;
      playPop();
      activeMelodyId = null;
      melodyGuide = null;
      feedbackText = '';
      feedbackKind = '';
      render();
    });

    // Rhythm Memory action buttons
    container.querySelector('#btn-rhythm-replay')?.addEventListener('click', () => {
      if (rhythmState && !rhythmState.isDemoPlaying) {
        playRhythmDemo();
      }
    });

    container.querySelector('#btn-rhythm-new')?.addEventListener('click', () => {
      playPop();
      startRhythmLevel(0, 0, false);
    });

    // Low-latency Pointer Events on keys/bars
    const keyboard = container.querySelector('#music-keyboard');
    if (keyboard) {
      const activePointerNote = new Map();
      const allowGlissando = subMode === 'free' && !activeMelodyId && instrument === 'xylophone';

      keyboard.addEventListener('pointerdown', (event) => {
        const target = event.target.closest('.music-key');
        if (!target) return;
        event.preventDefault();
        const idx = Number(target.getAttribute('data-note-idx'));
        if (!Number.isInteger(idx)) return;
        activePointerNote.set(event.pointerId, idx);
        handleNoteInput(idx);
      });

      if (allowGlissando) {
        keyboard.addEventListener('pointermove', (event) => {
          if (!activePointerNote.has(event.pointerId)) return;
          const hit = document.elementFromPoint(event.clientX, event.clientY);
          const target = hit ? hit.closest('.music-key') : null;
          if (!target) return;
          const idx = Number(target.getAttribute('data-note-idx'));
          if (Number.isInteger(idx) && activePointerNote.get(event.pointerId) !== idx) {
            activePointerNote.set(event.pointerId, idx);
            handleNoteInput(idx);
          }
        });
      }

      const releasePointer = (event) => {
        activePointerNote.delete(event.pointerId);
      };
      keyboard.addEventListener('pointerup', releasePointer);
      keyboard.addEventListener('pointercancel', releasePointer);
    }

    // Keyboard 1–8 support for desktop testing & accessibility
    keyListener = (event) => {
      if (event.repeat) return;
      const num = Number(event.key);
      if (num >= 1 && num <= MUSIC_NOTES.length) {
        handleNoteInput(num - 1);
      }
    };
    document.addEventListener('keydown', keyListener);
  };

  render();
  void speakKey('create.musicStudio.prompt', t('create.musicStudio.prompt'), getLang());

  const unregisterAudioStop = registerAudioStopHook(() => {
    clearTimers();
    isMelodyDemoPlaying = false;
    synth.dispose();
  });

  return () => {
    mounted = false;
    unregisterAudioStop();
    clearTimers();
    detachKeyListener();
    synth.dispose();
    stopSpeech();
  };
}
