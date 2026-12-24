/**
 * Offline KidNet — Interactive Sticker Sandbox (PR #12, Module B).
 *
 * Turns the 36 collectible inline SVG stickers from PR #8 into a creative
 * stylus- and touch-friendly scene playground (0 external URLs, 0 new photos):
 * - 4 rich inline SVG background scenes:
 *     1. Space (stars, ringed planet, glowing moon, lunar craters)
 *     2. Jungle / Meadow (trees, rolling hills, sun, winding river)
 *     3. Ocean (waves, coral reef, sandy seabed, rising bubbles)
 *     4. City & Road (colorful buildings, road, clouds, green park)
 * - Palette displays all unlocked stickers from the child's Sticker Album;
 *   when 0 stickers are unlocked yet, offers 3 free starter trial stickers
 *   plus a friendly hint to earn more stars.
 * - Full Pointer Events API (`touch-action: none`) for tap-to-place, direct
 *   drag-and-drop from the palette, and smooth dragging on the scene using
 *   normalized `[0..1]` coordinates clamped safely so screen rotation keeps
 *   layouts intact.
 * - Per-sticker controls: Bigger (`+`), Smaller (`−`), Flip (`↔`), Delete,
 *   plus Clear Scene.
 * - Fail-closed `localStorage` persistence per scene (hard cap: 24 stickers
 *   per scene) respecting Caregiver reset cleanly.
 * - Placing 3+ stickers in a scene awards 1 star once per session via
 *   `awardActivityStar('sticker_sandbox', 1)`.
 */

import { getLang, t } from '../core/i18n.js';
import { getState, awardActivityStar } from '../core/state.js';
import { speakKey, stopSpeech } from '../core/audio.js';
import { playTap, playSuccess, playCelebration, playGentleTryAgain } from '../core/sfx.js';
import { STICKER_CATALOG, STICKER_IDS } from '../data/sticker_svgs.js';

export const SANDBOX_STORAGE_KEY = 'kidnet_sticker_sandbox_v1';
export const SANDBOX_SCHEMA_VERSION = 1;
export const MAX_SANDBOX_STICKERS_PER_SCENE = 24;
export const MIN_NORM_COORD = 0.06;
export const MAX_NORM_COORD = 0.94;
export const MIN_STICKER_SCALE = 0.5;
export const MAX_STICKER_SCALE = 1.8;
export const DEFAULT_STICKER_SCALE = 1.0;
export const SCALE_STEP = 0.2;
export const SANDBOX_REWARD_MIN_STICKERS = 3;

/** Three starter trial stickers shown when a brand-new child has 0 unlocked stickers. */
export const STARTER_SANDBOX_STICKER_IDS = Object.freeze(['rocket', 'baby_lion', 'rainbow']);

const VALID_STICKER_SET = new Set(STICKER_IDS);
const STICKER_BY_ID = new Map(STICKER_CATALOG.map((item) => [item.id, item]));

/** Four rich 100% inline SVG background scenes (zero external URLs, zero bitmap photos). */
export const SANDBOX_SCENES = Object.freeze([
  Object.freeze({
    id: 'space',
    icon: '🚀',
    labelKey: 'stickerSandbox.scenes.space',
    border: '#6366F1',
    svg: `<svg class="sandbox-scene-bg" viewBox="0 0 900 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sb-space-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0B102E"/>
          <stop offset="58%" stop-color="#1E1B4B"/>
          <stop offset="100%" stop-color="#312E81"/>
        </linearGradient>
        <radialGradient id="sb-space-nebula" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#C084FC" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#C084FC" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="900" height="500" fill="url(#sb-space-sky)"/>
      <ellipse cx="260" cy="170" rx="220" ry="120" fill="url(#sb-space-nebula)"/>
      <ellipse cx="690" cy="150" rx="190" ry="100" fill="url(#sb-space-nebula)"/>
      <!-- Twinkling stars -->
      <circle cx="70" cy="64" r="3" fill="#FEF08A"/>
      <circle cx="152" cy="128" r="2.2" fill="#FFFFFF"/>
      <circle cx="220" cy="52" r="3.4" fill="#E0F2FE"/>
      <circle cx="330" cy="96" r="2.5" fill="#FEF9C3"/>
      <circle cx="430" cy="56" r="3" fill="#FFFFFF"/>
      <circle cx="520" cy="122" r="2.2" fill="#FEF08A"/>
      <circle cx="600" cy="62" r="3.2" fill="#FFFFFF"/>
      <circle cx="780" cy="76" r="2.8" fill="#BAE6FD"/>
      <circle cx="842" cy="146" r="2.4" fill="#FEF08A"/>
      <circle cx="112" cy="240" r="2.2" fill="#FFFFFF"/>
      <circle cx="468" cy="215" r="2.5" fill="#E0F2FE"/>
      <!-- Glowing Planet with Ring -->
      <ellipse cx="725" cy="158" rx="92" ry="24" fill="none" stroke="#FDE68A" stroke-width="9" transform="rotate(-16 725 158)" opacity="0.88"/>
      <circle cx="725" cy="158" r="46" fill="#F59E0B" stroke="#D97706" stroke-width="3"/>
      <path d="M684 146h82M681 162h88" stroke="#FEF3C7" stroke-width="4" opacity="0.55" stroke-linecap="round"/>
      <!-- Distant Blue Planet -->
      <circle cx="155" cy="126" r="30" fill="#38BDF8" stroke="#0284C7" stroke-width="3"/>
      <ellipse cx="146" cy="116" rx="10" ry="6" fill="#BAE6FD" opacity="0.7"/>
      <!-- Lunar Surface & Craters -->
      <path d="M0 378 Q220 330 450 362 T900 356 L900 500 L0 500 Z" fill="#CBD5E1"/>
      <path d="M0 404 Q240 364 480 392 T900 386 L900 500 L0 500 Z" fill="#94A3B8"/>
      <ellipse cx="170" cy="436" rx="52" ry="18" fill="#64748B" opacity="0.5"/>
      <ellipse cx="445" cy="446" rx="68" ry="22" fill="#64748B" opacity="0.45"/>
      <ellipse cx="735" cy="430" rx="46" ry="16" fill="#64748B" opacity="0.5"/>
      <ellipse cx="305" cy="410" rx="24" ry="9" fill="#64748B" opacity="0.4"/>
    </svg>`,
  }),
  Object.freeze({
    id: 'jungle',
    icon: '🌴',
    labelKey: 'stickerSandbox.scenes.jungle',
    border: '#16A34A',
    svg: `<svg class="sandbox-scene-bg" viewBox="0 0 900 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sb-jungle-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#7DD3FC"/>
          <stop offset="62%" stop-color="#E0F2FE"/>
          <stop offset="100%" stop-color="#FEF9C3"/>
        </linearGradient>
      </defs>
      <rect width="900" height="500" fill="url(#sb-jungle-sky)"/>
      <!-- Warm Sun -->
      <circle cx="775" cy="86" r="56" fill="#FEF08A" opacity="0.45"/>
      <circle cx="775" cy="86" r="38" fill="#FACC15" stroke="#F59E0B" stroke-width="3"/>
      <!-- Soft Clouds -->
      <path d="M120 104h92a18 18 0 0 0 2-36 26 26 0 0 0-50-6 20 20 0 0 0-40 10 16 16 0 0 0-4 32z" fill="#FFFFFF" opacity="0.9"/>
      <path d="M440 82h78a16 16 0 0 0 2-32 22 22 0 0 0-42-5 18 18 0 0 0-34 9 14 14 0 0 0-4 28z" fill="#FFFFFF" opacity="0.85"/>
      <!-- Distant Hills -->
      <path d="M0 320 Q180 225 380 296 T900 276 L900 500 L0 500 Z" fill="#4ADE80"/>
      <!-- Foreground Meadow -->
      <path d="M0 354 Q260 310 520 354 T900 340 L900 500 L0 500 Z" fill="#22C55E"/>
      <!-- Winding Blue River -->
      <path d="M510 340 Q430 390 485 430 T420 500 L545 500 Q600 442 548 398 T572 344 Z" fill="#38BDF8" opacity="0.88"/>
      <path d="M532 356 Q485 395 516 432" fill="none" stroke="#E0F2FE" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
      <!-- Left Jungle Tree -->
      <rect x="68" y="210" width="32" height="168" rx="10" fill="#92400E"/>
      <circle cx="84" cy="186" r="64" fill="#15803D"/>
      <circle cx="42" cy="212" r="44" fill="#16A34A"/>
      <circle cx="132" cy="210" r="46" fill="#16A34A"/>
      <!-- Right Palm / Meadow Tree -->
      <path d="M806 370 Q786 286 798 206" fill="none" stroke="#92400E" stroke-width="26" stroke-linecap="round"/>
      <ellipse cx="748" cy="204" rx="54" ry="20" fill="#15803D" transform="rotate(-18 748 204)"/>
      <ellipse cx="848" cy="206" rx="52" ry="20" fill="#16A34A" transform="rotate(18 848 206)"/>
      <ellipse cx="798" cy="178" rx="56" ry="24" fill="#22C55E"/>
      <!-- Cheerful Meadow Flowers -->
      <circle cx="235" cy="426" r="9" fill="#F472B6"/><circle cx="235" cy="426" r="4" fill="#FEF08A"/>
      <circle cx="310" cy="456" r="8" fill="#FACC15"/><circle cx="310" cy="456" r="3.5" fill="#F97316"/>
      <circle cx="710" cy="438" r="9" fill="#FFFFFF"/><circle cx="710" cy="438" r="4" fill="#FACC15"/>
    </svg>`,
  }),
  Object.freeze({
    id: 'ocean',
    icon: '🌊',
    labelKey: 'stickerSandbox.scenes.ocean',
    border: '#0284C7',
    svg: `<svg class="sandbox-scene-bg" viewBox="0 0 900 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sb-ocean-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38BDF8"/>
          <stop offset="50%" stop-color="#0284C7"/>
          <stop offset="100%" stop-color="#1E3A8A"/>
        </linearGradient>
      </defs>
      <rect width="900" height="500" fill="url(#sb-ocean-water)"/>
      <!-- Sunlit Surface Waves -->
      <path d="M0 54 Q75 26 150 54 T300 54 T450 54 T600 54 T750 54 T900 54 L900 0 L0 0 Z" fill="#BAE6FD" opacity="0.65"/>
      <path d="M0 78 Q80 56 160 78 T320 78 T480 78 T640 78 T800 78 T900 78" fill="none" stroke="#E0F2FE" stroke-width="6" opacity="0.5"/>
      <!-- Gentle Light Rays -->
      <polygon points="180,0 280,0 220,380 80,380" fill="#E0F2FE" opacity="0.1"/>
      <polygon points="520,0 640,0 740,390 560,390" fill="#E0F2FE" opacity="0.1"/>
      <!-- Rising Bubbles -->
      <circle cx="142" cy="240" r="14" fill="none" stroke="#E0F2FE" stroke-width="3" opacity="0.7"/>
      <circle cx="164" cy="186" r="9" fill="none" stroke="#E0F2FE" stroke-width="2.5" opacity="0.7"/>
      <circle cx="720" cy="220" r="16" fill="none" stroke="#E0F2FE" stroke-width="3" opacity="0.65"/>
      <circle cx="748" cy="162" r="10" fill="none" stroke="#E0F2FE" stroke-width="2.5" opacity="0.65"/>
      <circle cx="445" cy="160" r="11" fill="none" stroke="#E0F2FE" stroke-width="2.5" opacity="0.6"/>
      <!-- Swaying Seaweed -->
      <path d="M84 440 Q62 375 94 316 Q116 268 88 228" fill="none" stroke="#16A34A" stroke-width="18" stroke-linecap="round"/>
      <path d="M126 446 Q150 388 124 334" fill="none" stroke="#22C55E" stroke-width="14" stroke-linecap="round"/>
      <path d="M812 444 Q788 378 820 318 Q840 272 810 236" fill="none" stroke="#16A34A" stroke-width="18" stroke-linecap="round"/>
      <!-- Colorful Coral Reef -->
      <path d="M236 426 Q220 374 248 352 Q272 378 264 426 Z" fill="#FB7185"/>
      <path d="M262 428 Q284 366 306 382 Q302 414 290 428 Z" fill="#F472B6"/>
      <path d="M640 428 Q628 364 662 346 Q688 372 676 428 Z" fill="#F97316"/>
      <path d="M674 428 Q700 376 724 392 Q716 420 704 428 Z" fill="#FACC15"/>
      <!-- Sandy Seabed -->
      <path d="M0 408 Q240 376 480 412 T900 396 L900 500 L0 500 Z" fill="#FDE68A"/>
      <path d="M0 442 Q260 416 520 446 T900 434 L900 500 L0 500 Z" fill="#FCD34D"/>
    </svg>`,
  }),
  Object.freeze({
    id: 'city',
    icon: '🏙️',
    labelKey: 'stickerSandbox.scenes.city',
    border: '#EA580C',
    svg: `<svg class="sandbox-scene-bg" viewBox="0 0 900 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sb-city-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#93C5FD"/>
          <stop offset="65%" stop-color="#E0F2FE"/>
          <stop offset="100%" stop-color="#FEF3C7"/>
        </linearGradient>
      </defs>
      <rect width="900" height="500" fill="url(#sb-city-sky)"/>
      <!-- Soft Clouds -->
      <path d="M96 96h88a16 16 0 0 0 2-32 24 24 0 0 0-46-6 18 18 0 0 0-38 8 15 15 0 0 0-6 30z" fill="#FFFFFF" opacity="0.92"/>
      <path d="M610 88h96a18 18 0 0 0 2-36 26 26 0 0 0-52-6 20 20 0 0 0-40 10 16 16 0 0 0-6 32z" fill="#FFFFFF" opacity="0.9"/>
      <!-- Colorful City Skyline Buildings -->
      <rect x="46" y="164" width="108" height="196" rx="10" fill="#818CF8" stroke="#4338CA" stroke-width="3"/>
      <rect x="68" y="188" width="22" height="24" rx="4" fill="#FEF08A"/><rect x="110" y="188" width="22" height="24" rx="4" fill="#FEF08A"/>
      <rect x="68" y="232" width="22" height="24" rx="4" fill="#E0F2FE"/><rect x="110" y="232" width="22" height="24" rx="4" fill="#FEF08A"/>
      <rect x="68" y="276" width="22" height="24" rx="4" fill="#FEF08A"/><rect x="110" y="276" width="22" height="24" rx="4" fill="#E0F2FE"/>

      <rect x="174" y="128" width="122" height="232" rx="10" fill="#FB923C" stroke="#C2410C" stroke-width="3"/>
      <rect x="196" y="154" width="24" height="26" rx="4" fill="#FEF9C3"/><rect x="248" y="154" width="24" height="26" rx="4" fill="#FEF9C3"/>
      <rect x="196" y="200" width="24" height="26" rx="4" fill="#E0F2FE"/><rect x="248" y="200" width="24" height="26" rx="4" fill="#FEF9C3"/>
      <rect x="196" y="246" width="24" height="26" rx="4" fill="#FEF9C3"/><rect x="248" y="246" width="24" height="26" rx="4" fill="#E0F2FE"/>

      <rect x="598" y="148" width="118" height="212" rx="10" fill="#34D399" stroke="#047857" stroke-width="3"/>
      <rect x="620" y="174" width="24" height="26" rx="4" fill="#FEF9C3"/><rect x="670" y="174" width="24" height="26" rx="4" fill="#E0F2FE"/>
      <rect x="620" y="220" width="24" height="26" rx="4" fill="#E0F2FE"/><rect x="670" y="220" width="24" height="26" rx="4" fill="#FEF9C3"/>

      <rect x="736" y="188" width="114" height="172" rx="10" fill="#F472B6" stroke="#BE185D" stroke-width="3"/>
      <rect x="758" y="214" width="22" height="24" rx="4" fill="#FEF9C3"/><rect x="804" y="214" width="22" height="24" rx="4" fill="#FEF9C3"/>
      <rect x="758" y="258" width="22" height="24" rx="4" fill="#E0F2FE"/><rect x="804" y="258" width="22" height="24" rx="4" fill="#FEF9C3"/>

      <!-- Green City Park in the Center -->
      <rect x="0" y="330" width="900" height="44" fill="#4ADE80"/>
      <rect x="374" y="286" width="16" height="58" rx="6" fill="#92400E"/>
      <circle cx="382" cy="264" r="38" fill="#16A34A"/>
      <rect x="492" y="294" width="14" height="50" rx="5" fill="#92400E"/>
      <circle cx="499" cy="274" r="32" fill="#22C55E"/>

      <!-- Smooth Asphalt Road & Dashed Markings -->
      <rect x="0" y="366" width="900" height="134" fill="#475569"/>
      <rect x="0" y="366" width="900" height="10" fill="#CBD5E1"/>
      <line x1="24" y1="432" x2="876" y2="432" stroke="#FACC15" stroke-width="10" stroke-dasharray="44 30" stroke-linecap="round"/>
    </svg>`,
  }),
]);

export const SANDBOX_SCENE_IDS = Object.freeze(SANDBOX_SCENES.map((s) => s.id));
const VALID_SCENE_SET = new Set(SANDBOX_SCENE_IDS);

let nextInstanceSeq = 1;

/**
 * Clamp a normalized scene coordinate strictly inside `[MIN_NORM_COORD..MAX_NORM_COORD]`
 * (subset of `[0..1]`), failing closed to `0.5` on invalid input.
 * @param {unknown} val
 * @returns {number}
 */
export function clampNormCoord(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    return 0.5;
  }
  const clamped = Math.max(MIN_NORM_COORD, Math.min(MAX_NORM_COORD, val));
  return Math.round(clamped * 1000) / 1000;
}

/**
 * Clamp a sticker scale factor strictly inside `[MIN_STICKER_SCALE..MAX_STICKER_SCALE]`,
 * failing closed to `DEFAULT_STICKER_SCALE` on invalid input.
 * @param {unknown} val
 * @returns {number}
 */
export function clampStickerScale(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    return DEFAULT_STICKER_SCALE;
  }
  const clamped = Math.max(MIN_STICKER_SCALE, Math.min(MAX_STICKER_SCALE, val));
  return Math.round(clamped * 100) / 100;
}

/**
 * Create a clean, empty Sticker Sandbox persistence structure covering all 4 scenes.
 * @returns {{ version: number, scenes: Record<string, Array<{ instanceId: string, stickerId: string, x: number, y: number, scale: number, flipX: boolean }>> }}
 */
export function createEmptySandboxState() {
  const scenes = {};
  for (const sceneId of SANDBOX_SCENE_IDS) {
    scenes[sceneId] = [];
  }
  return {
    version: SANDBOX_SCHEMA_VERSION,
    scenes,
  };
}

/**
 * Generate a unique local instance ID for a placed sandbox sticker.
 * @returns {string}
 */
function makeInstanceId() {
  nextInstanceSeq += 1;
  return `sb_${Date.now().toString(36)}_${nextInstanceSeq}`;
}

/**
 * Strictly parse and sanitize untrusted JSON from `localStorage` fail-closed.
 * Returns a clean empty state on corrupted JSON or non-object payloads, and
 * validates/clamps every sticker entry while enforcing the 24-per-scene cap.
 *
 * @param {unknown} rawJson
 * @returns {ReturnType<typeof createEmptySandboxState>}
 */
export function parseSandboxState(rawJson) {
  if (rawJson === null || rawJson === undefined || rawJson === '') {
    return createEmptySandboxState();
  }
  let parsed;
  if (typeof rawJson === 'string') {
    try {
      parsed = JSON.parse(rawJson);
    } catch (error) {
      console.error('[KidNet Sandbox] Corrupted JSON in localStorage; failing closed to empty scenes:', error);
      return createEmptySandboxState();
    }
  } else if (typeof rawJson === 'object' && !Array.isArray(rawJson)) {
    parsed = rawJson;
  } else {
    console.error('[KidNet Sandbox] Invalid sandbox payload type; failing closed to empty scenes.');
    return createEmptySandboxState();
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed) ||
    parsed.version !== SANDBOX_SCHEMA_VERSION ||
    typeof parsed.scenes !== 'object' ||
    parsed.scenes === null ||
    Array.isArray(parsed.scenes)
  ) {
    console.error('[KidNet Sandbox] Invalid sandbox schema; failing closed to empty scenes.');
    return createEmptySandboxState();
  }

  const clean = createEmptySandboxState();
  for (const sceneId of SANDBOX_SCENE_IDS) {
    const rawList = parsed.scenes[sceneId];
    if (!Array.isArray(rawList)) {
      continue;
    }
    const seenIds = new Set();
    for (const item of rawList) {
      if (clean.scenes[sceneId].length >= MAX_SANDBOX_STICKERS_PER_SCENE) {
        break;
      }
      if (
        typeof item !== 'object' ||
        item === null ||
        Array.isArray(item) ||
        typeof item.stickerId !== 'string' ||
        !VALID_STICKER_SET.has(item.stickerId)
      ) {
        continue;
      }
      let instanceId =
        typeof item.instanceId === 'string' && item.instanceId.length > 0 && !seenIds.has(item.instanceId)
          ? item.instanceId
          : makeInstanceId();
      seenIds.add(instanceId);

      clean.scenes[sceneId].push({
        instanceId,
        stickerId: item.stickerId,
        x: clampNormCoord(item.x),
        y: clampNormCoord(item.y),
        scale: clampStickerScale(item.scale),
        flipX: Boolean(item.flipX),
      });
    }
  }

  return clean;
}

/**
 * Load persisted Sticker Sandbox state from `localStorage` fail-closed.
 * @returns {ReturnType<typeof createEmptySandboxState>}
 */
export function loadSandboxState() {
  try {
    const raw = globalThis.localStorage?.getItem(SANDBOX_STORAGE_KEY);
    return parseSandboxState(raw);
  } catch (error) {
    console.error('[KidNet Sandbox] Failed to read localStorage; failing closed:', error);
    return createEmptySandboxState();
  }
}

/**
 * Persist Sticker Sandbox state safely to `localStorage`.
 * @param {ReturnType<typeof createEmptySandboxState>} sandboxState
 * @returns {boolean}
 */
export function saveSandboxState(sandboxState) {
  try {
    const sanitized = parseSandboxState(sandboxState);
    globalThis.localStorage?.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(sanitized));
    return true;
  } catch (error) {
    console.error('[KidNet Sandbox] Failed to save localStorage state:', error);
    return false;
  }
}

/**
 * Clear all persisted Sticker Sandbox scenes cleanly (also respected by Caregiver Reset).
 * @returns {ReturnType<typeof createEmptySandboxState>}
 */
export function resetSandboxState() {
  try {
    globalThis.localStorage?.removeItem(SANDBOX_STORAGE_KEY);
  } catch (error) {
    console.warn('[KidNet Sandbox] Failed to remove sandbox localStorage key:', error);
  }
  return createEmptySandboxState();
}

/**
 * Resolve the palette of stickers available to place in the Sticker Sandbox.
 * Shows all unlocked stickers; when none are unlocked yet, provides 3 free
 * starter trial stickers so the child can play immediately.
 *
 * @param {string[]} unlockedStickerIds
 * @returns {{ isStarterMode: boolean, stickerIds: string[] }}
 */
export function getAvailableSandboxStickers(unlockedStickerIds) {
  const validUnlocked = Array.isArray(unlockedStickerIds)
    ? Array.from(new Set(unlockedStickerIds.filter((id) => VALID_STICKER_SET.has(id))))
    : [];
  if (validUnlocked.length > 0) {
    return { isStarterMode: false, stickerIds: validUnlocked };
  }
  return {
    isStarterMode: true,
    stickerIds: [...STARTER_SANDBOX_STICKER_IDS],
  };
}

/**
 * Pure helper: add a sticker to `sceneId` enforcing valid IDs, coordinate
 * clamping to `[0..1]`, scale clamping, and the hard 24-sticker cap per scene.
 *
 * @param {ReturnType<typeof createEmptySandboxState>} sandboxState
 * @param {string} sceneId
 * @param {string} stickerId
 * @param {number} x Normalized `[0..1]` horizontal coordinate
 * @param {number} y Normalized `[0..1]` vertical coordinate
 * @param {{ scale?: number, flipX?: boolean }} [opts]
 * @returns {{ ok: boolean, reason?: string, state: ReturnType<typeof createEmptySandboxState>, item?: object }}
 */
export function addStickerToScene(sandboxState, sceneId, stickerId, x, y, opts = {}) {
  const base = parseSandboxState(sandboxState);
  if (!VALID_SCENE_SET.has(sceneId)) {
    return { ok: false, reason: 'invalid_scene', state: base };
  }
  if (typeof stickerId !== 'string' || !VALID_STICKER_SET.has(stickerId)) {
    return { ok: false, reason: 'invalid_sticker', state: base };
  }
  if (base.scenes[sceneId].length >= MAX_SANDBOX_STICKERS_PER_SCENE) {
    return { ok: false, reason: 'scene_full', state: base };
  }

  const item = {
    instanceId: makeInstanceId(),
    stickerId,
    x: clampNormCoord(x),
    y: clampNormCoord(y),
    scale: clampStickerScale(opts.scale !== undefined ? opts.scale : DEFAULT_STICKER_SCALE),
    flipX: Boolean(opts.flipX),
  };

  const nextScenes = { ...base.scenes };
  nextScenes[sceneId] = [...base.scenes[sceneId], item];
  return {
    ok: true,
    state: { version: SANDBOX_SCHEMA_VERSION, scenes: nextScenes },
    item,
  };
}

/**
 * Pure helper: move a placed sticker to clamped normalized coordinates `[0..1]`.
 */
export function moveStickerInScene(sandboxState, sceneId, instanceId, x, y) {
  const base = parseSandboxState(sandboxState);
  if (!VALID_SCENE_SET.has(sceneId)) {
    return { ok: false, state: base };
  }
  const idx = base.scenes[sceneId].findIndex((entry) => entry.instanceId === instanceId);
  if (idx === -1) {
    return { ok: false, state: base };
  }
  const updatedList = base.scenes[sceneId].map((entry, i) =>
    i === idx ? { ...entry, x: clampNormCoord(x), y: clampNormCoord(y) } : entry,
  );
  return {
    ok: true,
    state: { version: SANDBOX_SCHEMA_VERSION, scenes: { ...base.scenes, [sceneId]: updatedList } },
  };
}

/**
 * Pure helper: adjust a placed sticker's scale by `delta` within `[MIN_STICKER_SCALE..MAX_STICKER_SCALE]`.
 */
export function scaleStickerInScene(sandboxState, sceneId, instanceId, delta) {
  const base = parseSandboxState(sandboxState);
  if (!VALID_SCENE_SET.has(sceneId) || typeof delta !== 'number' || !Number.isFinite(delta)) {
    return { ok: false, state: base };
  }
  const idx = base.scenes[sceneId].findIndex((entry) => entry.instanceId === instanceId);
  if (idx === -1) {
    return { ok: false, state: base };
  }
  const updatedList = base.scenes[sceneId].map((entry, i) =>
    i === idx ? { ...entry, scale: clampStickerScale(entry.scale + delta) } : entry,
  );
  return {
    ok: true,
    state: { version: SANDBOX_SCHEMA_VERSION, scenes: { ...base.scenes, [sceneId]: updatedList } },
  };
}

/**
 * Pure helper: toggle horizontal mirror flip (`flipX`) on a placed sticker.
 */
export function flipStickerInScene(sandboxState, sceneId, instanceId) {
  const base = parseSandboxState(sandboxState);
  if (!VALID_SCENE_SET.has(sceneId)) {
    return { ok: false, state: base };
  }
  const idx = base.scenes[sceneId].findIndex((entry) => entry.instanceId === instanceId);
  if (idx === -1) {
    return { ok: false, state: base };
  }
  const updatedList = base.scenes[sceneId].map((entry, i) =>
    i === idx ? { ...entry, flipX: !entry.flipX } : entry,
  );
  return {
    ok: true,
    state: { version: SANDBOX_SCHEMA_VERSION, scenes: { ...base.scenes, [sceneId]: updatedList } },
  };
}

/**
 * Pure helper: remove one placed sticker from `sceneId` by `instanceId`.
 */
export function removeStickerFromScene(sandboxState, sceneId, instanceId) {
  const base = parseSandboxState(sandboxState);
  if (!VALID_SCENE_SET.has(sceneId)) {
    return { ok: false, state: base };
  }
  const nextList = base.scenes[sceneId].filter((entry) => entry.instanceId !== instanceId);
  if (nextList.length === base.scenes[sceneId].length) {
    return { ok: false, state: base };
  }
  return {
    ok: true,
    state: { version: SANDBOX_SCHEMA_VERSION, scenes: { ...base.scenes, [sceneId]: nextList } },
  };
}

/**
 * Pure helper: remove all placed stickers from `sceneId`.
 */
export function clearSandboxScene(sandboxState, sceneId) {
  const base = parseSandboxState(sandboxState);
  if (!VALID_SCENE_SET.has(sceneId)) {
    return base;
  }
  return {
    version: SANDBOX_SCHEMA_VERSION,
    scenes: { ...base.scenes, [sceneId]: [] },
  };
}

/**
 * Mount the interactive Sticker Sandbox into `container`.
 * @param {HTMLElement} container
 * @param {{ announcePrompt?: boolean }} [options]
 * @returns {() => void} Cleanup callback invoked on unmount.
 */
export function mountStickerSandbox(container, options = {}) {
  let sandboxState = loadSandboxState();
  let activeSceneId = SANDBOX_SCENES[0].id;
  let selectedInstanceId = null;
  let sessionStarAwarded = false;
  let stampSpotIdx = 0;
  let cleanupFns = [];

  const clearListeners = () => {
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
  };

  const getNextDefaultPoint = () => {
    const spots = [
      { x: 0.25, y: 0.44 },
      { x: 0.52, y: 0.38 },
      { x: 0.76, y: 0.46 },
      { x: 0.36, y: 0.68 },
      { x: 0.64, y: 0.66 },
      { x: 0.2, y: 0.64 },
      { x: 0.8, y: 0.68 },
      { x: 0.48, y: 0.56 },
    ];
    const spot = spots[stampSpotIdx % spots.length];
    stampSpotIdx += 1;
    return spot;
  };

  const showFeedback = (text, tone = 'ok') => {
    const fb = container.querySelector('#sandbox-feedback');
    if (!fb) return;
    fb.className = `feedback-banner ${tone}`;
    fb.textContent = text;
  };

  const maybeAwardSessionStar = () => {
    if (sessionStarAwarded) {
      return;
    }
    const itemsInScene = sandboxState.scenes[activeSceneId] || [];
    if (itemsInScene.length >= SANDBOX_REWARD_MIN_STICKERS) {
      sessionStarAwarded = true;
      awardActivityStar('sticker_sandbox', 1);
      playCelebration();
      showFeedback(`⭐ ${t('create.stickerSandbox.reward')}`, 'ok');
      void speakKey(
        'create.stickerSandbox.reward',
        t('create.stickerSandbox.reward'),
        getLang(),
      );
    }
  };

  const commitAndRender = (feedbackText = null, feedbackTone = 'ok') => {
    saveSandboxState(sandboxState);
    render();
    if (feedbackText) {
      showFeedback(feedbackText, feedbackTone);
    }
  };

  const placeStickerAt = (stickerId, normX, normY) => {
    const res = addStickerToScene(sandboxState, activeSceneId, stickerId, normX, normY);
    if (!res.ok) {
      playGentleTryAgain();
      if (res.reason === 'scene_full') {
        showFeedback(
          t('stickerSandbox.sceneFull', { max: MAX_SANDBOX_STICKERS_PER_SCENE }),
          'try',
        );
      }
      return;
    }
    sandboxState = res.state;
    selectedInstanceId = res.item.instanceId;
    playTap();
    const stickerMeta = STICKER_BY_ID.get(stickerId);
    const label = stickerMeta ? `${t(stickerMeta.labelKey)} ✨` : '';
    commitAndRender(label, 'ok');
    maybeAwardSessionStar();
  };

  const render = () => {
    clearListeners();

    const appState = getState();
    const available = getAvailableSandboxStickers(appState.rewards?.unlockedStickerIds);
    const activeScene = SANDBOX_SCENES.find((s) => s.id === activeSceneId) || SANDBOX_SCENES[0];
    const placedItems = sandboxState.scenes[activeScene.id] || [];

    if (selectedInstanceId && !placedItems.some((item) => item.instanceId === selectedInstanceId)) {
      selectedInstanceId = null;
    }

    const sceneTabsHtml = SANDBOX_SCENES.map((scene) => {
      const count = (sandboxState.scenes[scene.id] || []).length;
      return `
        <button
          type="button"
          class="tier-btn sandbox-scene-btn ${scene.id === activeScene.id ? 'active' : ''}"
          data-sandbox-scene="${scene.id}"
        >
          <span aria-hidden="true">${scene.icon}</span>
          <span>${t(scene.labelKey)}</span>
          <span class="sandbox-scene-count">${count}</span>
        </button>`;
    }).join('');

    const placedHtml = placedItems
      .map((item) => {
        const meta = STICKER_BY_ID.get(item.stickerId);
        if (!meta) return '';
        const isSelected = item.instanceId === selectedInstanceId;
        const flipTransform = item.flipX ? ' scaleX(-1)' : '';
        return `
          <div
            class="sandbox-placed-sticker ${isSelected ? 'selected' : ''}"
            data-instance-id="${item.instanceId}"
            style="left:${(item.x * 100).toFixed(2)}%; top:${(item.y * 100).toFixed(2)}%; transform:translate(-50%, -50%) scale(${item.scale})${flipTransform};"
            role="button"
            tabindex="0"
            aria-label="${t(meta.labelKey)}"
          >
            ${meta.svg}
          </div>`;
      })
      .join('');

    const paletteHtml = available.stickerIds
      .map((stickerId) => {
        const meta = STICKER_BY_ID.get(stickerId);
        if (!meta) return '';
        const label = t(meta.labelKey);
        return `
          <button
            type="button"
            class="sandbox-palette-item"
            data-palette-sticker="${stickerId}"
            aria-label="${label}"
          >
            <span class="sandbox-palette-art" aria-hidden="true">${meta.svg}</span>
            <span class="sandbox-palette-label">${label}</span>
          </button>`;
      })
      .join('');

    const hasSelected = Boolean(selectedInstanceId);

    container.innerHTML = `
      <div class="sticker-sandbox-wrap">
        <div class="sandbox-top-bar">
          <p class="activity-hint" style="margin:0;">${t('create.stickerSandbox.prompt')}</p>
          <span class="timer-chip">${t('stickerSandbox.countBadge', { count: placedItems.length, max: MAX_SANDBOX_STICKERS_PER_SCENE })}</span>
        </div>

        <div class="sandbox-scene-picker" role="tablist" aria-label="${t('stickerSandbox.scenesLabel')}">
          ${sceneTabsHtml}
        </div>

        <div
          id="sandbox-stage"
          class="sandbox-stage"
          data-scene-id="${activeScene.id}"
          style="border-color:${activeScene.border};"
        >
          ${activeScene.svg}
          <div id="sandbox-layer" class="sandbox-layer">${placedHtml}</div>
          ${
            placedItems.length === 0
              ? `<div class="sticker-scene-empty">${t('stickerSandbox.emptyHint')}</div>`
              : ''
          }
        </div>

        <div class="sandbox-controls-bar" role="toolbar" aria-label="${t('stickerSandbox.controlsLabel')}">
          <button type="button" id="btn-sb-bigger" class="studio-action-btn" ${hasSelected ? '' : 'disabled'} aria-label="${t('stickerSandbox.bigger')}">
            ➕ ${t('stickerSandbox.bigger')}
          </button>
          <button type="button" id="btn-sb-smaller" class="studio-action-btn" ${hasSelected ? '' : 'disabled'} aria-label="${t('stickerSandbox.smaller')}">
            ➖ ${t('stickerSandbox.smaller')}
          </button>
          <button type="button" id="btn-sb-flip" class="studio-action-btn" ${hasSelected ? '' : 'disabled'} aria-label="${t('stickerSandbox.flip')}">
            ↔ ${t('stickerSandbox.flip')}
          </button>
          <button type="button" id="btn-sb-delete" class="studio-action-btn danger-btn" ${hasSelected ? '' : 'disabled'} aria-label="${t('stickerSandbox.deleteSelected')}">
            🗑️ ${t('stickerSandbox.deleteSelected')}
          </button>
          <button type="button" id="btn-sb-clear" class="pill-btn secondary-btn" ${placedItems.length === 0 ? 'disabled' : ''}>
            ${t('stickerSandbox.clearScene')}
          </button>
        </div>

        <div id="sandbox-feedback" class="feedback-banner" aria-live="polite"></div>

        <div class="sandbox-palette-section">
          <div class="sandbox-palette-header">
            <h3 class="stickers-tray-title" style="margin:0;">${t('stickerSandbox.paletteTitle')}</h3>
            ${
              available.isStarterMode
                ? `<span class="sandbox-starter-pill">✨ ${t('stickerSandbox.starterHint')}</span>`
                : ''
            }
          </div>
          <div class="sandbox-palette-grid" id="sandbox-palette-grid">${paletteHtml}</div>
        </div>
      </div>
    `;

    // Wire scene switcher
    container.querySelectorAll('.sandbox-scene-btn[data-sandbox-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextScene = btn.getAttribute('data-sandbox-scene');
        if (!nextScene || nextScene === activeSceneId) return;
        playTap();
        activeSceneId = nextScene;
        selectedInstanceId = null;
        render();
      });
    });

    // Wire sticker transformation controls
    container.querySelector('#btn-sb-bigger')?.addEventListener('click', () => {
      if (!selectedInstanceId) return;
      const res = scaleStickerInScene(sandboxState, activeSceneId, selectedInstanceId, SCALE_STEP);
      if (res.ok) {
        sandboxState = res.state;
        playTap();
        commitAndRender();
      }
    });

    container.querySelector('#btn-sb-smaller')?.addEventListener('click', () => {
      if (!selectedInstanceId) return;
      const res = scaleStickerInScene(sandboxState, activeSceneId, selectedInstanceId, -SCALE_STEP);
      if (res.ok) {
        sandboxState = res.state;
        playTap();
        commitAndRender();
      }
    });

    container.querySelector('#btn-sb-flip')?.addEventListener('click', () => {
      if (!selectedInstanceId) return;
      const res = flipStickerInScene(sandboxState, activeSceneId, selectedInstanceId);
      if (res.ok) {
        sandboxState = res.state;
        playTap();
        commitAndRender();
      }
    });

    container.querySelector('#btn-sb-delete')?.addEventListener('click', () => {
      if (!selectedInstanceId) return;
      const res = removeStickerFromScene(sandboxState, activeSceneId, selectedInstanceId);
      if (res.ok) {
        sandboxState = res.state;
        selectedInstanceId = null;
        playTap();
        commitAndRender();
      }
    });

    container.querySelector('#btn-sb-clear')?.addEventListener('click', () => {
      sandboxState = clearSandboxScene(sandboxState, activeSceneId);
      selectedInstanceId = null;
      playTap();
      commitAndRender(t('stickers.sceneCleared'), 'ok');
    });

    // Wire tap-to-place AND direct drag-and-drop from the palette onto the stage
    const stageEl = container.querySelector('#sandbox-stage');
    const paletteEl = container.querySelector('#sandbox-palette-grid');
    if (paletteEl && stageEl) {
      let paletteDrag = null;

      const removeGhost = () => {
        if (paletteDrag && paletteDrag.ghostEl) {
          paletteDrag.ghostEl.remove();
        }
      };

      paletteEl.querySelectorAll('.sandbox-palette-item[data-palette-sticker]').forEach((btn) => {
        btn.addEventListener('pointerdown', (event) => {
          if (event.button !== 0 && event.pointerType === 'mouse') return;
          const stickerId = btn.getAttribute('data-palette-sticker');
          if (!stickerId) return;
          const meta = STICKER_BY_ID.get(stickerId);
          if (!meta) return;

          paletteDrag = {
            pointerId: event.pointerId,
            stickerId,
            meta,
            startX: event.clientX,
            startY: event.clientY,
            dragging: false,
            ghostEl: null,
          };
        });
      });

      const onPaletteMove = (event) => {
        if (!paletteDrag || paletteDrag.pointerId !== event.pointerId) return;
        const dist = Math.hypot(event.clientX - paletteDrag.startX, event.clientY - paletteDrag.startY);
        if (!paletteDrag.dragging && dist > 10) {
          paletteDrag.dragging = true;
          const ghost = document.createElement('div');
          ghost.className = 'sandbox-drag-ghost';
          ghost.innerHTML = paletteDrag.meta.svg;
          document.body.appendChild(ghost);
          paletteDrag.ghostEl = ghost;
        }
        if (paletteDrag.dragging && paletteDrag.ghostEl) {
          paletteDrag.ghostEl.style.left = `${event.clientX}px`;
          paletteDrag.ghostEl.style.top = `${event.clientY}px`;
        }
      };

      const onPaletteUp = (event) => {
        if (!paletteDrag || paletteDrag.pointerId !== event.pointerId) return;
        const drag = paletteDrag;
        removeGhost();
        paletteDrag = null;

        if (!drag.dragging) {
          // Clean tap on palette item -> place at smart non-overlapping default spot
          const spot = getNextDefaultPoint();
          placeStickerAt(drag.stickerId, spot.x, spot.y);
          return;
        }

        // Dropped after dragging -> check if pointer landed inside the stage
        const rect = stageEl.getBoundingClientRect();
        if (
          rect.width > 0 &&
          rect.height > 0 &&
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom
        ) {
          const normX = (event.clientX - rect.left) / rect.width;
          const normY = (event.clientY - rect.top) / rect.height;
          placeStickerAt(drag.stickerId, normX, normY);
        }
      };

      window.addEventListener('pointermove', onPaletteMove);
      window.addEventListener('pointerup', onPaletteUp);
      window.addEventListener('pointercancel', onPaletteUp);
      cleanupFns.push(() => {
        removeGhost();
        window.removeEventListener('pointermove', onPaletteMove);
        window.removeEventListener('pointerup', onPaletteUp);
        window.removeEventListener('pointercancel', onPaletteUp);
      });
    }

    // Wire smooth dragging and selection on placed stickers inside the stage
    if (stageEl) {
      let stageDrag = null;

      stageEl.addEventListener('pointerdown', (event) => {
        const stickerEl = event.target.closest('.sandbox-placed-sticker[data-instance-id]');
        if (!stickerEl) {
          if (selectedInstanceId !== null) {
            selectedInstanceId = null;
            render();
          }
          return;
        }
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        event.preventDefault();

        const instanceId = stickerEl.getAttribute('data-instance-id');
        if (!instanceId) return;
        const rect = stageEl.getBoundingClientRect();

        stageDrag = {
          pointerId: event.pointerId,
          instanceId,
          stickerEl,
          stageRect: rect,
          startX: event.clientX,
          startY: event.clientY,
          moved: false,
          lastNormX: null,
          lastNormY: null,
        };
        stickerEl.classList.add('dragging');
        try {
          stickerEl.setPointerCapture(event.pointerId);
        } catch (error) {
          console.warn('[KidNet Sandbox] setPointerCapture skipped:', error);
        }
      });

      const onStageMove = (event) => {
        if (!stageDrag || stageDrag.pointerId !== event.pointerId) return;
        const dist = Math.hypot(event.clientX - stageDrag.startX, event.clientY - stageDrag.startY);
        if (dist > 5) {
          stageDrag.moved = true;
        }
        if (!stageDrag.moved) return;

        const rect = stageDrag.stageRect;
        if (!rect.width || !rect.height) return;
        const normX = clampNormCoord((event.clientX - rect.left) / rect.width);
        const normY = clampNormCoord((event.clientY - rect.top) / rect.height);
        stageDrag.lastNormX = normX;
        stageDrag.lastNormY = normY;
        stageDrag.stickerEl.style.left = `${(normX * 100).toFixed(2)}%`;
        stageDrag.stickerEl.style.top = `${(normY * 100).toFixed(2)}%`;
      };

      const onStageUp = (event) => {
        if (!stageDrag || stageDrag.pointerId !== event.pointerId) return;
        const drag = stageDrag;
        stageDrag = null;
        drag.stickerEl.classList.remove('dragging');

        if (drag.moved && drag.lastNormX !== null && drag.lastNormY !== null) {
          const res = moveStickerInScene(
            sandboxState,
            activeSceneId,
            drag.instanceId,
            drag.lastNormX,
            drag.lastNormY,
          );
          if (res.ok) {
            sandboxState = res.state;
            selectedInstanceId = drag.instanceId;
            playSuccess();
            commitAndRender();
          }
        } else {
          playTap();
          selectedInstanceId = selectedInstanceId === drag.instanceId ? null : drag.instanceId;
          render();
        }
      };

      window.addEventListener('pointermove', onStageMove);
      window.addEventListener('pointerup', onStageUp);
      window.addEventListener('pointercancel', onStageUp);
      cleanupFns.push(() => {
        window.removeEventListener('pointermove', onStageMove);
        window.removeEventListener('pointerup', onStageUp);
        window.removeEventListener('pointercancel', onStageUp);
      });
    }
  };

  render();
  if (options.announcePrompt !== false) {
    void speakKey('create.stickerSandbox.prompt', t('create.stickerSandbox.prompt'), getLang());
  }

  return () => {
    clearListeners();
    stopSpeech();
  };
}
