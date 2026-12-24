/**
 * Offline KidNet — Learn Sub-module: Animal Kingdom Encyclopedia & Quiz.
 *
 * Preschool-friendly interactive animal encyclopedia organized into strictly
 * 5 visual classifications (21 curated animals total):
 * - Mammals (5): Lion, Elephant, Bear, Dolphin, Giraffe
 * - Birds (4): Eagle, Penguin, Owl, Parrot
 * - Reptiles & Amphibians (4): Crocodile, Turtle, Chameleon, Frog
 * - Marine Life (4): Shark, Octopus, Whale, Clownfish
 * - Insects (4): Bee, Butterfly, Ladybug, Ant
 *
 * Pure exported data and quiz generator (`createAnimalQuizQuestion`,
 * `isAnimalQuizAnswerCorrect`) have zero DOM dependencies so they can be
 * imported and verified directly in Node unit tests.
 */

import { getLang, getRaw, t } from '../core/i18n.js';
import {
  playAnimalCue,
  playGentleError,
  playPop,
  playSuccess,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import {
  ANIMAL_GROUP_SVGS,
  ANIMAL_SVGS,
  DIET_SVGS,
  HABITAT_SVGS,
} from '../data/space_animal_svgs.js';
import {
  attachMediaBehaviors,
  closePhotoLightbox,
  getMediaMode,
  renderMediaToggleHtml,
  renderMediaVisualHtml,
} from '../core/media.js';
import { awardActivityStar } from '../core/state.js';

/** Strictly 6 visual animal classifications with custom icons and color themes. */
export const ANIMAL_GROUPS = [
  {
    id: 'mammals',
    color: '#D97706',
    bg: '#FEF3C7',
    border: '#FCD34D',
    svg: ANIMAL_GROUP_SVGS.mammals,
  },
  {
    id: 'farm_pets',
    color: '#DC2626',
    bg: '#FEE2E2',
    border: '#FCA5A5',
    svg: ANIMAL_GROUP_SVGS.farm_pets,
  },
  {
    id: 'birds',
    color: '#0284C7',
    bg: '#E0F2FE',
    border: '#7DD3FC',
    svg: ANIMAL_GROUP_SVGS.birds,
  },
  {
    id: 'reptiles_amphibians',
    color: '#15803D',
    bg: '#DCFCE7',
    border: '#86EFAC',
    svg: ANIMAL_GROUP_SVGS.reptiles_amphibians,
  },
  {
    id: 'marine',
    color: '#1D4ED8',
    bg: '#DBEAFE',
    border: '#93C5FD',
    svg: ANIMAL_GROUP_SVGS.marine,
  },
  {
    id: 'insects',
    color: '#DB2777',
    bg: '#FCE7F3',
    border: '#F9A8D4',
    svg: ANIMAL_GROUP_SVGS.insects,
  },
];

/** The 3 visual habitats supported for cards and the "Where Does It Live?" quiz. */
export const ANIMAL_HABITATS = [
  { id: 'land', svg: HABITAT_SVGS.land, bg: '#DCFCE7', border: '#86EFAC' },
  { id: 'water', svg: HABITAT_SVGS.water, bg: '#DBEAFE', border: '#93C5FD' },
  { id: 'air', svg: HABITAT_SVGS.air, bg: '#E0F2FE', border: '#7DD3FC' },
];

/** Valid diet keys mapped to clear pre-reader SVG icons. */
export const ANIMAL_DIETS = ['herbivore', 'carnivore', 'omnivore'];

/**
 * Strictly 60 curated animals (`14 + 10 + 10 + 8 + 10 + 8`) with accurate group,
 * habitat array (supporting dual habitats like Frog/Turtle/Crocodile/Penguin),
 * diet, local real-photo key, custom transparent SVG fallback, and matching local audio key.
 */
export const ANIMALS = [
  // Wild Mammals (14: 5 original + 9 new)
  { id: 'lion', groupId: 'mammals', habitats: ['land'], diet: 'carnivore', photoKey: 'animals.lion', svg: ANIMAL_SVGS.lion, audioKey: 'learn.animalKingdom.animals.lion' },
  { id: 'elephant', groupId: 'mammals', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.elephant', svg: ANIMAL_SVGS.elephant, audioKey: 'learn.animalKingdom.animals.elephant' },
  { id: 'bear', groupId: 'mammals', habitats: ['land'], diet: 'omnivore', photoKey: 'animals.bear', svg: ANIMAL_SVGS.bear, audioKey: 'learn.animalKingdom.animals.bear' },
  { id: 'dolphin', groupId: 'mammals', habitats: ['water'], diet: 'carnivore', photoKey: 'animals.dolphin', svg: ANIMAL_SVGS.dolphin, audioKey: 'learn.animalKingdom.animals.dolphin' },
  { id: 'giraffe', groupId: 'mammals', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.giraffe', svg: ANIMAL_SVGS.giraffe, audioKey: 'learn.animalKingdom.animals.giraffe' },
  { id: 'tiger', groupId: 'mammals', habitats: ['land'], diet: 'carnivore', photoKey: 'animals.tiger', svg: ANIMAL_SVGS.tiger, audioKey: 'learn.animalKingdom.animals.tiger' },
  { id: 'cheetah', groupId: 'mammals', habitats: ['land'], diet: 'carnivore', photoKey: 'animals.cheetah', svg: ANIMAL_SVGS.cheetah, audioKey: 'learn.animalKingdom.animals.cheetah' },
  { id: 'panda', groupId: 'mammals', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.panda', svg: ANIMAL_SVGS.panda, audioKey: 'learn.animalKingdom.animals.panda' },
  { id: 'kangaroo', groupId: 'mammals', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.kangaroo', svg: ANIMAL_SVGS.kangaroo, audioKey: 'learn.animalKingdom.animals.kangaroo' },
  { id: 'koala', groupId: 'mammals', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.koala', svg: ANIMAL_SVGS.koala, audioKey: 'learn.animalKingdom.animals.koala' },
  { id: 'hippo', groupId: 'mammals', habitats: ['land', 'water'], diet: 'herbivore', photoKey: 'animals.hippo', svg: ANIMAL_SVGS.hippo, audioKey: 'learn.animalKingdom.animals.hippo' },
  { id: 'rhino', groupId: 'mammals', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.rhino', svg: ANIMAL_SVGS.rhino, audioKey: 'learn.animalKingdom.animals.rhino' },
  { id: 'zebra', groupId: 'mammals', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.zebra', svg: ANIMAL_SVGS.zebra, audioKey: 'learn.animalKingdom.animals.zebra' },
  { id: 'wolf', groupId: 'mammals', habitats: ['land'], diet: 'carnivore', photoKey: 'animals.wolf', svg: ANIMAL_SVGS.wolf, audioKey: 'learn.animalKingdom.animals.wolf' },
  // Farm & Pets (10)
  { id: 'dog', groupId: 'farm_pets', habitats: ['land'], diet: 'omnivore', photoKey: 'animals.dog', svg: ANIMAL_SVGS.dog, audioKey: 'learn.animalKingdom.animals.dog' },
  { id: 'cat', groupId: 'farm_pets', habitats: ['land'], diet: 'carnivore', photoKey: 'animals.cat', svg: ANIMAL_SVGS.cat, audioKey: 'learn.animalKingdom.animals.cat' },
  { id: 'horse', groupId: 'farm_pets', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.horse', svg: ANIMAL_SVGS.horse, audioKey: 'learn.animalKingdom.animals.horse' },
  { id: 'cow', groupId: 'farm_pets', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.cow', svg: ANIMAL_SVGS.cow, audioKey: 'learn.animalKingdom.animals.cow' },
  { id: 'sheep', groupId: 'farm_pets', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.sheep', svg: ANIMAL_SVGS.sheep, audioKey: 'learn.animalKingdom.animals.sheep' },
  { id: 'pig', groupId: 'farm_pets', habitats: ['land'], diet: 'omnivore', photoKey: 'animals.pig', svg: ANIMAL_SVGS.pig, audioKey: 'learn.animalKingdom.animals.pig' },
  { id: 'rabbit', groupId: 'farm_pets', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.rabbit', svg: ANIMAL_SVGS.rabbit, audioKey: 'learn.animalKingdom.animals.rabbit' },
  { id: 'goat', groupId: 'farm_pets', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.goat', svg: ANIMAL_SVGS.goat, audioKey: 'learn.animalKingdom.animals.goat' },
  { id: 'rooster', groupId: 'farm_pets', habitats: ['land'], diet: 'omnivore', photoKey: 'animals.rooster', svg: ANIMAL_SVGS.rooster, audioKey: 'learn.animalKingdom.animals.rooster' },
  { id: 'duck', groupId: 'farm_pets', habitats: ['land', 'water'], diet: 'omnivore', photoKey: 'animals.duck', svg: ANIMAL_SVGS.duck, audioKey: 'learn.animalKingdom.animals.duck' },
  // Birds (10: 4 original + 6 new)
  { id: 'eagle', groupId: 'birds', habitats: ['air', 'land'], diet: 'carnivore', photoKey: 'animals.eagle', svg: ANIMAL_SVGS.eagle, audioKey: 'learn.animalKingdom.animals.eagle' },
  { id: 'penguin', groupId: 'birds', habitats: ['land', 'water'], diet: 'carnivore', photoKey: 'animals.penguin', svg: ANIMAL_SVGS.penguin, audioKey: 'learn.animalKingdom.animals.penguin' },
  { id: 'owl', groupId: 'birds', habitats: ['air', 'land'], diet: 'carnivore', photoKey: 'animals.owl', svg: ANIMAL_SVGS.owl, audioKey: 'learn.animalKingdom.animals.owl' },
  { id: 'parrot', groupId: 'birds', habitats: ['air', 'land'], diet: 'herbivore', photoKey: 'animals.parrot', svg: ANIMAL_SVGS.parrot, audioKey: 'learn.animalKingdom.animals.parrot' },
  { id: 'flamingo', groupId: 'birds', habitats: ['water', 'land'], diet: 'omnivore', photoKey: 'animals.flamingo', svg: ANIMAL_SVGS.flamingo, audioKey: 'learn.animalKingdom.animals.flamingo' },
  { id: 'peacock', groupId: 'birds', habitats: ['land'], diet: 'omnivore', photoKey: 'animals.peacock', svg: ANIMAL_SVGS.peacock, audioKey: 'learn.animalKingdom.animals.peacock' },
  { id: 'toucan', groupId: 'birds', habitats: ['air', 'land'], diet: 'omnivore', photoKey: 'animals.toucan', svg: ANIMAL_SVGS.toucan, audioKey: 'learn.animalKingdom.animals.toucan' },
  { id: 'stork', groupId: 'birds', habitats: ['air', 'land'], diet: 'carnivore', photoKey: 'animals.stork', svg: ANIMAL_SVGS.stork, audioKey: 'learn.animalKingdom.animals.stork' },
  { id: 'swan', groupId: 'birds', habitats: ['water', 'air'], diet: 'herbivore', photoKey: 'animals.swan', svg: ANIMAL_SVGS.swan, audioKey: 'learn.animalKingdom.animals.swan' },
  { id: 'woodpecker', groupId: 'birds', habitats: ['air', 'land'], diet: 'omnivore', photoKey: 'animals.woodpecker', svg: ANIMAL_SVGS.woodpecker, audioKey: 'learn.animalKingdom.animals.woodpecker' },
  // Reptiles & Amphibians (8: 4 original + 4 new)
  { id: 'crocodile', groupId: 'reptiles_amphibians', habitats: ['land', 'water'], diet: 'carnivore', photoKey: 'animals.crocodile', svg: ANIMAL_SVGS.crocodile, audioKey: 'learn.animalKingdom.animals.crocodile' },
  { id: 'turtle', groupId: 'reptiles_amphibians', habitats: ['land', 'water'], diet: 'omnivore', photoKey: 'animals.turtle', svg: ANIMAL_SVGS.turtle, audioKey: 'learn.animalKingdom.animals.turtle' },
  { id: 'chameleon', groupId: 'reptiles_amphibians', habitats: ['land'], diet: 'carnivore', photoKey: 'animals.chameleon', svg: ANIMAL_SVGS.chameleon, audioKey: 'learn.animalKingdom.animals.chameleon' },
  { id: 'frog', groupId: 'reptiles_amphibians', habitats: ['land', 'water'], diet: 'carnivore', photoKey: 'animals.frog', svg: ANIMAL_SVGS.frog, audioKey: 'learn.animalKingdom.animals.frog' },
  { id: 'iguana', groupId: 'reptiles_amphibians', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.iguana', svg: ANIMAL_SVGS.iguana, audioKey: 'learn.animalKingdom.animals.iguana' },
  { id: 'cobra', groupId: 'reptiles_amphibians', habitats: ['land'], diet: 'carnivore', photoKey: 'animals.cobra', svg: ANIMAL_SVGS.cobra, audioKey: 'learn.animalKingdom.animals.cobra' },
  { id: 'salamander', groupId: 'reptiles_amphibians', habitats: ['land', 'water'], diet: 'carnivore', photoKey: 'animals.salamander', svg: ANIMAL_SVGS.salamander, audioKey: 'learn.animalKingdom.animals.salamander' },
  { id: 'gecko', groupId: 'reptiles_amphibians', habitats: ['land'], diet: 'carnivore', photoKey: 'animals.gecko', svg: ANIMAL_SVGS.gecko, audioKey: 'learn.animalKingdom.animals.gecko' },
  // Marine Life (10: 4 original + 6 new)
  { id: 'shark', groupId: 'marine', habitats: ['water'], diet: 'carnivore', photoKey: 'animals.shark', svg: ANIMAL_SVGS.shark, audioKey: 'learn.animalKingdom.animals.shark' },
  { id: 'octopus', groupId: 'marine', habitats: ['water'], diet: 'carnivore', photoKey: 'animals.octopus', svg: ANIMAL_SVGS.octopus, audioKey: 'learn.animalKingdom.animals.octopus' },
  { id: 'whale', groupId: 'marine', habitats: ['water'], diet: 'carnivore', photoKey: 'animals.whale', svg: ANIMAL_SVGS.whale, audioKey: 'learn.animalKingdom.animals.whale' },
  { id: 'clownfish', groupId: 'marine', habitats: ['water'], diet: 'omnivore', photoKey: 'animals.clownfish', svg: ANIMAL_SVGS.clownfish, audioKey: 'learn.animalKingdom.animals.clownfish' },
  { id: 'orca', groupId: 'marine', habitats: ['water'], diet: 'carnivore', photoKey: 'animals.orca', svg: ANIMAL_SVGS.orca, audioKey: 'learn.animalKingdom.animals.orca' },
  { id: 'seahorse', groupId: 'marine', habitats: ['water'], diet: 'carnivore', photoKey: 'animals.seahorse', svg: ANIMAL_SVGS.seahorse, audioKey: 'learn.animalKingdom.animals.seahorse' },
  { id: 'manta_ray', groupId: 'marine', habitats: ['water'], diet: 'carnivore', photoKey: 'animals.manta_ray', svg: ANIMAL_SVGS.manta_ray, audioKey: 'learn.animalKingdom.animals.manta_ray' },
  { id: 'jellyfish', groupId: 'marine', habitats: ['water'], diet: 'carnivore', photoKey: 'animals.jellyfish', svg: ANIMAL_SVGS.jellyfish, audioKey: 'learn.animalKingdom.animals.jellyfish' },
  { id: 'crab', groupId: 'marine', habitats: ['water', 'land'], diet: 'omnivore', photoKey: 'animals.crab', svg: ANIMAL_SVGS.crab, audioKey: 'learn.animalKingdom.animals.crab' },
  { id: 'seal', groupId: 'marine', habitats: ['water', 'land'], diet: 'carnivore', photoKey: 'animals.seal', svg: ANIMAL_SVGS.seal, audioKey: 'learn.animalKingdom.animals.seal' },
  // Insects (8: 4 original + 4 new)
  { id: 'bee', groupId: 'insects', habitats: ['air', 'land'], diet: 'herbivore', photoKey: 'animals.bee', svg: ANIMAL_SVGS.bee, audioKey: 'learn.animalKingdom.animals.bee' },
  { id: 'butterfly', groupId: 'insects', habitats: ['air', 'land'], diet: 'herbivore', photoKey: 'animals.butterfly', svg: ANIMAL_SVGS.butterfly, audioKey: 'learn.animalKingdom.animals.butterfly' },
  { id: 'ladybug', groupId: 'insects', habitats: ['land', 'air'], diet: 'carnivore', photoKey: 'animals.ladybug', svg: ANIMAL_SVGS.ladybug, audioKey: 'learn.animalKingdom.animals.ladybug' },
  { id: 'ant', groupId: 'insects', habitats: ['land'], diet: 'omnivore', photoKey: 'animals.ant', svg: ANIMAL_SVGS.ant, audioKey: 'learn.animalKingdom.animals.ant' },
  { id: 'dragonfly', groupId: 'insects', habitats: ['air', 'water'], diet: 'carnivore', photoKey: 'animals.dragonfly', svg: ANIMAL_SVGS.dragonfly, audioKey: 'learn.animalKingdom.animals.dragonfly' },
  { id: 'grasshopper', groupId: 'insects', habitats: ['land'], diet: 'herbivore', photoKey: 'animals.grasshopper', svg: ANIMAL_SVGS.grasshopper, audioKey: 'learn.animalKingdom.animals.grasshopper' },
  { id: 'firefly', groupId: 'insects', habitats: ['air', 'land'], diet: 'omnivore', photoKey: 'animals.firefly', svg: ANIMAL_SVGS.firefly, audioKey: 'learn.animalKingdom.animals.firefly' },
  { id: 'stag_beetle', groupId: 'insects', habitats: ['land', 'air'], diet: 'herbivore', photoKey: 'animals.stag_beetle', svg: ANIMAL_SVGS.stag_beetle, audioKey: 'learn.animalKingdom.animals.stag_beetle' },
];

/**
 * Normalize optional RNG argument (function, numeric seed, or default Math.random).
 * @param {(() => number) | number} [rng]
 * @returns {() => number}
 */
function normalizeRng(rng) {
  if (typeof rng === 'function') {
    return rng;
  }
  if (typeof rng === 'number' && Number.isFinite(rng)) {
    let state = (Math.floor(rng) >>> 0) || 1;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let val = Math.imul(state ^ (state >>> 15), 1 | state);
      val = (val + Math.imul(val ^ (val >>> 7), 61 | val)) ^ val;
      return ((val ^ (val >>> 14)) >>> 0) / 4294967296;
    };
  }
  return Math.random;
}

/**
 * Fisher-Yates shuffle returning a new array copy.
 * @template T
 * @param {readonly T[]} items
 * @param {() => number} rand
 * @returns {T[]}
 */
function shuffleWithRng(items, rand) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Check whether `choiceId` is an accepted correct answer for a generated Animal Quiz question.
 * Accepts ANY valid habitat for dual-habitat animals (e.g. Frog, Turtle, Crocodile, Penguin).
 * @param {{ acceptedIds: readonly string[] }} question
 * @param {string} choiceId
 * @returns {boolean}
 */
export function isAnimalQuizAnswerCorrect(question, choiceId) {
  return Boolean(
    question &&
      Array.isArray(question.acceptedIds) &&
      typeof choiceId === 'string' &&
      question.acceptedIds.includes(choiceId),
  );
}

/**
 * Pure deterministic Animal Quiz question generator supporting both modes:
 * - `'group'` ("Which Group?"): shows an animal and 4 distinct classification pills
 * - `'habitat'` ("Where Does It Live?"): shows an animal and all 3 habitat cards
 *   (Land / Water / Air), accepting any valid habitat for dual-habitat animals.
 *
 * @param {'group' | 'habitat'} [mode='group']
 * @param {(() => number) | number} [rng=Math.random]
 * @param {{ excludeAnimalId?: string, animalId?: string }} [options]
 * @returns {{
 *   mode: 'group' | 'habitat',
 *   animal: typeof ANIMALS[number],
 *   promptKey: string,
 *   choices: Array<{ id: string, labelKey: string, svg: string, bg: string, border: string }>,
 *   acceptedIds: string[],
 *   isCorrect: (choiceId: string) => boolean
 * }}
 */
export function createAnimalQuizQuestion(mode = 'group', rng = Math.random, options = {}) {
  const safeMode = mode === 'habitat' ? 'habitat' : 'group';
  const rand = normalizeRng(rng);

  let animal = null;
  if (options && typeof options.animalId === 'string') {
    animal = ANIMALS.find((a) => a.id === options.animalId) || null;
  }
  if (!animal) {
    const candidates =
      options && typeof options.excludeAnimalId === 'string'
        ? ANIMALS.filter((a) => a.id !== options.excludeAnimalId)
        : ANIMALS;
    const pool = candidates.length > 0 ? candidates : ANIMALS;
    animal = pool[Math.floor(rand() * pool.length) % pool.length];
  }

  if (safeMode === 'habitat') {
    const choices = ANIMAL_HABITATS.map((hab) => ({
      id: hab.id,
      labelKey: `learn.animalKingdom.habitats.${hab.id}`,
      svg: hab.svg,
      bg: hab.bg,
      border: hab.border,
    }));
    const acceptedIds = animal.habitats.slice();
    return {
      mode: 'habitat',
      animal,
      promptKey: 'learn.animalKingdom.quizHabitatPrompt',
      choices,
      acceptedIds,
      isCorrect: (choiceId) => acceptedIds.includes(choiceId),
    };
  }

  const targetGroup = ANIMAL_GROUPS.find((g) => g.id === animal.groupId) || ANIMAL_GROUPS[0];
  const otherGroups = shuffleWithRng(
    ANIMAL_GROUPS.filter((g) => g.id !== targetGroup.id),
    rand,
  ).slice(0, 3);

  const choices = shuffleWithRng([targetGroup, ...otherGroups], rand).map((grp) => ({
    id: grp.id,
    labelKey: `learn.animalKingdom.groups.${grp.id}`,
    svg: grp.svg,
    bg: grp.bg,
    border: grp.border,
  }));
  const acceptedIds = [targetGroup.id];

  return {
    mode: 'group',
    animal,
    promptKey: 'learn.animalKingdom.quizGroupPrompt',
    choices,
    acceptedIds,
    isCorrect: (choiceId) => choiceId === targetGroup.id,
  };
}

/**
 * Mount the Animal Kingdom Encyclopedia & Quiz into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountAnimalKingdom(container) {
  let viewMode = 'encyclopedia'; // 'encyclopedia' | 'quiz'
  let activeGroupFilter = 'all'; // 'all' | groupId
  let selectedAnimalId = ANIMALS[0].id;
  let quizMode = 'group'; // 'group' | 'habitat'
  let quizStars = 0;
  let currentQuestion = null;
  let quizLocked = false;
  let speakTimer = null;
  let nextQuestionTimer = null;

  const clearTimers = () => {
    if (speakTimer !== null) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
    if (nextQuestionTimer !== null) {
      clearTimeout(nextQuestionTimer);
      nextQuestionTimer = null;
    }
  };

  const speakAnimal = (animal, delayMs = 280) => {
    clearTimers();
    const data = getRaw(animal.audioKey);
    const fallbackText =
      data && typeof data.spoken === 'string'
        ? data.spoken
        : t(`${animal.audioKey}.name`);
    speakTimer = window.setTimeout(() => {
      speakTimer = null;
      void speakKey(animal.audioKey, fallbackText, getLang());
    }, delayMs);
  };

  const speakQuizPrompt = () => {
    if (!currentQuestion) return;
    void speakKey(currentQuestion.promptKey, t(currentQuestion.promptKey), getLang());
  };

  const nextQuizQuestion = () => {
    const prevId = currentQuestion ? currentQuestion.animal.id : undefined;
    currentQuestion = createAnimalQuizQuestion(quizMode, Math.random, { excludeAnimalId: prevId });
    quizLocked = false;
  };

  const renderEncyclopedia = () => {
    const visibleAnimals =
      activeGroupFilter === 'all'
        ? ANIMALS
        : ANIMALS.filter((a) => a.groupId === activeGroupFilter);

    if (!visibleAnimals.some((a) => a.id === selectedAnimalId)) {
      selectedAnimalId = visibleAnimals[0].id;
    }
    const activeAnimal = visibleAnimals.find((a) => a.id === selectedAnimalId) || visibleAnimals[0];
    const activeGroup =
      ANIMAL_GROUPS.find((g) => g.id === activeAnimal.groupId) || ANIMAL_GROUPS[0];
    const activeData = getRaw(activeAnimal.audioKey);
    const activeName =
      activeData && typeof activeData.name === 'string' ? activeData.name : activeAnimal.id;
    const activeFacts =
      activeData && Array.isArray(activeData.facts) ? activeData.facts : [];

    const groupPillsHtml = `
      <button
        type="button"
        class="ak-filter-pill ${activeGroupFilter === 'all' ? 'active' : ''}"
        data-ak-group="all"
      >
        <span>🐾</span>
        <span>${t('learn.animalKingdom.allGroups')}</span>
      </button>
      ${ANIMAL_GROUPS.map(
        (grp) => `
          <button
            type="button"
            class="ak-filter-pill ${activeGroupFilter === grp.id ? 'active' : ''}"
            data-ak-group="${grp.id}"
            style="--ak-pill-bg:${grp.bg}; --ak-pill-border:${grp.border}; --ak-pill-accent:${grp.color};"
          >
            <span class="ak-pill-icon">${grp.svg}</span>
            <span>${t(`learn.animalKingdom.groups.${grp.id}`)}</span>
          </button>`,
      ).join('')}
    `;

    const mediaMode = getMediaMode();
    const cardsHtml = visibleAnimals
      .map((animal) => {
        const grp = ANIMAL_GROUPS.find((g) => g.id === animal.groupId) || ANIMAL_GROUPS[0];
        const animalLabel = t(`${animal.audioKey}.name`);
        const habIcons = animal.habitats
          .map((h) => `<span class="ak-mini-hab" title="${t(`learn.animalKingdom.habitats.${h}`)}">${HABITAT_SVGS[h]}</span>`)
          .join('');
        return `
          <button
            type="button"
            class="ak-animal-card ${animal.id === selectedAnimalId ? 'selected' : ''}"
            data-ak-animal="${animal.id}"
            style="--ak-card-bg:${grp.bg}; --ak-card-border:${grp.border}; --ak-card-accent:${grp.color};"
            aria-label="${animalLabel}"
          >
            <span class="ak-card-art">${renderMediaVisualHtml({
              photoKey: animal.photoKey,
              alt: animalLabel,
              fallbackSvg: animal.svg,
              mode: mediaMode,
              variant: 'thumb',
            })}</span>
            <span class="ak-card-name">${animalLabel}</span>
            <span class="ak-card-dots" aria-hidden="true">${habIcons}</span>
          </button>`;
      })
      .join('');

    const habitatBadgesHtml = activeAnimal.habitats
      .map(
        (h) => `
          <span class="ak-badge-pill ak-badge-habitat">
            <span class="ak-badge-svg">${HABITAT_SVGS[h]}</span>
            <span>${t(`learn.animalKingdom.habitats.${h}`)}</span>
          </span>`,
      )
      .join('');

    const factsHtml = activeFacts
      .map((factText) => `<li class="ak-fact-line">${factText}</li>`)
      .join('');

    return `
      <p class="activity-hint">${t('learn.animalKingdom.hint')}</p>
      <div class="ak-filter-bar" role="tablist" aria-label="${t('learn.animalKingdom.title')}">
        ${groupPillsHtml}
      </div>

      <div class="ak-detail-card" style="--ak-card-bg:${activeGroup.bg}; --ak-card-border:${activeGroup.border};" aria-live="polite">
        <div class="ak-detail-art-wrap">
          <div class="ak-detail-art ${mediaMode === 'drawing' ? 'planet-float' : ''}">${renderMediaVisualHtml({
            photoKey: activeAnimal.photoKey,
            alt: activeName,
            title: activeName,
            fallbackSvg: activeAnimal.svg,
            mode: mediaMode,
            variant: 'hero',
            zoomable: mediaMode === 'photo',
          })}</div>
        </div>
        <div class="ak-detail-body">
          <div class="ak-detail-header">
            <h2 class="ak-detail-title">${activeName}</h2>
            <button type="button" id="btn-ak-listen" class="pill-btn accent-btn">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>
                <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
              </svg>
              <span>${t('common.listen')}</span>
            </button>
          </div>

          <div class="ak-badges-row">
            <span class="ak-badge-pill ak-badge-group" style="background:${activeGroup.bg}; border-color:${activeGroup.border};">
              <span class="ak-badge-svg">${activeGroup.svg}</span>
              <span>
                <small class="ak-badge-kicker">${t('learn.animalKingdom.badges.groupLabel')}</small>
                <strong>${t(`learn.animalKingdom.groups.${activeGroup.id}`)}</strong>
              </span>
            </span>

            <div class="ak-badge-cluster">
              <small class="ak-badge-kicker">${t('learn.animalKingdom.badges.habitatLabel')}</small>
              <div class="ak-badge-inline">${habitatBadgesHtml}</div>
            </div>

            <span class="ak-badge-pill ak-badge-diet">
              <span class="ak-badge-svg">${DIET_SVGS[activeAnimal.diet]}</span>
              <span>
                <small class="ak-badge-kicker">${t('learn.animalKingdom.badges.dietLabel')}</small>
                <strong>${t(`learn.animalKingdom.diets.${activeAnimal.diet}`)}</strong>
              </span>
            </span>
          </div>

          <ul class="ak-facts-list">${factsHtml}</ul>
        </div>
      </div>

      <div class="ak-grid">${cardsHtml}</div>
    `;
  };

  const renderQuiz = () => {
    if (!currentQuestion) {
      nextQuizQuestion();
    }
    const q = currentQuestion;
    const animalName = t(`${q.animal.audioKey}.name`);

    const choicesHtml = q.choices
      .map(
        (choice) => `
          <button
            type="button"
            class="ak-quiz-choice"
            data-ak-choice="${choice.id}"
            style="background:${choice.bg}; border-color:${choice.border};"
          >
            <span class="ak-quiz-choice-icon">${choice.svg}</span>
            <span class="ak-quiz-choice-label">${t(choice.labelKey)}</span>
          </button>`,
      )
      .join('');

    const mediaMode = getMediaMode();
    return `
      <div class="ak-quiz-controls">
        <div class="game-controls" style="margin:0;">
          <button type="button" class="tier-btn ${quizMode === 'group' ? 'active' : ''}" data-ak-qmode="group">
            ${t('learn.animalKingdom.quizGroupMode')}
          </button>
          <button type="button" class="tier-btn ${quizMode === 'habitat' ? 'active' : ''}" data-ak-qmode="habitat">
            ${t('learn.animalKingdom.quizHabitatMode')}
          </button>
        </div>
        <span class="stars-pill" id="ak-quiz-stars" aria-live="polite">⭐ ${t('learn.animalKingdom.starsLabel', { count: quizStars })}</span>
      </div>

      <div class="ak-quiz-stage">
        <div class="ak-quiz-animal-hero ${mediaMode === 'drawing' ? 'planet-float' : ''}">${renderMediaVisualHtml({
          photoKey: q.animal.photoKey,
          alt: animalName,
          title: animalName,
          fallbackSvg: q.animal.svg,
          mode: mediaMode,
          variant: 'hero',
        })}</div>
        <h2 class="ak-quiz-animal-name">${animalName}</h2>
        <p class="ak-quiz-prompt">${t(q.promptKey)}</p>
        <button type="button" id="btn-ak-quiz-listen" class="pill-btn secondary-btn" style="margin-bottom:16px;">
          ${t('common.listen')}
        </button>

        <div class="ak-quiz-choices ${q.mode === 'habitat' ? 'ak-quiz-choices-3' : 'ak-quiz-choices-4'}">
          ${choicesHtml}
        </div>

        <div id="ak-quiz-feedback" class="feedback-banner" aria-live="polite"></div>

        <button type="button" id="btn-ak-quiz-next" class="pill-btn primary-btn" style="margin-top:8px;">
          ${t('learn.animalKingdom.nextQuestion')}
        </button>
      </div>
    `;
  };

  const render = () => {
    container.innerHTML = `
      <div class="game-controls ak-top-controls">
        <button type="button" class="tier-btn ${viewMode === 'encyclopedia' ? 'active' : ''}" data-ak-view="encyclopedia">
          ${t('learn.animalKingdom.modeEncyclopedia')}
        </button>
        <button type="button" class="tier-btn ${viewMode === 'quiz' ? 'active' : ''}" data-ak-view="quiz">
          ⭐ ${t('learn.animalKingdom.modeQuiz')}
        </button>
        ${renderMediaToggleHtml()}
      </div>
      ${viewMode === 'encyclopedia' ? renderEncyclopedia() : renderQuiz()}
    `;

    attachMediaBehaviors(container, {
      onModeChange: () => render(),
      onSpeak: () => {
        const animal = ANIMALS.find((a) => a.id === selectedAnimalId) || ANIMALS[0];
        playAnimalCue(animal.groupId, animal.id);
        speakAnimal(animal, 260);
      },
      getFallbackSvg: (photoKey) => {
        const animal = ANIMALS.find((a) => a.photoKey === photoKey);
        return animal ? animal.svg : '';
      },
    });

    container.querySelectorAll('.tier-btn[data-ak-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextView = btn.getAttribute('data-ak-view');
        if (!nextView || nextView === viewMode) return;
        clearTimers();
        stopSpeech();
        playPop();
        viewMode = nextView;
        if (viewMode === 'quiz') {
          nextQuizQuestion();
          render();
          speakQuizPrompt();
        } else {
          render();
        }
      });
    });

    if (viewMode === 'encyclopedia') {
      container.querySelectorAll('.ak-filter-pill[data-ak-group]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextGroup = btn.getAttribute('data-ak-group');
          if (!nextGroup || nextGroup === activeGroupFilter) return;
          clearTimers();
          playPop();
          activeGroupFilter = nextGroup;
          render();
          if (nextGroup === 'farm_pets') {
            void speakKey(
              'learn.animalKingdom.farmPetsPrompt',
              t('learn.animalKingdom.farmPetsPrompt'),
              getLang(),
            );
          }
        });
      });

      container.querySelectorAll('.ak-animal-card[data-ak-animal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-ak-animal');
          const animal = ANIMALS.find((a) => a.id === id);
          if (!animal) return;
          selectedAnimalId = animal.id;
          playAnimalCue(animal.groupId, animal.id);
          render();
          const activeCard = container.querySelector(`.ak-animal-card[data-ak-animal="${animal.id}"]`);
          if (activeCard) {
            activeCard.classList.add('bounce-pop');
          }
          speakAnimal(animal, 300);
        });
      });

      container.querySelector('#btn-ak-listen')?.addEventListener('click', () => {
        const animal = ANIMALS.find((a) => a.id === selectedAnimalId) || ANIMALS[0];
        playAnimalCue(animal.groupId, animal.id);
        speakAnimal(animal, 260);
      });
    } else {
      container.querySelectorAll('.tier-btn[data-ak-qmode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextMode = btn.getAttribute('data-ak-qmode');
          if (!nextMode || nextMode === quizMode) return;
          clearTimers();
          stopSpeech();
          playPop();
          quizMode = nextMode;
          nextQuizQuestion();
          render();
          speakQuizPrompt();
        });
      });

      container.querySelector('#btn-ak-quiz-listen')?.addEventListener('click', () => {
        playPop();
        speakQuizPrompt();
      });

      container.querySelector('#btn-ak-quiz-next')?.addEventListener('click', () => {
        clearTimers();
        playPop();
        nextQuizQuestion();
        render();
        speakQuizPrompt();
      });

      container.querySelectorAll('.ak-quiz-choice[data-ak-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (quizLocked || !currentQuestion) return;
          const picked = btn.getAttribute('data-ak-choice');
          const fb = container.querySelector('#ak-quiz-feedback');
          if (isAnimalQuizAnswerCorrect(currentQuestion, picked)) {
            quizLocked = true;
            quizStars += 1;
            btn.classList.add('correct', 'bounce-pop');
            playSuccess();
            awardActivityStar('animal_quiz', 1);
            if (fb) {
              fb.className = 'feedback-banner ok';
              fb.textContent = t('learn.quizCorrect');
            }
            const starsEl = container.querySelector('#ak-quiz-stars');
            if (starsEl) {
              starsEl.textContent = `⭐ ${t('learn.animalKingdom.starsLabel', { count: quizStars })}`;
            }
            void speakKey('learn.quizCorrect', t('learn.quizCorrect'), getLang());
            nextQuestionTimer = window.setTimeout(() => {
              nextQuestionTimer = null;
              nextQuizQuestion();
              render();
              speakQuizPrompt();
            }, 1250);
          } else {
            btn.classList.remove('wobble');
            void btn.offsetWidth;
            btn.classList.add('wrong', 'wobble');
            playGentleError();
            if (fb) {
              fb.className = 'feedback-banner try';
              fb.textContent = t('learn.quizTryAgain');
            }
            void speakKey('learn.quizTryAgain', t('learn.quizTryAgain'), getLang());
          }
        });
      });
    }
  };

  render();

  return () => {
    clearTimers();
    closePhotoLightbox();
    stopSpeech();
  };
}
