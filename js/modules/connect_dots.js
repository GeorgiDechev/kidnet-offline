/**
 * Offline KidNet — Create Sub-module: Connect-the-Dots 1–20 with Stylus (PR #9).
 *
 * Interactive HTML5 `<canvas>` + Pointer Events studio designed for Lenovo Tab
 * Pen Pro stylus, touch finger, and mouse (`touch-action: none`, crisp DPR
 * scaling, palm-safe active pointer tracking).
 *
 * Features:
 * - 12 clean vector figure templates split across 2 preschool ranges:
 *   - Easy (`1–10`): Star, House, Boat, Heart, Fish, Crown (6 figures).
 *   - Medium (`1–20`): Rocket, Butterfly, Pine Tree, Dinosaur, Car, Cat (6 figures).
 * - High-contrast numbered dots with gentle pulse on the active target dot
 *   (respecting `prefers-reduced-motion`).
 * - Dual accessible input: smooth stylus/finger drag from dot to dot OR direct
 *   tap on the next sequential number, with strict out-of-order rejection.
 * - Speaks every connected number on BG/EN (reusing `learn.counting.numbers.1..10`
 *   and incremental `11..20` MP3 clips).
 * - Upon connecting the final dot: closes the silhouette, reveals a colorful
 *   animated fill + vector details, pronounces the figure's name, awards a
 *   Sticker Album star, and offers "Color It!" (inline crayon/fill coloring)
 *   or "Next Shape".
 * - Pure exported data & helpers (`CONNECT_DOT_RANGES`, `CONNECT_DOT_TEMPLATES`,
 *   `getTemplatesByRange`, `validateConnectDotsTemplate`, `createConnectDotsState`,
 *   `getNextExpectedDot`, `tryConnectDot`, `findHitDot`) for Node unit tests.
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

/** Two selectable number ranges: Easy 1–10 and Medium 1–20. */
export const CONNECT_DOT_RANGES = [
  { id: 'easy_10', min: 1, max: 10, labelKey: 'create.connectDots.ranges.easy_10' },
  { id: 'medium_20', min: 1, max: 20, labelKey: 'create.connectDots.ranges.medium_20' },
];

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
 * 12 curated, cleanly spaced vector templates (6 in `1–10`, 6 in `1–20`).
 * Every coordinate lies strictly inside `[0.08..0.92]` so dot badges never clip.
 */
export const CONNECT_DOT_TEMPLATES = [
  // ---- Easy 1–10 (6 figures) ----
  {
    id: 'star',
    rangeId: 'easy_10',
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
    rangeId: 'easy_10',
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
    rangeId: 'easy_10',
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
    rangeId: 'easy_10',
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
    rangeId: 'easy_10',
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
    rangeId: 'easy_10',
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

  // ---- Medium 1–20 (6 figures) ----
  {
    id: 'rocket',
    rangeId: 'medium_20',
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
    rangeId: 'medium_20',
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
    rangeId: 'medium_20',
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
    rangeId: 'medium_20',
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
    rangeId: 'medium_20',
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
    rangeId: 'medium_20',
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
];

/**
 * Return all Connect-the-Dots templates for `rangeId` (`'easy_10'` or `'medium_20'`).
 * @param {string} rangeId
 */
export function getTemplatesByRange(rangeId) {
  const filtered = CONNECT_DOT_TEMPLATES.filter((tpl) => tpl.rangeId === rangeId);
  return filtered.length > 0 ? filtered : CONNECT_DOT_TEMPLATES.filter((tpl) => tpl.rangeId === 'easy_10');
}

/**
 * Validate a Connect-the-Dots template structurally:
 * - Coordinates strictly inside `[0..1]`
 * - Sequential 1-based numbering `1..N`
 * - Matches range limit (`<= 10` for `easy_10`, `11..20` for `medium_20`)
 * - No overlapping dots (`distance >= 0.04`)
 *
 * @param {typeof CONNECT_DOT_TEMPLATES[number]} template
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateConnectDotsTemplate(template) {
  const errors = [];
  if (!template || typeof template !== 'object' || !Array.isArray(template.dots)) {
    return { valid: false, errors: ['Template must define a dots array.'] };
  }
  const { dots, rangeId, id } = template;
  if (dots.length < 3) {
    errors.push(`Template ${id} must contain at least 3 dots.`);
  }
  if (rangeId === 'easy_10' && (dots.length < 5 || dots.length > 10)) {
    errors.push(`Template ${id} (easy_10) dot count must be in [5..10], got ${dots.length}.`);
  }
  if (rangeId === 'medium_20' && (dots.length < 11 || dots.length > 20)) {
    errors.push(`Template ${id} (medium_20) dot count must be in [11..20], got ${dots.length}.`);
  }

  for (let i = 0; i < dots.length; i += 1) {
    const dot = dots[i];
    if (!dot || dot.n !== i + 1) {
      errors.push(`Template ${id} dot at index ${i} must have sequential n=${i + 1}, got ${dot && dot.n}.`);
    }
    if (
      typeof dot.x !== 'number' ||
      !Number.isFinite(dot.x) ||
      dot.x < 0 ||
      dot.x > 1 ||
      typeof dot.y !== 'number' ||
      !Number.isFinite(dot.y) ||
      dot.y < 0 ||
      dot.y > 1
    ) {
      errors.push(`Template ${id} dot #${i + 1} has out-of-bounds coordinates [${dot.x}, ${dot.y}].`);
    }
    for (let j = i + 1; j < dots.length; j += 1) {
      const other = dots[j];
      const dist = Math.hypot(dot.x - other.x, dot.y - other.y);
      if (dist < 0.04) {
        errors.push(`Template ${id} dots #${dot.n} and #${other.n} overlap (dist=${dist.toFixed(3)}).`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Create a fresh pure state for a Connect-the-Dots template.
 * Starts at `connectedCount = 0` so the child connects `1 -> 2 -> ... -> N`.
 * @param {typeof CONNECT_DOT_TEMPLATES[number]} template
 */
export function createConnectDotsState(template) {
  const totalDots = template && Array.isArray(template.dots) ? template.dots.length : 0;
  return {
    templateId: template ? template.id : '',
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
    default:
      break;
  }

  ctx.restore();
}

/**
 * Mount the Connect-the-Dots 1–20 Stylus Studio into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountConnectDots(container) {
  let rangeId = 'easy_10';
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
  let animRafId = null;
  const pointerGuard = createPointerGuard();
  let dragCursorNorm = null;
  let wrongFlashUntilMs = 0;
  let mounted = true;

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const getCurrentTemplate = () => {
    const list = getTemplatesByRange(rangeId);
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
    dotState = createConnectDotsState(tpl);
    activeFillColor = tpl.fillColor;
    coloringMode = false;
    userDoodleStrokes = [];
    revealProgress = 0;
    revealStartMs = 0;
    pointerGuard.reset();
    dragCursorNorm = null;
    wrongFlashUntilMs = 0;
  };

  const drawCanvas = (canvas, nowMs) => {
    if (!canvas || !dotState) return;
    const tpl = getCurrentTemplate();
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
      if (prefersReducedMotion()) {
        revealProgress = 1;
      } else if (revealProgress < 1 && revealStartMs > 0) {
        revealProgress = Math.min(1, (nowMs - revealStartMs) / 650);
      }
    }

    // 1. Completed colorful silhouette fill + decorative details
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
      ctx.lineWidth = dotState.completed ? 7 : 6;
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

    // 6. Numbered high-contrast dots (hidden cleanly during Coloring Mode)
    if (!coloringMode) {
      const pulse = prefersReducedMotion() ? 0.5 : (Math.sin(nowMs / 240) + 1) / 2;
      const isWrongFlash = nowMs < wrongFlashUntilMs;

      for (const dot of tpl.dots) {
        const px = dot.x * w;
        const py = dot.y * h;
        const isConnected = dot.n <= dotState.connectedCount;
        const isTarget = dot.n === expectedNum;

        if (isTarget && !dotState.completed) {
          // Gentle halo ring on the next target number (extra bright when Hint active)
          const haloRadius = (dotState.hintActive ? 34 : 26) + pulse * 8;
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

        const radius = isTarget && !dotState.completed ? 21 : dotState.completed ? 12 : 17;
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
        } else if (isTarget) {
          ctx.fillStyle = dotState.hintActive ? '#F59E0B' : '#4F46E5';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        if (!dotState.completed) {
          ctx.fillStyle = isConnected || isTarget ? '#FFFFFF' : '#0F172A';
          ctx.font = `900 ${isTarget ? 18 : 15}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(dot.n), px, py + 1);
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
      // Keep RAF running for gentle target pulse or active fill reveal animation
      const needAnim =
        !prefersReducedMotion() &&
        dotState &&
        (!dotState.completed || revealProgress < 1);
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
    const numKey = `learn.counting.numbers.${dotNumber}`;

    if (res.completedNow) {
      revealProgress = prefersReducedMotion() ? 1 : 0.02;
      revealStartMs = performance.now();
      dragCursorNorm = null;
      pointerGuard.releaseActivePointer();
      playCelebrate();
      awardActivityStar('connect_dots', 1);
      // Announce the revealed figure name!
      void speakKey(tpl.audioKey, t(tpl.audioKey), getLang());
      render();
      return;
    }

    playSuccess();
    void speakKey(numKey, String(dotNumber), getLang());
    // Update progress chip without tearing down active pointer capture mid-drag
    const progEl = container.querySelector('#connect-dots-progress');
    if (progEl) {
      progEl.textContent = `${dotState.connectedCount}/${dotState.totalDots}`;
    }
    const nextEl = container.querySelector('#connect-dots-next');
    const nextNum = getNextExpectedDot(dotState);
    if (nextEl && nextNum !== null) {
      nextEl.textContent = t('create.connectDots.nextDot', { num: nextNum });
    }
    const canvas = container.querySelector('#connect-dots-canvas');
    if (canvas) drawCanvas(canvas, performance.now());
  };

  const wireCanvas = () => {
    const canvas = container.querySelector('#connect-dots-canvas');
    if (!canvas) return;
    canvas.style.touchAction = 'none';
    const tpl = getCurrentTemplate();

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
      const hit = findHitDot(tpl, pt.x, pt.y, DEFAULT_DOT_HIT_RADIUS);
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
      const hit = findHitDot(tpl, pt.x, pt.y, DEFAULT_DOT_HIT_RADIUS);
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

    const templates = getTemplatesByRange(rangeId);
    const tpl = getCurrentTemplate();
    const nextNum = getNextExpectedDot(dotState);

    const rangesHtml = CONNECT_DOT_RANGES.map(
      (r) => `
        <button
          type="button"
          class="tier-btn ${r.id === rangeId ? 'active' : ''}"
          data-dots-range="${r.id}"
          aria-pressed="${r.id === rangeId ? 'true' : 'false'}"
        >
          ${t(r.labelKey)}
        </button>`,
    ).join('');

    const pillsHtml = templates
      .map(
        (item, idx) => `
          <button
            type="button"
            class="tracing-item-pill ${item.id === tpl.id ? 'active' : ''}"
            data-dots-idx="${idx}"
            aria-pressed="${item.id === tpl.id ? 'true' : 'false'}"
          >
            <span aria-hidden="true">${item.icon}</span>
            <span>${t(item.labelKey)}</span>
          </button>`,
      )
      .join('');

    const dotsSwatchesHtml = renderPaletteSwatchesHtml(TRACING_COLOR_PALETTE, {
      selectedHex: activeCrayonColor,
      dataAttr: 'data-dots-color',
      lang: getLang(),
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
        <div class="game-controls">
          <div class="tool-group" role="group" aria-label="${t('create.connectDots.chooseRange')}">
            ${rangesHtml}
          </div>
          <div class="tool-group">
            <span id="connect-dots-progress" class="timer-chip">${dotState.connectedCount}/${dotState.totalDots}</span>
            <button
              type="button"
              id="btn-dots-hint"
              class="pill-btn accent-btn"
              ${dotState.completed ? 'disabled' : ''}
            >
              💡 ${t('create.connectDots.hintBtn')}
            </button>
            <button type="button" id="btn-dots-restart" class="pill-btn secondary-btn">
              🔄 ${t('create.connectDots.restartBtn')}
            </button>
          </div>
        </div>

        <div class="tracing-items-strip" role="group" aria-label="${t('create.connectDots.chooseFigure')}">
          ${pillsHtml}
        </div>

        <div class="dots-status-bar">
          <span class="dots-figure-title">${tpl.icon} ${dotState.completed ? t(tpl.labelKey) : t('create.connectDots.mysteryFigure')}</span>
          <span id="connect-dots-next" class="dots-next-badge">
            ${nextNum !== null ? t('create.connectDots.nextDot', { num: nextNum }) : `✨ ${t(tpl.labelKey)}`}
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

    container.querySelectorAll('[data-dots-range]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextRange = btn.getAttribute('data-dots-range');
        if (!nextRange || nextRange === rangeId) return;
        playPop();
        stopSpeech();
        rangeId = nextRange;
        templateIndex = 0;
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
        const lang = getLang();
        const colorAudio = getColorAudioSpec(activeCrayonColor, lang);
        if (colorAudio) {
          void announceColorSwatch(colorAudio.audioKey, colorAudio.label, lang);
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
