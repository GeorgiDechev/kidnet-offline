/**
 * Offline KidNet — Create Sub-module: Stylus & Finger Tracing Studio.
 *
 * Pre-writing studio for ages 3–6 featuring 4 progressive packs:
 * 1. Lines & Waves (6 paths: horizontal, vertical, zigzag, wave, rainbow arc, spiral)
 * 2. Shapes (5 paths: circle, square, triangle, star, heart)
 * 3. Numbers 1–10 (10 stroke guides reusing existing `learn.counting.numbers.1..10` clips)
 * 4. Letters (language-aware: 30 Bulgarian Cyrillic A–Я when `lang === 'bg'`,
 *    26 English Latin A–Z when `lang === 'en'`, reusing `learn.alphabet.letters.*` clips)
 *
 * Pure exported template data (`TRACING_TEMPLATES`) and coverage evaluator
 * (`sampleTemplateCheckpoints`, `evaluateTracingProgress`) run cleanly in Node
 * unit tests without a DOM.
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

/**
 * Pure coverage evaluator for preschool tracing.
 *
 * Evaluates what fraction of the template's resampled guide checkpoints have
 * been covered within normalized Euclidean radius `tolerance` (default `0.12`).
 *
 * @param {Array<{ x: number, y: number } | [number, number]>} sampledPoints
 * @param {{ strokes: Array<Array<[number, number]>> }} template
 * @param {number} [tolerance=0.12]
 * @returns {{
 *   coverage: number,
 *   coveredCount: number,
 *   totalCheckpoints: number,
 *   coveredMask: boolean[],
 *   completed: boolean
 * }}
 */
export function evaluateTracingProgress(sampledPoints, template, tolerance = DEFAULT_TOLERANCE) {
  const checkpoints = sampleTemplateCheckpoints(template);
  const totalCheckpoints = checkpoints.length;
  if (totalCheckpoints === 0) {
    return {
      coverage: 0,
      coveredCount: 0,
      totalCheckpoints: 0,
      coveredMask: [],
      completed: false,
    };
  }

  const safeTolerance = Math.max(0.02, Math.min(0.3, Number(tolerance) || DEFAULT_TOLERANCE));
  const tolSq = safeTolerance * safeTolerance;
  const normalizedSamples = Array.isArray(sampledPoints)
    ? sampledPoints.map(normalizeSamplePoint).filter(Boolean)
    : [];

  const coveredMask = new Array(totalCheckpoints).fill(false);
  let coveredCount = 0;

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
  }

  const coverage = coveredCount / totalCheckpoints;
  return {
    coverage,
    coveredCount,
    totalCheckpoints,
    coveredMask,
    completed: coverage >= COMPLETION_THRESHOLD,
  };
}

/**
 * Return the active pack's ordered template list, dynamically switching
 * Letters between 30 BG Cyrillic (`А–Я`) and 26 EN Latin (`A–Z`).
 * @param {'lines'|'shapes'|'numbers'|'letters'} packId
 * @param {'bg'|'en'} lang
 */
export function getTemplatesForPack(packId, lang) {
  if (packId === 'lines') return TRACING_TEMPLATES.lines;
  if (packId === 'shapes') return TRACING_TEMPLATES.shapes;
  if (packId === 'numbers') return TRACING_TEMPLATES.numbers;
  return lang === 'en' ? TRACING_TEMPLATES.lettersEn : TRACING_TEMPLATES.lettersBg;
}

/**
 * Mount the Stylus & Finger Tracing Studio into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountTracing(container) {
  let activePack = 'lines'; // 'lines' | 'shapes' | 'numbers' | 'letters'
  let activeIndex = 0;
  let activeColor = resolveSafePaletteHex(CRAYON_COLORS[0], {
    tracingOnly: true,
    fallbackHex: CRAYON_COLORS[0],
  });
  let userStrokes = []; // Array<{ color: string, points: Array<{ x: number, y: number, width: number }> }>
  let sampledPoints = []; // Normalized points across all drawn strokes
  let completed = false;
  let stars = 0;
  let animRafId = null;
  let pulsePhase = 0;
  let confettiParticles = [];

  const getPackTemplates = () => getTemplatesForPack(activePack, getLang());
  const getCurrentTemplate = () => {
    const list = getPackTemplates();
    return list[activeIndex % list.length] || list[0];
  };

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

  /** Update the circular SVG progress ring and percentage label cleanly in-place. */
  const syncProgressRing = (coverage) => {
    const pct = Math.min(100, Math.round(coverage * 100));
    const circle = container.querySelector('#tracing-ring-progress');
    const textEl = container.querySelector('#tracing-ring-text');
    if (circle) {
      const circumference = 138.23; // 2 * PI * 22
      circle.style.strokeDashoffset = String(circumference * (1 - Math.min(1, coverage)));
      circle.style.stroke = coverage >= COMPLETION_THRESHOLD ? '#16A34A' : '#4F46E5';
    }
    if (textEl) {
      textEl.textContent = `${pct}%`;
    }
  };

  /** Render the full Tracing Studio Canvas frame (paper lines, dashed guide, sparkles, strokes, start dot). */
  const drawCanvasFrame = () => {
    const canvas = container.querySelector('#tracing-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const template = getCurrentTemplate();
    const checkpoints = sampleTemplateCheckpoints(template);
    const evalRes = evaluateTracingProgress(sampledPoints, template, DEFAULT_TOLERANCE);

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

    // 2. Soft track halo + thick dashed guide lines
    template.strokes.forEach((stroke) => {
      if (stroke.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Soft wide track cushion
      ctx.strokeStyle = completed ? 'rgba(34, 197, 94, 0.22)' : 'rgba(99, 102, 241, 0.12)';
      ctx.lineWidth = 44;
      ctx.setLineDash([]);
      ctx.beginPath();
      stroke.forEach(([nx, ny], idx) => {
        const px = nx * TRACING_CANVAS_W;
        const py = ny * TRACING_CANVAS_H;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // Thick dashed dotted guide
      ctx.strokeStyle = completed ? '#16A34A' : '#94A3B8';
      ctx.lineWidth = 10;
      ctx.setLineDash([16, 16]);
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

    // 3. Child's crayon strokes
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
        drawSparkle(ctx, cp.x * TRACING_CANVAS_W, cp.y * TRACING_CANVAS_H, 9);
      }
    }

    // 5. Pulsing green Start Dot + directional arrow on the first stroke that still has uncovered checkpoints
    if (!completed && template.strokes.length > 0) {
      let targetStrokeIdx = 0;
      for (let sIdx = 0; sIdx < template.strokes.length; sIdx += 1) {
        const hasUncovered = checkpoints.some(
          (cp, idx) => cp.strokeIndex === sIdx && !evalRes.coveredMask[idx],
        );
        if (hasUncovered) {
          targetStrokeIdx = sIdx;
          break;
        }
      }

      const activeStroke = template.strokes[targetStrokeIdx];
      if (activeStroke && activeStroke.length >= 2) {
        const sx = activeStroke[0][0] * TRACING_CANVAS_W;
        const sy = activeStroke[0][1] * TRACING_CANVAS_H;
        const nx = activeStroke[1][0] * TRACING_CANVAS_W;
        const ny = activeStroke[1][1] * TRACING_CANVAS_H;
        const angle = Math.atan2(ny - sy, nx - sx);
        const pulse = 1 + Math.sin(pulsePhase) * 0.18;

        // Pulsing green outer halo
        ctx.save();
        ctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
        ctx.beginPath();
        ctx.arc(sx, sy, 26 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Solid green Start Dot
        ctx.fillStyle = '#22C55E';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sx, sy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Subtle directional arrow slightly ahead of Start Dot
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

    syncProgressRing(evalRes.coverage);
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
    const title = getTemplateTitle(template);

    const packButtonsHtml = [
      { id: 'lines', labelKey: 'create.tracing.packs.lines', icon: '〰️' },
      { id: 'shapes', labelKey: 'create.tracing.packs.shapes', icon: '⭐' },
      { id: 'numbers', labelKey: 'create.tracing.packs.numbers', icon: '🔢' },
      { id: 'letters', labelKey: 'create.tracing.packs.letters', icon: getLang() === 'bg' ? 'АБВ' : 'ABC' },
    ]
      .map(
        (pack) => `
          <button type="button" class="tier-btn ${pack.id === activePack ? 'active' : ''}" data-trace-pack="${pack.id}">
            <span aria-hidden="true">${pack.icon}</span>
            <span>${t(pack.labelKey)}</span>
          </button>`,
      )
      .join('');

    const itemPillsHtml = list
      .map((item, idx) => {
        const label = item.label || t(item.labelKey);
        return `
          <button
            type="button"
            class="tracing-item-pill ${idx === activeIndex ? 'active' : ''}"
            data-trace-idx="${idx}"
            aria-label="${label}"
          >
            ${label}
          </button>`;
      })
      .join('');

    const crayonsHtml = renderPaletteSwatchesHtml(TRACING_COLOR_PALETTE, {
      selectedHex: activeColor,
      dataAttr: 'data-trace-color',
      lang: getLang(),
    });

    container.innerHTML = `
      <div class="tracing-panel">
        <div class="game-controls">
          ${packButtonsHtml}
          <span class="timer-chip" id="tracing-stars-chip">${t('create.tracing.starsLabel', { count: stars })}</span>
        </div>

        <div class="tracing-items-strip" role="group" aria-label="${t('create.tracing.chooseItem')}">
          ${itemPillsHtml}
        </div>

        <div class="tracing-toolbar">
          <div class="tracing-title-group">
            <h2 class="tracing-current-title">${title}</h2>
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

        <p class="activity-hint" style="margin:0 0 10px;">${t('create.tracing.hint')}</p>

        <div class="tracing-canvas-wrap">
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
        if (event.pointerType === 'pen' && typeof event.pressure === 'number' && event.pressure > 0) {
          return Math.max(14, 24 * (0.6 + event.pressure * 0.8));
        }
        return 24;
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

      const checkCompletion = () => {
        if (completed) return;
        const evalRes = evaluateTracingProgress(sampledPoints, getCurrentTemplate(), DEFAULT_TOLERANCE);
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
        currentStroke = {
          color: activeColor,
          points: [{ x: pt.cx, y: pt.cy, width }],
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
        currentStroke.points.push({ x: pt.cx, y: pt.cy, width });
        pushNormalizedSample(pt.nx, pt.ny);
        checkCompletion();
      });

      const endStroke = (event) => {
        if (!pointerGuard.handlePointerUp(event)) return;
        currentStroke = null;
        lastNormPt = null;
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
