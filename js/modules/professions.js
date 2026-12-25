/**
 * Offline KidNet — Module C (PR #13 Wave 3): Professions & Tools (`professions.js`).
 *
 * Zero new photos (100% crisp inline SVG portraits & tools, plus optional reuse
 * of existing local WebP vehicle photos from `media.js` with fail-closed SVG fallback):
 * - 8 beloved community professions:
 *   Firefighter, Doctor, Astronaut, Chef, Builder, Police Officer, Teacher, Farmer.
 * - Each profession has a BG/EN name, short kid-friendly description, and 3 iconic tools.
 * - 2 submodes:
 *   1. Explore Professions ("Разгледай"): large touch cards with narration of
 *      the profession and its tools.
 *   2. Quiz ("Кой с какво работи?"): deterministic 5-round visual quiz alternating
 *      between matching a tool to a profession and matching a profession to a tool,
 *      with guaranteed unique distractors and strictly 1 correct answer.
 *      Completing 5 tasks awards a star via `awardActivityStar('professions', 1)`.
 */

import { getLang, getRaw, t } from '../core/i18n.js';
import { speakKey, stopSpeech } from '../core/audio.js';
import { playTap, playSuccess, playCelebration, playGentleTryAgain } from '../core/sfx.js';
import { awardActivityStar, getModuleMastery, recordModuleMastery } from '../core/state.js';
import { createQuestionScaffold } from '../core/scaffolding.js';
import { VEHICLE_SVGS } from '../data/svg_library.js';
import { attachMediaBehaviors, closePhotoLightbox, renderMediaVisualHtml } from '../core/media.js';

export const PROFESSIONS_QUIZ_ROUNDS = 5;

/** Helper to wrap an 88×88 profession avatar SVG cleanly. */
function wrapProfSvg(bg, inner) {
  return `<svg viewBox="0 0 100 100" width="88" height="88" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="${bg}"/>${inner}</svg>`;
}

/** Helper to wrap a 64×64 tool icon SVG cleanly. */
function wrapToolSvg(bg, inner) {
  return `<svg viewBox="0 0 72 72" width="60" height="60" aria-hidden="true"><rect x="4" y="4" width="64" height="64" rx="18" fill="${bg}"/>${inner}</svg>`;
}

/** Complete frozen catalog of 8 professions, each with 3 unique characteristic tools. */
export const PROFESSIONS = Object.freeze([
  Object.freeze({
    id: 'firefighter',
    audioKey: 'learn.professions.items.firefighter',
    vehiclePhotoKey: 'vehicles.fire_truck',
    vehicleFallbackKey: 'fire_truck',
    svg: wrapProfSvg(
      '#FEE2E2',
      '<rect x="28" y="58" width="44" height="28" rx="12" fill="#DC2626" stroke="#7F1D1D" stroke-width="2.5"/><path d="M30 70h40" stroke="#FDE047" stroke-width="5"/><circle cx="50" cy="44" r="16" fill="#FED7AA" stroke="#9A3412" stroke-width="2.2"/><path d="M28 40c2-16 42-16 44 0l6 4H22z" fill="#EF4444" stroke="#7F1D1D" stroke-width="2.5"/><circle cx="50" cy="30" r="5" fill="#FACC15"/><circle cx="44" cy="45" r="2.2" fill="#0F172A"/><circle cx="56" cy="45" r="2.2" fill="#0F172A"/><path d="M45 51q5 4 10 0" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>',
    ),
    tools: Object.freeze([
      Object.freeze({
        id: 'fire_hose',
        professionId: 'firefighter',
        svg: wrapToolSvg(
          '#FEF2F2',
          '<path d="M14 52c0-20 14-28 28-20 10 6 12 18 2 22-8 4-16-2-14-10" fill="none" stroke="#DC2626" stroke-width="6" stroke-linecap="round"/><rect x="44" y="20" width="14" height="10" rx="3" fill="#F59E0B" stroke="#92400E" stroke-width="2"/><path d="M58 25l8-6M58 25l8 2" stroke="#38BDF8" stroke-width="3" stroke-linecap="round"/>',
        ),
      }),
      Object.freeze({
        id: 'fire_helmet',
        professionId: 'firefighter',
        svg: wrapToolSvg(
          '#FEF2F2',
          '<path d="M16 44c2-18 38-18 40 0l6 6H10z" fill="#EF4444" stroke="#7F1D1D" stroke-width="2.5" stroke-linejoin="round"/><rect x="30" y="26" width="12" height="12" rx="3" fill="#FACC15" stroke="#92400E" stroke-width="2"/>',
        ),
      }),
      Object.freeze({
        id: 'fire_ladder',
        professionId: 'firefighter',
        svg: wrapToolSvg(
          '#FEF2F2',
          '<path d="M24 14v44M48 14v44M24 22h24M24 32h24M24 42h24M24 52h24" stroke="#B45309" stroke-width="4.5" stroke-linecap="round"/>',
        ),
      }),
    ]),
  }),
  Object.freeze({
    id: 'doctor',
    audioKey: 'learn.professions.items.doctor',
    vehiclePhotoKey: 'vehicles.ambulance',
    vehicleFallbackKey: 'ambulance',
    svg: wrapProfSvg(
      '#DBEAFE',
      '<rect x="28" y="58" width="44" height="28" rx="12" fill="#FFFFFF" stroke="#1D4ED8" stroke-width="2.5"/><path d="M50 64v14M43 71h14" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="42" r="16" fill="#FED7AA" stroke="#9A3412" stroke-width="2.2"/><path d="M35 34c4-12 26-12 30 0z" fill="#475569"/><circle cx="44" cy="43" r="2.2" fill="#0F172A"/><circle cx="56" cy="43" r="2.2" fill="#0F172A"/><path d="M45 49q5 4 10 0" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>',
    ),
    tools: Object.freeze([
      Object.freeze({
        id: 'stethoscope',
        professionId: 'doctor',
        svg: wrapToolSvg(
          '#EFF6FF',
          '<path d="M20 18v14a14 14 0 0 0 28 0V18" fill="none" stroke="#2563EB" stroke-width="4.5" stroke-linecap="round"/><path d="M34 46v6a10 10 0 0 0 20 0v-6" fill="none" stroke="#2563EB" stroke-width="4"/><circle cx="54" cy="42" r="7" fill="#93C5FD" stroke="#1E3A8A" stroke-width="2.5"/>',
        ),
      }),
      Object.freeze({
        id: 'thermometer',
        professionId: 'doctor',
        svg: wrapToolSvg(
          '#EFF6FF',
          '<rect x="28" y="12" width="16" height="44" rx="8" fill="#FFFFFF" stroke="#64748B" stroke-width="2.8"/><circle cx="36" cy="48" r="7" fill="#EF4444"/><rect x="33" y="24" width="6" height="22" rx="3" fill="#EF4444"/>',
        ),
      }),
      Object.freeze({
        id: 'first_aid',
        professionId: 'doctor',
        svg: wrapToolSvg(
          '#EFF6FF',
          '<rect x="14" y="24" width="44" height="34" rx="8" fill="#FFFFFF" stroke="#DC2626" stroke-width="3"/><path d="M28 24v-6h16v6" fill="none" stroke="#DC2626" stroke-width="3"/><path d="M36 32v18M27 41h18" stroke="#EF4444" stroke-width="5" stroke-linecap="round"/>',
        ),
      }),
    ]),
  }),
  Object.freeze({
    id: 'astronaut',
    audioKey: 'learn.professions.items.astronaut',
    vehiclePhotoKey: 'vehicles.rocket',
    vehicleFallbackKey: 'rocket',
    svg: wrapProfSvg(
      '#E0E7FF',
      '<rect x="28" y="58" width="44" height="28" rx="12" fill="#F8FAFC" stroke="#312E81" stroke-width="2.5"/><rect x="40" y="66" width="20" height="10" rx="3" fill="#3B82F6"/><circle cx="50" cy="41" r="20" fill="#FFFFFF" stroke="#312E81" stroke-width="3"/><rect x="36" y="31" width="28" height="18" rx="9" fill="#38BDF8" stroke="#1E3A8A" stroke-width="2.2"/><path d="M41 36h10" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>',
    ),
    tools: Object.freeze([
      Object.freeze({
        id: 'space_helmet',
        professionId: 'astronaut',
        svg: wrapToolSvg(
          '#EEF2FF',
          '<circle cx="36" cy="36" r="22" fill="#FFFFFF" stroke="#312E81" stroke-width="3"/><rect x="20" y="25" width="32" height="20" rx="10" fill="#38BDF8" stroke="#1E3A8A" stroke-width="2.5"/><path d="M26 31h12" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>',
        ),
      }),
      Object.freeze({
        id: 'rocket_model',
        professionId: 'astronaut',
        svg: wrapToolSvg(
          '#EEF2FF',
          '<path d="M36 10c11 10 12 24 10 38H26c-2-14-1-28 10-38z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2.5"/><circle cx="36" cy="30" r="6" fill="#E0F2FE" stroke="#1E3A8A" stroke-width="2"/><path d="M30 48l6 12 6-12z" fill="#F97316"/>',
        ),
      }),
      Object.freeze({
        id: 'telescope',
        professionId: 'astronaut',
        svg: wrapToolSvg(
          '#EEF2FF',
          '<path d="M14 34l38-14 6 12-38 14z" fill="#6366F1" stroke="#312E81" stroke-width="2.5" stroke-linejoin="round"/><path d="M36 38l-10 22M36 38l12 22" stroke="#475569" stroke-width="3.5" stroke-linecap="round"/>',
        ),
      }),
    ]),
  }),
  Object.freeze({
    id: 'chef',
    audioKey: 'learn.professions.items.chef',
    vehiclePhotoKey: null,
    vehicleFallbackKey: null,
    svg: wrapProfSvg(
      '#FEF3C7',
      '<rect x="28" y="58" width="44" height="28" rx="12" fill="#FFFFFF" stroke="#B45309" stroke-width="2.5"/><circle cx="44" cy="68" r="2.2" fill="#B45309"/><circle cx="56" cy="68" r="2.2" fill="#B45309"/><circle cx="50" cy="44" r="15" fill="#FED7AA" stroke="#9A3412" stroke-width="2.2"/><path d="M32 34c-6-10 4-18 12-14 4-8 16-8 18 0 8-2 14 8 6 14z" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.4"/><circle cx="44" cy="44" r="2.2" fill="#0F172A"/><circle cx="56" cy="44" r="2.2" fill="#0F172A"/><path d="M45 50q5 4 10 0" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>',
    ),
    tools: Object.freeze([
      Object.freeze({
        id: 'chef_hat',
        professionId: 'chef',
        svg: wrapToolSvg(
          '#FFFBEB',
          '<path d="M18 38c-8-10 2-22 14-18 6-10 20-10 22 0 12-2 16 12 4 18z" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.8"/><rect x="20" y="38" width="32" height="18" rx="4" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.8"/>',
        ),
      }),
      Object.freeze({
        id: 'frying_pan',
        professionId: 'chef',
        svg: wrapToolSvg(
          '#FFFBEB',
          '<circle cx="28" cy="36" r="16" fill="#334155" stroke="#0F172A" stroke-width="2.8"/><path d="M44 36h18" stroke="#78350F" stroke-width="6" stroke-linecap="round"/><circle cx="28" cy="36" r="6" fill="#FACC15"/>',
        ),
      }),
      Object.freeze({
        id: 'wooden_spoon',
        professionId: 'chef',
        svg: wrapToolSvg(
          '#FFFBEB',
          '<ellipse cx="44" cy="24" rx="10" ry="12" fill="#D97706" stroke="#78350F" stroke-width="2.5" transform="rotate(35 44 24)"/><path d="M36 34l-18 22" stroke="#B45309" stroke-width="6" stroke-linecap="round"/>',
        ),
      }),
    ]),
  }),
  Object.freeze({
    id: 'builder',
    audioKey: 'learn.professions.items.builder',
    vehiclePhotoKey: 'vehicles.excavator',
    vehicleFallbackKey: 'excavator',
    svg: wrapProfSvg(
      '#FFEDD5',
      '<rect x="28" y="58" width="44" height="28" rx="12" fill="#F97316" stroke="#9A3412" stroke-width="2.5"/><path d="M36 60v24M64 60v24" stroke="#FDE047" stroke-width="4"/><circle cx="50" cy="44" r="15" fill="#FED7AA" stroke="#9A3412" stroke-width="2.2"/><path d="M30 39c2-16 38-16 40 0h6v5H24v-5z" fill="#FACC15" stroke="#A16207" stroke-width="2.5"/><circle cx="44" cy="45" r="2.2" fill="#0F172A"/><circle cx="56" cy="45" r="2.2" fill="#0F172A"/><path d="M45 51q5 4 10 0" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>',
    ),
    tools: Object.freeze([
      Object.freeze({
        id: 'hammer',
        professionId: 'builder',
        svg: wrapToolSvg(
          '#FFF7ED',
          '<path d="M22 22h28l6 8-6 4H22z" fill="#64748B" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round"/><rect x="31" y="32" width="10" height="28" rx="4" fill="#D97706" stroke="#78350F" stroke-width="2.5"/>',
        ),
      }),
      Object.freeze({
        id: 'hard_hat',
        professionId: 'builder',
        svg: wrapToolSvg(
          '#FFF7ED',
          '<path d="M14 44c2-20 42-20 44 0h6v6H8v-6z" fill="#FACC15" stroke="#A16207" stroke-width="2.8" stroke-linejoin="round"/><path d="M36 24v20" stroke="#CA8A04" stroke-width="3"/>',
        ),
      }),
      Object.freeze({
        id: 'trowel',
        professionId: 'builder',
        svg: wrapToolSvg(
          '#FFF7ED',
          '<polygon points="16,46 38,24 50,36 28,54" fill="#94A3B8" stroke="#334155" stroke-width="2.5" stroke-linejoin="round"/><path d="M44 30l12-12" stroke="#D97706" stroke-width="6" stroke-linecap="round"/>',
        ),
      }),
    ]),
  }),
  Object.freeze({
    id: 'police',
    audioKey: 'learn.professions.items.police',
    vehiclePhotoKey: 'vehicles.police_car',
    vehicleFallbackKey: 'police_car',
    svg: wrapProfSvg(
      '#E0F2FE',
      '<rect x="28" y="58" width="44" height="28" rx="12" fill="#1E3A8A" stroke="#0F172A" stroke-width="2.5"/><circle cx="60" cy="68" r="4" fill="#FACC15"/><circle cx="50" cy="44" r="15" fill="#FED7AA" stroke="#9A3412" stroke-width="2.2"/><path d="M28 36l22-10 22 10-4 6H32z" fill="#1D4ED8" stroke="#0F172A" stroke-width="2.4"/><circle cx="50" cy="34" r="3.5" fill="#FACC15"/><circle cx="44" cy="45" r="2.2" fill="#0F172A"/><circle cx="56" cy="45" r="2.2" fill="#0F172A"/><path d="M45 51q5 4 10 0" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>',
    ),
    tools: Object.freeze([
      Object.freeze({
        id: 'police_badge',
        professionId: 'police',
        svg: wrapToolSvg(
          '#EFF6FF',
          '<path d="M36 12l7 14 15 2-11 11 3 15-14-8-14 8 3-15-11-11 15-2z" fill="#FACC15" stroke="#A16207" stroke-width="2.8" stroke-linejoin="round"/><circle cx="36" cy="36" r="6" fill="#1D4ED8"/>',
        ),
      }),
      Object.freeze({
        id: 'whistle',
        professionId: 'police',
        svg: wrapToolSvg(
          '#EFF6FF',
          '<path d="M14 30h24a14 14 0 1 1-14 14v-6H14z" fill="#64748B" stroke="#1E293B" stroke-width="2.8" stroke-linejoin="round"/><circle cx="38" cy="42" r="5" fill="#E2E8F0"/>',
        ),
      }),
      Object.freeze({
        id: 'patrol_light',
        professionId: 'police',
        svg: wrapToolSvg(
          '#EFF6FF',
          '<rect x="16" y="46" width="40" height="10" rx="4" fill="#334155"/><path d="M22 46V32a14 14 0 0 1 28 0v14z" fill="#2563EB" stroke="#1E3A8A" stroke-width="2.5"/><path d="M36 10v6M16 18l5 4M56 18l-5 4" stroke="#38BDF8" stroke-width="3" stroke-linecap="round"/>',
        ),
      }),
    ]),
  }),
  Object.freeze({
    id: 'teacher',
    audioKey: 'learn.professions.items.teacher',
    vehiclePhotoKey: null,
    vehicleFallbackKey: null,
    svg: wrapProfSvg(
      '#F3E8FF',
      '<rect x="28" y="58" width="44" height="28" rx="12" fill="#9333EA" stroke="#581C87" stroke-width="2.5"/><circle cx="50" cy="42" r="15" fill="#FED7AA" stroke="#9A3412" stroke-width="2.2"/><path d="M34 36c4-14 28-14 32 0z" fill="#78350F"/><circle cx="44" cy="43" r="4.5" fill="none" stroke="#1E293B" stroke-width="2"/><circle cx="56" cy="43" r="4.5" fill="none" stroke="#1E293B" stroke-width="2"/><path d="M48.5 43h3" stroke="#1E293B" stroke-width="2"/><path d="M45 50q5 4 10 0" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>',
    ),
    tools: Object.freeze([
      Object.freeze({
        id: 'chalkboard',
        professionId: 'teacher',
        svg: wrapToolSvg(
          '#FAF5FF',
          '<rect x="12" y="16" width="48" height="36" rx="5" fill="#15803D" stroke="#92400E" stroke-width="4"/><text x="36" y="40" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="800">АБВ</text>',
        ),
      }),
      Object.freeze({
        id: 'book',
        professionId: 'teacher',
        svg: wrapToolSvg(
          '#FAF5FF',
          '<path d="M12 20q12-6 24 0v34q-12-6-24 0z" fill="#FFFFFF" stroke="#7C3AED" stroke-width="2.8" stroke-linejoin="round"/><path d="M60 20q-12-6-24 0v34q12-6 24 0z" fill="#F3E8FF" stroke="#7C3AED" stroke-width="2.8" stroke-linejoin="round"/>',
        ),
      }),
      Object.freeze({
        id: 'pencil',
        professionId: 'teacher',
        svg: wrapToolSvg(
          '#FAF5FF',
          '<path d="M16 54l6-16 26-26 10 10-26 26z" fill="#FACC15" stroke="#A16207" stroke-width="2.5" stroke-linejoin="round"/><polygon points="16,54 22,38 32,48" fill="#FED7AA"/><circle cx="17" cy="53" r="2.2" fill="#0F172A"/>',
        ),
      }),
    ]),
  }),
  Object.freeze({
    id: 'farmer',
    audioKey: 'learn.professions.items.farmer',
    vehiclePhotoKey: 'vehicles.tractor',
    vehicleFallbackKey: 'tractor',
    svg: wrapProfSvg(
      '#DCFCE7',
      '<rect x="28" y="58" width="44" height="28" rx="12" fill="#2563EB" stroke="#1E3A8A" stroke-width="2.5"/><path d="M36 58v16h28V58" fill="#16A34A"/><circle cx="50" cy="44" r="15" fill="#FED7AA" stroke="#9A3412" stroke-width="2.2"/><ellipse cx="50" cy="34" rx="26" ry="6" fill="#FACC15" stroke="#A16207" stroke-width="2.2"/><path d="M34 34c2-12 30-12 32 0z" fill="#FDE047" stroke="#A16207" stroke-width="2.2"/><circle cx="44" cy="45" r="2.2" fill="#0F172A"/><circle cx="56" cy="45" r="2.2" fill="#0F172A"/><path d="M45 51q5 4 10 0" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>',
    ),
    tools: Object.freeze([
      Object.freeze({
        id: 'watering_can',
        professionId: 'farmer',
        svg: wrapToolSvg(
          '#F0FDF4',
          '<rect x="22" y="28" width="26" height="26" rx="5" fill="#22C55E" stroke="#166534" stroke-width="2.8"/><path d="M48 38l12-10M22 34c-8 0-8 14 0 14" fill="none" stroke="#166534" stroke-width="3.5" stroke-linecap="round"/><circle cx="60" cy="27" r="3" fill="#38BDF8"/>',
        ),
      }),
      Object.freeze({
        id: 'tractor_tool',
        professionId: 'farmer',
        svg: wrapToolSvg(
          '#F0FDF4',
          '<rect x="18" y="24" width="22" height="20" rx="4" fill="#16A34A" stroke="#14532D" stroke-width="2.5"/><rect x="38" y="32" width="18" height="12" rx="3" fill="#22C55E" stroke="#14532D" stroke-width="2.5"/><circle cx="24" cy="48" r="9" fill="#1E293B" stroke="#FACC15" stroke-width="3"/><circle cx="50" cy="50" r="6" fill="#1E293B" stroke="#FACC15" stroke-width="2.5"/>',
        ),
      }),
      Object.freeze({
        id: 'wheat',
        professionId: 'farmer',
        svg: wrapToolSvg(
          '#F0FDF4',
          '<path d="M36 58V18" stroke="#A16207" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="28" cy="26" rx="6" ry="3.5" fill="#FACC15" transform="rotate(-30 28 26)"/><ellipse cx="44" cy="26" rx="6" ry="3.5" fill="#FACC15" transform="rotate(30 44 26)"/><ellipse cx="28" cy="38" rx="6" ry="3.5" fill="#EAB308" transform="rotate(-30 28 38)"/><ellipse cx="44" cy="38" rx="6" ry="3.5" fill="#EAB308" transform="rotate(30 44 38)"/>',
        ),
      }),
    ]),
  }),
]);

export const PROFESSION_IDS = Object.freeze(PROFESSIONS.map((p) => p.id));
export const PROFESSION_TOOLS = Object.freeze(PROFESSIONS.flatMap((p) => p.tools));

const PROFESSION_BY_ID = new Map(PROFESSIONS.map((p) => [p.id, p]));
const TOOL_BY_ID = new Map(PROFESSION_TOOLS.map((tool) => [tool.id, tool]));

/**
 * Look up a profession entry by ID.
 * @param {string} id
 */
export function getProfessionById(id) {
  return PROFESSION_BY_ID.get(id) || null;
}

/**
 * Look up a tool entry by ID.
 * @param {string} toolId
 */
export function getToolById(toolId) {
  return TOOL_BY_ID.get(toolId) || null;
}

/** Deterministic PRNG helper (LCG). */
function nextSeed(s) {
  return (Math.imul(1664525, s >>> 0) + 1013904223) >>> 0;
}

/** Deterministic shuffle returning a fresh array. */
function deterministicShuffle(list, seed) {
  const arr = list.slice();
  let s = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = nextSeed(s);
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generate a deterministic "Who Uses What?" question with guaranteed unique
 * distractors and strictly 1 correct choice.
 *
 * Alternates between:
 * - `'tool_for_profession'`: prompt shows a profession; choices are 3–4 tools
 *   (1 matching tool + distractors strictly from OTHER professions).
 * - `'profession_for_tool'`: prompt shows a tool; choices are 3–4 professions
 *   (1 matching profession + distractors strictly from OTHER professions).
 *
 * @param {number} roundIndex 0-based round index
 * @param {number} [seed=0]
 * @param {number} [choiceCount=3] 3 or 4 choices
 */
export function generateProfessionQuestion(roundIndex, seed = 0, choiceCount = 3) {
  const safeRound = Number.isInteger(roundIndex) && roundIndex >= 0 ? roundIndex : 0;
  const safeSeed = Number.isInteger(seed) && seed >= 0 ? seed : 0;
  const safeChoices = choiceCount === 4 ? 4 : 3;

  const profOrder = deterministicShuffle(PROFESSIONS, safeSeed + 101);
  const targetProf = profOrder[safeRound % profOrder.length];
  const targetTool = targetProf.tools[(safeRound + safeSeed) % targetProf.tools.length];
  const kind = safeRound % 2 === 0 ? 'tool_for_profession' : 'profession_for_tool';

  const otherProfs = deterministicShuffle(
    PROFESSIONS.filter((p) => p.id !== targetProf.id),
    safeSeed * 31 + safeRound * 17 + 7,
  );

  if (kind === 'tool_for_profession') {
    const distractors = otherProfs.slice(0, safeChoices - 1).map((p, idx) => {
      const tool = p.tools[(safeRound + idx) % p.tools.length];
      return {
        id: tool.id,
        professionId: p.id,
        labelKey: `learn.professions.tools.${tool.id}`,
        svg: tool.svg,
        isCorrect: false,
      };
    });

    const correctChoice = {
      id: targetTool.id,
      professionId: targetProf.id,
      labelKey: `learn.professions.tools.${targetTool.id}`,
      svg: targetTool.svg,
      isCorrect: true,
    };

    const choices = deterministicShuffle(
      [correctChoice, ...distractors],
      safeSeed * 13 + safeRound * 29 + 5,
    );

    return {
      kind,
      promptAudioKey: 'learn.professions.quizPromptTool',
      professionId: targetProf.id,
      toolId: targetTool.id,
      correctId: targetTool.id,
      choices,
    };
  }

  const distractors = otherProfs.slice(0, safeChoices - 1).map((p) => ({
    id: p.id,
    professionId: p.id,
    labelKey: `learn.professions.items.${p.id}.name`,
    svg: p.svg,
    isCorrect: false,
  }));

  const correctChoice = {
    id: targetProf.id,
    professionId: targetProf.id,
    labelKey: `learn.professions.items.${targetProf.id}.name`,
    svg: targetProf.svg,
    isCorrect: true,
  };

  const choices = deterministicShuffle(
    [correctChoice, ...distractors],
    safeSeed * 19 + safeRound * 37 + 11,
  );

  return {
    kind,
    promptAudioKey: 'learn.professions.quizPromptWho',
    professionId: targetProf.id,
    toolId: targetTool.id,
    correctId: targetProf.id,
    choices,
  };
}

/**
 * Pure answer checker for a generated Professions quiz question.
 * @param {{ correctId: string }} question
 * @param {string} chosenId
 * @returns {{ correct: boolean, correctId: string | null }}
 */
export function checkProfessionAnswer(question, chosenId) {
  if (!question || typeof question.correctId !== 'string') {
    return { correct: false, correctId: null };
  }
  return {
    correct: typeof chosenId === 'string' && chosenId === question.correctId,
    correctId: question.correctId,
  };
}

/**
 * Mount the Professions & Tools module into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountProfessions(container) {
  let submode = 'explore'; // 'explore' | 'quiz'
  let selectedProfId = PROFESSIONS[0].id;

  // Quiz state
  let quizSeed = 1;
  let quizRound = 0;
  let quizFinished = false;
  let quizLocked = false;
  let roundAssistedCount = 0;
  let advanceTimer = null;

  const clearAdvance = () => {
    if (advanceTimer !== null) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  };

  const speakProfession = (profId) => {
    const prof = getProfessionById(profId);
    if (!prof) return;
    const data = getRaw(prof.audioKey);
    const name = data && typeof data.name === 'string' ? data.name : prof.id;
    const desc = data && typeof data.desc === 'string' ? data.desc : '';
    void speakKey(prof.audioKey, `${name}. ${desc}`, getLang());
  };

  const renderExplore = (host) => {
    const activeProf = getProfessionById(selectedProfId) || PROFESSIONS[0];
    const activeName = t(`${activeProf.audioKey}.name`);
    const activeDesc = t(`${activeProf.audioKey}.desc`);

    const toolsHtml = activeProf.tools
      .map(
        (tool) => `
          <div class="prof-tool-chip">
            ${tool.svg}
            <span class="prof-tool-label">${t(`learn.professions.tools.${tool.id}`)}</span>
          </div>`,
      )
      .join('');

    const vehicleBadgeHtml = activeProf.vehiclePhotoKey
      ? `
        <div class="prof-vehicle-box">
          <span class="prof-section-caption">${t('learn.professions.vehicleHeading')}</span>
          <div class="prof-vehicle-thumb">
            ${renderMediaVisualHtml({
              photoKey: activeProf.vehiclePhotoKey,
              alt: t(`explore.vehicles.items.${activeProf.vehicleFallbackKey}.name`),
              title: t(`explore.vehicles.items.${activeProf.vehicleFallbackKey}.name`),
              fallbackSvg: VEHICLE_SVGS[activeProf.vehicleFallbackKey] || '',
              mode: 'photo',
              variant: 'thumb',
              zoomable: true,
            })}
          </div>
        </div>`
      : '';

    const cardsHtml = PROFESSIONS.map((prof) => {
      const name = t(`${prof.audioKey}.name`);
      return `
        <button
          type="button"
          class="prof-card ${prof.id === selectedProfId ? 'selected' : ''}"
          data-prof-id="${prof.id}"
          aria-label="${name}"
        >
          ${prof.svg}
          <span class="prof-card-name">${name}</span>
        </button>`;
    }).join('');

    host.innerHTML = `
      <p class="activity-hint" style="margin:0 0 14px;">${t('learn.professions.prompt')}</p>
      <div class="prof-hero-card" aria-live="polite">
        <div class="prof-hero-avatar">${activeProf.svg}</div>
        <div class="prof-hero-body">
          <h2 class="prof-hero-title">${activeName}</h2>
          <p class="prof-hero-desc">${activeDesc}</p>
          <div class="prof-tools-section">
            <span class="prof-section-caption">${t('learn.professions.toolsHeading')}</span>
            <div class="prof-tools-row">${toolsHtml}</div>
          </div>
          <button type="button" id="btn-prof-listen" class="pill-btn accent-btn" style="margin-top:12px;">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>
              <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
            </svg>
            <span>${t('common.listen')}</span>
          </button>
        </div>
        ${vehicleBadgeHtml}
      </div>
      <div class="prof-grid">${cardsHtml}</div>
    `;

    if (activeProf.vehiclePhotoKey) {
      attachMediaBehaviors(host, {
        onSpeak: () => speakProfession(activeProf.id),
        getFallbackSvg: () => VEHICLE_SVGS[activeProf.vehicleFallbackKey] || '',
      });
    }

    host.querySelectorAll('.prof-card[data-prof-id]').forEach((card) => {
      card.addEventListener('click', () => {
        const nextId = card.getAttribute('data-prof-id');
        if (!nextId) return;
        playTap();
        selectedProfId = nextId;
        renderExplore(host);
        speakProfession(selectedProfId);
      });
    });

    host.querySelector('#btn-prof-listen')?.addEventListener('click', () => {
      playTap();
      speakProfession(selectedProfId);
    });
  };

  const renderQuiz = (host) => {
    clearAdvance();
    quizLocked = false;

    if (quizFinished) {
      host.innerHTML = `
        <div class="celebration-box">
          <div style="font-size:3rem; margin-bottom:6px;">👩‍🚒👨‍⚕️👩‍🚀⭐</div>
          <h2 style="margin:0 0 8px; font-size:1.85rem; font-weight:900;">${t('learn.professions.roundWin')}</h2>
          <p style="margin:0 0 18px; font-size:1.15rem; font-weight:700; color:#475569;">${t('learn.professions.roundWinSub')}</p>
          <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
            <button type="button" id="btn-prof-quiz-replay" class="pill-btn primary-btn">${t('learn.professions.newRoundBtn')}</button>
            <button type="button" id="btn-prof-quiz-explore" class="pill-btn secondary-btn">${t('learn.professions.modeExplore')}</button>
          </div>
        </div>
      `;
      host.querySelector('#btn-prof-quiz-replay')?.addEventListener('click', () => {
        playTap();
        quizSeed += 1;
        quizRound = 0;
        quizFinished = false;
        roundAssistedCount = 0;
        renderQuiz(host);
      });
      host.querySelector('#btn-prof-quiz-explore')?.addEventListener('click', () => {
        playTap();
        submode = 'explore';
        renderShell();
      });
      return;
    }

    const mastery = getModuleMastery('professions');
    const adaptiveChoiceCount = mastery && mastery.recommendedTier === 'challenge' ? 4 : 3;
    const question = generateProfessionQuestion(quizRound, quizSeed, adaptiveChoiceCount);
    const correctIdx = question.choices.findIndex((c) => c.id === question.correctId);
    const questionScaffold = createQuestionScaffold(question.choices.length, correctIdx);
    const prof = getProfessionById(question.professionId);
    const tool = getToolById(question.toolId);
    const promptHeading =
      question.kind === 'tool_for_profession'
        ? t('learn.professions.quizQuestionTool', { name: t(`${prof.audioKey}.name`) })
        : t('learn.professions.quizQuestionWho', { tool: t(`learn.professions.tools.${tool.id}`) });

    const promptVisual = question.kind === 'tool_for_profession' ? prof.svg : tool.svg;

    const choicesHtml = question.choices
      .map(
        (choice, idx) => `
          <button type="button" class="quiz-choice-btn prof-quiz-choice" data-prof-choice="${choice.id}" data-prof-idx="${idx}">
            ${choice.svg}
            <span>${t(choice.labelKey)}</span>
          </button>`,
      )
      .join('');

    host.innerHTML = `
      <div class="quiz-card">
        <div class="quiz-progress">${t('learn.professions.taskCounter', { current: quizRound + 1, total: PROFESSIONS_QUIZ_ROUNDS })}</div>
        <div class="prof-quiz-prompt-visual">${promptVisual}</div>
        <h2 class="quiz-question">${promptHeading}</h2>
        <button type="button" id="btn-prof-quiz-listen" class="pill-btn secondary-btn" style="margin-bottom:16px;">${t('common.listen')}</button>
        <div id="prof-scaffold-hint" class="scaffold-hint-pill" role="status" hidden>💡 ${t('scaffolding.tryRemaining')}</div>
        <div class="quiz-choices">${choicesHtml}</div>
        <div id="prof-quiz-feedback" class="feedback-banner" aria-live="polite"></div>
      </div>
    `;

    void speakKey(question.promptAudioKey, t(question.promptAudioKey), getLang());

    host.querySelector('#btn-prof-quiz-listen')?.addEventListener('click', () => {
      playTap();
      void speakKey(question.promptAudioKey, t(question.promptAudioKey), getLang());
    });

    host.querySelectorAll('.prof-quiz-choice[data-prof-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (quizLocked || btn.disabled) return;
        const picked = btn.getAttribute('data-prof-choice');
        const pickedIdx = Number(btn.getAttribute('data-prof-idx'));
        const result = checkProfessionAnswer(question, picked);
        const fb = host.querySelector('#prof-quiz-feedback');
        if (result.correct) {
          quizLocked = true;
          const { wasAssisted } = questionScaffold.recordSuccess();
          if (wasAssisted) {
            roundAssistedCount += 1;
          }
          btn.classList.add('correct');
          playSuccess();
          if (fb) {
            fb.className = 'feedback-banner ok';
            fb.textContent = t('learn.professions.quizCorrect');
          }
          speakProfession(question.professionId);
          advanceTimer = window.setTimeout(() => {
            advanceTimer = null;
            if (quizRound + 1 < PROFESSIONS_QUIZ_ROUNDS) {
              quizRound += 1;
              renderQuiz(host);
            } else {
              quizFinished = true;
              playCelebration();
              recordModuleMastery('professions', roundAssistedCount);
              awardActivityStar('professions', 1);
              renderQuiz(host);
              void speakKey('learn.professions.roundWin', t('learn.professions.roundWin'), getLang());
            }
          }, 1150);
        } else {
          btn.classList.add('wrong');
          const snap = questionScaffold.recordError(pickedIdx);
          if (snap.hintActive) {
            const hintEl = host.querySelector('#prof-scaffold-hint');
            if (hintEl) hintEl.hidden = false;
            host.querySelectorAll('.prof-quiz-choice[data-prof-idx]').forEach((choiceBtn) => {
              const cIdx = Number(choiceBtn.getAttribute('data-prof-idx'));
              if (snap.eliminatedIndices.includes(cIdx)) {
                choiceBtn.classList.add('is-scaffold-dimmed');
                choiceBtn.disabled = true;
              }
            });
          }
          playGentleTryAgain();
          if (fb) {
            fb.className = 'feedback-banner try';
            fb.textContent = snap.hintActive
              ? t('scaffolding.tryRemaining')
              : t('learn.professions.quizTryAgain');
          }
        }
      });
    });
  };

  const renderShell = () => {
    clearAdvance();
    container.innerHTML = `
      <div class="prof-module">
        <div class="dino-mode-bar" role="tablist">
          <button type="button" class="pill-btn ${submode === 'explore' ? 'primary-btn' : 'secondary-btn'}" data-prof-mode="explore">
            👷 ${t('learn.professions.modeExplore')}
          </button>
          <button type="button" class="pill-btn ${submode === 'quiz' ? 'primary-btn' : 'secondary-btn'}" data-prof-mode="quiz">
            ⭐ ${t('learn.professions.modeQuiz')}
          </button>
        </div>
        <div id="prof-mode-host"></div>
      </div>
    `;

    container.querySelectorAll('[data-prof-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-prof-mode');
        if (!nextMode || nextMode === submode) return;
        playTap();
        stopSpeech();
        submode = nextMode;
        if (submode === 'quiz') {
          quizRound = 0;
          quizFinished = false;
          roundAssistedCount = 0;
        }
        renderShell();
      });
    });

    const host = container.querySelector('#prof-mode-host');
    if (!host) return;
    if (submode === 'explore') {
      renderExplore(host);
    } else {
      renderQuiz(host);
    }
  };

  renderShell();
  void speakKey('learn.professions.prompt', t('learn.professions.prompt'), getLang());

  return () => {
    clearAdvance();
    closePhotoLightbox();
    stopSpeech();
  };
}
