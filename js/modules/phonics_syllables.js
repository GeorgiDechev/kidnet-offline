/**
 * Offline KidNet — Learn Sub-module: Phonics & Syllable Train BG/EN (PR #16).
 *
 * Bridges the gap between Alphabet Explorer (PR #3) and Word Builder (PR #10)
 * for ages 4.5–6 with ZERO new WebP photos:
 *
 * 1. Submode 1 — "Which Sound Does It Start With?" (Initial Sound / Phonemic Awareness):
 *    - Reuses verified entries from the existing 123-photo offline WebP catalog
 *      (`js/core/media.js`), their existing spoken word MP3 clips, and existing
 *      Alphabet Explorer letter MP3 clips.
 *    - Displays a large target letter/sound with a "Hear sound" button and 3–4
 *      real photo cards where distractors are strictly guaranteed to start with
 *      DIFFERENT initial letters on the active language (never two valid answers).
 *    - Each card includes a dedicated small audio speaker button so the child
 *      can listen to the word before picking.
 *    - Integrates `scaffolding.js` (after 2 consecutive errors dims 1–2 wrong
 *      cards and highlights the initial letter gently without punishment) +
 *      `sfx.js` + per-module mastery tracking.
 *
 * 2. Submode 2 — "Syllable Train" (2-Syllable Words BG/EN):
 *    - Curated banks of 15 BG and 13 EN simple 2-syllable words mapped 100% to
 *      existing WebP photos and existing spoken word MP3 clips, using a compact
 *      set of 24 unique syllable MP3 clips per language.
 *    - Colorful inline SVG locomotive displaying the target real WebP photo +
 *      2 open wagons (`[Wagon 1] — [Wagon 2]`) and 3–4 large syllable tiles.
 *    - Tapping a tile speaks the syllable clip and loads it into the next open
 *      wagon; tapping a filled wagon returns it cleanly.
 *    - Completing the 2 wagons plays a smooth train glide (`prefers-reduced-motion`
 *      safe), speaks Syllable 1 + Syllable 2 + the full existing word MP3 clip
 *      via `speakKeySequence`, and plays `playSuccess()`.
 *    - Completing a 5-task round awards a Sticker Album star via
 *      `awardActivityStar('phonics_syllables', 1)` and records mastery.
 */

import { getLang, t } from '../core/i18n.js';
import {
  speakKey,
  speakKeySequence,
  stopSpeech,
  registerAudioStopHook,
} from '../core/audio.js';
import {
  playTap,
  playSuccess,
  playGentleTryAgain,
  playCelebration,
} from '../core/sfx.js';
import {
  preloadPhotoManifest,
  renderMediaVisualHtml,
  attachMediaBehaviors,
} from '../core/media.js';
import {
  awardActivityStar,
  getState,
  recordModuleMastery,
  getModuleMastery,
} from '../core/state.js';
import { createQuestionScaffold } from '../core/scaffolding.js';
import { getAlphabetData } from './alphabet.js';
import { ANIMAL_SVGS, NATURE_WONDER_SVGS } from '../data/space_animal_svgs.js';
import { VEHICLES } from './vehicles.js';
import { renderSolarThumbSvg } from './deep_space.js';

/** Number of questions / words per completed round. */
export const PHONICS_ROUND_LENGTH = 5;

/** Supported Phonics & Syllables submodes. */
export const PHONICS_MODES = Object.freeze(['initial', 'syllables']);

/**
 * Compact map of unique 2-syllable pieces to their pre-generated MP3 audio keys
 * (24 unique syllables per language for 100% BG/EN audio manifest parity).
 */
export const SYLLABLE_AUDIO_KEYS = Object.freeze({
  bg: Object.freeze({
    ЖА: 'learn.phonics.syllables.s01',
    БА: 'learn.phonics.syllables.s02',
    ГЕР: 'learn.phonics.syllables.s03',
    КО: 'learn.phonics.syllables.s04',
    ЗА: 'learn.phonics.syllables.s05',
    ЕК: 'learn.phonics.syllables.s06',
    РАБ: 'learn.phonics.syllables.s07',
    КОТ: 'learn.phonics.syllables.s08',
    КА: 'learn.phonics.syllables.s09',
    МЕЧ: 'learn.phonics.syllables.s10',
    ЗЕБ: 'learn.phonics.syllables.s11',
    РА: 'learn.phonics.syllables.s12',
    КОБ: 'learn.phonics.syllables.s13',
    ТУ: 'learn.phonics.syllables.s14',
    КАН: 'learn.phonics.syllables.s15',
    ВУЛ: 'learn.phonics.syllables.s16',
    ПАН: 'learn.phonics.syllables.s17',
    ДА: 'learn.phonics.syllables.s18',
    ТИ: 'learn.phonics.syllables.s19',
    ГЪР: 'learn.phonics.syllables.s20',
    КУ: 'learn.phonics.syllables.s21',
    ЧЕ: 'learn.phonics.syllables.s22',
    ДЕЛ: 'learn.phonics.syllables.s23',
    ФИН: 'learn.phonics.syllables.s24',
  }),
  en: Object.freeze({
    TI: 'learn.phonics.syllables.s01',
    GER: 'learn.phonics.syllables.s02',
    ZE: 'learn.phonics.syllables.s03',
    BRA: 'learn.phonics.syllables.s04',
    CO: 'learn.phonics.syllables.s05',
    RAB: 'learn.phonics.syllables.s06',
    BIT: 'learn.phonics.syllables.s07',
    TUR: 'learn.phonics.syllables.s08',
    TLE: 'learn.phonics.syllables.s09',
    DOL: 'learn.phonics.syllables.s10',
    PHIN: 'learn.phonics.syllables.s11',
    PEN: 'learn.phonics.syllables.s12',
    GUIN: 'learn.phonics.syllables.s13',
    ROCK: 'learn.phonics.syllables.s14',
    ET: 'learn.phonics.syllables.s15',
    COM: 'learn.phonics.syllables.s16',
    TRAC: 'learn.phonics.syllables.s17',
    TOR: 'learn.phonics.syllables.s18',
    PAR: 'learn.phonics.syllables.s19',
    ROT: 'learn.phonics.syllables.s20',
    RAIN: 'learn.phonics.syllables.s21',
    BOW: 'learn.phonics.syllables.s22',
    SEA: 'learn.phonics.syllables.s23',
    HORSE: 'learn.phonics.syllables.s24',
  }),
});

/**
 * Curated Initial Sound catalog mapped 100% to verified WebP photos and
 * existing word MP3 clips across wide distinct initial letters in BG and EN.
 */
export const PHONICS_INITIAL_CATALOG = Object.freeze({
  bg: Object.freeze([
    { id: 'shark', word: 'Акула', initialLetter: 'А', photoKey: 'animals.shark', audioKey: 'learn.animalKingdom.animals.shark', titleKey: 'learn.animalKingdom.animals.shark.name' },
    { id: 'owl', word: 'Бухал', initialLetter: 'Б', photoKey: 'animals.owl', audioKey: 'learn.animalKingdom.animals.owl', titleKey: 'learn.animalKingdom.animals.owl.name' },
    { id: 'excavator', word: 'Багер', initialLetter: 'Б', photoKey: 'vehicles.excavator', audioKey: 'explore.vehicles.items.excavator', titleKey: 'explore.vehicles.items.excavator.name' },
    { id: 'wolf', word: 'Вълк', initialLetter: 'В', photoKey: 'animals.wolf', audioKey: 'learn.animalKingdom.animals.wolf', titleKey: 'learn.animalKingdom.animals.wolf.name' },
    { id: 'train', word: 'Влак', initialLetter: 'В', photoKey: 'vehicles.train', audioKey: 'explore.vehicles.items.train', titleKey: 'explore.vehicles.items.train.name' },
    { id: 'volcano', word: 'Вулкан', initialLetter: 'В', photoKey: 'nature_wonders.volcano', audioKey: 'learn.categories.nature_wonders.items.volcano', titleKey: 'learn.categories.nature_wonders.items.volcano.name' },
    { id: 'cheetah', word: 'Гепард', initialLetter: 'Г', photoKey: 'animals.cheetah', audioKey: 'learn.animalKingdom.animals.cheetah', titleKey: 'learn.animalKingdom.animals.cheetah.name' },
    { id: 'dolphin', word: 'Делфин', initialLetter: 'Д', photoKey: 'animals.dolphin', audioKey: 'learn.animalKingdom.animals.dolphin', titleKey: 'learn.animalKingdom.animals.dolphin.name' },
    { id: 'rainbow', word: 'Дъга', initialLetter: 'Д', photoKey: 'nature_wonders.rainbow', audioKey: 'learn.categories.nature_wonders.items.rainbow', titleKey: 'learn.categories.nature_wonders.items.rainbow.name' },
    { id: 'frog', word: 'Жаба', initialLetter: 'Ж', photoKey: 'animals.frog', audioKey: 'learn.animalKingdom.animals.frog', titleKey: 'learn.animalKingdom.animals.frog.name' },
    { id: 'giraffe', word: 'Жираф', initialLetter: 'Ж', photoKey: 'animals.giraffe', audioKey: 'learn.animalKingdom.animals.giraffe', titleKey: 'learn.animalKingdom.animals.giraffe.name' },
    { id: 'zebra', word: 'Зебра', initialLetter: 'З', photoKey: 'animals.zebra', audioKey: 'learn.animalKingdom.animals.zebra', titleKey: 'learn.animalKingdom.animals.zebra.name' },
    { id: 'rabbit', word: 'Заек', initialLetter: 'З', photoKey: 'animals.rabbit', audioKey: 'learn.animalKingdom.animals.rabbit', titleKey: 'learn.animalKingdom.animals.rabbit.name' },
    { id: 'iguana', word: 'Игуана', initialLetter: 'И', photoKey: 'animals.iguana', audioKey: 'learn.animalKingdom.animals.iguana', titleKey: 'learn.animalKingdom.animals.iguana.name' },
    { id: 'cat', word: 'Котка', initialLetter: 'К', photoKey: 'animals.cat', audioKey: 'learn.animalKingdom.animals.cat', titleKey: 'learn.animalKingdom.animals.cat.name' },
    { id: 'dog', word: 'Куче', initialLetter: 'К', photoKey: 'animals.dog', audioKey: 'learn.animalKingdom.animals.dog', titleKey: 'learn.animalKingdom.animals.dog.name' },
    { id: 'horse', word: 'Кон', initialLetter: 'К', photoKey: 'animals.horse', audioKey: 'learn.animalKingdom.animals.horse', titleKey: 'learn.animalKingdom.animals.horse.name' },
    { id: 'whale', word: 'Кит', initialLetter: 'К', photoKey: 'animals.whale', audioKey: 'learn.animalKingdom.animals.whale', titleKey: 'learn.animalKingdom.animals.whale.name' },
    { id: 'lion', word: 'Лъв', initialLetter: 'Л', photoKey: 'animals.lion', audioKey: 'learn.animalKingdom.animals.lion', titleKey: 'learn.animalKingdom.animals.lion.name' },
    { id: 'swan', word: 'Лебед', initialLetter: 'Л', photoKey: 'animals.swan', audioKey: 'learn.animalKingdom.animals.swan', titleKey: 'learn.animalKingdom.animals.swan.name' },
    { id: 'bear', word: 'Мечка', initialLetter: 'М', photoKey: 'animals.bear', audioKey: 'learn.animalKingdom.animals.bear', titleKey: 'learn.animalKingdom.animals.bear.name' },
    { id: 'ant', word: 'Мравка', initialLetter: 'М', photoKey: 'animals.ant', audioKey: 'learn.animalKingdom.animals.ant', titleKey: 'learn.animalKingdom.animals.ant.name' },
    { id: 'mars', word: 'Марс', initialLetter: 'М', photoKey: 'space.mars', audioKey: 'explore.objects.mars', titleKey: 'explore.objects.mars.name' },
    { id: 'rhino', word: 'Носорог', initialLetter: 'Н', photoKey: 'animals.rhino', audioKey: 'learn.animalKingdom.animals.rhino', titleKey: 'learn.animalKingdom.animals.rhino.name' },
    { id: 'eagle', word: 'Орел', initialLetter: 'О', photoKey: 'animals.eagle', audioKey: 'learn.animalKingdom.animals.eagle', titleKey: 'learn.animalKingdom.animals.eagle.name' },
    { id: 'octopus', word: 'Октопод', initialLetter: 'О', photoKey: 'animals.octopus', audioKey: 'learn.animalKingdom.animals.octopus', titleKey: 'learn.animalKingdom.animals.octopus.name' },
    { id: 'panda', word: 'Панда', initialLetter: 'П', photoKey: 'animals.panda', audioKey: 'learn.animalKingdom.animals.panda', titleKey: 'learn.animalKingdom.animals.panda.name' },
    { id: 'penguin', word: 'Пингвин', initialLetter: 'П', photoKey: 'animals.penguin', audioKey: 'learn.animalKingdom.animals.penguin', titleKey: 'learn.animalKingdom.animals.penguin.name' },
    { id: 'butterfly', word: 'Пеперуда', initialLetter: 'П', photoKey: 'animals.butterfly', audioKey: 'learn.animalKingdom.animals.butterfly', titleKey: 'learn.animalKingdom.animals.butterfly.name' },
    { id: 'rocket', word: 'Ракета', initialLetter: 'Р', photoKey: 'vehicles.rocket', audioKey: 'explore.vehicles.items.rocket', titleKey: 'explore.vehicles.items.rocket.name' },
    { id: 'crab', word: 'Рак', initialLetter: 'Р', photoKey: 'animals.crab', audioKey: 'learn.animalKingdom.animals.crab', titleKey: 'learn.animalKingdom.animals.crab.name' },
    { id: 'elephant', word: 'Слон', initialLetter: 'С', photoKey: 'animals.elephant', audioKey: 'learn.animalKingdom.animals.elephant', titleKey: 'learn.animalKingdom.animals.elephant.name' },
    { id: 'airplane', word: 'Самолет', initialLetter: 'С', photoKey: 'vehicles.airplane', audioKey: 'explore.vehicles.items.airplane', titleKey: 'explore.vehicles.items.airplane.name' },
    { id: 'tiger', word: 'Тигър', initialLetter: 'Т', photoKey: 'animals.tiger', audioKey: 'learn.animalKingdom.animals.tiger', titleKey: 'learn.animalKingdom.animals.tiger.name' },
    { id: 'tractor', word: 'Трактор', initialLetter: 'Т', photoKey: 'vehicles.tractor', audioKey: 'explore.vehicles.items.tractor', titleKey: 'explore.vehicles.items.tractor.name' },
    { id: 'flamingo', word: 'Фламинго', initialLetter: 'Ф', photoKey: 'animals.flamingo', audioKey: 'learn.animalKingdom.animals.flamingo', titleKey: 'learn.animalKingdom.animals.flamingo.name' },
    { id: 'helicopter', word: 'Хеликоптер', initialLetter: 'Х', photoKey: 'vehicles.helicopter', audioKey: 'explore.vehicles.items.helicopter', titleKey: 'explore.vehicles.items.helicopter.name' },
    { id: 'stork', word: 'Щъркел', initialLetter: 'Щ', photoKey: 'animals.stork', audioKey: 'learn.animalKingdom.animals.stork', titleKey: 'learn.animalKingdom.animals.stork.name' },
    { id: 'jupiter', word: 'Юпитер', initialLetter: 'Ю', photoKey: 'space.jupiter', audioKey: 'explore.objects.jupiter', titleKey: 'explore.objects.jupiter.name' },
  ]),
  en: Object.freeze([
    { id: 'ant', word: 'Ant', initialLetter: 'A', photoKey: 'animals.ant', audioKey: 'learn.animalKingdom.animals.ant', titleKey: 'learn.animalKingdom.animals.ant.name' },
    { id: 'airplane', word: 'Airplane', initialLetter: 'A', photoKey: 'vehicles.airplane', audioKey: 'explore.vehicles.items.airplane', titleKey: 'explore.vehicles.items.airplane.name' },
    { id: 'bear', word: 'Bear', initialLetter: 'B', photoKey: 'animals.bear', audioKey: 'learn.animalKingdom.animals.bear', titleKey: 'learn.animalKingdom.animals.bear.name' },
    { id: 'bee', word: 'Bee', initialLetter: 'B', photoKey: 'animals.bee', audioKey: 'learn.animalKingdom.animals.bee', titleKey: 'learn.animalKingdom.animals.bee.name' },
    { id: 'boat', word: 'Boat', initialLetter: 'B', photoKey: 'vehicles.boat', audioKey: 'explore.vehicles.items.boat', titleKey: 'explore.vehicles.items.boat.name' },
    { id: 'cat', word: 'Cat', initialLetter: 'C', photoKey: 'animals.cat', audioKey: 'learn.animalKingdom.animals.cat', titleKey: 'learn.animalKingdom.animals.cat.name' },
    { id: 'cow', word: 'Cow', initialLetter: 'C', photoKey: 'animals.cow', audioKey: 'learn.animalKingdom.animals.cow', titleKey: 'learn.animalKingdom.animals.cow.name' },
    { id: 'dog', word: 'Dog', initialLetter: 'D', photoKey: 'animals.dog', audioKey: 'learn.animalKingdom.animals.dog', titleKey: 'learn.animalKingdom.animals.dog.name' },
    { id: 'dolphin', word: 'Dolphin', initialLetter: 'D', photoKey: 'animals.dolphin', audioKey: 'learn.animalKingdom.animals.dolphin', titleKey: 'learn.animalKingdom.animals.dolphin.name' },
    { id: 'elephant', word: 'Elephant', initialLetter: 'E', photoKey: 'animals.elephant', audioKey: 'learn.animalKingdom.animals.elephant', titleKey: 'learn.animalKingdom.animals.elephant.name' },
    { id: 'eagle', word: 'Eagle', initialLetter: 'E', photoKey: 'animals.eagle', audioKey: 'learn.animalKingdom.animals.eagle', titleKey: 'learn.animalKingdom.animals.eagle.name' },
    { id: 'frog', word: 'Frog', initialLetter: 'F', photoKey: 'animals.frog', audioKey: 'learn.animalKingdom.animals.frog', titleKey: 'learn.animalKingdom.animals.frog.name' },
    { id: 'flamingo', word: 'Flamingo', initialLetter: 'F', photoKey: 'animals.flamingo', audioKey: 'learn.animalKingdom.animals.flamingo', titleKey: 'learn.animalKingdom.animals.flamingo.name' },
    { id: 'giraffe', word: 'Giraffe', initialLetter: 'G', photoKey: 'animals.giraffe', audioKey: 'learn.animalKingdom.animals.giraffe', titleKey: 'learn.animalKingdom.animals.giraffe.name' },
    { id: 'goat', word: 'Goat', initialLetter: 'G', photoKey: 'animals.goat', audioKey: 'learn.animalKingdom.animals.goat', titleKey: 'learn.animalKingdom.animals.goat.name' },
    { id: 'horse', word: 'Horse', initialLetter: 'H', photoKey: 'animals.horse', audioKey: 'learn.animalKingdom.animals.horse', titleKey: 'learn.animalKingdom.animals.horse.name' },
    { id: 'helicopter', word: 'Helicopter', initialLetter: 'H', photoKey: 'vehicles.helicopter', audioKey: 'explore.vehicles.items.helicopter', titleKey: 'explore.vehicles.items.helicopter.name' },
    { id: 'iguana', word: 'Iguana', initialLetter: 'I', photoKey: 'animals.iguana', audioKey: 'learn.animalKingdom.animals.iguana', titleKey: 'learn.animalKingdom.animals.iguana.name' },
    { id: 'jellyfish', word: 'Jellyfish', initialLetter: 'J', photoKey: 'animals.jellyfish', audioKey: 'learn.animalKingdom.animals.jellyfish', titleKey: 'learn.animalKingdom.animals.jellyfish.name' },
    { id: 'kangaroo', word: 'Kangaroo', initialLetter: 'K', photoKey: 'animals.kangaroo', audioKey: 'learn.animalKingdom.animals.kangaroo', titleKey: 'learn.animalKingdom.animals.kangaroo.name' },
    { id: 'koala', word: 'Koala', initialLetter: 'K', photoKey: 'animals.koala', audioKey: 'learn.animalKingdom.animals.koala', titleKey: 'learn.animalKingdom.animals.koala.name' },
    { id: 'lion', word: 'Lion', initialLetter: 'L', photoKey: 'animals.lion', audioKey: 'learn.animalKingdom.animals.lion', titleKey: 'learn.animalKingdom.animals.lion.name' },
    { id: 'ladybug', word: 'Ladybug', initialLetter: 'L', photoKey: 'animals.ladybug', audioKey: 'learn.animalKingdom.animals.ladybug', titleKey: 'learn.animalKingdom.animals.ladybug.name' },
    { id: 'mars', word: 'Mars', initialLetter: 'M', photoKey: 'space.mars', audioKey: 'explore.objects.mars', titleKey: 'explore.objects.mars.name' },
    { id: 'mountain', word: 'Mountain', initialLetter: 'M', photoKey: 'nature_wonders.mountain', audioKey: 'learn.categories.nature_wonders.items.mountain', titleKey: 'learn.categories.nature_wonders.items.mountain.name' },
    { id: 'neptune', word: 'Neptune', initialLetter: 'N', photoKey: 'space.neptune', audioKey: 'explore.objects.neptune', titleKey: 'explore.objects.neptune.name' },
    { id: 'owl', word: 'Owl', initialLetter: 'O', photoKey: 'animals.owl', audioKey: 'learn.animalKingdom.animals.owl', titleKey: 'learn.animalKingdom.animals.owl.name' },
    { id: 'octopus', word: 'Octopus', initialLetter: 'O', photoKey: 'animals.octopus', audioKey: 'learn.animalKingdom.animals.octopus', titleKey: 'learn.animalKingdom.animals.octopus.name' },
    { id: 'penguin', word: 'Penguin', initialLetter: 'P', photoKey: 'animals.penguin', audioKey: 'learn.animalKingdom.animals.penguin', titleKey: 'learn.animalKingdom.animals.penguin.name' },
    { id: 'parrot', word: 'Parrot', initialLetter: 'P', photoKey: 'animals.parrot', audioKey: 'learn.animalKingdom.animals.parrot', titleKey: 'learn.animalKingdom.animals.parrot.name' },
    { id: 'rabbit', word: 'Rabbit', initialLetter: 'R', photoKey: 'animals.rabbit', audioKey: 'learn.animalKingdom.animals.rabbit', titleKey: 'learn.animalKingdom.animals.rabbit.name' },
    { id: 'rocket', word: 'Rocket', initialLetter: 'R', photoKey: 'vehicles.rocket', audioKey: 'explore.vehicles.items.rocket', titleKey: 'explore.vehicles.items.rocket.name' },
    { id: 'shark', word: 'Shark', initialLetter: 'S', photoKey: 'animals.shark', audioKey: 'learn.animalKingdom.animals.shark', titleKey: 'learn.animalKingdom.animals.shark.name' },
    { id: 'sheep', word: 'Sheep', initialLetter: 'S', photoKey: 'animals.sheep', audioKey: 'learn.animalKingdom.animals.sheep', titleKey: 'learn.animalKingdom.animals.sheep.name' },
    { id: 'tiger', word: 'Tiger', initialLetter: 'T', photoKey: 'animals.tiger', audioKey: 'learn.animalKingdom.animals.tiger', titleKey: 'learn.animalKingdom.animals.tiger.name' },
    { id: 'turtle', word: 'Turtle', initialLetter: 'T', photoKey: 'animals.turtle', audioKey: 'learn.animalKingdom.animals.turtle', titleKey: 'learn.animalKingdom.animals.turtle.name' },
    { id: 'volcano', word: 'Volcano', initialLetter: 'V', photoKey: 'nature_wonders.volcano', audioKey: 'learn.categories.nature_wonders.items.volcano', titleKey: 'learn.categories.nature_wonders.items.volcano.name' },
    { id: 'whale', word: 'Whale', initialLetter: 'W', photoKey: 'animals.whale', audioKey: 'learn.animalKingdom.animals.whale', titleKey: 'learn.animalKingdom.animals.whale.name' },
    { id: 'wolf', word: 'Wolf', initialLetter: 'W', photoKey: 'animals.wolf', audioKey: 'learn.animalKingdom.animals.wolf', titleKey: 'learn.animalKingdom.animals.wolf.name' },
    { id: 'zebra', word: 'Zebra', initialLetter: 'Z', photoKey: 'animals.zebra', audioKey: 'learn.animalKingdom.animals.zebra', titleKey: 'learn.animalKingdom.animals.zebra.name' },
  ]),
});

/**
 * Curated 2-syllable word banks for the Syllable Train submode:
 * - 15 simple BG 2-syllable words (24 unique BG syllables)
 * - 13 simple EN 2-syllable words (24 unique EN syllables)
 * Every entry maps 100% to a verified WebP photo and existing full-word MP3 clip.
 */
export const SYLLABLE_TRAIN_WORDS = Object.freeze({
  bg: Object.freeze([
    { id: 'frog', word: 'ЖАБА', syllables: Object.freeze(['ЖА', 'БА']), photoKey: 'animals.frog', audioKey: 'learn.animalKingdom.animals.frog', titleKey: 'learn.animalKingdom.animals.frog.name' },
    { id: 'excavator', word: 'БАГЕР', syllables: Object.freeze(['БА', 'ГЕР']), photoKey: 'vehicles.excavator', audioKey: 'explore.vehicles.items.excavator', titleKey: 'explore.vehicles.items.excavator.name' },
    { id: 'goat', word: 'КОЗА', syllables: Object.freeze(['КО', 'ЗА']), photoKey: 'animals.goat', audioKey: 'learn.animalKingdom.animals.goat', titleKey: 'learn.animalKingdom.animals.goat.name' },
    { id: 'rabbit', word: 'ЗАЕК', syllables: Object.freeze(['ЗА', 'ЕК']), photoKey: 'animals.rabbit', audioKey: 'learn.animalKingdom.animals.rabbit', titleKey: 'learn.animalKingdom.animals.rabbit.name' },
    { id: 'boat', word: 'КОРАБ', syllables: Object.freeze(['КО', 'РАБ']), photoKey: 'vehicles.boat', audioKey: 'explore.vehicles.items.boat', titleKey: 'explore.vehicles.items.boat.name' },
    { id: 'cat', word: 'КОТКА', syllables: Object.freeze(['КОТ', 'КА']), photoKey: 'animals.cat', audioKey: 'learn.animalKingdom.animals.cat', titleKey: 'learn.animalKingdom.animals.cat.name' },
    { id: 'bear', word: 'МЕЧКА', syllables: Object.freeze(['МЕЧ', 'КА']), photoKey: 'animals.bear', audioKey: 'learn.animalKingdom.animals.bear', titleKey: 'learn.animalKingdom.animals.bear.name' },
    { id: 'zebra', word: 'ЗЕБРА', syllables: Object.freeze(['ЗЕБ', 'РА']), photoKey: 'animals.zebra', audioKey: 'learn.animalKingdom.animals.zebra', titleKey: 'learn.animalKingdom.animals.zebra.name' },
    { id: 'cobra', word: 'КОБРА', syllables: Object.freeze(['КОБ', 'РА']), photoKey: 'animals.cobra', audioKey: 'learn.animalKingdom.animals.cobra', titleKey: 'learn.animalKingdom.animals.cobra.name' },
    { id: 'toucan', word: 'ТУКАН', syllables: Object.freeze(['ТУ', 'КАН']), photoKey: 'animals.toucan', audioKey: 'learn.animalKingdom.animals.toucan', titleKey: 'learn.animalKingdom.animals.toucan.name' },
    { id: 'volcano', word: 'ВУЛКАН', syllables: Object.freeze(['ВУЛ', 'КАН']), photoKey: 'nature_wonders.volcano', audioKey: 'learn.categories.nature_wonders.items.volcano', titleKey: 'learn.categories.nature_wonders.items.volcano.name' },
    { id: 'panda', word: 'ПАНДА', syllables: Object.freeze(['ПАН', 'ДА']), photoKey: 'animals.panda', audioKey: 'learn.animalKingdom.animals.panda', titleKey: 'learn.animalKingdom.animals.panda.name' },
    { id: 'tiger', word: 'ТИГЪР', syllables: Object.freeze(['ТИ', 'ГЪР']), photoKey: 'animals.tiger', audioKey: 'learn.animalKingdom.animals.tiger', titleKey: 'learn.animalKingdom.animals.tiger.name' },
    { id: 'dog', word: 'КУЧЕ', syllables: Object.freeze(['КУ', 'ЧЕ']), photoKey: 'animals.dog', audioKey: 'learn.animalKingdom.animals.dog', titleKey: 'learn.animalKingdom.animals.dog.name' },
    { id: 'dolphin', word: 'ДЕЛФИН', syllables: Object.freeze(['ДЕЛ', 'ФИН']), photoKey: 'animals.dolphin', audioKey: 'learn.animalKingdom.animals.dolphin', titleKey: 'learn.animalKingdom.animals.dolphin.name' },
  ]),
  en: Object.freeze([
    { id: 'tiger', word: 'TIGER', syllables: Object.freeze(['TI', 'GER']), photoKey: 'animals.tiger', audioKey: 'learn.animalKingdom.animals.tiger', titleKey: 'learn.animalKingdom.animals.tiger.name' },
    { id: 'zebra', word: 'ZEBRA', syllables: Object.freeze(['ZE', 'BRA']), photoKey: 'animals.zebra', audioKey: 'learn.animalKingdom.animals.zebra', titleKey: 'learn.animalKingdom.animals.zebra.name' },
    { id: 'cobra', word: 'COBRA', syllables: Object.freeze(['CO', 'BRA']), photoKey: 'animals.cobra', audioKey: 'learn.animalKingdom.animals.cobra', titleKey: 'learn.animalKingdom.animals.cobra.name' },
    { id: 'rabbit', word: 'RABBIT', syllables: Object.freeze(['RAB', 'BIT']), photoKey: 'animals.rabbit', audioKey: 'learn.animalKingdom.animals.rabbit', titleKey: 'learn.animalKingdom.animals.rabbit.name' },
    { id: 'turtle', word: 'TURTLE', syllables: Object.freeze(['TUR', 'TLE']), photoKey: 'animals.turtle', audioKey: 'learn.animalKingdom.animals.turtle', titleKey: 'learn.animalKingdom.animals.turtle.name' },
    { id: 'dolphin', word: 'DOLPHIN', syllables: Object.freeze(['DOL', 'PHIN']), photoKey: 'animals.dolphin', audioKey: 'learn.animalKingdom.animals.dolphin', titleKey: 'learn.animalKingdom.animals.dolphin.name' },
    { id: 'penguin', word: 'PENGUIN', syllables: Object.freeze(['PEN', 'GUIN']), photoKey: 'animals.penguin', audioKey: 'learn.animalKingdom.animals.penguin', titleKey: 'learn.animalKingdom.animals.penguin.name' },
    { id: 'rocket', word: 'ROCKET', syllables: Object.freeze(['ROCK', 'ET']), photoKey: 'vehicles.rocket', audioKey: 'explore.vehicles.items.rocket', titleKey: 'explore.vehicles.items.rocket.name' },
    { id: 'comet', word: 'COMET', syllables: Object.freeze(['COM', 'ET']), photoKey: 'space.comet', audioKey: 'explore.deepSpace.items.comet', titleKey: 'explore.deepSpace.items.comet.name' },
    { id: 'tractor', word: 'TRACTOR', syllables: Object.freeze(['TRAC', 'TOR']), photoKey: 'vehicles.tractor', audioKey: 'explore.vehicles.items.tractor', titleKey: 'explore.vehicles.items.tractor.name' },
    { id: 'parrot', word: 'PARROT', syllables: Object.freeze(['PAR', 'ROT']), photoKey: 'animals.parrot', audioKey: 'learn.animalKingdom.animals.parrot', titleKey: 'learn.animalKingdom.animals.parrot.name' },
    { id: 'rainbow', word: 'RAINBOW', syllables: Object.freeze(['RAIN', 'BOW']), photoKey: 'nature_wonders.rainbow', audioKey: 'learn.categories.nature_wonders.items.rainbow', titleKey: 'learn.categories.nature_wonders.items.rainbow.name' },
    { id: 'seahorse', word: 'SEAHORSE', syllables: Object.freeze(['SEA', 'HORSE']), photoKey: 'animals.seahorse', audioKey: 'learn.animalKingdom.animals.seahorse', titleKey: 'learn.animalKingdom.animals.seahorse.name' },
  ]),
});

const VEHICLE_SVG_BY_ID = new Map(VEHICLES.map((item) => [item.id, item.svg]));
const AUTO_ADVANCE_INITIAL_MS = 1550;
const AUTO_ADVANCE_TRAIN_MS = 2300;

/**
 * Resolve a crisp inline SVG fallback for any `photoKey` (`<category>.<id>`)
 * without circular module imports.
 * @param {string} photoKey
 * @returns {string}
 */
function getFallbackSvgForPhotoKey(photoKey) {
  const [category, itemId] = String(photoKey || '').split('.');
  if (category === 'animals') return ANIMAL_SVGS[itemId] || '';
  if (category === 'nature_wonders') return NATURE_WONDER_SVGS[itemId] || '';
  if (category === 'vehicles') return VEHICLE_SVG_BY_ID.get(itemId) || '';
  if (category === 'space') return renderSolarThumbSvg(itemId);
  return '';
}

/** Deterministic seeded LCG PRNG in `[0, 1)`. */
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
 * Return age-appropriate defaults for Phonics & Syllables:
 * - `'3-4'`: starts on Initial Sound with 3 large photo choices.
 * - `'5-6'` / `'all'`: full access to both Initial Sound (4 choices) and Syllable Train.
 * @param {string} ageProfile
 * @returns {{ defaultMode: 'initial' | 'syllables', choiceCount: number }}
 */
export function getPhonicsAgeDefaults(ageProfile) {
  if (ageProfile === '3-4') {
    return { defaultMode: 'initial', choiceCount: 3 };
  }
  return { defaultMode: 'initial', choiceCount: 4 };
}

/** Return the Initial Sound catalog array for `'bg'` or `'en'`. */
export function getInitialPhonicsCatalog(lang) {
  return lang === 'en' ? PHONICS_INITIAL_CATALOG.en.slice() : PHONICS_INITIAL_CATALOG.bg.slice();
}

/** Return the Syllable Train 2-syllable word bank array for `'bg'` or `'en'`. */
export function getSyllableTrainWords(lang) {
  return lang === 'en' ? SYLLABLE_TRAIN_WORDS.en.slice() : SYLLABLE_TRAIN_WORDS.bg.slice();
}

/**
 * Look up the pre-generated audio key for a syllable on `'bg'` or `'en'`.
 * @param {'bg' | 'en'} lang
 * @param {string} syllable
 * @returns {string | null}
 */
export function getSyllableAudioKey(lang, syllable) {
  const safeLang = lang === 'en' ? 'en' : 'bg';
  const upper = String(syllable || '').toUpperCase();
  return SYLLABLE_AUDIO_KEYS[safeLang][upper] || null;
}

/**
 * Look up the Alphabet Explorer entry (`audioKey`, `spoken`, `letter`) for a
 * single uppercase initial letter on `'bg'` or `'en'`.
 * @param {'bg' | 'en'} lang
 * @param {string} letter
 */
export function getInitialLetterAudioEntry(lang, letter) {
  const safeLang = lang === 'en' ? 'en' : 'bg';
  const upper = String(letter || '').toUpperCase();
  const alphabet = getAlphabetData(safeLang);
  return alphabet.find((entry) => entry.letter.toUpperCase() === upper) || null;
}

/**
 * Deterministically generate an Initial Sound ("Which sound does it start with?")
 * question guaranteeing:
 * - Strictly 1 correct card starting with `targetLetter`.
 * - `choiceCount - 1` distractor cards whose names on the current language ALL
 *   start with strictly DIFFERENT initial letters (`!== targetLetter` and distinct
 *   from each other so there is never an ambiguous second answer).
 *
 * @param {'bg' | 'en'} lang
 * @param {{ targetIndex?: number, choiceCount?: number, seed?: number | (() => number) }} [options]
 */
export function generateInitialSoundQuestion(lang, options = {}) {
  const safeLang = lang === 'en' ? 'en' : 'bg';
  const catalog = getInitialPhonicsCatalog(safeLang);
  const nextRand = normalizeRng(options.seed ?? 1);
  const choiceCount = options.choiceCount === 3 ? 3 : 4;

  const targetIdx = Number.isInteger(options.targetIndex)
    ? ((options.targetIndex % catalog.length) + catalog.length) % catalog.length
    : Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * catalog.length);
  const target = catalog[targetIdx];
  const targetLetter = target.initialLetter.toUpperCase();

  // Group distractors by distinct initial letters strictly different from targetLetter.
  const distractorsByLetter = new Map();
  for (const item of catalog) {
    const ch = item.initialLetter.toUpperCase();
    if (ch === targetLetter) continue;
    if (!distractorsByLetter.has(ch)) {
      distractorsByLetter.set(ch, []);
    }
    distractorsByLetter.get(ch).push(item);
  }

  const candidateLetters = Array.from(distractorsByLetter.keys());
  for (let i = candidateLetters.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * (i + 1));
    [candidateLetters[i], candidateLetters[j]] = [candidateLetters[j], candidateLetters[i]];
  }

  const distractors = [];
  for (let i = 0; i < candidateLetters.length && distractors.length < choiceCount - 1; i += 1) {
    const group = distractorsByLetter.get(candidateLetters[i]);
    const pick = group[Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * group.length)];
    if (pick) {
      distractors.push(pick);
    }
  }

  const optionsList = [target, ...distractors];
  for (let i = optionsList.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * (i + 1));
    [optionsList[i], optionsList[j]] = [optionsList[j], optionsList[i]];
  }

  const correctIndex = optionsList.findIndex((item) => item.id === target.id);
  const letterAudioEntry = getInitialLetterAudioEntry(safeLang, targetLetter);

  return {
    lang: safeLang,
    target,
    targetLetter,
    letterAudioEntry,
    options: optionsList,
    correctIndex,
    solved: false,
  };
}

/**
 * Create a Syllable Train task for a 2-syllable word:
 * - 2 empty wagons `[null, null]` expecting `[syl0, syl1]`.
 * - 3 or 4 syllable tiles (`syl0`, `syl1` + 1–2 distinct distractor syllables
 *   from the same language), shuffled deterministically.
 *
 * @param {'bg' | 'en'} lang
 * @param {number} [wordIndex=0]
 * @param {{ tileCount?: number, seed?: number | (() => number) }} [options]
 */
export function createSyllableTrainTask(lang, wordIndex = 0, options = {}) {
  const safeLang = lang === 'en' ? 'en' : 'bg';
  const bank = getSyllableTrainWords(safeLang);
  const safeIdx = Number.isInteger(wordIndex)
    ? ((wordIndex % bank.length) + bank.length) % bank.length
    : 0;
  const entry = bank[safeIdx];
  const expectedSyllables = [entry.syllables[0], entry.syllables[1]];
  const tileCount = options.tileCount === 3 ? 3 : 4;
  const nextRand = normalizeRng(options.seed ?? 1);

  const allSyllables = Object.keys(SYLLABLE_AUDIO_KEYS[safeLang]);
  const distractorPool = allSyllables.filter(
    (s) => s !== expectedSyllables[0] && s !== expectedSyllables[1],
  );
  for (let i = distractorPool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * (i + 1));
    [distractorPool[i], distractorPool[j]] = [distractorPool[j], distractorPool[i]];
  }

  const chosenTexts = [...expectedSyllables, ...distractorPool.slice(0, tileCount - 2)];
  for (let i = chosenTexts.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.min(0.999999, Math.max(0, nextRand())) * (i + 1));
    [chosenTexts[i], chosenTexts[j]] = [chosenTexts[j], chosenTexts[i]];
  }

  const tiles = chosenTexts.map((text, idx) => ({
    tileId: `syl_${idx}`,
    text,
    audioKey: getSyllableAudioKey(safeLang, text),
    used: false,
  }));

  return {
    lang: safeLang,
    entry,
    word: entry.word,
    expectedSyllables,
    wagons: [null, null],
    tiles,
    solved: false,
  };
}

/**
 * Place a syllable tile into the next open train wagon and evaluate the 2-wagon train.
 * @param {ReturnType<typeof createSyllableTrainTask>} task
 * @param {string} tileId
 * @returns {{
 *   accepted: boolean,
 *   outcome: 'ignored' | 'placed' | 'correct' | 'mismatch',
 *   wagonIndex: number,
 *   state: ReturnType<typeof createSyllableTrainTask>
 * }}
 */
export function placeSyllableTile(task, tileId) {
  if (!task || task.solved) {
    return { accepted: false, outcome: 'ignored', wagonIndex: -1, state: task };
  }
  const tile = task.tiles.find((item) => item.tileId === tileId);
  if (!tile || tile.used) {
    return { accepted: false, outcome: 'ignored', wagonIndex: -1, state: task };
  }
  const emptyIdx = task.wagons.findIndex((slot) => slot === null);
  if (emptyIdx < 0) {
    return { accepted: false, outcome: 'ignored', wagonIndex: -1, state: task };
  }

  const nextWagons = task.wagons.map((slot, idx) =>
    idx === emptyIdx ? { tileId: tile.tileId, text: tile.text, audioKey: tile.audioKey } : slot,
  );
  const nextTiles = task.tiles.map((item) =>
    item.tileId === tileId ? { ...item, used: true } : { ...item },
  );

  const nextState = {
    ...task,
    wagons: nextWagons,
    tiles: nextTiles,
    solved: false,
  };

  if (nextWagons[0] !== null && nextWagons[1] !== null) {
    const matches =
      nextWagons[0].text === task.expectedSyllables[0] &&
      nextWagons[1].text === task.expectedSyllables[1];
    if (matches) {
      nextState.solved = true;
      return { accepted: true, outcome: 'correct', wagonIndex: emptyIdx, state: nextState };
    }
    return { accepted: true, outcome: 'mismatch', wagonIndex: emptyIdx, state: nextState };
  }

  return { accepted: true, outcome: 'placed', wagonIndex: emptyIdx, state: nextState };
}

/**
 * Remove a placed syllable from wagon `wagonIndex` (0 or 1) back to the tray.
 * @param {ReturnType<typeof createSyllableTrainTask>} task
 * @param {number} wagonIndex
 */
export function removeWagonSyllable(task, wagonIndex) {
  if (!task || task.solved || (wagonIndex !== 0 && wagonIndex !== 1)) {
    return { removed: false, state: task };
  }
  const current = task.wagons[wagonIndex];
  if (!current) {
    return { removed: false, state: task };
  }
  const nextWagons = task.wagons.map((slot, idx) => (idx === wagonIndex ? null : slot));
  const nextTiles = task.tiles.map((item) =>
    item.tileId === current.tileId ? { ...item, used: false } : { ...item },
  );
  return {
    removed: true,
    state: {
      ...task,
      wagons: nextWagons,
      tiles: nextTiles,
    },
  };
}

/**
 * Clear both train wagons back to empty so the child can immediately retry.
 * @param {ReturnType<typeof createSyllableTrainTask>} task
 */
export function clearTrainWagons(task) {
  if (!task || task.solved) return task;
  return {
    ...task,
    wagons: [null, null],
    tiles: task.tiles.map((item) => ({ ...item, used: false })),
  };
}

/**
 * Determine which syllable tile should be gently pulsed for the active empty wagon
 * when Adaptive Scaffolding triggers (`consecutiveErrors >= 2`).
 * @param {ReturnType<typeof createSyllableTrainTask>} task
 * @returns {{ wagonIndex: number, tileId: string | null, tileIndex: number }}
 */
export function getNextSyllableHint(task) {
  if (!task || task.solved) {
    return { wagonIndex: -1, tileId: null, tileIndex: -1 };
  }
  const emptyIdx = task.wagons.findIndex((slot) => slot === null);
  if (emptyIdx < 0) {
    return { wagonIndex: -1, tileId: null, tileIndex: -1 };
  }
  const needed = task.expectedSyllables[emptyIdx];
  const tileIndex = task.tiles.findIndex((item) => !item.used && item.text === needed);
  return {
    wagonIndex: emptyIdx,
    tileId: tileIndex >= 0 ? task.tiles[tileIndex].tileId : null,
    tileIndex,
  };
}

/**
 * Compute distractor tile indices that can safely be dimmed during Syllable Train
 * scaffolding (never dimming either of the two target syllables).
 * @param {ReturnType<typeof createSyllableTrainTask>} task
 * @returns {number[]}
 */
export function getSyllableDistractorIndices(task) {
  if (!task || !Array.isArray(task.tiles)) return [];
  const needed = new Set(task.expectedSyllables);
  const distractors = [];
  task.tiles.forEach((tile, idx) => {
    if (!needed.has(tile.text)) {
      distractors.push(idx);
    }
  });
  return distractors;
}

/**
 * Render the colorful inline SVG steam locomotive holding the target word's real WebP photo.
 * @param {string} photoHtml
 * @param {boolean} isMoving
 */
function renderLocomotiveHtml(photoHtml, isMoving) {
  return `
    <div class="syllable-locomotive ${isMoving ? 'is-departing' : ''}">
      <svg class="syllable-loco-svg" viewBox="0 0 210 150" width="186" height="132" aria-hidden="true">
        <!-- Chimney & steam puffs -->
        <rect x="26" y="24" width="20" height="32" rx="5" fill="#1E293B" stroke="#0F172A" stroke-width="2.5"/>
        <rect x="21" y="18" width="30" height="10" rx="5" fill="#EF4444" stroke="#991B1B" stroke-width="2"/>
        <circle cx="32" cy="10" r="6" fill="#E0F2FE" opacity="0.9"/>
        <circle cx="48" cy="7" r="8" fill="#E0F2FE" opacity="0.75"/>
        <!-- Boiler body -->
        <rect x="20" y="54" width="110" height="62" rx="14" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3.5"/>
        <!-- Front bumper -->
        <polygon points="8,116 24,94 24,116" fill="#F59E0B" stroke="#92400E" stroke-width="2.5" stroke-linejoin="round"/>
        <!-- Cabin -->
        <rect x="116" y="34" width="76" height="82" rx="12" fill="#EF4444" stroke="#991B1B" stroke-width="3.5"/>
        <rect x="108" y="26" width="90" height="12" rx="6" fill="#FACC15" stroke="#A16207" stroke-width="2.5"/>
        <!-- Cabin window -->
        <rect x="128" y="48" width="52" height="36" rx="8" fill="#E0F2FE" stroke="#1E3A8A" stroke-width="2.5"/>
        <!-- Chassis & Coupling -->
        <rect x="18" y="110" width="178" height="12" rx="6" fill="#1E293B"/>
        <rect x="192" y="102" width="14" height="10" rx="4" fill="#64748B"/>
        <!-- Wheels -->
        <circle cx="48" cy="128" r="16" fill="#FACC15" stroke="#1E293B" stroke-width="4"/>
        <circle cx="48" cy="128" r="5" fill="#1E293B"/>
        <circle cx="98" cy="128" r="16" fill="#FACC15" stroke="#1E293B" stroke-width="4"/>
        <circle cx="98" cy="128" r="5" fill="#1E293B"/>
        <circle cx="156" cy="128" r="19" fill="#FACC15" stroke="#1E293B" stroke-width="4"/>
        <circle cx="156" cy="128" r="6" fill="#1E293B"/>
      </svg>
      <div class="syllable-loco-photo">${photoHtml}</div>
    </div>
  `;
}

/**
 * Mount the Phonics & Syllable Train BG/EN sub-module into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountPhonicsSyllables(container) {
  const getAgeProfile = () => {
    try {
      return getState().ageProfile || 'all';
    } catch (error) {
      console.warn('[KidNet Phonics] State unavailable while reading ageProfile; using "all":', error);
      return 'all';
    }
  };

  const getRecommendedChoices = () => {
    const age = getAgeProfile();
    if (age === '3-4') return 3;
    try {
      const mastery = getModuleMastery('phonics_syllables');
      if (mastery && mastery.recommendedTier === 'easy') return 3;
    } catch (error) {
      console.warn('[KidNet Phonics] Could not read mastery tier; using default choices:', error);
    }
    return 4;
  };

  const ageDefaults = getPhonicsAgeDefaults(getAgeProfile());
  let activeMode = ageDefaults.defaultMode; // 'initial' | 'syllables'
  let seedCounter = 1;
  let roundOrder = [];
  let taskIndex = 0;
  let roundCompleted = false;
  let roundAssistedCount = 0;

  // Initial Sound state
  let initialQuestion = null;
  let initialScaffold = null;
  let wrongInitialIndices = [];

  // Syllable Train state
  let trainTask = null;
  let trainErrors = 0;
  let trainDimmedIndices = [];
  let trainHintActive = false;
  let trainDeparting = false;
  let trainMismatchFlash = false;

  let feedbackText = '';
  let feedbackKind = '';
  let timers = [];
  let mounted = true;

  const clearTimers = () => {
    for (const id of timers) {
      clearTimeout(id);
    }
    timers = [];
  };

  const schedule = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers = timers.filter((item) => item !== id);
      if (!mounted) return;
      fn();
    }, ms);
    timers.push(id);
  };

  const unregisterAudioHook = registerAudioStopHook(() => {
    clearTimers();
  });

  const buildRoundOrder = (poolLen) => {
    const indices = Array.from({ length: poolLen }, (_, i) => i);
    const rng = createSeededRng((Date.now() + seedCounter * 271) >>> 0);
    seedCounter += 1;
    for (let i = indices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.min(0.999999, Math.max(0, rng())) * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return indices.slice(0, PHONICS_ROUND_LENGTH);
  };

  const speakTargetSound = () => {
    if (!initialQuestion) return;
    const lang = getLang();
    const entry = initialQuestion.letterAudioEntry;
    if (entry) {
      void speakKey(entry.audioKey, entry.spoken || initialQuestion.targetLetter, lang);
    }
  };

  const speakWordEntry = (entry) => {
    if (!entry) return;
    const lang = getLang();
    void speakKey(entry.audioKey, t(entry.titleKey) || entry.word, lang);
  };

  const speakSyllableTile = (tile) => {
    if (!tile) return;
    const lang = getLang();
    if (tile.audioKey) {
      void speakKey(tile.audioKey, tile.text, lang);
    }
  };

  const loadCurrentTask = ({ announceSound = false } = {}) => {
    clearTimers();
    const lang = getLang();
    const seed = (Date.now() + seedCounter * 193) >>> 0;
    seedCounter += 1;
    feedbackText = '';
    feedbackKind = '';

    if (activeMode === 'initial') {
      const targetIdx = roundOrder[taskIndex] ?? 0;
      initialQuestion = generateInitialSoundQuestion(lang, {
        targetIndex: targetIdx,
        choiceCount: getRecommendedChoices(),
        seed,
      });
      initialScaffold = createQuestionScaffold(
        initialQuestion.options.length,
        initialQuestion.correctIndex,
      );
      wrongInitialIndices = [];
      if (announceSound) {
        schedule(() => speakTargetSound(), 280);
      }
    } else {
      const wordIdx = roundOrder[taskIndex] ?? 0;
      const tileCount = getAgeProfile() === '3-4' ? 3 : 4;
      trainTask = createSyllableTrainTask(lang, wordIdx, { tileCount, seed });
      trainErrors = 0;
      trainDimmedIndices = [];
      trainHintActive = false;
      trainDeparting = false;
      trainMismatchFlash = false;
    }
  };

  const startFreshRound = ({ announcePrompt = false } = {}) => {
    clearTimers();
    const lang = getLang();
    const poolLen =
      activeMode === 'initial'
        ? getInitialPhonicsCatalog(lang).length
        : getSyllableTrainWords(lang).length;
    roundOrder = buildRoundOrder(poolLen);
    taskIndex = 0;
    roundCompleted = false;
    roundAssistedCount = 0;
    loadCurrentTask({ announceSound: !announcePrompt && activeMode === 'initial' });
    render();

    if (announcePrompt) {
      const promptKey =
        activeMode === 'initial' ? 'learn.phonics.promptInitial' : 'learn.phonics.promptTrain';
      void speakKey(promptKey, t(promptKey), lang);
      if (activeMode === 'initial') {
        schedule(() => speakTargetSound(), 1450);
      }
    }
  };

  const renderProgressDots = () => {
    const isCurrentSolved =
      activeMode === 'initial'
        ? Boolean(initialQuestion && initialQuestion.solved)
        : Boolean(trainTask && trainTask.solved);
    const dots = [];
    for (let i = 0; i < PHONICS_ROUND_LENGTH; i += 1) {
      const done = roundCompleted || i < taskIndex || (i === taskIndex && isCurrentSolved);
      const current = !roundCompleted && i === taskIndex && !isCurrentSolved;
      dots.push(
        `<span class="logic-step-dot ${done ? 'done' : ''} ${current ? 'current' : ''}" aria-hidden="true">${done ? '★' : i + 1}</span>`,
      );
    }
    return `<div class="logic-step-dots" aria-label="${t('learn.phonics.counter', { current: Math.min(taskIndex + 1, PHONICS_ROUND_LENGTH), total: PHONICS_ROUND_LENGTH })}">${dots.join('')}</div>`;
  };

  const renderInitialSoundView = () => {
    if (!initialQuestion) return '';
    const scaffoldSnap = initialScaffold
      ? initialScaffold.getSnapshot()
      : { hintActive: false, eliminatedIndices: [] };
    const showInitialHighlight = scaffoldSnap.hintActive && !initialQuestion.solved;

    const cardsHtml = initialQuestion.options
      .map((item, idx) => {
        const isCorrect = idx === initialQuestion.correctIndex;
        const isDimmed = !initialQuestion.solved && scaffoldSnap.eliminatedIndices.includes(idx);
        const isWrong = wrongInitialIndices.includes(idx);
        const isSolvedCorrect = initialQuestion.solved && isCorrect;
        const label = t(item.titleKey) || item.word;
        const firstChar = Array.from(label)[0] || item.initialLetter;
        const restChars = Array.from(label).slice(1).join('');
        const photoHtml = renderMediaVisualHtml({
          photoKey: item.photoKey,
          alt: label,
          title: label,
          fallbackSvg: getFallbackSvgForPhotoKey(item.photoKey),
          mode: 'photo',
          variant: 'thumb',
          zoomable: false,
          className: 'phonics-card-photo',
        });

        const wordLabelHtml = initialQuestion.solved || showInitialHighlight
          ? `<span class="phonics-card-word"><strong class="phonics-first-letter ${isCorrect && showInitialHighlight ? 'is-pulse' : ''}">${firstChar}</strong>${restChars}</span>`
          : `<span class="phonics-card-word">${label}</span>`;

        return `
          <div class="phonics-choice-wrap ${isDimmed ? 'is-scaffold-dimmed' : ''}">
            <button
              type="button"
              class="phonics-choice-card ${isSolvedCorrect ? 'correct' : ''} ${isWrong ? 'wrong' : ''} ${isDimmed ? 'is-scaffold-dimmed' : ''}"
              data-phonics-choice="${idx}"
              ${initialQuestion.solved || isDimmed ? 'disabled' : ''}
              aria-label="${label}"
            >
              ${photoHtml}
              ${wordLabelHtml}
            </button>
            <button
              type="button"
              class="phonics-card-speak-btn"
              data-phonics-speak="${idx}"
              ${isDimmed ? 'disabled' : ''}
              aria-label="${t('learn.phonics.hearWord')}: ${label}"
              title="${t('learn.phonics.hearWord')}"
            >
              🔊
            </button>
          </div>`;
      })
      .join('');

    const scaffoldHintHtml = showInitialHighlight
      ? `<div class="scaffold-hint-pill" role="status">💡 ${t('learn.phonics.initialHint', { letter: initialQuestion.targetLetter })}</div>`
      : '';

    return `
      <div class="phonics-initial-stage">
        <div class="phonics-target-banner">
          <div class="phonics-target-letter ${showInitialHighlight ? 'is-pulse' : ''}" aria-label="${initialQuestion.targetLetter}">
            ${initialQuestion.targetLetter}
          </div>
          <div class="phonics-target-meta">
            <h2 class="phonics-question-title">${t('learn.phonics.promptInitial')}</h2>
            <button type="button" id="btn-phonics-hear-sound" class="pill-btn accent-btn">
              🔊 ${t('learn.phonics.hearSound')}
            </button>
          </div>
        </div>

        ${scaffoldHintHtml}

        <div class="phonics-choices-grid cols-${initialQuestion.options.length}">
          ${cardsHtml}
        </div>

        <div id="phonics-feedback" class="feedback-banner ${feedbackKind}" aria-live="polite">${feedbackText}</div>
      </div>
    `;
  };

  const renderSyllableTrainView = () => {
    if (!trainTask) return '';
    const wordTitle = t(trainTask.entry.titleKey) || trainTask.word;
    const photoHtml = renderMediaVisualHtml({
      photoKey: trainTask.entry.photoKey,
      alt: wordTitle,
      title: wordTitle,
      fallbackSvg: getFallbackSvgForPhotoKey(trainTask.entry.photoKey),
      mode: 'photo',
      variant: 'thumb',
      zoomable: false,
      className: 'train-photo-frame',
    });

    const hintInfo = trainHintActive && !trainTask.solved
      ? getNextSyllableHint(trainTask)
      : { wagonIndex: -1, tileId: null, tileIndex: -1 };

    const wagonsHtml = trainTask.wagons
      .map((slot, idx) => {
        const isFilled = slot !== null;
        const isActiveTarget = !trainTask.solved && !isFilled && (idx === 0 || trainTask.wagons[0] !== null);
        return `
          <div class="syllable-wagon-unit">
            <span class="syllable-coupling" aria-hidden="true"></span>
            <button
              type="button"
              class="syllable-wagon ${isFilled ? 'filled' : 'empty'} ${isActiveTarget ? 'is-next' : ''} ${trainTask.solved ? 'solved' : ''} ${trainMismatchFlash ? 'mismatch' : ''}"
              data-wagon-idx="${idx}"
              ${!isFilled || trainTask.solved ? 'disabled' : ''}
              aria-label="${isFilled ? slot.text : t('learn.phonics.wagonLabel', { num: idx + 1 })}"
            >
              <span class="syllable-wagon-num">${idx + 1}</span>
              <span class="syllable-wagon-text">${isFilled ? slot.text : '___'}</span>
              <span class="syllable-wagon-wheels" aria-hidden="true">
                <span></span><span></span>
              </span>
            </button>
          </div>`;
      })
      .join('');

    const tilesHtml = trainTask.tiles
      .map((tile, idx) => {
        const isDimmed = !trainTask.solved && trainDimmedIndices.includes(idx);
        const isHinted = !trainTask.solved && hintInfo.tileId === tile.tileId;
        return `
          <button
            type="button"
            class="syllable-tile ${tile.used ? 'used' : ''} ${isDimmed ? 'is-scaffold-dimmed' : ''} ${isHinted ? 'is-hinted' : ''}"
            data-syl-tile-id="${tile.tileId}"
            ${tile.used || trainTask.solved || isDimmed ? 'disabled' : ''}
            aria-label="${tile.text}"
          >
            <span class="syllable-tile-text">${tile.text}</span>
          </button>`;
      })
      .join('');

    const scaffoldHintHtml =
      trainHintActive && !trainTask.solved
        ? `<div class="scaffold-hint-pill" role="status">💡 ${t('scaffolding.tryRemaining')}</div>`
        : '';

    return `
      <div class="syllable-train-stage">
        <div class="syllable-train-header">
          <h2 class="phonics-question-title">${t('learn.phonics.promptTrain')}</h2>
          <button type="button" id="btn-train-hear-word" class="pill-btn accent-btn">
            🔊 ${t('learn.phonics.hearWord')}
          </button>
        </div>

        <div class="syllable-track-wrap">
          <div class="syllable-train-consist ${trainDeparting ? 'is-departing' : ''}">
            ${renderLocomotiveHtml(photoHtml, trainDeparting)}
            <div class="syllable-wagons-row" role="group" aria-label="${t('learn.phonics.wagonsGroup')}">
              ${wagonsHtml}
            </div>
          </div>
          <div class="syllable-rails" aria-hidden="true"></div>
        </div>

        ${scaffoldHintHtml}

        <div class="syllable-tiles-tray" role="group" aria-label="${t('learn.phonics.tilesGroup')}">
          ${tilesHtml}
        </div>

        <div id="phonics-feedback" class="feedback-banner ${feedbackKind}" aria-live="polite">${feedbackText}</div>
      </div>
    `;
  };

  const renderRoundWin = () => `
    <div class="celebration-box phonics-win-box">
      <h2 class="puzzle-win-title">🚂🌟 ${t('learn.phonics.roundWinTitle')}</h2>
      <p style="margin:0 0 18px; font-size:1.15rem; font-weight:700;">${t('learn.phonics.roundWin')}</p>
      <div class="tool-group" style="justify-content:center;">
        <button type="button" id="btn-phonics-replay" class="pill-btn primary-btn">${t('common.playAgain')}</button>
        <button type="button" id="btn-phonics-switch-mode" class="pill-btn accent-btn">
          ${activeMode === 'initial' ? t('learn.phonics.modes.syllables') : t('learn.phonics.modes.initial')}
        </button>
      </div>
    </div>
  `;

  const finishRound = () => {
    roundCompleted = true;
    playCelebration();
    recordModuleMastery('phonics_syllables', roundAssistedCount);
    awardActivityStar('phonics_syllables', 1);
    void speakKey('learn.phonics.roundWin', t('learn.phonics.roundWin'), getLang());
    render();
  };

  const render = () => {
    if (!mounted) return;
    container.innerHTML = `
      <div class="phonics-panel">
        <div class="logic-mode-header">
          <div class="puzzle-cats-bar" role="group" aria-label="${t('learn.phonics.chooseMode')}">
            <button
              type="button"
              class="puzzle-cat-btn ${activeMode === 'initial' ? 'active' : ''}"
              data-phonics-mode="initial"
              aria-pressed="${activeMode === 'initial' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🔤</span>
              <span>${t('learn.phonics.modes.initial')}</span>
            </button>
            <button
              type="button"
              class="puzzle-cat-btn ${activeMode === 'syllables' ? 'active' : ''}"
              data-phonics-mode="syllables"
              aria-pressed="${activeMode === 'syllables' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🚂</span>
              <span>${t('learn.phonics.modes.syllables')}</span>
            </button>
          </div>
          ${renderProgressDots()}
        </div>

        ${
          roundCompleted
            ? renderRoundWin()
            : activeMode === 'initial'
              ? renderInitialSoundView()
              : renderSyllableTrainView()
        }
      </div>
    `;

    attachMediaBehaviors(container);

    container.querySelectorAll('[data-phonics-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-phonics-mode');
        if (!nextMode || nextMode === activeMode) return;
        playTap();
        stopSpeech();
        activeMode = nextMode;
        startFreshRound({ announcePrompt: true });
      });
    });

    container.querySelector('#btn-phonics-replay')?.addEventListener('click', () => {
      playTap();
      stopSpeech();
      startFreshRound({ announcePrompt: false });
    });

    container.querySelector('#btn-phonics-switch-mode')?.addEventListener('click', () => {
      playTap();
      stopSpeech();
      activeMode = activeMode === 'initial' ? 'syllables' : 'initial';
      startFreshRound({ announcePrompt: true });
    });

    if (roundCompleted) return;

    if (activeMode === 'initial' && initialQuestion) {
      container.querySelector('#btn-phonics-hear-sound')?.addEventListener('click', () => {
        playTap();
        speakTargetSound();
      });

      container.querySelectorAll('[data-phonics-speak]').forEach((btn) => {
        btn.addEventListener('click', (event) => {
          event.stopPropagation();
          const idx = Number(btn.getAttribute('data-phonics-speak'));
          const entry = initialQuestion.options[idx];
          if (!entry) return;
          playTap();
          speakWordEntry(entry);
        });
      });

      container.querySelectorAll('[data-phonics-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.disabled || initialQuestion.solved) return;
          const idx = Number(btn.getAttribute('data-phonics-choice'));
          const picked = initialQuestion.options[idx];
          if (!picked) return;

          if (idx === initialQuestion.correctIndex) {
            initialQuestion.solved = true;
            if (initialScaffold) {
              const { wasAssisted } = initialScaffold.recordSuccess();
              if (wasAssisted) roundAssistedCount += 1;
            }
            playSuccess();
            const label = t(picked.titleKey) || picked.word;
            feedbackText = `${t('learn.quizCorrect')} ${initialQuestion.targetLetter} — ${label}!`;
            feedbackKind = 'ok';
            render();
            speakWordEntry(picked);

            schedule(() => {
              if (taskIndex + 1 >= PHONICS_ROUND_LENGTH) {
                finishRound();
              } else {
                taskIndex += 1;
                loadCurrentTask({ announceSound: true });
                render();
              }
            }, AUTO_ADVANCE_INITIAL_MS);
            return;
          }

          if (!wrongInitialIndices.includes(idx)) {
            wrongInitialIndices.push(idx);
          }
          let hintNow = false;
          if (initialScaffold) {
            hintNow = initialScaffold.recordError(idx).hintActive;
          }
          playGentleTryAgain();
          speakWordEntry(picked);
          feedbackText = hintNow
            ? t('learn.phonics.initialHint', { letter: initialQuestion.targetLetter })
            : t('learn.quizTryAgain');
          feedbackKind = 'try';
          render();
        });
      });
    } else if (activeMode === 'syllables' && trainTask) {
      container.querySelector('#btn-train-hear-word')?.addEventListener('click', () => {
        playTap();
        speakWordEntry(trainTask.entry);
      });

      container.querySelectorAll('[data-wagon-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.disabled || trainTask.solved) return;
          const idx = Number(btn.getAttribute('data-wagon-idx'));
          const res = removeWagonSyllable(trainTask, idx);
          if (!res.removed) return;
          trainTask = res.state;
          trainMismatchFlash = false;
          feedbackText = '';
          feedbackKind = '';
          playTap();
          render();
        });
      });

      container.querySelectorAll('[data-syl-tile-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.disabled || trainTask.solved) return;
          const tileId = btn.getAttribute('data-syl-tile-id');
          const tile = trainTask.tiles.find((item) => item.tileId === tileId);
          if (!tile || tile.used) return;

          const res = placeSyllableTile(trainTask, tileId);
          if (!res.accepted) return;
          trainTask = res.state;
          trainMismatchFlash = false;

          if (res.outcome === 'placed') {
            playTap();
            speakSyllableTile(tile);
            feedbackText = '';
            feedbackKind = '';
            render();
            return;
          }

          if (res.outcome === 'correct') {
            if (trainErrors >= 2 || trainHintActive) {
              roundAssistedCount += 1;
            }
            trainDeparting = true;
            playSuccess();
            const joinedDisplay = `${trainTask.expectedSyllables[0]}-${trainTask.expectedSyllables[1]}`;
            feedbackText = `${t('learn.quizCorrect')} ${joinedDisplay} — ${trainTask.word}!`;
            feedbackKind = 'ok';
            render();

            const lang = getLang();
            const s1Key = getSyllableAudioKey(lang, trainTask.expectedSyllables[0]);
            const s2Key = getSyllableAudioKey(lang, trainTask.expectedSyllables[1]);
            const seqItems = [];
            if (s1Key) seqItems.push({ key: s1Key, fallbackText: trainTask.expectedSyllables[0] });
            if (s2Key) seqItems.push({ key: s2Key, fallbackText: trainTask.expectedSyllables[1] });
            seqItems.push({
              key: trainTask.entry.audioKey,
              fallbackText: t(trainTask.entry.titleKey) || trainTask.word,
            });
            void speakKeySequence(seqItems, lang);

            schedule(() => {
              if (taskIndex + 1 >= PHONICS_ROUND_LENGTH) {
                finishRound();
              } else {
                taskIndex += 1;
                loadCurrentTask({ announceSound: false });
                render();
              }
            }, AUTO_ADVANCE_TRAIN_MS);
            return;
          }

          if (res.outcome === 'mismatch') {
            trainErrors += 1;
            trainMismatchFlash = true;
            if (trainErrors >= 2) {
              trainHintActive = true;
              trainDimmedIndices = getSyllableDistractorIndices(trainTask);
            }
            playGentleTryAgain();
            feedbackText =
              trainErrors >= 2 ? t('scaffolding.tryRemaining') : t('learn.phonics.trainTryAgain');
            feedbackKind = 'try';
            render();

            schedule(() => {
              if (!trainTask || trainTask.solved) return;
              trainTask = clearTrainWagons(trainTask);
              trainMismatchFlash = false;
              render();
            }, 820);
          }
        });
      });
    }
  };

  void preloadPhotoManifest();
  startFreshRound({ announcePrompt: true });

  return () => {
    mounted = false;
    clearTimers();
    unregisterAudioHook();
    stopSpeech();
  };
}
