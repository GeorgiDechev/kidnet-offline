/**
 * Offline KidNet — Explore Sub-module: Deep Space, Space Quiz & Rocket Launch.
 *
 * Pure exported data + deterministic quiz generator (importable directly in Node
 * tests without a DOM) alongside interactive preschool-first UI views:
 * - Planet visual badge metadata (`PLANET_BADGES`) for Space 2.0 Planetarium
 * - 10 curated Deep Space objects (`DEEP_SPACE_OBJECTS`) with rich custom SVGs,
 *   visual property badges, synthesized cosmic sounds, and spoken preschool facts
 * - Toggleable Space Quiz (`createSpaceQuizQuestion`, `mountSpaceQuiz`) spanning
 *   both Solar System planets and Deep Space objects
 * - Interactive Rocket Launch mini-experience (`createRocketLaunchOverlay`)
 *   with 3-2-1 countdown, Web Audio thruster rumble, starfield flight animation,
 *   landing chime, and automatic destination arrival narration
 */

import { getLang, getRaw, t } from '../core/i18n.js';
import {
  playDeepSpaceSound,
  playGentleError,
  playPop,
  playRocketCountdownBeep,
  playRocketLandingChime,
  playRocketLaunchSound,
  playSuccess,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { DEEP_SPACE_SVGS, SPACE_BADGE_SVGS } from '../data/space_animal_svgs.js';
import {
  attachMediaBehaviors,
  closePhotoLightbox,
  getMediaMode,
  renderMediaToggleHtml,
  renderMediaVisualHtml,
} from '../core/media.js';
import { awardActivityStar } from '../core/state.js';

/**
 * Structured visual badge metadata for the Sun and all 8 Solar System planets.
 * Designed for pre-readers (ages 3–6): relative size circles vs. Earth,
 * planet type icon, temperature icon, and kid-friendly moon count.
 */
export const PLANET_BADGES = {
  sun: {
    sizeVsEarth: 'huge',
    earthDotR: 4.5,
    bodyDotR: 13.5,
    bodyColor: '#FACC15',
    type: 'star',
    temperature: 'hot',
    moons: '0',
  },
  mercury: {
    sizeVsEarth: 'smaller',
    earthDotR: 9.5,
    bodyDotR: 5,
    bodyColor: '#A8A29E',
    type: 'rocky',
    temperature: 'hot',
    moons: '0',
  },
  venus: {
    sizeVsEarth: 'same',
    earthDotR: 8.5,
    bodyDotR: 8.2,
    bodyColor: '#F59E0B',
    type: 'rocky',
    temperature: 'hot',
    moons: '0',
  },
  earth: {
    sizeVsEarth: 'same',
    earthDotR: 8.5,
    bodyDotR: 8.5,
    bodyColor: '#2563EB',
    type: 'rocky',
    temperature: 'mild',
    moons: '1',
  },
  mars: {
    sizeVsEarth: 'smaller',
    earthDotR: 9.5,
    bodyDotR: 6,
    bodyColor: '#EF4444',
    type: 'rocky',
    temperature: 'freezing',
    moons: '2',
  },
  jupiter: {
    sizeVsEarth: 'huge',
    earthDotR: 5,
    bodyDotR: 13,
    bodyColor: '#D97706',
    type: 'gas_giant',
    temperature: 'freezing',
    moons: 'many_95',
  },
  saturn: {
    sizeVsEarth: 'giant',
    earthDotR: 5.5,
    bodyDotR: 11.5,
    bodyColor: '#EAB308',
    type: 'gas_giant',
    temperature: 'freezing',
    moons: 'many_146',
  },
  uranus: {
    sizeVsEarth: 'giant',
    earthDotR: 6,
    bodyDotR: 10.5,
    bodyColor: '#22D3EE',
    type: 'ice_giant',
    temperature: 'freezing',
    moons: 'many_28',
  },
  neptune: {
    sizeVsEarth: 'giant',
    earthDotR: 6,
    bodyDotR: 10.5,
    bodyColor: '#3B82F6',
    type: 'ice_giant',
    temperature: 'freezing',
    moons: 'many_16',
  },
};

/** Strictly 16 cosmic wonders beyond the 8 planets for Deep Space exploration. */
export const DEEP_SPACE_OBJECTS = [
  {
    id: 'moon',
    photoKey: 'space.moon',
    svg: DEEP_SPACE_SVGS.moon,
    audioKey: 'explore.deepSpace.items.moon',
    color: '#94A3B8',
    badges: { type: 'moon', typeIcon: 'moons', temperature: 'freezing', distance: 'near' },
  },
  {
    id: 'pluto',
    photoKey: 'space.pluto',
    svg: DEEP_SPACE_SVGS.pluto,
    audioKey: 'explore.deepSpace.items.pluto',
    color: '#B45309',
    badges: { type: 'dwarf', typeIcon: 'type_ice_giant', temperature: 'freezing', distance: 'solar' },
  },
  {
    id: 'comet',
    photoKey: 'space.comet',
    svg: DEEP_SPACE_SVGS.comet,
    audioKey: 'explore.deepSpace.items.comet',
    color: '#0EA5E9',
    badges: { type: 'comet', typeIcon: 'type_ice_giant', temperature: 'freezing', distance: 'solar' },
  },
  {
    id: 'asteroid',
    photoKey: 'space.asteroid',
    svg: DEEP_SPACE_SVGS.asteroid,
    audioKey: 'explore.deepSpace.items.asteroid',
    color: '#78716C',
    badges: { type: 'asteroid', typeIcon: 'type_rocky', temperature: 'freezing', distance: 'solar' },
  },
  {
    id: 'black_hole',
    photoKey: 'space.black_hole',
    svg: DEEP_SPACE_SVGS.black_hole,
    audioKey: 'explore.deepSpace.items.black_hole',
    color: '#7C3AED',
    badges: { type: 'black_hole', typeIcon: 'type_cosmic', temperature: 'freezing', distance: 'deep' },
  },
  {
    id: 'milky_way',
    photoKey: 'space.milky_way',
    svg: DEEP_SPACE_SVGS.milky_way,
    audioKey: 'explore.deepSpace.items.milky_way',
    color: '#4F46E5',
    badges: { type: 'galaxy', typeIcon: 'type_cosmic', temperature: 'freezing', distance: 'deep' },
  },
  {
    id: 'nebula',
    photoKey: 'space.nebula',
    svg: DEEP_SPACE_SVGS.nebula,
    audioKey: 'explore.deepSpace.items.nebula',
    color: '#DB2777',
    badges: { type: 'nebula', typeIcon: 'type_cosmic', temperature: 'hot', distance: 'deep' },
  },
  {
    id: 'supernova',
    photoKey: 'space.supernova',
    svg: DEEP_SPACE_SVGS.supernova,
    audioKey: 'explore.deepSpace.items.supernova',
    color: '#EA580C',
    badges: { type: 'supernova', typeIcon: 'type_star', temperature: 'hot', distance: 'far' },
  },
  {
    id: 'mars_rover',
    photoKey: 'space.mars_rover',
    svg: DEEP_SPACE_SVGS.mars_rover,
    audioKey: 'explore.deepSpace.items.mars_rover',
    color: '#D97706',
    badges: { type: 'robot', typeIcon: 'type_explorer', temperature: 'freezing', distance: 'solar' },
  },
  {
    id: 'space_station',
    photoKey: 'space.space_station',
    svg: DEEP_SPACE_SVGS.space_station,
    audioKey: 'explore.deepSpace.items.space_station',
    color: '#2563EB',
    badges: { type: 'station', typeIcon: 'type_explorer', temperature: 'mild', distance: 'near' },
  },
  {
    id: 'aurora',
    photoKey: 'space.aurora',
    svg: DEEP_SPACE_SVGS.aurora,
    audioKey: 'explore.deepSpace.items.aurora',
    color: '#10B981',
    badges: { type: 'aurora', typeIcon: 'type_cosmic', temperature: 'freezing', distance: 'near' },
  },
  {
    id: 'solar_eclipse',
    photoKey: 'space.solar_eclipse',
    svg: DEEP_SPACE_SVGS.solar_eclipse,
    audioKey: 'explore.deepSpace.items.solar_eclipse',
    color: '#F59E0B',
    badges: { type: 'eclipse', typeIcon: 'type_star', temperature: 'hot', distance: 'near' },
  },
  {
    id: 'andromeda',
    photoKey: 'space.andromeda',
    svg: DEEP_SPACE_SVGS.andromeda,
    audioKey: 'explore.deepSpace.items.andromeda',
    color: '#6366F1',
    badges: { type: 'galaxy', typeIcon: 'type_cosmic', temperature: 'freezing', distance: 'deep' },
  },
  {
    id: 'james_webb',
    photoKey: 'space.james_webb',
    svg: DEEP_SPACE_SVGS.james_webb,
    audioKey: 'explore.deepSpace.items.james_webb',
    color: '#EAB308',
    badges: { type: 'telescope', typeIcon: 'type_explorer', temperature: 'freezing', distance: 'solar' },
  },
  {
    id: 'astronaut_spacewalk',
    photoKey: 'space.astronaut_spacewalk',
    svg: DEEP_SPACE_SVGS.astronaut_spacewalk,
    audioKey: 'explore.deepSpace.items.astronaut_spacewalk',
    color: '#38BDF8',
    badges: { type: 'astronaut', typeIcon: 'type_explorer', temperature: 'freezing', distance: 'near' },
  },
  {
    id: 'meteor_shower',
    photoKey: 'space.meteor_shower',
    svg: DEEP_SPACE_SVGS.meteor_shower,
    audioKey: 'explore.deepSpace.items.meteor_shower',
    color: '#EC4899',
    badges: { type: 'meteors', typeIcon: 'type_cosmic', temperature: 'hot', distance: 'near' },
  },
];

/** Ordered Solar System keys for rocket destination selector and Space Quiz distractors. */
export const SOLAR_KEYS = [
  'sun',
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
];

/**
 * Render a standalone crisp 120x120 SVG thumbnail for any Solar System body
 * so Space Quiz cards and Rocket Launch previews work cleanly without circular imports.
 * @param {string} key
 * @returns {string}
 */
export function renderSolarThumbSvg(key) {
  switch (key) {
    case 'sun':
      return `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <circle cx="60" cy="60" r="48" fill="#FDE047" opacity="0.28"/>
        <circle cx="60" cy="60" r="36" fill="#FACC15" stroke="#F59E0B" stroke-width="3.5"/>
        <circle cx="51" cy="56" r="3" fill="#78350F"/><circle cx="69" cy="56" r="3" fill="#78350F"/>
        <path d="M52 67q8 7 16 0" fill="none" stroke="#78350F" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    case 'mercury':
      return `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <circle cx="60" cy="60" r="34" fill="#A8A29E" stroke="#57534E" stroke-width="3.5"/>
        <circle cx="48" cy="50" r="8" fill="#78716C" opacity="0.65"/>
        <circle cx="72" cy="68" r="6" fill="#57534E" opacity="0.6"/>
      </svg>`;
    case 'venus':
      return `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <circle cx="60" cy="60" r="36" fill="#FBBF24" stroke="#D97706" stroke-width="3.5"/>
        <ellipse cx="60" cy="48" rx="28" ry="8" fill="#FEF3C7" opacity="0.75"/>
        <ellipse cx="60" cy="70" rx="24" ry="7" fill="#F59E0B" opacity="0.6"/>
      </svg>`;
    case 'earth':
      return `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <circle cx="60" cy="60" r="36" fill="#2563EB" stroke="#1D4ED8" stroke-width="3.5"/>
        <path d="M36 52q16-16 28 2-10 18-26 12z" fill="#22C55E"/>
        <path d="M64 62q20-6 16 18-14 4-16-18z" fill="#4ADE80"/>
        <ellipse cx="52" cy="36" rx="14" ry="5" fill="#FFFFFF" opacity="0.8"/>
      </svg>`;
    case 'mars':
      return `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <circle cx="60" cy="60" r="36" fill="#EF4444" stroke="#B91C1C" stroke-width="3.5"/>
        <ellipse cx="50" cy="48" rx="12" ry="7" fill="#FCA5A5" opacity="0.5"/>
        <circle cx="72" cy="70" r="8" fill="#991B1B" opacity="0.55"/>
      </svg>`;
    case 'jupiter':
      return `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <circle cx="60" cy="60" r="40" fill="#F59E0B" stroke="#B45309" stroke-width="3.5"/>
        <ellipse cx="60" cy="44" rx="34" ry="6" fill="#FEF3C7" opacity="0.75"/>
        <ellipse cx="60" cy="60" rx="38" ry="7" fill="#D97706" opacity="0.75"/>
        <ellipse cx="60" cy="76" rx="32" ry="5" fill="#92400E" opacity="0.55"/>
        <ellipse cx="72" cy="66" rx="9" ry="5.5" fill="#DC2626"/>
      </svg>`;
    case 'saturn':
      return `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <ellipse cx="60" cy="60" rx="52" ry="14" fill="none" stroke="#FDE68A" stroke-width="7" transform="rotate(-16 60 60)"/>
        <circle cx="60" cy="60" r="28" fill="#EAB308" stroke="#A16207" stroke-width="3"/>
        <path d="M10 74A52 14 -16 0 0 110 46" fill="none" stroke="#FCD34D" stroke-width="6" stroke-linecap="round"/>
      </svg>`;
    case 'uranus':
      return `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <ellipse cx="60" cy="60" rx="46" ry="10" fill="none" stroke="#A5F3FC" stroke-width="4" transform="rotate(62 60 60)"/>
        <circle cx="60" cy="60" r="32" fill="#22D3EE" stroke="#0891B2" stroke-width="3.5"/>
      </svg>`;
    case 'neptune':
    default:
      return `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <circle cx="60" cy="60" r="35" fill="#2563EB" stroke="#1E40AF" stroke-width="3.5"/>
        <ellipse cx="60" cy="50" rx="28" ry="6" fill="#60A5FA" opacity="0.65"/>
        <ellipse cx="60" cy="70" rx="24" ry="5" fill="#93C5FD" opacity="0.55"/>
      </svg>`;
  }
}

/** Curated pool of 7 preschool Space Quiz questions covering Solar System & Deep Space. */
export const SPACE_QUIZ_POOL = [
  { targetId: 'saturn', targetKind: 'solar', questionKey: 'explore.spaceQuiz.questions.saturn' },
  { targetId: 'moon', targetKind: 'deepSpace', questionKey: 'explore.spaceQuiz.questions.moon' },
  { targetId: 'comet', targetKind: 'deepSpace', questionKey: 'explore.spaceQuiz.questions.comet' },
  { targetId: 'mars', targetKind: 'solar', questionKey: 'explore.spaceQuiz.questions.mars' },
  { targetId: 'jupiter', targetKind: 'solar', questionKey: 'explore.spaceQuiz.questions.jupiter' },
  { targetId: 'mars_rover', targetKind: 'deepSpace', questionKey: 'explore.spaceQuiz.questions.mars_rover' },
  { targetId: 'space_station', targetKind: 'deepSpace', questionKey: 'explore.spaceQuiz.questions.space_station' },
];

/** Unified catalog of all 25 cosmic objects (Sun + 8 planets + 16 Deep Space objects). */
export const ALL_SPACE_DESTINATIONS = [
  ...SOLAR_KEYS.map((id) => ({
    id,
    kind: 'solar',
    photoKey: `space.${id}`,
    labelKey: `explore.objects.${id}.name`,
    svg: renderSolarThumbSvg(id),
  })),
  ...DEEP_SPACE_OBJECTS.map((obj) => ({
    id: obj.id,
    kind: 'deepSpace',
    photoKey: obj.photoKey,
    labelKey: `explore.deepSpace.items.${obj.id}.name`,
    svg: obj.svg,
  })),
];

/**
 * Normalize an optional RNG argument: accepts a function `() => [0, 1)`, a numeric
 * seed, or defaults to `Math.random`.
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
 * Return a Fisher-Yates shuffled shallow copy of `items` using `rand`.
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
 * Pure deterministic Space Quiz question generator.
 *
 * Selects a question from `pool` (defaulting to `SPACE_QUIZ_POOL`), pairs the
 * exact target cosmic object with 3 distinct distractors from both Solar System
 * and Deep Space catalogs, and returns 4 shuffled visual options.
 *
 * @param {readonly { targetId: string, targetKind?: 'solar' | 'deepSpace', questionKey: string }[]} [pool]
 * @param {(() => number) | number} [rng]
 * @returns {{
 *   targetId: string,
 *   targetKind: 'solar' | 'deepSpace',
 *   questionKey: string,
 *   options: Array<{ id: string, kind: 'solar' | 'deepSpace', labelKey: string, svg: string }>
 * }}
 */
export function createSpaceQuizQuestion(pool = SPACE_QUIZ_POOL, rng = Math.random) {
  const sourcePool = Array.isArray(pool) && pool.length > 0 ? pool : SPACE_QUIZ_POOL;
  const rand = normalizeRng(rng);
  const picked = sourcePool[Math.floor(rand() * sourcePool.length) % sourcePool.length];

  const targetMeta =
    ALL_SPACE_DESTINATIONS.find((item) => item.id === picked.targetId) ||
    ALL_SPACE_DESTINATIONS[0];

  const distractors = shuffleWithRng(
    ALL_SPACE_DESTINATIONS.filter((item) => item.id !== targetMeta.id),
    rand,
  ).slice(0, 3);

  const options = shuffleWithRng([targetMeta, ...distractors], rand);

  return {
    targetId: targetMeta.id,
    targetKind: picked.targetKind || targetMeta.kind,
    questionKey: picked.questionKey,
    options,
  };
}

/**
 * Build scannable pre-reader visual badges HTML for a Solar System planet or the Sun.
 * Includes side-by-side Earth vs. Planet size circles, type icon, temperature badge,
 * and moons counter badge.
 * @param {string} planetKey
 * @returns {string}
 */
export function renderPlanetBadgesHtml(planetKey) {
  const meta = PLANET_BADGES[planetKey];
  if (!meta) {
    return '';
  }
  const typeSvg = SPACE_BADGE_SVGS[`type_${meta.type}`] || SPACE_BADGE_SVGS.type_rocky;
  const tempSvg = SPACE_BADGE_SVGS[`temp_${meta.temperature}`] || SPACE_BADGE_SVGS.temp_mild;

  const sizeCompareSvg = `<svg viewBox="0 0 46 30" width="42" height="28" aria-hidden="true">
    <circle cx="11" cy="15" r="${meta.earthDotR}" fill="#2563EB" stroke="#1D4ED8" stroke-width="1.4"/>
    <circle cx="10" cy="14" r="${Math.max(1.5, meta.earthDotR * 0.36)}" fill="#22C55E"/>
    <circle cx="31" cy="15" r="${meta.bodyDotR}" fill="${meta.bodyColor}" stroke="#1E293B" stroke-width="1.4"/>
  </svg>`;

  return `
    <div class="space-badges-grid" aria-label="${t('explore.badges.sizeTitle')}">
      <div class="space-badge-chip badge-size">
        <span class="space-badge-icon">${sizeCompareSvg}</span>
        <span class="space-badge-text">
          <span class="space-badge-kicker">${t('explore.badges.sizeTitle')}</span>
          <strong>${t(`explore.badges.size.${meta.sizeVsEarth}`)}</strong>
        </span>
      </div>
      <div class="space-badge-chip badge-type">
        <span class="space-badge-icon">${typeSvg}</span>
        <span class="space-badge-text">
          <span class="space-badge-kicker">${t('explore.badges.typeTitle')}</span>
          <strong>${t(`explore.badges.type.${meta.type}`)}</strong>
        </span>
      </div>
      <div class="space-badge-chip badge-temp badge-temp-${meta.temperature}">
        <span class="space-badge-icon">${tempSvg}</span>
        <span class="space-badge-text">
          <span class="space-badge-kicker">${t('explore.badges.tempTitle')}</span>
          <strong>${t(`explore.badges.temp.${meta.temperature}`)}</strong>
        </span>
      </div>
      <div class="space-badge-chip badge-moons">
        <span class="space-badge-icon">${SPACE_BADGE_SVGS.moons}</span>
        <span class="space-badge-text">
          <span class="space-badge-kicker">${t('explore.badges.moonsTitle')}</span>
          <strong>${t(`explore.badges.moons.${meta.moons}`)}</strong>
        </span>
      </div>
    </div>
  `;
}

/**
 * Build scannable visual badges HTML for a Deep Space object.
 * @param {{ badges: { type: string, typeIcon: string, temperature: string, distance: string } }} obj
 * @returns {string}
 */
function renderDeepSpaceBadgesHtml(obj) {
  const typeSvg = SPACE_BADGE_SVGS[obj.badges.typeIcon] || SPACE_BADGE_SVGS.type_cosmic;
  const tempSvg = SPACE_BADGE_SVGS[`temp_${obj.badges.temperature}`] || SPACE_BADGE_SVGS.temp_freezing;
  return `
    <div class="space-badges-grid space-badges-three">
      <div class="space-badge-chip badge-type">
        <span class="space-badge-icon">${typeSvg}</span>
        <span class="space-badge-text">
          <span class="space-badge-kicker">${t('explore.badges.typeTitle')}</span>
          <strong>${t(`explore.badges.type.${obj.badges.type}`)}</strong>
        </span>
      </div>
      <div class="space-badge-chip badge-temp badge-temp-${obj.badges.temperature}">
        <span class="space-badge-icon">${tempSvg}</span>
        <span class="space-badge-text">
          <span class="space-badge-kicker">${t('explore.badges.tempTitle')}</span>
          <strong>${t(`explore.badges.temp.${obj.badges.temperature}`)}</strong>
        </span>
      </div>
      <div class="space-badge-chip badge-distance">
        <span class="space-badge-icon">${SPACE_BADGE_SVGS.distance}</span>
        <span class="space-badge-text">
          <span class="space-badge-kicker">${t('explore.badges.distanceTitle')}</span>
          <strong>${t(`explore.badges.distance.${obj.badges.distance}`)}</strong>
        </span>
      </div>
    </div>
  `;
}

/**
 * Launch the interactive "Launch the Rocket!" countdown & flight overlay.
 *
 * Allows the child to launch directly toward the chosen destination (or tap
 * any Solar System / Deep Space destination pill before launching), runs a
 * synchronized `3... 2... 1... Blast Off!` animation with Web Audio rocket
 * thruster rumble and neural launch narration, then smoothly lands and opens
 * the destination's fact card.
 *
 * @param {HTMLElement} rootContainer
 * @param {{
 *   initialTargetId: string,
 *   autoLaunch?: boolean,
 *   onArrive: (kind: 'solar' | 'deepSpace', id: string) => void,
 *   onClose?: () => void,
 * }} options
 * @returns {() => void} Cleanup callback cancelling any timers and removing the overlay.
 */
export function openRocketLaunchOverlay(rootContainer, options) {
  let selectedDest =
    ALL_SPACE_DESTINATIONS.find((d) => d.id === options.initialTargetId) ||
    ALL_SPACE_DESTINATIONS[3]; // Earth fallback
  let phase = 'ready'; // 'ready' | 'countdown' | 'flying' | 'landed'
  let timers = [];
  let closed = false;

  const clearTimers = () => {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
  };

  const overlay = document.createElement('div');
  overlay.className = 'rocket-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('explore.rocket.btn'));

  const destroy = () => {
    if (closed) return;
    closed = true;
    clearTimers();
    stopSpeech();
    overlay.remove();
    if (typeof options.onClose === 'function') {
      options.onClose();
    }
  };

  const schedule = (fn, ms) => {
    const id = window.setTimeout(() => {
      if (!closed) {
        fn();
      }
    }, ms);
    timers.push(id);
  };

  const renderOverlay = (countdownText = '') => {
    const destName = t(selectedDest.labelKey);
    const destPills = ALL_SPACE_DESTINATIONS.map(
      (item) => `
        <button
          type="button"
          class="rocket-dest-pill ${item.id === selectedDest.id ? 'active' : ''}"
          data-rocket-dest="${item.id}"
          ${phase !== 'ready' ? 'disabled' : ''}
        >
          <span class="rocket-dest-mini">${item.svg}</span>
          <span>${t(item.labelKey)}</span>
        </button>`,
    ).join('');

    const stageClass =
      phase === 'flying'
        ? 'rocket-stage is-flying'
        : phase === 'countdown'
          ? 'rocket-stage is-shaking'
          : phase === 'landed'
            ? 'rocket-stage is-landed'
            : 'rocket-stage';

    const statusLine =
      phase === 'landed'
        ? t('explore.rocket.landed', { name: destName })
        : t('explore.rocket.flyingTo', { name: destName });

    overlay.innerHTML = `
      <div class="rocket-modal">
        <div class="rocket-modal-header">
          <h2 class="rocket-modal-title">${statusLine}</h2>
          <button type="button" class="pill-btn secondary-btn rocket-close-btn" id="btn-rocket-close">${t('common.close')}</button>
        </div>

        <div class="${stageClass}">
          <div class="rocket-stars-layer" aria-hidden="true">
            <span class="rstar" style="left:8%;top:18%"></span>
            <span class="rstar" style="left:22%;top:42%"></span>
            <span class="rstar" style="left:36%;top:14%"></span>
            <span class="rstar" style="left:52%;top:28%"></span>
            <span class="rstar" style="left:68%;top:12%"></span>
            <span class="rstar" style="left:84%;top:48%"></span>
            <span class="rstar" style="left:16%;top:72%"></span>
            <span class="rstar" style="left:46%;top:78%"></span>
            <span class="rstar" style="left:74%;top:76%"></span>
            <span class="rstar" style="left:90%;top:24%"></span>
          </div>

          <div class="rocket-target-planet">
            <div class="rocket-target-art">${selectedDest.svg}</div>
            <span class="rocket-target-label">${destName}</span>
          </div>

          <div class="rocket-countdown-badge" aria-live="assertive">${countdownText}</div>

          <div class="rocket-ship-wrap">
            ${SPACE_BADGE_SVGS.rocket_launch}
          </div>
        </div>

        <div class="rocket-controls-wrap">
          <p class="rocket-pick-label">${t('explore.rocket.pickDestination')}</p>
          <div class="rocket-dest-strip">${destPills}</div>
          <div style="display:flex; justify-content:center; margin-top:14px;">
            <button type="button" id="btn-rocket-blast" class="pill-btn rocket-launch-btn" ${phase !== 'ready' ? 'disabled' : ''}>
              <span>🚀</span>
              <span>${t('explore.rocket.btn')}</span>
            </button>
          </div>
        </div>
      </div>
    `;

    overlay.querySelector('#btn-rocket-close')?.addEventListener('click', () => {
      playPop();
      destroy();
    });

    overlay.querySelectorAll('.rocket-dest-pill[data-rocket-dest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (phase !== 'ready') return;
        const nextId = btn.getAttribute('data-rocket-dest');
        const found = ALL_SPACE_DESTINATIONS.find((d) => d.id === nextId);
        if (!found) return;
        playPop();
        selectedDest = found;
        renderOverlay('');
      });
    });

    overlay.querySelector('#btn-rocket-blast')?.addEventListener('click', () => {
      startCountdownAndFlight();
    });
  };

  const startCountdownAndFlight = () => {
    if (phase !== 'ready') return;
    clearTimers();
    phase = 'countdown';
    void speakKey('explore.rocket.launch', t('explore.rocket.launch'), getLang());

    renderOverlay('3');
    playRocketCountdownBeep(3);

    schedule(() => {
      renderOverlay('2');
      playRocketCountdownBeep(2);
    }, 680);

    schedule(() => {
      renderOverlay('1');
      playRocketCountdownBeep(1);
    }, 1360);

    schedule(() => {
      phase = 'flying';
      renderOverlay(t('explore.rocket.blastOff'));
      playRocketLaunchSound();
    }, 2040);

    schedule(() => {
      phase = 'landed';
      renderOverlay('✨');
      playRocketLandingChime();
    }, 3950);

    schedule(() => {
      const target = selectedDest;
      if (closed) return;
      closed = true;
      clearTimers();
      overlay.remove();
      options.onArrive(target.kind, target.id);
    }, 4850);
  };

  rootContainer.appendChild(overlay);
  renderOverlay('');

  if (options.autoLaunch) {
    schedule(() => startCountdownAndFlight(), 140);
  }

  return destroy;
}

/**
 * Mount the toggleable Space Quiz covering both Solar System planets and Deep Space objects.
 * @param {HTMLElement} container
 * @param {{ onBack: () => void }} options
 * @returns {() => void}
 */
export function mountSpaceQuiz(container, options) {
  let stars = 0;
  let lastTargetId = null;
  let currentQ = null;
  let locked = false;
  let nextTimer = null;

  const clearNextTimer = () => {
    if (nextTimer !== null) {
      clearTimeout(nextTimer);
      nextTimer = null;
    }
  };

  const pickNextQuestion = () => {
    const filteredPool = SPACE_QUIZ_POOL.filter((item) => item.targetId !== lastTargetId);
    currentQ = createSpaceQuizQuestion(filteredPool.length > 0 ? filteredPool : SPACE_QUIZ_POOL);
    lastTargetId = currentQ.targetId;
    locked = false;
  };

  const speakCurrentQuestion = () => {
    if (!currentQ) return;
    void speakKey(currentQ.questionKey, t(currentQ.questionKey), getLang());
  };

  const render = (feedbackState = null) => {
    if (!currentQ) {
      pickNextQuestion();
    }
    const mediaMode = getMediaMode();
    const choicesHtml = currentQ.options
      .map((opt) => {
        const optLabel = t(opt.labelKey);
        return `
          <button
            type="button"
            class="space-quiz-card"
            data-quiz-choice="${opt.id}"
            aria-label="${optLabel}"
          >
            <span class="space-quiz-art">${renderMediaVisualHtml({
              photoKey: opt.photoKey,
              alt: optLabel,
              fallbackSvg: opt.svg,
              mode: mediaMode,
              variant: 'thumb',
            })}</span>
            <span class="space-quiz-label">${optLabel}</span>
          </button>`;
      })
      .join('');

    const feedbackClass =
      feedbackState === 'ok'
        ? 'feedback-banner ok'
        : feedbackState === 'try'
          ? 'feedback-banner try'
          : 'feedback-banner';
    const feedbackText =
      feedbackState === 'ok'
        ? t('learn.quizCorrect')
        : feedbackState === 'try'
          ? t('learn.quizTryAgain')
          : '';

    container.innerHTML = `
      <div class="module-panel space-quiz-panel">
        <div class="space-quiz-topbar">
          <button type="button" id="btn-space-quiz-back" class="pill-btn secondary-btn">${t('explore.spaceQuiz.backBtn')}</button>
          ${renderMediaToggleHtml(mediaMode)}
          <span class="stars-pill" aria-live="polite">⭐ ${t('explore.spaceQuiz.starsLabel', { count: stars })}</span>
        </div>

        <h2 class="space-quiz-question">${t(currentQ.questionKey)}</h2>
        <div style="display:flex; justify-content:center; margin-bottom:16px;">
          <button type="button" id="btn-space-quiz-listen" class="pill-btn accent-btn">${t('common.listen')}</button>
        </div>

        <div class="space-quiz-grid">${choicesHtml}</div>
        <div id="space-quiz-feedback" class="${feedbackClass}" aria-live="polite">${feedbackText}</div>

        <div style="display:flex; justify-content:center; margin-top:10px;">
          <button type="button" id="btn-space-quiz-next" class="pill-btn primary-btn">${t('explore.spaceQuiz.nextBtn')}</button>
        </div>
      </div>
    `;

    container.querySelector('#btn-space-quiz-back')?.addEventListener('click', () => {
      clearNextTimer();
      playPop();
      stopSpeech();
      options.onBack();
    });

    attachMediaBehaviors(container, {
      onModeChange: () => render(feedbackState),
    });

    container.querySelector('#btn-space-quiz-listen')?.addEventListener('click', () => {
      playPop();
      speakCurrentQuestion();
    });

    container.querySelector('#btn-space-quiz-next')?.addEventListener('click', () => {
      clearNextTimer();
      playPop();
      pickNextQuestion();
      render(null);
      speakCurrentQuestion();
    });

    container.querySelectorAll('.space-quiz-card[data-quiz-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        const pickedId = btn.getAttribute('data-quiz-choice');
        const fb = container.querySelector('#space-quiz-feedback');
        if (pickedId === currentQ.targetId) {
          locked = true;
          stars += 1;
          btn.classList.add('correct', 'bounce-pop');
          playSuccess();
          awardActivityStar('space_quiz', 1);
          if (fb) {
            fb.className = 'feedback-banner ok';
            fb.textContent = t('learn.quizCorrect');
          }
          const starsPill = container.querySelector('.stars-pill');
          if (starsPill) {
            starsPill.textContent = `⭐ ${t('explore.spaceQuiz.starsLabel', { count: stars })}`;
          }
          void speakKey('learn.quizCorrect', t('learn.quizCorrect'), getLang());
          nextTimer = window.setTimeout(() => {
            nextTimer = null;
            pickNextQuestion();
            render(null);
            speakCurrentQuestion();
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
  };

  pickNextQuestion();
  render(null);
  speakCurrentQuestion();

  return () => {
    clearNextTimer();
    stopSpeech();
  };
}

/**
 * Mount the Deep Space sub-tab inside Explore.
 * @param {HTMLElement} container
 * @param {{
 *   initialSelectedId?: string,
 *   announcePrompt?: boolean,
 *   announceSelected?: boolean,
 *   onOpenQuiz: () => void,
 *   onLaunchRocket: (targetId: string) => void,
 * }} options
 * @returns {() => void}
 */
export function mountDeepSpace(container, options) {
  let selectedId =
    DEEP_SPACE_OBJECTS.some((o) => o.id === options.initialSelectedId)
      ? options.initialSelectedId
      : DEEP_SPACE_OBJECTS[0].id;
  let speakTimer = null;

  const clearSpeakTimer = () => {
    if (speakTimer !== null) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
  };

  const speakSelected = (delayMs = 0) => {
    clearSpeakTimer();
    const obj = DEEP_SPACE_OBJECTS.find((o) => o.id === selectedId) || DEEP_SPACE_OBJECTS[0];
    const data = getRaw(obj.audioKey);
    const fallbackText =
      data && typeof data.spoken === 'string'
        ? data.spoken
        : t(`${obj.audioKey}.name`);
    const fire = () => {
      void speakKey(obj.audioKey, fallbackText, getLang());
    };
    if (delayMs > 0) {
      speakTimer = window.setTimeout(() => {
        speakTimer = null;
        fire();
      }, delayMs);
    } else {
      fire();
    }
  };

  const render = () => {
    const activeObj = DEEP_SPACE_OBJECTS.find((o) => o.id === selectedId) || DEEP_SPACE_OBJECTS[0];
    const activeData = getRaw(activeObj.audioKey);
    const activeName =
      activeData && typeof activeData.name === 'string' ? activeData.name : activeObj.id;
    const activeFacts =
      activeData && Array.isArray(activeData.facts) ? activeData.facts : [];

    const mediaMode = getMediaMode();
    const cardsHtml = DEEP_SPACE_OBJECTS.map((obj) => {
      const objLabel = t(`${obj.audioKey}.name`);
      return `
        <button
          type="button"
          class="deep-space-card ${obj.id === selectedId ? 'selected' : ''}"
          data-deep-id="${obj.id}"
          aria-label="${objLabel}"
        >
          <span class="deep-space-art">${renderMediaVisualHtml({
            photoKey: obj.photoKey,
            alt: objLabel,
            fallbackSvg: obj.svg,
            mode: mediaMode,
            variant: 'thumb',
          })}</span>
          <span class="deep-space-label">${objLabel}</span>
        </button>`;
    }).join('');

    const factsListHtml = activeFacts
      .map(
        (factText) => `
          <li class="fact-item">
            <span class="fact-icon-badge" aria-hidden="true">${SPACE_BADGE_SVGS.type_cosmic}</span>
            <span>${factText}</span>
          </li>`,
      )
      .join('');

    container.innerHTML = `
      <div class="space-action-strip">
        <p class="activity-hint" style="margin:0;">${t('explore.deepSpace.prompt')}</p>
        <div class="space-action-buttons">
          ${renderMediaToggleHtml(mediaMode)}
          <button type="button" id="btn-deep-rocket" class="pill-btn rocket-launch-btn">
            <span>🚀</span>
            <span>${t('explore.rocket.btn')}</span>
          </button>
          <button type="button" id="btn-deep-quiz" class="pill-btn primary-btn">
            <span>⭐</span>
            <span>${t('explore.spaceQuiz.openBtn')}</span>
          </button>
        </div>
      </div>

      <div class="deep-space-layout">
        <div class="deep-space-stage">
          <div class="deep-space-grid">${cardsHtml}</div>
        </div>

        <aside class="fact-panel deep-space-detail" aria-live="polite">
          <div class="fact-portrait-wrap">
            <div class="deep-space-portrait ${mediaMode === 'drawing' ? 'planet-float' : ''}">${renderMediaVisualHtml({
              photoKey: activeObj.photoKey,
              alt: activeName,
              title: activeName,
              fallbackSvg: activeObj.svg,
              mode: mediaMode,
              variant: 'hero',
              zoomable: mediaMode === 'photo',
            })}</div>
            <div>
              <h2 class="fact-title">${activeName}</h2>
              <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
                <button type="button" id="btn-deep-listen" class="pill-btn accent-btn">
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>
                    <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
                  </svg>
                  <span>${t('common.listen')}</span>
                </button>
              </div>
            </div>
          </div>
          ${renderDeepSpaceBadgesHtml(activeObj)}
          <ul class="fact-list">${factsListHtml}</ul>
        </aside>
      </div>
    `;

    attachMediaBehaviors(container, {
      onModeChange: () => render(),
      onSpeak: () => {
        playDeepSpaceSound(selectedId);
        speakSelected(220);
      },
      getFallbackSvg: (photoKey) => {
        const match = DEEP_SPACE_OBJECTS.find((o) => o.photoKey === photoKey);
        return match ? match.svg : '';
      },
    });

    container.querySelectorAll('.deep-space-card[data-deep-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextId = btn.getAttribute('data-deep-id');
        if (!nextId) return;
        selectedId = nextId;
        playDeepSpaceSound(nextId);
        render();
        const activeBtn = container.querySelector(`.deep-space-card[data-deep-id="${nextId}"]`);
        if (activeBtn) {
          activeBtn.classList.add('bounce-pop');
        }
        speakSelected(260);
      });
    });

    container.querySelector('#btn-deep-listen')?.addEventListener('click', () => {
      playDeepSpaceSound(selectedId);
      speakSelected(220);
    });

    container.querySelector('#btn-deep-quiz')?.addEventListener('click', () => {
      clearSpeakTimer();
      playPop();
      options.onOpenQuiz();
    });

    container.querySelector('#btn-deep-rocket')?.addEventListener('click', () => {
      clearSpeakTimer();
      playPop();
      options.onLaunchRocket(selectedId);
    });
  };

  render();

  if (options.announceSelected) {
    playDeepSpaceSound(selectedId);
    speakSelected(180);
  } else if (options.announcePrompt !== false) {
    void speakKey('explore.deepSpace.prompt', t('explore.deepSpace.prompt'), getLang());
  }

  return () => {
    clearSpeakTimer();
    closePhotoLightbox();
    stopSpeech();
  };
}
