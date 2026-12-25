/**
 * Unit & integration tests for Offline KidNet PR #14 (Wave 3 FINAL:
 * Interactive Bedtime Stories BG/EN & Calm Night Auto-Play Mode):
 * - Story DAG validator: 3 stories, valid `startSceneId`, 0 broken refs, 0 cycles,
 *   >= 2 choice points per story, all branches reach valid endings, valid `photoId`
 *   in `assets/photos/manifest.json` (0 new WebP photos), valid inline SVG scenes
 *   (0 external URLs), and complete BG/EN i18n + MP3 audio clips.
 * - Night Mode & Auto-Play state machine: auto-default choice selection on timer expiry,
 *   linear auto-advance on 1.5s timer, immediate timer & generation-counter cancellation
 *   on manual choice / `stop()` / `dispose()` (0 stale transitions), silent SFX in Night
 *   Mode, fail-closed `localStorage` prefs recovery, and quiet star reward on ending.
 * - System integration: `age_filter.js` allows `bedtimeStories` / `bedtime_stories` in
 *   `all`, `3-4`, `5-6`; `daily_mission.js` has 20 valid activities including
 *   `bedtime_stories`; `awardActivityStar('bedtime_stories', 1, { quiet: true })` awards
 *   a star cleanly without firing loud `playCelebration()`.
 * - SW v15 precache manifest matches disk (123 WebP + all MP3 including PR #14) and
 *   preserves HTTP Range 206.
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
  BEDTIME_PREFS_STORAGE_KEY,
  AUTO_CHOICE_DELAY_MS,
  AUTO_LINEAR_DELAY_MS,
  STORY_TOTAL_STEPS,
  BEDTIME_STORIES,
  BEDTIME_STORY_IDS,
  STORY_SVG_SCENES,
  CHOICE_ICON_SVGS,
  getStoryById,
  getSceneById,
  getAutoDefaultChoice,
  validateStoryDag,
  parseBedtimePrefs,
  loadBedtimePrefs,
  saveBedtimePrefs,
  createBedtimeController,
} = await import('../js/modules/bedtime_stories.js');

const {
  MODULE_AGE_BANDS,
  isSubtabAllowedForAge,
  isActivityAllowedForAge,
} = await import('../js/core/age_filter.js');

const {
  DAILY_MISSION_CATALOG,
  isValidActivityId,
  getDailyMissionActivities,
} = await import('../js/core/daily_mission.js');

const {
  setSfxEnabled,
  setSfxSuppressed,
  isSfxSuppressed,
  playTap,
  playCelebration,
  _resetSfxForTests,
} = await import('../js/core/sfx.js');

const {
  initState,
  getState,
  awardActivityStar,
} = await import('../js/core/state.js');

const PHOTO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
);
const AUDIO_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
);

/** Resolve a dot-separated key cleanly inside a dictionary object. */
function resolveI18nPath(dict, dotKey) {
  return dotKey.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), dict);
}

/** Deterministic controllable timer queue for unit-testing Auto-Play without real delays. */
function createFakeScheduler() {
  let nextId = 1;
  const pending = new Map();
  return {
    schedule(fn, delayMs) {
      const id = nextId++;
      pending.set(id, { id, fn, delayMs });
      return id;
    },
    clear(id) {
      pending.delete(id);
    },
    count() {
      return pending.size;
    },
    getAll() {
      return Array.from(pending.values());
    },
    fireNext() {
      const first = pending.values().next().value;
      if (!first) return false;
      pending.delete(first.id);
      first.fn();
      return true;
    },
  };
}

/** Flush queued microtasks deterministically. */
async function flushMicrotasks(turns = 4) {
  for (let i = 0; i < turns; i += 1) {
    await Promise.resolve();
  }
}

/* ---------- 1. Story DAG Validator & Asset/i18n Integrity ---------- */

test('Bedtime Stories DAG: all 3 stories have valid startSceneId, 0 broken refs, 0 cycles, >=2 choice points, valid endings & media/i18n', () => {
  assert.equal(BEDTIME_STORIES.length, 3);
  assert.deepEqual(BEDTIME_STORY_IDS, ['little_fox', 'star_bear', 'magic_dino']);
  assert.equal(STORY_TOTAL_STEPS, 4);

  // Exactly 123 WebP photos (0 new WebP photos added in PR #14)
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);

  // Every inline SVG scene & choice icon is valid SVG with zero external URLs
  for (const [key, svg] of Object.entries(STORY_SVG_SCENES)) {
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Invalid SVG scene: ${key}`);
    assert.equal(/https?:\/\//i.test(svg), false, `External URL in SVG scene: ${key}`);
  }
  for (const [key, svg] of Object.entries(CHOICE_ICON_SVGS)) {
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Invalid choice icon: ${key}`);
    assert.equal(/https?:\/\//i.test(svg), false, `External URL in choice icon: ${key}`);
  }

  for (const story of BEDTIME_STORIES) {
    assert.equal(getStoryById(story.id), story);
    const report = validateStoryDag(story);
    assert.equal(
      report.valid,
      true,
      `Story "${story.id}" DAG validation failed: ${report.errors.join('; ')}`,
    );
    assert.ok(report.choicePointCount >= 2, `Story "${story.id}" needs >= 2 choice points`);
    assert.ok(report.endingSceneIds.length >= 1, `Story "${story.id}" needs valid ending(s)`);

    const sceneList = Object.values(story.scenes);
    assert.ok(
      sceneList.length >= 7 && sceneList.length <= 8,
      `Story "${story.id}" must have 7-8 scenes (got ${sceneList.length})`,
    );

    // Cover photo & SVG scene exist
    assert.ok(
      Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, story.coverPhotoId),
      `Cover photoId missing in manifest: ${story.coverPhotoId}`,
    );
    assert.ok(
      Object.prototype.hasOwnProperty.call(STORY_SVG_SCENES, story.coverSvgScene),
      `Cover svgScene missing: ${story.coverSvgScene}`,
    );

    // Title i18n & audio clip exist in both BG & EN
    for (const dict of [bgDict, enDict]) {
      const title = resolveI18nPath(dict, story.titleKey);
      const sub = resolveI18nPath(dict, story.subtitleKey);
      assert.ok(typeof title === 'string' && title.length > 0);
      assert.ok(typeof sub === 'string' && sub.length > 0);
    }
    for (const lang of ['bg', 'en']) {
      const titleClip = AUDIO_MANIFEST.clips[lang][story.titleAudioKey];
      assert.ok(typeof titleClip === 'string' && titleClip.endsWith('.mp3'));
      assert.equal(fs.existsSync(path.join(REPO_ROOT, titleClip)), true);
    }

    // Verify every scene's photoId, svgScene, step, BG/EN text, audio MP3, and choices
    for (const scene of sceneList) {
      assert.ok(scene.step >= 1 && scene.step <= STORY_TOTAL_STEPS);
      assert.ok(
        Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, scene.photoId),
        `Scene ${story.id}.${scene.id} references unknown photoId: ${scene.photoId}`,
      );
      assert.ok(
        Object.prototype.hasOwnProperty.call(STORY_SVG_SCENES, scene.svgScene),
        `Scene ${story.id}.${scene.id} references unknown svgScene: ${scene.svgScene}`,
      );

      for (const dict of [bgDict, enDict]) {
        const text = resolveI18nPath(dict, scene.textKey);
        assert.ok(typeof text === 'string' && text.length > 0, `Missing text ${scene.textKey}`);
      }
      for (const lang of ['bg', 'en']) {
        const clipRel = AUDIO_MANIFEST.clips[lang][scene.audioKey];
        assert.ok(typeof clipRel === 'string' && clipRel.endsWith('.mp3'), `Missing clip ${lang}/${scene.audioKey}`);
        const clipAbs = path.join(REPO_ROOT, clipRel);
        assert.equal(fs.existsSync(clipAbs), true, `Missing MP3 on disk: ${clipRel}`);
        assert.ok(fs.statSync(clipAbs).size > 0, `Empty MP3 file: ${clipRel}`);
      }

      if (scene.choices.length > 0) {
        const autoDef = getAutoDefaultChoice(scene);
        assert.ok(autoDef && autoDef.isAutoDefault === true);
        for (const ch of scene.choices) {
          assert.ok(getSceneById(story, ch.nextSceneId));
          assert.ok(ch.iconSvg.includes('<svg'));
          for (const dict of [bgDict, enDict]) {
            const lbl = resolveI18nPath(dict, ch.labelKey);
            assert.ok(typeof lbl === 'string' && lbl.length > 0, `Missing choice label ${ch.labelKey}`);
          }
        }
      }
    }
  }

  // Negative tests for validateStoryDag: catches cycles and broken references fail-closed
  const cyclicStory = {
    id: 'cyclic_test',
    startSceneId: 'a',
    scenes: {
      a: {
        id: 'a',
        isEnding: false,
        nextSceneId: null,
        choices: [
          { id: 'c1', nextSceneId: 'b', isAutoDefault: true },
          { id: 'c2', nextSceneId: 'b', isAutoDefault: false },
        ],
      },
      b: {
        id: 'b',
        isEnding: false,
        nextSceneId: null,
        choices: [
          { id: 'c3', nextSceneId: 'a', isAutoDefault: true },
          { id: 'c4', nextSceneId: 'end', isAutoDefault: false },
        ],
      },
      end: { id: 'end', isEnding: true, nextSceneId: null, choices: [] },
    },
  };
  const cyclicReport = validateStoryDag(cyclicStory);
  assert.equal(cyclicReport.valid, false);
  assert.ok(cyclicReport.errors.some((e) => /Cycle detected/i.test(e)));

  const brokenStory = {
    id: 'broken_test',
    startSceneId: 'a',
    scenes: {
      a: {
        id: 'a',
        isEnding: false,
        nextSceneId: null,
        choices: [
          { id: 'c1', nextSceneId: 'missing_node', isAutoDefault: true },
          { id: 'c2', nextSceneId: 'end', isAutoDefault: false },
        ],
      },
      end: { id: 'end', isEnding: true, nextSceneId: null, choices: [] },
    },
  };
  const brokenReport = validateStoryDag(brokenStory);
  assert.equal(brokenReport.valid, false);
  assert.ok(brokenReport.errors.some((e) => /Broken choice nextSceneId/i.test(e)));
});

/* ---------- 2. Auto-Play & Night Mode State Machine Tests ---------- */

test('Bedtime Auto-Play: selects isAutoDefault on 4s expiry, advances linear on 1.5s expiry, and stops cleanly on ending', async () => {
  const scheduler = createFakeScheduler();
  const speechResolvers = [];
  const spokenIds = [];
  const completedCalls = [];
  const sfxSuppressionLog = [];

  const controller = createBedtimeController({
    initialPrefs: { nightMode: true, autoPlay: true },
    speakScene: (scene) => {
      spokenIds.push(scene.id);
      return new Promise((resolve) => {
        speechResolvers.push(resolve);
      });
    },
    scheduleTimeout: (fn, ms) => scheduler.schedule(fn, ms),
    clearScheduledTimeout: (id) => scheduler.clear(id),
    onStoryComplete: (storyId, meta) => completedCalls.push({ storyId, meta }),
    setNightSfxSuppression: (suppressed) => sfxSuppressionLog.push(suppressed),
  });

  // Night Mode initially suppresses SFX
  assert.deepEqual(sfxSuppressionLog, [true]);

  // Step 1: open little_fox -> intro speaking
  controller.openStory('little_fox');
  assert.equal(controller.getState().sceneId, 'intro');
  assert.equal(controller.getState().phase, 'speaking');
  await flushMicrotasks();
  assert.deepEqual(spokenIds, ['intro']);

  // Finish intro narration -> enters 4000ms choice countdown targeting `follow_fireflies` (isAutoDefault)
  speechResolvers.shift()({ completed: true, cancelled: false });
  await flushMicrotasks();
  assert.equal(controller.getState().phase, 'waiting_choice');
  assert.equal(controller.getState().autoCountdownMs, AUTO_CHOICE_DELAY_MS);
  assert.equal(controller.getState().autoDefaultChoiceId, 'follow_fireflies');
  assert.equal(scheduler.count(), 1);
  assert.equal(scheduler.getAll()[0].delayMs, AUTO_CHOICE_DELAY_MS);

  // Fire 4s timer -> advances automatically to `branch_a`
  scheduler.fireNext();
  await flushMicrotasks();
  assert.equal(controller.getState().sceneId, 'branch_a');
  assert.equal(controller.getState().phase, 'speaking');

  // Finish branch_a narration -> 4s countdown targeting `visit_rabbit` -> fires to `middle_c`
  speechResolvers.shift()({ completed: true, cancelled: false });
  await flushMicrotasks();
  assert.equal(controller.getState().autoDefaultChoiceId, 'visit_rabbit');
  scheduler.fireNext();
  await flushMicrotasks();
  assert.equal(controller.getState().sceneId, 'middle_c');

  // Finish linear middle_c narration -> 1500ms linear pause -> fires to `ending_a`
  speechResolvers.shift()({ completed: true, cancelled: false });
  await flushMicrotasks();
  assert.equal(controller.getState().phase, 'waiting_linear');
  assert.equal(controller.getState().autoCountdownMs, AUTO_LINEAR_DELAY_MS);
  assert.equal(scheduler.getAll()[0].delayMs, AUTO_LINEAR_DELAY_MS);

  scheduler.fireNext();
  await flushMicrotasks();
  assert.equal(controller.getState().sceneId, 'ending_a');
  assert.equal(completedCalls.length, 1);
  assert.deepEqual(completedCalls[0], { storyId: 'little_fox', meta: { quiet: true } });

  // Finish ending narration -> stops cleanly on 'ended' with 0 pending timers
  speechResolvers.shift()({ completed: true, cancelled: false });
  await flushMicrotasks();
  assert.equal(controller.getState().phase, 'ended');
  assert.equal(scheduler.count(), 0);

  // Disposing restores SFX suppression to false cleanly
  controller.dispose();
  assert.equal(sfxSuppressionLog[sfxSuppressionLog.length - 1], false);
});

test('Bedtime Generation Guard: manual choice and stop() cancel timers immediately with 0 stale transitions', async () => {
  const scheduler = createFakeScheduler();
  const speechResolvers = [];
  let stopAudioCalls = 0;

  const controller = createBedtimeController({
    initialPrefs: { nightMode: false, autoPlay: true },
    speakScene: () =>
      new Promise((resolve) => {
        speechResolvers.push(resolve);
      }),
    stopAudio: () => {
      stopAudioCalls += 1;
    },
    scheduleTimeout: (fn, ms) => scheduler.schedule(fn, ms),
    clearScheduledTimeout: (id) => scheduler.clear(id),
  });

  controller.openStory('star_bear');
  await flushMicrotasks();
  const introResolver = speechResolvers.shift();

  // Child taps non-default choice ("fly_rocket" -> branch_b) BEFORE intro finishes speaking
  controller.chooseOption('fly_rocket');
  await flushMicrotasks();
  assert.equal(controller.getState().sceneId, 'branch_b');
  assert.ok(stopAudioCalls >= 2);

  // Stale intro narration Promise resolves late -> MUST be ignored by generation guard!
  introResolver({ completed: true, cancelled: false });
  await flushMicrotasks();
  assert.equal(controller.getState().sceneId, 'branch_b');
  assert.equal(controller.getState().phase, 'speaking');
  assert.equal(scheduler.count(), 0);

  // Finish branch_b narration -> starts 4s timer
  const branchBResolver = speechResolvers.shift();
  branchBResolver({ completed: true, cancelled: false });
  await flushMicrotasks();
  assert.equal(controller.getState().phase, 'waiting_choice');
  assert.equal(scheduler.count(), 1);

  // stop() (e.g. Break-Time lock or stopAllAudio) immediately clears active timer!
  controller.stop({ silenceAudio: true });
  assert.equal(scheduler.count(), 0);
  assert.equal(controller.getState().phase, 'idle');
  assert.equal(controller.getState().autoCountdownMs, 0);

  // Turning autoPlay OFF then ON while idle starts countdown cleanly without leaks
  controller.setAutoPlay(false);
  assert.equal(scheduler.count(), 0);
  controller.setAutoPlay(true);
  assert.equal(scheduler.count(), 1);
  assert.equal(controller.getState().phase, 'waiting_choice');

  // Manual choice cancels the countdown immediately and advances to `middle_d`
  controller.chooseOption('visit_saturn');
  assert.equal(scheduler.count(), 0);
  assert.equal(controller.getState().sceneId, 'middle_d');

  // Fail-closed localStorage preferences recovery on corrupted JSON
  globalThis.localStorage.setItem(BEDTIME_PREFS_STORAGE_KEY, '{corrupted json');
  assert.deepEqual(loadBedtimePrefs(), { nightMode: false, autoPlay: false });
  assert.deepEqual(parseBedtimePrefs('{"nightMode":"yes","autoPlay":123}'), {
    nightMode: false,
    autoPlay: false,
  });
  assert.equal(saveBedtimePrefs({ nightMode: true, autoPlay: true }), true);
  assert.deepEqual(loadBedtimePrefs(), { nightMode: true, autoPlay: true });
});

test('Night Mode Quiet Behavior: suppresses sfx.js completely and quiet awardActivityStar skips playCelebration()', async () => {
  const prevAudioCtx = globalThis.AudioContext;
  let oscillatorCount = 0;

  class MockAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 1.0;
      this.destination = {};
    }
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
          cancelScheduledValues() {},
        },
        connect() {},
      };
    }
    createOscillator() {
      oscillatorCount += 1;
      return {
        type: 'sine',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        start() {},
        stop() {},
      };
    }
    resume() {
      return Promise.resolve();
    }
    suspend() {
      this.state = 'suspended';
      return Promise.resolve();
    }
  }

  try {
    globalThis.AudioContext = MockAudioContext;
    _resetSfxForTests();
    setSfxEnabled(true);

    // Night Mode suppression silences all SFX even when caregiver sfxEnabled is true
    setSfxSuppressed(true);
    assert.equal(isSfxSuppressed(), true);
    assert.equal(playTap(), false);
    assert.equal(playCelebration(), false);
    assert.equal(oscillatorCount, 0);

    // Quiet awardActivityStar unlocks sticker silently without firing celebration oscillators
    globalThis.localStorage.clear();
    await initState();
    setSfxSuppressed(false);
    const r1 = awardActivityStar('bedtime_stories', 1, { quiet: true });
    const r2 = awardActivityStar('bedtime_stories', 1, { quiet: true });
    assert.equal(r1.totalStars, 1);
    assert.equal(r2.totalStars, 2);
    assert.equal(r2.newlyUnlocked.length, 1);
    assert.equal(oscillatorCount, 0, 'Quiet bedtime reward must NOT trigger playCelebration()');
    assert.equal(getState().activityStats.byActivity.bedtime_stories.rounds, 2);
  } finally {
    _resetSfxForTests();
    if (prevAudioCtx === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = prevAudioCtx;
  }
});

/* ---------- 3. System Integration: Age Filter, Daily Mission & SW v15 ---------- */

test('System Integration: bedtime_stories allowed in age_filter (all, 3-4, 5-6) and valid in daily_mission (20+ activities)', () => {
  assert.ok(Object.prototype.hasOwnProperty.call(MODULE_AGE_BANDS, 'explore.bedtimeStories'));
  assert.equal(isValidActivityId('bedtime_stories'), true);
  assert.ok(DAILY_MISSION_CATALOG.length >= 20);

  for (const profile of ['all', '3-4', '5-6']) {
    assert.equal(isSubtabAllowedForAge('explore', 'bedtimeStories', profile), true);
    assert.equal(isActivityAllowedForAge('bedtime_stories', profile), true);

    const picks = getDailyMissionActivities('2026-12-25', profile);
    assert.equal(picks.length, 3);
    assert.equal(new Set(picks).size, 3);
  }

  assert.ok(typeof bgDict.activities.bedtime_stories === 'string' && bgDict.activities.bedtime_stories.length > 0);
  assert.ok(typeof enDict.activities.bedtime_stories === 'string' && enDict.activities.bedtime_stories.length > 0);
});

test('SW v15+ precache manifest matches disk (123 WebP + all PR #14 MP3 clips) and preserves Range 206', () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 15, 'Expected SW cache version >= v15');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 55);
  assert.ok(entries.includes('./js/modules/bedtime_stories.js'));

  for (const rel of entries) {
    assert.ok(rel.startsWith('./'), `SW asset must be subpath-safe: ${rel}`);
    if (rel === './') continue;
    assert.equal(fs.existsSync(path.join(REPO_ROOT, rel.slice(2))), true, `Missing SW asset: ${rel}`);
  }

  // Every js/core/*.js and js/modules/*.js file is present in PRECACHE_ASSETS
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

  // Verify 123 WebP photos and PR #14 bedtime audio clips on disk
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 123);

  const pr14AudioKeys = [
    'explore.bedtimeStories.prompt',
    'explore.bedtimeStories.stories.little_fox.title',
    'explore.bedtimeStories.stories.little_fox.scenes.intro',
    'explore.bedtimeStories.stories.little_fox.scenes.ending_a',
    'explore.bedtimeStories.stories.star_bear.title',
    'explore.bedtimeStories.stories.star_bear.scenes.intro',
    'explore.bedtimeStories.stories.star_bear.scenes.ending_b',
    'explore.bedtimeStories.stories.magic_dino.title',
    'explore.bedtimeStories.stories.magic_dino.scenes.intro',
    'explore.bedtimeStories.stories.magic_dino.scenes.ending_a',
  ];

  for (const lang of ['bg', 'en']) {
    for (const key of pr14AudioKeys) {
      const clipRel = AUDIO_MANIFEST.clips[lang][key];
      assert.ok(
        typeof clipRel === 'string' && clipRel.endsWith('.mp3'),
        `Missing PR #14 audio clip ${lang}/${key}`,
      );
      const clipPath = path.join(REPO_ROOT, clipRel);
      assert.equal(fs.existsSync(clipPath), true, `Missing PR #14 MP3 on disk: ${clipRel}`);
      assert.ok(fs.statSync(clipPath).size > 0, `Empty PR #14 MP3: ${clipRel}`);
    }
  }
});
