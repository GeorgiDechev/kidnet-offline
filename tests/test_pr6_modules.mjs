/**
 * Automated Node unit tests for PR 6 pure logic & data modules:
 * 1. Deep Space data integrity (strictly 10 objects, unique IDs, valid SVGs,
 *    BG/EN i18n & audio keys, structured visual badges)
 * 2. Planet visual badges (Sun + all 8 Solar System planets with valid
 *    size/type/temperature/moons badge metadata)
 * 3. Space Quiz generator (`createSpaceQuizQuestion`) — 4 distinct visual
 *    options always containing the target, valid question audio key
 * 4. Animal Kingdom data integrity (strictly 5 classifications, strictly 21
 *    animals = 5 + 4 + 4 + 4 + 4, valid group/habitat/diet/SVG/audioKey)
 * 5. Animal Quiz generator (`createAnimalQuizQuestion`) — covers both `group`
 *    and `habitat` modes and verifies dual-habitat animals accept any valid habitat
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import bgDict from '../js/i18n/bg.js';
import enDict from '../js/i18n/en.js';
import {
  ANIMAL_GROUP_SVGS,
  ANIMAL_SVGS,
  DEEP_SPACE_SVGS,
  DIET_SVGS,
  HABITAT_SVGS,
  SPACE_BADGE_SVGS,
} from '../js/data/space_animal_svgs.js';
import {
  ALL_SPACE_DESTINATIONS,
  DEEP_SPACE_OBJECTS,
  PLANET_BADGES,
  SOLAR_KEYS,
  SPACE_QUIZ_POOL,
  createSpaceQuizQuestion,
} from '../js/modules/deep_space.js';
import {
  ANIMALS,
  ANIMAL_DIETS,
  ANIMAL_GROUPS,
  ANIMAL_HABITATS,
  createAnimalQuizQuestion,
  isAnimalQuizAnswerCorrect,
} from '../js/modules/animal_kingdom.js';

/** Resolve a dot-delimited i18n key inside a dictionary object. */
function lookupKey(dict, dotKey) {
  return dotKey
    .split('.')
    .reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), dict);
}

test('Deep Space: strictly 16 unique objects with valid SVGs, BG/EN i18n/audio keys, and badges', () => {
  assert.equal(DEEP_SPACE_OBJECTS.length, 16);
  const expectedIds = [
    'moon',
    'pluto',
    'comet',
    'asteroid',
    'black_hole',
    'milky_way',
    'nebula',
    'supernova',
    'mars_rover',
    'space_station',
    'aurora',
    'solar_eclipse',
    'andromeda',
    'james_webb',
    'astronaut_spacewalk',
    'meteor_shower',
  ];
  assert.deepEqual(
    DEEP_SPACE_OBJECTS.map((o) => o.id),
    expectedIds,
  );
  assert.equal(new Set(DEEP_SPACE_OBJECTS.map((o) => o.id)).size, 16);

  const validTemps = new Set(['hot', 'mild', 'freezing']);
  const validDistances = new Set(['near', 'solar', 'far', 'deep']);

  for (const obj of DEEP_SPACE_OBJECTS) {
    assert.ok(typeof obj.svg === 'string' && obj.svg.includes('<svg') && obj.svg.includes('</svg>'));
    assert.equal(obj.svg, DEEP_SPACE_SVGS[obj.id]);
    assert.equal(obj.audioKey, `explore.deepSpace.items.${obj.id}`);

    // Verify BG and EN names, spoken intros, and 2-3 facts exist and are non-empty
    for (const [lang, dict] of [
      ['bg', bgDict],
      ['en', enDict],
    ]) {
      const entry = lookupKey(dict, obj.audioKey);
      assert.ok(entry && typeof entry === 'object', `Missing ${lang} entry for ${obj.audioKey}`);
      assert.ok(typeof entry.name === 'string' && entry.name.trim().length > 0);
      assert.ok(typeof entry.spoken === 'string' && entry.spoken.trim().length > 0);
      assert.ok(Array.isArray(entry.facts) && entry.facts.length >= 2 && entry.facts.length <= 3);
      for (const fact of entry.facts) {
        assert.ok(typeof fact === 'string' && fact.trim().length > 0);
      }
      assert.ok(typeof lookupKey(dict, `explore.badges.type.${obj.badges.type}`) === 'string');
      assert.ok(typeof lookupKey(dict, `explore.badges.temp.${obj.badges.temperature}`) === 'string');
      assert.ok(typeof lookupKey(dict, `explore.badges.distance.${obj.badges.distance}`) === 'string');
    }

    // Verify badge metadata validity
    assert.ok(validTemps.has(obj.badges.temperature), `Invalid temperature for ${obj.id}`);
    assert.ok(validDistances.has(obj.badges.distance), `Invalid distance for ${obj.id}`);
    assert.ok(
      typeof SPACE_BADGE_SVGS[obj.badges.typeIcon] === 'string' &&
        SPACE_BADGE_SVGS[obj.badges.typeIcon].includes('<svg'),
      `Missing SPACE_BADGE_SVGS icon "${obj.badges.typeIcon}" for ${obj.id}`,
    );
  }
});

test('Planet visual badges: Sun + all 8 Solar System planets have valid structured badge metadata', () => {
  assert.equal(SOLAR_KEYS.length, 9);
  const validSizes = new Set(['smaller', 'same', 'giant', 'huge']);
  const validTypes = new Set(['star', 'rocky', 'gas_giant', 'ice_giant']);
  const validTemps = new Set(['hot', 'mild', 'freezing']);

  for (const key of SOLAR_KEYS) {
    const badge = PLANET_BADGES[key];
    assert.ok(badge, `Missing PLANET_BADGES entry for "${key}"`);
    assert.ok(validSizes.has(badge.sizeVsEarth), `Invalid sizeVsEarth for "${key}": ${badge.sizeVsEarth}`);
    assert.ok(validTypes.has(badge.type), `Invalid type for "${key}": ${badge.type}`);
    assert.ok(validTemps.has(badge.temperature), `Invalid temperature for "${key}": ${badge.temperature}`);
    assert.ok(typeof badge.moons === 'string' && badge.moons.length > 0);
    assert.ok(typeof badge.earthDotR === 'number' && badge.earthDotR > 0);
    assert.ok(typeof badge.bodyDotR === 'number' && badge.bodyDotR > 0);

    // Every badge label must resolve cleanly in both BG and EN dictionaries
    for (const dict of [bgDict, enDict]) {
      assert.ok(typeof lookupKey(dict, `explore.badges.size.${badge.sizeVsEarth}`) === 'string');
      assert.ok(typeof lookupKey(dict, `explore.badges.type.${badge.type}`) === 'string');
      assert.ok(typeof lookupKey(dict, `explore.badges.temp.${badge.temperature}`) === 'string');
      assert.ok(typeof lookupKey(dict, `explore.badges.moons.${badge.moons}`) === 'string');
    }
  }

  // All 25 combined destinations exist for Rocket Launch & Space Quiz
  assert.equal(ALL_SPACE_DESTINATIONS.length, 25);
  assert.ok(SPACE_BADGE_SVGS.rocket_launch.includes('<svg'));
});

test('Space Quiz generator (createSpaceQuizQuestion): 4 distinct visual options always containing target', () => {
  assert.ok(SPACE_QUIZ_POOL.length >= 6);
  const hasSolar = SPACE_QUIZ_POOL.some((q) => q.targetKind === 'solar');
  const hasDeepSpace = SPACE_QUIZ_POOL.some((q) => q.targetKind === 'deepSpace');
  assert.equal(hasSolar, true, 'Space Quiz pool must cover Solar System planets');
  assert.equal(hasDeepSpace, true, 'Space Quiz pool must cover Deep Space objects');

  for (let seed = 1; seed <= 25; seed += 1) {
    const q = createSpaceQuizQuestion(SPACE_QUIZ_POOL, seed * 7919);
    assert.equal(q.options.length, 4);

    const optionIds = q.options.map((opt) => opt.id);
    assert.equal(new Set(optionIds).size, 4, 'All 4 quiz options must be distinct');
    assert.ok(optionIds.includes(q.targetId), 'Quiz options must always include the exact target');

    for (const opt of q.options) {
      assert.ok(opt.svg.includes('<svg') && opt.svg.includes('</svg>'));
      assert.ok(typeof lookupKey(bgDict, opt.labelKey) === 'string');
      assert.ok(typeof lookupKey(enDict, opt.labelKey) === 'string');
    }

    // Question audio/i18n key must exist in both BG and EN
    assert.ok(typeof lookupKey(bgDict, q.questionKey) === 'string');
    assert.ok(typeof lookupKey(enDict, q.questionKey) === 'string');
  }
});

test('Animal Kingdom: strictly 6 classifications and strictly 60 animals (14+10+10+8+10+8) with full metadata', () => {
  assert.equal(ANIMAL_GROUPS.length, 6);
  assert.deepEqual(
    ANIMAL_GROUPS.map((g) => g.id),
    ['mammals', 'farm_pets', 'birds', 'reptiles_amphibians', 'marine', 'insects'],
  );

  for (const grp of ANIMAL_GROUPS) {
    assert.ok(ANIMAL_GROUP_SVGS[grp.id].includes('<svg'));
    assert.ok(typeof lookupKey(bgDict, `learn.animalKingdom.groups.${grp.id}`) === 'string');
    assert.ok(typeof lookupKey(enDict, `learn.animalKingdom.groups.${grp.id}`) === 'string');
  }

  assert.equal(ANIMALS.length, 60);
  assert.equal(new Set(ANIMALS.map((a) => a.id)).size, 60);

  const countsByGroup = {};
  const validGroupIds = new Set(ANIMAL_GROUPS.map((g) => g.id));
  const validHabitats = new Set(ANIMAL_HABITATS.map((h) => h.id));
  const validDiets = new Set(ANIMAL_DIETS);

  for (const animal of ANIMALS) {
    assert.ok(validGroupIds.has(animal.groupId), `Invalid groupId "${animal.groupId}" for ${animal.id}`);
    countsByGroup[animal.groupId] = (countsByGroup[animal.groupId] || 0) + 1;

    assert.ok(
      Array.isArray(animal.habitats) && animal.habitats.length >= 1,
      `Animal "${animal.id}" must have a non-empty habitat array`,
    );
    for (const hab of animal.habitats) {
      assert.ok(validHabitats.has(hab), `Invalid habitat "${hab}" for ${animal.id}`);
      assert.ok(HABITAT_SVGS[hab].includes('<svg'));
    }

    assert.ok(validDiets.has(animal.diet), `Invalid diet "${animal.diet}" for ${animal.id}`);
    assert.ok(DIET_SVGS[animal.diet].includes('<svg'));

    assert.ok(
      typeof animal.svg === 'string' && animal.svg.includes('<svg') && animal.svg.includes('</svg>'),
      `Invalid SVG for animal "${animal.id}"`,
    );
    assert.equal(animal.svg, ANIMAL_SVGS[animal.id]);
    assert.equal(animal.audioKey, `learn.animalKingdom.animals.${animal.id}`);

    for (const [lang, dict] of [
      ['bg', bgDict],
      ['en', enDict],
    ]) {
      const entry = lookupKey(dict, animal.audioKey);
      assert.ok(entry && typeof entry === 'object', `Missing ${lang} animal entry ${animal.audioKey}`);
      assert.ok(typeof entry.name === 'string' && entry.name.trim().length > 0);
      assert.ok(typeof entry.spoken === 'string' && entry.spoken.trim().length > 0);
      assert.ok(Array.isArray(entry.facts) && entry.facts.length === 2);
    }
  }

  assert.deepEqual(countsByGroup, {
    mammals: 14,
    farm_pets: 10,
    birds: 10,
    reptiles_amphibians: 8,
    marine: 10,
    insects: 8,
  });
});

test('Animal Quiz generator (createAnimalQuizQuestion): covers group & habitat modes including dual-habitat grading', () => {
  // Group mode: 4 distinct classification choices always containing the animal's group
  for (let seed = 1; seed <= 20; seed += 1) {
    const q = createAnimalQuizQuestion('group', seed * 1013);
    assert.equal(q.mode, 'group');
    assert.equal(q.promptKey, 'learn.animalKingdom.quizGroupPrompt');
    assert.equal(q.choices.length, 4);

    const choiceIds = q.choices.map((c) => c.id);
    assert.equal(new Set(choiceIds).size, 4);
    assert.ok(choiceIds.includes(q.animal.groupId));
    assert.equal(isAnimalQuizAnswerCorrect(q, q.animal.groupId), true);
    assert.equal(q.isCorrect(q.animal.groupId), true);

    const wrongId = choiceIds.find((id) => id !== q.animal.groupId);
    assert.equal(isAnimalQuizAnswerCorrect(q, wrongId), false);
    assert.equal(q.isCorrect(wrongId), false);
  }

  // Habitat mode: dual-habitat animals must accept ANY of their valid habitats as correct
  const dualHabitatChecks = [
    { id: 'frog', expected: ['land', 'water'], wrong: 'air' },
    { id: 'turtle', expected: ['land', 'water'], wrong: 'air' },
    { id: 'penguin', expected: ['land', 'water'], wrong: 'air' },
    { id: 'crocodile', expected: ['land', 'water'], wrong: 'air' },
  ];

  for (const spec of dualHabitatChecks) {
    const q = createAnimalQuizQuestion('habitat', 42, { animalId: spec.id });
    assert.equal(q.mode, 'habitat');
    assert.equal(q.promptKey, 'learn.animalKingdom.quizHabitatPrompt');
    assert.deepEqual(
      q.choices.map((c) => c.id),
      ['land', 'water', 'air'],
    );
    for (const validHab of spec.expected) {
      assert.equal(
        isAnimalQuizAnswerCorrect(q, validHab),
        true,
        `${spec.id} must accept "${validHab}" as a valid habitat`,
      );
      assert.equal(q.isCorrect(validHab), true);
    }
    assert.equal(
      isAnimalQuizAnswerCorrect(q, spec.wrong),
      false,
      `${spec.id} must reject "${spec.wrong}"`,
    );
  }

  // Single-habitat animals (e.g. shark -> water only)
  const sharkQ = createAnimalQuizQuestion('habitat', 99, { animalId: 'shark' });
  assert.equal(isAnimalQuizAnswerCorrect(sharkQ, 'water'), true);
  assert.equal(isAnimalQuizAnswerCorrect(sharkQ, 'land'), false);
  assert.equal(isAnimalQuizAnswerCorrect(sharkQ, 'air'), false);
});
