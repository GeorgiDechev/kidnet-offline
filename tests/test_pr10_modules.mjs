/**
 * Unit & integration tests for PR #10 (Wave 2: Music & Preschool Leap):
 * 1. Music Studio (8 ascending C4-C5 notes, 4 built-in kids' melodies, guided step
 *    validation, Rhythm Memory generator, strict input lock, fail-closed synth)
 * 2. Visual Math up to 10 (strict bounds a+b<=10 / a-b>=0, 4 unique options in
 *    [0..10] containing answer, rotating inline SVG themes, audio key mapping)
 * 3. Word Builder BG/EN (>=16 BG & >=16 EN words mapped to real existing WebP photos,
 *    existing MP3 clips & valid alphabet letters, guaranteed non-identity shuffle,
 *    Easy & Medium placement/removal/hint/completion checks)
 * 4. Service Worker v11 precache manifest parity against files on disk, Range 206
 *    preservation, PR #10 audio clips, and Sticker Album reward integration
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

/** Minimal spec-compliant in-memory localStorage mock for Node tests. */
function installMockLocalStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(String(key), String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  return store;
}

installMockLocalStorage();

const {
  MUSIC_NOTES,
  MUSIC_INSTRUMENTS,
  MUSIC_MELODIES,
  RHYTHM_LEVEL_LENGTHS,
  RHYTHM_STAR_TARGET,
  createMelodyGuideState,
  stepMelodyGuide,
  generateRhythmSequence,
  createRhythmState,
  setRhythmDemoPlaying,
  submitRhythmNote,
  createStudioSynth,
} = await import('../js/modules/music_studio.js');

const {
  MATH_ROUND_LENGTH,
  MATH_MODES,
  MATH_THEMES,
  MATH_THEME_SVGS,
  getNumberAudioKey,
  generateMathOptions,
  createMathTask,
  checkMathAnswer,
} = await import('../js/modules/visual_math.js');

const {
  WORD_ROUND_LENGTH,
  WORD_DIFFICULTIES,
  WORD_BANK,
  getWordBank,
  getLetterAudioEntry,
  shuffleDifferent,
  createWordTask,
  placeLetterTile,
  removeSlotLetter,
  getHintTarget,
  isWordCompleteAndCorrect,
} = await import('../js/modules/word_builder.js');

const { getAlphabetData } = await import('../js/modules/alphabet.js');
const { resolvePhotoRelPath } = await import('../js/core/media.js');

const {
  initState,
  getState,
  awardActivityStar,
  resetStickerAlbum,
} = await import('../js/core/state.js');

/* ---------- 1. Music Studio Tests ---------- */

test('Music Studio: 8 C4-C5 notes have strictly ascending frequencies and valid built-in melodies', () => {
  assert.equal(MUSIC_NOTES.length, 8);
  assert.deepEqual(MUSIC_INSTRUMENTS, ['xylophone', 'piano']);
  assert.equal(MUSIC_NOTES[0].noteId, 'C4');
  assert.equal(MUSIC_NOTES[7].noteId, 'C5');
  assert.ok(Math.abs(MUSIC_NOTES[0].freq - 261.63) < 0.1);
  assert.ok(Math.abs(MUSIC_NOTES[7].freq - 523.25) < 0.1);

  for (let i = 0; i < MUSIC_NOTES.length; i += 1) {
    assert.equal(MUSIC_NOTES[i].index, i);
    assert.ok(Number.isFinite(MUSIC_NOTES[i].freq) && MUSIC_NOTES[i].freq > 0);
    if (i > 0) {
      assert.ok(
        MUSIC_NOTES[i].freq > MUSIC_NOTES[i - 1].freq,
        `Frequency must increase strictly from index ${i - 1} to ${i}`,
      );
    }
  }

  assert.equal(MUSIC_MELODIES.length, 4);
  for (const mel of MUSIC_MELODIES) {
    assert.ok(Array.isArray(mel.notes) && mel.notes.length >= 8);
    for (const noteIdx of mel.notes) {
      assert.ok(
        Number.isInteger(noteIdx) && noteIdx >= 0 && noteIdx <= 7,
        `Melody ${mel.id} contains out-of-range note index ${noteIdx}`,
      );
    }

    // Guided step-through accepts only the expected note and completes on final note.
    let guide = createMelodyGuideState(mel.id);
    for (let step = 0; step < mel.notes.length; step += 1) {
      const expected = mel.notes[step];
      const wrong = (expected + 1) % 8;
      const badRes = stepMelodyGuide(guide, wrong);
      assert.equal(badRes.accepted, false);
      assert.equal(badRes.state.stepIndex, step);

      const okRes = stepMelodyGuide(guide, expected);
      assert.equal(okRes.accepted, true);
      assert.equal(okRes.completedNow, step === mel.notes.length - 1);
      guide = okRes.state;
    }
    assert.equal(guide.completed, true);
  }
});

test('Music Studio: Rhythm Memory generator, strict demo lock, mismatch reset, and 3-level star award', () => {
  assert.deepEqual(RHYTHM_LEVEL_LENGTHS, [2, 3, 4, 5]);
  assert.equal(RHYTHM_STAR_TARGET, 3);

  for (const len of RHYTHM_LEVEL_LENGTHS) {
    for (let seed = 1; seed <= 25; seed += 1) {
      const seq = generateRhythmSequence(len, seed * 313);
      assert.equal(seq.length, len);
      for (let i = 0; i < seq.length; i += 1) {
        assert.ok(Number.isInteger(seq[i]) && seq[i] >= 0 && seq[i] <= 7);
        if (i >= 2) {
          assert.ok(
            !(seq[i] === seq[i - 1] && seq[i] === seq[i - 2]),
            'Sequence must not repeat the same note 3 times in a row',
          );
        }
      }
    }
  }

  // Test full progression across levels 0 -> 1 -> 2 (star awarded on 3rd) -> 3 (all_clear)
  let successful = 0;
  let starAwarded = false;

  for (let levelIdx = 0; levelIdx < RHYTHM_LEVEL_LENGTHS.length; levelIdx += 1) {
    let rState = createRhythmState(levelIdx, 700 + levelIdx * 19, successful, starAwarded);
    assert.equal(rState.sequence.length, RHYTHM_LEVEL_LENGTHS[levelIdx]);
    assert.equal(rState.isDemoPlaying, true);

    // Taps while demo is playing MUST be strictly locked out.
    const lockedRes = submitRhythmNote(rState, rState.sequence[0]);
    assert.equal(lockedRes.outcome, 'locked');

    // Unlock after demo finishes
    rState = setRhythmDemoPlaying(rState, false);
    assert.equal(rState.isDemoPlaying, false);
    assert.equal(rState.status, 'input');

    // Wrong note triggers 'wrong' and resets inputIndex to 0
    const wrongNote = (rState.sequence[0] + 1) % 8;
    const wrongRes = submitRhythmNote(rState, wrongNote);
    assert.equal(wrongRes.outcome, 'wrong');
    assert.equal(wrongRes.state.inputIndex, 0);

    // Replay demo and solve cleanly
    rState = setRhythmDemoPlaying(wrongRes.state, false);
    for (let i = 0; i < rState.sequence.length; i += 1) {
      const res = submitRhythmNote(rState, rState.sequence[i]);
      rState = res.state;
      if (i < rState.sequence.length - 1) {
        assert.equal(res.outcome, 'step');
        assert.equal(res.awardStar, false);
      } else {
        if (levelIdx === 2) {
          assert.equal(res.outcome, 'series_win');
          assert.equal(res.awardStar, true);
        } else if (levelIdx === 3) {
          assert.equal(res.outcome, 'all_clear');
          assert.equal(res.awardStar, false);
        } else {
          assert.equal(res.outcome, 'level_clear');
          assert.equal(res.awardStar, false);
        }
      }
    }
    successful = rState.successfulLevels;
    starAwarded = rState.starAwarded;
  }

  assert.equal(successful, 4);
  assert.equal(starAwarded, true);

  // Fail-closed synth without Web AudioContext in Node environment
  const synth = createStudioSynth();
  assert.equal(synth.playNote(0, 'xylophone'), false);
  assert.equal(synth.playNote(0, 'piano'), false);
  synth.dispose();
});

/* ---------- 2. Visual Math up to 10 Tests ---------- */

test('Visual Math: deterministic bounds (a+b <= 10, a-b >= 0) and 4 unique options in [0..10]', () => {
  assert.equal(MATH_ROUND_LENGTH, 5);
  assert.deepEqual(MATH_MODES, ['add', 'sub']);
  assert.equal(MATH_THEMES.length, 5);
  for (const theme of MATH_THEMES) {
    assert.ok(typeof MATH_THEME_SVGS[theme] === 'string' && MATH_THEME_SVGS[theme].includes('<svg'));
  }

  assert.equal(getNumberAudioKey(0), 'learn.visualMath.zero');
  assert.equal(getNumberAudioKey(1), 'learn.counting.numbers.1');
  assert.equal(getNumberAudioKey(10), 'learn.counting.numbers.10');

  for (let seed = 1; seed <= 80; seed += 1) {
    const addTask = createMathTask('add', seed * 997, seed);
    assert.equal(addTask.mode, 'add');
    assert.equal(addTask.operator, '+');
    assert.ok(addTask.a >= 1 && addTask.b >= 1);
    assert.ok(addTask.a + addTask.b <= 10);
    assert.equal(addTask.answer, addTask.a + addTask.b);
    assert.equal(addTask.options.length, 4);
    assert.equal(new Set(addTask.options).size, 4);
    assert.ok(addTask.options.includes(addTask.answer));
    for (const opt of addTask.options) {
      assert.ok(Number.isInteger(opt) && opt >= 0 && opt <= 10);
      assert.equal(checkMathAnswer(addTask, opt), opt === addTask.answer);
    }
    assert.equal(addTask.equationKeys.length, 4);

    const subTask = createMathTask('sub', seed * 1301, seed);
    assert.equal(subTask.mode, 'sub');
    assert.equal(subTask.operator, '−');
    assert.ok(subTask.a >= 1 && subTask.a <= 10);
    assert.ok(subTask.b >= 1 && subTask.b <= subTask.a);
    assert.ok(subTask.a - subTask.b >= 0);
    assert.equal(subTask.answer, subTask.a - subTask.b);
    assert.equal(subTask.options.length, 4);
    assert.equal(new Set(subTask.options).size, 4);
    assert.ok(subTask.options.includes(subTask.answer));
    for (const opt of subTask.options) {
      assert.ok(Number.isInteger(opt) && opt >= 0 && opt <= 10);
      assert.equal(checkMathAnswer(subTask, opt), opt === subTask.answer);
    }
    assert.equal(subTask.equationKeys.length, 4);
  }

  // Edge values 0 and 10 always yield 4 unique options in [0..10]
  for (const edgeAns of [0, 1, 5, 10]) {
    const opts = generateMathOptions(edgeAns, 42 + edgeAns);
    assert.equal(opts.length, 4);
    assert.equal(new Set(opts).size, 4);
    assert.ok(opts.includes(edgeAns));
    assert.ok(opts.every((n) => Number.isInteger(n) && n >= 0 && n <= 10));
  }
});

/* ---------- 3. Word Builder BG/EN Tests ---------- */

test('Word Builder: >=16 BG and >=16 EN words map to real WebP photos, existing MP3s, and valid alphabet letters', () => {
  assert.equal(WORD_ROUND_LENGTH, 5);
  assert.deepEqual(WORD_DIFFICULTIES, ['easy', 'medium']);

  const photoManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
  );
  const audioManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
  );

  for (const lang of ['bg', 'en']) {
    const bank = getWordBank(lang);
    assert.ok(bank.length >= 16, `Expected >= 16 words for ${lang}, got ${bank.length}`);
    assert.equal(new Set(bank.map((w) => w.word)).size, bank.length, `Duplicate words in ${lang}`);

    const alphaSet = new Set(getAlphabetData(lang).map((entry) => entry.letter));

    for (const item of bank) {
      const chars = Array.from(item.word);
      assert.ok(
        chars.length >= 3 && chars.length <= 5,
        `Word "${item.word}" (${lang}) must be 3-5 letters`,
      );
      assert.equal(item.word, item.word.toUpperCase());

      // Every photoKey must exist in manifest.json and on disk as a real WebP file
      assert.ok(photoManifest.photos[item.photoKey], `Missing photo manifest key: ${item.photoKey}`);
      const relPhoto = resolvePhotoRelPath(item.photoKey);
      assert.ok(relPhoto && relPhoto.endsWith('.webp'));
      const absPhoto = path.join(REPO_ROOT, relPhoto);
      assert.equal(fs.existsSync(absPhoto), true, `Missing WebP on disk: ${relPhoto}`);

      // Every word must reuse an existing MP3 clip in assets/audio/manifest.json
      const wordAudioRel = audioManifest.clips[lang][item.audioKey];
      assert.ok(wordAudioRel && wordAudioRel.endsWith('.mp3'), `Missing word audio ${lang}/${item.audioKey}`);
      assert.equal(fs.existsSync(path.join(REPO_ROOT, wordAudioRel)), true);

      // Every letter of the word must exist in that language's alphabet with an existing MP3 clip
      for (const ch of chars) {
        assert.ok(alphaSet.has(ch), `Letter "${ch}" of "${item.word}" missing in ${lang} alphabet`);
        const letterEntry = getLetterAudioEntry(lang, ch);
        assert.ok(letterEntry, `No alphabet audio entry for "${ch}" (${lang})`);
        const letterClipRel = audioManifest.clips[lang][letterEntry.audioKey];
        assert.ok(letterClipRel && fs.existsSync(path.join(REPO_ROOT, letterClipRel)));
      }
    }
  }
});

test('Word Builder: guaranteed non-identity shuffle, Easy/Medium placement, removal, hint, and completion', () => {
  for (const lang of ['bg', 'en']) {
    const bank = WORD_BANK[lang];
    for (let idx = 0; idx < bank.length; idx += 1) {
      const letters = Array.from(bank[idx].word);
      const shuffled = shuffleDifferent(letters, 100 + idx * 17);
      assert.equal(shuffled.length, letters.length);
      assert.notEqual(shuffled.join(''), bank[idx].word, `Shuffle matched original for ${bank[idx].word}`);
      assert.deepEqual(shuffled.slice().sort(), letters.slice().sort());
    }
  }

  // Easy mode flow: 1 empty slot, 4 unique choices, wrong choice rejected gently, right choice solves
  let easyTask = createWordTask('bg', 'easy', 0, 123);
  assert.equal(easyTask.slots.filter((s) => s.letter === null).length, 1);
  assert.equal(easyTask.tiles.length, 4);
  assert.equal(new Set(easyTask.tiles.map((t) => t.letter)).size, 4);
  assert.equal(isWordCompleteAndCorrect(easyTask), false);

  const easyHint = getHintTarget(easyTask);
  assert.ok(easyHint.tileId);
  const wrongEasyTile = easyTask.tiles.find((t) => t.tileId !== easyHint.tileId);
  const wrongRes = placeLetterTile(easyTask, wrongEasyTile.tileId);
  assert.equal(wrongRes.outcome, 'wrong_easy');
  assert.equal(wrongRes.accepted, false);
  easyTask = wrongRes.state;

  const rightRes = placeLetterTile(easyTask, easyHint.tileId);
  assert.equal(rightRes.outcome, 'correct');
  assert.equal(rightRes.state.solved, true);
  assert.equal(isWordCompleteAndCorrect(rightRes.state), true);

  // Medium mode flow: all slots empty, scrambled tiles, tap-to-place, tap-to-remove, hint, and solve
  let medTask = createWordTask('en', 'medium', 7, 555); // LION
  assert.equal(medTask.word, 'LION');
  assert.equal(medTask.slots.every((s) => s.letter === null), true);
  assert.notEqual(medTask.tiles.map((t) => t.letter).join(''), 'LION');

  // Place first tile then remove it cleanly
  const firstTile = medTask.tiles[0];
  const p1 = placeLetterTile(medTask, firstTile.tileId);
  assert.equal(p1.accepted, true);
  assert.equal(p1.state.slots[0].letter, firstTile.letter);
  const rm1 = removeSlotLetter(p1.state, 0);
  assert.equal(rm1.removed, true);
  assert.equal(rm1.state.slots[0].letter, null);
  medTask = rm1.state;

  // Use getHintTarget step by step to assemble the full word accurately
  for (let step = 0; step < medTask.word.length; step += 1) {
    const hint = getHintTarget(medTask);
    assert.ok(hint.tileId);
    const placed = placeLetterTile(medTask, hint.tileId);
    medTask = placed.state;
    if (step === medTask.word.length - 1) {
      assert.equal(placed.outcome, 'correct');
      assert.equal(medTask.solved, true);
    } else {
      assert.equal(placed.outcome, 'placed');
    }
  }
  assert.equal(isWordCompleteAndCorrect(medTask), true);
});

/* ---------- 4. SW v11 Precache Manifest, Audio Clips & Rewards Integration Tests ---------- */

test('SW v11 precache manifest matches disk, preserves Range 206, covers PR #10 clips & integrates Sticker Album', async () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 11, 'Expected SW cache version >= v11');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 45);

  for (const required of [
    './js/modules/music_studio.js',
    './js/modules/visual_math.js',
    './js/modules/word_builder.js',
    './js/core/sw_range.js',
    './assets/audio/manifest.json',
    './assets/photos/manifest.json',
  ]) {
    assert.ok(entries.includes(required), `Missing ${required} in sw.js PRECACHE_ASSETS`);
  }

  for (const rel of entries) {
    assert.ok(rel.startsWith('./'), `SW asset must be subpath-safe: ${rel}`);
    if (rel === './') continue;
    const diskPath = path.join(REPO_ROOT, rel.slice(2));
    assert.equal(fs.existsSync(diskPath), true, `Missing SW precache asset on disk: ${rel}`);
  }

  const moduleFiles = fs
    .readdirSync(path.join(REPO_ROOT, 'js', 'modules'))
    .filter((f) => f.endsWith('.js'));
  for (const file of moduleFiles) {
    assert.ok(
      entries.includes(`./js/modules/${file}`),
      `Module js/modules/${file} is missing from sw.js PRECACHE_ASSETS`,
    );
  }

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v\d+/);

  const audioManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
  );
  const pr10AudioKeys = [
    'create.musicStudio.prompt',
    'create.musicStudio.rhythmPrompt',
    'create.musicStudio.win',
    'learn.visualMath.prompt',
    'learn.visualMath.zero',
    'learn.visualMath.plus',
    'learn.visualMath.minus',
    'learn.visualMath.equals',
    'learn.visualMath.roundWin',
    'learn.wordBuilder.prompt',
    'learn.wordBuilder.roundWin',
  ];

  for (const lang of ['bg', 'en']) {
    for (const key of pr10AudioKeys) {
      const clipRel = audioManifest.clips[lang][key];
      assert.ok(
        typeof clipRel === 'string' && clipRel.endsWith('.mp3'),
        `Missing PR #10 audio manifest clip ${lang}/${key}`,
      );
      const clipPath = path.join(REPO_ROOT, clipRel);
      assert.equal(fs.existsSync(clipPath), true, `Missing PR #10 MP3 on disk: ${clipRel}`);
      assert.ok(fs.statSync(clipPath).size > 0, `Empty PR #10 MP3: ${clipRel}`);
    }
  }

  // Verify Sticker Album rewards integrate cleanly with PR #10 modules and Caregiver reset
  globalThis.localStorage.clear();
  await initState();
  awardActivityStar('music_studio', 1);
  const afterMath = awardActivityStar('visual_math', 1);
  assert.equal(afterMath.totalStars, 2);
  assert.equal(afterMath.unlockedStickerIds.length, 1);
  const afterWords = awardActivityStar('word_builder', 2);
  assert.equal(afterWords.totalStars, 4);
  assert.equal(afterWords.unlockedStickerIds.length, 2);
  resetStickerAlbum();
  assert.equal(getState().rewards.totalStars, 0);
});
