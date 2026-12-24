/**
 * Offline KidNet — Module B (PR #13 Wave 3): Seasons, Weather & Dress-Up (`seasons_dressup.js`).
 *
 * 100% pure inline SVG (0 new raster photos):
 * - 4 animated/rich seasonal weather scenes:
 *   1. Spring (Rain & Puddles)
 *   2. Summer (Sun & Heat)
 *   3. Autumn (Wind & Leaves)
 *   4. Winter (Snow & Cold)
 * - 15 inline SVG wardrobe items across 3 clear slots (`head`, `top`, `bottom`)
 *   that appear live on the friendly child character when selected.
 * - 2 submodes:
 *   1. "Dress for the Weather" (Game): spoken BG/EN seasonal prompt, child taps
 *      3 season-appropriate items (one per slot). Wrong choice gives gentle
 *      `playGentleTryAgain()` + soft hint; 3/3 right gives `playCelebration()`.
 *      Completing all 4 seasons awards a star via `awardActivityStar('seasons_dressup', 1)`.
 *   2. "Free Dress-Up": freely switch seasons and mix any outfit with zero errors.
 */

import { getLang, t } from '../core/i18n.js';
import { speakKey, stopSpeech } from '../core/audio.js';
import { playTap, playSuccess, playCelebration, playGentleTryAgain } from '../core/sfx.js';
import { awardActivityStar } from '../core/state.js';

export const WARDROBE_SLOTS = Object.freeze(['head', 'top', 'bottom']);
export const REQUIRED_OUTFIT_SLOTS = 3;

export const SEASONS = Object.freeze([
  Object.freeze({
    id: 'spring',
    emoji: '🌧️',
    accent: '#0EA5E9',
    audioPromptKey: 'play.seasonsDressup.prompts.spring',
  }),
  Object.freeze({
    id: 'summer',
    emoji: '☀️',
    accent: '#F59E0B',
    audioPromptKey: 'play.seasonsDressup.prompts.summer',
  }),
  Object.freeze({
    id: 'autumn',
    emoji: '🍂',
    accent: '#EA580C',
    audioPromptKey: 'play.seasonsDressup.prompts.autumn',
  }),
  Object.freeze({
    id: 'winter',
    emoji: '❄️',
    accent: '#3B82F6',
    audioPromptKey: 'play.seasonsDressup.prompts.winter',
  }),
]);

export const SEASON_IDS = Object.freeze(SEASONS.map((s) => s.id));
const SEASON_SET = new Set(SEASON_IDS);

/**
 * Helper to wrap a wardrobe palette icon SVG cleanly.
 * @param {string} inner
 * @returns {string}
 */
function wrapIconSvg(inner) {
  return `<svg viewBox="0 0 80 80" width="58" height="58" aria-hidden="true">${inner}</svg>`;
}

/**
 * Complete frozen wardrobe catalog (15 items, 5 per slot: head / top / bottom).
 * `svgIcon` renders in the picker button; `svgWear` overlays directly on the
 * 260×260 character scene SVG.
 */
export const WARDROBE_ITEMS = Object.freeze([
  // --- HEAD & ACCESSORY SLOT (5) ---
  Object.freeze({
    id: 'winter_hat',
    slot: 'head',
    seasons: Object.freeze(['winter']),
    svgIcon: wrapIconSvg(
      '<circle cx="40" cy="18" r="8" fill="#FEF08A" stroke="#CA8A04" stroke-width="2.5"/><path d="M16 52c0-18 10-28 24-28s24 10 24 28z" fill="#EF4444" stroke="#991B1B" stroke-width="3"/><rect x="13" y="48" width="54" height="12" rx="6" fill="#FCA5A5" stroke="#991B1B" stroke-width="2.5"/>',
    ),
    svgWear:
      '<g class="wear-head"><circle cx="130" cy="40" r="8" fill="#FEF08A" stroke="#CA8A04" stroke-width="2.5"/><path d="M98 76c0-20 14-30 32-30s32 10 32 30z" fill="#EF4444" stroke="#991B1B" stroke-width="3"/><rect x="95" y="70" width="70" height="12" rx="6" fill="#FCA5A5" stroke="#991B1B" stroke-width="2.5"/></g>',
  }),
  Object.freeze({
    id: 'sun_cap',
    slot: 'head',
    seasons: Object.freeze(['summer']),
    svgIcon: wrapIconSvg(
      '<path d="M16 48c0-16 11-26 24-26s24 10 24 26z" fill="#2563EB" stroke="#1E3A8A" stroke-width="3"/><path d="M36 46h34c2 6-6 10-16 10H16c0-5 8-10 20-10z" fill="#60A5FA" stroke="#1E3A8A" stroke-width="2.5"/>',
    ),
    svgWear:
      '<g class="wear-head"><path d="M98 76c0-18 14-28 32-28s32 10 32 28z" fill="#2563EB" stroke="#1E3A8A" stroke-width="3"/><path d="M126 73h48c2 7-8 10-22 10H98c0-5 12-10 28-10z" fill="#60A5FA" stroke="#1E3A8A" stroke-width="2.5"/></g>',
  }),
  Object.freeze({
    id: 'sun_glasses',
    slot: 'head',
    seasons: Object.freeze(['summer']),
    svgIcon: wrapIconSvg(
      '<rect x="10" y="30" width="26" height="18" rx="7" fill="#0F172A" stroke="#F59E0B" stroke-width="3.5"/><rect x="44" y="30" width="26" height="18" rx="7" fill="#0F172A" stroke="#F59E0B" stroke-width="3.5"/><path d="M36 38h8" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/><path d="M16 35l6 6M50 35l6 6" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round"/>',
    ),
    svgWear:
      '<g class="wear-head"><rect x="104" y="88" width="22" height="14" rx="5" fill="#0F172A" stroke="#F59E0B" stroke-width="2.6"/><rect x="134" y="88" width="22" height="14" rx="5" fill="#0F172A" stroke="#F59E0B" stroke-width="2.6"/><path d="M126 94h8" stroke="#F59E0B" stroke-width="3"/><path d="M109 92l4 4M139 92l4 4" stroke="#38BDF8" stroke-width="2" stroke-linecap="round"/></g>',
  }),
  Object.freeze({
    id: 'umbrella',
    slot: 'head',
    seasons: Object.freeze(['spring']),
    svgIcon: wrapIconSvg(
      '<path d="M10 42c4-20 18-30 30-30s26 10 30 30c-8-4-14-4-20 0-6-4-14-4-20 0-6-4-12-4-20 0z" fill="#0EA5E9" stroke="#0369A1" stroke-width="3" stroke-linejoin="round"/><path d="M40 42v22a6 6 0 0 1-12 0" fill="none" stroke="#92400E" stroke-width="3.5" stroke-linecap="round"/>',
    ),
    svgWear:
      '<g class="wear-head"><path d="M174 52v96a7 7 0 0 1-14 0" fill="none" stroke="#78350F" stroke-width="4" stroke-linecap="round"/><path d="M112 56c8-28 34-40 62-40s54 12 62 40c-14-6-26-6-40 0-14-6-30-6-44 0-14-6-26-6-40 0z" fill="#0EA5E9" stroke="#0369A1" stroke-width="3" stroke-linejoin="round"/></g>',
  }),
  Object.freeze({
    id: 'scarf',
    slot: 'head',
    seasons: Object.freeze(['autumn', 'winter']),
    svgIcon: wrapIconSvg(
      '<rect x="14" y="24" width="52" height="18" rx="9" fill="#F97316" stroke="#9A3412" stroke-width="3"/><rect x="44" y="34" width="16" height="32" rx="6" fill="#FB923C" stroke="#9A3412" stroke-width="3"/><path d="M22 33h36M48 48h8M48 56h8" stroke="#FEF08A" stroke-width="3" stroke-linecap="round"/>',
    ),
    svgWear:
      '<g class="wear-head"><rect x="102" y="120" width="56" height="16" rx="8" fill="#F97316" stroke="#9A3412" stroke-width="2.8"/><rect x="136" y="130" width="16" height="30" rx="6" fill="#FB923C" stroke="#9A3412" stroke-width="2.8"/><path d="M110 128h40M140 144h8M140 152h8" stroke="#FEF08A" stroke-width="2.5" stroke-linecap="round"/></g>',
  }),

  // --- TOP / OUTERWEAR SLOT (5) ---
  Object.freeze({
    id: 'winter_coat',
    slot: 'top',
    seasons: Object.freeze(['winter']),
    svgIcon: wrapIconSvg(
      '<path d="M24 16h32l14 16-8 10-6-6v30H24V36l-6 6-8-10z" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="3" stroke-linejoin="round"/><path d="M40 18v48" stroke="#93C5FD" stroke-width="3"/><path d="M24 34h32M24 48h32" stroke="#60A5FA" stroke-width="2" opacity="0.7"/>',
    ),
    svgWear:
      '<g class="wear-top"><path d="M100 130h60l24 28-14 14-12-10v44h-56v-44l-12 10-14-14z" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="3" stroke-linejoin="round"/><path d="M130 132v74" stroke="#BFDBFE" stroke-width="3"/><path d="M102 154h56M102 174h56" stroke="#60A5FA" stroke-width="2.2" opacity="0.75"/></g>',
  }),
  Object.freeze({
    id: 'raincoat',
    slot: 'top',
    seasons: Object.freeze(['spring']),
    svgIcon: wrapIconSvg(
      '<path d="M26 16h28l16 18-9 9-7-7v30H26V36l-7 7-9-9z" fill="#FACC15" stroke="#A16207" stroke-width="3" stroke-linejoin="round"/><circle cx="40" cy="34" r="3" fill="#A16207"/><circle cx="40" cy="48" r="3" fill="#A16207"/>',
    ),
    svgWear:
      '<g class="wear-top"><path d="M100 130h60l24 28-14 14-12-10v44h-56v-44l-12 10-14-14z" fill="#FACC15" stroke="#A16207" stroke-width="3" stroke-linejoin="round"/><circle cx="130" cy="154" r="3.5" fill="#A16207"/><circle cx="130" cy="174" r="3.5" fill="#A16207"/></g>',
  }),
  Object.freeze({
    id: 'tshirt',
    slot: 'top',
    seasons: Object.freeze(['summer']),
    svgIcon: wrapIconSvg(
      '<path d="M24 18h32l14 14-10 10-6-6v28H26V36l-6 6-10-10z" fill="#22C55E" stroke="#166534" stroke-width="3" stroke-linejoin="round"/><circle cx="40" cy="40" r="8" fill="#FEF08A"/>',
    ),
    svgWear:
      '<g class="wear-top"><path d="M102 132h56l20 20-12 12-10-8v44h-52v-44l-10 8-12-12z" fill="#22C55E" stroke="#166534" stroke-width="3" stroke-linejoin="round"/><circle cx="130" cy="164" r="10" fill="#FEF08A"/></g>',
  }),
  Object.freeze({
    id: 'hoodie',
    slot: 'top',
    seasons: Object.freeze(['autumn']),
    svgIcon: wrapIconSvg(
      '<path d="M24 20h32l14 16-8 10-6-6v26H24V40l-6 6-8-10z" fill="#D97706" stroke="#78350F" stroke-width="3" stroke-linejoin="round"/><rect x="30" y="44" width="20" height="12" rx="4" fill="#FDE68A" stroke="#78350F" stroke-width="2"/>',
    ),
    svgWear:
      '<g class="wear-top"><path d="M100 132h60l22 26-13 12-11-9v41h-56v-41l-11 9-13-12z" fill="#D97706" stroke="#78350F" stroke-width="3" stroke-linejoin="round"/><rect x="114" y="170" width="32" height="16" rx="5" fill="#FDE68A" stroke="#78350F" stroke-width="2.2"/></g>',
  }),
  Object.freeze({
    id: 'windbreaker',
    slot: 'top',
    seasons: Object.freeze(['autumn', 'spring']),
    svgIcon: wrapIconSvg(
      '<path d="M24 18h32l14 16-8 10-6-6v28H24V38l-6 6-8-10z" fill="#14B8A6" stroke="#115E59" stroke-width="3" stroke-linejoin="round"/><path d="M24 44h32" stroke="#FDE047" stroke-width="5"/>',
    ),
    svgWear:
      '<g class="wear-top"><path d="M100 132h60l22 26-13 12-11-9v42h-56v-42l-11 9-13-12z" fill="#14B8A6" stroke="#115E59" stroke-width="3" stroke-linejoin="round"/><path d="M102 168h56" stroke="#FDE047" stroke-width="6"/></g>',
  }),

  // --- BOTTOM / SHOES SLOT (5) ---
  Object.freeze({
    id: 'winter_boots',
    slot: 'bottom',
    seasons: Object.freeze(['winter']),
    svgIcon: wrapIconSvg(
      '<path d="M16 24h16v28h10v12H16zM44 24h16v28h10v12H44z" fill="#7C3AED" stroke="#4C1D95" stroke-width="3" stroke-linejoin="round"/><rect x="14" y="22" width="20" height="8" rx="4" fill="#F8FAFC"/><rect x="42" y="22" width="20" height="8" rx="4" fill="#F8FAFC"/>',
    ),
    svgWear:
      '<g class="wear-bottom"><path d="M104 208h20v24h8v12h-28zM136 208h20v24h8v12h-28z" fill="#7C3AED" stroke="#4C1D95" stroke-width="2.8" stroke-linejoin="round"/><rect x="102" y="206" width="24" height="7" rx="3.5" fill="#F8FAFC"/><rect x="134" y="206" width="24" height="7" rx="3.5" fill="#F8FAFC"/></g>',
  }),
  Object.freeze({
    id: 'rain_boots',
    slot: 'bottom',
    seasons: Object.freeze(['spring']),
    svgIcon: wrapIconSvg(
      '<path d="M16 24h16v28h10v12H16zM44 24h16v28h10v12H44z" fill="#EF4444" stroke="#991B1B" stroke-width="3" stroke-linejoin="round"/><rect x="16" y="58" width="26" height="6" rx="2" fill="#FDE047"/><rect x="44" y="58" width="26" height="6" rx="2" fill="#FDE047"/>',
    ),
    svgWear:
      '<g class="wear-bottom"><path d="M104 208h20v24h8v12h-28zM136 208h20v24h8v12h-28z" fill="#EF4444" stroke="#991B1B" stroke-width="2.8" stroke-linejoin="round"/><rect x="104" y="238" width="28" height="6" rx="2" fill="#FDE047"/><rect x="136" y="238" width="28" height="6" rx="2" fill="#FDE047"/></g>',
  }),
  Object.freeze({
    id: 'shorts',
    slot: 'bottom',
    seasons: Object.freeze(['summer']),
    svgIcon: wrapIconSvg(
      '<path d="M18 22h44l6 38H44l-4-16-4 16H12z" fill="#0284C7" stroke="#0C4A6E" stroke-width="3" stroke-linejoin="round"/><path d="M22 28h36" stroke="#BAE6FD" stroke-width="3" stroke-linecap="round"/>',
    ),
    svgWear:
      '<g class="wear-bottom"><path d="M102 198h56l6 26h-26l-8-12-8 12H96z" fill="#0284C7" stroke="#0C4A6E" stroke-width="2.8" stroke-linejoin="round"/></g>',
  }),
  Object.freeze({
    id: 'sneakers',
    slot: 'bottom',
    seasons: Object.freeze(['autumn', 'spring']),
    svgIcon: wrapIconSvg(
      '<path d="M10 46h28l8 12H10zM40 46h28l8 12H40z" fill="#EC4899" stroke="#831843" stroke-width="3" stroke-linejoin="round"/><rect x="10" y="56" width="36" height="6" rx="3" fill="#FFFFFF"/><rect x="40" y="56" width="36" height="6" rx="3" fill="#FFFFFF"/>',
    ),
    svgWear:
      '<g class="wear-bottom"><path d="M100 228h26l6 14h-32zM134 228h26l6 14h-32z" fill="#EC4899" stroke="#831843" stroke-width="2.6" stroke-linejoin="round"/><rect x="100" y="238" width="32" height="5" rx="2.5" fill="#FFFFFF"/><rect x="134" y="238" width="32" height="5" rx="2.5" fill="#FFFFFF"/></g>',
  }),
  Object.freeze({
    id: 'sandals',
    slot: 'bottom',
    seasons: Object.freeze(['summer']),
    svgIcon: wrapIconSvg(
      '<rect x="10" y="50" width="28" height="10" rx="5" fill="#F59E0B" stroke="#92400E" stroke-width="2.8"/><path d="M16 50c4-10 12-10 16 0" fill="none" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/><rect x="42" y="50" width="28" height="10" rx="5" fill="#F59E0B" stroke="#92400E" stroke-width="2.8"/><path d="M48 50c4-10 12-10 16 0" fill="none" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/>',
    ),
    svgWear:
      '<g class="wear-bottom"><rect x="100" y="234" width="28" height="9" rx="4.5" fill="#F59E0B" stroke="#92400E" stroke-width="2.4"/><path d="M106 234c4-8 12-8 16 0" fill="none" stroke="#EF4444" stroke-width="3.5" stroke-linecap="round"/><rect x="134" y="234" width="28" height="9" rx="4.5" fill="#F59E0B" stroke="#92400E" stroke-width="2.4"/><path d="M140 234c4-8 12-8 16 0" fill="none" stroke="#EF4444" stroke-width="3.5" stroke-linecap="round"/></g>',
  }),
]);

const ITEM_BY_ID = new Map(WARDROBE_ITEMS.map((item) => [item.id, item]));

/**
 * Return true if `seasonId` is one of the 4 valid seasons.
 * @param {unknown} seasonId
 * @returns {boolean}
 */
export function isValidSeasonId(seasonId) {
  return typeof seasonId === 'string' && SEASON_SET.has(seasonId);
}

/**
 * Strictly check whether wardrobe item `itemId` is appropriate for `seasonId`.
 * Unknown item or season IDs fail closed (`false`).
 * @param {string} itemId
 * @param {string} seasonId
 * @returns {boolean}
 */
export function isItemSuitableForSeason(itemId, seasonId) {
  if (!isValidSeasonId(seasonId)) {
    return false;
  }
  const item = ITEM_BY_ID.get(itemId);
  if (!item) {
    return false;
  }
  return item.seasons.includes(seasonId);
}

/**
 * Create a clean empty 3-slot outfit (`head`, `top`, `bottom`).
 * @returns {{ head: string | null, top: string | null, bottom: string | null }}
 */
export function createEmptyOutfit() {
  return { head: null, top: null, bottom: null };
}

/**
 * Evaluate how many of the 3 slots (`head`, `top`, `bottom`) currently hold
 * season-appropriate clothing for `seasonId`.
 * @param {{ head?: string | null, top?: string | null, bottom?: string | null }} outfit
 * @param {string} seasonId
 * @returns {{ matchedSlots: string[], matchedCount: number, requiredCount: number, isComplete: boolean }}
 */
export function evaluateSeasonOutfit(outfit, seasonId) {
  if (!outfit || typeof outfit !== 'object' || !isValidSeasonId(seasonId)) {
    return {
      matchedSlots: [],
      matchedCount: 0,
      requiredCount: REQUIRED_OUTFIT_SLOTS,
      isComplete: false,
    };
  }
  const matchedSlots = [];
  for (const slot of WARDROBE_SLOTS) {
    const equippedId = outfit[slot];
    if (typeof equippedId === 'string' && isItemSuitableForSeason(equippedId, seasonId)) {
      const item = ITEM_BY_ID.get(equippedId);
      if (item && item.slot === slot) {
        matchedSlots.push(slot);
      }
    }
  }
  return {
    matchedSlots,
    matchedCount: matchedSlots.length,
    requiredCount: REQUIRED_OUTFIT_SLOTS,
    isComplete: matchedSlots.length >= REQUIRED_OUTFIT_SLOTS,
  };
}

/**
 * Pure state transition when the child taps wardrobe item `itemId`.
 * - In `'game'` mode: only season-appropriate items are accepted into their slot.
 * - In `'free'` mode: any valid wardrobe item is accepted freely into its slot.
 *
 * @param {{ head: string | null, top: string | null, bottom: string | null }} outfit
 * @param {string} itemId
 * @param {string} seasonId
 * @param {'game' | 'free'} [mode='game']
 */
export function applyOutfitItem(outfit, itemId, seasonId, mode = 'game') {
  const current = {
    head: outfit && typeof outfit.head === 'string' ? outfit.head : null,
    top: outfit && typeof outfit.top === 'string' ? outfit.top : null,
    bottom: outfit && typeof outfit.bottom === 'string' ? outfit.bottom : null,
  };
  const item = ITEM_BY_ID.get(itemId);
  if (!item || !isValidSeasonId(seasonId)) {
    const evalRes = evaluateSeasonOutfit(current, seasonId);
    return {
      outfit: current,
      accepted: false,
      suitable: false,
      slot: null,
      matchedCount: evalRes.matchedCount,
      isComplete: evalRes.isComplete,
    };
  }

  const suitable = item.seasons.includes(seasonId);
  if (mode === 'game' && !suitable) {
    const evalRes = evaluateSeasonOutfit(current, seasonId);
    return {
      outfit: current,
      accepted: false,
      suitable: false,
      slot: item.slot,
      matchedCount: evalRes.matchedCount,
      isComplete: evalRes.isComplete,
    };
  }

  const nextOutfit = { ...current, [item.slot]: item.id };
  const evalRes = evaluateSeasonOutfit(nextOutfit, seasonId);
  return {
    outfit: nextOutfit,
    accepted: true,
    suitable,
    slot: item.slot,
    matchedCount: evalRes.matchedCount,
    isComplete: evalRes.isComplete,
  };
}

/**
 * Render the seasonal background SVG artwork behind the character.
 * @param {string} seasonId
 * @returns {string}
 */
function renderSeasonBackdrop(seasonId) {
  switch (seasonId) {
    case 'spring':
      return `
        <rect width="260" height="260" rx="26" fill="#DBEAFE"/>
        <ellipse cx="130" cy="242" rx="145" ry="44" fill="#86EFAC"/>
        <ellipse cx="70" cy="236" rx="34" ry="10" fill="#38BDF8" opacity="0.72"/>
        <ellipse cx="204" cy="242" rx="28" ry="8" fill="#38BDF8" opacity="0.65"/>
        <path d="M26 52h54a14 14 0 0 0 0-28 18 18 0 0 0-34-4 14 14 0 0 0-20 32z" fill="#94A3B8"/>
        <path d="M168 48h58a14 14 0 0 0 0-28 18 18 0 0 0-34-4 14 14 0 0 0-24 32z" fill="#94A3B8"/>
        <g class="season-anim-rain" stroke="#0284C7" stroke-width="3" stroke-linecap="round">
          <line x1="42" y1="64" x2="36" y2="82"/><line x1="68" y1="74" x2="62" y2="92"/>
          <line x1="186" y1="62" x2="180" y2="80"/><line x1="214" y1="72" x2="208" y2="90"/>
          <line x1="54" y1="126" x2="48" y2="144"/><line x1="202" y1="128" x2="196" y2="146"/>
        </g>
        <circle cx="38" cy="222" r="6" fill="#F472B6"/><circle cx="38" cy="222" r="2.5" fill="#FEF08A"/>
        <circle cx="228" cy="220" r="6" fill="#F472B6"/><circle cx="228" cy="220" r="2.5" fill="#FEF08A"/>`;
    case 'summer':
      return `
        <rect width="260" height="260" rx="26" fill="#FEF9C3"/>
        <ellipse cx="130" cy="242" rx="145" ry="44" fill="#4ADE80"/>
        <circle cx="48" cy="48" r="26" fill="#FACC15" stroke="#F59E0B" stroke-width="4" class="season-anim-sun"/>
        <g stroke="#F59E0B" stroke-width="4" stroke-linecap="round">
          <line x1="48" y1="10" x2="48" y2="16"/><line x1="48" y1="80" x2="48" y2="86"/>
          <line x1="10" y1="48" x2="16" y2="48"/><line x1="80" y1="48" x2="86" y2="48"/>
          <line x1="22" y1="22" x2="27" y2="27"/><line x1="69" y1="69" x2="74" y2="74"/>
        </g>
        <path d="M180 56h48a12 12 0 0 0 0-24 15 15 0 0 0-28-4 12 12 0 0 0-20 28z" fill="#FFFFFF" opacity="0.9"/>
        <circle cx="44" cy="224" r="7" fill="#FB7185"/><circle cx="220" cy="224" r="7" fill="#A855F7"/>`;
    case 'autumn':
      return `
        <rect width="260" height="260" rx="26" fill="#FFEDD5"/>
        <ellipse cx="130" cy="242" rx="145" ry="44" fill="#FDBA74"/>
        <g fill="none" stroke="#94A3B8" stroke-width="3" stroke-linecap="round" opacity="0.7">
          <path d="M18 54h44a8 8 0 1 0-8-8"/><path d="M182 44h50a8 8 0 1 1-8 8"/>
        </g>
        <g class="season-anim-leaves">
          <ellipse cx="44" cy="94" rx="10" ry="6" fill="#EA580C" transform="rotate(-24 44 94)"/>
          <ellipse cx="216" cy="84" rx="10" ry="6" fill="#D97706" transform="rotate(28 216 84)"/>
          <ellipse cx="58" cy="176" rx="9" ry="5" fill="#DC2626" transform="rotate(18 58 176)"/>
          <ellipse cx="212" cy="172" rx="10" ry="6" fill="#F59E0B" transform="rotate(-18 212 172)"/>
        </g>`;
    case 'winter':
    default:
      return `
        <rect width="260" height="260" rx="26" fill="#E0F2FE"/>
        <ellipse cx="130" cy="242" rx="145" ry="46" fill="#FFFFFF"/>
        <polygon points="34,214 52,162 70,214" fill="#15803D"/><polygon points="38,194 52,150 66,194" fill="#16A34A"/>
        <g class="season-anim-snow" fill="#FFFFFF" stroke="#60A5FA" stroke-width="1.5">
          <circle cx="38" cy="44" r="6"/><circle cx="84" cy="30" r="5"/>
          <circle cx="196" cy="36" r="6"/><circle cx="228" cy="78" r="5"/>
          <circle cx="48" cy="116" r="5"/><circle cx="212" cy="140" r="6"/>
        </g>`;
  }
}

/**
 * Render the complete 260×260 SVG scene with seasonal weather, friendly child
 * character, and live equipped clothing overlays.
 * @param {string} seasonId
 * @param {{ head: string | null, top: string | null, bottom: string | null }} outfit
 * @returns {string}
 */
function renderSeasonSceneSvg(seasonId, outfit) {
  const headItem = outfit.head ? ITEM_BY_ID.get(outfit.head) : null;
  const topItem = outfit.top ? ITEM_BY_ID.get(outfit.top) : null;
  const bottomItem = outfit.bottom ? ITEM_BY_ID.get(outfit.bottom) : null;

  return `
    <svg viewBox="0 0 260 260" width="260" height="260" class="seasons-scene-svg" role="img" aria-label="${t(`play.seasonsDressup.seasonLabels.${seasonId}`)}">
      ${renderSeasonBackdrop(seasonId)}
      <!-- Base friendly kid character -->
      <g class="dressup-character">
        <!-- Legs & base pants -->
        <rect x="108" y="196" width="16" height="40" rx="7" fill="#64748B" stroke="#334155" stroke-width="2.5"/>
        <rect x="136" y="196" width="16" height="40" rx="7" fill="#64748B" stroke="#334155" stroke-width="2.5"/>
        <!-- Arms -->
        <path d="M104 142l-24 26" stroke="#FDBA74" stroke-width="14" stroke-linecap="round"/>
        <path d="M156 142l24 26" stroke="#FDBA74" stroke-width="14" stroke-linecap="round"/>
        <!-- Base undershirt -->
        <rect x="104" y="132" width="52" height="68" rx="18" fill="#E2E8F0" stroke="#64748B" stroke-width="2.5"/>
        <!-- Head -->
        <circle cx="130" cy="96" r="30" fill="#FED7AA" stroke="#C2410C" stroke-width="2.6"/>
        <!-- Hair -->
        <path d="M102 88c4-22 52-22 56 0-12-8-44-8-56 0z" fill="#78350F"/>
        <!-- Smiling face -->
        <circle cx="119" cy="96" r="3.4" fill="#1E293B"/>
        <circle cx="141" cy="96" r="3.4" fill="#1E293B"/>
        <circle cx="111" cy="104" r="4.5" fill="#FDA4AF" opacity="0.65"/>
        <circle cx="149" cy="104" r="4.5" fill="#FDA4AF" opacity="0.65"/>
        <path d="M121 108q9 8 18 0" fill="none" stroke="#9A3412" stroke-width="3" stroke-linecap="round"/>
      </g>
      ${bottomItem ? bottomItem.svgWear : ''}
      ${topItem ? topItem.svgWear : ''}
      ${headItem ? headItem.svgWear : ''}
    </svg>
  `;
}

/**
 * Mount the Seasons & Dress-Up module into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountSeasonsDressup(container) {
  let submode = 'game'; // 'game' | 'free'
  let seasonIndex = 0;
  let outfit = createEmptyOutfit();
  let roundFinished = false;
  let feedbackText = '';
  let feedbackKind = ''; // '' | 'ok' | 'try'
  let shakenItemId = null;

  const getCurrentSeason = () => SEASONS[seasonIndex % SEASONS.length];

  const speakSeasonPrompt = (season) => {
    void speakKey(
      season.audioPromptKey,
      t(season.audioPromptKey),
      getLang(),
    );
  };

  const render = () => {
    const season = getCurrentSeason();
    const evalState = evaluateSeasonOutfit(outfit, season.id);

    if (submode === 'game' && roundFinished) {
      container.innerHTML = `
        <div class="celebration-box">
          <div style="font-size:3rem; margin-bottom:6px;">🌧️☀️🍂❄️⭐</div>
          <h2 style="margin:0 0 8px; font-size:1.85rem; font-weight:900;">${t('play.seasonsDressup.roundWin')}</h2>
          <p style="margin:0 0 18px; font-size:1.15rem; font-weight:700; color:#475569;">${t('play.seasonsDressup.roundWinSub')}</p>
          <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
            <button type="button" id="btn-seasons-replay" class="pill-btn primary-btn">${t('play.seasonsDressup.playAgainBtn')}</button>
            <button type="button" id="btn-seasons-free" class="pill-btn secondary-btn">${t('play.seasonsDressup.modeFree')}</button>
          </div>
        </div>
      `;
      container.querySelector('#btn-seasons-replay')?.addEventListener('click', () => {
        playTap();
        seasonIndex = 0;
        outfit = createEmptyOutfit();
        roundFinished = false;
        feedbackText = '';
        feedbackKind = '';
        render();
        speakSeasonPrompt(getCurrentSeason());
      });
      container.querySelector('#btn-seasons-free')?.addEventListener('click', () => {
        playTap();
        submode = 'free';
        roundFinished = false;
        feedbackText = '';
        feedbackKind = '';
        render();
      });
      return;
    }

    const seasonPickerHtml =
      submode === 'free'
        ? `<div class="game-controls" style="margin-bottom:12px;">
            ${SEASONS.map(
              (s, idx) => `
                <button type="button" class="tier-btn ${idx === seasonIndex ? 'active' : ''}" data-free-season="${idx}">
                  ${s.emoji} ${t(`play.seasonsDressup.seasonLabels.${s.id}`)}
                </button>`,
            ).join('')}
            <button type="button" id="btn-seasons-reset-outfit" class="pill-btn secondary-btn">${t('play.seasonsDressup.resetOutfitBtn')}</button>
          </div>`
        : `<div class="game-controls" style="margin-bottom:10px;">
            <span class="quiz-progress">${t('play.seasonsDressup.seasonCounter', { current: seasonIndex + 1, total: SEASONS.length })}</span>
            <span class="timer-chip">${t('play.seasonsDressup.progressLabel', { done: evalState.matchedCount, total: REQUIRED_OUTFIT_SLOTS })}</span>
            <button type="button" id="btn-season-listen" class="pill-btn accent-btn">${t('common.listen')}</button>
          </div>`;

    const wardrobeHtml = WARDROBE_SLOTS.map((slot) => {
      const slotItems = WARDROBE_ITEMS.filter((item) => item.slot === slot);
      const isSlotMatched = submode === 'game' && evalState.matchedSlots.includes(slot);
      return `
        <div class="wardrobe-slot-group">
          <div class="wardrobe-slot-header">
            <span class="wardrobe-slot-title">${t(`play.seasonsDressup.slots.${slot}`)}</span>
            ${isSlotMatched ? '<span class="wardrobe-slot-done" aria-hidden="true">✓</span>' : ''}
          </div>
          <div class="wardrobe-items-row">
            ${slotItems
              .map((item) => {
                const isEquipped = outfit[slot] === item.id;
                const isShaken = shakenItemId === item.id;
                return `
                  <button
                    type="button"
                    class="wardrobe-item-btn ${isEquipped ? 'is-equipped' : ''} ${isShaken ? 'is-wrong' : ''}"
                    data-wardrobe-id="${item.id}"
                    aria-pressed="${isEquipped ? 'true' : 'false'}"
                  >
                    ${item.svgIcon}
                    <span class="wardrobe-item-label">${t(`play.seasonsDressup.items.${item.id}`)}</span>
                  </button>`;
              })
              .join('')}
          </div>
        </div>
      `;
    }).join('');

    const nextSeasonBtnHtml =
      submode === 'game' && evalState.isComplete
        ? `<button type="button" id="btn-season-next" class="pill-btn primary-btn bounce-pop" style="margin-top:12px;">
            ${seasonIndex + 1 < SEASONS.length ? t('play.seasonsDressup.nextSeasonBtn') : t('common.done')} →
          </button>`
        : '';

    container.innerHTML = `
      <div class="seasons-module">
        <div class="dino-mode-bar" role="tablist">
          <button type="button" class="pill-btn ${submode === 'game' ? 'primary-btn' : 'secondary-btn'}" data-seasons-mode="game">
            🧥 ${t('play.seasonsDressup.modeGame')}
          </button>
          <button type="button" class="pill-btn ${submode === 'free' ? 'primary-btn' : 'secondary-btn'}" data-seasons-mode="free">
            🎨 ${t('play.seasonsDressup.modeFree')}
          </button>
        </div>

        ${seasonPickerHtml}

        <div class="seasons-layout">
          <div class="seasons-stage-card">
            <div class="seasons-banner-pill" style="border-color:${season.accent};">
              <span>${season.emoji} ${t(`play.seasonsDressup.seasonLabels.${season.id}`)}</span>
              <span class="seasons-weather-sub">— ${t(`play.seasonsDressup.weatherLabels.${season.id}`)}</span>
            </div>
            <p class="seasons-prompt-text">
              ${submode === 'game' ? t(season.audioPromptKey) : t('play.seasonsDressup.freeHint')}
            </p>
            <div class="seasons-scene-wrap">
              ${renderSeasonSceneSvg(season.id, outfit)}
            </div>
            ${
              feedbackText
                ? `<div class="feedback-banner ${feedbackKind}" aria-live="polite" style="margin-top:10px;">${feedbackText}</div>`
                : ''
            }
            ${nextSeasonBtnHtml}
          </div>

          <div class="seasons-wardrobe-panel">
            ${wardrobeHtml}
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-seasons-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-seasons-mode');
        if (!nextMode || nextMode === submode) return;
        playTap();
        stopSpeech();
        submode = nextMode;
        outfit = createEmptyOutfit();
        roundFinished = false;
        feedbackText = '';
        feedbackKind = '';
        shakenItemId = null;
        if (submode === 'game') {
          seasonIndex = 0;
          render();
          speakSeasonPrompt(getCurrentSeason());
        } else {
          render();
        }
      });
    });

    container.querySelectorAll('[data-free-season]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playTap();
        seasonIndex = Number(btn.getAttribute('data-free-season')) || 0;
        render();
      });
    });

    container.querySelector('#btn-seasons-reset-outfit')?.addEventListener('click', () => {
      playTap();
      outfit = createEmptyOutfit();
      render();
    });

    container.querySelector('#btn-season-listen')?.addEventListener('click', () => {
      playTap();
      speakSeasonPrompt(season);
    });

    container.querySelector('#btn-season-next')?.addEventListener('click', () => {
      playTap();
      if (seasonIndex + 1 < SEASONS.length) {
        seasonIndex += 1;
        outfit = createEmptyOutfit();
        feedbackText = '';
        feedbackKind = '';
        shakenItemId = null;
        render();
        speakSeasonPrompt(getCurrentSeason());
      } else {
        roundFinished = true;
        playCelebration();
        awardActivityStar('seasons_dressup', 1);
        render();
        void speakKey('play.seasonsDressup.roundWin', t('play.seasonsDressup.roundWin'), getLang());
      }
    });

    container.querySelectorAll('[data-wardrobe-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.getAttribute('data-wardrobe-id');
        if (!itemId) return;
        if (submode === 'game' && evalState.isComplete) {
          return;
        }
        const res = applyOutfitItem(outfit, itemId, season.id, submode);
        if (submode === 'free') {
          playTap();
          outfit = res.outfit;
          shakenItemId = null;
          render();
          return;
        }

        if (res.accepted) {
          outfit = res.outfit;
          shakenItemId = null;
          if (res.isComplete) {
            feedbackText = t('play.seasonsDressup.seasonComplete');
            feedbackKind = 'ok';
            playCelebration();
          } else {
            feedbackText = '';
            feedbackKind = '';
            playSuccess();
          }
          render();
        } else {
          shakenItemId = itemId;
          feedbackText = t('play.seasonsDressup.tryAgain');
          feedbackKind = 'try';
          playGentleTryAgain();
          render();
          void speakKey('play.seasonsDressup.tryAgain', t('play.seasonsDressup.tryAgain'), getLang());
        }
      });
    });
  };

  render();
  speakSeasonPrompt(getCurrentSeason());

  return () => {
    stopSpeech();
  };
}
