/**
 * Offline KidNet — Create Sub-module: Connect-the-Dots Challenge Studio (PR #9 + PR #22).
 *
 * Interactive HTML5 `<canvas>` + Pointer Events studio designed for Lenovo Tab
 * Pen Pro stylus, touch finger, and mouse (`touch-action: none`, crisp DPR
 * scaling, palm-safe active pointer tracking).
 *
 * Features:
 * - 24 clean, non-self-intersecting vector figure templates split across 3 visual
 *   difficulty tiers (preserving all 12 legacy templates for full compatibility):
 *   - Tier 1 — ⭐ Easy (6–12 dots): Star, House, Boat, Heart, Fish, Crown, Tulip (7 figures).
 *   - Tier 2 — ⭐⭐ Medium (14–22 dots): Rocket, Butterfly, Pine Tree, Dinosaur, Car, Cat,
 *     Owl, Airplane (8 figures).
 *   - Tier 3 — ⭐⭐⭐ Hard (24–36 dots): Whale, Train, Elephant, Tractor, Helicopter,
 *     T-Rex, Castle, Robot, Octopus (9 figures).
 * - Tier-calibrated challenge rules:
 *   - Easy: generous hit radius, continuous pulsing guide halo on the next dot.
 *   - Medium: standard hit radius, automatic idle guide after 6 seconds or manual 💡 Hint.
 *   - Hard: tighter hit radius, NO automatic pulsing hint (manual 💡 Hint only), plus
 *     selectable Challenge Sequence Modes: `1-2-3`, `2-4-6` (skip-counting), and
 *     localized `А-Б-В` (BG) / `A-B-C` (EN) alphabet sequence.
 * - Pre-Reader-friendly figure picker with crisp inline mini-SVG silhouette previews.
 * - Dual accessible input: smooth stylus/finger drag from dot to dot OR direct
 *   tap on the next sequential dot, with strict out-of-order rejection.
 * - Speaks connected numbers 1–20 via local neural MP3 clips (`learn.counting.numbers.1..20`),
 *   plays crisp musical chimes on higher/alphabet dots, and announces every figure's
 *   localized celebration phrase upon completion (`create.connectDots.figures.<id>`).
 * - Upon connecting the final dot: closes the silhouette, reveals a colorful
 *   animated fill + vector details + twinkling sparkle celebration, awards a
 *   Sticker Album star, and offers "Color It!" (inline crayon/fill coloring)
 *   or "Next Shape".
 * - Pure exported data & helpers (`CONNECT_DOT_RANGES`, `CONNECT_DOT_TIERS`,
 *   `CONNECT_DOT_SEQUENCE_MODES`, `CONNECT_DOT_TEMPLATES`, `getTemplatesByRange`,
 *   `getTemplatesByTier`, `getTierConfig`, `getDotSequenceLabel`, `getDotSequenceLabels`,
 *   `getSequenceModeBadge`, `renderFigureThumbnailSvg`, `shouldShowTargetPulse`,
 *   `getMinimumInterDotDistance`, `hasSelfIntersectingEdges`,
 *   `validateConnectDotsTemplate`, `createConnectDotsState`, `getNextExpectedDot`,
 *   `tryConnectDot`, `findHitDot`) for Node unit tests.
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playSuccess,
  playGentleError,
  playCelebrate,
  announceColorSwatch,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { awardActivityStar } from '../core/state.js';
import {
  TRACING_COLOR_PALETTE,
  TRACING_PALETTE_HEXES,
  getColorAudioSpec,
  resolveSafePaletteHex,
  renderPaletteSwatchesHtml,
  syncPaletteSwatchSelection,
} from '../core/palette.js';
import { createPointerGuard } from '../core/pointer_guard.js';

export const DOTS_CANVAS_W = 800;
export const DOTS_CANVAS_H = 600;
export const DEFAULT_DOT_HIT_RADIUS = 0.055;
export const MEDIUM_IDLE_HINT_MS = 6000;

/** Two legacy selectable number ranges preserved for PR #9 API compatibility. */
export const CONNECT_DOT_RANGES = [
  { id: 'easy_10', min: 1, max: 10, labelKey: 'create.connectDots.ranges.easy_10' },
  { id: 'medium_20', min: 1, max: 20, labelKey: 'create.connectDots.ranges.medium_20' },
];

/** Three Pre-Reader-friendly visual difficulty tiers (⭐ / ⭐⭐ / ⭐⭐⭐). */
export const CONNECT_DOT_TIERS = Object.freeze([
  Object.freeze({
    id: 'easy',
    rangeId: 'easy_10',
    stars: '⭐',
    starCount: 1,
    minDots: 6,
    maxDots: 12,
    hitRadius: 0.068,
    autoHintMode: 'always',
    idleHintMs: 0,
    allowSequenceModes: false,
    labelKey: 'create.connectDots.tiers.easy',
  }),
  Object.freeze({
    id: 'medium',
    rangeId: 'medium_20',
    stars: '⭐⭐',
    starCount: 2,
    minDots: 14,
    maxDots: 22,
    hitRadius: DEFAULT_DOT_HIT_RADIUS,
    autoHintMode: 'idle',
    idleHintMs: MEDIUM_IDLE_HINT_MS,
    allowSequenceModes: false,
    labelKey: 'create.connectDots.tiers.medium',
  }),
  Object.freeze({
    id: 'hard',
    rangeId: 'hard_36',
    stars: '⭐⭐⭐',
    starCount: 3,
    minDots: 24,
    maxDots: 36,
    hitRadius: 0.044,
    autoHintMode: 'manual',
    idleHintMs: null,
    allowSequenceModes: true,
    labelKey: 'create.connectDots.tiers.hard',
  }),
]);

/** Challenge sequence modes selectable in Hard tier (and supported by pure label helpers). */
export const CONNECT_DOT_SEQUENCE_MODES = Object.freeze([
  Object.freeze({
    id: 'numbers',
    badge: '1-2-3',
    labelKey: 'create.connectDots.modes.numbers',
  }),
  Object.freeze({
    id: 'skip2',
    badge: '2-4-6',
    labelKey: 'create.connectDots.modes.skip2',
  }),
  Object.freeze({
    id: 'alphabet',
    badgeBg: 'А-Б-В',
    badgeEn: 'A-B-C',
    labelKey: 'create.connectDots.modes.alphabet',
  }),
]);

/** Exact 30-letter Bulgarian Cyrillic uppercase alphabet. */
export const BG_DOT_ALPHABET = Object.freeze([
  'А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З', 'И', 'Й',
  'К', 'Л', 'М', 'Н', 'О', 'П', 'Р', 'С', 'Т', 'У',
  'Ф', 'Х', 'Ц', 'Ч', 'Ш', 'Щ', 'Ъ', 'Ь', 'Ю', 'Я',
]);

/** Exact 26-letter English uppercase alphabet. */
export const EN_DOT_ALPHABET = Object.freeze([
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J',
  'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T',
  'U', 'V', 'W', 'X', 'Y', 'Z',
]);

/** High-contrast canonical palette shared with Tracing Studio for clear dot-to-dot coloring. */
export const CONNECT_DOTS_PALETTE = TRACING_PALETTE_HEXES;
const COLORING_SWATCHES = CONNECT_DOTS_PALETTE;

/**
 * Helper to create sequentially numbered dots (`1..N`) from `[x, y]` pairs.
 * @param {Array<[number, number]>} coords
 * @returns {Array<{ n: number, x: number, y: number }>}
 */
function buildDots(coords) {
  return coords.map(([x, y], idx) => ({
    n: idx + 1,
    x,
    y,
  }));
}

/**
 * 24 curated, cleanly spaced, non-self-intersecting vector templates across
 * 3 difficulty tiers (7 Easy, 8 Medium, 9 Hard) and 4 kid-favorite themes
 * (`animals`, `dinosaurs`, `vehicles`, `nature_fantasy`).
 * Every coordinate lies strictly inside `[0.08..0.92]` so dot badges never clip.
 */
export const CONNECT_DOT_TEMPLATES = [
  // ---- Tier 1 — ⭐ Easy (6–12 dots, 7 figures) ----
  {
    id: 'star',
    tier: 'easy',
    rangeId: 'easy_10',
    theme: 'nature_fantasy',
    icon: '⭐',
    closed: true,
    fillColor: '#FDE047',
    strokeColor: '#CA8A04',
    labelKey: 'create.connectDots.names.star',
    audioKey: 'create.connectDots.figures.star',
    dots: buildDots([
      [0.5, 0.12],
      [0.6, 0.36],
      [0.84, 0.39],
      [0.66, 0.56],
      [0.71, 0.84],
      [0.5, 0.7],
      [0.29, 0.84],
      [0.34, 0.56],
      [0.16, 0.39],
      [0.4, 0.36],
    ]),
  },
  {
    id: 'house',
    tier: 'easy',
    rangeId: 'easy_10',
    theme: 'nature_fantasy',
    icon: '🏠',
    closed: true,
    fillColor: '#FDBA74',
    strokeColor: '#C2410C',
    labelKey: 'create.connectDots.names.house',
    audioKey: 'create.connectDots.figures.house',
    dots: buildDots([
      [0.24, 0.84],
      [0.24, 0.48],
      [0.16, 0.48],
      [0.5, 0.14],
      [0.84, 0.48],
      [0.76, 0.48],
      [0.76, 0.84],
      [0.5, 0.84],
    ]),
  },
  {
    id: 'boat',
    tier: 'easy',
    rangeId: 'easy_10',
    theme: 'vehicles',
    icon: '⛵',
    closed: true,
    fillColor: '#60A5FA',
    strokeColor: '#1D4ED8',
    labelKey: 'create.connectDots.names.boat',
    audioKey: 'create.connectDots.figures.boat',
    dots: buildDots([
      [0.18, 0.64],
      [0.48, 0.64],
      [0.48, 0.14],
      [0.78, 0.56],
      [0.56, 0.64],
      [0.84, 0.64],
      [0.74, 0.84],
      [0.28, 0.84],
      [0.22, 0.74],
    ]),
  },
  {
    id: 'heart',
    tier: 'easy',
    rangeId: 'easy_10',
    theme: 'nature_fantasy',
    icon: '❤️',
    closed: true,
    fillColor: '#FB7185',
    strokeColor: '#BE123C',
    labelKey: 'create.connectDots.names.heart',
    audioKey: 'create.connectDots.figures.heart',
    dots: buildDots([
      [0.5, 0.3],
      [0.63, 0.16],
      [0.8, 0.24],
      [0.82, 0.46],
      [0.68, 0.66],
      [0.5, 0.86],
      [0.32, 0.66],
      [0.18, 0.46],
      [0.2, 0.24],
      [0.37, 0.16],
    ]),
  },
  {
    id: 'fish',
    tier: 'easy',
    rangeId: 'easy_10',
    theme: 'animals',
    icon: '🐟',
    closed: true,
    fillColor: '#38BDF8',
    strokeColor: '#0369A1',
    labelKey: 'create.connectDots.names.fish',
    audioKey: 'create.connectDots.figures.fish',
    dots: buildDots([
      [0.14, 0.5],
      [0.28, 0.28],
      [0.5, 0.22],
      [0.68, 0.38],
      [0.86, 0.22],
      [0.8, 0.5],
      [0.86, 0.78],
      [0.68, 0.62],
      [0.5, 0.78],
      [0.28, 0.72],
    ]),
  },
  {
    id: 'crown',
    tier: 'easy',
    rangeId: 'easy_10',
    theme: 'nature_fantasy',
    icon: '👑',
    closed: true,
    fillColor: '#FACC15',
    strokeColor: '#B45309',
    labelKey: 'create.connectDots.names.crown',
    audioKey: 'create.connectDots.figures.crown',
    dots: buildDots([
      [0.2, 0.78],
      [0.16, 0.3],
      [0.34, 0.52],
      [0.5, 0.18],
      [0.66, 0.52],
      [0.84, 0.3],
      [0.8, 0.78],
      [0.6, 0.78],
      [0.4, 0.78],
    ]),
  },
  {
    id: 'tulip',
    tier: 'easy',
    rangeId: 'easy_10',
    theme: 'nature_fantasy',
    icon: '🌷',
    closed: true,
    fillColor: '#F472B6',
    strokeColor: '#BE185D',
    labelKey: 'create.connectDots.names.tulip',
    audioKey: 'create.connectDots.figures.tulip',
    dots: buildDots([
      [0.5, 0.88],
      [0.46, 0.62],
      [0.28, 0.56],
      [0.24, 0.34],
      [0.34, 0.16],
      [0.44, 0.3],
      [0.5, 0.14],
      [0.56, 0.3],
      [0.66, 0.16],
      [0.76, 0.34],
      [0.72, 0.56],
      [0.54, 0.62],
    ]),
  },

  // ---- Tier 2 — ⭐⭐ Medium (14–22 dots, 8 figures) ----
  {
    id: 'rocket',
    tier: 'medium',
    rangeId: 'medium_20',
    theme: 'vehicles',
    icon: '🚀',
    closed: true,
    fillColor: '#93C5FD',
    strokeColor: '#1E40AF',
    labelKey: 'create.connectDots.names.rocket',
    audioKey: 'create.connectDots.figures.rocket',
    dots: buildDots([
      [0.5, 0.1],
      [0.62, 0.24],
      [0.66, 0.42],
      [0.66, 0.6],
      [0.8, 0.76],
      [0.66, 0.74],
      [0.62, 0.8],
      [0.56, 0.9],
      [0.5, 0.82],
      [0.44, 0.9],
      [0.38, 0.8],
      [0.34, 0.74],
      [0.2, 0.76],
      [0.34, 0.6],
      [0.34, 0.42],
      [0.38, 0.24],
    ]),
  },
  {
    id: 'butterfly',
    tier: 'medium',
    rangeId: 'medium_20',
    theme: 'animals',
    icon: '🦋',
    closed: true,
    fillColor: '#F472B6',
    strokeColor: '#9D174D',
    labelKey: 'create.connectDots.names.butterfly',
    audioKey: 'create.connectDots.figures.butterfly',
    dots: buildDots([
      [0.5, 0.24],
      [0.62, 0.14],
      [0.78, 0.18],
      [0.86, 0.34],
      [0.78, 0.5],
      [0.66, 0.54],
      [0.8, 0.66],
      [0.76, 0.84],
      [0.6, 0.82],
      [0.5, 0.72],
      [0.4, 0.82],
      [0.24, 0.84],
      [0.2, 0.66],
      [0.34, 0.54],
      [0.22, 0.5],
      [0.14, 0.34],
      [0.22, 0.18],
      [0.38, 0.14],
    ]),
  },
  {
    id: 'pine_tree',
    tier: 'medium',
    rangeId: 'medium_20',
    theme: 'nature_fantasy',
    icon: '🌲',
    closed: true,
    fillColor: '#4ADE80',
    strokeColor: '#15803D',
    labelKey: 'create.connectDots.names.pine_tree',
    audioKey: 'create.connectDots.figures.pine_tree',
    dots: buildDots([
      [0.5, 0.1],
      [0.66, 0.3],
      [0.56, 0.3],
      [0.74, 0.52],
      [0.6, 0.52],
      [0.82, 0.74],
      [0.58, 0.74],
      [0.58, 0.9],
      [0.42, 0.9],
      [0.42, 0.74],
      [0.18, 0.74],
      [0.4, 0.52],
      [0.26, 0.52],
      [0.44, 0.3],
      [0.34, 0.3],
    ]),
  },
  {
    id: 'dinosaur',
    tier: 'medium',
    rangeId: 'medium_20',
    theme: 'dinosaurs',
    icon: '🦕',
    closed: true,
    fillColor: '#86EFAC',
    strokeColor: '#166534',
    labelKey: 'create.connectDots.names.dinosaur',
    audioKey: 'create.connectDots.figures.dinosaur',
    dots: buildDots([
      [0.18, 0.2],
      [0.28, 0.14],
      [0.38, 0.22],
      [0.38, 0.38],
      [0.44, 0.5],
      [0.6, 0.46],
      [0.74, 0.52],
      [0.88, 0.62],
      [0.78, 0.7],
      [0.68, 0.68],
      [0.68, 0.86],
      [0.58, 0.86],
      [0.56, 0.72],
      [0.44, 0.72],
      [0.42, 0.86],
      [0.32, 0.86],
      [0.3, 0.64],
      [0.26, 0.44],
      [0.22, 0.32],
      [0.14, 0.28],
    ]),
  },
  {
    id: 'car',
    tier: 'medium',
    rangeId: 'medium_20',
    theme: 'vehicles',
    icon: '🚗',
    closed: true,
    fillColor: '#FCA5A5',
    strokeColor: '#B91C1C',
    labelKey: 'create.connectDots.names.car',
    audioKey: 'create.connectDots.figures.car',
    dots: buildDots([
      [0.14, 0.66],
      [0.14, 0.5],
      [0.26, 0.46],
      [0.34, 0.3],
      [0.48, 0.24],
      [0.64, 0.28],
      [0.74, 0.46],
      [0.86, 0.5],
      [0.86, 0.66],
      [0.76, 0.7],
      [0.7, 0.82],
      [0.6, 0.72],
      [0.48, 0.72],
      [0.38, 0.72],
      [0.3, 0.82],
      [0.22, 0.72],
    ]),
  },
  {
    id: 'cat',
    tier: 'medium',
    rangeId: 'medium_20',
    theme: 'animals',
    icon: '🐱',
    closed: true,
    fillColor: '#FDE68A',
    strokeColor: '#B45309',
    labelKey: 'create.connectDots.names.cat',
    audioKey: 'create.connectDots.figures.cat',
    dots: buildDots([
      [0.34, 0.24],
      [0.3, 0.1],
      [0.44, 0.2],
      [0.56, 0.2],
      [0.7, 0.1],
      [0.66, 0.24],
      [0.74, 0.36],
      [0.64, 0.46],
      [0.7, 0.6],
      [0.82, 0.5],
      [0.9, 0.62],
      [0.84, 0.78],
      [0.7, 0.86],
      [0.56, 0.88],
      [0.42, 0.88],
      [0.28, 0.84],
      [0.24, 0.68],
      [0.32, 0.52],
      [0.24, 0.38],
      [0.26, 0.28],
    ]),
  },
  {
    id: 'owl',
    tier: 'medium',
    rangeId: 'medium_20',
    theme: 'animals',
    icon: '🦉',
    closed: true,
    fillColor: '#C4B5FD',
    strokeColor: '#5B21B6',
    labelKey: 'create.connectDots.names.owl',
    audioKey: 'create.connectDots.figures.owl',
    dots: buildDots([
      [0.32, 0.14],
      [0.42, 0.22],
      [0.58, 0.22],
      [0.68, 0.14],
      [0.74, 0.28],
      [0.76, 0.42],
      [0.84, 0.58],
      [0.78, 0.74],
      [0.68, 0.82],
      [0.6, 0.88],
      [0.5, 0.84],
      [0.4, 0.88],
      [0.32, 0.82],
      [0.22, 0.74],
      [0.16, 0.58],
      [0.24, 0.42],
      [0.26, 0.28],
      [0.24, 0.18],
    ]),
  },
  {
    id: 'airplane',
    tier: 'medium',
    rangeId: 'medium_20',
    theme: 'vehicles',
    icon: '✈️',
    closed: true,
    fillColor: '#7DD3FC',
    strokeColor: '#0369A1',
    labelKey: 'create.connectDots.names.airplane',
    audioKey: 'create.connectDots.figures.airplane',
    dots: buildDots([
      [0.5, 0.1],
      [0.58, 0.2],
      [0.58, 0.34],
      [0.76, 0.46],
      [0.9, 0.54],
      [0.88, 0.64],
      [0.7, 0.58],
      [0.58, 0.56],
      [0.57, 0.72],
      [0.7, 0.82],
      [0.68, 0.9],
      [0.5, 0.84],
      [0.32, 0.9],
      [0.3, 0.82],
      [0.43, 0.72],
      [0.42, 0.56],
      [0.3, 0.58],
      [0.12, 0.64],
      [0.1, 0.54],
      [0.24, 0.46],
      [0.42, 0.34],
      [0.42, 0.2],
    ]),
  },

  // ---- Tier 3 — ⭐⭐⭐ Hard / Challenge (24–36 dots, 9 figures) ----
  {
    id: 'whale',
    tier: 'hard',
    rangeId: 'hard_36',
    theme: 'animals',
    icon: '🐋',
    closed: true,
    fillColor: '#60A5FA',
    strokeColor: '#1E3A8A',
    labelKey: 'create.connectDots.names.whale',
    audioKey: 'create.connectDots.figures.whale',
    dots: buildDots([
      [0.1, 0.52],
      [0.14, 0.36],
      [0.24, 0.24],
      [0.36, 0.2],
      [0.48, 0.2],
      [0.6, 0.26],
      [0.68, 0.38],
      [0.74, 0.46],
      [0.8, 0.34],
      [0.88, 0.24],
      [0.9, 0.36],
      [0.84, 0.46],
      [0.9, 0.54],
      [0.84, 0.62],
      [0.74, 0.58],
      [0.68, 0.68],
      [0.58, 0.76],
      [0.46, 0.8],
      [0.34, 0.8],
      [0.22, 0.76],
      [0.12, 0.7],
      [0.24, 0.64],
      [0.16, 0.58],
      [0.1, 0.6],
    ]),
  },
  {
    id: 'train',
    tier: 'hard',
    rangeId: 'hard_36',
    theme: 'vehicles',
    icon: '🚂',
    closed: true,
    fillColor: '#F87171',
    strokeColor: '#991B1B',
    labelKey: 'create.connectDots.names.train',
    audioKey: 'create.connectDots.figures.train',
    dots: buildDots([
      [0.12, 0.74],
      [0.12, 0.56],
      [0.2, 0.44],
      [0.2, 0.28],
      [0.18, 0.16],
      [0.28, 0.16],
      [0.28, 0.3],
      [0.36, 0.34],
      [0.44, 0.34],
      [0.52, 0.34],
      [0.56, 0.22],
      [0.66, 0.2],
      [0.78, 0.2],
      [0.86, 0.22],
      [0.86, 0.36],
      [0.86, 0.52],
      [0.86, 0.68],
      [0.88, 0.78],
      [0.78, 0.86],
      [0.68, 0.82],
      [0.58, 0.86],
      [0.48, 0.82],
      [0.38, 0.86],
      [0.28, 0.82],
      [0.18, 0.84],
      [0.1, 0.82],
    ]),
  },
  {
    id: 'elephant',
    tier: 'hard',
    rangeId: 'hard_36',
    theme: 'animals',
    icon: '🐘',
    closed: true,
    fillColor: '#CBD5E1',
    strokeColor: '#334155',
    labelKey: 'create.connectDots.names.elephant',
    audioKey: 'create.connectDots.figures.elephant',
    dots: buildDots([
      [0.14, 0.58],
      [0.12, 0.44],
      [0.16, 0.3],
      [0.24, 0.2],
      [0.34, 0.16],
      [0.46, 0.16],
      [0.58, 0.2],
      [0.68, 0.26],
      [0.76, 0.34],
      [0.82, 0.44],
      [0.88, 0.56],
      [0.84, 0.66],
      [0.78, 0.62],
      [0.76, 0.76],
      [0.74, 0.88],
      [0.64, 0.88],
      [0.62, 0.74],
      [0.52, 0.74],
      [0.46, 0.88],
      [0.36, 0.88],
      [0.34, 0.74],
      [0.28, 0.64],
      [0.24, 0.74],
      [0.22, 0.86],
      [0.14, 0.86],
      [0.18, 0.72],
    ]),
  },
  {
    id: 'tractor',
    tier: 'hard',
    rangeId: 'hard_36',
    theme: 'vehicles',
    icon: '🚜',
    closed: true,
    fillColor: '#4ADE80',
    strokeColor: '#166534',
    labelKey: 'create.connectDots.names.tractor',
    audioKey: 'create.connectDots.figures.tractor',
    dots: buildDots([
      [0.12, 0.64],
      [0.14, 0.46],
      [0.22, 0.42],
      [0.24, 0.24],
      [0.32, 0.24],
      [0.32, 0.4],
      [0.42, 0.38],
      [0.5, 0.38],
      [0.52, 0.22],
      [0.6, 0.14],
      [0.72, 0.14],
      [0.82, 0.18],
      [0.84, 0.32],
      [0.86, 0.48],
      [0.9, 0.62],
      [0.88, 0.76],
      [0.78, 0.86],
      [0.66, 0.88],
      [0.56, 0.82],
      [0.48, 0.74],
      [0.38, 0.76],
      [0.32, 0.86],
      [0.22, 0.86],
      [0.14, 0.78],
      [0.1, 0.72],
      [0.18, 0.68],
    ]),
  },
  {
    id: 'helicopter',
    tier: 'hard',
    rangeId: 'hard_36',
    theme: 'vehicles',
    icon: '🚁',
    closed: true,
    fillColor: '#FDBA74',
    strokeColor: '#C2410C',
    labelKey: 'create.connectDots.names.helicopter',
    audioKey: 'create.connectDots.figures.helicopter',
    dots: buildDots([
      [0.16, 0.14],
      [0.34, 0.12],
      [0.52, 0.12],
      [0.7, 0.12],
      [0.84, 0.14],
      [0.84, 0.22],
      [0.6, 0.22],
      [0.62, 0.32],
      [0.74, 0.38],
      [0.82, 0.5],
      [0.8, 0.64],
      [0.7, 0.7],
      [0.72, 0.8],
      [0.8, 0.86],
      [0.64, 0.88],
      [0.46, 0.88],
      [0.34, 0.86],
      [0.42, 0.78],
      [0.48, 0.7],
      [0.36, 0.64],
      [0.24, 0.54],
      [0.12, 0.52],
      [0.1, 0.38],
      [0.18, 0.38],
      [0.24, 0.44],
      [0.42, 0.34],
      [0.44, 0.22],
      [0.16, 0.22],
    ]),
  },
  {
    id: 'trex',
    tier: 'hard',
    rangeId: 'hard_36',
    theme: 'dinosaurs',
    icon: '🦖',
    closed: true,
    fillColor: '#86EFAC',
    strokeColor: '#15803D',
    labelKey: 'create.connectDots.names.trex',
    audioKey: 'create.connectDots.figures.trex',
    dots: buildDots([
      [0.14, 0.26],
      [0.22, 0.14],
      [0.34, 0.12],
      [0.44, 0.18],
      [0.46, 0.3],
      [0.42, 0.42],
      [0.52, 0.46],
      [0.64, 0.5],
      [0.76, 0.54],
      [0.88, 0.56],
      [0.84, 0.66],
      [0.74, 0.68],
      [0.64, 0.68],
      [0.6, 0.78],
      [0.64, 0.88],
      [0.54, 0.9],
      [0.48, 0.78],
      [0.4, 0.78],
      [0.42, 0.88],
      [0.32, 0.9],
      [0.28, 0.76],
      [0.24, 0.64],
      [0.18, 0.56],
      [0.14, 0.48],
      [0.22, 0.44],
      [0.26, 0.36],
      [0.16, 0.36],
      [0.1, 0.32],
    ]),
  },
  {
    id: 'castle',
    tier: 'hard',
    rangeId: 'hard_36',
    theme: 'nature_fantasy',
    icon: '🏰',
    closed: true,
    fillColor: '#DDD6FE',
    strokeColor: '#6D28D9',
    labelKey: 'create.connectDots.names.castle',
    audioKey: 'create.connectDots.figures.castle',
    dots: buildDots([
      [0.12, 0.88],
      [0.12, 0.72],
      [0.12, 0.56],
      [0.12, 0.4],
      [0.1, 0.26],
      [0.18, 0.14],
      [0.26, 0.26],
      [0.26, 0.4],
      [0.34, 0.4],
      [0.36, 0.26],
      [0.42, 0.26],
      [0.44, 0.16],
      [0.5, 0.1],
      [0.56, 0.16],
      [0.58, 0.26],
      [0.64, 0.26],
      [0.66, 0.4],
      [0.74, 0.4],
      [0.74, 0.26],
      [0.82, 0.14],
      [0.9, 0.26],
      [0.88, 0.4],
      [0.88, 0.56],
      [0.88, 0.72],
      [0.88, 0.88],
      [0.72, 0.88],
      [0.56, 0.88],
      [0.44, 0.88],
      [0.28, 0.88],
    ]),
  },
  {
    id: 'robot',
    tier: 'hard',
    rangeId: 'hard_36',
    theme: 'nature_fantasy',
    icon: '🤖',
    closed: true,
    fillColor: '#93C5FD',
    strokeColor: '#1D4ED8',
    labelKey: 'create.connectDots.names.robot',
    audioKey: 'create.connectDots.figures.robot',
    dots: buildDots([
      [0.5, 0.1],
      [0.54, 0.2],
      [0.66, 0.22],
      [0.68, 0.34],
      [0.64, 0.42],
      [0.74, 0.46],
      [0.86, 0.46],
      [0.88, 0.56],
      [0.8, 0.62],
      [0.72, 0.56],
      [0.7, 0.68],
      [0.66, 0.76],
      [0.66, 0.88],
      [0.56, 0.9],
      [0.54, 0.76],
      [0.46, 0.76],
      [0.44, 0.9],
      [0.34, 0.88],
      [0.34, 0.76],
      [0.3, 0.68],
      [0.28, 0.56],
      [0.2, 0.62],
      [0.12, 0.56],
      [0.14, 0.46],
      [0.26, 0.46],
      [0.36, 0.42],
      [0.32, 0.34],
      [0.34, 0.22],
      [0.46, 0.2],
    ]),
  },
  {
    id: 'octopus',
    tier: 'hard',
    rangeId: 'hard_36',
    theme: 'animals',
    icon: '🐙',
    closed: true,
    fillColor: '#F9A8D4',
    strokeColor: '#BE185D',
    labelKey: 'create.connectDots.names.octopus',
    audioKey: 'create.connectDots.figures.octopus',
    dots: buildDots([
      [0.5, 0.1],
      [0.62, 0.12],
      [0.7, 0.22],
      [0.72, 0.34],
      [0.68, 0.46],
      [0.78, 0.5],
      [0.88, 0.58],
      [0.86, 0.68],
      [0.76, 0.64],
      [0.68, 0.58],
      [0.76, 0.72],
      [0.78, 0.84],
      [0.68, 0.88],
      [0.62, 0.76],
      [0.58, 0.64],
      [0.56, 0.78],
      [0.54, 0.9],
      [0.46, 0.9],
      [0.44, 0.78],
      [0.42, 0.64],
      [0.38, 0.76],
      [0.32, 0.88],
      [0.22, 0.84],
      [0.24, 0.72],
      [0.32, 0.58],
      [0.24, 0.64],
      [0.14, 0.68],
      [0.12, 0.58],
      [0.22, 0.5],
      [0.32, 0.46],
      [0.28, 0.34],
      [0.3, 0.22],
      [0.38, 0.12],
    ]),
  },
];

/**
 * Look up a difficulty tier config by ID (`'easy'`, `'medium'`, `'hard'`) or
 * legacy rangeId (`'easy_10'`, `'medium_20'`, `'hard_36'`). Fails closed to `'easy'`.
 * @param {string} tierOrRangeId
 */
export function getTierConfig(tierOrRangeId) {
  return (
    CONNECT_DOT_TIERS.find(
      (tier) => tier.id === tierOrRangeId || tier.rangeId === tierOrRangeId,
    ) || CONNECT_DOT_TIERS[0]
  );
}

/**
 * Return all Connect-the-Dots templates for `tierId` (`'easy'`, `'medium'`, or `'hard'`).
 * @param {string} tierId
 */
export function getTemplatesByTier(tierId) {
  const tier = getTierConfig(tierId);
  const filtered = CONNECT_DOT_TEMPLATES.filter((tpl) => tpl.tier === tier.id);
  return filtered.length > 0
    ? filtered
    : CONNECT_DOT_TEMPLATES.filter((tpl) => tpl.tier === 'easy');
}

/**
 * Return all Connect-the-Dots templates for `rangeId` (`'easy_10'`, `'medium_20'`, `'hard_36'`,
 * or tier IDs `'easy'`, `'medium'`, `'hard'`).
 * @param {string} rangeId
 */
export function getTemplatesByRange(rangeId) {
  const filtered = CONNECT_DOT_TEMPLATES.filter(
    (tpl) => tpl.rangeId === rangeId || tpl.tier === rangeId,
  );
  return filtered.length > 0
    ? filtered
    : CONNECT_DOT_TEMPLATES.filter((tpl) => tpl.rangeId === 'easy_10');
}

/**
 * Return the visual badge label for a sequence mode (`1-2-3`, `2-4-6`, `А-Б-В` / `A-B-C`).
 * @param {string} modeId
 * @param {string} [lang='bg']
 * @returns {string}
 */
export function getSequenceModeBadge(modeId, lang = 'bg') {
  if (modeId === 'skip2') return '2-4-6';
  if (modeId === 'alphabet') return lang === 'en' ? 'A-B-C' : 'А-Б-В';
  return '1-2-3';
}

/**
 * Compute the display label for 1-based `dotNumber` under the active sequence mode & language.
 * - `'numbers'`: `1, 2, 3, ..., N`
 * - `'skip2'`: `2, 4, 6, ..., 2*N`
 * - `'alphabet'`: localized Bulgarian Cyrillic (`А, Б, В...Я`) or English (`A, B, C...Z`);
 *   for puzzles exceeding alphabet length, appends cycle suffix (`A2`, `B2` / `А2`, `Б2`)
 *   so every dot label remains unique and legible.
 *
 * @param {number} dotNumber 1-based dot index
 * @param {'numbers' | 'skip2' | 'alphabet'} [mode='numbers']
 * @param {'bg' | 'en' | string} [lang='bg']
 * @returns {string}
 */
export function getDotSequenceLabel(dotNumber, mode = 'numbers', lang = 'bg') {
  const safeNum = Number.isInteger(dotNumber) && dotNumber >= 1 ? dotNumber : 1;
  if (mode === 'skip2') {
    return String(safeNum * 2);
  }
  if (mode === 'alphabet') {
    const alphabet = lang === 'en' ? EN_DOT_ALPHABET : BG_DOT_ALPHABET;
    const idx = safeNum - 1;
    if (idx < alphabet.length) {
      return alphabet[idx];
    }
    const cycle = Math.floor(idx / alphabet.length) + 1;
    return `${alphabet[idx % alphabet.length]}${cycle}`;
  }
  return String(safeNum);
}

/**
 * Generate the full array of dot labels for `totalDots` under `mode` and `lang`.
 * @param {number} totalDots
 * @param {'numbers' | 'skip2' | 'alphabet'} [mode='numbers']
 * @param {'bg' | 'en' | string} [lang='bg']
 * @returns {string[]}
 */
export function getDotSequenceLabels(totalDots, mode = 'numbers', lang = 'bg') {
  const count = Number.isInteger(totalDots) && totalDots > 0 ? totalDots : 0;
  return Array.from({ length: count }, (_, idx) => getDotSequenceLabel(idx + 1, mode, lang));
}

/**
 * Compute minimum pairwise Euclidean distance (normalized and 800×600 canvas px)
 * across all dot pairs in a template.
 * @param {typeof CONNECT_DOT_TEMPLATES[number]} template
 * @returns {{ minNormDist: number, minPixelDist: number, pair: [number, number] | null }}
 */
export function getMinimumInterDotDistance(template) {
  if (!template || !Array.isArray(template.dots) || template.dots.length < 2) {
    return { minNormDist: 0, minPixelDist: 0, pair: null };
  }
  let minNormDist = Infinity;
  let minPixelDist = Infinity;
  let pair = null;
  const { dots } = template;
  for (let i = 0; i < dots.length; i += 1) {
    for (let j = i + 1; j < dots.length; j += 1) {
      const dx = dots[i].x - dots[j].x;
      const dy = dots[i].y - dots[j].y;
      const normDist = Math.hypot(dx, dy);
      const pixelDist = Math.hypot(dx * DOTS_CANVAS_W, dy * DOTS_CANVAS_H);
      if (normDist < minNormDist) {
        minNormDist = normDist;
        pair = [dots[i].n, dots[j].n];
      }
      if (pixelDist < minPixelDist) {
        minPixelDist = pixelDist;
      }
    }
  }
  return { minNormDist, minPixelDist, pair };
}

/** Orientation test for 2D segment intersection check. */
function ccw(a, b, c) {
  return (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x);
}

/** Proper segment intersection test for two non-adjacent edges. */
function segmentsIntersect(a, b, c, d) {
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

/**
 * Verify whether any two non-adjacent edges of `template` cross each other.
 * @param {typeof CONNECT_DOT_TEMPLATES[number]} template
 * @returns {boolean}
 */
export function hasSelfIntersectingEdges(template) {
  if (!template || !Array.isArray(template.dots) || template.dots.length < 4) {
    return false;
  }
  const { dots, closed = true } = template;
  const edgeCount = closed ? dots.length : dots.length - 1;
  for (let i = 0; i < edgeCount; i += 1) {
    const a = dots[i];
    const b = dots[(i + 1) % dots.length];
    for (let j = i + 2; j < edgeCount; j += 1) {
      if (closed && i === 0 && j === edgeCount - 1) continue;
      const c = dots[j];
      const d = dots[(j + 1) % dots.length];
      if (segmentsIntersect(a, b, c, d)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Determine whether the next target dot should display a pulsing visual cue
 * according to the active difficulty tier:
 * - `'easy'`: ALWAYS pulses to guide young pre-readers.
 * - `'medium'`: pulses ONLY when manual `hintActive` is on OR after `idleHintMs` (6s) of inactivity.
 * - `'hard'`: NEVER auto-pulses; pulses ONLY when the child explicitly taps the 💡 Hint button.
 *
 * @param {string} tierId
 * @param {ReturnType<typeof createConnectDotsState>} dotState
 * @param {number} nowMs
 * @param {number} lastInteractionMs
 * @returns {boolean}
 */
export function shouldShowTargetPulse(tierId, dotState, nowMs = 0, lastInteractionMs = 0) {
  if (!dotState || dotState.completed) {
    return false;
  }
  if (dotState.hintActive) {
    return true;
  }
  const tier = getTierConfig(tierId);
  if (tier.autoHintMode === 'always') {
    return true;
  }
  if (tier.autoHintMode === 'idle' && typeof tier.idleHintMs === 'number') {
    return nowMs - lastInteractionMs >= tier.idleHintMs;
  }
  return false;
}

/**
 * Render a crisp, 100%-offline inline mini-SVG silhouette thumbnail for a figure
 * template (used inside the Pre-Reader-friendly figure picker).
 * @param {typeof CONNECT_DOT_TEMPLATES[number]} template
 * @returns {string}
 */
export function renderFigureThumbnailSvg(template) {
  if (!template || !Array.isArray(template.dots) || template.dots.length < 3) {
    return '';
  }
  const vw = 64;
  const vh = 48;
  const points = template.dots
    .map((d) => `${(d.x * vw).toFixed(1)},${(d.y * vh).toFixed(1)}`)
    .join(' ');
  const fill = template.fillColor || '#93C5FD';
  const stroke = template.strokeColor || '#1E40AF';
  return (
    `<svg class="dots-thumb-svg" viewBox="0 0 ${vw} ${vh}" width="44" height="33" aria-hidden="true">` +
    `<polygon points="${points}" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `</svg>`
  );
}

/**
 * Validate a Connect-the-Dots template structurally:
 * - Coordinates strictly inside safe canvas margins `[0.06..0.94]` (subset of `[0..1]`)
 * - Sequential 1-based numbering `1..N`
 * - Matches tier dot count range (`6..12` Easy, `14..22` Medium, `24..36` Hard)
 * - No duplicate consecutive points and no overlapping dots (`distance >= 0.055`, pixel distance `>= 40px`)
 * - No self-intersecting silhouette edges
 *
 * @param {typeof CONNECT_DOT_TEMPLATES[number]} template
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateConnectDotsTemplate(template) {
  const errors = [];
  if (!template || typeof template !== 'object' || !Array.isArray(template.dots)) {
    return { valid: false, errors: ['Template must define a dots array.'] };
  }
  const { dots, rangeId, tier, id } = template;
  const resolvedTier = getTierConfig(tier || rangeId);

  if (dots.length < 3) {
    errors.push(`Template ${id} must contain at least 3 dots.`);
  }
  if (resolvedTier.id === 'easy' && (dots.length < 6 || dots.length > 12)) {
    errors.push(`Template ${id} (easy) dot count must be in [6..12], got ${dots.length}.`);
  }
  if (resolvedTier.id === 'medium' && (dots.length < 14 || dots.length > 22)) {
    errors.push(`Template ${id} (medium) dot count must be in [14..22], got ${dots.length}.`);
  }
  if (resolvedTier.id === 'hard' && (dots.length < 24 || dots.length > 36)) {
    errors.push(`Template ${id} (hard) dot count must be in [24..36], got ${dots.length}.`);
  }

  for (let i = 0; i < dots.length; i += 1) {
    const dot = dots[i];
    if (!dot || dot.n !== i + 1) {
      errors.push(`Template ${id} dot at index ${i} must have sequential n=${i + 1}, got ${dot && dot.n}.`);
    }
    if (
      typeof dot.x !== 'number' ||
      !Number.isFinite(dot.x) ||
      dot.x < 0.06 ||
      dot.x > 0.94 ||
      typeof dot.y !== 'number' ||
      !Number.isFinite(dot.y) ||
      dot.y < 0.06 ||
      dot.y > 0.94
    ) {
      errors.push(`Template ${id} dot #${i + 1} has out-of-bounds coordinates [${dot.x}, ${dot.y}].`);
    }
    if (i > 0) {
      const prev = dots[i - 1];
      if (prev.x === dot.x && prev.y === dot.y) {
        errors.push(`Template ${id} has duplicate consecutive points at #${i} and #${i + 1}.`);
      }
    }
    for (let j = i + 1; j < dots.length; j += 1) {
      const other = dots[j];
      const dist = Math.hypot(dot.x - other.x, dot.y - other.y);
      const pxDist = Math.hypot((dot.x - other.x) * DOTS_CANVAS_W, (dot.y - other.y) * DOTS_CANVAS_H);
      if (dist < 0.055 || pxDist < 40) {
        errors.push(
          `Template ${id} dots #${dot.n} and #${other.n} are too close (dist=${dist.toFixed(3)}, px=${pxDist.toFixed(1)}).`,
        );
      }
    }
  }

  if (hasSelfIntersectingEdges(template)) {
    errors.push(`Template ${id} has self-intersecting polygon edges.`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Create a fresh pure state for a Connect-the-Dots template.
 * Starts at `connectedCount = 0` so the child connects `1 -> 2 -> ... -> N`.
 * @param {typeof CONNECT_DOT_TEMPLATES[number]} template
 * @param {{ mode?: 'numbers' | 'skip2' | 'alphabet' }} [options]
 */
export function createConnectDotsState(template, options = {}) {
  const totalDots = template && Array.isArray(template.dots) ? template.dots.length : 0;
  const tier = template ? getTierConfig(template.tier || template.rangeId).id : 'easy';
  const rawMode = options && typeof options.mode === 'string' ? options.mode : 'numbers';
  const mode =
    rawMode === 'skip2' || rawMode === 'alphabet' || rawMode === 'numbers' ? rawMode : 'numbers';
  return {
    templateId: template ? template.id : '',
    tier,
    mode,
    totalDots,
    connectedCount: 0,
    completed: false,
    hintActive: false,
  };
}

/**
 * Return the next required 1-based dot number (`1..N`), or `null` if completed.
 * @param {ReturnType<typeof createConnectDotsState>} state
 * @returns {number | null}
 */
export function getNextExpectedDot(state) {
  if (!state || state.completed || state.connectedCount >= state.totalDots) {
    return null;
  }
  return state.connectedCount + 1;
}

/**
 * Strictly attempt to connect `dotNumber` in sequence.
 * Rejects any out-of-order jump (`dotNumber > expected`), duplicate tap
 * (`dotNumber <= connectedCount`), or invalid number fail-closed.
 *
 * @param {ReturnType<typeof createConnectDotsState>} state
 * @param {number} dotNumber
 * @returns {{
 *   accepted: boolean,
 *   completedNow: boolean,
 *   reason: 'ok' | 'completed' | 'out_of_order' | 'already_connected' | 'already_completed' | 'invalid',
 *   state: ReturnType<typeof createConnectDotsState>
 * }}
 */
export function tryConnectDot(state, dotNumber) {
  if (!state || !Number.isInteger(dotNumber) || dotNumber < 1 || dotNumber > state.totalDots) {
    return { accepted: false, completedNow: false, reason: 'invalid', state };
  }
  if (state.completed) {
    return { accepted: false, completedNow: false, reason: 'already_completed', state };
  }
  const expected = state.connectedCount + 1;
  if (dotNumber < expected) {
    return { accepted: false, completedNow: false, reason: 'already_connected', state };
  }
  if (dotNumber > expected) {
    return { accepted: false, completedNow: false, reason: 'out_of_order', state };
  }

  const nextCount = state.connectedCount + 1;
  const completedNow = nextCount >= state.totalDots;
  return {
    accepted: true,
    completedNow,
    reason: completedNow ? 'completed' : 'ok',
    state: {
      ...state,
      connectedCount: nextCount,
      completed: completedNow,
      hintActive: false,
    },
  };
}

/**
 * Find the nearest dot in `template` within normalized `hitRadius` of `(normX, normY)`.
 * @param {typeof CONNECT_DOT_TEMPLATES[number]} template
 * @param {number} normX
 * @param {number} normY
 * @param {number} [hitRadius=DEFAULT_DOT_HIT_RADIUS]
 * @returns {{ n: number, x: number, y: number } | null}
 */
export function findHitDot(template, normX, normY, hitRadius = DEFAULT_DOT_HIT_RADIUS) {
  if (!template || !Array.isArray(template.dots)) {
    return null;
  }
  let best = null;
  let bestDist = hitRadius;
  for (const dot of template.dots) {
    const dist = Math.hypot(dot.x - normX, dot.y - normY);
    if (dist <= bestDist) {
      bestDist = dist;
      best = dot;
    }
  }
  return best;
}

/** Draw cheerful decorative canvas details inside each completed figure! */
function drawCompletedDetails(ctx, tpl, w, h) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (tpl.id) {
    case 'star':
    case 'heart': {
      // Cute smiling eyes & blush
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0.44 * w, 0.46 * h, 7, 0, Math.PI * 2);
      ctx.arc(0.56 * w, 0.46 * h, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0.5 * w, 0.51 * h, 22, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      break;
    }
    case 'house': {
      // Cozy door and twin windows
      ctx.fillStyle = '#9A3412';
      ctx.fillRect(0.44 * w, 0.62 * h, 0.12 * w, 0.22 * h);
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 3.5;
      ctx.fillRect(0.3 * w, 0.54 * h, 0.1 * w, 0.11 * h);
      ctx.strokeRect(0.3 * w, 0.54 * h, 0.1 * w, 0.11 * h);
      ctx.fillRect(0.6 * w, 0.54 * h, 0.1 * w, 0.11 * h);
      ctx.strokeRect(0.6 * w, 0.54 * h, 0.1 * w, 0.11 * h);
      break;
    }
    case 'boat': {
      // Water ripples under the hull
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0.14 * w, 0.88 * h);
      ctx.quadraticCurveTo(0.32 * w, 0.83 * h, 0.5 * w, 0.88 * h);
      ctx.quadraticCurveTo(0.68 * w, 0.93 * h, 0.86 * w, 0.88 * h);
      ctx.stroke();
      break;
    }
    case 'fish': {
      // Friendly eye, smile & bubbles
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0.3 * w, 0.44 * h, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0.29 * w, 0.44 * h, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0.24 * w, 0.56 * h, 14, 0.1 * Math.PI, 0.75 * Math.PI);
      ctx.stroke();
      break;
    }
    case 'crown': {
      // Sparkling royal gems
      const gems = [
        { x: 0.34, y: 0.64, c: '#EF4444' },
        { x: 0.5, y: 0.56, c: '#3B82F6' },
        { x: 0.66, y: 0.64, c: '#10B981' },
      ];
      for (const g of gems) {
        ctx.fillStyle = g.c;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(g.x * w, g.y * h, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'tulip': {
      // Green stem & twin leaves
      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(0.5 * w, 0.62 * h);
      ctx.lineTo(0.5 * w, 0.88 * h);
      ctx.stroke();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(0.4 * w, 0.76 * h, 36, 14, -0.45, 0, Math.PI * 2);
      ctx.ellipse(0.6 * w, 0.76 * h, 36, 14, 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rocket': {
      // Porthole window
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0.5 * w, 0.44 * h, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'butterfly': {
      // Wing dots and body
      ctx.fillStyle = '#FEF08A';
      for (const [cx, cy, r] of [
        [0.3, 0.34, 20],
        [0.7, 0.34, 20],
        [0.31, 0.68, 15],
        [0.69, 0.68, 15],
      ]) {
        ctx.beginPath();
        ctx.arc(cx * w, cy * h, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#581C87';
      ctx.beginPath();
      ctx.ellipse(0.5 * w, 0.48 * h, 14, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pine_tree': {
      // Colorful ornaments
      const balls = [
        [0.5, 0.28, '#EF4444'],
        [0.44, 0.46, '#FACC15'],
        [0.58, 0.48, '#3B82F6'],
        [0.38, 0.66, '#EC4899'],
        [0.54, 0.65, '#F97316'],
        [0.66, 0.67, '#FACC15'],
      ];
      for (const [bx, by, col] of balls) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx * w, by * h, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'dinosaur': {
      // Friendly dino eye & spots
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0.26 * w, 0.22 * h, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.arc(0.54 * w, 0.56 * h, 14, 0, Math.PI * 2);
      ctx.arc(0.64 * w, 0.59 * h, 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'car': {
      // Windows & round wheels
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3.5;
      ctx.fillRect(0.36 * w, 0.34 * h, 0.24 * w, 0.13 * h);
      ctx.strokeRect(0.36 * w, 0.34 * h, 0.24 * w, 0.13 * h);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0.3 * w, 0.76 * h, 26, 0, Math.PI * 2);
      ctx.arc(0.7 * w, 0.76 * h, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(0.3 * w, 0.76 * h, 11, 0, Math.PI * 2);
      ctx.arc(0.7 * w, 0.76 * h, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cat': {
      // Cute cat eyes, pink nose & whiskers
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0.43 * w, 0.32 * h, 7, 0, Math.PI * 2);
      ctx.arc(0.57 * w, 0.32 * h, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.arc(0.5 * w, 0.38 * h, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0.34 * w, 0.37 * h);
      ctx.lineTo(0.43 * w, 0.38 * h);
      ctx.moveTo(0.34 * w, 0.42 * h);
      ctx.lineTo(0.43 * w, 0.41 * h);
      ctx.moveTo(0.66 * w, 0.37 * h);
      ctx.lineTo(0.57 * w, 0.38 * h);
      ctx.moveTo(0.66 * w, 0.42 * h);
      ctx.lineTo(0.57 * w, 0.41 * h);
      ctx.stroke();
      break;
    }
    case 'owl': {
      // Big bright owl eyes, golden beak & belly feathers
      for (const ex of [0.41, 0.59]) {
        ctx.fillStyle = '#FEF9C3';
        ctx.strokeStyle = '#5B21B6';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ex * w, 0.38 * h, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(ex * w, 0.38 * h, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(0.47 * w, 0.45 * h);
      ctx.lineTo(0.53 * w, 0.45 * h);
      ctx.lineTo(0.5 * w, 0.54 * h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#EDE9FE';
      ctx.beginPath();
      ctx.ellipse(0.5 * w, 0.68 * h, 70, 56, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'airplane': {
      // Cockpit glass & passenger porthole windows
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0.5 * w, 0.25 * h, 18, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const wy of [0.38, 0.48, 0.58, 0.68]) {
        ctx.beginPath();
        ctx.arc(0.5 * w, wy * h, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'whale': {
      // Friendly eye, water spout & belly lines
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0.24 * w, 0.46 * h, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0.23 * w, 0.46 * h, 8, 0, Math.PI * 2);
      ctx.fill();
      // Cheerful water fountain spout
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0.36 * w, 0.2 * h);
      ctx.quadraticCurveTo(0.32 * w, 0.08 * h, 0.24 * w, 0.12 * h);
      ctx.moveTo(0.36 * w, 0.2 * h);
      ctx.quadraticCurveTo(0.4 * w, 0.08 * h, 0.48 * w, 0.12 * h);
      ctx.stroke();
      break;
    }
    case 'train': {
      // Cab window, boiler stripes, wheels & puff of steam
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 4;
      ctx.fillRect(0.62 * w, 0.28 * h, 0.17 * w, 0.18 * h);
      ctx.strokeRect(0.62 * w, 0.28 * h, 0.17 * w, 0.18 * h);
      for (const [wx, r] of [[0.28, 22], [0.5, 24], [0.74, 30]]) {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(wx * w, 0.78 * h, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(wx * w, 0.78 * h, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
      ctx.beginPath();
      ctx.arc(0.24 * w, 0.11 * h, 14, 0, Math.PI * 2);
      ctx.arc(0.31 * w, 0.08 * h, 18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'elephant': {
      // Big floppy ear, friendly eye & tusk
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0.42 * w, 0.42 * h, 56, 76, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0.25 * w, 0.36 * h, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.moveTo(0.22 * w, 0.54 * h);
      ctx.quadraticCurveTo(0.16 * w, 0.6 * h, 0.12 * w, 0.54 * h);
      ctx.lineTo(0.2 * w, 0.49 * h);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'tractor': {
      // Cab window + big rear & front farm wheels
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 4;
      ctx.fillRect(0.58 * w, 0.22 * h, 0.2 * w, 0.2 * h);
      ctx.strokeRect(0.58 * w, 0.22 * h, 0.2 * w, 0.2 * h);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0.72 * w, 0.72 * h, 50, 0, Math.PI * 2);
      ctx.arc(0.26 * w, 0.76 * h, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0.72 * w, 0.72 * h, 22, 0, Math.PI * 2);
      ctx.arc(0.26 * w, 0.76 * h, 13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'helicopter': {
      // Panoramic cockpit bubble & racing stripe
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#9A3412';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0.64 * w, 0.48 * h, 68, 46, 0, -0.4, Math.PI * 0.55);
      ctx.lineTo(0.58 * w, 0.52 * h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'trex': {
      // Bold T-Rex eye, happy teeth & dorsal spots
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0.28 * w, 0.22 * h, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0.27 * w, 0.22 * h, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      for (const tx of [0.16, 0.2, 0.24]) {
        ctx.beginPath();
        ctx.moveTo(tx * w, 0.34 * h);
        ctx.lineTo((tx + 0.015) * w, 0.39 * h);
        ctx.lineTo((tx + 0.03) * w, 0.34 * h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.arc(0.48 * w, 0.56 * h, 14, 0, Math.PI * 2);
      ctx.arc(0.58 * w, 0.58 * h, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'castle': {
      // Arched wooden gate, turret windows & royal banner
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(0.5 * w, 0.76 * h, 44, Math.PI, 0);
      ctx.lineTo(0.555 * w, 0.88 * h);
      ctx.lineTo(0.445 * w, 0.88 * h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      for (const [wx, wy] of [[0.18, 0.48], [0.5, 0.44], [0.82, 0.48]]) {
        ctx.beginPath();
        ctx.arc(wx * w, wy * h, 14, Math.PI, 0);
        ctx.lineTo(wx * w + 14, wy * h + 22);
        ctx.lineTo(wx * w - 14, wy * h + 22);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'robot': {
      // Glowing eyes, digital smile & chest control panel
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0.43 * w, 0.3 * h, 11, 0, Math.PI * 2);
      ctx.arc(0.57 * w, 0.3 * h, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0.4 * w, 0.5 * h, 0.2 * w, 0.14 * h);
      for (const [bx, col] of [[0.44, '#EF4444'], [0.5, '#FACC15'], [0.56, '#22C55E']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx * w, 0.57 * h, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'octopus': {
      // Cheerful big eyes, smile & tentacle polka dots
      for (const ex of [0.43, 0.57]) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex * w, 0.31 * h, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(ex * w, 0.31 * h, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#9D174D';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0.5 * w, 0.37 * h, 20, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = '#FCE7F3';
      for (const [sx, sy] of [[0.2, 0.58], [0.28, 0.78], [0.5, 0.82], [0.72, 0.78], [0.8, 0.58]]) {
        ctx.beginPath();
        ctx.arc(sx * w, sy * h, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

/** Deterministic sparkle positions around the canvas perimeter for reveal celebration. */
const REVEAL_SPARKLES = Object.freeze([
  { x: 0.12, y: 0.16, color: '#FACC15', phase: 0.0, size: 16 },
  { x: 0.88, y: 0.18, color: '#F472B6', phase: 1.1, size: 18 },
  { x: 0.1, y: 0.82, color: '#38BDF8', phase: 2.2, size: 15 },
  { x: 0.9, y: 0.84, color: '#A78BFA', phase: 3.3, size: 17 },
  { x: 0.5, y: 0.07, color: '#FB923C', phase: 4.1, size: 14 },
  { x: 0.84, y: 0.48, color: '#34D399', phase: 5.0, size: 14 },
  { x: 0.16, y: 0.48, color: '#FDE047', phase: 2.7, size: 14 },
]);

/** Draw subtle 4-point twinkling sparkles around a completed silhouette. */
function drawRevealSparkles(ctx, w, h, nowMs, revealProgress, reducedMotion) {
  if (revealProgress < 0.35) return;
  ctx.save();
  const baseAlpha = Math.min(1, (revealProgress - 0.35) / 0.65);
  for (const sp of REVEAL_SPARKLES) {
    const twinkle = reducedMotion
      ? 0.85
      : 0.45 + 0.55 * Math.sin(nowMs / 280 + sp.phase);
    const r = sp.size * (0.7 + 0.35 * twinkle);
    const cx = sp.x * w;
    const cy = sp.y * h;
    ctx.save();
    ctx.globalAlpha = baseAlpha * twinkle;
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.2, cy - r * 0.2, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.2, cy + r * 0.2, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.2, cy + r * 0.2, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.2, cx, cy - r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Mount the Connect-the-Dots Challenge Stylus Studio into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountConnectDots(container) {
  let tierId = 'easy';
  let sequenceMode = 'numbers';
  let templateIndex = 0;
  let dotState = null;
  let activeFillColor = null;
  let coloringMode = false;
  let activeCrayonColor = resolveSafePaletteHex(COLORING_SWATCHES[0], {
    tracingOnly: true,
    fallbackHex: COLORING_SWATCHES[0],
  });
  /** @type {Array<{ color: string, width: number, points: Array<{ x: number, y: number }> }>} */
  let userDoodleStrokes = [];
  let revealProgress = 0; // 0..1 animated fill reveal on completion
  let revealStartMs = 0;
  let lastInteractionMs = performance.now();
  let animRafId = null;
  const pointerGuard = createPointerGuard();
  let dragCursorNorm = null;
  let wrongFlashUntilMs = 0;
  let mounted = true;

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const getActiveTier = () => getTierConfig(tierId);

  const getActiveMode = () => (getActiveTier().allowSequenceModes ? sequenceMode : 'numbers');

  const getCurrentTemplate = () => {
    const list = getTemplatesByTier(tierId);
    const safeIdx = ((templateIndex % list.length) + list.length) % list.length;
    return list[safeIdx];
  };

  const stopAnimLoop = () => {
    if (animRafId !== null) {
      cancelAnimationFrame(animRafId);
      animRafId = null;
    }
  };

  const resetCurrentTemplate = () => {
    const tpl = getCurrentTemplate();
    dotState = createConnectDotsState(tpl, { mode: getActiveMode() });
    activeFillColor = tpl.fillColor;
    coloringMode = false;
    userDoodleStrokes = [];
    revealProgress = 0;
    revealStartMs = 0;
    lastInteractionMs = performance.now();
    pointerGuard.reset();
    dragCursorNorm = null;
    wrongFlashUntilMs = 0;
  };

  const drawCanvas = (canvas, nowMs) => {
    if (!canvas || !dotState) return;
    const tpl = getCurrentTemplate();
    const activeTier = getActiveTier();
    const activeMode = getActiveMode();
    const lang = getLang();
    const reduced = prefersReducedMotion();
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const targetW = Math.round(DOTS_CANVAS_W * dpr);
    const targetH = Math.round(DOTS_CANVAS_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    const w = DOTS_CANVAS_W;
    const h = DOTS_CANVAS_H;

    // Clean warm paper background with subtle dot grid
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#E2E8F0';
    for (let gx = 40; gx < w; gx += 40) {
      for (let gy = 40; gy < h; gy += 40) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Update smooth color fill reveal progress
    if (dotState.completed) {
      if (reduced) {
        revealProgress = 1;
      } else if (revealProgress < 1 && revealStartMs > 0) {
        revealProgress = Math.min(1, (nowMs - revealStartMs) / 650);
      }
    }

    // 1. Completed colorful silhouette fill + decorative details + sparkles
    if (dotState.completed && tpl.dots.length >= 3) {
      ctx.save();
      ctx.globalAlpha = 0.9 * revealProgress;
      ctx.fillStyle = activeFillColor || tpl.fillColor;
      ctx.beginPath();
      ctx.moveTo(tpl.dots[0].x * w, tpl.dots[0].y * h);
      for (let i = 1; i < tpl.dots.length; i += 1) {
        ctx.lineTo(tpl.dots[i].x * w, tpl.dots[i].y * h);
      }
      if (tpl.closed) {
        ctx.closePath();
      }
      ctx.fill();
      ctx.restore();

      if (revealProgress >= 0.45) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (revealProgress - 0.45) / 0.55);
        drawCompletedDetails(ctx, tpl, w, h);
        ctx.restore();
      }

      if (!coloringMode) {
        drawRevealSparkles(ctx, w, h, nowMs, revealProgress, reduced);
      }
    }

    // 2. User freehand crayon doodles when in "Color It!" mode
    if (userDoodleStrokes.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const stroke of userDoodleStrokes) {
        if (stroke.points.length === 0) continue;
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        if (stroke.points.length === 1) {
          ctx.beginPath();
          ctx.arc(stroke.points[0].x * w, stroke.points[0].y * h, stroke.width / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(stroke.points[0].x * w, stroke.points[0].y * h);
          for (let i = 1; i < stroke.points.length; i += 1) {
            ctx.lineTo(stroke.points[i].x * w, stroke.points[i].y * h);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. Connected clean lines between dots 1 .. connectedCount
    if (dotState.connectedCount >= 2) {
      ctx.save();
      ctx.strokeStyle = dotState.completed ? tpl.strokeColor : '#4F46E5';
      ctx.lineWidth = dotState.completed ? 7 : tpl.dots.length >= 24 ? 5 : 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(tpl.dots[0].x * w, tpl.dots[0].y * h);
      for (let i = 1; i < dotState.connectedCount; i += 1) {
        ctx.lineTo(tpl.dots[i].x * w, tpl.dots[i].y * h);
      }
      if (dotState.completed && tpl.closed) {
        ctx.closePath();
      }
      ctx.stroke();
      ctx.restore();
    }

    // 4. Hint dotted guide line from last connected dot to next expected dot
    const expectedNum = getNextExpectedDot(dotState);
    if (!dotState.completed && expectedNum !== null && dotState.hintActive && dotState.connectedCount >= 1) {
      const prevDot = tpl.dots[dotState.connectedCount - 1];
      const nextDot = tpl.dots[expectedNum - 1];
      ctx.save();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 5;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(prevDot.x * w, prevDot.y * h);
      ctx.lineTo(nextDot.x * w, nextDot.y * h);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Live stylus/finger preview line while dragging toward next dot
    if (!dotState.completed && dragCursorNorm && dotState.connectedCount >= 1) {
      const anchorDot = tpl.dots[dotState.connectedCount - 1];
      ctx.save();
      ctx.strokeStyle = 'rgba(79, 70, 229, 0.55)';
      ctx.lineWidth = 5;
      ctx.setLineDash([8, 8]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(anchorDot.x * w, anchorDot.y * h);
      ctx.lineTo(dragCursorNorm.x * w, dragCursorNorm.y * h);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Numbered / sequenced high-contrast dots (hidden cleanly during Coloring Mode)
    if (!coloringMode) {
      const pulse = reduced ? 0.5 : (Math.sin(nowMs / 240) + 1) / 2;
      const isWrongFlash = nowMs < wrongFlashUntilMs;
      const showGuideOnTarget = shouldShowTargetPulse(
        activeTier.id,
        dotState,
        nowMs,
        lastInteractionMs,
      );
      const isDense = tpl.dots.length >= 24;
      const baseRadius = isDense ? 15 : 17;
      const targetRadius = isDense ? 18 : 21;
      const completedRadius = isDense ? 9 : 12;

      for (const dot of tpl.dots) {
        const px = dot.x * w;
        const py = dot.y * h;
        const isConnected = dot.n <= dotState.connectedCount;
        const isTarget = dot.n === expectedNum;
        const highlightTarget = isTarget && !dotState.completed && showGuideOnTarget;

        if (highlightTarget) {
          // Gentle halo ring on the next target dot (only when active tier allows or Hint active)
          const haloBase = dotState.hintActive ? (isDense ? 28 : 34) : isDense ? 22 : 26;
          const haloRadius = haloBase + pulse * 7;
          ctx.save();
          ctx.fillStyle = isWrongFlash
            ? 'rgba(245, 158, 11, 0.45)'
            : dotState.hintActive
              ? 'rgba(250, 204, 21, 0.55)'
              : 'rgba(79, 70, 229, 0.25)';
          ctx.beginPath();
          ctx.arc(px, py, haloRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        const radius = highlightTarget
          ? targetRadius
          : dotState.completed
            ? completedRadius
            : baseRadius;
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        if (dotState.completed) {
          ctx.fillStyle = tpl.strokeColor;
          ctx.fill();
        } else if (isConnected) {
          ctx.fillStyle = '#16A34A';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.stroke();
        } else if (highlightTarget) {
          ctx.fillStyle = dotState.hintActive ? '#F59E0B' : '#4F46E5';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = isDense ? 2.5 : 3;
          ctx.stroke();
        }

        if (!dotState.completed) {
          const dotLabel = getDotSequenceLabel(dot.n, activeMode, lang);
          const fontSize =
            highlightTarget
              ? isDense
                ? 14
                : 18
              : isDense
                ? dotLabel.length >= 2
                  ? 12
                  : 13.5
                : 15;
          ctx.fillStyle = isConnected || highlightTarget ? '#FFFFFF' : '#0F172A';
          ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(dotLabel, px, py + 1);
        }
        ctx.restore();
      }
    }

    ctx.restore();
  };

  const ensureAnimLoop = () => {
    stopAnimLoop();
    const tick = (nowMs) => {
      if (!mounted) return;
      const canvas = container.querySelector('#connect-dots-canvas');
      if (canvas) {
        drawCanvas(canvas, nowMs);
      }
      const activeTier = getActiveTier();
      // Keep RAF running for gentle target pulse, Medium idle timer, or active sparkle/fill reveal
      const needAnim =
        !prefersReducedMotion() &&
        dotState &&
        (!dotState.completed
          ? activeTier.autoHintMode !== 'manual' || dotState.hintActive
          : !coloringMode);
      if (needAnim) {
        animRafId = requestAnimationFrame(tick);
      } else {
        animRafId = null;
      }
    };
    animRafId = requestAnimationFrame(tick);
  };

  const handleDotAttempt = (dotNumber) => {
    const tpl = getCurrentTemplate();
    const activeMode = getActiveMode();
    const lang = getLang();
    const res = tryConnectDot(dotState, dotNumber);

    if (!res.accepted) {
      if (res.reason === 'out_of_order') {
        wrongFlashUntilMs = performance.now() + 750;
        playGentleError();
        const canvas = container.querySelector('#connect-dots-canvas');
        if (canvas) drawCanvas(canvas, performance.now());
      }
      return;
    }

    dotState = res.state;
    lastInteractionMs = performance.now();

    if (res.completedNow) {
      revealProgress = prefersReducedMotion() ? 1 : 0.02;
      revealStartMs = performance.now();
      dragCursorNorm = null;
      pointerGuard.releaseActivePointer();
      playCelebrate();
      awardActivityStar('connect_dots', 1);
      // Announce the revealed figure name!
      void speakKey(tpl.audioKey, t(tpl.audioKey), lang);
      render();
      return;
    }

    playSuccess();
    // Speak numbers 1..20 using existing offline neural MP3 clips (zero missing-key warnings)
    const numericVal = activeMode === 'skip2' ? dotNumber * 2 : dotNumber;
    if ((activeMode === 'numbers' || activeMode === 'skip2') && numericVal >= 1 && numericVal <= 20) {
      const numKey = `learn.counting.numbers.${numericVal}`;
      void speakKey(numKey, String(numericVal), lang);
    }

    // Update progress chip without tearing down active pointer capture mid-drag
    const progEl = container.querySelector('#connect-dots-progress');
    if (progEl) {
      progEl.textContent = `${dotState.connectedCount}/${dotState.totalDots}`;
    }
    const nextEl = container.querySelector('#connect-dots-next');
    const nextNum = getNextExpectedDot(dotState);
    if (nextEl && nextNum !== null) {
      const nextLabel = getDotSequenceLabel(nextNum, activeMode, lang);
      nextEl.textContent = t('create.connectDots.nextDot', { num: nextLabel });
    }
    const canvas = container.querySelector('#connect-dots-canvas');
    if (canvas) drawCanvas(canvas, performance.now());
  };

  const wireCanvas = () => {
    const canvas = container.querySelector('#connect-dots-canvas');
    if (!canvas) return;
    canvas.style.touchAction = 'none';
    const tpl = getCurrentTemplate();
    const hitRadius = getActiveTier().hitRadius;

    const toNormPoint = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
      };
    };

    const onPenHover = (event) => {
      pointerGuard.notePenActivity(event);
    };
    canvas.addEventListener('pointerenter', onPenHover);
    canvas.addEventListener('pointerover', onPenHover);

    canvas.addEventListener('pointerdown', (event) => {
      if (!pointerGuard.handlePointerDown(event)) return;
      event.preventDefault();
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (error) {
        console.warn('[KidNet ConnectDots] setPointerCapture skipped:', error);
      }

      const pt = toNormPoint(event);

      if (coloringMode && dotState.completed) {
        const pressure =
          event.pointerType === 'pen' && typeof event.pressure === 'number' && event.pressure > 0
            ? event.pressure
            : 0.5;
        userDoodleStrokes.push({
          color: activeCrayonColor,
          width: Math.max(8, 16 * (0.65 + pressure * 0.9)),
          points: [pt],
        });
        drawCanvas(canvas, performance.now());
        return;
      }

      if (dotState.completed) {
        pointerGuard.releaseActivePointer();
        return;
      }

      dragCursorNorm = pt;
      const hit = findHitDot(tpl, pt.x, pt.y, hitRadius);
      if (hit) {
        handleDotAttempt(hit.n);
      }
      drawCanvas(canvas, performance.now());
    });

    canvas.addEventListener('pointermove', (event) => {
      if (!pointerGuard.handlePointerMove(event)) return;
      event.preventDefault();
      const pt = toNormPoint(event);

      if (coloringMode && dotState.completed) {
        const currentStroke = userDoodleStrokes[userDoodleStrokes.length - 1];
        if (currentStroke) {
          currentStroke.points.push(pt);
          drawCanvas(canvas, performance.now());
        }
        return;
      }

      if (dotState.completed) return;

      dragCursorNorm = pt;
      const hit = findHitDot(tpl, pt.x, pt.y, hitRadius);
      if (hit) {
        const expected = getNextExpectedDot(dotState);
        if (hit.n === expected) {
          handleDotAttempt(hit.n);
        }
      }
      drawCanvas(canvas, performance.now());
    });

    const endPointer = (event) => {
      if (!pointerGuard.handlePointerUp(event)) return;
      dragCursorNorm = null;
      drawCanvas(canvas, performance.now());
    };

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
  };

  const render = () => {
    if (!mounted || !dotState) return;
    stopAnimLoop();

    const activeTier = getActiveTier();
    const activeMode = getActiveMode();
    const lang = getLang();
    const templates = getTemplatesByTier(tierId);
    const tpl = getCurrentTemplate();
    const nextNum = getNextExpectedDot(dotState);
    const nextLabel = nextNum !== null ? getDotSequenceLabel(nextNum, activeMode, lang) : '';

    const tiersHtml = CONNECT_DOT_TIERS.map(
      (tier) => `
        <button
          type="button"
          class="tier-btn dots-tier-btn ${tier.id === tierId ? 'active' : ''}"
          data-dots-tier="${tier.id}"
          aria-pressed="${tier.id === tierId ? 'true' : 'false'}"
          aria-label="${t(tier.labelKey)}"
        >
          <span class="dots-tier-stars" aria-hidden="true">${tier.stars}</span>
          <span class="dots-tier-label">${t(tier.labelKey)}</span>
        </button>`,
    ).join('');

    const modesHtml = activeTier.allowSequenceModes
      ? `
        <div class="tool-group dots-mode-bar" role="group" aria-label="${t('create.connectDots.chooseMode')}">
          ${CONNECT_DOT_SEQUENCE_MODES.map((m) => {
            const badge = getSequenceModeBadge(m.id, lang);
            const active = m.id === sequenceMode;
            return `
              <button
                type="button"
                class="pill-btn dots-mode-btn ${active ? 'active' : ''}"
                data-dots-mode="${m.id}"
                aria-pressed="${active ? 'true' : 'false'}"
                aria-label="${t(m.labelKey)}"
              >
                <span class="dots-mode-badge">${badge}</span>
              </button>`;
          }).join('')}
        </div>`
      : '';

    const pillsHtml = templates
      .map(
        (item, idx) => `
          <button
            type="button"
            class="tracing-item-pill dots-figure-pill ${item.id === tpl.id ? 'active' : ''}"
            data-dots-idx="${idx}"
            aria-pressed="${item.id === tpl.id ? 'true' : 'false'}"
            aria-label="${t(item.labelKey)} (${item.dots.length})"
          >
            ${renderFigureThumbnailSvg(item)}
            <span class="dots-figure-pill-icon" aria-hidden="true">${item.icon}</span>
            <span class="dots-figure-pill-name">${t(item.labelKey)}</span>
            <span class="dots-figure-pill-count" aria-hidden="true">${item.dots.length}</span>
          </button>`,
      )
      .join('');

    const dotsSwatchesHtml = renderPaletteSwatchesHtml(TRACING_COLOR_PALETTE, {
      selectedHex: activeCrayonColor,
      dataAttr: 'data-dots-color',
      lang,
    });

    const coloringBarHtml =
      dotState.completed && coloringMode
        ? `
          <div class="dots-color-bar" role="group" aria-label="${t('create.connectDots.colorPalette')}">
            <span class="dots-color-label">${t('create.connectDots.pickFillColor')}:</span>
            <div class="dots-color-swatches">
              ${dotsSwatchesHtml}
            </div>
            <button type="button" id="btn-dots-apply-fill" class="pill-btn accent-btn">${t('create.connectDots.fillShapeBtn')}</button>
          </div>`
        : '';

    const winBannerHtml = dotState.completed
      ? `
        <div class="tracing-win-banner dots-win-banner" role="status" aria-live="polite">
          <div class="dots-win-text">
            <span aria-hidden="true">${tpl.icon}</span>
            <strong>${t(tpl.audioKey)}</strong>
          </div>
          <div class="tool-group">
            <button type="button" id="btn-dots-color-toggle" class="pill-btn accent-btn">
              🎨 ${t('create.connectDots.colorBtn')}
            </button>
            <button type="button" id="btn-dots-next" class="pill-btn primary-btn">
              ${t('create.connectDots.nextFigure')} →
            </button>
          </div>
        </div>`
      : '';

    container.innerHTML = `
      <div class="connect-dots-panel">
        <div class="game-controls dots-selector-bar">
          <div class="tool-group dots-tier-group" role="group" aria-label="${t('create.connectDots.chooseRange')}">
            ${tiersHtml}
          </div>
          ${modesHtml}
          <div class="tool-group dots-action-group">
            <span id="connect-dots-progress" class="timer-chip">${dotState.connectedCount}/${dotState.totalDots}</span>
            <button
              type="button"
              id="btn-dots-hint"
              class="pill-btn accent-btn dots-action-btn"
              aria-label="${t('create.connectDots.hintBtn')}"
              ${dotState.completed ? 'disabled' : ''}
            >
              <span aria-hidden="true">💡</span>
              <span class="dots-btn-label">${t('create.connectDots.hintBtn')}</span>
            </button>
            <button
              type="button"
              id="btn-dots-restart"
              class="pill-btn secondary-btn dots-action-btn"
              aria-label="${t('create.connectDots.restartBtn')}"
            >
              <span aria-hidden="true">🔄</span>
              <span class="dots-btn-label">${t('create.connectDots.restartBtn')}</span>
            </button>
          </div>
        </div>

        <div class="tracing-items-strip dots-figure-picker" role="group" aria-label="${t('create.connectDots.chooseFigure')}">
          ${pillsHtml}
        </div>

        <div class="dots-status-bar">
          <span class="dots-figure-title">${tpl.icon} ${dotState.completed ? t(tpl.labelKey) : t('create.connectDots.mysteryFigure')}</span>
          <span id="connect-dots-next" class="dots-next-badge">
            ${nextNum !== null ? t('create.connectDots.nextDot', { num: nextLabel }) : `✨ ${t(tpl.labelKey)}`}
          </span>
        </div>

        ${winBannerHtml}
        ${coloringBarHtml}

        <div class="tracing-canvas-wrap connect-dots-canvas-wrap">
          <canvas
            id="connect-dots-canvas"
            class="tracing-canvas connect-dots-canvas"
            width="${DOTS_CANVAS_W}"
            height="${DOTS_CANVAS_H}"
            aria-label="${t('create.connectDots.canvasLabel')}"
          ></canvas>
        </div>

        <p class="dots-hint-caption">${t('create.connectDots.controlsHint')}</p>
      </div>
    `;

    wireCanvas();
    ensureAnimLoop();

    container.querySelectorAll('[data-dots-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTier = btn.getAttribute('data-dots-tier');
        if (!nextTier || nextTier === tierId) return;
        playPop();
        stopSpeech();
        tierId = nextTier;
        if (!getTierConfig(tierId).allowSequenceModes) {
          sequenceMode = 'numbers';
        }
        templateIndex = 0;
        resetCurrentTemplate();
        render();
      });
    });

    container.querySelectorAll('[data-dots-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-dots-mode');
        if (!nextMode || nextMode === sequenceMode) return;
        playPop();
        stopSpeech();
        sequenceMode = nextMode;
        resetCurrentTemplate();
        render();
      });
    });

    container.querySelectorAll('[data-dots-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-dots-idx'));
        if (idx === templateIndex) return;
        playPop();
        stopSpeech();
        templateIndex = idx;
        resetCurrentTemplate();
        render();
      });
    });

    container.querySelector('#btn-dots-hint')?.addEventListener('click', () => {
      if (!dotState || dotState.completed) return;
      playPop();
      dotState = { ...dotState, hintActive: true };
      void speakKey('create.connectDots.hintSpoken', t('create.connectDots.hintSpoken'), getLang());
      const canvas = container.querySelector('#connect-dots-canvas');
      if (canvas) drawCanvas(canvas, performance.now());
      ensureAnimLoop();
    });

    container.querySelector('#btn-dots-restart')?.addEventListener('click', () => {
      playPop();
      stopSpeech();
      resetCurrentTemplate();
      render();
    });

    container.querySelector('#btn-dots-color-toggle')?.addEventListener('click', () => {
      playPop();
      coloringMode = !coloringMode;
      render();
    });

    container.querySelectorAll('[data-dots-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCrayonColor = resolveSafePaletteHex(btn.getAttribute('data-dots-color'), {
          tracingOnly: true,
          fallbackHex: COLORING_SWATCHES[0],
        });
        syncPaletteSwatchSelection(container, 'data-dots-color', activeCrayonColor, true);
        const curLang = getLang();
        const colorAudio = getColorAudioSpec(activeCrayonColor, curLang);
        if (colorAudio) {
          void announceColorSwatch(colorAudio.audioKey, colorAudio.label, curLang);
        } else {
          playPop();
        }
      });
    });

    container.querySelector('#btn-dots-apply-fill')?.addEventListener('click', () => {
      playSuccess();
      activeFillColor = activeCrayonColor;
      const canvas = container.querySelector('#connect-dots-canvas');
      if (canvas) drawCanvas(canvas, performance.now());
    });

    container.querySelector('#btn-dots-next')?.addEventListener('click', () => {
      playPop();
      stopSpeech();
      templateIndex = (templateIndex + 1) % templates.length;
      resetCurrentTemplate();
      render();
    });
  };

  resetCurrentTemplate();
  render();
  void speakKey('create.connectDots.prompt', t('create.connectDots.prompt'), getLang());

  return () => {
    mounted = false;
    stopAnimLoop();
    stopSpeech();
  };
}
