/**
 * Offline KidNet — Create Sub-module: Tap-to-Color Coloring Book.
 *
 * 6 crisp, kid-friendly multi-region inline SVG line-art templates:
 * Friendly Dinosaur, Space Rocket, Happy Whale, Fire Truck, Butterfly, Castle.
 * Every colorable region exposes a unique `data-region` attribute with thick
 * dark outlines and generous touch hit areas. Supports Undo (last 20 fills),
 * Reset Picture, offline PNG serialization to IndexedDB gallery, and download.
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playSuccess,
  playGentleError,
  announceColorSwatch,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import {
  MAX_ARTWORKS,
  saveArtwork,
  listArtworks,
  encodeCanvasForStorage,
  resolveArtworkPreviewUrl,
  revokeArtworkPreviewUrl,
  onArtworksChanged,
} from '../core/artwork_store.js';
import {
  SHARED_COLOR_PALETTE,
  SHARED_PALETTE_HEXES,
  getColorAudioSpec,
  resolveSafePaletteHex,
  sanitizeSavedFillHex,
  renderPaletteSwatchesHtml,
  syncPaletteSwatchSelection,
} from '../core/palette.js';

const MAX_UNDO_FILLS = 20;
const EXPORT_W = 1200;
const EXPORT_H = 840;

export const COLORING_PALETTE = SHARED_PALETTE_HEXES;

/**
 * Sanitize a persisted or legacy region-fill map so valid `#RRGGBB` fills
 * (including `#FFFFFF` and legacy palette colors) survive intact while
 * malformed values fail closed to `#FFFFFF`.
 * @param {unknown} rawFills
 * @returns {Record<string, string>}
 */
export function sanitizeRegionFills(rawFills) {
  const clean = {};
  if (!rawFills || typeof rawFills !== 'object' || Array.isArray(rawFills)) {
    return clean;
  }
  for (const [regionId, rawHex] of Object.entries(rawFills)) {
    if (typeof regionId === 'string' && regionId.trim().length > 0) {
      clean[regionId] = sanitizeSavedFillHex(rawHex, '#FFFFFF');
    }
  }
  return clean;
}

/**
 * Apply a region color fill (including `#FFFFFF` white) with case-insensitive
 * no-op detection and bounded undo history.
 * @param {Record<string, string>} fills
 * @param {Array<{ regionId: string, prevColor: string }>} undoStack
 * @param {string} regionId
 * @param {unknown} nextColorHex
 * @param {number} [maxUndo=MAX_UNDO_FILLS]
 * @returns {{ changed: boolean, fill: string, prevColor: string }}
 */
export function applyRegionFill(
  fills,
  undoStack,
  regionId,
  nextColorHex,
  maxUndo = MAX_UNDO_FILLS,
) {
  const safeNext = resolveSafePaletteHex(nextColorHex, {
    fallbackHex: COLORING_PALETTE[0],
  });
  if (!fills || typeof fills !== 'object' || typeof regionId !== 'string' || !regionId.trim()) {
    return { changed: false, fill: safeNext, prevColor: '#FFFFFF' };
  }
  const prevColor = sanitizeSavedFillHex(fills[regionId], '#FFFFFF');
  if (prevColor === safeNext) {
    return { changed: false, fill: prevColor, prevColor };
  }
  if (Array.isArray(undoStack)) {
    undoStack.push({ regionId, prevColor });
    if (undoStack.length > maxUndo) {
      undoStack.shift();
    }
  }
  fills[regionId] = safeNext;
  return { changed: true, fill: safeNext, prevColor };
}

/**
 * Pop and restore the most recent region fill operation from `undoStack`.
 * @param {Record<string, string>} fills
 * @param {Array<{ regionId: string, prevColor: string }>} undoStack
 * @returns {{ undone: boolean, regionId: string | null, fill: string | null }}
 */
export function undoRegionFill(fills, undoStack) {
  if (!fills || typeof fills !== 'object' || !Array.isArray(undoStack) || undoStack.length === 0) {
    return { undone: false, regionId: null, fill: null };
  }
  const last = undoStack.pop();
  if (!last || typeof last.regionId !== 'string' || !last.regionId.trim()) {
    return { undone: false, regionId: null, fill: null };
  }
  const restored = sanitizeSavedFillHex(last.prevColor, '#FFFFFF');
  fills[last.regionId] = restored;
  return { undone: true, regionId: last.regionId, fill: restored };
}

/**
 * Extract unique non-empty `data-region` IDs from an inline SVG template string.
 * @param {string} svg
 * @returns {string[]}
 */
export function getColoringTemplateRegionIds(svg) {
  if (typeof svg !== 'string') {
    return [];
  }
  const seen = new Set();
  const list = [];
  for (const match of svg.matchAll(/data-region="([^"]+)"/g)) {
    const id = match[1].trim();
    if (id && !seen.has(id)) {
      seen.add(id);
      list.push(id);
    }
  }
  return list;
}

/**
 * 11 multi-region inline SVG line-art templates (`viewBox="0 0 600 420"`):
 * 6 original classic preschool templates preserved intact + 5 detailed
 * multi-region (20–22 regions each) scenes designed for the 16-color palette.
 * Pure strings so template integrity can be validated directly in Node tests.
 */
export const COLORING_TEMPLATES = [
  {
    id: 'dino',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="sky" x="0" y="0" width="600" height="310" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="ground" x="0" y="310" width="600" height="110" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="sun" cx="500" cy="82" r="44" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <polygon data-region="plate_1" points="198,176 226,120 256,174" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <polygon data-region="plate_2" points="256,172 288,112 320,174" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <polygon data-region="plate_3" points="320,176 350,126 378,180" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path data-region="body" d="M120 300c46-32 76-124 180-124 68 0 112 42 126 106v72h-62v-42H242v42h-64v-44l-58 26z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <circle data-region="head" cx="436" cy="186" r="56" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <ellipse data-region="belly" cx="298" cy="272" rx="76" ry="34" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle cx="452" cy="172" r="7" fill="#1E293B" pointer-events="none"/>
      <path d="M430 212q16 14 34 0" fill="none" stroke="#1E293B" stroke-width="5" stroke-linecap="round" pointer-events="none"/>
    </svg>`,
  },
  {
    id: 'rocket',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="space_bg" x="0" y="0" width="600" height="420" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="planet" cx="120" cy="116" r="48" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <path data-region="star_1" d="M474 72l12 24 26 4-19 18 5 26-24-12-24 12 5-26-19-18 26-4z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path data-region="flame" d="M254 294l46 98 46-98z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <path data-region="fin_left" d="M228 228l-68 78 74-18z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <path data-region="fin_right" d="M372 228l68 78-74-18z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <path data-region="body" d="M236 128c20-34 40-62 64-82 24 20 44 48 64 82v166H236z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <path data-region="nose" d="M236 128c20-34 40-62 64-82 24 20 44 48 64 82z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <circle data-region="window" cx="300" cy="196" r="36" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
    </svg>`,
  },
  {
    id: 'whale',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="sky" x="0" y="0" width="600" height="260" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="sea" x="0" y="260" width="600" height="160" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="sun" cx="496" cy="84" r="42" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <path data-region="spout_left" d="M214 146c-12-46-48-68-66-46 18 14 26 30 34 48z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path data-region="spout_right" d="M240 144c10-46 46-68 64-46-18 14-24 30-32 48z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path data-region="tail" d="M446 238l74-74v82l-30 22z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <path data-region="body" d="M98 258c0-78 86-118 206-100 84 12 126 52 148 96-46 58-124 88-218 88-86 0-136-30-136-84z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <path data-region="belly" d="M108 272c46 44 134 62 246 38-36 22-80 32-120 32-66 0-112-22-126-70z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <ellipse data-region="fin" cx="256" cy="276" rx="44" ry="22" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <circle cx="174" cy="230" r="8" fill="#1E293B" pointer-events="none"/>
      <path d="M128 268q26 20 56 4" fill="none" stroke="#1E293B" stroke-width="5" stroke-linecap="round" pointer-events="none"/>
    </svg>`,
  },
  {
    id: 'firetruck',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="sky" x="0" y="0" width="600" height="320" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="road" x="0" y="320" width="600" height="100" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="ladder" x="96" y="106" width="290" height="34" rx="8" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <rect data-region="truck_body" x="72" y="160" width="320" height="156" rx="16" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <path data-region="cab" d="M392 172h84l58 76v68H392z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <path data-region="window" d="M412 192h50l36 48h-86z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <rect data-region="siren" x="412" y="136" width="48" height="36" rx="16" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="stripe" x="96" y="214" width="272" height="44" rx="8" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="wheel_left" cx="176" cy="316" r="52" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <circle data-region="wheel_right" cx="452" cy="316" r="52" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
    </svg>`,
  },
  {
    id: 'butterfly',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="bg" x="0" y="0" width="600" height="420" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <ellipse data-region="wing_tl" cx="186" cy="148" rx="116" ry="88" transform="rotate(-18 186 148)" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <ellipse data-region="wing_tr" cx="414" cy="148" rx="116" ry="88" transform="rotate(18 414 148)" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <ellipse data-region="wing_bl" cx="204" cy="290" rx="92" ry="74" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <ellipse data-region="wing_br" cx="396" cy="290" rx="92" ry="74" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <circle data-region="spot_left" cx="174" cy="140" r="34" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="spot_right" cx="426" cy="140" r="34" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="body" x="272" y="102" width="56" height="236" rx="28" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <path d="M284 104q-28-54-60-52M316 104q28-54 60-52" fill="none" stroke="#1E293B" stroke-width="6" stroke-linecap="round" pointer-events="none"/>
    </svg>`,
  },
  {
    id: 'castle',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="sky" x="0" y="0" width="600" height="330" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="grass" x="0" y="330" width="600" height="90" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <polygon data-region="roof_left" points="92,158 148,74 204,158" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <polygon data-region="roof_mid" points="236,128 300,34 364,128" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <polygon data-region="roof_right" points="396,158 452,74 508,158" fill="#FFFFFF" stroke="#1E293B" stroke-width="6" stroke-linejoin="round"/>
      <rect data-region="tower_left" x="102" y="158" width="92" height="176" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <rect data-region="tower_right" x="406" y="158" width="92" height="176" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <rect data-region="wall_mid" x="194" y="128" width="212" height="206" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <path data-region="gate" d="M254 334v-74a46 46 0 0 1 92 0v74z" fill="#FFFFFF" stroke="#1E293B" stroke-width="6"/>
      <circle data-region="flag_window" cx="300" cy="176" r="24" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
    </svg>`,
  },
  {
    id: 'space_adventure',
    tier: 'detailed',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="space_sky" x="0" y="0" width="600" height="420" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <path data-region="moon_surface" d="M0 326 Q300 282 600 326 L600 420 L0 420 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <ellipse data-region="moon_crater_1" cx="110" cy="368" rx="46" ry="20" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <ellipse data-region="moon_crater_2" cx="485" cy="364" rx="52" ry="22" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <circle data-region="earth_body" cx="104" cy="112" r="56" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <path data-region="earth_land_1" d="M72 88 Q96 76 110 98 Q120 116 96 126 Q72 132 72 88 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="earth_land_2" d="M108 124 Q132 118 140 138 Q132 160 110 154 Q98 144 108 124 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <ellipse data-region="saturn_ring" cx="486" cy="124" rx="84" ry="24" transform="rotate(-16 486 124)" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="saturn_planet" cx="486" cy="124" r="44" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <polygon data-region="star_1" points="214,38 224,62 250,64 230,80 236,106 214,92 192,106 198,80 178,64 204,62" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="star_2" points="532,208 542,230 566,232 548,248 554,272 532,258 510,272 516,248 498,232 522,230" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="star_3" points="68,214 78,236 102,238 84,254 90,278 68,264 46,278 52,254 34,238 58,236" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="rocket_flame_outer" points="262,270 300,358 338,270" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <polygon data-region="rocket_flame_inner" points="278,270 300,324 322,270" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="rocket_fin_left" points="246,214 182,284 248,264" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <polygon data-region="rocket_fin_right" points="354,214 418,284 352,264" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path data-region="rocket_body" d="M246 126 C264 90 282 64 300 46 C318 64 336 90 354 126 V270 H246 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5" stroke-linejoin="round"/>
      <rect data-region="rocket_stripe" x="246" y="226" width="108" height="32" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <path data-region="rocket_nose" d="M246 126 C264 90 282 64 300 46 C318 64 336 90 354 126 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5" stroke-linejoin="round"/>
      <circle data-region="rocket_window" cx="300" cy="176" r="32" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
    </svg>`,
  },
  {
    id: 'underwater_reef',
    tier: 'detailed',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="water_top" x="0" y="0" width="600" height="176" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="water_deep" x="0" y="176" width="600" height="164" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <path data-region="sand_floor" d="M0 330 Q180 306 360 334 T600 324 L600 420 L0 420 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path data-region="seaweed_left" d="M36 352 C20 296 66 266 44 210 C70 228 84 282 68 352 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="seaweed_right" d="M530 344 C514 288 558 258 536 202 C562 222 578 276 560 344 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="coral_left" d="M96 356 C78 302 98 264 122 284 C132 252 164 256 164 294 C186 276 202 308 176 356 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="coral_right" d="M402 356 C384 304 406 272 428 292 C442 260 474 268 470 302 C494 286 508 318 482 356 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="sub_periscope" d="M266 94 V52 H306 V74 H286 V94 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <rect data-region="sub_tower" x="230" y="92" width="90" height="44" rx="14" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <path data-region="sub_propeller" d="M138 148 L104 124 V166 L138 184 L104 202 V244 L138 220 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <rect data-region="sub_hull" x="136" y="132" width="248" height="106" rx="52" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5"/>
      <rect data-region="sub_stripe" x="150" y="198" width="220" height="22" rx="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <circle data-region="sub_window_1" cx="212" cy="168" r="24" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <circle data-region="sub_window_2" cx="304" cy="168" r="24" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <polygon data-region="fish_tail" points="512,118 564,86 564,150" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="fish_fin" points="454,84 484,54 498,92" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <ellipse data-region="fish_body" cx="468" cy="118" rx="52" ry="34" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle cx="440" cy="112" r="5" fill="#1E293B" pointer-events="none"/>
      <path data-region="octopus_head" d="M240 326 C240 274 334 274 334 326 C352 344 336 376 312 362 C298 378 276 378 262 362 C238 376 222 344 240 326 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="272" cy="316" r="5" fill="#1E293B" pointer-events="none"/>
      <circle cx="302" cy="316" r="5" fill="#1E293B" pointer-events="none"/>
      <circle data-region="bubble_1" cx="88" cy="100" r="24" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <circle data-region="bubble_2" cx="136" cy="64" r="18" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <polygon data-region="starfish" points="496,342 506,364 530,366 512,382 518,406 496,392 474,406 480,382 462,366 486,364" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
    </svg>`,
  },
  {
    id: 'dino_valley',
    tier: 'detailed',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="sky" x="0" y="0" width="600" height="270" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="sun" cx="90" cy="76" r="40" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <path data-region="cloud_left" d="M168 94 h78 a22 22 0 0 0 2-44 a28 28 0 0 0 -52 -6 a22 22 0 0 0 -28 50 z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="cloud_right" d="M446 88 h82 a22 22 0 0 0 2-44 a28 28 0 0 0 -54 -6 a22 22 0 0 0 -30 50 z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="volcano_smoke" d="M266 106 h96 a26 26 0 0 0 2-50 a32 32 0 0 0 -64 -8 a26 26 0 0 0 -34 58 z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="volcano_body" points="216,280 284,116 346,116 420,280" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path data-region="volcano_lava" d="M284 116 H346 L362 172 L338 154 L318 196 L296 156 L270 172 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="hill_back" d="M0 278 Q120 202 250 278 T600 264 L600 320 L0 320 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <rect data-region="ground" x="0" y="302" width="600" height="118" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <path data-region="palm_trunk" d="M492 316 Q506 246 492 184 L520 184 Q534 246 520 316 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="palm_leaf_1" d="M504 186 Q456 152 418 186 Q464 198 504 186 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="palm_leaf_2" d="M508 184 Q514 132 470 124 Q482 162 508 184 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="palm_leaf_3" d="M510 186 Q558 148 588 188 Q544 198 510 186 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="dino_plate_1" points="154,230 176,184 202,226" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="dino_plate_2" points="204,224 230,178 256,226" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="dino_tail" points="138,286 46,312 144,334" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path data-region="dino_body" d="M134 282 C154 220 248 214 288 266 V368 H242 V334 H186 V368 H138 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5" stroke-linejoin="round"/>
      <ellipse data-region="dino_belly" cx="212" cy="306" rx="48" ry="26" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <polygon data-region="dino_neck" points="266,266 296,184 334,198 302,288" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <ellipse data-region="dino_head" cx="334" cy="186" rx="44" ry="30" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle cx="348" cy="178" r="5" fill="#1E293B" pointer-events="none"/>
      <path d="M332 198 Q348 206 364 196" fill="none" stroke="#1E293B" stroke-width="4" stroke-linecap="round" pointer-events="none"/>
      <ellipse data-region="dino_egg" cx="424" cy="356" rx="34" ry="44" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
    </svg>`,
  },
  {
    id: 'medieval_castle',
    tier: 'detailed',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="sky" x="0" y="0" width="600" height="310" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="sun" cx="516" cy="70" r="38" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <path data-region="cloud_1" d="M46 92 h80 a20 20 0 0 0 2-40 a26 26 0 0 0 -52 -6 a20 20 0 0 0 -30 46 z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="cloud_2" d="M366 86 h74 a18 18 0 0 0 2-36 a24 24 0 0 0 -48 -6 a18 18 0 0 0 -28 42 z" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <path data-region="hill_left" d="M0 310 Q96 248 196 310 L196 420 L0 420 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <path data-region="hill_right" d="M404 310 Q504 248 600 310 L600 420 L404 420 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <rect data-region="moat" x="0" y="336" width="600" height="84" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <polygon data-region="flag_left" points="122,42 174,56 122,72" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="flag_mid" points="300,20 356,36 300,52" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="flag_right" points="478,42 530,56 478,72" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon data-region="roof_left" points="74,164 122,78 170,164" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <polygon data-region="roof_mid" points="240,126 300,48 360,126" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <polygon data-region="roof_right" points="430,164 478,78 526,164" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <rect data-region="tower_left" x="82" y="164" width="80" height="176" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="tower_right" x="438" y="164" width="80" height="176" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="tower_mid" x="248" y="126" width="104" height="90" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="wall_main" x="162" y="204" width="276" height="136" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="window_left" x="104" y="204" width="36" height="52" rx="18" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <rect data-region="window_right" x="460" y="204" width="36" height="52" rx="18" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <path data-region="gate_arch" d="M254 340 V266 A46 46 0 0 1 346 266 V340 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <polygon data-region="drawbridge" points="258,340 342,340 374,412 226,412" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
    </svg>`,
  },
  {
    id: 'express_train',
    tier: 'detailed',
    svg: `<svg viewBox="0 0 600 420" class="coloring-svg" xmlns="http://www.w3.org/2000/svg">
      <rect data-region="sky" x="0" y="0" width="600" height="270" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="sun" cx="518" cy="68" r="38" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <polygon data-region="mountain_left" points="0,270 116,132 238,270" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <polygon data-region="mountain_right" points="210,270 348,118 492,270" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <rect data-region="meadow" x="0" y="270" width="600" height="84" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="track_bed" x="0" y="354" width="600" height="66" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <circle data-region="smoke_1" cx="136" cy="94" r="28" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <circle data-region="smoke_2" cx="192" cy="70" r="34" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <rect data-region="chimney" x="102" y="130" width="38" height="66" rx="6" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <polygon data-region="loco_nose" points="46,298 92,226 92,298" fill="#FFFFFF" stroke="#1E293B" stroke-width="5" stroke-linejoin="round"/>
      <rect data-region="loco_boiler" x="92" y="196" width="144" height="102" rx="14" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5"/>
      <rect data-region="loco_cab" x="236" y="148" width="96" height="150" rx="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5"/>
      <rect data-region="loco_roof" x="224" y="124" width="120" height="26" rx="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="loco_window" x="256" y="168" width="56" height="50" rx="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <rect data-region="car1_roof" x="356" y="164" width="212" height="26" rx="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="5"/>
      <rect data-region="car1_body" x="364" y="190" width="196" height="108" rx="12" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5"/>
      <rect data-region="car1_window_1" x="386" y="210" width="64" height="46" rx="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <rect data-region="car1_window_2" x="474" y="210" width="64" height="46" rx="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="4.5"/>
      <circle data-region="wheel_1" cx="138" cy="316" r="38" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5"/>
      <circle data-region="wheel_2" cx="278" cy="316" r="44" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5"/>
      <circle data-region="wheel_3" cx="414" cy="316" r="36" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5"/>
      <circle data-region="wheel_4" cx="514" cy="316" r="36" fill="#FFFFFF" stroke="#1E293B" stroke-width="5.5"/>
    </svg>`,
  },
];

export const DETAILED_COLORING_TEMPLATE_IDS = Object.freeze(
  COLORING_TEMPLATES.filter((tpl) => tpl.tier === 'detailed').map((tpl) => tpl.id),
);

/**
 * Validate coloring templates purely (Node-testable, zero DOM required).
 * Ensures >= 6 templates, valid SVG root markup, unique IDs, >= 5 unique `data-region`
 * values for classic templates, and >= 16 unique `data-region` values for detailed ones.
 * @param {Array<{ id: string, svg: string, tier?: string }>} [templates=COLORING_TEMPLATES]
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateColoringTemplates(templates = COLORING_TEMPLATES) {
  const errors = [];
  if (!Array.isArray(templates) || templates.length < 6) {
    errors.push(`Expected at least 6 coloring templates, got ${Array.isArray(templates) ? templates.length : typeof templates}.`);
    return { ok: false, errors };
  }

  const seenIds = new Set();
  for (const tpl of templates) {
    if (!tpl || typeof tpl.id !== 'string' || !tpl.id.trim()) {
      errors.push('Coloring template is missing a non-empty string id.');
      continue;
    }
    if (seenIds.has(tpl.id)) {
      errors.push(`Duplicate coloring template id: "${tpl.id}".`);
    }
    seenIds.add(tpl.id);

    if (typeof tpl.svg !== 'string' || !tpl.svg.includes('<svg') || !tpl.svg.includes('</svg>')) {
      errors.push(`Template "${tpl.id}" does not contain valid <svg>...</svg> markup.`);
      continue;
    }

    const uniqueRegions = new Set(getColoringTemplateRegionIds(tpl.svg));
    const minRegions = tpl.tier === 'detailed' ? 16 : 5;
    if (uniqueRegions.size < minRegions) {
      errors.push(
        `Template "${tpl.id}" must have at least ${minRegions} distinct data-region elements (found ${uniqueRegions.size}).`,
      );
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Rasterize a live coloring SVG element onto an offscreen 1200x840 Canvas2D
 * entirely offline via `data:image/svg+xml`.
 * @param {SVGSVGElement} svgEl
 * @returns {Promise<HTMLCanvasElement>}
 */
function rasterizeSvgToCanvas(svgEl) {
  return new Promise((resolve, reject) => {
    try {
      const clone = svgEl.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', String(EXPORT_W));
      clone.setAttribute('height', String(EXPORT_H));

      const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bgRect.setAttribute('x', '0');
      bgRect.setAttribute('y', '0');
      bgRect.setAttribute('width', '600');
      bgRect.setAttribute('height', '420');
      bgRect.setAttribute('fill', '#FFFFFF');
      clone.insertBefore(bgRect, clone.firstChild);

      const serializer = new XMLSerializer();
      const xml = serializer.serializeToString(clone);
      const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;

      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = EXPORT_W;
          canvas.height = EXPORT_H;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
          ctx.drawImage(img, 0, 0, EXPORT_W, EXPORT_H);
          resolve(canvas);
        } catch (error) {
          reject(error);
        }
      };
      img.onerror = (err) => {
        reject(err instanceof Error ? err : new Error('Failed to rasterize SVG coloring image.'));
      };
      img.src = svgDataUrl;
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Serialize a live coloring SVG element onto a crisp 1200x840 PNG data URL
 * entirely offline via `data:image/svg+xml` + offscreen Canvas2D.
 * @param {SVGSVGElement} svgEl
 * @returns {Promise<string>}
 */
async function exportSvgToPngDataUrl(svgEl) {
  const canvas = await rasterizeSvgToCanvas(svgEl);
  return canvas.toDataURL('image/png');
}

/**
 * Mount the Tap-to-Color Coloring Book into `container`.
 * @param {HTMLElement} container
 * @param {{
 *   onOpenGallery?: () => void,
 *   onOpenLightbox?: (artwork: object, onDeleted?: () => void | Promise<void>) => void,
 *   onShowSaveToast?: (hostEl: HTMLElement | null, message: string) => void
 * }} [options]
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountColoring(container, options = {}) {
  let activeTemplateId = COLORING_TEMPLATES[0].id;
  let selectedColor = resolveSafePaletteHex(COLORING_PALETTE[0], {
    fallbackHex: COLORING_PALETTE[0],
  });
  /** Per-template fill maps so switching pictures preserves coloring progress. */
  const fillsByTemplate = new Map();
  /** Per-template undo stacks (up to 20 fill operations). */
  const undoByTemplate = new Map();

  const getFills = (id) => {
    if (!fillsByTemplate.has(id)) {
      fillsByTemplate.set(id, {});
    }
    return fillsByTemplate.get(id);
  };

  const getUndoStack = (id) => {
    if (!undoByTemplate.has(id)) {
      undoByTemplate.set(id, []);
    }
    return undoByTemplate.get(id);
  };

  const applySavedFillsToDom = () => {
    const svgEl = container.querySelector('.coloring-svg');
    if (!svgEl) return;
    const fills = getFills(activeTemplateId);
    svgEl.querySelectorAll('[data-region]').forEach((node) => {
      const regionId = node.getAttribute('data-region');
      node.setAttribute('fill', sanitizeSavedFillHex(fills[regionId], '#FFFFFF'));
    });
  };

  /** @type {Array<{ url: string, isObjectUrl: boolean }>} */
  let previewHandles = [];

  const revokePreviews = () => {
    for (const handle of previewHandles) {
      revokeArtworkPreviewUrl(handle);
    }
    previewHandles = [];
  };

  const refreshGallery = async () => {
    revokePreviews();
    const grid = container.querySelector('#coloring-gallery-grid');
    const badge = container.querySelector('#coloring-gallery-badge');
    const sectionCount = container.querySelector('#coloring-gallery-section-count');
    try {
      const items = await listArtworks();
      if (badge) {
        badge.textContent = String(items.length);
      }
      if (sectionCount) {
        sectionCount.textContent = t('create.galleryCount', {
          count: items.length,
          max: MAX_ARTWORKS,
        });
      }
      if (!grid) return;
      grid.innerHTML = '';
      if (items.length === 0) {
        grid.innerHTML = `<p style="color:#64748B; font-weight:700; grid-column:1 / -1;">${t('create.galleryEmpty')}</p>`;
        return;
      }

      for (const item of items) {
        const preview = resolveArtworkPreviewUrl(item);
        if (!preview) {
          continue;
        }
        previewHandles.push(preview);
        const isColoring = item.source === 'coloring';
        const badgeIcon = isColoring ? '🖍️' : '🎨';
        const badgeLabel = isColoring
          ? t('create.gallerySourceColoring')
          : t('create.gallerySourceSketch');

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'gallery-thumb-card';
        tile.setAttribute('data-artwork-id', item.id);
        tile.setAttribute('data-artwork-source', item.source);
        tile.setAttribute('aria-label', `${badgeLabel} — ${t('create.galleryPreviewLabel')}`);

        const img = document.createElement('img');
        img.className = 'gallery-thumb-img';
        img.src = preview.url;
        img.alt = '';
        img.loading = 'lazy';

        const sourceChip = document.createElement('span');
        sourceChip.className = `gallery-source-chip ${isColoring ? 'source-coloring' : 'source-sketchpad'}`;
        sourceChip.setAttribute('aria-hidden', 'true');
        sourceChip.textContent = badgeIcon;

        tile.appendChild(img);
        tile.appendChild(sourceChip);

        tile.addEventListener('click', () => {
          playPop();
          if (typeof options.onOpenLightbox === 'function') {
            options.onOpenLightbox(item, () => refreshGallery());
          } else if (typeof options.onOpenGallery === 'function') {
            options.onOpenGallery();
          }
        });

        grid.appendChild(tile);
      }
    } catch (error) {
      console.error('[KidNet Coloring] Failed to list IndexedDB gallery:', error);
      if (grid) {
        grid.innerHTML = `<p style="color:#DC2626; font-weight:700; grid-column:1 / -1;">${t('create.saveError')}</p>`;
      }
    }
  };

  const unsubscribeArtworks = onArtworksChanged(() => {
    void refreshGallery();
  });

  const render = () => {
    const template =
      COLORING_TEMPLATES.find((item) => item.id === activeTemplateId) || COLORING_TEMPLATES[0];

    const templatesHtml = COLORING_TEMPLATES.map((tpl) => {
      const isDetailed = tpl.tier === 'detailed';
      const tplLabel = t(`create.coloring.templates.${tpl.id}`);
      return `
        <button
          type="button"
          class="coloring-tpl-btn ${isDetailed ? 'is-detailed' : ''} ${tpl.id === activeTemplateId ? 'active' : ''}"
          data-template-id="${tpl.id}"
          aria-pressed="${tpl.id === activeTemplateId ? 'true' : 'false'}"
          aria-label="${tplLabel}"
        >
          ${isDetailed ? '<span class="coloring-tpl-stars" aria-hidden="true">⭐⭐⭐</span>' : ''}
          <span class="coloring-tpl-thumb">${tpl.svg.replace('class="coloring-svg"', 'aria-hidden="true"')}</span>
          <span class="coloring-tpl-name">${tplLabel}</span>
        </button>`;
    }).join('');

    const paletteHtml = renderPaletteSwatchesHtml(SHARED_COLOR_PALETTE, {
      selectedHex: selectedColor,
      dataAttr: 'data-fill-color',
      lang: getLang(),
    });

    container.innerHTML = `
      <p class="activity-hint" style="margin-top:0;">${t('create.coloring.prompt')}</p>
      <div class="coloring-tpl-bar">${templatesHtml}</div>
      <div class="studio-toolbar">
        <div class="palette-grid" role="group" aria-label="${t('create.connectDots.colorPalette')}">${paletteHtml}</div>
        <div class="tool-group">
          <button type="button" id="btn-color-undo" class="studio-action-btn">${t('create.undo')}</button>
          <button type="button" id="btn-color-reset" class="studio-action-btn danger-btn">${t('create.coloring.reset')}</button>
          <button
            type="button"
            id="btn-color-save"
            class="pill-btn accent-btn studio-save-btn"
            aria-label="${t('create.saveGallery')}"
            title="${t('create.saveGallery')}"
          >
            <svg class="studio-btn-icon" viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
              <rect x="3" y="6.5" width="22" height="16.5" rx="4" fill="none" stroke="currentColor" stroke-width="2.4"/>
              <path d="M9.5 6.5l1.6-2.4h5.8l1.6 2.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
              <path d="M14 19.2s-4.8-2.9-4.8-5.9a2.7 2.7 0 0 1 4.8-1.6 2.7 2.7 0 0 1 4.8 1.6c0 3-4.8 5.9-4.8 5.9z" fill="currentColor"/>
            </svg>
            <span class="studio-btn-label">${t('create.saveGallery')}</span>
          </button>
          <button
            type="button"
            id="btn-color-open-gallery"
            class="pill-btn secondary-btn studio-gallery-btn"
            aria-label="${t('create.galleryOpen')}"
            title="${t('create.galleryOpen')}"
          >
            <svg class="studio-btn-icon" viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
              <rect x="3.5" y="4.5" width="21" height="19" rx="3.5" fill="none" stroke="currentColor" stroke-width="2.4"/>
              <circle cx="10" cy="11" r="2.2" fill="currentColor"/>
              <path d="M5.5 20.5l5.2-5.4 3.8 3.6 3.2-3.2 4.8 5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span class="studio-btn-label">${t('create.galleryOpen')}</span>
            <span id="coloring-gallery-badge" class="gallery-count-pill">0</span>
          </button>
          <button type="button" id="btn-color-download" class="pill-btn primary-btn">${t('create.downloadPng')}</button>
        </div>
      </div>
      <div class="coloring-stage">${template.svg}</div>
      <p id="coloring-feedback" class="form-feedback" aria-live="polite" style="text-align:center; margin-top:10px;"></p>
      <section class="gallery-section">
        <div class="gallery-section-header">
          <h3 style="margin:0; font-size:1.25rem; font-weight:900;">${t('create.galleryTitle')}</h3>
          <span id="coloring-gallery-section-count" class="gallery-count-pill">0 / ${MAX_ARTWORKS}</span>
        </div>
        <div id="coloring-gallery-grid" class="gallery-grid"></div>
      </section>
    `;

    applySavedFillsToDom();

    container.querySelectorAll('.coloring-tpl-btn[data-template-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-template-id');
        if (!id || id === activeTemplateId) return;
        playPop();
        activeTemplateId = id;
        render();
      });
    });

    container.querySelectorAll('.color-swatch[data-fill-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedColor = resolveSafePaletteHex(btn.getAttribute('data-fill-color'), {
          fallbackHex: COLORING_PALETTE[0],
        });
        syncPaletteSwatchSelection(container, 'data-fill-color', selectedColor, true);
        const lang = getLang();
        const colorAudio = getColorAudioSpec(selectedColor, lang);
        if (colorAudio) {
          void announceColorSwatch(colorAudio.audioKey, colorAudio.label, lang);
        } else {
          playPop();
        }
      });
    });

    const svgEl = container.querySelector('.coloring-svg');
    if (svgEl) {
      svgEl.addEventListener('pointerdown', (event) => {
        const target = event.target instanceof Element ? event.target.closest('[data-region]') : null;
        if (!target) return;
        event.preventDefault();
        const regionId = target.getAttribute('data-region');
        if (!regionId) return;

        const fills = getFills(activeTemplateId);
        const undoStack = getUndoStack(activeTemplateId);
        const fillResult = applyRegionFill(
          fills,
          undoStack,
          regionId,
          selectedColor,
          MAX_UNDO_FILLS,
        );
        if (!fillResult.changed) {
          playPop();
          return;
        }

        target.setAttribute('fill', fillResult.fill);
        playPop();
      });
    }

    container.querySelector('#btn-color-undo')?.addEventListener('click', () => {
      const undoStack = getUndoStack(activeTemplateId);
      const fills = getFills(activeTemplateId);
      const undone = undoRegionFill(fills, undoStack);
      if (!undone.undone) return;
      applySavedFillsToDom();
      playPop();
    });

    container.querySelector('#btn-color-reset')?.addEventListener('click', () => {
      fillsByTemplate.set(activeTemplateId, {});
      undoByTemplate.set(activeTemplateId, []);
      applySavedFillsToDom();
      playPop();
    });

    container.querySelector('#btn-color-save')?.addEventListener('click', async () => {
      const liveSvg = container.querySelector('.coloring-svg');
      const feedback = container.querySelector('#coloring-feedback');
      const saveBtn = container.querySelector('#btn-color-save');
      if (!liveSvg) return;
      try {
        const canvas = await rasterizeSvgToCanvas(liveSvg);
        const encoded = await encodeCanvasForStorage(canvas);
        const res = await saveArtwork({
          source: 'coloring',
          templateId: activeTemplateId,
          mimeType: encoded.mimeType,
          blobOrDataUrl: encoded.blobOrDataUrl,
          width: encoded.width,
          height: encoded.height,
        });
        if (!res.ok) {
          throw new Error(res.reason || 'save_failed');
        }
        playSuccess();
        if (saveBtn) {
          saveBtn.classList.remove('is-saved-pop');
          void saveBtn.offsetWidth;
          saveBtn.classList.add('is-saved-pop');
        }
        if (typeof options.onShowSaveToast === 'function') {
          options.onShowSaveToast(container, t('create.savedNotice'));
        }
        if (feedback) {
          feedback.className = 'form-feedback ok';
          feedback.textContent = t('create.savedNotice');
        }
        void speakKey('create.savedNotice', t('create.savedNotice'), getLang());
        await refreshGallery();
      } catch (error) {
        console.error('[KidNet Coloring] Failed to save coloring picture:', error);
        playGentleError();
        if (feedback) {
          feedback.className = 'form-feedback err';
          feedback.textContent =
            error && String(error.message) === 'quota_exceeded'
              ? t('create.galleryStorageFullError')
              : t('create.saveError');
        }
      }
    });

    container.querySelector('#btn-color-open-gallery')?.addEventListener('click', () => {
      playPop();
      if (typeof options.onOpenGallery === 'function') {
        options.onOpenGallery();
      } else {
        const gallerySection = container.querySelector('.gallery-section');
        gallerySection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    container.querySelector('#btn-color-download')?.addEventListener('click', async () => {
      const liveSvg = container.querySelector('.coloring-svg');
      if (!liveSvg) return;
      try {
        const dataUrl = await exportSvgToPngDataUrl(liveSvg);
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `kidnet-coloring-${activeTemplateId}-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        playSuccess();
      } catch (error) {
        console.error('[KidNet Coloring] PNG download failed:', error);
        playGentleError();
      }
    });

    void refreshGallery();
  };

  render();
  void speakKey('create.coloring.prompt', t('create.coloring.prompt'), getLang());

  return () => {
    unsubscribeArtworks();
    revokePreviews();
    stopSpeech();
  };
}
