/**
 * Unit & integration tests for Offline KidNet PR #20 (Bilingual TTS for
 * 16-Color Palette with Cancel-on-Tap & Audio Loudness Balance Audit):
 * - Palette TTS manifest & disk integrity:
 *   * Every color in `COLOR_PALETTE` (16) + `rainbow` maps to valid existing BG
 *     and EN audio clip IDs present in `assets/audio/manifest.json` and non-empty
 *     `.mp3` files on disk (798 clips total: 401 BG + 397 EN; 123 WebP untouched).
 *   * Reuses existing Color Lab clips (`orange`, `purple`, `pink`, `gray`) with
 *     zero duplicate MP3s.
 * - Cancel-on-tap / latest-tap-wins protection:
 *   * Rapid sequential color taps immediately pause/cancel prior `<audio>` clips
 *     without overlapping, throwing, queueing unbounded playback, or letting stale
 *     delayed play promises hijack the newest selection.
 * - Global mute & caregiver TTS toggle fail-closed enforcement:
 *   * No TTS or SFX triggered when `soundEnabled === false`.
 *   * No TTS triggered when `ttsEnabled === false` (while gentle tactile pop remains).
 * - Calibrated runtime audio loudness & gain balance:
 *   * All `AUDIO_BALANCE` constants and helper outputs stay strictly in `[0, 1]`.
 *   * Per-voice BG/EN gain compensation is applied to `<audio>.volume`.
 * - Activity wiring, SW `kidnet-offline-v21` parity & Range 206 preservation.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const AUDIO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
);
const PHOTO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
);

const {
  COLOR_PALETTE,
  SHARED_COLOR_PALETTE,
  RAINBOW_COLOR_ENTRY,
  PALETTE_COLOR_AUDIO_KEYS,
  getPaletteEntryById,
  getColorAudioSpec,
} = await import('../js/core/palette.js');

const {
  AUDIO_BALANCE,
  getTtsPlaybackVolume,
  getSfxGain,
  syncAudioPreferences,
  isSoundEnabled,
  isTtsEnabled,
  preloadAudioManifest,
  speakKey,
  announceColorSwatch,
  stopSpeech,
  _resetAudioForTests,
} = await import('../js/core/audio.js');

/**
 * Install deterministic mock `fetch`, `Audio`, `AudioContext`, and `speechSynthesis`
 * globals for testing cancel-on-tap, mute, and volume calibration purely in Node.
 */
function installMockAudioEnvironment({ deferPlay = false, rejectFirstPlayWith = null } = {}) {
  const prevFetch = globalThis.fetch;
  const prevAudio = globalThis.Audio;
  const prevAudioCtx = globalThis.AudioContext;
  const prevSpeechSynth = globalThis.speechSynthesis;

  const createdAudios = [];
  const oscillatorStarts = [];
  const speechCancels = [];
  const speechUtterances = [];
  const pendingPlayResolvers = [];

  globalThis.fetch = async (url) => {
    if (String(url).includes('assets/audio/manifest.json')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return AUDIO_MANIFEST;
        },
      };
    }
    throw new Error(`Unexpected fetch URL in PR #20 test: ${url}`);
  };

  globalThis.Audio = class MockAudio {
    constructor(src) {
      this.src = src;
      this.preload = '';
      this.volume = 1;
      this.currentTime = 0;
      this.paused = true;
      this.playCalls = 0;
      this.pauseCalls = 0;
      this.onended = null;
      this.onerror = null;
      createdAudios.push(this);
    }

    play() {
      this.playCalls += 1;
      this.paused = false;
      const idx = createdAudios.indexOf(this);
      if (rejectFirstPlayWith && idx === 0) {
        return Promise.reject(rejectFirstPlayWith);
      }
      if (deferPlay) {
        return new Promise((resolve, reject) => {
          pendingPlayResolvers.push({ audio: this, resolve, reject });
        });
      }
      return Promise.resolve();
    }

    pause() {
      this.pauseCalls += 1;
      this.paused = true;
    }
  };

  globalThis.AudioContext = class MockAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = {};
    }

    resume() {
      return Promise.resolve();
    }

    suspend() {
      this.state = 'suspended';
      return Promise.resolve();
    }

    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
        start(t) {
          oscillatorStarts.push({ t, osc });
        },
        stop() {},
      };
      return osc;
    }

    createGain() {
      const gains = [];
      return {
        gains,
        gain: {
          setValueAtTime(v) {
            gains.push(v);
          },
          linearRampToValueAtTime(v) {
            gains.push(v);
          },
          exponentialRampToValueAtTime(v) {
            gains.push(v);
          },
        },
        connect() {},
      };
    }
  };

  globalThis.speechSynthesis = {
    cancel() {
      speechCancels.push(Date.now());
    },
    getVoices() {
      return [];
    },
    speak(utt) {
      speechUtterances.push(utt);
    },
  };

  const restore = () => {
    _resetAudioForTests();
    globalThis.fetch = prevFetch;
    globalThis.Audio = prevAudio;
    globalThis.AudioContext = prevAudioCtx;
    globalThis.speechSynthesis = prevSpeechSynth;
  };

  return {
    createdAudios,
    oscillatorStarts,
    speechCancels,
    speechUtterances,
    pendingPlayResolvers,
    restore,
  };
}

/* ---------- 1. Palette + Rainbow BG/EN Manifest & Disk Coverage ---------- */

test('Every color in COLOR_PALETTE (16) + rainbow maps to valid BG & EN MP3 clips in manifest and on disk', () => {
  assert.equal(COLOR_PALETTE, SHARED_COLOR_PALETTE);
  assert.equal(COLOR_PALETTE.length, 16);
  assert.equal(RAINBOW_COLOR_ENTRY.id, 'rainbow');
  assert.equal(RAINBOW_COLOR_ENTRY.bg, 'Дъга');
  assert.equal(RAINBOW_COLOR_ENTRY.en, 'Rainbow');

  const allTargets = [...COLOR_PALETTE, RAINBOW_COLOR_ENTRY];
  assert.equal(allTargets.length, 17);
  assert.equal(Object.keys(PALETTE_COLOR_AUDIO_KEYS).length, 17);

  // Confirm zero duplicate MP3s for existing Color Lab colors
  assert.equal(PALETTE_COLOR_AUDIO_KEYS.orange, 'create.colorLab.colors.orange');
  assert.equal(PALETTE_COLOR_AUDIO_KEYS.purple, 'create.colorLab.colors.purple');
  assert.equal(PALETTE_COLOR_AUDIO_KEYS.pink, 'create.colorLab.colors.pink');
  assert.equal(PALETTE_COLOR_AUDIO_KEYS.gray, 'create.colorLab.colors.gray');

  const seenAudioKeys = new Set();
  for (const entry of allTargets) {
    assert.equal(getPaletteEntryById(entry.id), entry);

    const specBg = getColorAudioSpec(entry.id, 'bg');
    const specEn = getColorAudioSpec(entry.id, 'en');
    assert.ok(specBg, `Missing BG audio spec for "${entry.id}"`);
    assert.ok(specEn, `Missing EN audio spec for "${entry.id}"`);
    assert.equal(specBg.audioKey, specEn.audioKey);
    assert.equal(specBg.label, entry.bg);
    assert.equal(specEn.label, entry.en);
    assert.equal(seenAudioKeys.has(specBg.audioKey), false, `Duplicate audioKey: ${specBg.audioKey}`);
    seenAudioKeys.add(specBg.audioKey);

    // Hex lookup must also resolve cleanly for all 16 solid colors
    if (entry.hex) {
      const hexSpec = getColorAudioSpec(entry.hex.toLowerCase(), 'en');
      assert.deepEqual(hexSpec, specEn);
    }

    // Both BG and EN clips must exist in assets/audio/manifest.json and on disk (non-empty)
    for (const lang of ['bg', 'en']) {
      const relPath = AUDIO_MANIFEST.clips[lang][specBg.audioKey];
      assert.ok(
        typeof relPath === 'string' && relPath.startsWith(`assets/audio/${lang}/`) && relPath.endsWith('.mp3'),
        `Missing or invalid manifest path for ${lang}/${specBg.audioKey}: ${relPath}`,
      );
      const absPath = path.join(REPO_ROOT, relPath);
      assert.equal(fs.existsSync(absPath), true, `Missing MP3 file on disk: ${relPath}`);
      assert.ok(fs.statSync(absPath).size > 0, `Empty MP3 file on disk: ${relPath}`);
      assert.match(AUDIO_MANIFEST.hashes[lang][specBg.audioKey], /^[0-9a-f]{16}$/);
    }
  }

  // Fail-closed on unknown/malformed inputs
  assert.equal(getColorAudioSpec('nonexistent_color', 'bg'), null);
  assert.equal(getColorAudioSpec('#ZZZZZZ', 'en'), null);
  assert.equal(getColorAudioSpec(null, 'bg'), null);
});

/* ---------- 2. Cancel-on-Tap / Latest-Tap-Wins Rapid Tapping ---------- */

test('Rapid sequential color taps cancel prior playback immediately (latest-tap-wins) without throwing', async () => {
  const env = installMockAudioEnvironment({ deferPlay: false });
  try {
    _resetAudioForTests();
    await preloadAudioManifest();

    const sequence = ['red', 'orange', 'teal', 'light_green', 'rainbow', 'blue'];
    const promises = sequence.map((id) => {
      const spec = getColorAudioSpec(id, 'bg');
      return announceColorSwatch(spec.audioKey, spec.label, 'bg');
    });
    await Promise.all(promises);

    assert.equal(env.createdAudios.length, sequence.length);
    // Every earlier clip must have been cancelled/paused before the next started
    for (let i = 0; i < sequence.length - 1; i += 1) {
      assert.equal(
        env.createdAudios[i].pauseCalls >= 1,
        true,
        `Expected clip #${i} (${sequence[i]}) to be paused on subsequent tap`,
      );
      assert.equal(env.createdAudios[i].paused, true);
      assert.equal(env.createdAudios[i].currentTime, 0);
    }

    // Strictly the final tap remains active and playing
    const lastAudio = env.createdAudios[env.createdAudios.length - 1];
    assert.equal(lastAudio.paused, false);
    assert.equal(lastAudio.pauseCalls, 0);
    assert.match(lastAudio.src, /create\.palette\.colors\.blue\.mp3$/);
    assert.equal(lastAudio.volume, getTtsPlaybackVolume('bg'));
  } finally {
    env.restore();
  }
});

test('Delayed play() resolution or AbortError from a cancelled earlier tap never hijacks the latest tap', async () => {
  const env = installMockAudioEnvironment({ deferPlay: true });
  try {
    _resetAudioForTests();
    await preloadAudioManifest();

    const firstSpec = getColorAudioSpec('red', 'en');
    const secondSpec = getColorAudioSpec('teal', 'en');

    const p1 = announceColorSwatch(firstSpec.audioKey, firstSpec.label, 'en');
    const p2 = announceColorSwatch(secondSpec.audioKey, secondSpec.label, 'en');

    assert.equal(env.createdAudios.length, 2);
    const [firstAudio, secondAudio] = env.createdAudios;
    assert.equal(firstAudio.paused, true);
    assert.equal(secondAudio.paused, false);

    // Simulate the earlier clip's play() resolving late AND rejecting with AbortError
    const abortErr = Object.assign(new Error('The play() request was interrupted'), {
      name: 'AbortError',
    });
    env.pendingPlayResolvers[0].reject(abortErr);
    env.pendingPlayResolvers[1].resolve();

    await Promise.all([p1, p2]);

    // Latest tap stays cleanly playing; zero fallback utterances leaked from cancelled tap 1
    assert.equal(secondAudio.paused, false);
    assert.equal(secondAudio.volume, getTtsPlaybackVolume('en'));
    assert.equal(env.speechUtterances.length, 0);

    // Calling stopSpeech() silences the active clip cleanly
    stopSpeech();
    assert.equal(secondAudio.paused, true);
  } finally {
    env.restore();
  }
});

/* ---------- 3. Global Mute & Caregiver Sound Settings (Fail-Closed) ---------- */

test('Global mute and Caregiver TTS settings are respected fail-closed on color taps', async () => {
  const env = installMockAudioEnvironment({ deferPlay: false });
  try {
    _resetAudioForTests();
    await preloadAudioManifest();

    const tealBg = getColorAudioSpec('teal', 'bg');

    // Case A: Global sound muted -> zero Audio clips, zero Web Audio pops, zero speechSynthesis
    syncAudioPreferences({ soundEnabled: false, ttsEnabled: true });
    assert.equal(isSoundEnabled(), false);
    assert.equal(isTtsEnabled(), true);
    await announceColorSwatch(tealBg.audioKey, tealBg.label, 'bg');
    assert.equal(env.createdAudios.length, 0);
    assert.equal(env.oscillatorStarts.length, 0);
    assert.equal(env.speechUtterances.length, 0);

    // Case B: Sound ON, TTS OFF -> subtle tactile pop only, zero TTS clips
    syncAudioPreferences({ soundEnabled: true, ttsEnabled: false });
    assert.equal(isSoundEnabled(), true);
    assert.equal(isTtsEnabled(), false);
    await announceColorSwatch(tealBg.audioKey, tealBg.label, 'bg');
    assert.equal(env.createdAudios.length, 0);
    assert.equal(env.oscillatorStarts.length, 1);
    assert.equal(env.speechUtterances.length, 0);

    // Case C: Both ON -> tactile pop + calibrated TTS clip; muting mid-play cancels immediately
    syncAudioPreferences({ soundEnabled: true, ttsEnabled: true });
    await announceColorSwatch(tealBg.audioKey, tealBg.label, 'bg');
    assert.equal(env.createdAudios.length, 1);
    assert.equal(env.createdAudios[0].paused, false);
    syncAudioPreferences({ soundEnabled: false, ttsEnabled: true });
    assert.equal(env.createdAudios[0].paused, true);
  } finally {
    env.restore();
  }
});

/* ---------- 4. Audio Gain & Loudness Balance Constants ---------- */

test('AUDIO_BALANCE constants and runtime gain helpers stay strictly bounded in [0, 1]', () => {
  assert.equal(Object.isFrozen(AUDIO_BALANCE), true);
  assert.equal(Object.isFrozen(AUDIO_BALANCE.ttsVoiceGain), true);

  const valuesToCheck = [
    AUDIO_BALANCE.ttsMasterVolume,
    AUDIO_BALANCE.ttsVoiceGain.bg,
    AUDIO_BALANCE.ttsVoiceGain.en,
    AUDIO_BALANCE.sfxMasterGain,
    AUDIO_BALANCE.swatchPopGainScale,
  ];
  for (const val of valuesToCheck) {
    assert.equal(typeof val, 'number');
    assert.equal(Number.isFinite(val), true);
    assert.ok(val >= 0 && val <= 1, `Gain constant out of [0, 1]: ${val}`);
  }

  // Per-voice compensation: BG KalinaNeural is gently attenuated relative to quieter EN AnaNeural
  const bgVol = getTtsPlaybackVolume('bg');
  const enVol = getTtsPlaybackVolume('en');
  assert.ok(bgVol > 0 && bgVol <= 1);
  assert.ok(enVol > 0 && enVol <= 1);
  assert.ok(bgVol < enVol, `Expected BG volume (${bgVol}) < EN volume (${enVol}) to equalize voices`);

  // Unknown language fails closed to BG calibration
  assert.equal(getTtsPlaybackVolume('unknown'), bgVol);

  // SFX gain scaling stays strictly bounded in [0, 1] and sits calmly below raw input
  assert.ok(getSfxGain(0.14) > 0 && getSfxGain(0.14) < 0.14);
  assert.equal(getSfxGain(-5), 0);
  assert.ok(getSfxGain(99) <= 1);
  assert.ok(getSfxGain(Number.NaN) >= 0 && getSfxGain(Number.NaN) <= 1);
});

/* ---------- 5. Activity Wiring, SW v21 Parity & Exact Media Counts ---------- */

test('All 4 color activities wire cancel-on-tap swatch TTS, SW v21 matches disk, and exact media counts hold', () => {
  const activityFiles = [
    'js/modules/coloring.js',
    'js/modules/create.js',
    'js/modules/tracing.js',
    'js/modules/connect_dots.js',
  ];
  for (const rel of activityFiles) {
    const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf-8');
    assert.match(src, /announceColorSwatch/, `${rel} must invoke announceColorSwatch`);
    assert.match(src, /getColorAudioSpec/, `${rel} must resolve palette color audio specs`);
  }

  // Free Sketchpad `#btn-rainbow` specifically announces RAINBOW_COLOR_ENTRY
  const createSrc = fs.readFileSync(path.join(REPO_ROOT, 'js', 'modules', 'create.js'), 'utf-8');
  assert.match(createSrc, /RAINBOW_COLOR_ENTRY/);

  // Service Worker v21+ precache parity & Range 206 preservation
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch, 'sw.js must define kidnet-offline-vN');
  assert.ok(Number(cacheMatch[1]) >= 21, `Expected SW cache >= v21, got v${cacheMatch[1]}`);
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v\d+/);

  // Updated MP3 count includes PR #20 baseline (798: 401 BG + 397 EN) plus any incremental PR #22+ clips, and 123 WebP photos
  const bgCount = Object.keys(AUDIO_MANIFEST.clips.bg).length;
  const enCount = Object.keys(AUDIO_MANIFEST.clips.en).length;
  assert.ok(bgCount >= 401, `Expected >= 401 BG clips, got ${bgCount}`);
  assert.ok(enCount >= 397, `Expected >= 397 EN clips, got ${enCount}`);
  assert.ok(bgCount + enCount >= 798, `Expected >= 798 total clips, got ${bgCount + enCount}`);
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);
});
