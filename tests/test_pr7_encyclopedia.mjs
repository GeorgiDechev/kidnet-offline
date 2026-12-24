/**
 * Automated Node unit tests for PR 7 — Mega Real-Photo Encyclopedia (111 WebP photos):
 * 1. Animal Kingdom 2.0: strictly 6 classifications and 60 unique animals
 *    (14 + 10 + 10 + 8 + 10 + 8), preserving all 21 original IDs, valid habitats/diets,
 *    and valid `photoKey` entries present in `assets/photos/manifest.json`.
 * 2. Space 2.0: strictly 9 Solar System + 16 Deep Space = 25 unique cosmic objects,
 *    all mapped to valid `photoKey` entries in `assets/photos/manifest.json`.
 * 3. Vehicles & Machines 2.0: strictly 18 unique vehicles preserving all 8 original IDs,
 *    all mapped to valid `photoKey` entries.
 * 4. Nature Wonders: strictly 8 unique wonders with valid `photoKey` entries and a
 *    3-question visual mini-quiz in BG and EN.
 * 5. Complete 111/111 photo coverage in `assets/photos/manifest.json`, zero external
 *    URLs inside `assets/photos/manifest.json`, and valid RIFF/WEBP magic bytes on disk.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import bgDict from '../js/i18n/bg.js';
import enDict from '../js/i18n/en.js';
import {
  ANIMALS,
  ANIMAL_DIETS,
  ANIMAL_GROUPS,
  ANIMAL_HABITATS,
} from '../js/modules/animal_kingdom.js';
import { SOLAR_OBJECTS } from '../js/modules/explore.js';
import {
  ALL_SPACE_DESTINATIONS,
  DEEP_SPACE_OBJECTS,
  SOLAR_KEYS,
} from '../js/modules/deep_space.js';
import { VEHICLES, VEHICLE_KEYS } from '../js/modules/vehicles.js';
import { NATURE_WONDERS, NATURE_WONDER_KEYS } from '../js/modules/learn.js';
import { getMediaMode, resolvePhotoRelPath, setMediaMode } from '../js/core/media.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PHOTO_MANIFEST_PATH = path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json');
const PHOTO_MANIFEST_RAW = fs.readFileSync(PHOTO_MANIFEST_PATH, 'utf8');
const PHOTO_MANIFEST = JSON.parse(PHOTO_MANIFEST_RAW);

const ORIGINAL_21_ANIMALS = [
  'lion', 'elephant', 'bear', 'dolphin', 'giraffe',
  'eagle', 'penguin', 'owl', 'parrot',
  'crocodile', 'turtle', 'chameleon', 'frog',
  'shark', 'octopus', 'whale', 'clownfish',
  'bee', 'butterfly', 'ladybug', 'ant',
];

const ORIGINAL_10_DEEP_SPACE = [
  'moon', 'pluto', 'comet', 'asteroid', 'black_hole',
  'milky_way', 'nebula', 'supernova', 'mars_rover', 'space_station',
];

const ORIGINAL_8_VEHICLES = [
  'fire_truck', 'police_car', 'excavator', 'train',
  'airplane', 'boat', 'rocket', 'bicycle',
];

test('PR 7 Animal Kingdom 2.0: strictly 6 classifications and 60 unique animals (14+10+10+8+10+8) with valid photoKeys', () => {
  assert.equal(ANIMAL_GROUPS.length, 6);
  assert.deepEqual(
    ANIMAL_GROUPS.map((g) => g.id),
    ['mammals', 'farm_pets', 'birds', 'reptiles_amphibians', 'marine', 'insects'],
  );

  assert.equal(ANIMALS.length, 60);
  const ids = ANIMALS.map((a) => a.id);
  assert.equal(new Set(ids).size, 60);

  for (const origId of ORIGINAL_21_ANIMALS) {
    assert.ok(ids.includes(origId), `Original PR 6 animal ID "${origId}" must be preserved`);
  }

  const validHabitats = new Set(ANIMAL_HABITATS.map((h) => h.id));
  const validDiets = new Set(ANIMAL_DIETS);
  const counts = {};

  for (const animal of ANIMALS) {
    counts[animal.groupId] = (counts[animal.groupId] || 0) + 1;
    assert.ok(Array.isArray(animal.habitats) && animal.habitats.length >= 1);
    for (const h of animal.habitats) {
      assert.ok(validHabitats.has(h), `Invalid habitat "${h}" on ${animal.id}`);
    }
    assert.ok(validDiets.has(animal.diet), `Invalid diet "${animal.diet}" on ${animal.id}`);
    assert.equal(animal.photoKey, `animals.${animal.id}`);
    assert.ok(
      Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, animal.photoKey),
      `Missing photo manifest entry for ${animal.photoKey}`,
    );
  }

  assert.deepEqual(counts, {
    mammals: 14,
    farm_pets: 10,
    birds: 10,
    reptiles_amphibians: 8,
    marine: 10,
    insects: 8,
  });
});

test('PR 7 Space 2.0: strictly 9 Solar System + 16 Deep Space = 25 cosmic objects with valid photoKeys', () => {
  assert.equal(SOLAR_KEYS.length, 9);
  assert.equal(SOLAR_OBJECTS.length, 9);
  assert.equal(DEEP_SPACE_OBJECTS.length, 16);
  assert.equal(ALL_SPACE_DESTINATIONS.length, 25);

  const allIds = ALL_SPACE_DESTINATIONS.map((d) => d.id);
  assert.equal(new Set(allIds).size, 25);

  const dsIds = DEEP_SPACE_OBJECTS.map((d) => d.id);
  for (const origId of ORIGINAL_10_DEEP_SPACE) {
    assert.ok(dsIds.includes(origId), `Original Deep Space ID "${origId}" must be preserved`);
  }

  for (const obj of SOLAR_OBJECTS) {
    assert.equal(obj.photoKey, `space.${obj.key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, obj.photoKey));
  }

  for (const dest of ALL_SPACE_DESTINATIONS) {
    assert.equal(dest.photoKey, `space.${dest.id}`);
    assert.ok(
      Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, dest.photoKey),
      `Missing photo manifest entry for ${dest.photoKey}`,
    );
  }
});

test('PR 7 Vehicles 2.0: strictly 18 unique vehicles preserving all 8 originals with valid photoKeys', () => {
  assert.equal(VEHICLE_KEYS.length, 18);
  assert.equal(VEHICLES.length, 18);
  assert.equal(new Set(VEHICLE_KEYS).size, 18);

  for (const origId of ORIGINAL_8_VEHICLES) {
    assert.ok(VEHICLE_KEYS.includes(origId), `Original vehicle ID "${origId}" must be preserved`);
  }

  for (const v of VEHICLES) {
    assert.equal(v.photoKey, `vehicles.${v.id}`);
    assert.ok(v.svg.includes('<svg') && v.svg.includes('</svg>'));
    assert.ok(
      Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, v.photoKey),
      `Missing photo manifest entry for ${v.photoKey}`,
    );
    for (const dict of [bgDict, enDict]) {
      const item = dict.explore.vehicles.items[v.id];
      assert.ok(item && typeof item.name === 'string' && item.name.length > 0);
      assert.ok(typeof item.fact === 'string' && item.fact.length > 0);
    }
  }
});

test('PR 7 Nature Wonders: strictly 8 unique wonders with valid photoKeys and 3-question BG/EN mini-quiz', () => {
  assert.equal(NATURE_WONDER_KEYS.length, 8);
  assert.equal(NATURE_WONDERS.length, 8);
  assert.equal(new Set(NATURE_WONDER_KEYS).size, 8);

  for (const w of NATURE_WONDERS) {
    assert.equal(w.photoKey, `nature_wonders.${w.id}`);
    assert.ok(w.svg.includes('<svg') && w.svg.includes('</svg>'));
    assert.ok(
      Object.prototype.hasOwnProperty.call(PHOTO_MANIFEST.photos, w.photoKey),
      `Missing photo manifest entry for ${w.photoKey}`,
    );
    for (const dict of [bgDict, enDict]) {
      const entry = dict.learn.categories.nature_wonders.items[w.id];
      assert.ok(entry && typeof entry.name === 'string' && entry.name.length > 0);
      assert.ok(typeof entry.fact === 'string' && entry.fact.length > 0);
    }
  }

  for (const dict of [bgDict, enDict]) {
    const nw = dict.learn.categories.nature_wonders;
    assert.ok(typeof nw.prompt === 'string' && nw.prompt.length > 0);
    assert.equal(nw.quiz.length, 3);
    for (const q of nw.quiz) {
      assert.ok(typeof q.prompt === 'string' && q.prompt.length > 0);
      assert.equal(q.choices.length, 3);
      assert.ok(q.choices.includes(q.answer));
      assert.ok(NATURE_WONDER_KEYS.includes(q.answer));
    }
  }
});

test('PR 7 Complete 111/111 photo manifest coverage, zero external URLs, valid RIFF/WEBP files, and media helpers', () => {
  assert.equal(/https?:\/\//i.test(PHOTO_MANIFEST_RAW), false, 'assets/photos/manifest.json must contain ZERO external URLs');

  const allCatalogPhotoKeys = [
    ...ANIMALS.map((a) => a.photoKey),
    ...ALL_SPACE_DESTINATIONS.map((s) => s.photoKey),
    ...VEHICLES.map((v) => v.photoKey),
    ...NATURE_WONDERS.map((w) => w.photoKey),
  ];

  assert.equal(allCatalogPhotoKeys.length, 111);
  assert.equal(new Set(allCatalogPhotoKeys).size, 111);
  assert.equal(Object.keys(PHOTO_MANIFEST.photos).length, 111);

  for (const photoKey of allCatalogPhotoKeys) {
    const entry = PHOTO_MANIFEST.photos[photoKey];
    assert.ok(entry, `Missing photoKey "${photoKey}" in assets/photos/manifest.json`);
    assert.equal(resolvePhotoRelPath(photoKey), entry.path);
    assert.ok(entry.path.startsWith('assets/photos/') && entry.path.endsWith('.webp'));
    assert.equal(entry.width, 640);
    assert.equal(entry.height, 480);
    assert.ok(typeof entry.credit === 'string' && entry.credit.length > 0);
    assert.equal(/https?:\/\//i.test(entry.credit), false);

    const diskPath = path.join(REPO_ROOT, entry.path);
    assert.ok(fs.existsSync(diskPath), `Missing WebP file on disk: ${entry.path}`);
    const buf = fs.readFileSync(diskPath);
    assert.ok(buf.length > 500, `Suspiciously tiny WebP file: ${entry.path}`);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP');
  }

  // Pure media mode state helper defaults to 'photo' and switches cleanly
  assert.equal(getMediaMode(), 'photo');
  assert.equal(setMediaMode('drawing'), 'drawing');
  assert.equal(getMediaMode(), 'drawing');
  assert.equal(setMediaMode('photo'), 'photo');
});
