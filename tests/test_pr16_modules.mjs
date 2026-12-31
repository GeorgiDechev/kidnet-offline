/**
 * Unit & integration tests for Offline KidNet PR #16 (Wave 4 FINAL:
 * Phonics & Syllable Train BG/EN + Pre-Coding "Robot Explorer"):
 * - Module A (`js/modules/phonics_syllables.js`):
 *   * Every BG/EN entry in Initial Sound & Syllable Train catalogs maps to a
 *     real WebP photo (`media.js` + `assets/photos/manifest.json`) and a valid
 *     existing audio clip (`assets/audio/manifest.json`).
 *   * Initial Sound question generator guarantees strictly 1 correct answer
 *     and distractors with strictly DIFFERENT initial letters.
 *   * Every 2-syllable word (15 BG / 13 EN) has strictly 2 non-empty syllables
 *     whose concatenation equals the target word (case-insensitive), validates
 *     wagon placement/removal cleanly, and activates scaffolding after 2 errors.
 * - Module B (`js/modules/robot_coder.js`):
 *   * All 12 levels have valid grid bounds (4×4 / 5×5) and valid obstacle-free
 *     start & goal cells.
 *   * Full BFS verification of all 12 levels: every level has a valid shortest
 *     path of length `<= maxCommands`, and executing it reaches the goal.
 *   * Simulator detects exact wall & obstacle collisions with exact
 *     `failedStepIndex`, preserves the program tape after error, and returns
 *     valid BFS hints (next arrow direction).
 * - System Integration:
 *   * `age_filter.js`, `daily_mission.js` (24 activities), `kid_home.js`
 *     (pinnable), `scaffolding.js` (mastery tracking & badges), `SW v17`
 *     precache manifest vs disk (123 WebP + all MP3 clips), Range 206, and
 *     media budget <= 31.5 MiB.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

/** Minimal in-memory localStorage mock for pure Node tests. */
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

import bgDict from '../js/i18n/bg.js';
import enDict from '../js/i18n/en.js';

const {
  PHONICS_ROUND_LENGTH,
  PHONICS_MODES,
  SYLLABLE_AUDIO_KEYS,
  PHONICS_INITIAL_CATALOG,
  SYLLABLE_TRAIN_WORDS,
  getPhonicsAgeDefaults,
  getInitialPhonicsCatalog,
  getSyllableTrainWords,
  getSyllableAudioKey,
  getInitialLetterAudioEntry,
  generateInitialSoundQuestion,
  createSyllableTrainTask,
  placeSyllableTile,
  removeWagonSyllable,
  clearTrainWagons,
  getNextSyllableHint,
  getSyllableDistractorIndices,
} = await import('../js/modules/phonics_syllables.js');

const {
  ROBOT_DIRECTIONS,
  ROBOT_LEVELS,
  ROBOT_LEVELS_PER_STAR,
  getRobotLevelById,
  isValidRobotLevel,
  findShortestPathBFS,
  simulateRobotProgram,
  computeRobotHint,
} = await import('../js/modules/robot_coder.js');

const { resolvePhotoRelPath } = await import('../js/core/media.js');
const { createQuestionScaffold, SCAFFOLD_MODULE_IDS } = await import('../js/core/scaffolding.js');
const {
  MODULE_AGE_BANDS,
  isSubtabAllowedForAge,
  isSubtabRecommendedForAge,
  isActivityAllowedForAge,
} = await import('../js/core/age_filter.js');
const {
  DAILY_MISSION_CATALOG,
  isValidActivityId,
  getDailyMissionActivities,
} = await import('../js/core/daily_mission.js');
const {
  KID_HOME_ACTIVITY_CATALOG,
  isValidPinnableActivityId,
  normalizePinnedActivities,
} = await import('../js/core/kid_home.js');
const { buildCaregiverStats } = await import('../js/core/backup.js');
const {
  initState,
  getState,
  awardActivityStar,
  recordModuleMastery,
  getModuleMastery,
} = await import('../js/core/state.js');

const PHOTO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
);
const AUDIO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
);

/* ---------- 1. Module A: Phonics & Syllable Train BG/EN ---------- */

test('Phonics Initial Sound: every BG/EN catalog entry maps to real WebP photo, word MP3 & letter MP3', () => {
  assert.equal(PHONICS_ROUND_LENGTH, 5);
  assert.deepEqual(PHONICS_MODES, ['initial', 'syllables']);

  for (const lang of ['bg', 'en']) {
    const catalog = getInitialPhonicsCatalog(lang);
    assert.ok(catalog.length >= 30, `Expected rich initial-sound catalog for ${lang}`);

    for (const entry of catalog) {
      // Real WebP photo in media.js and assets/photos/manifest.json
      const relPhoto = resolvePhotoRelPath(entry.photoKey);
      assert.ok(relPhoto, `Could not resolve photoKey ${entry.photoKey}`);
      assert.ok(
        Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, entry.photoKey),
        `Missing photo manifest entry for ${entry.photoKey}`,
      );
      assert.equal(fs.existsSync(path.join(REPO_ROOT, relPhoto)), true, `Missing WebP: ${relPhoto}`);

      // Existing word MP3 clip
      const wordClipRel = AUDIO_MANIFEST.clips[lang][entry.audioKey];
      assert.ok(
        typeof wordClipRel === 'string' && wordClipRel.endsWith('.mp3'),
        `Missing word audio clip ${lang}/${entry.audioKey}`,
      );
      assert.equal(fs.existsSync(path.join(REPO_ROOT, wordClipRel)), true);

      // Existing Alphabet letter MP3 clip for initialLetter
      const firstChar = Array.from(entry.word)[0].toUpperCase();
      assert.equal(entry.initialLetter, firstChar, `Mismatch initialLetter for ${entry.word}`);
      const letterEntry = getInitialLetterAudioEntry(lang, entry.initialLetter);
      assert.ok(letterEntry, `Missing alphabet entry for ${lang}/${entry.initialLetter}`);
      const letterClipRel = AUDIO_MANIFEST.clips[lang][letterEntry.audioKey];
      assert.ok(
        typeof letterClipRel === 'string' && letterClipRel.endsWith('.mp3'),
        `Missing letter clip ${lang}/${letterEntry.audioKey}`,
      );
      assert.equal(fs.existsSync(path.join(REPO_ROOT, letterClipRel)), true);
    }
  }
});

test('Phonics Initial Sound: generator guarantees strictly 1 correct card and distractors with different initial letters', () => {
  for (const lang of ['bg', 'en']) {
    const catalog = getInitialPhonicsCatalog(lang);
    for (const choiceCount of [3, 4]) {
      for (let i = 0; i < catalog.length; i += 1) {
        const q = generateInitialSoundQuestion(lang, {
          targetIndex: i,
          choiceCount,
          seed: 1000 + i * 37 + choiceCount,
        });
        assert.equal(q.options.length, choiceCount);
        assert.ok(q.correctIndex >= 0 && q.correctIndex < choiceCount);
        assert.equal(q.options[q.correctIndex].id, q.target.id);

        // Strictly 1 option starts with targetLetter; all distractors have different initial letters
        const matchingCount = q.options.filter(
          (opt) => opt.initialLetter.toUpperCase() === q.targetLetter,
        ).length;
        assert.equal(
          matchingCount,
          1,
          `Expected strictly 1 matching initial letter "${q.targetLetter}" in ${lang} question #${i}`,
        );

        const distinctLetters = new Set(q.options.map((opt) => opt.initialLetter.toUpperCase()));
        assert.equal(
          distinctLetters.size,
          choiceCount,
          `Expected all ${choiceCount} choices to have distinct initial letters in ${lang} #${i}`,
        );
      }
    }
  }

  // Scaffolding integration on 4-choice Initial Sound question
  const q4 = generateInitialSoundQuestion('bg', { targetIndex: 0, choiceCount: 4, seed: 42 });
  const scaffold = createQuestionScaffold(q4.options.length, q4.correctIndex);
  const wrongA = (q4.correctIndex + 1) % 4;
  const wrongB = (q4.correctIndex + 2) % 4;
  assert.equal(scaffold.recordError(wrongA).hintActive, false);
  const afterTwo = scaffold.recordError(wrongB);
  assert.equal(afterTwo.hintActive, true);
  assert.equal(afterTwo.eliminatedIndices.length, 2);
  assert.equal(afterTwo.eliminatedIndices.includes(q4.correctIndex), false);
});

test('Syllable Train: >=12 BG & >=12 EN 2-syllable words map to real WebP/MP3, join cleanly, validate order & scaffolding', () => {
  assert.ok(SYLLABLE_TRAIN_WORDS.bg.length >= 12, 'Expected >= 12 BG 2-syllable words');
  assert.ok(SYLLABLE_TRAIN_WORDS.en.length >= 12, 'Expected >= 12 EN 2-syllable words');

  for (const lang of ['bg', 'en']) {
    const bank = getSyllableTrainWords(lang);
    const dict = lang === 'en' ? enDict : bgDict;
    assert.equal(Object.keys(SYLLABLE_AUDIO_KEYS[lang]).length, 24);

    for (let idx = 0; idx < bank.length; idx += 1) {
      const entry = bank[idx];
      // Strictly 2 non-empty syllables whose concatenation equals target word (case-insensitive)
      assert.equal(entry.syllables.length, 2, `Word ${entry.word} must have exactly 2 syllables`);
      assert.ok(entry.syllables[0].trim().length > 0 && entry.syllables[1].trim().length > 0);
      assert.equal(
        `${entry.syllables[0]}${entry.syllables[1]}`.toUpperCase(),
        entry.word.toUpperCase(),
        `Syllables ${entry.syllables.join('-')} do not concatenate to ${entry.word}`,
      );

      // Verify real catalog i18n title matches target word (case-insensitive)
      const parts = entry.titleKey.split('.');
      let cursor = dict;
      for (const p of parts) cursor = cursor?.[p];
      assert.equal(
        String(cursor || '').toUpperCase(),
        entry.word.toUpperCase(),
        `Catalog title "${cursor}" mismatch for ${lang}/${entry.id}`,
      );

      // Verify real WebP photo + word MP3 + both syllable MP3 clips exist on disk
      assert.ok(Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, entry.photoKey));
      assert.equal(
        fs.existsSync(path.join(REPO_ROOT, PHOTO_MANIFEST.photos[entry.photoKey].path)),
        true,
      );
      const wordMp3 = AUDIO_MANIFEST.clips[lang][entry.audioKey];
      assert.ok(typeof wordMp3 === 'string' && wordMp3.endsWith('.mp3'));
      assert.equal(fs.existsSync(path.join(REPO_ROOT, wordMp3)), true);

      for (const syl of entry.syllables) {
        const sylKey = getSyllableAudioKey(lang, syl);
        assert.ok(sylKey, `Missing syllable audio key for ${lang}/${syl}`);
        const sylMp3 = AUDIO_MANIFEST.clips[lang][sylKey];
        assert.ok(typeof sylMp3 === 'string' && sylMp3.endsWith('.mp3'));
        assert.equal(fs.existsSync(path.join(REPO_ROOT, sylMp3)), true);
        assert.ok(fs.statSync(path.join(REPO_ROOT, sylMp3)).size > 0);
      }

      // Task creation, wrong-order rejection, wagon removal, correct placement & hint
      let task = createSyllableTrainTask(lang, idx, { tileCount: 4, seed: 500 + idx });
      assert.equal(task.tiles.length, 4);
      assert.deepEqual(task.wagons, [null, null]);

      const tile0 = task.tiles.find((item) => item.text === entry.syllables[0]);
      const tile1 = task.tiles.find((item) => item.text === entry.syllables[1]);
      assert.ok(tile0 && tile1, `Target syllables missing from tiles for ${entry.word}`);

      // Reversed order triggers 'mismatch' (unless identical syllables)
      if (entry.syllables[0] !== entry.syllables[1]) {
        const p1 = placeSyllableTile(task, tile1.tileId);
        assert.equal(p1.outcome, 'placed');
        const p2 = placeSyllableTile(p1.state, tile0.tileId);
        assert.equal(p2.outcome, 'mismatch');
        assert.equal(p2.state.solved, false);

        // Removing wagon 0 returns tile cleanly
        const rem = removeWagonSyllable(p2.state, 0);
        assert.equal(rem.removed, true);
        assert.equal(rem.state.wagons[0], null);

        task = clearTrainWagons(p2.state);
        assert.deepEqual(task.wagons, [null, null]);
      }

      // Scaffolding helpers never dim target syllables and point to exact next syllable
      const distractors = getSyllableDistractorIndices(task);
      assert.equal(distractors.length, 2);
      for (const dIdx of distractors) {
        assert.equal(entry.syllables.includes(task.tiles[dIdx].text), false);
      }
      const hint0 = getNextSyllableHint(task);
      assert.equal(hint0.wagonIndex, 0);
      assert.equal(hint0.tileId, tile0.tileId);

      // Correct order solves cleanly
      const ok1 = placeSyllableTile(task, tile0.tileId);
      assert.equal(ok1.outcome, 'placed');
      const hint1 = getNextSyllableHint(ok1.state);
      assert.equal(hint1.wagonIndex, 1);
      assert.equal(hint1.tileId, tile1.tileId);

      const ok2 = placeSyllableTile(ok1.state, tile1.tileId);
      assert.equal(ok2.outcome, 'correct');
      assert.equal(ok2.state.solved, true);
    }
  }
});

/* ---------- 2. Module B: Pre-Coding "Robot Explorer" ---------- */

test('Robot Coder: all 12 levels have valid bounds, obstacle-free start/goal, and BFS shortest path <= maxCommands', () => {
  assert.equal(ROBOT_LEVELS.length, 12);
  assert.equal(ROBOT_LEVELS_PER_STAR, 3);
  assert.deepEqual(ROBOT_DIRECTIONS, ['UP', 'RIGHT', 'DOWN', 'LEFT']);

  for (let i = 0; i < ROBOT_LEVELS.length; i += 1) {
    const level = ROBOT_LEVELS[i];
    assert.equal(level.id, i + 1);
    assert.equal(getRobotLevelById(level.id), level);
    assert.equal(isValidRobotLevel(level), true, `Level ${level.id} failed structural validation`);

    // Tiers and grid sizes match specification: 1-4 (4x4 easy), 5-8 (4x4 medium), 9-12 (5x5 challenge)
    if (level.id <= 4) {
      assert.equal(level.size, 4);
      assert.equal(level.tier, 'easy');
      assert.ok(level.obstacles.length <= 2);
    } else if (level.id <= 8) {
      assert.equal(level.size, 4);
      assert.equal(level.tier, 'medium');
    } else {
      assert.equal(level.size, 5);
      assert.equal(level.tier, 'challenge');
    }

    // BFS solvability check
    const shortestPath = findShortestPathBFS(level);
    assert.ok(Array.isArray(shortestPath) && shortestPath.length > 0, `Level ${level.id} has no BFS path!`);
    assert.ok(
      shortestPath.length <= level.maxCommands,
      `Level ${level.id} shortest path (${shortestPath.length}) exceeds maxCommands (${level.maxCommands})`,
    );

    // Simulating the exact BFS shortest path reaches the goal cleanly
    const sim = simulateRobotProgram(level, shortestPath);
    assert.equal(sim.status, 'success', `Level ${level.id} BFS path failed simulation`);
    assert.equal(sim.reachedGoal, true);
    assert.equal(sim.failedStepIndex, null);
    assert.deepEqual(sim.finalPos, level.goal);
  }
});

test('Robot Coder: simulator detects wall/obstacle collisions with exact failedStepIndex, preserves tape, and returns valid BFS hints', () => {
  // 1. Out-of-bounds detection on Level 1 (start row=1, col=0)
  const lvl1 = getRobotLevelById(1);
  const oobProgram = ['RIGHT', 'LEFT', 'LEFT']; // step 0->(1,1), step 1->(1,0), step 2->(1,-1) OOB!
  const oobCopy = oobProgram.slice();
  const simOob = simulateRobotProgram(lvl1, oobProgram);
  assert.equal(simOob.status, 'failed');
  assert.equal(simOob.reason, 'out_of_bounds');
  assert.equal(simOob.failedStepIndex, 2);
  assert.deepEqual(simOob.finalPos, { row: 1, col: 0 });
  assert.deepEqual(oobProgram, oobCopy, 'Simulator must never mutate or wipe the program tape on error');

  // 2. Obstacle collision detection on Level 3 (start (2,0), obstacle at (1,0) and (1,1))
  const lvl3 = getRobotLevelById(3);
  const obsProgram = ['RIGHT', 'UP']; // step 0->(2,1), step 1->(1,1) OBSTACLE!
  const simObs = simulateRobotProgram(lvl3, obsProgram);
  assert.equal(simObs.status, 'failed');
  assert.equal(simObs.reason, 'obstacle');
  assert.equal(simObs.failedStepIndex, 1);
  assert.deepEqual(simObs.finalPos, { row: 2, col: 1 });
  assert.deepEqual(simObs.hitPos, { row: 1, col: 1 });

  // 3. BFS Hint on empty, partial, failing, and complete programs
  const hintEmpty = computeRobotHint(lvl3, []);
  assert.equal(hintEmpty.action, 'add');
  assert.equal(hintEmpty.direction, 'RIGHT'); // only valid first move toward goal around (1,0)

  const hintPartial = computeRobotHint(lvl3, ['RIGHT', 'RIGHT']);
  assert.equal(hintPartial.action, 'add');
  assert.equal(hintPartial.direction, 'UP');

  const hintFailing = computeRobotHint(lvl3, obsProgram);
  assert.equal(hintFailing.action, 'fix');
  assert.equal(hintFailing.failedStepIndex, 1);
  assert.equal(hintFailing.direction, 'RIGHT'); // from (2,1), go RIGHT to (2,2) to avoid (1,1)

  const fullPath = findShortestPathBFS(lvl3);
  const hintComplete = computeRobotHint(lvl3, fullPath);
  assert.equal(hintComplete.action, 'run');
  assert.equal(hintComplete.direction, null);
});

/* ---------- 3. System Integration: Age Filter, Daily Mission (24), Kid Home, Mastery & SW v17 ---------- */

test('System Integration: age_filter, 24 Daily Mission activities, Kid Home pinning, mastery badges, SW v17 & media budget <= 31.5 MiB', async () => {
  // Age filter registration & defaults
  assert.ok(Object.prototype.hasOwnProperty.call(MODULE_AGE_BANDS, 'learn.phonicsSyllables'));
  assert.ok(Object.prototype.hasOwnProperty.call(MODULE_AGE_BANDS, 'play.robotCoder'));
  assert.deepEqual(getPhonicsAgeDefaults('3-4'), { defaultMode: 'initial', choiceCount: 3 });
  assert.deepEqual(getPhonicsAgeDefaults('5-6'), { defaultMode: 'initial', choiceCount: 4 });
  assert.equal(isSubtabRecommendedForAge('learn', 'phonicsSyllables', '5-6'), true);
  assert.equal(isSubtabRecommendedForAge('play', 'robotCoder', '5-6'), true);

  for (const profile of ['all', '3-4', '5-6']) {
    assert.equal(isSubtabAllowedForAge('learn', 'phonicsSyllables', profile), true);
    assert.equal(isSubtabAllowedForAge('play', 'robotCoder', profile), true);
    assert.equal(isActivityAllowedForAge('phonics_syllables', profile), true);
    assert.equal(isActivityAllowedForAge('robot_coder', profile), true);

    const picks = getDailyMissionActivities('2026-12-25', profile);
    assert.equal(picks.length, 3);
    assert.equal(new Set(picks).size, 3);
  }

  // Daily Mission: 24 canonical activities total
  assert.equal(DAILY_MISSION_CATALOG.length, 24);
  assert.equal(isValidActivityId('phonics_syllables'), true);
  assert.equal(isValidActivityId('robot_coder'), true);

  // Kid-Simple Home pinnable catalog
  assert.equal(isValidPinnableActivityId('phonics_syllables'), true);
  assert.equal(isValidPinnableActivityId('robot_coder'), true);
  assert.deepEqual(
    normalizePinnedActivities(['phonics_syllables', 'robot_coder', 'puzzles', 'tangram']),
    ['phonics_syllables', 'robot_coder', 'puzzles', 'tangram'],
  );
  for (const id of ['phonics_syllables', 'robot_coder']) {
    const item = KID_HOME_ACTIVITY_CATALOG.find((entry) => entry.id === id);
    assert.ok(item && item.svg.includes('<svg') && !/https?:\/\//i.test(item.svg));
  }

  // Scaffolding mastery tracking + Caregiver stats mastery badges
  assert.ok(SCAFFOLD_MODULE_IDS.includes('phonics_syllables'));
  assert.ok(SCAFFOLD_MODULE_IDS.includes('robot_coder'));
  globalThis.localStorage.clear();
  await initState();
  recordModuleMastery('phonics_syllables', 0);
  recordModuleMastery('phonics_syllables', 0);
  recordModuleMastery('phonics_syllables', 0);
  awardActivityStar('phonics_syllables', 1);
  recordModuleMastery('robot_coder', 0);
  awardActivityStar('robot_coder', 1);
  assert.equal(getModuleMastery('phonics_syllables').recommendedTier, 'challenge');

  const stats = buildCaregiverStats(getState());
  const phonicsRow = stats.items.find((item) => item.id === 'phonics_syllables');
  const robotRow = stats.items.find((item) => item.id === 'robot_coder');
  assert.equal(phonicsRow?.masteryStatus, 'confident');
  assert.equal(robotRow?.masteryStatus, 'in_progress');

  // SW v17+ precache manifest vs disk & Range 206 preservation
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 17, 'Expected SW cache version >= v17');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.includes('./js/modules/phonics_syllables.js'));
  assert.ok(entries.includes('./js/modules/robot_coder.js'));

  for (const rel of entries) {
    assert.ok(rel.startsWith('./'), `SW asset must be subpath-safe: ${rel}`);
    if (rel === './') continue;
    assert.equal(fs.existsSync(path.join(REPO_ROOT, rel.slice(2))), true, `Missing SW asset: ${rel}`);
  }

  for (const dirName of ['core', 'modules']) {
    const jsFiles = fs
      .readdirSync(path.join(REPO_ROOT, 'js', dirName))
      .filter((f) => f.endsWith('.js'));
    for (const file of jsFiles) {
      assert.ok(
        entries.includes(`./js/${dirName}/${file}`),
        `File js/${dirName}/${file} missing from sw.js PRECACHE_ASSETS`,
      );
    }
  }

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v\d+/);

  // Strict media budget: exactly 123 WebP photos (0 new) & total media <= 31.5 MiB
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);

  let photoBytes = 0;
  for (const entry of Object.values(PHOTO_MANIFEST.photos)) {
    photoBytes += fs.statSync(path.join(REPO_ROOT, entry.path)).size;
  }
  let audioBytes = 0;
  for (const lang of ['bg', 'en']) {
    for (const rel of Object.values(AUDIO_MANIFEST.clips[lang])) {
      audioBytes += fs.statSync(path.join(REPO_ROOT, rel)).size;
    }
  }
  const totalMediaMiB = (photoBytes + audioBytes) / (1024 * 1024);
  assert.ok(
    totalMediaMiB <= 31.5,
    `Total media size (${totalMediaMiB.toFixed(2)} MiB) exceeded 31.5 MiB target budget!`,
  );

  // Verify all PR #16 incremental audio clips exist & are non-empty on disk
  const pr16Keys = [
    'learn.phonics.promptInitial',
    'learn.phonics.promptTrain',
    'learn.phonics.roundWin',
    'play.robotCoder.prompt',
    'play.robotCoder.tryAgain',
    'play.robotCoder.levelWin',
    'play.robotCoder.hintSpoken',
    ...Array.from({ length: 24 }, (_, idx) => `learn.phonics.syllables.s${String(idx + 1).padStart(2, '0')}`),
  ];

  for (const lang of ['bg', 'en']) {
    for (const key of pr16Keys) {
      const clipRel = AUDIO_MANIFEST.clips[lang][key];
      assert.ok(
        typeof clipRel === 'string' && clipRel.endsWith('.mp3'),
        `Missing PR #16 audio clip ${lang}/${key}`,
      );
      const clipPath = path.join(REPO_ROOT, clipRel);
      assert.equal(fs.existsSync(clipPath), true, `Missing PR #16 MP3 on disk: ${clipRel}`);
      assert.ok(fs.statSync(clipPath).size > 0, `Empty PR #16 MP3: ${clipRel}`);
    }
  }
});
