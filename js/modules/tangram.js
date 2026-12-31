/**
 * Offline KidNet — Module C1 (PR #15 Wave 4): Montessori Tangram & Geometric Builder (`tangram.js`).
 *
 * Calm "digital wooden toy" (0 new photos, 100% inline SVG + Pointer Events):
 * - 8 kid-friendly silhouettes (House, Rocket, Fish, Cat, Pine Tree, Boat,
 *   Butterfly, Dinosaur) composed of 4 to 6 chunky colorful geometric pieces
 *   tailored to 3–6-year-old fine motor skills.
 * - Reuses existing neural MP3 figure names (`create.connectDots.figures.*`)
 *   plus 1 compact prompt clip (`play.tangram.prompt`).
 * - 2 modes:
 *   1. "Build the Figure" ("Сглоби фигурата"): translucent target silhouette
 *      with dashed slots; supports Pointer Events dragging (`touch-action: none`)
 *      AND tap-select -> tap-slot accessibility. Magnetic snap within child-
 *      friendly tolerance (`TANGRAM_SNAP_RADIUS`) plays `playTap()`/`playSuccess()`.
 *      Every 2 completed silhouettes awards a star via `awardActivityStar('tangram', 1)`.
 *   2. "Free Builder" ("Свободен конструктор"): open-ended Montessori sandbox
 *      (no scores, no errors) where children arrange wooden geometric shapes,
 *      rotate them by 45°/90°, recolor them, and clear the board with 1 tap.
 */

import { getLang, t } from '../core/i18n.js';
import { speakKey, stopSpeech } from '../core/audio.js';
import { playTap, playSuccess, playCelebration } from '../core/sfx.js';
import { awardActivityStar } from '../core/state.js';

export const TANGRAM_BOARD_WIDTH = 400;
export const TANGRAM_BOARD_HEIGHT = 320;
export const TANGRAM_SNAP_RADIUS = 48;
export const TANGRAM_FIGURES_PER_STAR = 2;

export const TANGRAM_BUILD_DIFFICULTIES = Object.freeze([
  Object.freeze({
    id: 'guided',
    stars: '⭐',
    shadowMode: false,
    labelKey: 'play.tangram.tiers.guided',
  }),
  Object.freeze({
    id: 'shadow',
    stars: '⭐⭐⭐',
    shadowMode: true,
    labelKey: 'play.tangram.tiers.shadow',
  }),
]);

export const TANGRAM_SHAPE_TYPES = Object.freeze([
  'triangle',
  'square',
  'rect',
  'rhombus',
  'circle',
]);

/** Warm Montessori wooden block color palette for Free Builder mode. */
export const TANGRAM_WOOD_COLORS = Object.freeze([
  '#EF4444', // red
  '#F97316', // orange
  '#FACC15', // yellow
  '#22C55E', // green
  '#06B6D4', // teal
  '#3B82F6', // blue
  '#A855F7', // purple
  '#EC4899', // pink
]);

/**
 * Eight kid-friendly silhouettes (4–6 pieces each) with strictly bounded board
 * coordinates (`[0..400] x [0..320]`).
 */
export const TANGRAM_SILHOUETTES = Object.freeze([
  Object.freeze({
    id: 'house',
    audioKey: 'create.connectDots.figures.house',
    labelKey: 'play.tangram.figures.house',
    icon: '🏠',
    slots: Object.freeze([
      Object.freeze({ slotId: 'wall', shape: 'square', w: 120, h: 110, x: 200, y: 215, rotation: 0, color: '#FACC15' }),
      Object.freeze({ slotId: 'roof', shape: 'triangle', w: 164, h: 86, x: 200, y: 117, rotation: 0, color: '#EF4444' }),
      Object.freeze({ slotId: 'door', shape: 'rect', w: 36, h: 56, x: 176, y: 242, rotation: 0, color: '#3B82F6' }),
      Object.freeze({ slotId: 'window', shape: 'square', w: 32, h: 32, x: 230, y: 200, rotation: 0, color: '#38BDF8' }),
    ]),
  }),
  Object.freeze({
    id: 'rocket',
    audioKey: 'create.connectDots.figures.rocket',
    labelKey: 'play.tangram.figures.rocket',
    icon: '🚀',
    slots: Object.freeze([
      Object.freeze({ slotId: 'body', shape: 'rect', w: 76, h: 124, x: 200, y: 184, rotation: 0, color: '#3B82F6' }),
      Object.freeze({ slotId: 'nose', shape: 'triangle', w: 80, h: 68, x: 200, y: 88, rotation: 0, color: '#EF4444' }),
      Object.freeze({ slotId: 'fin_left', shape: 'triangle', w: 52, h: 64, x: 138, y: 224, rotation: 0, color: '#F97316' }),
      Object.freeze({ slotId: 'fin_right', shape: 'triangle', w: 52, h: 64, x: 262, y: 224, rotation: 0, color: '#F97316' }),
      Object.freeze({ slotId: 'porthole', shape: 'circle', w: 38, h: 38, x: 200, y: 166, rotation: 0, color: '#38BDF8' }),
    ]),
  }),
  Object.freeze({
    id: 'fish',
    audioKey: 'create.connectDots.figures.fish',
    labelKey: 'play.tangram.figures.fish',
    icon: '🐟',
    slots: Object.freeze([
      Object.freeze({ slotId: 'body', shape: 'rhombus', w: 144, h: 98, x: 180, y: 166, rotation: 0, color: '#06B6D4' }),
      Object.freeze({ slotId: 'tail', shape: 'triangle', w: 68, h: 82, x: 282, y: 166, rotation: 270, color: '#F97316' }),
      Object.freeze({ slotId: 'fin', shape: 'triangle', w: 58, h: 42, x: 180, y: 104, rotation: 0, color: '#FACC15' }),
      Object.freeze({ slotId: 'eye', shape: 'circle', w: 26, h: 26, x: 142, y: 156, rotation: 0, color: '#1E293B' }),
    ]),
  }),
  Object.freeze({
    id: 'cat',
    audioKey: 'create.connectDots.figures.cat',
    labelKey: 'play.tangram.figures.cat',
    icon: '🐱',
    slots: Object.freeze([
      Object.freeze({ slotId: 'head', shape: 'circle', w: 84, h: 84, x: 200, y: 116, rotation: 0, color: '#FB923C' }),
      Object.freeze({ slotId: 'ear_left', shape: 'triangle', w: 38, h: 42, x: 166, y: 68, rotation: -18, color: '#F97316' }),
      Object.freeze({ slotId: 'ear_right', shape: 'triangle', w: 38, h: 42, x: 234, y: 68, rotation: 18, color: '#F97316' }),
      Object.freeze({ slotId: 'body', shape: 'square', w: 96, h: 96, x: 200, y: 212, rotation: 0, color: '#FDBA74' }),
      Object.freeze({ slotId: 'tail', shape: 'triangle', w: 46, h: 72, x: 272, y: 220, rotation: 45, color: '#EA580C' }),
    ]),
  }),
  Object.freeze({
    id: 'pine_tree',
    audioKey: 'create.connectDots.figures.pine_tree',
    labelKey: 'play.tangram.figures.pine_tree',
    icon: '🌲',
    slots: Object.freeze([
      Object.freeze({ slotId: 'top', shape: 'triangle', w: 86, h: 66, x: 200, y: 82, rotation: 0, color: '#4ADE80' }),
      Object.freeze({ slotId: 'middle', shape: 'triangle', w: 128, h: 78, x: 200, y: 144, rotation: 0, color: '#22C55E' }),
      Object.freeze({ slotId: 'bottom', shape: 'triangle', w: 168, h: 86, x: 200, y: 208, rotation: 0, color: '#16A34A' }),
      Object.freeze({ slotId: 'trunk', shape: 'rect', w: 40, h: 52, x: 200, y: 274, rotation: 0, color: '#92400E' }),
    ]),
  }),
  Object.freeze({
    id: 'boat',
    audioKey: 'create.connectDots.figures.boat',
    labelKey: 'play.tangram.figures.boat',
    icon: '⛵',
    slots: Object.freeze([
      Object.freeze({ slotId: 'hull', shape: 'rect', w: 196, h: 56, x: 200, y: 236, rotation: 0, color: '#D97706' }),
      Object.freeze({ slotId: 'sail_big', shape: 'triangle', w: 96, h: 116, x: 166, y: 146, rotation: 0, color: '#EF4444' }),
      Object.freeze({ slotId: 'sail_small', shape: 'triangle', w: 74, h: 88, x: 246, y: 160, rotation: 0, color: '#38BDF8' }),
      Object.freeze({ slotId: 'window', shape: 'circle', w: 28, h: 28, x: 200, y: 236, rotation: 0, color: '#FEF08A' }),
    ]),
  }),
  Object.freeze({
    id: 'butterfly',
    audioKey: 'create.connectDots.figures.butterfly',
    labelKey: 'play.tangram.figures.butterfly',
    icon: '🦋',
    slots: Object.freeze([
      Object.freeze({ slotId: 'body', shape: 'rect', w: 28, h: 124, x: 200, y: 164, rotation: 0, color: '#7C3AED' }),
      Object.freeze({ slotId: 'head', shape: 'circle', w: 34, h: 34, x: 200, y: 88, rotation: 0, color: '#FACC15' }),
      Object.freeze({ slotId: 'wing_left', shape: 'rhombus', w: 108, h: 108, x: 132, y: 156, rotation: -12, color: '#EC4899' }),
      Object.freeze({ slotId: 'wing_right', shape: 'rhombus', w: 108, h: 108, x: 268, y: 156, rotation: 12, color: '#EC4899' }),
      Object.freeze({ slotId: 'spot', shape: 'circle', w: 30, h: 30, x: 200, y: 164, rotation: 0, color: '#FDE047' }),
    ]),
  }),
  Object.freeze({
    id: 'dinosaur',
    audioKey: 'create.connectDots.figures.dinosaur',
    labelKey: 'play.tangram.figures.dinosaur',
    icon: '🦕',
    slots: Object.freeze([
      Object.freeze({ slotId: 'body', shape: 'rect', w: 124, h: 74, x: 188, y: 188, rotation: 0, color: '#22C55E' }),
      Object.freeze({ slotId: 'neck', shape: 'rect', w: 38, h: 84, x: 254, y: 132, rotation: 10, color: '#16A34A' }),
      Object.freeze({ slotId: 'head', shape: 'circle', w: 52, h: 52, x: 276, y: 84, rotation: 0, color: '#4ADE80' }),
      Object.freeze({ slotId: 'tail', shape: 'triangle', w: 76, h: 48, x: 98, y: 194, rotation: 270, color: '#15803D' }),
      Object.freeze({ slotId: 'leg_back', shape: 'square', w: 34, h: 52, x: 146, y: 250, rotation: 0, color: '#16A34A' }),
      Object.freeze({ slotId: 'leg_front', shape: 'square', w: 34, h: 52, x: 226, y: 250, rotation: 0, color: '#16A34A' }),
    ]),
  }),
  Object.freeze({
    id: 'robot',
    audioKey: 'create.connectDots.figures.robot',
    labelKey: 'play.tangram.figures.robot',
    icon: '🤖',
    slots: Object.freeze([
      Object.freeze({ slotId: 'head', shape: 'square', w: 72, h: 64, x: 200, y: 88, rotation: 0, color: '#38BDF8' }),
      Object.freeze({ slotId: 'antenna', shape: 'circle', w: 28, h: 28, x: 200, y: 42, rotation: 0, color: '#FACC15' }),
      Object.freeze({ slotId: 'body', shape: 'rect', w: 108, h: 104, x: 200, y: 174, rotation: 0, color: '#3B82F6' }),
      Object.freeze({ slotId: 'arm_left', shape: 'rect', w: 48, h: 28, x: 120, y: 162, rotation: 0, color: '#F97316' }),
      Object.freeze({ slotId: 'arm_right', shape: 'rect', w: 48, h: 28, x: 280, y: 162, rotation: 0, color: '#F97316' }),
      Object.freeze({ slotId: 'legs', shape: 'rect', w: 92, h: 56, x: 200, y: 256, rotation: 0, color: '#6366F1' }),
    ]),
  }),
  Object.freeze({
    id: 'train',
    audioKey: 'create.connectDots.figures.train',
    labelKey: 'play.tangram.figures.train',
    icon: '🚂',
    slots: Object.freeze([
      Object.freeze({ slotId: 'boiler', shape: 'rect', w: 146, h: 74, x: 158, y: 190, rotation: 0, color: '#EF4444' }),
      Object.freeze({ slotId: 'cab', shape: 'square', w: 84, h: 102, x: 274, y: 176, rotation: 0, color: '#3B82F6' }),
      Object.freeze({ slotId: 'roof', shape: 'triangle', w: 104, h: 42, x: 274, y: 104, rotation: 0, color: '#FACC15' }),
      Object.freeze({ slotId: 'chimney', shape: 'rect', w: 34, h: 52, x: 124, y: 126, rotation: 0, color: '#334155' }),
      Object.freeze({ slotId: 'wheel_front', shape: 'circle', w: 56, h: 56, x: 136, y: 256, rotation: 0, color: '#F97316' }),
      Object.freeze({ slotId: 'wheel_back', shape: 'circle', w: 64, h: 64, x: 266, y: 252, rotation: 0, color: '#F97316' }),
    ]),
  }),
  Object.freeze({
    id: 'castle',
    audioKey: 'create.connectDots.figures.castle',
    labelKey: 'play.tangram.figures.castle',
    icon: '🏰',
    slots: Object.freeze([
      Object.freeze({ slotId: 'wall_mid', shape: 'square', w: 116, h: 116, x: 200, y: 214, rotation: 0, color: '#FACC15' }),
      Object.freeze({ slotId: 'tower_left', shape: 'rect', w: 62, h: 146, x: 110, y: 199, rotation: 0, color: '#FDBA74' }),
      Object.freeze({ slotId: 'tower_right', shape: 'rect', w: 62, h: 146, x: 290, y: 199, rotation: 0, color: '#FDBA74' }),
      Object.freeze({ slotId: 'roof_left', shape: 'triangle', w: 78, h: 64, x: 110, y: 94, rotation: 0, color: '#EF4444' }),
      Object.freeze({ slotId: 'roof_right', shape: 'triangle', w: 78, h: 64, x: 290, y: 94, rotation: 0, color: '#EF4444' }),
      Object.freeze({ slotId: 'gate', shape: 'rect', w: 46, h: 62, x: 200, y: 241, rotation: 0, color: '#92400E' }),
    ]),
  }),
  Object.freeze({
    id: 'owl',
    audioKey: 'create.connectDots.figures.owl',
    labelKey: 'play.tangram.figures.owl',
    icon: '🦉',
    slots: Object.freeze([
      Object.freeze({ slotId: 'body', shape: 'circle', w: 112, h: 120, x: 200, y: 204, rotation: 0, color: '#A855F7' }),
      Object.freeze({ slotId: 'head', shape: 'circle', w: 96, h: 80, x: 200, y: 112, rotation: 0, color: '#C084FC' }),
      Object.freeze({ slotId: 'ear_left', shape: 'triangle', w: 38, h: 42, x: 164, y: 66, rotation: -16, color: '#7E22CE' }),
      Object.freeze({ slotId: 'ear_right', shape: 'triangle', w: 38, h: 42, x: 236, y: 66, rotation: 16, color: '#7E22CE' }),
      Object.freeze({ slotId: 'wing_left', shape: 'rhombus', w: 64, h: 92, x: 134, y: 202, rotation: 14, color: '#F59E0B' }),
      Object.freeze({ slotId: 'wing_right', shape: 'rhombus', w: 64, h: 92, x: 266, y: 202, rotation: -14, color: '#F59E0B' }),
    ]),
  }),
]);

export const TANGRAM_SILHOUETTE_IDS = Object.freeze(TANGRAM_SILHOUETTES.map((s) => s.id));
const SILHOUETTE_BY_ID = new Map(TANGRAM_SILHOUETTES.map((s) => [s.id, s]));

/** Preset geometric templates offered in Free Builder mode. */
export const TANGRAM_FREE_TEMPLATES = Object.freeze([
  Object.freeze({ id: 'tri_big', shape: 'triangle', w: 92, h: 82, color: '#EF4444' }),
  Object.freeze({ id: 'tri_small', shape: 'triangle', w: 62, h: 56, color: '#F97316' }),
  Object.freeze({ id: 'sq', shape: 'square', w: 72, h: 72, color: '#FACC15' }),
  Object.freeze({ id: 'rect', shape: 'rect', w: 106, h: 54, color: '#3B82F6' }),
  Object.freeze({ id: 'rhombus', shape: 'rhombus', w: 92, h: 76, color: '#22C55E' }),
  Object.freeze({ id: 'circle', shape: 'circle', w: 70, h: 70, color: '#A855F7' }),
]);

/**
 * Look up a silhouette definition by ID.
 * @param {string} id
 */
export function getSilhouetteById(id) {
  return SILHOUETTE_BY_ID.get(id) || null;
}

/**
 * Verify whether a board coordinate `(x, y)` lies strictly inside the valid SVG board.
 * @param {number} x
 * @param {number} y
 * @returns {boolean}
 */
export function isPointInBoard(x, y) {
  return (
    typeof x === 'number' &&
    Number.isFinite(x) &&
    typeof y === 'number' &&
    Number.isFinite(y) &&
    x >= 0 &&
    x <= TANGRAM_BOARD_WIDTH &&
    y >= 0 &&
    y <= TANGRAM_BOARD_HEIGHT
  );
}

/**
 * Clamp a coordinate safely inside the visible board margins.
 * @param {number} x
 * @param {number} y
 * @returns {{ x: number, y: number }}
 */
export function clampBoardPoint(x, y) {
  const safeX = typeof x === 'number' && Number.isFinite(x) ? x : TANGRAM_BOARD_WIDTH / 2;
  const safeY = typeof y === 'number' && Number.isFinite(y) ? y : TANGRAM_BOARD_HEIGHT / 2;
  return {
    x: Math.max(24, Math.min(TANGRAM_BOARD_WIDTH - 24, Math.round(safeX * 10) / 10)),
    y: Math.max(24, Math.min(TANGRAM_BOARD_HEIGHT - 24, Math.round(safeY * 10) / 10)),
  };
}

/**
 * Normalize piece rotation by `stepDeg` (default 45°) cleanly into `[0..359]`.
 * @param {number} angleDeg
 * @param {number} [stepDeg=45]
 * @returns {number}
 */
export function rotatePieceAngle(angleDeg, stepDeg = 45) {
  const base = typeof angleDeg === 'number' && Number.isFinite(angleDeg) ? angleDeg : 0;
  const step = typeof stepDeg === 'number' && Number.isFinite(stepDeg) ? stepDeg : 45;
  return (((base + step) % 360) + 360) % 360;
}

/**
 * Pure check whether `piece` is shape- and size-compatible with target `slot`.
 * Allows identical symmetric pieces (e.g. left/right fins, ears, legs) to snap
 * cleanly into either matching slot.
 *
 * @param {{ slotId?: string, shape: string, w: number, h: number }} piece
 * @param {{ slotId: string, shape: string, w: number, h: number }} slot
 * @returns {boolean}
 */
export function isPieceCompatibleWithSlot(piece, slot) {
  if (!piece || !slot || piece.shape !== slot.shape) {
    return false;
  }
  if (piece.slotId && piece.slotId === slot.slotId) {
    return true;
  }
  return Math.abs(piece.w - slot.w) <= 10 && Math.abs(piece.h - slot.h) <= 10;
}

/**
 * Find the closest unplaced compatible target slot within `snapRadius` of `(dropX, dropY)`.
 * Returns the matched slot object or `null` fail-closed.
 *
 * @param {typeof TANGRAM_SILHOUETTES[number]} silhouette
 * @param {{ slotId?: string, shape: string, w: number, h: number }} piece
 * @param {Iterable<string>} placedSlotIds
 * @param {number} dropX
 * @param {number} dropY
 * @param {number} [snapRadius=TANGRAM_SNAP_RADIUS]
 */
export function findMatchingSlot(
  silhouette,
  piece,
  placedSlotIds,
  dropX,
  dropY,
  snapRadius = TANGRAM_SNAP_RADIUS,
) {
  if (
    !silhouette ||
    !Array.isArray(silhouette.slots) ||
    !piece ||
    typeof dropX !== 'number' ||
    !Number.isFinite(dropX) ||
    typeof dropY !== 'number' ||
    !Number.isFinite(dropY)
  ) {
    return null;
  }
  const placedSet = placedSlotIds instanceof Set ? placedSlotIds : new Set(placedSlotIds || []);
  const radius =
    typeof snapRadius === 'number' && Number.isFinite(snapRadius) && snapRadius > 0
      ? snapRadius
      : TANGRAM_SNAP_RADIUS;

  let bestSlot = null;
  let bestDist = Infinity;

  for (const slot of silhouette.slots) {
    if (placedSet.has(slot.slotId)) {
      continue;
    }
    if (!isPieceCompatibleWithSlot(piece, slot)) {
      continue;
    }
    const dx = dropX - slot.x;
    const dy = dropY - slot.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= radius && dist < bestDist) {
      bestDist = dist;
      bestSlot = slot;
    }
  }

  return bestSlot;
}

/**
 * Return true iff every slot in `silhouette` has been placed.
 * @param {typeof TANGRAM_SILHOUETTES[number]} silhouette
 * @param {Iterable<string>} placedSlotIds
 * @returns {boolean}
 */
export function isSilhouetteComplete(silhouette, placedSlotIds) {
  if (!silhouette || !Array.isArray(silhouette.slots) || silhouette.slots.length === 0) {
    return false;
  }
  const placedSet = placedSlotIds instanceof Set ? placedSlotIds : new Set(placedSlotIds || []);
  return silhouette.slots.every((slot) => placedSet.has(slot.slotId));
}

/**
 * Render the SVG geometry element centered at `(0, 0)` for a geometric piece.
 * @param {{ shape: string, w: number, h: number }} item
 * @param {{ fill: string, stroke: string, strokeWidth?: number, dash?: string, opacity?: number }} style
 * @returns {string}
 */
export function renderShapeSvgElement(item, style) {
  const hw = item.w / 2;
  const hh = item.h / 2;
  const fill = style.fill;
  const stroke = style.stroke;
  const sw = style.strokeWidth ?? 3;
  const dashAttr = style.dash ? ` stroke-dasharray="${style.dash}"` : '';
  const opAttr = typeof style.opacity === 'number' ? ` opacity="${style.opacity}"` : '';

  switch (item.shape) {
    case 'triangle':
      return `<polygon points="0,${-hh} ${hw},${hh} ${-hw},${hh}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"${dashAttr}${opAttr}/>`;
    case 'square':
    case 'rect':
      return `<rect x="${-hw}" y="${-hh}" width="${item.w}" height="${item.h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"${dashAttr}${opAttr}/>`;
    case 'rhombus':
      return `<polygon points="0,${-hh} ${hw},0 0,${hh} ${-hw},0" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"${dashAttr}${opAttr}/>`;
    case 'circle':
    default:
      return `<ellipse cx="0" cy="0" rx="${hw}" ry="${hh}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dashAttr}${opAttr}/>`;
  }
}

/**
 * Pure SVG markup builder for Build-the-Figure slots.
 * - Guided mode (`shadowMode: false`): displays dashed internal guide outlines per slot.
 * - Shadow-Only Hard Mode (`shadowMode: true`): hides every internal dividing line via
 *   a two-pass unified outer silhouette (outer contour stroke + flat unified shadow fill),
 *   rendering transparent hit areas for unplaced slots and full-color placed pieces on top.
 *
 * @param {typeof TANGRAM_SILHOUETTES[number]} silhouette
 * @param {Iterable<string>} placedSlotIds
 * @param {{ shadowMode?: boolean, selectedPiece?: object | null }} [options]
 * @returns {string}
 */
export function renderTangramBuildSlotsMarkup(
  silhouette,
  placedSlotIds,
  { shadowMode = false, selectedPiece = null } = {},
) {
  if (!silhouette || !Array.isArray(silhouette.slots)) {
    return '';
  }
  const placedSet = placedSlotIds instanceof Set ? placedSlotIds : new Set(placedSlotIds || []);

  if (!shadowMode) {
    return silhouette.slots
      .map((slot) => {
        const isPlaced = placedSet.has(slot.slotId);
        const isCompatibleHint =
          !isPlaced && selectedPiece && isPieceCompatibleWithSlot(selectedPiece, slot);
        const style = isPlaced
          ? { fill: slot.color, stroke: '#1E293B', strokeWidth: 3.2, opacity: 1 }
          : {
              fill: isCompatibleHint ? 'rgba(99, 102, 241, 0.22)' : 'rgba(148, 163, 184, 0.20)',
              stroke: isCompatibleHint ? '#4F46E5' : '#64748B',
              strokeWidth: isCompatibleHint ? 3.5 : 2.6,
              dash: '8 6',
              opacity: 1,
            };

        return `
          <g
            class="tangram-slot ${isPlaced ? 'is-placed' : 'is-open'} ${isCompatibleHint ? 'is-target-hint' : ''}"
            data-slot-id="${slot.slotId}"
            transform="translate(${slot.x}, ${slot.y}) rotate(${slot.rotation || 0})"
            style="cursor:${isPlaced ? 'default' : 'pointer'};"
          >
            ${renderShapeSvgElement(slot, style)}
          </g>`;
      })
      .join('');
  }

  // Pass 1 & 2: Unified outer silhouette contour with ZERO internal dividing lines.
  const outerHaloHtml = silhouette.slots
    .map(
      (slot) => `
        <g transform="translate(${slot.x}, ${slot.y}) rotate(${slot.rotation || 0})">
          ${renderShapeSvgElement(slot, {
            fill: 'none',
            stroke: '#1E293B',
            strokeWidth: 10,
            opacity: 0.9,
          })}
        </g>`,
    )
    .join('');

  const unifiedShadowFillHtml = silhouette.slots
    .map(
      (slot) => `
        <g transform="translate(${slot.x}, ${slot.y}) rotate(${slot.rotation || 0})">
          ${renderShapeSvgElement(slot, {
            fill: '#475569',
            stroke: '#475569',
            strokeWidth: 2,
            opacity: 1,
          })}
        </g>`,
    )
    .join('');

  // Pass 3: Transparent interactive hit areas for unplaced slots (no internal guides revealed).
  const openHitAreasHtml = silhouette.slots
    .filter((slot) => !placedSet.has(slot.slotId))
    .map(
      (slot) => `
        <g
          class="tangram-slot is-open is-shadow-slot"
          data-slot-id="${slot.slotId}"
          transform="translate(${slot.x}, ${slot.y}) rotate(${slot.rotation || 0})"
          style="cursor:pointer;"
        >
          ${renderShapeSvgElement(slot, {
            fill: 'transparent',
            stroke: 'none',
            strokeWidth: 0,
            opacity: 1,
          })}
        </g>`,
    )
    .join('');

  // Pass 4: Placed pieces rendered on top in full wooden color.
  const placedPiecesHtml = silhouette.slots
    .filter((slot) => placedSet.has(slot.slotId))
    .map(
      (slot) => `
        <g
          class="tangram-slot is-placed"
          data-slot-id="${slot.slotId}"
          transform="translate(${slot.x}, ${slot.y}) rotate(${slot.rotation || 0})"
          style="cursor:default;"
        >
          ${renderShapeSvgElement(slot, {
            fill: slot.color,
            stroke: '#1E293B',
            strokeWidth: 3.2,
            opacity: 1,
          })}
        </g>`,
    )
    .join('');

  return `
    <g class="tangram-shadow-silhouette" data-shadow-mode="true" aria-hidden="true">
      <g class="tangram-shadow-outline">${outerHaloHtml}</g>
      <g class="tangram-shadow-fill">${unifiedShadowFillHtml}</g>
    </g>
    ${openHitAreasHtml}
    ${placedPiecesHtml}
  `;
}

/** Render a standalone miniature preview SVG for a tray piece button. */
function renderTrayPiecePreview(slot) {
  const pad = 16;
  const maxDim = Math.max(slot.w, slot.h) + pad * 2;
  const half = maxDim / 2;
  return `<svg viewBox="${-half} ${-half} ${maxDim} ${maxDim}" width="64" height="64" aria-hidden="true">
    <g transform="rotate(${slot.rotation || 0})">
      ${renderShapeSvgElement(slot, { fill: slot.color, stroke: '#1E293B', strokeWidth: 3.5 })}
    </g>
  </svg>`;
}

/**
 * Mount the Montessori Tangram & Geometric Builder inside `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountTangram(container) {
  let mode = 'build'; // 'build' | 'free'
  let shadowMode = false; // false = Guided (⭐), true = Shadow-Only Hard Mode (⭐⭐⭐)
  let activeFigureIndex = 0;
  let placedSlotIds = new Set();
  let placedPieceIds = new Set(); // piece index strings
  let selectedTrayIndex = null;
  let figureSolved = false;
  let figuresCompletedCount = 0;

  // Free Builder state (open-ended Montessori wooden blocks)
  let freeCounter = 1;
  let freePieces = [
    { id: 'free_1', shape: 'triangle', w: 92, h: 82, x: 160, y: 130, rotation: 0, color: '#EF4444' },
    { id: 'free_2', shape: 'square', w: 72, h: 72, x: 160, y: 207, rotation: 0, color: '#FACC15' },
    { id: 'free_3', shape: 'circle', w: 64, h: 64, x: 270, y: 120, rotation: 0, color: '#38BDF8' },
  ];
  let selectedFreeId = 'free_1';

  // Active drag state (shared cleanly between modes)
  let activeDrag = null;
  let windowMoveHandler = null;
  let windowUpHandler = null;

  const detachDragListeners = () => {
    if (windowMoveHandler) {
      window.removeEventListener('pointermove', windowMoveHandler);
      windowMoveHandler = null;
    }
    if (windowUpHandler) {
      window.removeEventListener('pointerup', windowUpHandler);
      window.removeEventListener('pointercancel', windowUpHandler);
      windowUpHandler = null;
    }
    activeDrag = null;
  };

  const getActiveSilhouette = () => TANGRAM_SILHOUETTES[activeFigureIndex] || TANGRAM_SILHOUETTES[0];

  const resetCurrentFigure = () => {
    detachDragListeners();
    placedSlotIds = new Set();
    placedPieceIds = new Set();
    selectedTrayIndex = null;
    figureSolved = false;
  };

  const toSvgCoords = (svgEl, clientX, clientY) => {
    const rect = svgEl.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return { x: TANGRAM_BOARD_WIDTH / 2, y: TANGRAM_BOARD_HEIGHT / 2 };
    }
    return {
      x: ((clientX - rect.left) / rect.width) * TANGRAM_BOARD_WIDTH,
      y: ((clientY - rect.top) / rect.height) * TANGRAM_BOARD_HEIGHT,
    };
  };

  const handlePiecePlaced = (pieceIdx, matchedSlot) => {
    const silhouette = getActiveSilhouette();
    placedSlotIds.add(matchedSlot.slotId);
    placedPieceIds.add(String(pieceIdx));
    selectedTrayIndex = null;

    if (isSilhouetteComplete(silhouette, placedSlotIds)) {
      figureSolved = true;
      figuresCompletedCount += 1;
      playSuccess();
      if (figuresCompletedCount % TANGRAM_FIGURES_PER_STAR === 0) {
        playCelebration();
        awardActivityStar('tangram', 1);
      }
      void speakKey(silhouette.audioKey, t(silhouette.labelKey), getLang());
    } else {
      playTap();
    }
    render();
  };

  const renderBuildMode = () => {
    const silhouette = getActiveSilhouette();
    const selectedPiece =
      selectedTrayIndex !== null ? silhouette.slots[selectedTrayIndex] : null;

    const difficultyBtnsHtml = TANGRAM_BUILD_DIFFICULTIES.map((tier) => {
      const isActive = tier.shadowMode === shadowMode;
      return `
        <button
          type="button"
          class="tier-btn tangram-tier-btn ${isActive ? 'active' : ''}"
          data-tangram-shadow="${tier.shadowMode ? 'true' : 'false'}"
          aria-pressed="${isActive ? 'true' : 'false'}"
          aria-label="${t(tier.labelKey)}"
        >
          <span class="tier-stars" aria-hidden="true">${tier.stars}</span>
          <span class="tier-icon" aria-hidden="true">${tier.shadowMode ? '🌑' : '📐'}</span>
          <span class="tier-text-label">${t(tier.labelKey)}</span>
        </button>`;
    }).join('');

    const figureTabsHtml = TANGRAM_SILHOUETTES.map(
      (fig, idx) => `
        <button
          type="button"
          class="tangram-fig-btn ${idx === activeFigureIndex ? 'active' : ''}"
          data-tangram-fig="${idx}"
          aria-pressed="${idx === activeFigureIndex ? 'true' : 'false'}"
        >
          <span aria-hidden="true">${fig.icon}</span>
          <span>${t(fig.labelKey)}</span>
        </button>`,
    ).join('');

    const slotsSvgHtml = renderTangramBuildSlotsMarkup(silhouette, placedSlotIds, {
      shadowMode,
      selectedPiece,
    });

    const dragPreviewHtml =
      activeDrag && activeDrag.mode === 'build'
        ? `<g transform="translate(${activeDrag.x}, ${activeDrag.y}) rotate(${activeDrag.piece.rotation || 0})" class="tangram-drag-ghost">
            ${renderShapeSvgElement(activeDrag.piece, {
              fill: activeDrag.piece.color,
              stroke: '#1E293B',
              strokeWidth: 3.5,
              opacity: 0.92,
            })}
          </g>`
        : '';

    const trayHtml = silhouette.slots
      .map((piece, idx) => {
        const used = placedPieceIds.has(String(idx));
        const isSelected = selectedTrayIndex === idx;
        return `
          <button
            type="button"
            class="tangram-tray-piece ${used ? 'is-used' : ''} ${isSelected ? 'is-selected' : ''}"
            data-tray-idx="${idx}"
            ${used || figureSolved ? 'disabled' : ''}
            aria-label="${t(`play.tangram.shapes.${piece.shape}`)}"
          >
            ${renderTrayPiecePreview(piece)}
          </button>`;
      })
      .join('');

    const solvedBanner = figureSolved
      ? `
        <div class="celebration-box tangram-win-banner bounce-pop">
          <h3 style="margin:0 0 6px; font-size:1.55rem; font-weight:900;">
            ${silhouette.icon} ${t('play.tangram.figureComplete', { name: t(silhouette.labelKey) })}
          </h3>
          <div class="tool-group" style="justify-content:center; margin-top:10px;">
            <button type="button" id="btn-tangram-next" class="pill-btn primary-btn">${t('play.tangram.nextFigureBtn')}</button>
            <button type="button" id="btn-tangram-replay" class="pill-btn secondary-btn">${t('common.playAgain')}</button>
          </div>
        </div>`
      : `<p class="activity-hint" style="margin:8px 0 0;">${t('play.tangram.buildHint')}</p>`;

    return `
      <div class="tangram-tier-bar" role="group" aria-label="${t('play.tangram.chooseDifficulty')}">
        ${difficultyBtnsHtml}
      </div>

      <div class="tangram-fig-bar" role="group" aria-label="${t('play.tangram.chooseFigure')}">
        ${figureTabsHtml}
      </div>

      <div class="tangram-workspace">
        <div class="tangram-board-wrap ${figureSolved ? 'is-solved' : ''} ${shadowMode ? 'is-shadow-mode' : ''}">
          <svg
            id="tangram-board-svg"
            class="tangram-board-svg"
            viewBox="0 0 ${TANGRAM_BOARD_WIDTH} ${TANGRAM_BOARD_HEIGHT}"
            role="img"
            aria-label="${t(silhouette.labelKey)}"
          >
            <rect x="6" y="6" width="${TANGRAM_BOARD_WIDTH - 12}" height="${TANGRAM_BOARD_HEIGHT - 12}" rx="22" fill="#FFFBEB" stroke="#FDE68A" stroke-width="4"/>
            ${slotsSvgHtml}
            ${dragPreviewHtml}
          </svg>
        </div>

        <div class="tangram-tray" role="group" aria-label="${t('play.tangram.piecesTray')}">
          ${trayHtml}
        </div>
      </div>

      ${solvedBanner}
    `;
  };

  const renderFreeMode = () => {
    const addButtonsHtml = TANGRAM_FREE_TEMPLATES.map(
      (tpl) => `
        <button type="button" class="tangram-free-add-btn" data-add-tpl="${tpl.id}" aria-label="${t(`play.tangram.shapes.${tpl.shape}`)}">
          ${renderTrayPiecePreview({ ...tpl, rotation: 0 })}
        </button>`,
    ).join('');

    const piecesSvgHtml = freePieces
      .map((piece) => {
        const isSel = piece.id === selectedFreeId;
        return `
          <g
            class="tangram-free-piece ${isSel ? 'is-selected' : ''}"
            data-free-id="${piece.id}"
            transform="translate(${piece.x}, ${piece.y}) rotate(${piece.rotation})"
            style="cursor:grab;"
          >
            ${renderShapeSvgElement(piece, {
              fill: piece.color,
              stroke: isSel ? '#4F46E5' : '#1E293B',
              strokeWidth: isSel ? 4.5 : 3,
            })}
          </g>`;
      })
      .join('');

    const colorSwatchesHtml = TANGRAM_WOOD_COLORS.map(
      (hex) => `<button type="button" class="tangram-color-dot" data-free-color="${hex}" style="background:${hex};" aria-label="${hex}"></button>`,
    ).join('');

    return `
      <p class="activity-hint" style="margin:0 0 10px;">${t('play.tangram.freeHint')}</p>
      <div class="tangram-free-palette" role="group" aria-label="${t('play.tangram.addShape')}">
        ${addButtonsHtml}
      </div>

      <div class="tangram-board-wrap tangram-free-board">
        <svg
          id="tangram-free-svg"
          class="tangram-board-svg"
          viewBox="0 0 ${TANGRAM_BOARD_WIDTH} ${TANGRAM_BOARD_HEIGHT}"
        >
          <rect x="6" y="6" width="${TANGRAM_BOARD_WIDTH - 12}" height="${TANGRAM_BOARD_HEIGHT - 12}" rx="22" fill="#FFFBEB" stroke="#FDE68A" stroke-width="4"/>
          ${piecesSvgHtml}
        </svg>
      </div>

      <div class="tangram-free-controls">
        <button type="button" id="btn-free-rot45" class="pill-btn primary-btn" ${selectedFreeId ? '' : 'disabled'}>↻ 45°</button>
        <button type="button" id="btn-free-rot90" class="pill-btn accent-btn" ${selectedFreeId ? '' : 'disabled'}>↻ 90°</button>
        <button type="button" id="btn-free-delete" class="pill-btn secondary-btn" ${selectedFreeId ? '' : 'disabled'}>✕ ${t('play.tangram.removePiece')}</button>
        <button type="button" id="btn-free-clear" class="pill-btn danger-btn">🧹 ${t('play.tangram.clearBoard')}</button>
      </div>
      <div class="tangram-color-row">${colorSwatchesHtml}</div>
    `;
  };

  const wireBuildEvents = () => {
    const silhouette = getActiveSilhouette();
    const boardSvg = container.querySelector('#tangram-board-svg');

    container.querySelectorAll('[data-tangram-shadow]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextShadow = btn.getAttribute('data-tangram-shadow') === 'true';
        if (nextShadow === shadowMode) return;
        playTap();
        shadowMode = nextShadow;
        render();
      });
    });

    container.querySelectorAll('[data-tangram-fig]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-tangram-fig'));
        if (!Number.isInteger(idx) || idx === activeFigureIndex) return;
        playTap();
        activeFigureIndex = idx;
        resetCurrentFigure();
        render();
      });
    });

    container.querySelector('#btn-tangram-next')?.addEventListener('click', () => {
      playTap();
      activeFigureIndex = (activeFigureIndex + 1) % TANGRAM_SILHOUETTES.length;
      resetCurrentFigure();
      render();
    });

    container.querySelector('#btn-tangram-replay')?.addEventListener('click', () => {
      playTap();
      resetCurrentFigure();
      render();
    });

    // Tap-slot accessibility: if a tray piece is selected, tapping a compatible slot places it cleanly.
    boardSvg?.querySelectorAll('.tangram-slot.is-open[data-slot-id]').forEach((slotEl) => {
      slotEl.addEventListener('click', () => {
        if (figureSolved || selectedTrayIndex === null) return;
        const slotId = slotEl.getAttribute('data-slot-id');
        const slot = silhouette.slots.find((s) => s.slotId === slotId);
        const piece = silhouette.slots[selectedTrayIndex];
        if (!slot || !piece || placedSlotIds.has(slot.slotId)) return;
        if (isPieceCompatibleWithSlot(piece, slot)) {
          handlePiecePlaced(selectedTrayIndex, slot);
        } else {
          playTap();
        }
      });
    });

    // Tray piece: supports BOTH drag-and-drop (Pointer Events) AND tap-select.
    container.querySelectorAll('.tangram-tray-piece[data-tray-idx]').forEach((btn) => {
      btn.addEventListener('pointerdown', (event) => {
        if (figureSolved || btn.disabled || !boardSvg) return;
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        const idx = Number(btn.getAttribute('data-tray-idx'));
        if (!Number.isInteger(idx) || placedPieceIds.has(String(idx))) return;
        const piece = silhouette.slots[idx];
        if (!piece) return;

        const startX = event.clientX;
        const startY = event.clientY;
        let moved = false;

        detachDragListeners();

        const ghostGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        ghostGroup.setAttribute('class', 'tangram-drag-ghost');
        ghostGroup.innerHTML = renderShapeSvgElement(piece, {
          fill: piece.color,
          stroke: '#1E293B',
          strokeWidth: 3.5,
          opacity: 0.92,
        });

        windowMoveHandler = (moveEvt) => {
          const dist = Math.hypot(moveEvt.clientX - startX, moveEvt.clientY - startY);
          if (!moved && dist > 8) {
            moved = true;
            selectedTrayIndex = idx;
            boardSvg.appendChild(ghostGroup);
          }
          if (moved) {
            moveEvt.preventDefault();
            const pt = toSvgCoords(boardSvg, moveEvt.clientX, moveEvt.clientY);
            ghostGroup.setAttribute(
              'transform',
              `translate(${pt.x}, ${pt.y}) rotate(${piece.rotation || 0})`,
            );
          }
        };

        windowUpHandler = (upEvt) => {
          const wasMoved = moved;
          detachDragListeners();
          if (ghostGroup.parentNode) {
            ghostGroup.remove();
          }
          if (!wasMoved) {
            // Simple tap selects (or deselects) this piece for tap-slot placement.
            playTap();
            selectedTrayIndex = selectedTrayIndex === idx ? null : idx;
            render();
            return;
          }
          const pt = toSvgCoords(boardSvg, upEvt.clientX, upEvt.clientY);
          const matchedSlot = findMatchingSlot(silhouette, piece, placedSlotIds, pt.x, pt.y);
          if (matchedSlot) {
            handlePiecePlaced(idx, matchedSlot);
          } else {
            playTap();
            render();
          }
        };

        window.addEventListener('pointermove', windowMoveHandler, { passive: false });
        window.addEventListener('pointerup', windowUpHandler);
        window.addEventListener('pointercancel', windowUpHandler);
      });
    });
  };

  const wireFreeEvents = () => {
    const svgEl = container.querySelector('#tangram-free-svg');

    container.querySelectorAll('[data-add-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tplId = btn.getAttribute('data-add-tpl');
        const tpl = TANGRAM_FREE_TEMPLATES.find((item) => item.id === tplId);
        if (!tpl) return;
        playTap();
        freeCounter += 1;
        const offset = ((freeCounter % 5) - 2) * 18;
        const newPiece = {
          id: `free_${freeCounter}`,
          shape: tpl.shape,
          w: tpl.w,
          h: tpl.h,
          x: TANGRAM_BOARD_WIDTH / 2 + offset,
          y: TANGRAM_BOARD_HEIGHT / 2 + offset,
          rotation: 0,
          color: tpl.color,
        };
        if (freePieces.length >= 24) {
          freePieces = freePieces.slice(1);
        }
        freePieces.push(newPiece);
        selectedFreeId = newPiece.id;
        render();
      });
    });

    container.querySelector('#btn-free-rot45')?.addEventListener('click', () => {
      const piece = freePieces.find((p) => p.id === selectedFreeId);
      if (!piece) return;
      playTap();
      piece.rotation = rotatePieceAngle(piece.rotation, 45);
      render();
    });

    container.querySelector('#btn-free-rot90')?.addEventListener('click', () => {
      const piece = freePieces.find((p) => p.id === selectedFreeId);
      if (!piece) return;
      playTap();
      piece.rotation = rotatePieceAngle(piece.rotation, 90);
      render();
    });

    container.querySelector('#btn-free-delete')?.addEventListener('click', () => {
      if (!selectedFreeId) return;
      playTap();
      freePieces = freePieces.filter((p) => p.id !== selectedFreeId);
      selectedFreeId = freePieces.length > 0 ? freePieces[freePieces.length - 1].id : null;
      render();
    });

    container.querySelector('#btn-free-clear')?.addEventListener('click', () => {
      playTap();
      freePieces = [];
      selectedFreeId = null;
      render();
    });

    container.querySelectorAll('[data-free-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hex = btn.getAttribute('data-free-color');
        const piece = freePieces.find((p) => p.id === selectedFreeId);
        if (!hex || !piece) return;
        playTap();
        piece.color = hex;
        render();
      });
    });

    svgEl?.querySelectorAll('.tangram-free-piece[data-free-id]').forEach((pieceEl) => {
      pieceEl.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        event.preventDefault();
        const pieceId = pieceEl.getAttribute('data-free-id');
        const piece = freePieces.find((p) => p.id === pieceId);
        if (!piece) return;
        selectedFreeId = piece.id;
        // Bring dragged piece to front cleanly
        freePieces = [...freePieces.filter((p) => p.id !== piece.id), piece];
        playTap();

        const startPt = toSvgCoords(svgEl, event.clientX, event.clientY);
        const offsetX = piece.x - startPt.x;
        const offsetY = piece.y - startPt.y;

        detachDragListeners();
        windowMoveHandler = (moveEvt) => {
          moveEvt.preventDefault();
          const pt = toSvgCoords(svgEl, moveEvt.clientX, moveEvt.clientY);
          const clamped = clampBoardPoint(pt.x + offsetX, pt.y + offsetY);
          piece.x = clamped.x;
          piece.y = clamped.y;
          pieceEl.setAttribute('transform', `translate(${piece.x}, ${piece.y}) rotate(${piece.rotation})`);
        };
        windowUpHandler = () => {
          detachDragListeners();
          render();
        };
        window.addEventListener('pointermove', windowMoveHandler, { passive: false });
        window.addEventListener('pointerup', windowUpHandler);
        window.addEventListener('pointercancel', windowUpHandler);
      });
    });
  };

  const render = () => {
    detachDragListeners();
    container.innerHTML = `
      <div class="tangram-panel">
        <div class="logic-mode-header">
          <div class="puzzle-cats-bar" role="group" aria-label="${t('play.tangram.chooseMode')}">
            <button
              type="button"
              class="puzzle-cat-btn ${mode === 'build' ? 'active' : ''}"
              data-tangram-mode="build"
              aria-pressed="${mode === 'build' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🧩</span>
              <span>${t('play.tangram.modes.build')}</span>
            </button>
            <button
              type="button"
              class="puzzle-cat-btn ${mode === 'free' ? 'active' : ''}"
              data-tangram-mode="free"
              aria-pressed="${mode === 'free' ? 'true' : 'false'}"
            >
              <span aria-hidden="true">🪵</span>
              <span>${t('play.tangram.modes.free')}</span>
            </button>
          </div>
          <button type="button" id="btn-tangram-listen" class="pill-btn accent-btn">🔊 ${t('common.listen')}</button>
        </div>
        ${mode === 'build' ? renderBuildMode() : renderFreeMode()}
      </div>
    `;

    container.querySelectorAll('[data-tangram-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-tangram-mode');
        if (!nextMode || nextMode === mode) return;
        playTap();
        stopSpeech();
        mode = nextMode;
        render();
      });
    });

    container.querySelector('#btn-tangram-listen')?.addEventListener('click', () => {
      playTap();
      void speakKey('play.tangram.prompt', t('play.tangram.prompt'), getLang());
    });

    if (mode === 'build') {
      wireBuildEvents();
    } else {
      wireFreeEvents();
    }
  };

  render();
  void speakKey('play.tangram.prompt', t('play.tangram.prompt'), getLang());

  return () => {
    detachDragListeners();
    stopSpeech();
  };
}
