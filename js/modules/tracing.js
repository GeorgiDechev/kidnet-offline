/**
 * Offline KidNet — Create Sub-module: Stylus & Finger Tracing Studio.
 *
 * Pre-writing studio for ages 3–6 featuring 4 progressive packs:
 * 1. Lines & Waves (6 paths: horizontal, vertical, zigzag, wave, rainbow arc, spiral)
 * 2. Shapes (5 paths: circle, square, triangle, star, heart)
 * 3. Challenges (13 complex pre-writing trajectories & multi-stroke figures)
 * 4. Numbers 1–10 (10 stroke guides reusing existing `learn.counting.numbers.1..10` clips)
 * 5. Letters (language-aware: 30 Bulgarian Cyrillic A–Я when `lang === 'bg'`,
 *    26 English Latin A–Z when `lang === 'en'`, reusing `learn.alphabet.letters.*` clips)
 *
 * Includes 3 Pre-Reader-friendly precision tiers (⭐ Easy, ⭐⭐ Medium, ⭐⭐⭐ Hard / Ghost Guide)
 * with monotonically tightening corridors, Ghost-Guide waypoint cues, and on-path accuracy gating.
 *
 * Pure exported template data (`TRACING_TEMPLATES`), difficulty configuration
 * (`TRACING_DIFFICULTY_TIERS`), and coverage/accuracy evaluators (`sampleTemplateCheckpoints`,
 * `evaluateTracingProgress`, `isPointWithinCorridor`, `getTemplateWaypoints`,
 * `renderTracingThumbnailSvg`) run cleanly in Node unit tests without a DOM.
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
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

export const TRACING_CANVAS_W = 800;
export const TRACING_CANVAS_H = 600;
export const DEFAULT_TOLERANCE = 0.12;
export const COMPLETION_THRESHOLD = 0.8;
export const TRACING_PREFS_STORAGE_KEY = 'kidnet_tracing_prefs_v1';

/** Ordered list of selectable precision tier IDs. */
export const TRACING_DIFFICULTY_ORDER = Object.freeze(['easy', 'medium', 'hard']);

/**
 * Three Pre-Reader-friendly precision / difficulty tiers (⭐ / ⭐⭐ / ⭐⭐⭐).
 *
 * Corridor tolerances tighten monotonically (`easy > medium > hard`) while
 * completion coverage and on-path accuracy thresholds increase monotonically:
 * - `easy`   (⭐): forgiving corridor (`0.12`), bold dashed rail + animated start/arrow cues.
 * - `medium` (⭐⭐): tighter corridor (`0.09`, 75% of Easy), softer dashed line, static start dot.
 * - `hard`   (⭐⭐⭐): tight precision corridor (`0.068`, ~56.7% of Easy), Ghost-Guide faint outline
 *   + subtle anchor/turn waypoints only, and strict on-path accuracy gating (`>= 0.72`) so sloppy
 *   scribbling never auto-completes the figure.
 */
export const TRACING_DIFFICULTY_TIERS = Object.freeze({
  easy: Object.freeze({
    id: 'easy',
    stars: '⭐',
    starCount: 1,
    labelKey: 'create.tracing.tiers.easy',
    tolerance: DEFAULT_TOLERANCE,
    completionThreshold: COMPLETION_THRESHOLD,
    minAccuracy: 0,
    offTrackThreshold: 0.14,
    ghostGuide: false,
    showAnimatedRail: true,
    showDirectionArrow: true,
    showStartMarker: true,
    showWaypoints: false,
    trackHaloWidth: 44,
    guideLineWidth: 10,
    guideLineAlpha: 1,
    guideDash: Object.freeze([16, 16]),
  }),
  medium: Object.freeze({
    id: 'medium',
    stars: '⭐⭐',
    starCount: 2,
    labelKey: 'create.tracing.tiers.medium',
    tolerance: 0.09,
    completionThreshold: 0.84,
    minAccuracy: 0.52,
    offTrackThreshold: 0.105,
    ghostGuide: false,
    showAnimatedRail: false,
    showDirectionArrow: false,
    showStartMarker: true,
    showWaypoints: false,
    trackHaloWidth: 30,
    guideLineWidth: 6,
    guideLineAlpha: 0.72,
    guideDash: Object.freeze([12, 14]),
  }),
  hard: Object.freeze({
    id: 'hard',
    stars: '⭐⭐⭐',
    starCount: 3,
    labelKey: 'create.tracing.tiers.hard',
    tolerance: 0.068,
    completionThreshold: 0.88,
    minAccuracy: 0.72,
    offTrackThreshold: 0.078,
    ghostGuide: true,
    showAnimatedRail: false,
    showDirectionArrow: false,
    showStartMarker: true,
    showWaypoints: true,
    trackHaloWidth: 0,
    guideLineWidth: 3,
    guideLineAlpha: 0.28,
    guideDash: Object.freeze([6, 14]),
  }),
});

/**
 * Normalize an untrusted difficulty tier value, failing closed to `'easy'`.
 * @param {unknown} value
 * @returns {'easy' | 'medium' | 'hard'}
 */
export function normalizeTracingDifficulty(value) {
  if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(TRACING_DIFFICULTY_TIERS, value)) {
    return /** @type {'easy' | 'medium' | 'hard'} */ (value);
  }
  return 'easy';
}

/**
 * Return the immutable precision tier configuration for `tierId` (fail-closed to `'easy'`).
 * @param {unknown} tierId
 */
export function getTracingDifficultyConfig(tierId) {
  return TRACING_DIFFICULTY_TIERS[normalizeTracingDifficulty(tierId)];
}

/**
 * Sanitize a persisted tracing preferences payload (legacy or corrupted objects
 * fail closed to safe defaults without throwing).
 * @param {unknown} raw
 * @returns {{ difficulty: 'easy' | 'medium' | 'hard' }}
 */
export function sanitizeTracingPrefs(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { difficulty: 'easy' };
  }
  return {
    difficulty: normalizeTracingDifficulty(raw.difficulty),
  };
}

/**
 * Fail-closed read of the persisted Tracing Studio difficulty tier from `localStorage`.
 * @returns {'easy' | 'medium' | 'hard'}
 */
export function loadSavedTracingDifficulty() {
  try {
    if (typeof globalThis.localStorage === 'undefined') {
      return 'easy';
    }
    const raw = globalThis.localStorage.getItem(TRACING_PREFS_STORAGE_KEY);
    if (!raw) return 'easy';
    return sanitizeTracingPrefs(JSON.parse(raw)).difficulty;
  } catch (error) {
    console.warn('[KidNet Tracing] Failed to read saved difficulty; failing closed to easy:', error);
    return 'easy';
  }
}

/**
 * Persist the sanitized Tracing Studio difficulty tier to `localStorage`.
 * @param {unknown} tierId
 * @returns {'easy' | 'medium' | 'hard'}
 */
export function saveTracingDifficulty(tierId) {
  const safeTier = normalizeTracingDifficulty(tierId);
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(
        TRACING_PREFS_STORAGE_KEY,
        JSON.stringify({ difficulty: safeTier }),
      );
    }
  } catch (error) {
    console.warn('[KidNet Tracing] Failed to save difficulty preference:', error);
  }
  return safeTier;
}

export const TRACING_CRAYON_COLORS = TRACING_PALETTE_HEXES;
const CRAYON_COLORS = TRACING_CRAYON_COLORS;

/** Generate an elliptical arc polyline in normalized `[0..1, 0..1]` coordinates. */
function makeArc(cx, cy, rx, ry, startDeg, endDeg, steps = 18) {
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const frac = i / steps;
    const rad = ((startDeg + (endDeg - startDeg) * frac) * Math.PI) / 180;
    const x = Math.round((cx + Math.cos(rad) * rx) * 1000) / 1000;
    const y = Math.round((cy + Math.sin(rad) * ry) * 1000) / 1000;
    pts.push([x, y]);
  }
  return pts;
}

/** Generate a smooth wave polyline. */
function makeWave() {
  const pts = [];
  const count = 28;
  for (let i = 0; i <= count; i += 1) {
    const frac = i / count;
    const x = 0.14 + frac * 0.72;
    const y = 0.5 + Math.sin(frac * Math.PI * 3) * 0.2;
    pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return pts;
}

/** Generate a smooth 2-turn outward spiral centered at `(0.5, 0.5)`. */
function makeSpiral() {
  const pts = [];
  const count = 44;
  for (let i = 0; i <= count; i += 1) {
    const frac = i / count;
    const angle = frac * Math.PI * 4 - Math.PI / 2;
    const r = 0.05 + frac * 0.3;
    const x = 0.5 + Math.cos(angle) * r;
    const y = 0.5 + Math.sin(angle) * r * 1.08;
    pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return pts;
}

/** Generate a 5-point star outline polyline. */
function makeStar() {
  const pts = [];
  for (let i = 0; i <= 10; i += 1) {
    const r = i % 2 === 0 ? 0.34 : 0.15;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const x = 0.5 + Math.cos(angle) * r;
    const y = 0.52 + Math.sin(angle) * r * 1.05;
    pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return pts;
}

/** Generate a friendly symmetrical heart outline polyline. */
function makeHeart() {
  const pts = [];
  const steps = 36;
  for (let i = 0; i <= steps; i += 1) {
    const rad = (i / steps) * Math.PI * 2;
    const hx = 16 * Math.sin(rad) ** 3;
    const hy = -(13 * Math.cos(rad) - 5 * Math.cos(2 * rad) - 2 * Math.cos(3 * rad) - Math.cos(4 * rad));
    const x = 0.5 + hx * 0.019;
    const y = 0.48 + hy * 0.021;
    pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return pts;
}

/** Generate a tighter 3-turn challenge spiral strictly inside `[0.12..0.88]`. */
function makeChallengeSpiral() {
  const pts = [];
  const count = 66;
  for (let i = 0; i <= count; i += 1) {
    const frac = i / count;
    const angle = frac * Math.PI * 6 - Math.PI / 2;
    const r = 0.04 + frac * 0.285;
    const x = 0.5 + Math.cos(angle) * r;
    const y = 0.5 + Math.sin(angle) * r * 1.12;
    pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return pts;
}

/** Generate a continuous horizontal figure-eight (lemniscate) trajectory strictly in `[0.14..0.86]`. */
function makeFigureEight() {
  const pts = [];
  const count = 56;
  for (let i = 0; i <= count; i += 1) {
    const t = (i / count) * Math.PI * 2;
    const x = 0.5 - Math.cos(t) * 0.35;
    const y = 0.5 + Math.sin(2 * t) * 0.27;
    pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return pts;
}

/** Generate one smooth high-frequency wave rail centered vertically at `cy`. */
function makeDoubleWaveRail(cy) {
  const pts = [];
  const count = 36;
  for (let i = 0; i <= count; i += 1) {
    const frac = i / count;
    const x = 0.12 + frac * 0.76;
    const y = cy + Math.sin(frac * Math.PI * 4) * 0.1;
    pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return pts;
}

/** Generate 4 continuous cursive pre-writing `e`-style loops across `[0.14..0.87]`. */
function makeCursiveLoops() {
  const pts = [];
  const loops = 4;
  const count = 84;
  for (let i = 0; i <= count; i += 1) {
    const frac = i / count;
    const angle = frac * Math.PI * 2 * loops;
    const x = 0.14 + frac * 0.72 + Math.sin(angle) * 0.055;
    const y = 0.5 + Math.cos(angle) * 0.22;
    pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return pts;
}

/** Generate a regular 6-sided hexagon proportioned cleanly for the 4:3 canvas. */
function makeHexagon() {
  const pts = [];
  const rx = 0.27;
  const ry = 0.36;
  for (let i = 0; i <= 6; i += 1) {
    const angle = (i * Math.PI) / 3 - Math.PI / 2;
    const x = 0.5 + Math.cos(angle) * rx;
    const y = 0.5 + Math.sin(angle) * ry;
    pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return pts;
}

/** Generate a 2-stroke crescent moon (outer convex arc + inner concave arc) meeting cleanly at both tips. */
function makeCrescentStrokes() {
  const outer = makeArc(0.54, 0.5, 0.28, 0.35, -60, -300, 26);
  const startPt = outer[0];
  const endPt = outer[outer.length - 1];
  const ctrlX = 0.36;
  const ctrlY = 0.5;
  const inner = [];
  const steps = 20;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const inv = 1 - u;
    const x = inv * inv * startPt[0] + 2 * inv * u * ctrlX + u * u * endPt[0];
    const y = inv * inv * startPt[1] + 2 * inv * u * ctrlY + u * u * endPt[1];
    inner.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
  }
  return [outer, inner];
}

/**
 * Normalized `[0..1, 0..1]` stroke templates across all 4 progressive packs:
 * - `lines` (6 paths)
 * - `shapes` (5 paths)
 * - `numbers` (10 paths: 1–10)
 * - `lettersBg` (30 Bulgarian Cyrillic uppercase letters А–Я)
 * - `lettersEn` (26 English Latin uppercase letters A–Z)
 */
export const TRACING_TEMPLATES = {
  lines: [
    {
      id: 'line_horizontal',
      pack: 'lines',
      labelKey: 'create.tracing.lines.horizontal',
      audioKey: 'create.tracing.winLines',
      strokes: [[[0.15, 0.5], [0.85, 0.5]]],
    },
    {
      id: 'line_vertical',
      pack: 'lines',
      labelKey: 'create.tracing.lines.vertical',
      audioKey: 'create.tracing.winLines',
      strokes: [[[0.5, 0.14], [0.5, 0.86]]],
    },
    {
      id: 'line_zigzag',
      pack: 'lines',
      labelKey: 'create.tracing.lines.zigzag',
      audioKey: 'create.tracing.winLines',
      strokes: [
        [
          [0.14, 0.7],
          [0.32, 0.28],
          [0.5, 0.7],
          [0.68, 0.28],
          [0.86, 0.7],
        ],
      ],
    },
    {
      id: 'line_wave',
      pack: 'lines',
      labelKey: 'create.tracing.lines.wave',
      audioKey: 'create.tracing.winLines',
      strokes: [makeWave()],
    },
    {
      id: 'line_rainbow',
      pack: 'lines',
      labelKey: 'create.tracing.lines.rainbow',
      audioKey: 'create.tracing.winLines',
      strokes: [makeArc(0.5, 0.74, 0.34, 0.52, 180, 360, 24)],
    },
    {
      id: 'line_spiral',
      pack: 'lines',
      labelKey: 'create.tracing.lines.spiral',
      audioKey: 'create.tracing.winLines',
      strokes: [makeSpiral()],
    },
  ],

  shapes: [
    {
      id: 'shape_circle',
      pack: 'shapes',
      labelKey: 'create.tracing.shapes.circle',
      audioKey: 'create.tracing.winShapes',
      strokes: [makeArc(0.5, 0.5, 0.29, 0.34, -90, 270, 32)],
    },
    {
      id: 'shape_square',
      pack: 'shapes',
      labelKey: 'create.tracing.shapes.square',
      audioKey: 'create.tracing.winShapes',
      strokes: [
        [
          [0.24, 0.2],
          [0.76, 0.2],
          [0.76, 0.8],
          [0.24, 0.8],
          [0.24, 0.2],
        ],
      ],
    },
    {
      id: 'shape_triangle',
      pack: 'shapes',
      labelKey: 'create.tracing.shapes.triangle',
      audioKey: 'create.tracing.winShapes',
      strokes: [
        [
          [0.5, 0.16],
          [0.8, 0.8],
          [0.2, 0.8],
          [0.5, 0.16],
        ],
      ],
    },
    {
      id: 'shape_star',
      pack: 'shapes',
      labelKey: 'create.tracing.shapes.star',
      audioKey: 'create.tracing.winShapes',
      strokes: [makeStar()],
    },
    {
      id: 'shape_heart',
      pack: 'shapes',
      labelKey: 'create.tracing.shapes.heart',
      audioKey: 'create.tracing.winShapes',
      strokes: [makeHeart()],
    },
  ],

  challenges: [
    // ---- Complex Pre-Writing Patterns (6) ----
    {
      id: 'spiral',
      pack: 'challenges',
      subGroup: 'pattern',
      labelKey: 'create.tracing.challenges.spiral',
      audioKey: 'create.tracing.winLines',
      strokes: [makeChallengeSpiral()],
    },
    {
      id: 'figure_eight',
      pack: 'challenges',
      subGroup: 'pattern',
      labelKey: 'create.tracing.challenges.figure_eight',
      audioKey: 'create.tracing.winLines',
      strokes: [makeFigureEight()],
    },
    {
      id: 'sharp_zigzag',
      pack: 'challenges',
      subGroup: 'pattern',
      labelKey: 'create.tracing.challenges.sharp_zigzag',
      audioKey: 'create.tracing.winLines',
      strokes: [
        [
          [0.12, 0.74],
          [0.24, 0.24],
          [0.37, 0.74],
          [0.5, 0.24],
          [0.63, 0.74],
          [0.76, 0.24],
          [0.88, 0.74],
        ],
      ],
    },
    {
      id: 'double_wave',
      pack: 'challenges',
      subGroup: 'pattern',
      labelKey: 'create.tracing.challenges.double_wave',
      audioKey: 'create.tracing.winLines',
      strokes: [makeDoubleWaveRail(0.32), makeDoubleWaveRail(0.68)],
    },
    {
      id: 'loops',
      pack: 'challenges',
      subGroup: 'pattern',
      labelKey: 'create.tracing.challenges.loops',
      audioKey: 'create.tracing.winLines',
      strokes: [makeCursiveLoops()],
    },
    {
      id: 'castle_steps',
      pack: 'challenges',
      subGroup: 'pattern',
      labelKey: 'create.tracing.challenges.castle_steps',
      audioKey: 'create.tracing.winLines',
      strokes: [
        [
          [0.12, 0.72],
          [0.12, 0.32],
          [0.27, 0.32],
          [0.27, 0.72],
          [0.42, 0.72],
          [0.42, 0.32],
          [0.58, 0.32],
          [0.58, 0.72],
          [0.73, 0.72],
          [0.73, 0.32],
          [0.88, 0.32],
          [0.88, 0.72],
        ],
      ],
    },
    // ---- Complex Multi-Stroke Figures (7) ----
    {
      id: 'hexagon',
      pack: 'challenges',
      subGroup: 'figure',
      labelKey: 'create.tracing.challenges.hexagon',
      audioKey: 'create.tracing.winShapes',
      strokes: [makeHexagon()],
    },
    {
      id: 'diamond',
      pack: 'challenges',
      subGroup: 'figure',
      labelKey: 'create.tracing.challenges.diamond',
      audioKey: 'create.tracing.winShapes',
      strokes: [
        [
          [0.5, 0.14],
          [0.76, 0.5],
          [0.5, 0.86],
          [0.24, 0.5],
          [0.5, 0.14],
        ],
      ],
    },
    {
      id: 'crescent',
      pack: 'challenges',
      subGroup: 'figure',
      labelKey: 'create.tracing.challenges.crescent',
      audioKey: 'create.tracing.winShapes',
      strokes: makeCrescentStrokes(),
    },
    {
      id: 'crown_trace',
      pack: 'challenges',
      subGroup: 'figure',
      labelKey: 'create.tracing.challenges.crown_trace',
      audioKey: 'create.tracing.winShapes',
      strokes: [
        [
          [0.18, 0.72],
          [0.22, 0.28],
          [0.36, 0.5],
          [0.5, 0.2],
          [0.64, 0.5],
          [0.78, 0.28],
          [0.82, 0.72],
        ],
        [
          [0.18, 0.72],
          [0.82, 0.72],
          [0.8, 0.82],
          [0.2, 0.82],
          [0.18, 0.72],
        ],
      ],
    },
    {
      id: 'house_trace',
      pack: 'challenges',
      subGroup: 'figure',
      labelKey: 'create.tracing.challenges.house_trace',
      audioKey: 'create.tracing.winShapes',
      strokes: [
        // Roof (left-to-right peak)
        [
          [0.2, 0.44],
          [0.5, 0.16],
          [0.8, 0.44],
          [0.2, 0.44],
        ],
        // Walls (top-to-bottom left, across base, up right)
        [
          [0.26, 0.44],
          [0.26, 0.84],
          [0.74, 0.84],
          [0.74, 0.44],
        ],
        // Door
        [
          [0.43, 0.84],
          [0.43, 0.58],
          [0.57, 0.58],
          [0.57, 0.84],
        ],
      ],
    },
    {
      id: 'rocket_trace',
      pack: 'challenges',
      subGroup: 'figure',
      labelKey: 'create.tracing.challenges.rocket_trace',
      audioKey: 'create.tracing.winShapes',
      strokes: [
        // Nose cone
        [
          [0.38, 0.36],
          [0.5, 0.14],
          [0.62, 0.36],
        ],
        // Rocket body
        [
          [0.38, 0.36],
          [0.38, 0.78],
          [0.62, 0.78],
          [0.62, 0.36],
          [0.38, 0.36],
        ],
        // Left fin
        [
          [0.38, 0.58],
          [0.24, 0.82],
          [0.38, 0.76],
        ],
        // Right fin
        [
          [0.62, 0.58],
          [0.76, 0.82],
          [0.62, 0.76],
        ],
      ],
    },
    {
      id: 'boat_trace',
      pack: 'challenges',
      subGroup: 'figure',
      labelKey: 'create.tracing.challenges.boat_trace',
      audioKey: 'create.tracing.winShapes',
      strokes: [
        // Mast (top-to-bottom)
        [
          [0.48, 0.16],
          [0.48, 0.64],
        ],
        // Sail
        [
          [0.48, 0.18],
          [0.76, 0.58],
          [0.48, 0.58],
        ],
        // Hull
        [
          [0.18, 0.64],
          [0.82, 0.64],
          [0.72, 0.84],
          [0.28, 0.84],
          [0.18, 0.64],
        ],
      ],
    },
  ],

  numbers: [
    {
      id: 'num_1',
      pack: 'numbers',
      label: '1',
      audioKey: 'learn.counting.numbers.1',
      strokes: [
        [
          [0.38, 0.3],
          [0.52, 0.16],
          [0.52, 0.84],
        ],
      ],
    },
    {
      id: 'num_2',
      pack: 'numbers',
      label: '2',
      audioKey: 'learn.counting.numbers.2',
      strokes: [
        [...makeArc(0.5, 0.34, 0.18, 0.18, 200, 380, 14), [0.3, 0.84], [0.72, 0.84]],
      ],
    },
    {
      id: 'num_3',
      pack: 'numbers',
      label: '3',
      audioKey: 'learn.counting.numbers.3',
      strokes: [
        [...makeArc(0.48, 0.33, 0.18, 0.17, 215, 450, 14), ...makeArc(0.48, 0.67, 0.2, 0.18, -90, 155, 16)],
      ],
    },
    {
      id: 'num_4',
      pack: 'numbers',
      label: '4',
      audioKey: 'learn.counting.numbers.4',
      strokes: [
        [
          [0.34, 0.16],
          [0.34, 0.54],
          [0.72, 0.54],
        ],
        [
          [0.62, 0.16],
          [0.62, 0.84],
        ],
      ],
    },
    {
      id: 'num_5',
      pack: 'numbers',
      label: '5',
      audioKey: 'learn.counting.numbers.5',
      strokes: [
        [
          [0.68, 0.18],
          [0.34, 0.18],
          [0.34, 0.48],
          ...makeArc(0.5, 0.64, 0.2, 0.2, -130, 145, 16),
        ],
      ],
    },
    {
      id: 'num_6',
      pack: 'numbers',
      label: '6',
      audioKey: 'learn.counting.numbers.6',
      strokes: [
        [
          [0.64, 0.18],
          [0.44, 0.34],
          [0.34, 0.58],
          ...makeArc(0.52, 0.66, 0.18, 0.18, 180, -180, 22),
        ],
      ],
    },
    {
      id: 'num_7',
      pack: 'numbers',
      label: '7',
      audioKey: 'learn.counting.numbers.7',
      strokes: [
        [
          [0.28, 0.18],
          [0.72, 0.18],
          [0.42, 0.84],
        ],
      ],
    },
    {
      id: 'num_8',
      pack: 'numbers',
      label: '8',
      audioKey: 'learn.counting.numbers.8',
      strokes: [
        makeArc(0.5, 0.33, 0.16, 0.17, -90, 270, 18),
        makeArc(0.5, 0.67, 0.2, 0.18, -90, 270, 20),
      ],
    },
    {
      id: 'num_9',
      pack: 'numbers',
      label: '9',
      audioKey: 'learn.counting.numbers.9',
      strokes: [
        makeArc(0.49, 0.35, 0.18, 0.18, 0, 360, 20),
        [
          [0.67, 0.35],
          [0.54, 0.84],
        ],
      ],
    },
    {
      id: 'num_10',
      pack: 'numbers',
      label: '10',
      audioKey: 'learn.counting.numbers.10',
      strokes: [
        [
          [0.22, 0.3],
          [0.32, 0.18],
          [0.32, 0.82],
        ],
        makeArc(0.65, 0.5, 0.18, 0.32, -90, 270, 24),
      ],
    },
  ],

  lettersBg: [
    {
      id: 'bg_01',
      pack: 'letters',
      label: 'А',
      audioKey: 'learn.alphabet.letters.01',
      strokes: [
        [[0.5, 0.16], [0.24, 0.84]],
        [[0.5, 0.16], [0.76, 0.84]],
        [[0.33, 0.58], [0.67, 0.58]],
      ],
    },
    {
      id: 'bg_02',
      pack: 'letters',
      label: 'Б',
      audioKey: 'learn.alphabet.letters.02',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.18], [0.7, 0.18]],
        [[0.32, 0.48], ...makeArc(0.52, 0.66, 0.19, 0.18, -90, 90, 14), [0.32, 0.84]],
      ],
    },
    {
      id: 'bg_03',
      pack: 'letters',
      label: 'В',
      audioKey: 'learn.alphabet.letters.03',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.18], ...makeArc(0.5, 0.34, 0.18, 0.16, -90, 90, 12), [0.32, 0.5]],
        [[0.32, 0.5], ...makeArc(0.52, 0.67, 0.2, 0.17, -90, 90, 12), [0.32, 0.84]],
      ],
    },
    {
      id: 'bg_04',
      pack: 'letters',
      label: 'Г',
      audioKey: 'learn.alphabet.letters.04',
      strokes: [
        [[0.34, 0.18], [0.34, 0.84]],
        [[0.34, 0.18], [0.72, 0.18]],
      ],
    },
    {
      id: 'bg_05',
      pack: 'letters',
      label: 'Д',
      audioKey: 'learn.alphabet.letters.05',
      strokes: [
        [[0.38, 0.18], [0.66, 0.18], [0.66, 0.72]],
        [[0.38, 0.18], [0.32, 0.72]],
        [[0.22, 0.72], [0.78, 0.72]],
        [[0.22, 0.72], [0.22, 0.86]],
        [[0.78, 0.72], [0.78, 0.86]],
      ],
    },
    {
      id: 'bg_06',
      pack: 'letters',
      label: 'Е',
      audioKey: 'learn.alphabet.letters.06',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.18], [0.72, 0.18]],
        [[0.32, 0.5], [0.64, 0.5]],
        [[0.32, 0.84], [0.72, 0.84]],
      ],
    },
    {
      id: 'bg_07',
      pack: 'letters',
      label: 'Ж',
      audioKey: 'learn.alphabet.letters.07',
      strokes: [
        [[0.5, 0.18], [0.5, 0.84]],
        [[0.22, 0.18], [0.5, 0.52], [0.22, 0.84]],
        [[0.78, 0.18], [0.5, 0.52], [0.78, 0.84]],
      ],
    },
    {
      id: 'bg_08',
      pack: 'letters',
      label: 'З',
      audioKey: 'learn.alphabet.letters.08',
      strokes: [
        [...makeArc(0.48, 0.34, 0.18, 0.16, 210, 450, 14), ...makeArc(0.48, 0.67, 0.2, 0.17, -90, 155, 14)],
      ],
    },
    {
      id: 'bg_09',
      pack: 'letters',
      label: 'И',
      audioKey: 'learn.alphabet.letters.09',
      strokes: [
        [[0.28, 0.18], [0.28, 0.84]],
        [[0.28, 0.84], [0.72, 0.18]],
        [[0.72, 0.18], [0.72, 0.84]],
      ],
    },
    {
      id: 'bg_10',
      pack: 'letters',
      label: 'Й',
      audioKey: 'learn.alphabet.letters.10',
      strokes: [
        [[0.28, 0.26], [0.28, 0.84]],
        [[0.28, 0.84], [0.72, 0.26]],
        [[0.72, 0.26], [0.72, 0.84]],
        makeArc(0.5, 0.14, 0.1, 0.07, 15, 165, 8),
      ],
    },
    {
      id: 'bg_11',
      pack: 'letters',
      label: 'К',
      audioKey: 'learn.alphabet.letters.11',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.72, 0.18], [0.32, 0.52]],
        [[0.32, 0.52], [0.74, 0.84]],
      ],
    },
    {
      id: 'bg_12',
      pack: 'letters',
      label: 'Л',
      audioKey: 'learn.alphabet.letters.12',
      strokes: [
        [[0.52, 0.18], [0.24, 0.84]],
        [[0.52, 0.18], [0.76, 0.84]],
      ],
    },
    {
      id: 'bg_13',
      pack: 'letters',
      label: 'М',
      audioKey: 'learn.alphabet.letters.13',
      strokes: [
        [[0.22, 0.84], [0.22, 0.18], [0.5, 0.62], [0.78, 0.18], [0.78, 0.84]],
      ],
    },
    {
      id: 'bg_14',
      pack: 'letters',
      label: 'Н',
      audioKey: 'learn.alphabet.letters.14',
      strokes: [
        [[0.28, 0.18], [0.28, 0.84]],
        [[0.72, 0.18], [0.72, 0.84]],
        [[0.28, 0.5], [0.72, 0.5]],
      ],
    },
    {
      id: 'bg_15',
      pack: 'letters',
      label: 'О',
      audioKey: 'learn.alphabet.letters.15',
      strokes: [makeArc(0.5, 0.51, 0.24, 0.33, -90, 270, 28)],
    },
    {
      id: 'bg_16',
      pack: 'letters',
      label: 'П',
      audioKey: 'learn.alphabet.letters.16',
      strokes: [
        [[0.28, 0.84], [0.28, 0.18], [0.72, 0.18], [0.72, 0.84]],
      ],
    },
    {
      id: 'bg_17',
      pack: 'letters',
      label: 'Р',
      audioKey: 'learn.alphabet.letters.17',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.18], ...makeArc(0.52, 0.36, 0.2, 0.18, -90, 90, 14), [0.32, 0.54]],
      ],
    },
    {
      id: 'bg_18',
      pack: 'letters',
      label: 'С',
      audioKey: 'learn.alphabet.letters.18',
      strokes: [makeArc(0.54, 0.51, 0.24, 0.33, -45, -315, 22)],
    },
    {
      id: 'bg_19',
      pack: 'letters',
      label: 'Т',
      audioKey: 'learn.alphabet.letters.19',
      strokes: [
        [[0.22, 0.18], [0.78, 0.18]],
        [[0.5, 0.18], [0.5, 0.84]],
      ],
    },
    {
      id: 'bg_20',
      pack: 'letters',
      label: 'У',
      audioKey: 'learn.alphabet.letters.20',
      strokes: [
        [[0.28, 0.18], [0.5, 0.54]],
        [[0.74, 0.18], [0.34, 0.84]],
      ],
    },
    {
      id: 'bg_21',
      pack: 'letters',
      label: 'Ф',
      audioKey: 'learn.alphabet.letters.21',
      strokes: [
        [[0.5, 0.14], [0.5, 0.86]],
        makeArc(0.5, 0.48, 0.26, 0.22, -90, 270, 24),
      ],
    },
    {
      id: 'bg_22',
      pack: 'letters',
      label: 'Х',
      audioKey: 'learn.alphabet.letters.22',
      strokes: [
        [[0.26, 0.18], [0.74, 0.84]],
        [[0.74, 0.18], [0.26, 0.84]],
      ],
    },
    {
      id: 'bg_23',
      pack: 'letters',
      label: 'Ц',
      audioKey: 'learn.alphabet.letters.23',
      strokes: [
        [[0.28, 0.18], [0.28, 0.76], [0.72, 0.76]],
        [[0.68, 0.18], [0.68, 0.76]],
        [[0.74, 0.76], [0.74, 0.88]],
      ],
    },
    {
      id: 'bg_24',
      pack: 'letters',
      label: 'Ч',
      audioKey: 'learn.alphabet.letters.24',
      strokes: [
        [[0.3, 0.18], [0.3, 0.5], [0.7, 0.5]],
        [[0.7, 0.18], [0.7, 0.84]],
      ],
    },
    {
      id: 'bg_25',
      pack: 'letters',
      label: 'Ш',
      audioKey: 'learn.alphabet.letters.25',
      strokes: [
        [[0.22, 0.18], [0.22, 0.82], [0.78, 0.82], [0.78, 0.18]],
        [[0.5, 0.18], [0.5, 0.82]],
      ],
    },
    {
      id: 'bg_26',
      pack: 'letters',
      label: 'Щ',
      audioKey: 'learn.alphabet.letters.26',
      strokes: [
        [[0.2, 0.18], [0.2, 0.76], [0.78, 0.76], [0.78, 0.18]],
        [[0.49, 0.18], [0.49, 0.76]],
        [[0.8, 0.76], [0.8, 0.88]],
      ],
    },
    {
      id: 'bg_27',
      pack: 'letters',
      label: 'Ъ',
      audioKey: 'learn.alphabet.letters.27',
      strokes: [
        [[0.24, 0.18], [0.4, 0.18], [0.4, 0.84]],
        [[0.4, 0.48], ...makeArc(0.56, 0.66, 0.18, 0.18, -90, 90, 14), [0.4, 0.84]],
      ],
    },
    {
      id: 'bg_28',
      pack: 'letters',
      label: 'Ь',
      audioKey: 'learn.alphabet.letters.28',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.48], ...makeArc(0.52, 0.66, 0.2, 0.18, -90, 90, 14), [0.32, 0.84]],
      ],
    },
    {
      id: 'bg_29',
      pack: 'letters',
      label: 'Ю',
      audioKey: 'learn.alphabet.letters.29',
      strokes: [
        [[0.22, 0.18], [0.22, 0.84]],
        [[0.22, 0.51], [0.44, 0.51]],
        makeArc(0.62, 0.51, 0.18, 0.32, -90, 270, 24),
      ],
    },
    {
      id: 'bg_30',
      pack: 'letters',
      label: 'Я',
      audioKey: 'learn.alphabet.letters.30',
      strokes: [
        [[0.68, 0.18], [0.68, 0.84]],
        [[0.68, 0.18], ...makeArc(0.48, 0.36, 0.2, 0.18, -90, -270, 14), [0.68, 0.54]],
        [[0.48, 0.54], [0.28, 0.84]],
      ],
    },
  ],

  lettersEn: [
    {
      id: 'en_01',
      pack: 'letters',
      label: 'A',
      audioKey: 'learn.alphabet.letters.01',
      strokes: [
        [[0.5, 0.16], [0.24, 0.84]],
        [[0.5, 0.16], [0.76, 0.84]],
        [[0.33, 0.58], [0.67, 0.58]],
      ],
    },
    {
      id: 'en_02',
      pack: 'letters',
      label: 'B',
      audioKey: 'learn.alphabet.letters.02',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.18], ...makeArc(0.5, 0.34, 0.18, 0.16, -90, 90, 12), [0.32, 0.5]],
        [[0.32, 0.5], ...makeArc(0.52, 0.67, 0.2, 0.17, -90, 90, 12), [0.32, 0.84]],
      ],
    },
    {
      id: 'en_03',
      pack: 'letters',
      label: 'C',
      audioKey: 'learn.alphabet.letters.03',
      strokes: [makeArc(0.54, 0.51, 0.24, 0.33, -45, -315, 22)],
    },
    {
      id: 'en_04',
      pack: 'letters',
      label: 'D',
      audioKey: 'learn.alphabet.letters.04',
      strokes: [
        [[0.3, 0.18], [0.3, 0.84]],
        [[0.3, 0.18], ...makeArc(0.46, 0.51, 0.26, 0.33, -90, 90, 18), [0.3, 0.84]],
      ],
    },
    {
      id: 'en_05',
      pack: 'letters',
      label: 'E',
      audioKey: 'learn.alphabet.letters.05',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.18], [0.72, 0.18]],
        [[0.32, 0.5], [0.64, 0.5]],
        [[0.32, 0.84], [0.72, 0.84]],
      ],
    },
    {
      id: 'en_06',
      pack: 'letters',
      label: 'F',
      audioKey: 'learn.alphabet.letters.06',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.18], [0.72, 0.18]],
        [[0.32, 0.5], [0.64, 0.5]],
      ],
    },
    {
      id: 'en_07',
      pack: 'letters',
      label: 'G',
      audioKey: 'learn.alphabet.letters.07',
      strokes: [
        [...makeArc(0.52, 0.51, 0.24, 0.33, -45, -355, 22), [0.54, 0.54]],
      ],
    },
    {
      id: 'en_08',
      pack: 'letters',
      label: 'H',
      audioKey: 'learn.alphabet.letters.08',
      strokes: [
        [[0.28, 0.18], [0.28, 0.84]],
        [[0.72, 0.18], [0.72, 0.84]],
        [[0.28, 0.5], [0.72, 0.5]],
      ],
    },
    {
      id: 'en_09',
      pack: 'letters',
      label: 'I',
      audioKey: 'learn.alphabet.letters.09',
      strokes: [
        [[0.5, 0.18], [0.5, 0.84]],
        [[0.34, 0.18], [0.66, 0.18]],
        [[0.34, 0.84], [0.66, 0.84]],
      ],
    },
    {
      id: 'en_10',
      pack: 'letters',
      label: 'J',
      audioKey: 'learn.alphabet.letters.10',
      strokes: [
        [[0.62, 0.18], [0.62, 0.66], ...makeArc(0.46, 0.66, 0.16, 0.18, 0, 180, 12)],
      ],
    },
    {
      id: 'en_11',
      pack: 'letters',
      label: 'K',
      audioKey: 'learn.alphabet.letters.11',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.72, 0.18], [0.32, 0.52]],
        [[0.32, 0.52], [0.74, 0.84]],
      ],
    },
    {
      id: 'en_12',
      pack: 'letters',
      label: 'L',
      audioKey: 'learn.alphabet.letters.12',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84], [0.72, 0.84]],
      ],
    },
    {
      id: 'en_13',
      pack: 'letters',
      label: 'M',
      audioKey: 'learn.alphabet.letters.13',
      strokes: [
        [[0.22, 0.84], [0.22, 0.18], [0.5, 0.62], [0.78, 0.18], [0.78, 0.84]],
      ],
    },
    {
      id: 'en_14',
      pack: 'letters',
      label: 'N',
      audioKey: 'learn.alphabet.letters.14',
      strokes: [
        [[0.28, 0.84], [0.28, 0.18], [0.72, 0.84], [0.72, 0.18]],
      ],
    },
    {
      id: 'en_15',
      pack: 'letters',
      label: 'O',
      audioKey: 'learn.alphabet.letters.15',
      strokes: [makeArc(0.5, 0.51, 0.24, 0.33, -90, 270, 28)],
    },
    {
      id: 'en_16',
      pack: 'letters',
      label: 'P',
      audioKey: 'learn.alphabet.letters.16',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.18], ...makeArc(0.52, 0.36, 0.2, 0.18, -90, 90, 14), [0.32, 0.54]],
      ],
    },
    {
      id: 'en_17',
      pack: 'letters',
      label: 'Q',
      audioKey: 'learn.alphabet.letters.17',
      strokes: [
        makeArc(0.48, 0.49, 0.23, 0.31, -90, 270, 26),
        [[0.54, 0.64], [0.76, 0.86]],
      ],
    },
    {
      id: 'en_18',
      pack: 'letters',
      label: 'R',
      audioKey: 'learn.alphabet.letters.18',
      strokes: [
        [[0.32, 0.18], [0.32, 0.84]],
        [[0.32, 0.18], ...makeArc(0.52, 0.36, 0.2, 0.18, -90, 90, 14), [0.32, 0.54]],
        [[0.46, 0.54], [0.72, 0.84]],
      ],
    },
    {
      id: 'en_19',
      pack: 'letters',
      label: 'S',
      audioKey: 'learn.alphabet.letters.19',
      strokes: [
        [...makeArc(0.5, 0.35, 0.18, 0.17, -30, -270, 14), ...makeArc(0.5, 0.67, 0.19, 0.17, -90, 155, 14)],
      ],
    },
    {
      id: 'en_20',
      pack: 'letters',
      label: 'T',
      audioKey: 'learn.alphabet.letters.20',
      strokes: [
        [[0.22, 0.18], [0.78, 0.18]],
        [[0.5, 0.18], [0.5, 0.84]],
      ],
    },
    {
      id: 'en_21',
      pack: 'letters',
      label: 'U',
      audioKey: 'learn.alphabet.letters.21',
      strokes: [
        [[0.28, 0.18], [0.28, 0.6], ...makeArc(0.5, 0.6, 0.22, 0.24, 180, 0, 14), [0.72, 0.18]],
      ],
    },
    {
      id: 'en_22',
      pack: 'letters',
      label: 'V',
      audioKey: 'learn.alphabet.letters.22',
      strokes: [
        [[0.24, 0.18], [0.5, 0.84], [0.76, 0.18]],
      ],
    },
    {
      id: 'en_23',
      pack: 'letters',
      label: 'W',
      audioKey: 'learn.alphabet.letters.23',
      strokes: [
        [[0.18, 0.18], [0.34, 0.84], [0.5, 0.42], [0.66, 0.84], [0.82, 0.18]],
      ],
    },
    {
      id: 'en_24',
      pack: 'letters',
      label: 'X',
      audioKey: 'learn.alphabet.letters.24',
      strokes: [
        [[0.26, 0.18], [0.74, 0.84]],
        [[0.74, 0.18], [0.26, 0.84]],
      ],
    },
    {
      id: 'en_25',
      pack: 'letters',
      label: 'Y',
      audioKey: 'learn.alphabet.letters.25',
      strokes: [
        [[0.26, 0.18], [0.5, 0.52]],
        [[0.74, 0.18], [0.5, 0.52], [0.5, 0.84]],
      ],
    },
    {
      id: 'en_26',
      pack: 'letters',
      label: 'Z',
      audioKey: 'learn.alphabet.letters.26',
      strokes: [
        [[0.26, 0.18], [0.74, 0.18], [0.26, 0.84], [0.74, 0.84]],
      ],
    },
  ],
};

/**
 * Resample all strokes of `template` into evenly-spaced guide checkpoints in
 * normalized `[0..1, 0..1]` space.
 *
 * @param {{ strokes: Array<Array<[number, number]>> }} template
 * @param {number} [step=0.045]
 * @returns {Array<{ x: number, y: number, strokeIndex: number }>}
 */
export function sampleTemplateCheckpoints(template, step = 0.045) {
  if (!template || !Array.isArray(template.strokes)) {
    return [];
  }
  const safeStep = Math.max(0.015, Math.min(0.15, Number(step) || 0.045));
  const checkpoints = [];

  template.strokes.forEach((stroke, strokeIndex) => {
    if (!Array.isArray(stroke) || stroke.length === 0) return;
    const first = stroke[0];
    checkpoints.push({ x: first[0], y: first[1], strokeIndex });

    for (let i = 1; i < stroke.length; i += 1) {
      const [x0, y0] = stroke[i - 1];
      const [x1, y1] = stroke[i];
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      if (segLen < 1e-6) continue;
      const divisions = Math.max(1, Math.ceil(segLen / safeStep));
      for (let d = 1; d <= divisions; d += 1) {
        const frac = d / divisions;
        checkpoints.push({
          x: x0 + (x1 - x0) * frac,
          y: y0 + (y1 - y0) * frac,
          strokeIndex,
        });
      }
    }
  });

  return checkpoints;
}

/** Normalize a point entry `{ x, y }` or `[x, y]` cleanly. */
function normalizeSamplePoint(pt) {
  if (Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
    return { x: pt[0], y: pt[1] };
  }
  if (pt && typeof pt === 'object' && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
    return { x: pt.x, y: pt.y };
  }
  return null;
}

/** Compute squared Euclidean distance from point `(px, py)` to line segment `(x0, y0)-(x1, y1)`. */
function pointToSegmentDistSq(px, py, x0, y0, x1, y1) {
  const vx = x1 - x0;
  const vy = y1 - y0;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-12) {
    const dx = px - x0;
    const dy = py - y0;
    return dx * dx + dy * dy;
  }
  const tProj = Math.max(0, Math.min(1, ((px - x0) * vx + (py - y0) * vy) / lenSq));
  const cx = x0 + tProj * vx;
  const cy = y0 + tProj * vy;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

/**
 * Compute the minimum normalized Euclidean distance from `point` to any stroke
 * segment of `template`. Returns `Infinity` for invalid points or empty templates.
 *
 * @param {{ x: number, y: number } | [number, number]} point
 * @param {{ strokes: Array<Array<[number, number]>> }} template
 * @returns {number}
 */
export function distanceToTemplate(point, template) {
  const p = normalizeSamplePoint(point);
  if (!p || !template || !Array.isArray(template.strokes) || template.strokes.length === 0) {
    return Infinity;
  }
  let bestSq = Infinity;
  for (let s = 0; s < template.strokes.length; s += 1) {
    const stroke = template.strokes[s];
    if (!Array.isArray(stroke) || stroke.length === 0) continue;
    if (stroke.length === 1) {
      const dx = p.x - stroke[0][0];
      const dy = p.y - stroke[0][1];
      const dSq = dx * dx + dy * dy;
      if (dSq < bestSq) bestSq = dSq;
      continue;
    }
    for (let i = 1; i < stroke.length; i += 1) {
      const [x0, y0] = stroke[i - 1];
      const [x1, y1] = stroke[i];
      const dSq = pointToSegmentDistSq(p.x, p.y, x0, y0, x1, y1);
      if (dSq < bestSq) bestSq = dSq;
    }
  }
  return bestSq === Infinity ? Infinity : Math.sqrt(bestSq);
}

/**
 * Evaluate whether a single normalized stylus/finger point lies inside the
 * active corridor tolerance of `template`.
 *
 * @param {{ x: number, y: number } | [number, number]} point
 * @param {{ strokes: Array<Array<[number, number]>> }} template
 * @param {number | 'easy' | 'medium' | 'hard'} [toleranceOrTier=DEFAULT_TOLERANCE]
 * @returns {{ withinCorridor: boolean, distance: number, tolerance: number }}
 */
export function isPointWithinCorridor(point, template, toleranceOrTier = DEFAULT_TOLERANCE) {
  const resolvedTol =
    typeof toleranceOrTier === 'string'
      ? getTracingDifficultyConfig(toleranceOrTier).tolerance
      : Math.max(0.02, Math.min(0.3, Number(toleranceOrTier) || DEFAULT_TOLERANCE));
  const dist = distanceToTemplate(point, template);
  return {
    withinCorridor: dist <= resolvedTol,
    distance: dist,
    tolerance: resolvedTol,
  };
}

/**
 * Extract key anchor and sharp-turn waypoints for Ghost-Guide mode (`hard` tier).
 * Includes stroke start/end points, corners where heading changes by `>= 28°`,
 * and gentle curve landmarks every ~`0.22` normalized arc length, deduplicated
 * so waypoints never crowd each other.
 *
 * @param {{ strokes: Array<Array<[number, number]>> }} template
 * @returns {Array<{ x: number, y: number, strokeIndex: number, kind: 'start' | 'turn' | 'end' }>}
 */
export function getTemplateWaypoints(template) {
  if (!template || !Array.isArray(template.strokes)) {
    return [];
  }
  const waypoints = [];
  const minSpacingSq = 0.058 * 0.058;

  const pushUnique = (x, y, strokeIndex, kind) => {
    for (let i = 0; i < waypoints.length; i += 1) {
      const dx = waypoints[i].x - x;
      const dy = waypoints[i].y - y;
      if (dx * dx + dy * dy < minSpacingSq) {
        return;
      }
    }
    waypoints.push({ x, y, strokeIndex, kind });
  };

  template.strokes.forEach((stroke, strokeIndex) => {
    if (!Array.isArray(stroke) || stroke.length < 2) return;
    pushUnique(stroke[0][0], stroke[0][1], strokeIndex, 'start');

    let accumDist = 0;
    for (let i = 1; i < stroke.length - 1; i += 1) {
      const [xPrev, yPrev] = stroke[i - 1];
      const [xCurr, yCurr] = stroke[i];
      const [xNext, yNext] = stroke[i + 1];

      const v1x = xCurr - xPrev;
      const v1y = yCurr - yPrev;
      const v2x = xNext - xCurr;
      const v2y = yNext - yCurr;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      accumDist += l1;

      if (l1 > 1e-5 && l2 > 1e-5) {
        const cosAngle = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
        const turnDeg = (Math.acos(cosAngle) * 180) / Math.PI;
        if (turnDeg >= 28) {
          pushUnique(xCurr, yCurr, strokeIndex, 'turn');
          accumDist = 0;
          continue;
        }
      }

      if (accumDist >= 0.22) {
        pushUnique(xCurr, yCurr, strokeIndex, 'turn');
        accumDist = 0;
      }
    }

    const last = stroke[stroke.length - 1];
    pushUnique(last[0], last[1], strokeIndex, 'end');
  });

  return waypoints;
}

/**
 * Render a crisp, 100% offline inline SVG preview thumbnail for any tracing
 * template (used on Pre-Reader-friendly guide pills with zero external URLs).
 *
 * @param {{ strokes: Array<Array<[number, number]>> }} template
 * @returns {string}
 */
export function renderTracingThumbnailSvg(template) {
  if (!template || !Array.isArray(template.strokes) || template.strokes.length === 0) {
    return '<svg class="tracing-thumb-svg" viewBox="0 0 60 45" aria-hidden="true"></svg>';
  }
  const w = 60;
  const h = 45;
  const padX = 5;
  const padY = 4;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const polylines = template.strokes
    .filter((stroke) => Array.isArray(stroke) && stroke.length >= 2)
    .map((stroke) => {
      const pts = stroke
        .map(([nx, ny]) => {
          const sx = (padX + nx * innerW).toFixed(1);
          const sy = (padY + ny * innerH).toFixed(1);
          return `${sx},${sy}`;
        })
        .join(' ');
      return `<polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    })
    .join('');

  const firstStroke = template.strokes[0];
  const startDot =
    Array.isArray(firstStroke) && firstStroke.length >= 1
      ? `<circle cx="${(padX + firstStroke[0][0] * innerW).toFixed(1)}" cy="${(padY + firstStroke[0][1] * innerH).toFixed(1)}" r="2.6" fill="#22C55E"/>`
      : '';

  return `<svg class="tracing-thumb-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true">${polylines}${startDot}</svg>`;
}

/** Resolve numeric tolerance, tier string, or options object into scoring parameters. */
function resolveEvaluationOptions(toleranceOrOptions) {
  if (typeof toleranceOrOptions === 'string') {
    const tier = getTracingDifficultyConfig(toleranceOrOptions);
    return {
      difficulty: tier.id,
      tolerance: tier.tolerance,
      completionThreshold: tier.completionThreshold,
      minAccuracy: tier.minAccuracy,
    };
  }
  if (toleranceOrOptions && typeof toleranceOrOptions === 'object') {
    const tier = getTracingDifficultyConfig(toleranceOrOptions.difficulty);
    const tol =
      typeof toleranceOrOptions.tolerance === 'number' && Number.isFinite(toleranceOrOptions.tolerance)
        ? Math.max(0.02, Math.min(0.3, toleranceOrOptions.tolerance))
        : tier.tolerance;
    const threshold =
      typeof toleranceOrOptions.completionThreshold === 'number' &&
      Number.isFinite(toleranceOrOptions.completionThreshold)
        ? Math.max(0.3, Math.min(1, toleranceOrOptions.completionThreshold))
        : tier.completionThreshold;
    const minAcc =
      typeof toleranceOrOptions.minAccuracy === 'number' &&
      Number.isFinite(toleranceOrOptions.minAccuracy)
        ? Math.max(0, Math.min(1, toleranceOrOptions.minAccuracy))
        : tier.minAccuracy;
    return {
      difficulty: tier.id,
      tolerance: tol,
      completionThreshold: threshold,
      minAccuracy: minAcc,
    };
  }
  const safeTolerance = Math.max(0.02, Math.min(0.3, Number(toleranceOrOptions) || DEFAULT_TOLERANCE));
  return {
    difficulty: 'easy',
    tolerance: safeTolerance,
    completionThreshold: COMPLETION_THRESHOLD,
    minAccuracy: 0,
  };
}

/**
 * Pure coverage & precision evaluator for preschool tracing.
 *
 * Evaluates what fraction of the template's resampled guide checkpoints have
 * been covered within normalized Euclidean radius `tolerance` (default `0.12`)
 * AND what fraction of the child's drawn samples stayed inside the corridor
 * (`accuracy`), enforcing stricter accuracy gating on `medium` and `hard` tiers.
 *
 * Backward compatible: passing a numeric 3rd argument preserves exact legacy
 * coverage-only scoring (`minAccuracy = 0`, `completionThreshold = 0.8`).
 *
 * @param {Array<{ x: number, y: number } | [number, number]>} sampledPoints
 * @param {{ strokes: Array<Array<[number, number]>> }} template
 * @param {number | 'easy' | 'medium' | 'hard' | { difficulty?: string, tolerance?: number, completionThreshold?: number, minAccuracy?: number }} [toleranceOrOptions=DEFAULT_TOLERANCE]
 * @returns {{
 *   coverage: number,
 *   coveredCount: number,
 *   totalCheckpoints: number,
 *   coveredMask: boolean[],
 *   accuracy: number,
 *   onPathCount: number,
 *   totalSamples: number,
 *   difficulty: 'easy' | 'medium' | 'hard',
 *   tolerance: number,
 *   completionThreshold: number,
 *   minAccuracy: number,
 *   needsBetterAccuracy: boolean,
 *   completed: boolean
 * }}
 */
export function evaluateTracingProgress(
  sampledPoints,
  template,
  toleranceOrOptions = DEFAULT_TOLERANCE,
) {
  const opts = resolveEvaluationOptions(toleranceOrOptions);
  const checkpoints = sampleTemplateCheckpoints(template);
  const totalCheckpoints = checkpoints.length;
  if (totalCheckpoints === 0) {
    return {
      coverage: 0,
      coveredCount: 0,
      totalCheckpoints: 0,
      coveredMask: [],
      accuracy: 0,
      onPathCount: 0,
      totalSamples: 0,
      difficulty: opts.difficulty,
      tolerance: opts.tolerance,
      completionThreshold: opts.completionThreshold,
      minAccuracy: opts.minAccuracy,
      needsBetterAccuracy: false,
      completed: false,
    };
  }

  const safeTolerance = opts.tolerance;
  const tolSq = safeTolerance * safeTolerance;
  const normalizedSamples = Array.isArray(sampledPoints)
    ? sampledPoints.map(normalizeSamplePoint).filter(Boolean)
    : [];

  const coveredMask = new Array(totalCheckpoints).fill(false);
  let coveredCount = 0;
  let onPathCount = 0;

  if (normalizedSamples.length > 0) {
    for (let i = 0; i < totalCheckpoints; i += 1) {
      const cp = checkpoints[i];
      for (let j = 0; j < normalizedSamples.length; j += 1) {
        const dx = normalizedSamples[j].x - cp.x;
        const dy = normalizedSamples[j].y - cp.y;
        if (dx * dx + dy * dy <= tolSq) {
          coveredMask[i] = true;
          coveredCount += 1;
          break;
        }
      }
    }

    for (let j = 0; j < normalizedSamples.length; j += 1) {
      if (distanceToTemplate(normalizedSamples[j], template) <= safeTolerance) {
        onPathCount += 1;
      }
    }
  }

  const coverage = coveredCount / totalCheckpoints;
  const accuracy = normalizedSamples.length > 0 ? onPathCount / normalizedSamples.length : 0;
  const meetsCoverage = coverage >= opts.completionThreshold;
  const meetsAccuracy = opts.minAccuracy <= 0 || accuracy >= opts.minAccuracy;
  const needsBetterAccuracy = meetsCoverage && !meetsAccuracy;

  return {
    coverage,
    coveredCount,
    totalCheckpoints,
    coveredMask,
    accuracy,
    onPathCount,
    totalSamples: normalizedSamples.length,
    difficulty: opts.difficulty,
    tolerance: safeTolerance,
    completionThreshold: opts.completionThreshold,
    minAccuracy: opts.minAccuracy,
    needsBetterAccuracy,
    completed: meetsCoverage && meetsAccuracy,
  };
}

/**
 * Return the active pack's ordered template list, dynamically switching
 * Letters between 30 BG Cyrillic (`А–Я`) and 26 EN Latin (`A–Z`).
 * @param {'lines'|'shapes'|'challenges'|'numbers'|'letters'} packId
 * @param {'bg'|'en'} lang
 */
export function getTemplatesForPack(packId, lang) {
  if (packId === 'lines') return TRACING_TEMPLATES.lines;
  if (packId === 'shapes') return TRACING_TEMPLATES.shapes;
  if (packId === 'challenges') return TRACING_TEMPLATES.challenges;
  if (packId === 'numbers') return TRACING_TEMPLATES.numbers;
  return lang === 'en' ? TRACING_TEMPLATES.lettersEn : TRACING_TEMPLATES.lettersBg;
}

/**
 * Mount the Stylus & Finger Tracing Studio into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountTracing(container) {
  let activePack = 'lines'; // 'lines' | 'shapes' | 'challenges' | 'numbers' | 'letters'
  let activeIndex = 0;
  let activeDifficulty = loadSavedTracingDifficulty(); // 'easy' | 'medium' | 'hard'
  let activeColor = resolveSafePaletteHex(CRAYON_COLORS[0], {
    tracingOnly: true,
    fallbackHex: CRAYON_COLORS[0],
  });
  let userStrokes = []; // Array<{ color: string, points: Array<{ x: number, y: number, width: number, onPath: boolean }> }>
  let sampledPoints = []; // Normalized points across all drawn strokes
  let completed = false;
  let stars = 0;
  let animRafId = null;
  let pulsePhase = 0;
  let confettiParticles = [];
  let liveFeedback = null; // { cx: number, cy: number, onPath: boolean, farOffTrack: boolean } | null

  const getPackTemplates = () => getTemplatesForPack(activePack, getLang());
  const getCurrentTemplate = () => {
    const list = getPackTemplates();
    return list[activeIndex % list.length] || list[0];
  };
  const getCurrentTier = () => getTracingDifficultyConfig(activeDifficulty);

  const getTemplateTitle = (tpl) => (tpl.labelKey ? t(tpl.labelKey) : tpl.label || '');

  const stopAnimLoop = () => {
    if (animRafId !== null) {
      cancelAnimationFrame(animRafId);
      animRafId = null;
    }
  };

  const resetTrace = () => {
    userStrokes = [];
    sampledPoints = [];
    completed = false;
    confettiParticles = [];
    liveFeedback = null;
  };

  const spawnConfetti = () => {
    const colors = ['#FACC15', '#EF4444', '#22C55E', '#38BDF8', '#EC4899', '#A855F7'];
    confettiParticles = Array.from({ length: 34 }, (_, idx) => {
      const angle = (idx / 34) * Math.PI * 2 + (idx % 3) * 0.14;
      const speed = 2.6 + (idx % 5) * 1.15;
      return {
        x: TRACING_CANVAS_W / 2,
        y: TRACING_CANVAS_H / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.4,
        size: 8 + (idx % 4) * 3,
        color: colors[idx % colors.length],
        life: 1,
      };
    });
  };

  /** Draw a golden sparkle star on Canvas2D at `(cx, cy)`. */
  const drawSparkle = (ctx, cx, cy, r) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.42;
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  /** Update the circular SVG progress ring, percentage label, and gentle accuracy hint cleanly in-place. */
  const syncProgressRing = (evalRes) => {
    const coverage = evalRes.coverage;
    const pct = Math.min(100, Math.round(coverage * 100));
    const circle = container.querySelector('#tracing-ring-progress');
    const textEl = container.querySelector('#tracing-ring-text');
    const hintEl = container.querySelector('#tracing-live-hint');
    const wrapEl = container.querySelector('.tracing-canvas-wrap');

    if (circle) {
      const circumference = 138.23; // 2 * PI * 22
      circle.style.strokeDashoffset = String(circumference * (1 - Math.min(1, coverage)));
      if (evalRes.completed) {
        circle.style.stroke = '#16A34A';
      } else if (evalRes.needsBetterAccuracy) {
        circle.style.stroke = '#F59E0B';
      } else {
        circle.style.stroke = '#4F46E5';
      }
    }
    if (textEl) {
      textEl.textContent = `${pct}%`;
    }
    if (hintEl) {
      const tier = getCurrentTier();
      if (evalRes.needsBetterAccuracy) {
        hintEl.textContent = t('create.tracing.stayOnPathHint');
        hintEl.classList.add('tracing-hint--nudge');
      } else {
        hintEl.textContent = tier.ghostGuide ? t('create.tracing.hintGhost') : t('create.tracing.hint');
        hintEl.classList.remove('tracing-hint--nudge');
      }
    }
    if (wrapEl) {
      const showNudgeBorder = Boolean(
        !completed && ((liveFeedback && liveFeedback.farOffTrack) || evalRes.needsBetterAccuracy),
      );
      wrapEl.classList.toggle('tracing-canvas-wrap--nudge', showNudgeBorder);
      wrapEl.classList.toggle('tracing-canvas-wrap--ghost', getCurrentTier().ghostGuide);
    }
  };

  /** Render the full Tracing Studio Canvas frame (paper lines, tier-adapted guide, waypoints, sparkles, strokes, start dot). */
  const drawCanvasFrame = () => {
    const canvas = container.querySelector('#tracing-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const template = getCurrentTemplate();
    const tier = getCurrentTier();
    const checkpoints = sampleTemplateCheckpoints(template);
    const evalRes = evaluateTracingProgress(sampledPoints, template, activeDifficulty);

    // 1. Warm notebook paper background + gentle preschool writing guidelines
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, TRACING_CANVAS_W, TRACING_CANVAS_H);

    ctx.save();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(40, TRACING_CANVAS_H * 0.18);
    ctx.lineTo(TRACING_CANVAS_W - 40, TRACING_CANVAS_H * 0.18);
    ctx.moveTo(40, TRACING_CANVAS_H * 0.84);
    ctx.lineTo(TRACING_CANVAS_W - 40, TRACING_CANVAS_H * 0.84);
    ctx.stroke();

    ctx.strokeStyle = '#CBD5E1';
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(40, TRACING_CANVAS_H * 0.51);
    ctx.lineTo(TRACING_CANVAS_W - 40, TRACING_CANVAS_H * 0.51);
    ctx.stroke();
    ctx.restore();

    // Find the first stroke that still has uncovered checkpoints
    let targetStrokeIdx = 0;
    if (!completed && template.strokes.length > 0) {
      for (let sIdx = 0; sIdx < template.strokes.length; sIdx += 1) {
        const hasUncovered = checkpoints.some(
          (cp, idx) => cp.strokeIndex === sIdx && !evalRes.coveredMask[idx],
        );
        if (hasUncovered) {
          targetStrokeIdx = sIdx;
          break;
        }
      }
    }

    // 2. Tier-adapted guide track (Easy: bold rail + animated flow; Medium: softer dashed; Hard: Ghost Guide)
    template.strokes.forEach((stroke, sIdx) => {
      if (stroke.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Soft track cushion (omitted in Ghost Guide mode unless completed)
      if (tier.trackHaloWidth > 0 || completed) {
        const haloWidth = completed ? Math.max(24, tier.trackHaloWidth) : tier.trackHaloWidth;
        ctx.strokeStyle = completed
          ? 'rgba(34, 197, 94, 0.22)'
          : tier.id === 'medium'
            ? 'rgba(99, 102, 241, 0.08)'
            : 'rgba(99, 102, 241, 0.12)';
        ctx.lineWidth = haloWidth;
        ctx.setLineDash([]);
        ctx.beginPath();
        stroke.forEach(([nx, ny], idx) => {
          const px = nx * TRACING_CANVAS_W;
          const py = ny * TRACING_CANVAS_H;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      // Dashed guide line (very faint in Ghost Guide mode until completed)
      ctx.globalAlpha = completed ? 1 : tier.guideLineAlpha;
      ctx.strokeStyle = completed ? '#16A34A' : tier.ghostGuide ? '#64748B' : '#94A3B8';
      ctx.lineWidth = completed ? Math.max(6, tier.guideLineWidth) : tier.guideLineWidth;
      ctx.setLineDash(Array.from(tier.guideDash));
      if (!completed && tier.showAnimatedRail && sIdx === targetStrokeIdx) {
        ctx.lineDashOffset = -(pulsePhase * 12) % 32;
      }
      ctx.beginPath();
      stroke.forEach(([nx, ny], idx) => {
        const px = nx * TRACING_CANVAS_W;
        const py = ny * TRACING_CANVAS_H;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    });

    // 2b. Ghost-Guide subtle key anchor / turn waypoints (Hard tier only)
    if (tier.showWaypoints && !completed) {
      const waypoints = getTemplateWaypoints(template);
      const tolSq = tier.tolerance * tier.tolerance;
      waypoints.forEach((wp) => {
        const hit = sampledPoints.some((sp) => {
          const dx = sp.x - wp.x;
          const dy = sp.y - wp.y;
          return dx * dx + dy * dy <= tolSq;
        });
        const wx = wp.x * TRACING_CANVAS_W;
        const wy = wp.y * TRACING_CANVAS_H;
        ctx.save();
        ctx.fillStyle = hit ? 'rgba(34, 197, 94, 0.35)' : 'rgba(99, 102, 241, 0.16)';
        ctx.strokeStyle = hit ? '#16A34A' : 'rgba(99, 102, 241, 0.58)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(wx, wy, wp.kind === 'turn' ? 6 : 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }

    // 3. Child's crayon strokes (subtle warm sparkle glow when inside the corridor)
    userStrokes.forEach((stroke) => {
      if (stroke.points.length === 0) return;
      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (stroke.points.length === 1) {
        const p = stroke.points[0];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (let i = 1; i < stroke.points.length; i += 1) {
          const p0 = stroke.points[i - 1];
          const p1 = stroke.points[i];
          if (p1.onPath) {
            ctx.shadowColor = 'rgba(250, 204, 21, 0.45)';
            ctx.shadowBlur = 6;
          } else {
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
          }
          ctx.lineWidth = p1.width;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    });

    // 4. Golden sparkles on covered guide checkpoints (sampled every 2nd checkpoint so it stays joyful, never noisy)
    for (let i = 0; i < checkpoints.length; i += 2) {
      if (evalRes.coveredMask[i]) {
        const cp = checkpoints[i];
        drawSparkle(ctx, cp.x * TRACING_CANVAS_W, cp.y * TRACING_CANVAS_H, tier.ghostGuide ? 7.5 : 9);
      }
    }

    // 4b. Gentle positive live stylus halo (emerald shimmer on-track; soft amber visual nudge when far off-track)
    if (!completed && liveFeedback) {
      ctx.save();
      if (liveFeedback.farOffTrack) {
        const nudgeR = 20 + Math.sin(pulsePhase * 2) * 3;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
        ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(liveFeedback.cx, liveFeedback.cy, nudgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (liveFeedback.onPath) {
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.48)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(liveFeedback.cx, liveFeedback.cy, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Start marker (+ pulsing halo & directional arrow on Easy; calm start dot on Medium/Hard)
    if (!completed && tier.showStartMarker && template.strokes.length > 0) {
      const activeStroke = template.strokes[targetStrokeIdx];
      if (activeStroke && activeStroke.length >= 2) {
        const sx = activeStroke[0][0] * TRACING_CANVAS_W;
        const sy = activeStroke[0][1] * TRACING_CANVAS_H;
        const nx = activeStroke[1][0] * TRACING_CANVAS_W;
        const ny = activeStroke[1][1] * TRACING_CANVAS_H;
        const angle = Math.atan2(ny - sy, nx - sx);
        const pulse = tier.showAnimatedRail ? 1 + Math.sin(pulsePhase) * 0.18 : 1;

        ctx.save();
        if (tier.showAnimatedRail) {
          // Pulsing green outer halo (Easy tier)
          ctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
          ctx.beginPath();
          ctx.arc(sx, sy, 26 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }

        // Solid green Start Dot (more compact in Ghost Guide mode)
        const dotRadius = tier.ghostGuide ? 10 : tier.id === 'medium' ? 12.5 : 15;
        ctx.fillStyle = tier.ghostGuide ? 'rgba(34, 197, 94, 0.85)' : '#22C55E';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = tier.ghostGuide ? 2.5 : 4;
        ctx.beginPath();
        ctx.arc(sx, sy, dotRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Subtle directional arrow slightly ahead of Start Dot (Easy tier)
        if (tier.showDirectionArrow) {
          const ax = sx + Math.cos(angle) * 34;
          const ay = sy + Math.sin(angle) * 34;
          ctx.translate(ax, ay);
          ctx.rotate(angle);
          ctx.fillStyle = '#16A34A';
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(-6, -8);
          ctx.lineTo(-3, 0);
          ctx.lineTo(-6, 8);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 6. Confetti star burst on completion
    if (confettiParticles.length > 0) {
      confettiParticles.forEach((p) => {
        if (p.life <= 0) return;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    syncProgressRing(evalRes);
  };

  const startAnimLoop = () => {
    stopAnimLoop();
    const tick = () => {
      pulsePhase += 0.08;
      if (confettiParticles.length > 0) {
        let alive = false;
        confettiParticles.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.08;
          p.life -= 0.015;
          if (p.life > 0) alive = true;
        });
        if (!alive) confettiParticles = [];
      }
      drawCanvasFrame();
      animRafId = requestAnimationFrame(tick);
    };
    animRafId = requestAnimationFrame(tick);
  };

  const handleTraceCompleted = () => {
    if (completed) return;
    completed = true;
    liveFeedback = null;
    stars += 1;
    spawnConfetti();
    playCelebrate();
    awardActivityStar('tracing', 1);

    const template = getCurrentTemplate();
    const audioKey = template.audioKey || 'create.tracing.win';
    const fallbackText =
      activePack === 'numbers'
        ? t(`learn.counting.numbers.${template.label}`)
        : activePack === 'letters'
          ? template.label
          : t(audioKey);
    void speakKey(audioKey, fallbackText, getLang());

    const winBox = container.querySelector('#tracing-win-banner');
    if (winBox) {
      winBox.hidden = false;
    }
    const starsChip = container.querySelector('#tracing-stars-chip');
    if (starsChip) {
      starsChip.textContent = t('create.tracing.starsLabel', { count: stars });
    }
  };

  const render = () => {
    stopAnimLoop();
    const list = getPackTemplates();
    if (activeIndex >= list.length) {
      activeIndex = 0;
    }
    const template = getCurrentTemplate();
    const tier = getCurrentTier();
    const title = getTemplateTitle(template);
    const showSvgThumbs = activePack === 'lines' || activePack === 'shapes' || activePack === 'challenges';

    const packButtonsHtml = [
      { id: 'lines', labelKey: 'create.tracing.packs.lines', icon: '〰️' },
      { id: 'shapes', labelKey: 'create.tracing.packs.shapes', icon: '⭐' },
      { id: 'challenges', labelKey: 'create.tracing.packs.challenges', icon: '🚀' },
      { id: 'numbers', labelKey: 'create.tracing.packs.numbers', icon: '🔢' },
      { id: 'letters', labelKey: 'create.tracing.packs.letters', icon: getLang() === 'bg' ? 'АБВ' : 'ABC' },
    ]
      .map(
        (pack) => `
          <button
            type="button"
            class="tier-btn tracing-pack-btn ${pack.id === activePack ? 'active' : ''}"
            data-trace-pack="${pack.id}"
            aria-pressed="${pack.id === activePack ? 'true' : 'false'}"
            aria-label="${t(pack.labelKey)}"
          >
            <span aria-hidden="true">${pack.icon}</span>
            <span class="tracing-pack-label">${t(pack.labelKey)}</span>
          </button>`,
      )
      .join('');

    const tierButtonsHtml = TRACING_DIFFICULTY_ORDER.map((tierId) => {
      const cfg = TRACING_DIFFICULTY_TIERS[tierId];
      const isSelected = tierId === activeDifficulty;
      const ariaLabel = t(cfg.labelKey);
      return `
        <button
          type="button"
          class="tier-btn tracing-tier-btn ${isSelected ? 'active' : ''}"
          data-trace-tier="${tierId}"
          aria-pressed="${isSelected ? 'true' : 'false'}"
          aria-label="${ariaLabel}"
          title="${ariaLabel}"
        >
          <span class="tracing-tier-stars" aria-hidden="true">${cfg.stars}</span>
        </button>`;
    }).join('');

    const itemPillsHtml = list
      .map((item, idx) => {
        const label = item.label || t(item.labelKey);
        const thumbHtml = showSvgThumbs ? renderTracingThumbnailSvg(item) : '';
        return `
          <button
            type="button"
            class="tracing-item-pill ${showSvgThumbs ? 'tracing-item-pill--visual' : ''} ${idx === activeIndex ? 'active' : ''}"
            data-trace-idx="${idx}"
            aria-pressed="${idx === activeIndex ? 'true' : 'false'}"
            aria-label="${label}"
            title="${label}"
          >
            ${thumbHtml}
            <span class="${showSvgThumbs ? 'tracing-pill-label' : ''}">${label}</span>
          </button>`;
      })
      .join('');

    const crayonsHtml = renderPaletteSwatchesHtml(TRACING_COLOR_PALETTE, {
      selectedHex: activeColor,
      dataAttr: 'data-trace-color',
      lang: getLang(),
    });

    const ghostBadgeHtml = tier.ghostGuide
      ? `<span class="tracing-ghost-badge" aria-label="${t('create.tracing.ghostGuideBadge')}"><span aria-hidden="true">👻</span><span class="tracing-ghost-badge-text">${t('create.tracing.ghostGuideBadge')}</span></span>`
      : '';

    container.innerHTML = `
      <div class="tracing-panel">
        <div class="game-controls tracing-top-controls">
          <div class="tracing-pack-group" role="group" aria-label="${t('create.tracing.chooseItem')}">
            ${packButtonsHtml}
          </div>
          <div class="tracing-tier-group" role="group" aria-label="${t('create.tracing.chooseDifficulty')}">
            ${tierButtonsHtml}
          </div>
          <span class="timer-chip" id="tracing-stars-chip">${t('create.tracing.starsLabel', { count: stars })}</span>
        </div>

        <div class="tracing-items-strip" role="group" aria-label="${t('create.tracing.chooseItem')}">
          ${itemPillsHtml}
        </div>

        <div class="tracing-toolbar">
          <div class="tracing-title-group">
            <h2 class="tracing-current-title">${title}</h2>
            ${ghostBadgeHtml}
            <div class="tracing-progress-ring" aria-live="polite">
              <svg viewBox="0 0 54 54" width="54" height="54" aria-hidden="true">
                <circle cx="27" cy="27" r="22" fill="none" stroke="#E2E8F0" stroke-width="6"/>
                <circle
                  id="tracing-ring-progress"
                  cx="27"
                  cy="27"
                  r="22"
                  fill="none"
                  stroke="#4F46E5"
                  stroke-width="6"
                  stroke-linecap="round"
                  stroke-dasharray="138.23"
                  stroke-dashoffset="138.23"
                  transform="rotate(-90 27 27)"
                />
              </svg>
              <span id="tracing-ring-text" class="tracing-ring-text">0%</span>
            </div>
          </div>

          <div class="palette-grid palette-grid--tracing" role="group" aria-label="${t('create.connectDots.colorPalette')}">
            ${crayonsHtml}
          </div>

          <div class="tool-group">
            <button type="button" id="btn-trace-again" class="pill-btn secondary-btn">${t('create.tracing.traceAgain')}</button>
            <button type="button" id="btn-trace-next" class="pill-btn primary-btn">${t('create.tracing.nextBtn')}</button>
          </div>
        </div>

        <p id="tracing-live-hint" class="activity-hint tracing-live-hint" style="margin:0 0 10px;">${tier.ghostGuide ? t('create.tracing.hintGhost') : t('create.tracing.hint')}</p>

        <div class="tracing-canvas-wrap ${tier.ghostGuide ? 'tracing-canvas-wrap--ghost' : ''}">
          <canvas
            id="tracing-canvas"
            class="tracing-canvas"
            width="${TRACING_CANVAS_W}"
            height="${TRACING_CANVAS_H}"
          ></canvas>
        </div>

        <div id="tracing-win-banner" class="celebration-box tracing-win-banner bounce-pop" ${completed ? '' : 'hidden'}>
          <h2 style="margin:0 0 12px; font-size:1.7rem; font-weight:900;">⭐ ${t('create.tracing.win')}</h2>
          <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:12px;">
            <button type="button" id="btn-trace-win-again" class="pill-btn secondary-btn">${t('create.tracing.traceAgain')}</button>
            <button type="button" id="btn-trace-win-next" class="pill-btn primary-btn">${t('create.tracing.nextBtn')}</button>
          </div>
        </div>
      </div>
    `;

    // Wire pack selectors
    container.querySelectorAll('[data-trace-pack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextPack = btn.getAttribute('data-trace-pack');
        if (!nextPack || nextPack === activePack) return;
        playPop();
        activePack = nextPack;
        activeIndex = 0;
        resetTrace();
        render();
      });
    });

    // Wire precision / difficulty tier selectors (⭐ / ⭐⭐ / ⭐⭐⭐)
    container.querySelectorAll('[data-trace-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTier = normalizeTracingDifficulty(btn.getAttribute('data-trace-tier'));
        if (nextTier === activeDifficulty) return;
        playPop();
        activeDifficulty = saveTracingDifficulty(nextTier);
        resetTrace();
        render();
      });
    });

    // Wire individual guide selectors
    container.querySelectorAll('[data-trace-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-trace-idx'));
        if (!Number.isInteger(idx) || idx === activeIndex) return;
        playPop();
        activeIndex = idx;
        resetTrace();
        render();
      });
    });

    // Wire crayon colors
    container.querySelectorAll('[data-trace-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeColor = resolveSafePaletteHex(btn.getAttribute('data-trace-color'), {
          tracingOnly: true,
          fallbackHex: CRAYON_COLORS[0],
        });
        syncPaletteSwatchSelection(container, 'data-trace-color', activeColor, true);
        const lang = getLang();
        const colorAudio = getColorAudioSpec(activeColor, lang);
        if (colorAudio) {
          void announceColorSwatch(colorAudio.audioKey, colorAudio.label, lang);
        } else {
          playPop();
        }
      });
    });

    const onTraceAgain = () => {
      playPop();
      resetTrace();
      const winBox = container.querySelector('#tracing-win-banner');
      if (winBox) winBox.hidden = true;
      drawCanvasFrame();
    };

    const onTraceNext = () => {
      playPop();
      stopSpeech();
      const items = getPackTemplates();
      activeIndex = (activeIndex + 1) % items.length;
      resetTrace();
      render();
    };

    container.querySelector('#btn-trace-again')?.addEventListener('click', onTraceAgain);
    container.querySelector('#btn-trace-win-again')?.addEventListener('click', onTraceAgain);
    container.querySelector('#btn-trace-next')?.addEventListener('click', onTraceNext);
    container.querySelector('#btn-trace-win-next')?.addEventListener('click', onTraceNext);

    // Wire stylus/finger PointerEvent tracing on canvas (`touch-action: none`)
    const canvas = container.querySelector('#tracing-canvas');
    if (canvas) {
      canvas.style.touchAction = 'none';
      const pointerGuard = createPointerGuard();
      let currentStroke = null;
      let lastNormPt = null;

      const toCanvasAndNorm = (event) => {
        const rect = canvas.getBoundingClientRect();
        const normX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        const normY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
        return {
          cx: normX * TRACING_CANVAS_W,
          cy: normY * TRACING_CANVAS_H,
          nx: normX,
          ny: normY,
        };
      };

      const getBrushWidth = (event) => {
        const baseWidth = getCurrentTier().ghostGuide ? 18 : 24;
        if (event.pointerType === 'pen' && typeof event.pressure === 'number' && event.pressure > 0) {
          return Math.max(12, baseWidth * (0.6 + event.pressure * 0.8));
        }
        return baseWidth;
      };

      /** Interpolate normalized samples along fast stylus strokes so coverage is silky smooth. */
      const pushNormalizedSample = (nx, ny) => {
        if (lastNormPt) {
          const dist = Math.hypot(nx - lastNormPt.x, ny - lastNormPt.y);
          const steps = Math.max(1, Math.ceil(dist / 0.018));
          for (let s = 1; s <= steps; s += 1) {
            const f = s / steps;
            sampledPoints.push({
              x: lastNormPt.x + (nx - lastNormPt.x) * f,
              y: lastNormPt.y + (ny - lastNormPt.y) * f,
            });
          }
        } else {
          sampledPoints.push({ x: nx, y: ny });
        }
        lastNormPt = { x: nx, y: ny };
      };

      const updateLiveCorridorStatus = (pt) => {
        const currentTier = getCurrentTier();
        const check = isPointWithinCorridor({ x: pt.nx, y: pt.ny }, getCurrentTemplate(), currentTier.tolerance);
        liveFeedback = {
          cx: pt.cx,
          cy: pt.cy,
          onPath: check.withinCorridor,
          farOffTrack: check.distance > currentTier.offTrackThreshold,
        };
        return check.withinCorridor;
      };

      const checkCompletion = () => {
        if (completed) return;
        const evalRes = evaluateTracingProgress(sampledPoints, getCurrentTemplate(), activeDifficulty);
        if (evalRes.completed) {
          handleTraceCompleted();
        }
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
          console.warn('[KidNet Tracing] setPointerCapture skipped:', error);
        }

        const pt = toCanvasAndNorm(event);
        const width = getBrushWidth(event);
        const onPath = updateLiveCorridorStatus(pt);
        currentStroke = {
          color: activeColor,
          points: [{ x: pt.cx, y: pt.cy, width, onPath }],
        };
        userStrokes.push(currentStroke);
        lastNormPt = null;
        pushNormalizedSample(pt.nx, pt.ny);
        checkCompletion();
        drawCanvasFrame();
      });

      canvas.addEventListener('pointermove', (event) => {
        if (!pointerGuard.handlePointerMove(event) || !currentStroke) return;
        event.preventDefault();
        const pt = toCanvasAndNorm(event);
        const width = getBrushWidth(event);
        const onPath = updateLiveCorridorStatus(pt);
        currentStroke.points.push({ x: pt.cx, y: pt.cy, width, onPath });
        pushNormalizedSample(pt.nx, pt.ny);
        checkCompletion();
      });

      const endStroke = (event) => {
        if (!pointerGuard.handlePointerUp(event)) return;
        currentStroke = null;
        lastNormPt = null;
        liveFeedback = null;
      };
      canvas.addEventListener('pointerup', endStroke);
      canvas.addEventListener('pointercancel', endStroke);
    }

    drawCanvasFrame();
    startAnimLoop();
  };

  render();
  void speakKey('create.tracing.prompt', t('create.tracing.prompt'), getLang());

  return () => {
    stopAnimLoop();
    stopSpeech();
  };
}
