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

const AUDIO_MANIFEST_URL = './assets/audio/manifest.json';

/**
 * Resolve a relative app asset path safely against `document.baseURI` so the
 * app works identically at root `/` and under any subpath (e.g. `/kidnet-offline/`).
 * @param {string} relPath
 * @returns {string}
 */
function resolveAssetUrl(relPath) {
  if (typeof globalThis.document !== 'undefined' && typeof globalThis.document.baseURI === 'string') {
    try {
      return new URL(relPath, globalThis.document.baseURI).href;
    } catch (error) {
      console.warn('[KidNet Audio] Failed to resolve relative asset URL against baseURI:', relPath, error);
    }
  }
  return relPath;
}
const PREFERRED_FEMALE_VOICE_HINTS = ['kalina', 'elena', 'ana', 'jenny', 'aria', 'zira', 'female'];
let audioManifest = null;
let manifestLoadPromise = null;
let activeAudioEl = null;
let activeSpeechCancelResolver = null;
let speechSequenceId = 0;
const audioStopHooks = new Set();

/**
 * Runtime audio loudness & gain balance configuration (PR #20 audit).
 *
 * Calibrated from read-only ffmpeg (`loudnorm` / `volumedetect`) measurements
 * across 29 representative and newly generated BG/EN neural MP3 clips:
 * - `bg-BG-KalinaNeural`: median -19.81 LUFS (avg -20.05 LUFS, mean -23.50 dB, avg peak -4.12 dB)
 * - `en-US-AnaNeural`:    median -20.12 LUFS (avg -20.30 LUFS, mean -24.43 dB, avg peak -5.73 dB)
 *
 * Because `en-US-AnaNeural` sits ~0.9–1.6 dB quieter than `bg-BG-KalinaNeural`,
 * attenuating BG slightly relative to EN equalizes perceived bilingual voice
 * loudness cleanly at runtime without mass MP3 re-encoding or clipping.
 * Synthesized Web Audio SFX are scaled gently beneath foreground voice prompts
 * so tactile pops and celebrations never spike over or mask spoken words.
 */
export const AUDIO_BALANCE = Object.freeze({
  ttsMasterVolume: 1.0,
  ttsVoiceGain: Object.freeze({
    bg: 0.86,
    en: 0.96,
  }),
  sfxMasterGain: 0.78,
  swatchPopGainScale: 0.65,
});

/**
 * Clamp a numeric gain/volume factor strictly into `[0, 1]`, failing closed to `fallback`.
 * @param {unknown} value
 * @param {number} [fallback=1]
 * @returns {number}
 */
function clampUnitGain(value, fallback = 1) {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(0, Math.min(1, num));
}

/**
 * Compute the calibrated `[0, 1]` playback volume for TTS clips/utterances in `lang`.
 * @param {'bg' | 'en' | string} lang
 * @returns {number}
 */
export function getTtsPlaybackVolume(lang) {
  const normalizedLang = lang === 'en' ? 'en' : 'bg';
  const voiceGain = AUDIO_BALANCE.ttsVoiceGain[normalizedLang];
  return clampUnitGain(AUDIO_BALANCE.ttsMasterVolume * voiceGain, 0.9);
}

/**
 * Scale a raw Web Audio synthesizer tone gain by `AUDIO_BALANCE.sfxMasterGain`,
 * strictly bounded within `[0, 1]`.
 * @param {number} rawGain
 * @returns {number}
 */
export function getSfxGain(rawGain) {
  const safeRaw = clampUnitGain(rawGain, 0.14);
  return clampUnitGain(safeRaw * AUDIO_BALANCE.sfxMasterGain, 0.1);
}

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

    const calibratedGain = Math.max(0.0002, getSfxGain(gain));
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(calibratedGain, startTime + 0.015);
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

/**
 * Return whether sound effects are currently enabled in caregiver preferences.
 * @returns {boolean}
 */
export function isSoundEnabled() {
  return soundEnabled;
}

/**
 * Return whether TTS narration is currently enabled in caregiver preferences.
 * @returns {boolean}
 */
export function isTtsEnabled() {
  return ttsEnabled;
}

/** Soft rounded button pop. */
export function playPop() {
  playTone({ freq: 420, endFreq: 610, duration: 0.09, type: 'sine', gain: 0.1 });
}

/**
 * Extra-gentle tactile pop for color swatch taps so immediate speech narration
 * of the color name stays crisp and unmasked.
 */
export function playSwatchPop() {
  playTone({
    freq: 430,
    endFreq: 590,
    duration: 0.075,
    type: 'sine',
    gain: 0.1 * AUDIO_BALANCE.swatchPopGainScale,
  });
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
  if (category === 'nature_wonders') {
    if (itemKey === 'volcano') {
      playTone({ freq: 135, endFreq: 85, duration: 0.34, type: 'sawtooth', gain: 0.06, delay: 0 });
      playTone({ freq: 185, endFreq: 110, duration: 0.28, type: 'triangle', gain: 0.08, delay: 0.14 });
      return;
    }
    if (itemKey === 'waterfall' || itemKey === 'glacier') {
      playTone({ freq: 520, endFreq: 340, duration: 0.26, type: 'sine', gain: 0.09, delay: 0 });
      playTone({ freq: 780, endFreq: 480, duration: 0.24, type: 'triangle', gain: 0.07, delay: 0.12 });
      return;
    }
    // Shimmering wonder chime for rainbow, coral reef, desert, rainforest, mountain
    playTone({ freq: 523.25, duration: 0.18, type: 'sine', gain: 0.1, delay: 0 });
    playTone({ freq: 659.25, duration: 0.2, type: 'triangle', gain: 0.09, delay: 0.1 });
    playTone({ freq: 783.99, duration: 0.26, type: 'sine', gain: 0.08, delay: 0.2 });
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

/**
 * Dedicated gentle synthesized vehicle sound effects for the Explore Vehicles studio.
 * @param {string} vehicleKey
 */
export function playVehicleSound(vehicleKey) {
  switch (vehicleKey) {
    case 'fire_truck':
      // Gentle two-tone fire siren
      playTone({ freq: 620, endFreq: 760, duration: 0.24, type: 'sine', gain: 0.12, delay: 0 });
      playTone({ freq: 840, endFreq: 680, duration: 0.24, type: 'triangle', gain: 0.1, delay: 0.22 });
      playTone({ freq: 620, endFreq: 800, duration: 0.24, type: 'sine', gain: 0.11, delay: 0.44 });
      return;
    case 'police_car':
      // Playful rising-falling wee-woo glide
      playTone({ freq: 580, endFreq: 920, duration: 0.22, type: 'sine', gain: 0.12, delay: 0 });
      playTone({ freq: 920, endFreq: 580, duration: 0.22, type: 'sine', gain: 0.12, delay: 0.2 });
      return;
    case 'excavator':
      // Warm low diesel rumble and gentle scoop thud
      playTone({ freq: 115, endFreq: 86, duration: 0.24, type: 'sawtooth', gain: 0.06, delay: 0 });
      playTone({ freq: 105, endFreq: 78, duration: 0.24, type: 'triangle', gain: 0.09, delay: 0.18 });
      return;
    case 'train':
      // Double harmonious choo-choo whistle
      playTone({ freq: 523.25, duration: 0.2, type: 'triangle', gain: 0.1, delay: 0 });
      playTone({ freq: 659.25, duration: 0.2, type: 'sine', gain: 0.08, delay: 0 });
      playTone({ freq: 523.25, duration: 0.28, type: 'triangle', gain: 0.1, delay: 0.26 });
      playTone({ freq: 659.25, duration: 0.28, type: 'sine', gain: 0.08, delay: 0.26 });
      return;
    case 'airplane':
      // Smooth soaring whoosh sweep
      playTone({ freq: 220, endFreq: 640, duration: 0.34, type: 'sine', gain: 0.09, delay: 0 });
      playTone({ freq: 640, endFreq: 300, duration: 0.36, type: 'triangle', gain: 0.06, delay: 0.3 });
      return;
    case 'boat':
      // Warm deep harbor foghorn
      playTone({ freq: 196, endFreq: 185, duration: 0.55, type: 'triangle', gain: 0.12, delay: 0 });
      playTone({ freq: 293.66, endFreq: 277, duration: 0.52, type: 'sine', gain: 0.06, delay: 0.02 });
      return;
    case 'rocket':
      // Ascending launch hum with a bright star chime
      playTone({ freq: 140, endFreq: 560, duration: 0.52, type: 'sawtooth', gain: 0.06, delay: 0 });
      playTone({ freq: 1046.5, duration: 0.28, type: 'triangle', gain: 0.09, delay: 0.34 });
      return;
    case 'bicycle':
      // Bright double bicycle bell ("ding-ding")
      playTone({ freq: 1318.51, duration: 0.2, type: 'sine', gain: 0.13, delay: 0 });
      playTone({ freq: 1975.53, duration: 0.16, type: 'sine', gain: 0.06, delay: 0 });
      playTone({ freq: 1318.51, duration: 0.26, type: 'sine', gain: 0.13, delay: 0.18 });
      playTone({ freq: 1975.53, duration: 0.2, type: 'sine', gain: 0.06, delay: 0.18 });
      return;
    case 'ambulance':
      // Clear gentle European two-tone ambulance siren
      playTone({ freq: 660, duration: 0.24, type: 'sine', gain: 0.11, delay: 0 });
      playTone({ freq: 495, duration: 0.24, type: 'sine', gain: 0.11, delay: 0.24 });
      playTone({ freq: 660, duration: 0.24, type: 'sine', gain: 0.11, delay: 0.48 });
      return;
    case 'tractor':
      // Rhythmic chug-chug farm tractor engine
      playTone({ freq: 112, endFreq: 96, duration: 0.12, type: 'sawtooth', gain: 0.055, delay: 0 });
      playTone({ freq: 118, endFreq: 98, duration: 0.12, type: 'sawtooth', gain: 0.055, delay: 0.15 });
      playTone({ freq: 114, endFreq: 92, duration: 0.14, type: 'sawtooth', gain: 0.055, delay: 0.3 });
      playTone({ freq: 120, endFreq: 96, duration: 0.16, type: 'triangle', gain: 0.08, delay: 0.45 });
      return;
    case 'dump_truck':
      // Deep hydraulic lift hum followed by a playful scoop thump
      playTone({ freq: 130, endFreq: 210, duration: 0.32, type: 'triangle', gain: 0.1, delay: 0 });
      playTone({ freq: 145, endFreq: 82, duration: 0.26, type: 'sawtooth', gain: 0.06, delay: 0.34 });
      return;
    case 'crane':
      // Steady pulley clicks and gentle rising hoist hum
      playTone({ freq: 520, duration: 0.06, type: 'triangle', gain: 0.1, delay: 0 });
      playTone({ freq: 580, duration: 0.06, type: 'triangle', gain: 0.1, delay: 0.12 });
      playTone({ freq: 640, duration: 0.06, type: 'triangle', gain: 0.1, delay: 0.24 });
      playTone({ freq: 320, endFreq: 540, duration: 0.32, type: 'sine', gain: 0.09, delay: 0.32 });
      return;
    case 'helicopter':
      // Playful spinning rotor thump-thump-thump pulses
      playTone({ freq: 155, endFreq: 105, duration: 0.11, type: 'triangle', gain: 0.12, delay: 0 });
      playTone({ freq: 165, endFreq: 110, duration: 0.11, type: 'triangle', gain: 0.12, delay: 0.13 });
      playTone({ freq: 175, endFreq: 115, duration: 0.11, type: 'triangle', gain: 0.12, delay: 0.26 });
      playTone({ freq: 185, endFreq: 120, duration: 0.13, type: 'triangle', gain: 0.12, delay: 0.39 });
      return;
    case 'submarine':
      // Classic underwater sonar ping with soft echo
      playTone({ freq: 1180, duration: 0.34, type: 'sine', gain: 0.12, delay: 0 });
      playTone({ freq: 1180, duration: 0.28, type: 'sine', gain: 0.055, delay: 0.36 });
      return;
    case 'motorcycle':
      // Playful revving vroom-vroom glide
      playTone({ freq: 160, endFreq: 380, duration: 0.22, type: 'sawtooth', gain: 0.06, delay: 0 });
      playTone({ freq: 380, endFreq: 210, duration: 0.16, type: 'triangle', gain: 0.08, delay: 0.21 });
      playTone({ freq: 200, endFreq: 480, duration: 0.26, type: 'sawtooth', gain: 0.06, delay: 0.36 });
      return;
    case 'tram':
      // Cheerful city tram bell ("ding-ding") over gentle electric glide
      playTone({ freq: 240, endFreq: 310, duration: 0.42, type: 'sine', gain: 0.06, delay: 0 });
      playTone({ freq: 1046.5, duration: 0.22, type: 'sine', gain: 0.12, delay: 0.05 });
      playTone({ freq: 1046.5, duration: 0.28, type: 'sine', gain: 0.12, delay: 0.24 });
      return;
    case 'snowplow':
      // Cozy low engine push + crisp snowy swoosh
      playTone({ freq: 118, endFreq: 95, duration: 0.32, type: 'sawtooth', gain: 0.055, delay: 0 });
      playTone({ freq: 440, endFreq: 240, duration: 0.34, type: 'triangle', gain: 0.08, delay: 0.18 });
      return;
    case 'hot_air_balloon':
      // Warm burner whoosh + peaceful floating chime
      playTone({ freq: 180, endFreq: 320, duration: 0.34, type: 'triangle', gain: 0.09, delay: 0 });
      playTone({ freq: 659.25, duration: 0.24, type: 'sine', gain: 0.09, delay: 0.26 });
      playTone({ freq: 880, duration: 0.3, type: 'sine', gain: 0.08, delay: 0.4 });
      return;
    default:
      playPop();
  }
}

/**
 * Play a short theme-matched celebratory sound effect for Adventure Mazes.
 * @param {string} themeId
 */
export function playMazeThemeSound(themeId) {
  switch (themeId) {
    case 'astronaut':
      playVehicleSound('rocket');
      return;
    case 'fire_truck':
      playVehicleSound('fire_truck');
      return;
    case 'pirate_ship':
      playVehicleSound('boat');
      return;
    case 'dinosaur':
      playAnimalEffect('dinosaurs', 'brachiosaurus');
      return;
    case 'kitten':
      playTone({ freq: 740, endFreq: 980, duration: 0.16, type: 'triangle', gain: 0.1, delay: 0 });
      playTone({ freq: 980, endFreq: 860, duration: 0.18, type: 'sine', gain: 0.09, delay: 0.14 });
      return;
    case 'bunny':
    default:
      playTone({ freq: 523.25, endFreq: 783.99, duration: 0.12, type: 'sine', gain: 0.11, delay: 0 });
      playTone({ freq: 659.25, endFreq: 1046.5, duration: 0.16, type: 'triangle', gain: 0.11, delay: 0.12 });
  }
}

/**
 * Play a gentle cosmic Web Audio sound effect tailored to each Deep Space object.
 * @param {string} objectId
 */
export function playDeepSpaceSound(objectId) {
  switch (objectId) {
    case 'moon':
      // Calm silvery lullaby chime
      playTone({ freq: 587.33, duration: 0.36, type: 'sine', gain: 0.11, delay: 0 });
      playTone({ freq: 880, duration: 0.42, type: 'triangle', gain: 0.07, delay: 0.1 });
      return;
    case 'pluto':
      // Delicate icy crystal bell
      playTone({ freq: 1046.5, duration: 0.28, type: 'sine', gain: 0.09, delay: 0 });
      playTone({ freq: 1318.51, duration: 0.34, type: 'sine', gain: 0.07, delay: 0.12 });
      return;
    case 'comet':
      // Shimmering whoosh sweep
      playTone({ freq: 920, endFreq: 340, duration: 0.42, type: 'sine', gain: 0.11, delay: 0 });
      playTone({ freq: 1240, endFreq: 680, duration: 0.28, type: 'triangle', gain: 0.06, delay: 0.06 });
      return;
    case 'asteroid':
      // Soft tumbling rock thump
      playTone({ freq: 190, endFreq: 115, duration: 0.22, type: 'triangle', gain: 0.12, delay: 0 });
      playTone({ freq: 240, endFreq: 150, duration: 0.18, type: 'sine', gain: 0.08, delay: 0.14 });
      return;
    case 'black_hole':
      // Mysterious gentle downward swirl
      playTone({ freq: 340, endFreq: 110, duration: 0.52, type: 'sine', gain: 0.11, delay: 0 });
      playTone({ freq: 220, endFreq: 95, duration: 0.48, type: 'triangle', gain: 0.07, delay: 0.08 });
      return;
    case 'milky_way':
      // Starry dreamy arpeggio chord
      playTone({ freq: 392.0, duration: 0.42, type: 'sine', gain: 0.09, delay: 0 });
      playTone({ freq: 493.88, duration: 0.42, type: 'sine', gain: 0.08, delay: 0.09 });
      playTone({ freq: 587.33, duration: 0.45, type: 'triangle', gain: 0.07, delay: 0.18 });
      playTone({ freq: 783.99, duration: 0.48, type: 'sine', gain: 0.07, delay: 0.27 });
      return;
    case 'nebula':
      // Warm colorful cosmic pad shimmer
      playTone({ freq: 440, endFreq: 523.25, duration: 0.46, type: 'sine', gain: 0.09, delay: 0 });
      playTone({ freq: 659.25, endFreq: 783.99, duration: 0.46, type: 'triangle', gain: 0.06, delay: 0.08 });
      return;
    case 'supernova':
      // Bright sparkling star burst
      playTone({ freq: 523.25, endFreq: 1174.66, duration: 0.26, type: 'triangle', gain: 0.12, delay: 0 });
      playTone({ freq: 1046.5, duration: 0.34, type: 'sine', gain: 0.1, delay: 0.14 });
      playTone({ freq: 1318.51, duration: 0.36, type: 'sine', gain: 0.08, delay: 0.24 });
      return;
    case 'mars_rover':
      // Playful friendly robot beeps
      playTone({ freq: 660, duration: 0.1, type: 'triangle', gain: 0.11, delay: 0 });
      playTone({ freq: 880, duration: 0.1, type: 'triangle', gain: 0.11, delay: 0.12 });
      playTone({ freq: 740, duration: 0.14, type: 'sine', gain: 0.1, delay: 0.24 });
      return;
    case 'space_station':
      // Calm orbital radio ping
      playTone({ freq: 783.99, duration: 0.14, type: 'sine', gain: 0.1, delay: 0 });
      playTone({ freq: 1046.5, duration: 0.22, type: 'sine', gain: 0.09, delay: 0.18 });
      return;
    case 'aurora':
      // Ethereal northern lights harmonic shimmer
      playTone({ freq: 523.25, endFreq: 659.25, duration: 0.44, type: 'sine', gain: 0.09, delay: 0 });
      playTone({ freq: 783.99, endFreq: 1046.5, duration: 0.44, type: 'triangle', gain: 0.06, delay: 0.12 });
      return;
    case 'solar_eclipse':
      // Warm golden corona chord fading into hush
      playTone({ freq: 392.0, duration: 0.42, type: 'sine', gain: 0.1, delay: 0 });
      playTone({ freq: 587.33, endFreq: 440, duration: 0.46, type: 'triangle', gain: 0.07, delay: 0.1 });
      return;
    case 'andromeda':
      // Sweeping distant galaxy sparkle
      playTone({ freq: 440, duration: 0.34, type: 'sine', gain: 0.09, delay: 0 });
      playTone({ freq: 659.25, duration: 0.36, type: 'sine', gain: 0.08, delay: 0.11 });
      playTone({ freq: 987.77, duration: 0.4, type: 'triangle', gain: 0.07, delay: 0.22 });
      return;
    case 'james_webb':
      // Crisp golden telescope telemetry chime
      playTone({ freq: 880, duration: 0.12, type: 'sine', gain: 0.1, delay: 0 });
      playTone({ freq: 1174.66, duration: 0.14, type: 'sine', gain: 0.1, delay: 0.14 });
      playTone({ freq: 1318.51, duration: 0.24, type: 'triangle', gain: 0.08, delay: 0.28 });
      return;
    case 'astronaut_spacewalk':
      // Friendly floating radio beep + space chime
      playTone({ freq: 740, duration: 0.11, type: 'sine', gain: 0.1, delay: 0 });
      playTone({ freq: 587.33, endFreq: 880, duration: 0.32, type: 'triangle', gain: 0.08, delay: 0.15 });
      return;
    case 'meteor_shower':
      // Sparkling falling star streaks
      playTone({ freq: 1318.51, endFreq: 659.25, duration: 0.22, type: 'sine', gain: 0.1, delay: 0 });
      playTone({ freq: 1174.66, endFreq: 523.25, duration: 0.24, type: 'triangle', gain: 0.08, delay: 0.14 });
      playTone({ freq: 1046.5, endFreq: 440, duration: 0.26, type: 'sine', gain: 0.08, delay: 0.28 });
      return;
    default:
      playPlanetTone(4);
  }
}

/**
 * Play a crisp friendly countdown tone for the Space 2.0 rocket launch (`3`, `2`, `1`).
 * @param {number} step
 */
export function playRocketCountdownBeep(step) {
  const freq = step === 1 ? 880 : step === 2 ? 659.25 : 523.25;
  playTone({ freq, duration: 0.18, type: 'triangle', gain: 0.13, delay: 0 });
}

/**
 * Play a warm rocket thruster rumble + rising launch sweep for Space 2.0 blast-off.
 */
export function playRocketLaunchSound() {
  // Low engine rumble
  playTone({ freq: 95, endFreq: 160, duration: 0.75, type: 'sawtooth', gain: 0.055, delay: 0 });
  playTone({ freq: 130, endFreq: 420, duration: 0.85, type: 'triangle', gain: 0.09, delay: 0.08 });
  // Rising whoosh into orbit
  playTone({ freq: 280, endFreq: 960, duration: 0.72, type: 'sine', gain: 0.1, delay: 0.38 });
  playTone({ freq: 1046.5, duration: 0.3, type: 'sine', gain: 0.08, delay: 0.92 });
}

/**
 * Play a gentle cosmic touchdown chime when the rocket arrives at its destination.
 */
export function playRocketLandingChime() {
  playTone({ freq: 523.25, duration: 0.2, type: 'sine', gain: 0.11, delay: 0 });
  playTone({ freq: 659.25, duration: 0.22, type: 'triangle', gain: 0.11, delay: 0.11 });
  playTone({ freq: 1046.5, duration: 0.36, type: 'sine', gain: 0.12, delay: 0.22 });
}

/**
 * Play a gentle playful Web Audio cue for each Animal Kingdom group and animal.
 * @param {string} groupId
 * @param {string} animalId
 */
export function playAnimalCue(groupId, animalId) {
  if (animalId === 'dolphin' || groupId === 'marine') {
    if (animalId === 'whale') {
      // Gentle deep singing whale glide
      playTone({ freq: 240, endFreq: 175, duration: 0.44, type: 'sine', gain: 0.12, delay: 0 });
      playTone({ freq: 185, endFreq: 260, duration: 0.36, type: 'sine', gain: 0.09, delay: 0.22 });
      return;
    }
    // Playful watery splash & bubbles
    playTone({ freq: 380, endFreq: 760, duration: 0.16, type: 'sine', gain: 0.1, delay: 0 });
    playTone({ freq: 520, endFreq: 940, duration: 0.15, type: 'sine', gain: 0.09, delay: 0.12 });
    return;
  }
  if (groupId === 'insects') {
    // Light playful buzz / flutter
    playTone({ freq: 420, endFreq: 490, duration: 0.11, type: 'sawtooth', gain: 0.045, delay: 0 });
    playTone({ freq: 490, endFreq: 430, duration: 0.12, type: 'sawtooth', gain: 0.045, delay: 0.1 });
    playTone({ freq: 540, endFreq: 680, duration: 0.1, type: 'triangle', gain: 0.07, delay: 0.2 });
    return;
  }
  if (groupId === 'birds') {
    if (animalId === 'owl') {
      // Soft two-note owl "hoo-hoo"
      playTone({ freq: 440, endFreq: 392, duration: 0.22, type: 'sine', gain: 0.11, delay: 0 });
      playTone({ freq: 392, endFreq: 349, duration: 0.26, type: 'sine', gain: 0.1, delay: 0.22 });
      return;
    }
    // Cheerful bird chirp
    playTone({ freq: 780, endFreq: 1180, duration: 0.12, type: 'triangle', gain: 0.1, delay: 0 });
    playTone({ freq: 920, endFreq: 1320, duration: 0.13, type: 'triangle', gain: 0.09, delay: 0.12 });
    return;
  }
  if (groupId === 'reptiles_amphibians') {
    if (animalId === 'frog') {
      // Playful ribbit-pop bounce
      playTone({ freq: 240, endFreq: 520, duration: 0.14, type: 'triangle', gain: 0.12, delay: 0 });
      playTone({ freq: 280, endFreq: 580, duration: 0.14, type: 'triangle', gain: 0.11, delay: 0.16 });
      return;
    }
    // Gentle snappy low click-rustle
    playTone({ freq: 210, endFreq: 145, duration: 0.18, type: 'triangle', gain: 0.11, delay: 0 });
    playTone({ freq: 290, endFreq: 210, duration: 0.16, type: 'sine', gain: 0.09, delay: 0.14 });
    return;
  }
  // Farm & Pets: warm playful friendly animal notes
  if (groupId === 'farm_pets') {
    if (animalId === 'rooster' || animalId === 'duck') {
      playTone({ freq: 680, endFreq: 980, duration: 0.14, type: 'triangle', gain: 0.1, delay: 0 });
      playTone({ freq: 860, endFreq: 640, duration: 0.18, type: 'triangle', gain: 0.09, delay: 0.14 });
      return;
    }
    if (animalId === 'cow' || animalId === 'horse') {
      playTone({ freq: 210, endFreq: 165, duration: 0.32, type: 'triangle', gain: 0.11, delay: 0 });
      playTone({ freq: 190, endFreq: 150, duration: 0.24, type: 'sine', gain: 0.09, delay: 0.18 });
      return;
    }
    playTone({ freq: 480, endFreq: 660, duration: 0.14, type: 'triangle', gain: 0.11, delay: 0 });
    playTone({ freq: 620, endFreq: 780, duration: 0.16, type: 'sine', gain: 0.1, delay: 0.14 });
    return;
  }
  // Mammals: warm friendly bass/roar for big mammals, bouncy chime for giraffe
  if (animalId === 'giraffe') {
    playTone({ freq: 440, endFreq: 587.33, duration: 0.16, type: 'triangle', gain: 0.11, delay: 0 });
    playTone({ freq: 587.33, endFreq: 659.25, duration: 0.18, type: 'sine', gain: 0.1, delay: 0.14 });
    return;
  }
  const basePitch = animalId === 'elephant' ? 165 : animalId === 'bear' ? 150 : 185;
  playTone({ freq: basePitch, endFreq: basePitch * 0.72, duration: 0.3, type: 'sawtooth', gain: 0.065, delay: 0 });
  playTone({ freq: basePitch * 1.25, endFreq: basePitch * 0.85, duration: 0.24, type: 'triangle', gain: 0.08, delay: 0.08 });
}

/** Gentle warm chime used as final audio feedback fallback when narration is unavailable. */
function playNarrationFallbackChime() {
  playTone({ freq: 587.33, duration: 0.16, type: 'sine', gain: 0.08, delay: 0 });
  playTone({ freq: 783.99, duration: 0.24, type: 'sine', gain: 0.08, delay: 0.1 });
}

/**
 * Preload and validate the local neural audio manifest (`assets/audio/manifest.json`).
 * Cached after first attempt; returns `null` if unavailable so callers fall back cleanly.
 * @returns {Promise<{ version: number, clips: Record<string, Record<string, string>> } | null>}
 */
export function preloadAudioManifest() {
  if (audioManifest) {
    return Promise.resolve(audioManifest);
  }
  if (manifestLoadPromise) {
    return manifestLoadPromise;
  }
  if (typeof globalThis.fetch !== 'function') {
    return Promise.resolve(null);
  }
  manifestLoadPromise = globalThis
    .fetch(resolveAssetUrl(AUDIO_MANIFEST_URL), { cache: 'default' })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} while loading ${AUDIO_MANIFEST_URL}`);
      }
      return response.json();
    })
    .then((data) => {
      if (
        typeof data !== 'object' ||
        data === null ||
        typeof data.clips !== 'object' ||
        data.clips === null
      ) {
        throw new Error('Invalid audio manifest schema.');
      }
      audioManifest = data;
      return audioManifest;
    })
    .catch((error) => {
      console.error('[KidNet Audio] Failed to load local audio manifest; using fallback chain:', error);
      manifestLoadPromise = null;
      return null;
    });
  return manifestLoadPromise;
}

/**
 * Pick the best local device voice for `targetPrefix`, explicitly preferring
 * natural female voices before falling back to any language-matching voice.
 * @param {SpeechSynthesisVoice[]} voices
 * @param {'bg' | 'en'} targetPrefix
 * @returns {SpeechSynthesisVoice | undefined}
 */
function selectPreferredFemaleVoice(voices, targetPrefix) {
  const langMatches = voices.filter(
    (voice) => typeof voice.lang === 'string' && voice.lang.toLowerCase().startsWith(targetPrefix),
  );
  if (langMatches.length === 0) {
    return undefined;
  }
  for (const hint of PREFERRED_FEMALE_VOICE_HINTS) {
    const preferred = langMatches.find(
      (voice) => typeof voice.name === 'string' && voice.name.toLowerCase().includes(hint),
    );
    if (preferred) {
      return preferred;
    }
  }
  return langMatches[0];
}

/** Cancel any queued or active speech synthesis narration. */
export function stopSpeech() {
  speechSequenceId += 1;

  if (activeSpeechCancelResolver) {
    const cancelResolve = activeSpeechCancelResolver;
    activeSpeechCancelResolver = null;
    try {
      cancelResolve();
    } catch (error) {
      console.warn('[KidNet Audio] Speech wait cancel callback failed:', error);
    }
  }

  if (activeAudioEl) {
    try {
      activeAudioEl.onended = null;
      activeAudioEl.onerror = null;
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch (error) {
      console.warn('[KidNet Audio] Active audio element stop failed:', error);
    }
    activeAudioEl = null;
  }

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
 * Register a module-level audio cleanup hook (e.g. Music Studio Web Audio synth)
 * to be invoked when `stopAllAudio()` silences playback on Break-Time lock.
 * @param {() => void} hookFn
 * @returns {() => void} Unregister callback
 */
export function registerAudioStopHook(hookFn) {
  if (typeof hookFn !== 'function') {
    return () => {};
  }
  audioStopHooks.add(hookFn);
  return () => {
    audioStopHooks.delete(hookFn);
  };
}

/**
 * Immediately silence all active narration (`<audio>` / `speechSynthesis`),
 * suspend the shared Web Audio synthesizer context, and invoke any registered
 * module synth stop hooks cleanly (used on 00:00 Break-Time overlay lock).
 */
export function stopAllAudio() {
  stopSpeech();

  if (audioCtx && audioCtx.state === 'running' && typeof audioCtx.suspend === 'function') {
    audioCtx.suspend().catch((error) => {
      console.warn('[KidNet Audio] AudioContext suspend warning:', error);
    });
  }

  for (const hook of audioStopHooks) {
    try {
      hook();
    } catch (error) {
      console.warn('[KidNet Audio] Audio stop hook failed:', error);
    }
  }
}

/**
 * Attempt local `window.speechSynthesis` narration preferring a female voice.
 * @param {string} text
 * @param {'bg' | 'en'} lang
 * @returns {boolean} True when synthesis started, false when fallback chime is needed.
 */
function speakViaSpeechSynthesis(text, lang) {
  if (!text) {
    return false;
  }
  if (
    typeof globalThis.speechSynthesis === 'undefined' ||
    typeof globalThis.SpeechSynthesisUtterance === 'undefined'
  ) {
    return false;
  }
  try {
    const synth = globalThis.speechSynthesis;
    const voices = synth.getVoices();
    const targetPrefix = lang === 'en' ? 'en' : 'bg';
    const matchedVoice = selectPreferredFemaleVoice(voices, targetPrefix);

    if (voices.length > 0 && !matchedVoice) {
      if (!warnedMissingVoiceLang.has(targetPrefix)) {
        console.info(
          `[KidNet Audio] No local speech voice installed for "${targetPrefix}"; narration skipped gracefully.`,
        );
        warnedMissingVoiceLang.add(targetPrefix);
      }
      return false;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetPrefix === 'en' ? 'en-US' : 'bg-BG';
    utterance.rate = 0.92;
    utterance.pitch = 1.08;
    utterance.volume = getTtsPlaybackVolume(targetPrefix);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }
    synth.speak(utterance);
    return true;
  } catch (error) {
    console.warn('[KidNet Audio] Narration failed gracefully:', error);
    return false;
  }
}

/**
 * Execute the ordered fallback chain when a local MP3 clip is missing or fails:
 * (1) local female-preferred `speechSynthesis`, (2) gentle Web Audio chime.
 * @param {string} fallbackText
 * @param {'bg' | 'en'} lang
 * @param {number} seq
 */
function runNarrationFallback(fallbackText, lang, seq) {
  if (seq !== speechSequenceId || !soundEnabled || !ttsEnabled) {
    return;
  }
  const spoke = speakViaSpeechSynthesis(fallbackText, lang);
  if (!spoke) {
    playNarrationFallbackChime();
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
  stopSpeech();
  const seq = speechSequenceId;
  runNarrationFallback(text, lang === 'en' ? 'en' : 'bg', seq);
}

/**
 * Play a pre-generated local neural female MP3 clip by logical `i18nKey` from
 * `assets/audio/manifest.json`. Cancels any currently playing clip cleanly so
 * rapid taps never overlap.
 *
 * Fallback chain if clip is missing or playback fails:
 * 1. Local `window.speechSynthesis` preferring a female voice matching `lang`.
 * 2. Gentle Web Audio chime.
 *
 * @param {string} i18nKey
 * @param {string} fallbackText
 * @param {'bg' | 'en'} lang
 * @returns {Promise<void>}
 */
export async function speakKey(i18nKey, fallbackText, lang) {
  if (!soundEnabled || !ttsEnabled) {
    return;
  }
  const normalizedLang = lang === 'en' ? 'en' : 'bg';
  stopSpeech();
  const seq = speechSequenceId;

  const manifest = audioManifest || (await preloadAudioManifest());
  if (seq !== speechSequenceId || !soundEnabled || !ttsEnabled) {
    return;
  }

  const clipRelPath =
    manifest &&
    manifest.clips &&
    manifest.clips[normalizedLang] &&
    typeof manifest.clips[normalizedLang][i18nKey] === 'string'
      ? manifest.clips[normalizedLang][i18nKey]
      : null;

  const isSafeLocalMp3 =
    typeof clipRelPath === 'string' &&
    clipRelPath.startsWith('assets/audio/') &&
    clipRelPath.endsWith('.mp3') &&
    !clipRelPath.includes('..') &&
    !clipRelPath.includes('://');

  if (!isSafeLocalMp3 || typeof globalThis.Audio !== 'function') {
    if (!isSafeLocalMp3) {
      console.warn(
        `[KidNet Audio] Missing or invalid manifest entry for "${normalizedLang}/${i18nKey}"; using fallback.`,
      );
    }
    runNarrationFallback(fallbackText, normalizedLang, seq);
    return;
  }

  let audioEl = null;
  try {
    audioEl = new globalThis.Audio(resolveAssetUrl(`./${clipRelPath}`));
    audioEl.preload = 'auto';
    audioEl.volume = getTtsPlaybackVolume(normalizedLang);
    activeAudioEl = audioEl;

    let fallbackTriggered = false;
    const triggerFallbackOnce = (reason, err) => {
      if (fallbackTriggered || seq !== speechSequenceId) {
        return;
      }
      fallbackTriggered = true;
      if (activeAudioEl === audioEl) {
        activeAudioEl = null;
      }
      console.warn(
        `[KidNet Audio] Local clip playback failed (${reason}) for "${clipRelPath}"; using fallback.`,
        err || '',
      );
      runNarrationFallback(fallbackText, normalizedLang, seq);
    };

    audioEl.onended = () => {
      if (activeAudioEl === audioEl) {
        activeAudioEl = null;
      }
    };
    audioEl.onerror = (event) => {
      triggerFallbackOnce('media-error', event);
    };

    const playPromise = audioEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      await playPromise;
    }
    if (seq !== speechSequenceId || !soundEnabled || !ttsEnabled) {
      try {
        audioEl.pause();
        audioEl.currentTime = 0;
      } catch {
        // Ignore cleanup errors on already-stopped stale audio element.
      }
      if (activeAudioEl === audioEl) {
        activeAudioEl = null;
      }
    }
  } catch (error) {
    if (seq !== speechSequenceId || (error && error.name === 'AbortError')) {
      // Cancelled cleanly by a newer tap or stopSpeech().
      if (audioEl && activeAudioEl === audioEl) {
        activeAudioEl = null;
      }
      return;
    }
    if (audioEl && activeAudioEl === audioEl) {
      activeAudioEl = null;
    }
    console.warn(
      `[KidNet Audio] Local clip play() rejected for "${clipRelPath}"; using fallback.`,
      error,
    );
    runNarrationFallback(fallbackText, normalizedLang, seq);
  }
}

/**
 * Play balanced tactile feedback (`playSwatchPop`) and immediately speak the
 * selected color's localized name using latest-tap-wins cancel-on-tap semantics.
 *
 * Fail-closed guarantees:
 * - Respects caregiver `soundEnabled` and `ttsEnabled` flags strictly.
 * - Never blocks canvas/SVG drawing and never produces an unhandled rejection.
 *
 * @param {string} audioKey
 * @param {string} fallbackText
 * @param {'bg' | 'en'} lang
 * @returns {Promise<void>}
 */
export function announceColorSwatch(audioKey, fallbackText, lang) {
  if (!soundEnabled) {
    return Promise.resolve();
  }
  playSwatchPop();
  if (!ttsEnabled || typeof audioKey !== 'string' || !audioKey.trim()) {
    return Promise.resolve();
  }
  return speakKey(audioKey, fallbackText, lang).catch((error) => {
    console.warn('[KidNet Audio] Swatch announcement failed gracefully:', error);
  });
}

/**
 * Play a sequence of pre-generated local neural MP3 clips one after another
 * without overlap (used e.g. to speak Visual Math equations reusing existing
 * number clips 1–10 plus zero/plus/minus/equals). Cancels cleanly if another
 * narration or `stopSpeech()` is triggered mid-sequence.
 *
 * @param {Array<{ key: string, fallbackText: string }>} items
 * @param {'bg' | 'en'} lang
 * @returns {Promise<void>}
 */
export async function speakKeySequence(items, lang) {
  if (!soundEnabled || !ttsEnabled || !Array.isArray(items) || items.length === 0) {
    return;
  }
  const normalizedLang = lang === 'en' ? 'en' : 'bg';
  stopSpeech();
  const seq = speechSequenceId;
  const combinedFallback = items
    .map((item) => (item && typeof item.fallbackText === 'string' ? item.fallbackText.trim() : ''))
    .filter(Boolean)
    .join(' ');

  const manifest = await preloadAudioManifest();
  if (seq !== speechSequenceId || !soundEnabled || !ttsEnabled) {
    return;
  }

  if (!manifest || !manifest.clips || !manifest.clips[normalizedLang] || typeof globalThis.Audio !== 'function') {
    runNarrationFallback(combinedFallback, normalizedLang, seq);
    return;
  }

  const clipMap = manifest.clips[normalizedLang];
  const resolvedPaths = [];
  for (const item of items) {
    const relPath = item && typeof item.key === 'string' ? clipMap[item.key] : null;
    const isSafe =
      typeof relPath === 'string' &&
      relPath.startsWith('assets/audio/') &&
      relPath.endsWith('.mp3') &&
      !relPath.includes('..') &&
      !relPath.includes('://');
    if (!isSafe) {
      console.warn(
        `[KidNet Audio] Missing clip in sequence for "${normalizedLang}/${item ? item.key : 'unknown'}"; using fallback.`,
      );
      runNarrationFallback(combinedFallback, normalizedLang, seq);
      return;
    }
    resolvedPaths.push(relPath);
  }

  for (const clipRelPath of resolvedPaths) {
    if (seq !== speechSequenceId || !soundEnabled || !ttsEnabled) {
      return;
    }
    const ok = await new Promise((resolve) => {
      try {
        const audioEl = new globalThis.Audio(resolveAssetUrl(`./${clipRelPath}`));
        audioEl.preload = 'auto';
        audioEl.volume = getTtsPlaybackVolume(normalizedLang);
        activeAudioEl = audioEl;
        let settled = false;
        const finish = (success) => {
          if (settled) return;
          settled = true;
          audioEl.onended = null;
          audioEl.onerror = null;
          if (activeAudioEl === audioEl) {
            activeAudioEl = null;
          }
          resolve(success);
        };
        audioEl.onended = () => finish(true);
        audioEl.onerror = (event) => {
          console.warn(`[KidNet Audio] Sequence clip error for "${clipRelPath}":`, event);
          finish(false);
        };
        const playPromise = audioEl.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise.catch((error) => {
            if (error && error.name === 'AbortError') {
              finish(false);
              return;
            }
            console.warn(`[KidNet Audio] Sequence clip play() rejected for "${clipRelPath}":`, error);
            finish(false);
          });
        }
      } catch (error) {
        console.warn(`[KidNet Audio] Sequence clip creation failed for "${clipRelPath}":`, error);
        resolve(false);
      }
    });
    if (!ok) {
      if (seq === speechSequenceId && soundEnabled && ttsEnabled) {
        runNarrationFallback(combinedFallback, normalizedLang, seq);
      }
      return;
    }
  }
}

/**
 * Play a pre-generated local neural MP3 clip by logical `i18nKey` and return a
 * Promise that resolves ONLY when playback finishes (`ended`), falls back and
 * finishes, or is cancelled by `stopSpeech()` / `stopAllAudio()`.
 *
 * Used by Bedtime Stories Night Auto-Play so the next countdown starts strictly
 * after narration finishes, with zero stale callbacks on interruption.
 *
 * @param {string} i18nKey
 * @param {string} fallbackText
 * @param {'bg' | 'en'} lang
 * @param {{ silentFallbackChime?: boolean }} [options]
 * @returns {Promise<{ completed: boolean, cancelled: boolean, silent?: boolean, fallback?: boolean }>}
 */
export async function speakKeyAndWait(i18nKey, fallbackText, lang, options = {}) {
  if (!soundEnabled || !ttsEnabled) {
    return { completed: true, cancelled: false, silent: true };
  }
  const normalizedLang = lang === 'en' ? 'en' : 'bg';
  stopSpeech();
  const seq = speechSequenceId;

  const manifest = await preloadAudioManifest();
  if (seq !== speechSequenceId || !soundEnabled || !ttsEnabled) {
    return { completed: false, cancelled: true };
  }

  const clipRelPath =
    manifest &&
    manifest.clips &&
    manifest.clips[normalizedLang] &&
    typeof manifest.clips[normalizedLang][i18nKey] === 'string'
      ? manifest.clips[normalizedLang][i18nKey]
      : null;

  const isSafeLocalMp3 =
    typeof clipRelPath === 'string' &&
    clipRelPath.startsWith('assets/audio/') &&
    clipRelPath.endsWith('.mp3') &&
    !clipRelPath.includes('..') &&
    !clipRelPath.includes('://');

  const runWaitableFallback = () =>
    new Promise((resolve) => {
      if (seq !== speechSequenceId || !soundEnabled || !ttsEnabled) {
        resolve({ completed: false, cancelled: true });
        return;
      }
      if (
        !fallbackText ||
        typeof globalThis.speechSynthesis === 'undefined' ||
        typeof globalThis.SpeechSynthesisUtterance === 'undefined'
      ) {
        if (!options.silentFallbackChime) {
          playNarrationFallbackChime();
        }
        resolve({ completed: true, cancelled: false, fallback: true });
        return;
      }

      let settled = false;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        if (activeSpeechCancelResolver === onCancel) {
          activeSpeechCancelResolver = null;
        }
        resolve(result);
      };
      const onCancel = () => finish({ completed: false, cancelled: true });

      try {
        const synth = globalThis.speechSynthesis;
        const voices = synth.getVoices();
        const targetPrefix = normalizedLang === 'en' ? 'en' : 'bg';
        const matchedVoice = selectPreferredFemaleVoice(voices, targetPrefix);
        if (voices.length > 0 && !matchedVoice) {
          if (!options.silentFallbackChime) {
            playNarrationFallbackChime();
          }
          finish({ completed: true, cancelled: false, fallback: true });
          return;
        }
        const utterance = new SpeechSynthesisUtterance(fallbackText);
        utterance.lang = targetPrefix === 'en' ? 'en-US' : 'bg-BG';
        utterance.rate = 0.88;
        utterance.pitch = 1.04;
        utterance.volume = getTtsPlaybackVolume(targetPrefix);
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }
        activeSpeechCancelResolver = onCancel;
        utterance.onend = () => {
          finish(
            seq === speechSequenceId
              ? { completed: true, cancelled: false, fallback: true }
              : { completed: false, cancelled: true },
          );
        };
        utterance.onerror = () => {
          finish(
            seq === speechSequenceId
              ? { completed: true, cancelled: false, fallback: true }
              : { completed: false, cancelled: true },
          );
        };
        synth.speak(utterance);
      } catch (error) {
        console.warn('[KidNet Audio] Waitable speechSynthesis fallback failed:', error);
        finish({ completed: true, cancelled: false, fallback: true });
      }
    });

  if (!isSafeLocalMp3 || typeof globalThis.Audio !== 'function') {
    if (!isSafeLocalMp3) {
      console.warn(
        `[KidNet Audio] Missing or invalid manifest entry for "${normalizedLang}/${i18nKey}"; using waitable fallback.`,
      );
    }
    return runWaitableFallback();
  }

  return new Promise((resolve) => {
    let settled = false;
    let audioEl = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (activeSpeechCancelResolver === onCancel) {
        activeSpeechCancelResolver = null;
      }
      if (audioEl) {
        audioEl.onended = null;
        audioEl.onerror = null;
        if (activeAudioEl === audioEl) {
          activeAudioEl = null;
        }
      }
      resolve(result);
    };

    const onCancel = () => {
      finish({ completed: false, cancelled: true });
    };

    try {
      audioEl = new globalThis.Audio(resolveAssetUrl(`./${clipRelPath}`));
      audioEl.preload = 'auto';
      audioEl.volume = getTtsPlaybackVolume(normalizedLang);
      activeAudioEl = audioEl;
      activeSpeechCancelResolver = onCancel;

      const handleMediaFailure = (reason, err) => {
        if (settled) return;
        if (seq !== speechSequenceId) {
          finish({ completed: false, cancelled: true });
          return;
        }
        console.warn(
          `[KidNet Audio] Local clip playback failed (${reason}) for "${clipRelPath}"; using waitable fallback.`,
          err || '',
        );
        if (audioEl) {
          audioEl.onended = null;
          audioEl.onerror = null;
          if (activeAudioEl === audioEl) {
            activeAudioEl = null;
          }
        }
        if (activeSpeechCancelResolver === onCancel) {
          activeSpeechCancelResolver = null;
        }
        settled = true;
        void runWaitableFallback().then(resolve);
      };

      audioEl.onended = () => {
        finish(
          seq === speechSequenceId
            ? { completed: true, cancelled: false }
            : { completed: false, cancelled: true },
        );
      };

      audioEl.onerror = (event) => {
        handleMediaFailure('media-error', event);
      };

      const playPromise = audioEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((error) => {
          if (error && error.name === 'AbortError') {
            finish({ completed: false, cancelled: true });
            return;
          }
          handleMediaFailure('play-rejected', error);
        });
      }
    } catch (error) {
      console.warn(
        `[KidNet Audio] Failed to start waitable clip "${clipRelPath}"; using fallback.`,
        error,
      );
      if (activeSpeechCancelResolver === onCancel) {
        activeSpeechCancelResolver = null;
      }
      settled = true;
      void runWaitableFallback().then(resolve);
    }
  });
}

/**
 * Reset internal audio playback/manifest state for deterministic unit tests.
 */
export function _resetAudioForTests() {
  stopSpeech();
  soundEnabled = true;
  ttsEnabled = true;
  audioManifest = null;
  manifestLoadPromise = null;
  activeAudioEl = null;
  activeSpeechCancelResolver = null;
  speechSequenceId = 0;
  warnedMissingVoiceLang = new Set();
  audioCtx = null;
}
