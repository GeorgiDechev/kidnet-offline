/**
 * Offline KidNet — Web Audio Synthesizer & Offline TTS Narration Helper.
 *
 * Generates gentle, pleasant sound effects entirely offline via the Web Audio
 * API (zero audio file downloads) and wraps `window.speechSynthesis` for
 * optional BG/EN narration with graceful fallback when a device lacks a voice.
 */

let audioCtx = null;
let soundEnabled = true;
let ttsEnabled = true;
let warnedMissingVoiceLang = new Set();

/** C-major pentatonic scale frequencies (C5..E6) so every tap sounds musical. */
export const XYLOPHONE_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

/** Distinct harmonic tones assigned to Sun + 8 planets. */
const PLANET_FREQS = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

/**
 * Lazily create or resume the shared AudioContext after a user gesture.
 * @returns {AudioContext | null}
 */
function getAudioContext() {
  if (!soundEnabled) {
    return null;
  }
  const AudioCtor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioCtor) {
    console.warn('[KidNet Audio] Web Audio API is unavailable on this device.');
    return null;
  }
  if (!audioCtx) {
    try {
      audioCtx = new AudioCtor();
    } catch (error) {
      console.error('[KidNet Audio] Failed to initialize AudioContext:', error);
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch((error) => {
      console.warn('[KidNet Audio] AudioContext resume deferred until gesture:', error);
    });
  }
  return audioCtx;
}

/**
 * Play a gentle enveloped tone.
 * @param {object} opts
 * @param {number} opts.freq
 * @param {number} [opts.endFreq]
 * @param {number} [opts.duration=0.2]
 * @param {OscillatorType} [opts.type='sine']
 * @param {number} [opts.gain=0.14]
 * @param {number} [opts.delay=0]
 */
function playTone({ freq, endFreq, duration = 0.2, type = 'sine', gain = 0.14, delay = 0 }) {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  try {
    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (typeof endFreq === 'number') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  } catch (error) {
    console.error('[KidNet Audio] Failed to schedule tone:', error);
  }
}

/**
 * Sync audio master flags from caregiver state.
 * @param {{ soundEnabled: boolean, ttsEnabled: boolean }} prefs
 */
export function syncAudioPreferences(prefs) {
  soundEnabled = Boolean(prefs.soundEnabled);
  ttsEnabled = Boolean(prefs.ttsEnabled);
  if (!soundEnabled || !ttsEnabled) {
    stopSpeech();
  }
}

/** Soft rounded button pop. */
export function playPop() {
  playTone({ freq: 420, endFreq: 610, duration: 0.09, type: 'sine', gain: 0.1 });
}

/** Warm rising two-note chime for correct answers. */
export function playSuccess() {
  playTone({ freq: 523.25, duration: 0.18, type: 'triangle', gain: 0.14, delay: 0 });
  playTone({ freq: 783.99, duration: 0.28, type: 'triangle', gain: 0.14, delay: 0.12 });
}

/** Gentle low double-boop for friendly retry feedback (never harsh). */
export function playGentleError() {
  playTone({ freq: 310, endFreq: 260, duration: 0.16, type: 'sine', gain: 0.1, delay: 0 });
  playTone({ freq: 260, endFreq: 220, duration: 0.2, type: 'sine', gain: 0.1, delay: 0.14 });
}

/** Joyful pentatonic arpeggio for finishing a quiz or memory match board. */
export function playCelebrate() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    playTone({ freq, duration: 0.26, type: 'triangle', gain: 0.13, delay: idx * 0.09 });
  });
}

/** Shimmering harmonic tone for selecting a solar system object. */
export function playPlanetTone(index) {
  const safeIdx = Math.max(0, Math.min(PLANET_FREQS.length - 1, index));
  const base = PLANET_FREQS[safeIdx];
  playTone({ freq: base, duration: 0.45, type: 'sine', gain: 0.12, delay: 0 });
  playTone({ freq: base * 1.5, duration: 0.36, type: 'triangle', gain: 0.06, delay: 0.05 });
}

/** Playful synthesized sound tailored to each Discovery Card category. */
export function playAnimalEffect(category, itemKey) {
  if (category === 'dinosaurs') {
    const pitch = itemKey === 'trex' ? 145 : itemKey === 'brachiosaurus' ? 210 : 175;
    playTone({ freq: pitch, endFreq: pitch * 0.65, duration: 0.32, type: 'sawtooth', gain: 0.07 });
    return;
  }
  if (category === 'oceans') {
    playTone({ freq: 360, endFreq: 720, duration: 0.18, type: 'sine', gain: 0.09, delay: 0 });
    playTone({ freq: 480, endFreq: 860, duration: 0.16, type: 'sine', gain: 0.07, delay: 0.14 });
    return;
  }
  // Nature & animals: light chirpy note
  playTone({ freq: 680, endFreq: 960, duration: 0.12, type: 'triangle', gain: 0.09, delay: 0 });
  playTone({ freq: 820, endFreq: 1080, duration: 0.14, type: 'triangle', gain: 0.08, delay: 0.1 });
}

/** Musical wooden-bar tone for the 8-pad C-major pentatonic xylophone. */
export function playXylophoneNote(noteIndex) {
  const safeIdx = Math.max(0, Math.min(XYLOPHONE_FREQS.length - 1, noteIndex));
  const freq = XYLOPHONE_FREQS[safeIdx];
  playTone({ freq, duration: 0.42, type: 'triangle', gain: 0.18, delay: 0 });
  playTone({ freq: freq * 2, duration: 0.18, type: 'sine', gain: 0.05, delay: 0 });
}

/** Cancel any queued or active speech synthesis narration. */
export function stopSpeech() {
  if (typeof globalThis.speechSynthesis === 'undefined') {
    return;
  }
  try {
    globalThis.speechSynthesis.cancel();
  } catch (error) {
    console.warn('[KidNet Audio] speechSynthesis.cancel() failed:', error);
  }
}

/**
 * Speak short kid-friendly text aloud using a local device voice matching `lang`.
 * Gracefully skips if TTS is disabled, unsupported, or missing a matching voice.
 * @param {string} text
 * @param {'bg' | 'en'} lang
 */
export function speak(text, lang) {
  if (!soundEnabled || !ttsEnabled || !text) {
    return;
  }
  if (typeof globalThis.speechSynthesis === 'undefined' || typeof globalThis.SpeechSynthesisUtterance === 'undefined') {
    return;
  }
  try {
    stopSpeech();
    const synth = globalThis.speechSynthesis;
    const voices = synth.getVoices();
    const targetPrefix = lang === 'en' ? 'en' : 'bg';
    const matchedVoice = voices.find((voice) =>
      typeof voice.lang === 'string' && voice.lang.toLowerCase().startsWith(targetPrefix),
    );

    if (voices.length > 0 && !matchedVoice) {
      if (!warnedMissingVoiceLang.has(targetPrefix)) {
        console.info(
          `[KidNet Audio] No local speech voice installed for "${targetPrefix}"; narration skipped gracefully.`,
        );
        warnedMissingVoiceLang.add(targetPrefix);
      }
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetPrefix === 'en' ? 'en-US' : 'bg-BG';
    utterance.rate = 0.92;
    utterance.pitch = 1.08;
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }
    synth.speak(utterance);
  } catch (error) {
    console.warn('[KidNet Audio] Narration failed gracefully:', error);
  }
}
