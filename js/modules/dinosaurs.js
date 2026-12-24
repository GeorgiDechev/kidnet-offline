/**
 * Offline KidNet — Module A (PR #13 Wave 3): Dinosaurs & Fossil Dig (`dinosaurs.js`).
 *
 * Features 12 iconic dinosaurs & prehistoric reptiles backed by local offline
 * WebP museum reconstructions/paleoart in `assets/photos/dinosaurs/*.webp`
 * with fail-closed inline SVG fallbacks and Lightbox zoom via `media.js`:
 *
 * 1. Encyclopedia ("Динозаври"):
 *    - Filter by diet (All / Herbivores / Carnivores)
 *    - Photo / Drawing toggle + Lightbox zoom + diet & size badges
 *    - Local BG/EN neural voice narration of name + kid-friendly fact
 *
 * 2. Fossil Dig Mini-Game ("Изкопай фосила"):
 *    - HTML5 `<canvas>` scratch-off using Pointer Events API (`touch-action: none`,
 *      DPR scaling, Lenovo Tab Pen Pro stylus + touch + mouse)
 *    - Stylized SVG fossil skeleton revealed underneath a sandy rock layer via
 *      `destination-out` brushing
 *    - Deterministic `12×8` logical progress grid; clearing >= 65% (or tapping
 *      "Help Brush" for younger toddlers) fades out the sand, plays
 *      `playCelebration()`, reveals the real WebP photo + spoken name & fact,
 *      and offers a quick 3-button identification mini-question or Next Dig
 *    - Completing 3 excavations awards a Sticker Album / Daily Mission star
 *      via `awardActivityStar('dinosaurs', 1)`.
 */

import { getLang, getRaw, t } from '../core/i18n.js';
import { speakKey, stopSpeech } from '../core/audio.js';
import { playTap, playSuccess, playCelebration, playGentleTryAgain } from '../core/sfx.js';
import { awardActivityStar } from '../core/state.js';
import {
  attachMediaBehaviors,
  closePhotoLightbox,
  getMediaMode,
  renderMediaToggleHtml,
  renderMediaVisualHtml,
} from '../core/media.js';

export const DINOSAUR_DIETS = Object.freeze(['all', 'herbivore', 'carnivore']);
export const DINOSAUR_SIZES = Object.freeze(['small', 'medium', 'large', 'giant']);

export const SCRATCH_GRID_COLS = 12;
export const SCRATCH_GRID_ROWS = 8;
export const SCRATCH_COMPLETE_THRESHOLD = 0.65;
export const DIG_ROUNDS_FOR_STAR = 3;

/**
 * Helper to generate a clean, kid-friendly dinosaur SVG drawing fallback.
 * @param {string} bg
 * @param {string} inner
 * @returns {string}
 */
function wrapDinoSvg(bg, inner) {
  return `<svg viewBox="0 0 160 120" width="144" height="108" aria-hidden="true"><rect x="4" y="4" width="152" height="112" rx="22" fill="${bg}"/>${inner}</svg>`;
}

/**
 * Helper to generate a crisp stylized bone-white fossil SVG for the excavation stage.
 * @param {string} bones
 * @returns {string}
 */
function wrapFossilSvg(bones) {
  return `<svg viewBox="0 0 360 240" width="360" height="240" class="dino-fossil-svg" aria-hidden="true">
    <defs>
      <radialGradient id="fossil-rock-bg" cx="50%" cy="48%" r="60%">
        <stop offset="0%" stop-color="#92400E" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="#78350F" stop-opacity="0.32"/>
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="360" height="240" fill="url(#fossil-rock-bg)"/>
    <circle cx="44" cy="40" r="5" fill="#B45309" opacity="0.22"/>
    <circle cx="316" cy="54" r="7" fill="#B45309" opacity="0.18"/>
    <circle cx="66" cy="202" r="6" fill="#92400E" opacity="0.22"/>
    <circle cx="302" cy="196" r="5" fill="#92400E" opacity="0.2"/>
    <g fill="#FEF3C7" stroke="#78350F" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
      ${bones}
    </g>
  </svg>`;
}

/** Complete frozen catalog of 12 iconic dinosaurs & prehistoric reptiles. */
export const DINOSAURS = Object.freeze([
  Object.freeze({
    id: 'trex',
    photoKey: 'dinosaurs.trex',
    diet: 'carnivore',
    size: 'giant',
    audioKey: 'explore.dinosaurs.items.trex',
    svg: wrapDinoSvg(
      '#DCFCE7',
      '<path d="M26 96c18-14 26-30 32-52h38c18 0 28 11 28 22s-10 16-24 16H80l-5 16H56l3-14-24 12z" fill="#16A34A" stroke="#14532D" stroke-width="3.2" stroke-linejoin="round"/><circle cx="102" cy="56" r="4.2" fill="#0F172A"/><path d="M92 71l5 5 5-5 5 5 5-5" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linejoin="round"/><path d="M74 75l10 4" stroke="#14532D" stroke-width="3.2" stroke-linecap="round"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M44 176c34-16 64-34 86-56 26-26 42-48 76-48h46c18 0 30 12 30 24s-12 18-28 18h-38" fill="none" stroke="#FEF3C7" stroke-width="11"/><path d="M44 176c34-16 64-34 86-56 26-26 42-48 76-48h46c18 0 30 12 30 24s-12 18-28 18h-38" fill="none" stroke="#78350F" stroke-width="3"/><ellipse cx="242" cy="92" rx="34" ry="22"/><circle cx="248" cy="86" r="7" fill="#92400E"/><path d="M222 108l6 9 6-9 6 9 6-9 6 9" fill="none" stroke="#FEF3C7" stroke-width="4"/><path d="M134 126l-10 38M152 118l-8 38M170 112l-6 36M188 112l-4 32" fill="none" stroke="#FEF3C7" stroke-width="7"/><path d="M150 156l-12 46h22M174 156l8 46h20" fill="none" stroke="#FEF3C7" stroke-width="9"/>',
    ),
  }),
  Object.freeze({
    id: 'triceratops',
    photoKey: 'dinosaurs.triceratops',
    diet: 'herbivore',
    size: 'large',
    audioKey: 'explore.dinosaurs.items.triceratops',
    svg: wrapDinoSvg(
      '#FEF3C7',
      '<path d="M84 26l-12 38h44l8-26z" fill="#F59E0B" stroke="#92400E" stroke-width="3"/><path d="M30 92c10-26 32-36 60-32l30 14c5 10 0 20-12 20H42z" fill="#D97706" stroke="#92400E" stroke-width="3.2" stroke-linejoin="round"/><path d="M104 56l26-18M114 64l24-8" stroke="#FEF9C3" stroke-width="5.5" stroke-linecap="round"/><circle cx="104" cy="70" r="4" fill="#0F172A"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M52 162c22-36 68-54 126-44" fill="none" stroke="#FEF3C7" stroke-width="11"/><path d="M196 58c-20 8-26 34-18 58h56c18-16 14-48-10-58z"/><path d="M212 90l58-34M224 102l52-18M254 114l22-12" fill="none" stroke="#FEF3C7" stroke-width="8"/><circle cx="222" cy="96" r="7" fill="#92400E"/><path d="M102 132l-4 34M122 124l-2 36M142 122v36M162 122l2 34" fill="none" stroke="#FEF3C7" stroke-width="7"/><path d="M98 164l-8 38h20M176 154l8 48h20" fill="none" stroke="#FEF3C7" stroke-width="9"/>',
    ),
  }),
  Object.freeze({
    id: 'stegosaurus',
    photoKey: 'dinosaurs.stegosaurus',
    diet: 'herbivore',
    size: 'large',
    audioKey: 'explore.dinosaurs.items.stegosaurus',
    svg: wrapDinoSvg(
      '#E0E7FF',
      '<polygon points="48,62 58,34 68,62" fill="#FB923C" stroke="#9A3412" stroke-width="2.5"/><polygon points="68,58 80,26 92,58" fill="#F97316" stroke="#9A3412" stroke-width="2.5"/><polygon points="90,62 102,36 112,62" fill="#FB923C" stroke="#9A3412" stroke-width="2.5"/><path d="M28 94c14-30 40-40 68-34l32 16v18H44z" fill="#22C55E" stroke="#14532D" stroke-width="3.2" stroke-linejoin="round"/><circle cx="118" cy="76" r="3.8" fill="#0F172A"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<polygon points="104,104 118,56 134,104"/><polygon points="142,96 160,44 178,96"/><polygon points="186,98 202,52 218,98"/><polygon points="224,108 238,70 250,108"/><path d="M54 156c42-48 112-60 198-28l44 18" fill="none" stroke="#FEF3C7" stroke-width="11"/><path d="M44 148l-18-16M52 162l-22-4" fill="none" stroke="#FEF3C7" stroke-width="6"/><ellipse cx="298" cy="148" rx="18" ry="11"/><path d="M124 134l-6 66h18M218 134l8 66h18" fill="none" stroke="#FEF3C7" stroke-width="9"/>',
    ),
  }),
  Object.freeze({
    id: 'brachiosaurus',
    photoKey: 'dinosaurs.brachiosaurus',
    diet: 'herbivore',
    size: 'giant',
    audioKey: 'explore.dinosaurs.items.brachiosaurus',
    svg: wrapDinoSvg(
      '#CCFBF1',
      '<path d="M24 98h58l14-56h22l8 12-16 8-14 44H24z" fill="#0D9488" stroke="#115E59" stroke-width="3.2" stroke-linejoin="round"/><circle cx="106" cy="48" r="3.8" fill="#0F172A"/><circle cx="56" cy="80" r="6" fill="#99F6E4" opacity="0.65"/><circle cx="74" cy="70" r="5" fill="#99F6E4" opacity="0.65"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M46 184c32-12 68-22 108-24 24-2 46-46 68-102h34" fill="none" stroke="#FEF3C7" stroke-width="12"/><ellipse cx="266" cy="56" rx="22" ry="13"/><circle cx="270" cy="54" r="4" fill="#92400E"/><path d="M114 160l-6 44h18M188 152l4 52h18" fill="none" stroke="#FEF3C7" stroke-width="10"/><path d="M128 156v24M146 154v26M164 152v26" fill="none" stroke="#FEF3C7" stroke-width="6"/>',
    ),
  }),
  Object.freeze({
    id: 'velociraptor',
    photoKey: 'dinosaurs.velociraptor',
    diet: 'carnivore',
    size: 'small',
    audioKey: 'explore.dinosaurs.items.velociraptor',
    svg: wrapDinoSvg(
      '#FFEDD5',
      '<path d="M22 76l46-4 18-24h28l10 10-20 8-10 24 10 14H86l-8-14-56-6z" fill="#EA580C" stroke="#9A3412" stroke-width="3" stroke-linejoin="round"/><circle cx="104" cy="54" r="3.6" fill="#0F172A"/><path d="M108 42l8-6M114 46l8-4" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M42 126h112c24 0 40-34 68-42h44" fill="none" stroke="#FEF3C7" stroke-width="9"/><ellipse cx="276" cy="84" rx="26" ry="14"/><circle cx="280" cy="81" r="5" fill="#92400E"/><path d="M168 126l-18 52 24 14M188 124l12 52 22 10" fill="none" stroke="#FEF3C7" stroke-width="8"/><path d="M188 188l16-10" fill="none" stroke="#FEF3C7" stroke-width="5"/>',
    ),
  }),
  Object.freeze({
    id: 'ankylosaurus',
    photoKey: 'dinosaurs.ankylosaurus',
    diet: 'herbivore',
    size: 'medium',
    audioKey: 'explore.dinosaurs.items.ankylosaurus',
    svg: wrapDinoSvg(
      '#ECFCCB',
      '<circle cx="28" cy="82" r="10" fill="#65A30D" stroke="#365314" stroke-width="3"/><path d="M36 82h20c10-28 42-34 72-18l8 22H52z" fill="#84CC16" stroke="#365314" stroke-width="3.2" stroke-linejoin="round"/><path d="M62 58l6-10 6 10M82 54l6-10 6 10M102 58l6-10 6 10" fill="#BEF264" stroke="#365314" stroke-width="2.4"/><circle cx="122" cy="76" r="3.6" fill="#0F172A"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<circle cx="56" cy="144" r="18"/><path d="M74 144h56c26-34 86-38 134-10l24 14" fill="none" stroke="#FEF3C7" stroke-width="11"/><path d="M142 110l12-16 12 16M176 104l12-16 12 16M210 108l12-16 12 16"/><ellipse cx="294" cy="146" rx="22" ry="15"/><path d="M146 142l-6 48h18M236 142l6 48h18" fill="none" stroke="#FEF3C7" stroke-width="9"/>',
    ),
  }),
  Object.freeze({
    id: 'diplodocus',
    photoKey: 'dinosaurs.diplodocus',
    diet: 'herbivore',
    size: 'giant',
    audioKey: 'explore.dinosaurs.items.diplodocus',
    svg: wrapDinoSvg(
      '#EDE9FE',
      '<path d="M16 92c28-2 46-20 68-20 22 0 32-24 48-24h12l4 8-14 6c-12 22-24 36-46 36H48z" fill="#7C3AED" stroke="#4C1D95" stroke-width="3" stroke-linejoin="round"/><circle cx="136" cy="52" r="3.2" fill="#0F172A"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M28 176c44-4 76-46 128-46 48 0 88-34 144-44" fill="none" stroke="#FEF3C7" stroke-width="10"/><ellipse cx="308" cy="84" rx="18" ry="10"/><path d="M126 136l-4 58h18M184 132l6 62h18" fill="none" stroke="#FEF3C7" stroke-width="9"/><path d="M142 134v28M158 132v28M172 132v26" fill="none" stroke="#FEF3C7" stroke-width="6"/>',
    ),
  }),
  Object.freeze({
    id: 'spinosaurus',
    photoKey: 'dinosaurs.spinosaurus',
    diet: 'carnivore',
    size: 'giant',
    audioKey: 'explore.dinosaurs.items.spinosaurus',
    svg: wrapDinoSvg(
      '#DBEAFE',
      '<path d="M52 64c8-36 42-40 50-4z" fill="#F97316" stroke="#9A3412" stroke-width="3"/><path d="M22 92c18-10 34-24 46-30h44l24 8-6 12-26 2-12 14H70l2-12-30 10z" fill="#0284C7" stroke="#0C4A6E" stroke-width="3" stroke-linejoin="round"/><circle cx="118" cy="68" r="3.6" fill="#0F172A"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M116 124V58M136 120V46M156 118V42M176 120V48M196 124V64" fill="none" stroke="#FEF3C7" stroke-width="7"/><path d="M44 162c38-14 68-36 112-36h76l58 8" fill="none" stroke="#FEF3C7" stroke-width="11"/><ellipse cx="288" cy="128" rx="34" ry="14"/><circle cx="284" cy="124" r="5" fill="#92400E"/><path d="M148 134l-10 62h22M184 134l8 62h22" fill="none" stroke="#FEF3C7" stroke-width="9"/>',
    ),
  }),
  Object.freeze({
    id: 'pteranodon',
    photoKey: 'dinosaurs.pteranodon',
    diet: 'carnivore',
    size: 'medium',
    audioKey: 'explore.dinosaurs.items.pteranodon',
    svg: wrapDinoSvg(
      '#E0F2FE',
      '<path d="M18 46l56 20 66-26-32 42-32-6-26 16z" fill="#0EA5E9" stroke="#0369A1" stroke-width="3" stroke-linejoin="round"/><path d="M84 52l38 14-30 6-18-14z" fill="#F59E0B" stroke="#92400E" stroke-width="2.5"/><circle cx="94" cy="60" r="3.4" fill="#0F172A"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M32 76l120 48 164-56" fill="none" stroke="#FEF3C7" stroke-width="10"/><path d="M54 88l82 54M294 82l-102 58" fill="none" stroke="#FEF3C7" stroke-width="6"/><polygon points="154,110 210,126 178,136 132,102"/><path d="M164 134l-14 54M182 134l14 54" fill="none" stroke="#FEF3C7" stroke-width="7"/>',
    ),
  }),
  Object.freeze({
    id: 'parasaurolophus',
    photoKey: 'dinosaurs.parasaurolophus',
    diet: 'herbivore',
    size: 'large',
    audioKey: 'explore.dinosaurs.items.parasaurolophus',
    svg: wrapDinoSvg(
      '#FCE7F3',
      '<path d="M98 38l-28-14 14 26z" fill="#EC4899" stroke="#9D174D" stroke-width="3" stroke-linejoin="round"/><path d="M24 94c18-14 34-34 62-34h26l14 12-10 12H92l-6 14H66l2-12-26 10z" fill="#DB2777" stroke="#831843" stroke-width="3" stroke-linejoin="round"/><circle cx="106" cy="68" r="3.6" fill="#0F172A"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M46 168c36-16 66-40 108-42 28-2 48-28 74-36" fill="none" stroke="#FEF3C7" stroke-width="11"/><path d="M226 84l-54-30" fill="none" stroke="#FEF3C7" stroke-width="9"/><ellipse cx="246" cy="96" rx="28" ry="16"/><circle cx="246" cy="92" r="5" fill="#92400E"/><path d="M138 134l-8 62h20M176 134l8 62h20" fill="none" stroke="#FEF3C7" stroke-width="9"/>',
    ),
  }),
  Object.freeze({
    id: 'plesiosaurus',
    photoKey: 'dinosaurs.plesiosaurus',
    diet: 'carnivore',
    size: 'medium',
    audioKey: 'explore.dinosaurs.items.plesiosaurus',
    svg: wrapDinoSvg(
      '#CFFAFE',
      '<path d="M24 84c14-14 38-20 58-10 14-16 24-38 42-38 10 0 14 8 8 14-10 6-18 22-26 36-18 12-50 14-82-2z" fill="#06B6D4" stroke="#155E75" stroke-width="3" stroke-linejoin="round"/><path d="M56 84l-12 20 20-8M84 86l-4 20 18-12" fill="#0891B2" stroke="#155E75" stroke-width="2.5"/><circle cx="122" cy="44" r="3.4" fill="#0F172A"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M42 154c38-18 76-22 114-12 34-24 62-66 112-74" fill="none" stroke="#FEF3C7" stroke-width="10"/><ellipse cx="280" cy="68" rx="22" ry="12"/><ellipse cx="136" cy="144" rx="46" ry="22" fill="none" stroke="#FEF3C7" stroke-width="7"/><path d="M106 164l-26 34 32-12M164 162l-10 38 30-16" fill="none" stroke="#FEF3C7" stroke-width="8"/>',
    ),
  }),
  Object.freeze({
    id: 'iguanodon',
    photoKey: 'dinosaurs.iguanodon',
    diet: 'herbivore',
    size: 'large',
    audioKey: 'explore.dinosaurs.items.iguanodon',
    svg: wrapDinoSvg(
      '#FEF9C3',
      '<path d="M24 94c18-14 36-34 66-32l34 10c6 8 2 18-10 18H90l-4 12H68l2-10-28 8z" fill="#65A30D" stroke="#365314" stroke-width="3.2" stroke-linejoin="round"/><path d="M96 82l12-10" stroke="#FEF9C3" stroke-width="4.5" stroke-linecap="round"/><circle cx="110" cy="72" r="3.8" fill="#0F172A"/>',
    ),
    fossilSvg: wrapFossilSvg(
      '<path d="M46 168c34-16 68-42 116-42h78" fill="none" stroke="#FEF3C7" stroke-width="11"/><ellipse cx="264" cy="122" rx="30" ry="18"/><circle cx="268" cy="118" r="5" fill="#92400E"/><path d="M214 140l20 22 14-14" fill="none" stroke="#FEF3C7" stroke-width="7"/><path d="M136 134l-10 64h22M174 134l8 64h22" fill="none" stroke="#FEF3C7" stroke-width="9"/>',
    ),
  }),
]);

export const DINOSAUR_IDS = Object.freeze(DINOSAURS.map((d) => d.id));
const DINO_BY_ID = new Map(DINOSAURS.map((d) => [d.id, d]));

/**
 * Filter the 12-dinosaur catalog by diet (`'all' | 'herbivore' | 'carnivore'`).
 * Invalid filter values fail closed to `'all'`.
 * @param {string} diet
 * @returns {readonly object[]}
 */
export function filterDinosaursByDiet(diet) {
  if (diet === 'herbivore' || diet === 'carnivore') {
    return DINOSAURS.filter((d) => d.diet === diet);
  }
  return DINOSAURS;
}

/**
 * Create a clean deterministic scratch-off progress grid (`cols × rows`, default `12×8`).
 * @param {number} [cols=SCRATCH_GRID_COLS]
 * @param {number} [rows=SCRATCH_GRID_ROWS]
 * @returns {{ cols: number, rows: number, cells: Uint8Array }}
 */
export function createScratchGrid(cols = SCRATCH_GRID_COLS, rows = SCRATCH_GRID_ROWS) {
  const safeCols = Number.isInteger(cols) && cols > 0 ? cols : SCRATCH_GRID_COLS;
  const safeRows = Number.isInteger(rows) && rows > 0 ? rows : SCRATCH_GRID_ROWS;
  return {
    cols: safeCols,
    rows: safeRows,
    cells: new Uint8Array(safeCols * safeRows),
  };
}

/**
 * Compute deterministic scratch-off reveal percentage & completion state.
 * @param {{ cols: number, rows: number, cells: Uint8Array }} grid
 * @param {number} [threshold=SCRATCH_COMPLETE_THRESHOLD]
 * @returns {{ clearedCells: number, totalCells: number, ratio: number, percent: number, isComplete: boolean }}
 */
export function getScratchProgress(grid, threshold = SCRATCH_COMPLETE_THRESHOLD) {
  if (!grid || !grid.cells || grid.cells.length === 0) {
    return { clearedCells: 0, totalCells: 0, ratio: 0, percent: 0, isComplete: false };
  }
  let clearedCells = 0;
  for (let i = 0; i < grid.cells.length; i += 1) {
    if (grid.cells[i] === 1) {
      clearedCells += 1;
    }
  }
  const totalCells = grid.cells.length;
  const ratio = clearedCells / totalCells;
  return {
    clearedCells,
    totalCells,
    ratio,
    percent: Math.round(ratio * 100),
    isComplete: ratio >= threshold,
  };
}

/**
 * Mark grid cells cleared by a circular brush centered at normalized `(normX, normY)` in `[0..1]`.
 * @param {{ cols: number, rows: number, cells: Uint8Array }} grid
 * @param {number} normX
 * @param {number} normY
 * @param {number} [radiusNorm=0.13]
 * @returns {{ newlyCleared: number, clearedCells: number, totalCells: number, ratio: number, percent: number, isComplete: boolean }}
 */
export function markScratchBrush(grid, normX, normY, radiusNorm = 0.13) {
  if (!grid || !grid.cells || !Number.isFinite(normX) || !Number.isFinite(normY)) {
    return { newlyCleared: 0, ...getScratchProgress(grid) };
  }
  const cx = Math.max(0, Math.min(1, normX));
  const cy = Math.max(0, Math.min(1, normY));
  const r = Math.max(0.02, Math.min(1, Number.isFinite(radiusNorm) ? radiusNorm : 0.13));
  const rSq = r * r;
  const aspect = grid.cols / grid.rows;

  let newlyCleared = 0;
  for (let row = 0; row < grid.rows; row += 1) {
    const cellY = (row + 0.5) / grid.rows;
    const dy = (cellY - cy) / aspect;
    for (let col = 0; col < grid.cols; col += 1) {
      const idx = row * grid.cols + col;
      if (grid.cells[idx] === 1) {
        continue;
      }
      const cellX = (col + 0.5) / grid.cols;
      const dx = cellX - cx;
      if (dx * dx + dy * dy <= rSq) {
        grid.cells[idx] = 1;
        newlyCleared += 1;
      }
    }
  }
  return { newlyCleared, ...getScratchProgress(grid) };
}

/**
 * Interpolate a pointer stroke from `(x0, y0)` to `(x1, y1)` across the scratch grid
 * so fast stylus strokes never skip cells.
 * @param {{ cols: number, rows: number, cells: Uint8Array }} grid
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} [radiusNorm=0.13]
 */
export function markScratchStroke(grid, x0, y0, x1, y1, radiusNorm = 0.13) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / 0.04));
  let newlyCleared = 0;
  for (let i = 0; i <= steps; i += 1) {
    const frac = i / steps;
    const res = markScratchBrush(
      grid,
      x0 + (x1 - x0) * frac,
      y0 + (y1 - y0) * frac,
      radiusNorm,
    );
    newlyCleared += res.newlyCleared;
  }
  return { newlyCleared, ...getScratchProgress(grid) };
}

/**
 * Mark 100% of the scratch grid cleared (used by the kid-friendly "Help Brush" button).
 * @param {{ cols: number, rows: number, cells: Uint8Array }} grid
 */
export function clearScratchGrid(grid) {
  if (grid && grid.cells) {
    grid.cells.fill(1);
  }
  return getScratchProgress(grid);
}

/**
 * Build a deterministic 3-choice identification mini-question for a discovered dinosaur.
 * Guarantees 3 unique valid dinosaur IDs including `targetDinoId`.
 * @param {string} targetDinoId
 * @param {number} [seed=0]
 * @returns {{ targetId: string, choices: string[] }}
 */
export function buildFossilQuizQuestion(targetDinoId, seed = 0) {
  const safeTarget = DINO_BY_ID.has(targetDinoId) ? targetDinoId : DINOSAURS[0].id;
  const others = DINOSAUR_IDS.filter((id) => id !== safeTarget);
  const s = Math.abs(Math.floor(seed)) >>> 0;
  const idxA = (s * 5 + 3) % others.length;
  let idxB = (s * 7 + 5) % others.length;
  if (idxB === idxA) {
    idxB = (idxA + 1) % others.length;
  }
  const choices = [safeTarget, others[idxA], others[idxB]];
  // Deterministic rotation so target is not always in slot 0
  const rot = (s + safeTarget.length) % 3;
  const rotated = [choices[rot], choices[(rot + 1) % 3], choices[(rot + 2) % 3]];
  return { targetId: safeTarget, choices: rotated };
}

/**
 * Paint a warm layered sandstone/desert sand texture onto the scratch-off canvas.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cssWidth
 * @param {number} cssHeight
 */
function paintSandOverlay(ctx, cssWidth, cssHeight) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const grad = ctx.createLinearGradient(0, 0, cssWidth, cssHeight);
  grad.addColorStop(0, '#F59E0B');
  grad.addColorStop(0.5, '#D97706');
  grad.addColorStop(1, '#B45309');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  // Subtle wavy sand strata lines
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.28)';
  ctx.lineWidth = 4;
  for (let row = 1; row <= 5; row += 1) {
    const baseY = (cssHeight / 6) * row;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= cssWidth; x += 40) {
      ctx.lineTo(x, baseY + Math.sin(x * 0.03 + row) * 5);
    }
    ctx.stroke();
  }

  // Deterministic sand speckles & tiny pebbles
  let s = 4219;
  for (let i = 0; i < 95; i += 1) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const px = ((s >>> 8) % 1000) / 1000 * cssWidth;
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const py = ((s >>> 8) % 1000) / 1000 * cssHeight;
    const rad = 1.5 + (s % 4);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 243, 199, 0.42)' : 'rgba(120, 53, 15, 0.25)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Friendly center hint icon (magnifying glass / brush silhouette)
  ctx.fillStyle = 'rgba(255, 251, 235, 0.65)';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🖌️  🦴', cssWidth / 2, cssHeight / 2);
  ctx.restore();
}

/**
 * Mount the Dinosaurs Encyclopedia & Fossil Dig activity into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountDinosaurs(container) {
  let submode = 'encyclopedia'; // 'encyclopedia' | 'dig'
  let activeDiet = 'all';
  let selectedId = DINOSAURS[0].id;

  // Fossil Dig state
  let digOrderOffset = 0;
  let digIndex = 0;
  let digsCompletedInRound = 0;
  let digRevealed = false;
  let digQuizAnswered = false;
  let digRoundFinished = false;
  let scratchGrid = createScratchGrid();
  let canvasCleanup = null;

  const detachCanvas = () => {
    if (canvasCleanup) {
      canvasCleanup();
      canvasCleanup = null;
    }
  };

  const getCurrentDigDino = () => DINOSAURS[(digOrderOffset + digIndex) % DINOSAURS.length];

  const speakDino = (dinoId) => {
    const dino = DINO_BY_ID.get(dinoId);
    if (!dino) return;
    const data = getRaw(dino.audioKey);
    const name = data && typeof data.name === 'string' ? data.name : dino.id;
    const fact = data && typeof data.fact === 'string' ? data.fact : '';
    void speakKey(dino.audioKey, `${name}. ${fact}`, getLang());
  };

  const renderEncyclopedia = (host) => {
    const mediaMode = getMediaMode();
    const filtered = filterDinosaursByDiet(activeDiet);
    if (!filtered.some((d) => d.id === selectedId)) {
      selectedId = filtered[0].id;
    }
    const activeDino = DINO_BY_ID.get(selectedId) || DINOSAURS[0];
    const activeName = t(`${activeDino.audioKey}.name`);
    const activeFact = t(`${activeDino.audioKey}.fact`);

    const filtersHtml = DINOSAUR_DIETS.map(
      (diet) => `
        <button
          type="button"
          class="tier-btn ${diet === activeDiet ? 'active' : ''}"
          data-dino-diet="${diet}"
        >${t(`explore.dinosaurs.filters.${diet}`)}</button>`,
    ).join('');

    const cardsHtml = filtered
      .map((dino) => {
        const name = t(`${dino.audioKey}.name`);
        const dietBadge = dino.diet === 'herbivore' ? '🌿' : '🥩';
        return `
          <button
            type="button"
            class="dino-card ${dino.id === selectedId ? 'selected' : ''}"
            data-dino-id="${dino.id}"
            aria-label="${name}"
          >
            <span class="dino-card-art">
              ${renderMediaVisualHtml({
                photoKey: dino.photoKey,
                alt: name,
                fallbackSvg: dino.svg,
                mode: mediaMode,
                variant: 'thumb',
              })}
            </span>
            <span class="dino-card-name">${name}</span>
            <span class="dino-card-tag dino-diet-${dino.diet}">${dietBadge} ${t(`explore.dinosaurs.diets.${dino.diet}`)}</span>
          </button>`;
      })
      .join('');

    host.innerHTML = `
      <div class="encyclopedia-toolbar">
        <div class="game-controls" style="margin:0;">${filtersHtml}</div>
        ${renderMediaToggleHtml(mediaMode)}
      </div>
      <div class="dino-hero-card" aria-live="polite">
        <div class="dino-hero-art">
          ${renderMediaVisualHtml({
            photoKey: activeDino.photoKey,
            alt: activeName,
            title: activeName,
            fallbackSvg: activeDino.svg,
            mode: mediaMode,
            variant: 'hero',
            zoomable: mediaMode === 'photo',
          })}
        </div>
        <div class="dino-hero-body">
          <h2 class="dino-hero-title">${activeName}</h2>
          <div class="dino-badges-row">
            <span class="dino-badge dino-diet-${activeDino.diet}">
              ${activeDino.diet === 'herbivore' ? '🌿' : '🥩'} ${t('explore.dinosaurs.badges.dietLabel')}: ${t(`explore.dinosaurs.diets.${activeDino.diet}`)}
            </span>
            <span class="dino-badge dino-size-badge">
              📏 ${t('explore.dinosaurs.badges.sizeLabel')}: ${t(`explore.dinosaurs.sizes.${activeDino.size}`)}
            </span>
          </div>
          <p class="dino-hero-fact">${activeFact}</p>
          <button type="button" id="btn-dino-listen" class="pill-btn accent-btn">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>
              <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
            </svg>
            <span>${t('common.listen')}</span>
          </button>
        </div>
      </div>
      <div class="dino-grid">${cardsHtml}</div>
    `;

    attachMediaBehaviors(host, {
      onModeChange: () => renderEncyclopedia(host),
      onSpeak: () => speakDino(selectedId),
      getFallbackSvg: (photoKey) => {
        const id = photoKey.split('.')[1];
        return DINO_BY_ID.get(id)?.svg || '';
      },
    });

    host.querySelectorAll('[data-dino-diet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextDiet = btn.getAttribute('data-dino-diet');
        if (!nextDiet || nextDiet === activeDiet) return;
        playTap();
        activeDiet = nextDiet;
        renderEncyclopedia(host);
      });
    });

    host.querySelectorAll('.dino-card[data-dino-id]').forEach((card) => {
      card.addEventListener('click', () => {
        const nextId = card.getAttribute('data-dino-id');
        if (!nextId) return;
        playTap();
        selectedId = nextId;
        renderEncyclopedia(host);
        speakDino(selectedId);
      });
    });

    host.querySelector('#btn-dino-listen')?.addEventListener('click', () => {
      playTap();
      speakDino(selectedId);
    });
  };

  const renderDigView = (host) => {
    detachCanvas();
    const dino = getCurrentDigDino();
    const dinoName = t(`${dino.audioKey}.name`);
    const dinoFact = t(`${dino.audioKey}.fact`);
    const progress = getScratchProgress(scratchGrid);
    const quizQ = buildFossilQuizQuestion(dino.id, digIndex + digOrderOffset);

    if (digRoundFinished) {
      host.innerHTML = `
        <div class="celebration-box">
          <div style="font-size:3rem; margin-bottom:6px;">🦕⭐🦴</div>
          <h2 style="margin:0 0 10px; font-size:1.85rem; font-weight:900;">${t('explore.dinosaurs.digRoundComplete')}</h2>
          <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap; margin-top:16px;">
            <button type="button" id="btn-dig-restart" class="pill-btn primary-btn">${t('explore.dinosaurs.playAgainBtn')}</button>
            <button type="button" id="btn-dig-to-enc" class="pill-btn secondary-btn">${t('explore.dinosaurs.modeEncyclopedia')}</button>
          </div>
        </div>
      `;
      host.querySelector('#btn-dig-restart')?.addEventListener('click', () => {
        playTap();
        digOrderOffset = (digOrderOffset + DIG_ROUNDS_FOR_STAR) % DINOSAURS.length;
        digIndex = 0;
        digsCompletedInRound = 0;
        digRevealed = false;
        digQuizAnswered = false;
        digRoundFinished = false;
        scratchGrid = createScratchGrid();
        renderDigView(host);
        void speakKey('explore.dinosaurs.digPrompt', t('explore.dinosaurs.digPrompt'), getLang());
      });
      host.querySelector('#btn-dig-to-enc')?.addEventListener('click', () => {
        playTap();
        submode = 'encyclopedia';
        renderShell();
      });
      return;
    }

    const revealHtml = digRevealed
      ? `
        <div class="dino-reveal-panel bounce-pop" aria-live="polite">
          <div class="dino-reveal-top">
            <div class="dino-reveal-photo">
              ${renderMediaVisualHtml({
                photoKey: dino.photoKey,
                alt: dinoName,
                title: dinoName,
                fallbackSvg: dino.svg,
                mode: 'photo',
                variant: 'hero',
                zoomable: true,
              })}
            </div>
            <div class="dino-reveal-info">
              <h3 class="dino-reveal-title">🎉 ${t('explore.dinosaurs.discoveredTitle', { name: dinoName })}</h3>
              <p class="dino-hero-fact">${dinoFact}</p>
              <div style="display:flex; flex-wrap:wrap; gap:10px;">
                <button type="button" id="btn-dig-speak-dino" class="pill-btn accent-btn">${t('common.listen')}</button>
                <button type="button" id="btn-dig-next" class="pill-btn primary-btn">${t('explore.dinosaurs.nextDigBtn')}</button>
              </div>
            </div>
          </div>
          <div class="dino-dig-quiz">
            <p class="dino-dig-quiz-prompt">${t('explore.dinosaurs.quizPrompt')}</p>
            <div class="dino-dig-quiz-choices">
              ${quizQ.choices
                .map(
                  (choiceId) => `
                    <button
                      type="button"
                      class="pill-btn secondary-btn dino-dig-choice ${digQuizAnswered && choiceId === quizQ.targetId ? 'is-correct' : ''}"
                      data-dig-choice="${choiceId}"
                    >${t(`explore.dinosaurs.items.${choiceId}.name`)}</button>`,
                )
                .join('')}
            </div>
            <div id="dino-dig-quiz-feedback" class="feedback-banner" aria-live="polite"></div>
          </div>
        </div>
      `
      : '';

    host.innerHTML = `
      <div class="dino-dig-header">
        <div class="dino-dig-meta">
          <span class="quiz-progress">${t('explore.dinosaurs.digCounter', { done: digsCompletedInRound, total: DIG_ROUNDS_FOR_STAR })}</span>
          <span id="dino-dig-percent" class="timer-chip">${t('explore.dinosaurs.digProgress', { percent: progress.percent })}</span>
        </div>
        <div class="dino-dig-actions">
          <button type="button" id="btn-dig-help" class="pill-btn accent-btn" ${digRevealed ? 'hidden' : ''}>
            🖌️ ${t('explore.dinosaurs.helpBrushBtn')}
          </button>
        </div>
      </div>

      <p class="activity-hint" style="margin:0 0 12px;">${t('explore.dinosaurs.digPrompt')}</p>

      <div class="dino-dig-progress-track" aria-hidden="true">
        <div id="dino-dig-progress-bar" class="dino-dig-progress-bar" style="width:${progress.percent}%"></div>
      </div>

      <div class="dino-dig-stage ${digRevealed ? 'is-revealed' : ''}" id="dino-dig-stage">
        <div class="dino-fossil-layer">${dino.fossilSvg}</div>
        <canvas id="dino-scratch-canvas" class="dino-scratch-canvas" aria-label="${t('explore.dinosaurs.digPrompt')}"></canvas>
      </div>

      ${revealHtml}
    `;

    if (digRevealed) {
      attachMediaBehaviors(host, {
        onSpeak: () => speakDino(dino.id),
        getFallbackSvg: () => dino.svg,
      });

      host.querySelector('#btn-dig-speak-dino')?.addEventListener('click', () => {
        playTap();
        speakDino(dino.id);
      });

      host.querySelector('#btn-dig-next')?.addEventListener('click', () => {
        playTap();
        if (digsCompletedInRound >= DIG_ROUNDS_FOR_STAR) {
          digRoundFinished = true;
          renderDigView(host);
          return;
        }
        digIndex += 1;
        digRevealed = false;
        digQuizAnswered = false;
        scratchGrid = createScratchGrid();
        renderDigView(host);
      });

      host.querySelectorAll('.dino-dig-choice[data-dig-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = btn.getAttribute('data-dig-choice');
          const fb = host.querySelector('#dino-dig-quiz-feedback');
          if (picked === quizQ.targetId) {
            digQuizAnswered = true;
            btn.classList.add('is-correct');
            playSuccess();
            if (fb) {
              fb.className = 'feedback-banner ok';
              fb.textContent = t('explore.dinosaurs.quizCorrect');
            }
          } else {
            btn.classList.add('is-wrong');
            playGentleTryAgain();
            if (fb) {
              fb.className = 'feedback-banner try';
              fb.textContent = t('explore.dinosaurs.quizTryAgain');
            }
          }
        });
      });
      return;
    }

    const triggerReveal = () => {
      if (digRevealed) return;
      digRevealed = true;
      digsCompletedInRound += 1;
      playCelebration();
      if (digsCompletedInRound >= DIG_ROUNDS_FOR_STAR) {
        awardActivityStar('dinosaurs', 1);
      }
      renderDigView(host);
      speakDino(dino.id);
    };

    host.querySelector('#btn-dig-help')?.addEventListener('click', () => {
      playTap();
      clearScratchGrid(scratchGrid);
      triggerReveal();
    });

    // Attach DPR-scaled HTML5 canvas scratch-off with Pointer Events
    const stage = host.querySelector('#dino-dig-stage');
    const canvas = host.querySelector('#dino-scratch-canvas');
    if (!stage || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cssWidth = Math.max(300, stage.clientWidth || 540);
    let cssHeight = Math.max(200, stage.clientHeight || 360);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintSandOverlay(ctx, cssWidth, cssHeight);

    let activePointerId = null;
    let lastPos = null;

    const getCanvasCoords = (event) => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || cssWidth;
      const h = rect.height || cssHeight;
      const x = Math.max(0, Math.min(w, event.clientX - rect.left));
      const y = Math.max(0, Math.min(h, event.clientY - rect.top));
      return {
        x: (x / w) * cssWidth,
        y: (y / h) * cssHeight,
        normX: x / w,
        normY: y / h,
      };
    };

    const updateProgressUi = (prog) => {
      const pctEl = host.querySelector('#dino-dig-percent');
      const barEl = host.querySelector('#dino-dig-progress-bar');
      if (pctEl) {
        pctEl.textContent = t('explore.dinosaurs.digProgress', { percent: prog.percent });
      }
      if (barEl) {
        barEl.style.width = `${prog.percent}%`;
      }
    };

    const eraseAt = (fromPos, toPos, pointerType) => {
      const brushRadiusPx = pointerType === 'pen' ? 30 : 34;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = brushRadiusPx * 2;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.fillStyle = 'rgba(0,0,0,1)';
      ctx.beginPath();
      if (fromPos) {
        ctx.moveTo(fromPos.x, fromPos.y);
        ctx.lineTo(toPos.x, toPos.y);
        ctx.stroke();
      } else {
        ctx.arc(toPos.x, toPos.y, brushRadiusPx, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const radiusNorm = Math.max(0.09, Math.min(0.18, brushRadiusPx / Math.max(1, cssWidth)));
      const prog = fromPos
        ? markScratchStroke(scratchGrid, fromPos.normX, fromPos.normY, toPos.normX, toPos.normY, radiusNorm)
        : markScratchBrush(scratchGrid, toPos.normX, toPos.normY, radiusNorm);
      updateProgressUi(prog);
      if (prog.isComplete) {
        triggerReveal();
      }
    };

    const onPointerDown = (event) => {
      if (digRevealed) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      activePointerId = event.pointerId;
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (error) {
        console.warn('[KidNet Dinosaurs] setPointerCapture skipped:', error);
      }
      const pos = getCanvasCoords(event);
      lastPos = pos;
      eraseAt(null, pos, event.pointerType);
    };

    const onPointerMove = (event) => {
      if (digRevealed || activePointerId === null || event.pointerId !== activePointerId) {
        return;
      }
      event.preventDefault();
      const pos = getCanvasCoords(event);
      eraseAt(lastPos, pos, event.pointerType);
      lastPos = pos;
    };

    const onPointerEnd = (event) => {
      if (activePointerId !== null && event.pointerId === activePointerId) {
        activePointerId = null;
        lastPos = null;
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);

    canvasCleanup = () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerEnd);
    };
  };

  const renderShell = () => {
    detachCanvas();
    container.innerHTML = `
      <div class="module-panel dino-module">
        <div class="dino-mode-bar" role="tablist">
          <button
            type="button"
            class="pill-btn ${submode === 'encyclopedia' ? 'primary-btn' : 'secondary-btn'}"
            data-dino-mode="encyclopedia"
          >🦕 ${t('explore.dinosaurs.modeEncyclopedia')}</button>
          <button
            type="button"
            class="pill-btn ${submode === 'dig' ? 'primary-btn' : 'secondary-btn'}"
            data-dino-mode="dig"
          >🦴 ${t('explore.dinosaurs.modeDig')}</button>
        </div>
        <div id="dino-mode-host"></div>
      </div>
    `;

    container.querySelectorAll('[data-dino-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-dino-mode');
        if (!nextMode || nextMode === submode) return;
        playTap();
        stopSpeech();
        submode = nextMode;
        if (submode === 'dig' && !digRevealed && !digRoundFinished) {
          scratchGrid = createScratchGrid();
        }
        renderShell();
        if (submode === 'dig') {
          void speakKey('explore.dinosaurs.digPrompt', t('explore.dinosaurs.digPrompt'), getLang());
        } else {
          void speakKey('explore.dinosaurs.prompt', t('explore.dinosaurs.prompt'), getLang());
        }
      });
    });

    const host = container.querySelector('#dino-mode-host');
    if (!host) return;
    if (submode === 'encyclopedia') {
      renderEncyclopedia(host);
    } else {
      renderDigView(host);
    }
  };

  renderShell();
  void speakKey('explore.dinosaurs.prompt', t('explore.dinosaurs.prompt'), getLang());

  return () => {
    detachCanvas();
    closePhotoLightbox();
    stopSpeech();
  };
}
