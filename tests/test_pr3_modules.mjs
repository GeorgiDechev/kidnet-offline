/**
 * Automated Node unit tests for PR 3 pure logic modules:
 * - Alphabet Explorer data integrity (30 BG Cyrillic, 26 EN Latin) & quiz generator
 * - Counting 1–10 round generator across all 4 themes
 * - Shadow Match round generator
 * - Shape & Color Sorting round generator & answer validator
 * - Coloring Book template validator (6 templates, >= 5 unique data-region elements)
 * - Vehicles SVG library completeness (8 vehicles)
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  VEHICLE_KEYS,
  VEHICLE_SVGS,
  ALPHABET_ICON_SVGS,
  SHADOW_ITEMS,
  COUNTING_THEME_SVGS,
} from '../js/data/svg_library.js';
import { getAlphabetData, generateAlphabetQuizRound } from '../js/modules/alphabet.js';
import { COUNTING_THEMES, generateCountingRound } from '../js/modules/counting.js';
import { generateShadowRound } from '../js/modules/shadow_match.js';
import {
  SORT_COLORS,
  SORT_SHAPES,
  generateSortingRound,
  checkSortingAnswer,
} from '../js/modules/sorting.js';
import { COLORING_TEMPLATES, validateColoringTemplates } from '../js/modules/coloring.js';

test('Vehicles data integrity: 18 distinct vehicles (preserving all 8 originals) all have transparent inline SVG artwork', () => {
  assert.equal(VEHICLE_KEYS.length, 18);
  assert.equal(new Set(VEHICLE_KEYS).size, 18);
  for (const orig of ['fire_truck', 'police_car', 'excavator', 'train', 'airplane', 'boat', 'rocket', 'bicycle']) {
    assert.ok(VEHICLE_KEYS.includes(orig), `Original vehicle "${orig}" must remain in VEHICLE_KEYS`);
  }
  for (const key of VEHICLE_KEYS) {
    const svg = VEHICLE_SVGS[key];
    assert.equal(typeof svg, 'string', `Missing SVG for vehicle "${key}"`);
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Invalid SVG markup for "${key}"`);
  }
});

test('Alphabet data integrity: 30 BG Cyrillic and 26 EN Latin letters with valid icons and audio keys', () => {
  const bgLetters = getAlphabetData('bg');
  const enLetters = getAlphabetData('en');

  assert.equal(bgLetters.length, 30);
  assert.equal(enLetters.length, 26);
  assert.equal(bgLetters[0].letter, 'А');
  assert.equal(bgLetters[29].letter, 'Я');
  assert.equal(enLetters[0].letter, 'A');
  assert.equal(enLetters[25].letter, 'Z');

  for (const [lang, list] of [
    ['bg', bgLetters],
    ['en', enLetters],
  ]) {
    const seenLetters = new Set();
    const seenAudioKeys = new Set();
    for (const entry of list) {
      assert.equal(typeof entry.letter, 'string');
      assert.equal(entry.letter.length, 1);
      assert.ok(!seenLetters.has(entry.letter), `Duplicate letter ${entry.letter} in ${lang}`);
      seenLetters.add(entry.letter);

      assert.ok(typeof entry.word === 'string' && entry.word.trim().length > 0);
      assert.ok(typeof entry.spoken === 'string' && entry.spoken.trim().length > 0);
      assert.ok(
        Object.prototype.hasOwnProperty.call(ALPHABET_ICON_SVGS, entry.icon),
        `Missing ALPHABET_ICON_SVGS entry for "${entry.icon}" (${lang} ${entry.letter})`,
      );
      assert.ok(entry.audioKey.startsWith('learn.alphabet.letters.'));
      assert.ok(!seenAudioKeys.has(entry.audioKey));
      seenAudioKeys.add(entry.audioKey);
    }

    const round = generateAlphabetQuizRound(lang, 42);
    assert.equal(round.options.length, 4);
    assert.equal(new Set(round.options.map((o) => o.id)).size, 4);
    assert.ok(round.options.some((o) => o.id === round.target.id));
  }
});

test('Counting 1–10 generator returns valid range, theme, and 4 distinct choices including answer', () => {
  assert.deepEqual(COUNTING_THEMES, ['stars', 'apples', 'rockets', 'dinosaurs']);
  for (const theme of COUNTING_THEMES) {
    assert.ok(COUNTING_THEME_SVGS[theme].includes('<svg'));
    for (let seed = 1; seed <= 25; seed += 1) {
      const round = generateCountingRound(seed * 17, theme);
      assert.equal(round.theme, theme);
      assert.ok(Number.isInteger(round.count) && round.count >= 1 && round.count <= 10);
      assert.equal(round.choices.length, 4);
      assert.equal(new Set(round.choices).size, 4);
      assert.ok(round.choices.every((c) => Number.isInteger(c) && c >= 1 && c <= 10));
      assert.ok(round.choices.includes(round.count));
    }
  }
});

test('Shadow Match generator produces valid target and distinct options containing target', () => {
  assert.ok(SHADOW_ITEMS.length >= 12);
  for (let roundIdx = 0; roundIdx < 20; roundIdx += 1) {
    const optionCount = roundIdx % 2 === 0 ? 4 : 3;
    const round = generateShadowRound(roundIdx, optionCount);
    assert.equal(round.options.length, optionCount);
    assert.equal(new Set(round.options.map((o) => o.id)).size, optionCount);
    assert.ok(round.options.some((o) => o.id === round.target.id));
    assert.ok(round.target.svg.includes('<svg') && round.target.svg.includes('</svg>'));
  }
});

test('Shape & Color Sorting generator validates categories, baskets, and answer checking', () => {
  const validColorIds = new Set(SORT_COLORS.map((c) => c.id));
  const validShapes = new Set(SORT_SHAPES);

  for (let idx = 0; idx < 16; idx += 1) {
    const colorRound = generateSortingRound('color', idx);
    assert.equal(colorRound.mode, 'color');
    assert.equal(colorRound.baskets.length, 4);
    assert.ok(validColorIds.has(colorRound.item.color));
    assert.ok(validShapes.has(colorRound.item.shape));
    assert.equal(colorRound.expectedBasketId, colorRound.item.color);
    assert.equal(checkSortingAnswer(colorRound, colorRound.item.color), true);
    const wrongColor = SORT_COLORS.find((c) => c.id !== colorRound.item.color).id;
    assert.equal(checkSortingAnswer(colorRound, wrongColor), false);

    const shapeRound = generateSortingRound('shape', idx);
    assert.equal(shapeRound.mode, 'shape');
    assert.equal(shapeRound.baskets.length, 4);
    assert.equal(shapeRound.expectedBasketId, shapeRound.item.shape);
    assert.equal(checkSortingAnswer(shapeRound, shapeRound.item.shape), true);
    const wrongShape = SORT_SHAPES.find((s) => s !== shapeRound.item.shape);
    assert.equal(checkSortingAnswer(shapeRound, wrongShape), false);
  }
});

test('Coloring Book validator confirms >= 6 valid templates (preserving all 6 originals) each with >= 5 distinct data-region elements', () => {
  assert.ok(COLORING_TEMPLATES.length >= 6);
  const templateIds = COLORING_TEMPLATES.map((tpl) => tpl.id);
  for (const orig of ['dino', 'rocket', 'whale', 'firetruck', 'butterfly', 'castle']) {
    assert.ok(templateIds.includes(orig), `Original coloring template "${orig}" must remain intact`);
  }
  const result = validateColoringTemplates(COLORING_TEMPLATES);
  assert.equal(result.ok, true, `Validation errors: ${result.errors.join('; ')}`);

  // Negative check: reject template with fewer than 5 regions
  const badCheck = validateColoringTemplates([
    { id: 'only-one', svg: '<svg><rect data-region="a"/></svg>' },
  ]);
  assert.equal(badCheck.ok, false);
});
