/**
 * Offline KidNet — Module 4: Art & Sound Studio (Create).
 *
 * Two creative play areas:
 * 1. Sketchpad Canvas: Fixed 1200x750 logical backing resolution so rotating a
 *    tablet never erases drawings. Full PointerEvent support with palm-safe
 *    active-pointer tracking, stylus pressure sensitivity, 8 bright colors +
 *    eraser, 3 brush sizes, 4 playful vector stamps (star, rocket, dino, heart),
 *    15-step Undo stack, undoable Clear, local IndexedDB gallery persistence,
 *    and direct PNG download.
 * 2. Mini Xylophone: 8 rainbow bars tuned to a C-major pentatonic scale via
 *    Web Audio API supporting multi-touch taps, glissando slides, and keys 1-8.
 */

import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playSuccess,
  playGentleError,
  playXylophoneNote,
  announceColorSwatch,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { getState } from '../core/state.js';
import {
  MAX_ARTWORKS,
  saveArtwork,
  listArtworks,
  deleteArtwork,
  encodeCanvasForStorage,
  resolveArtworkPreviewUrl,
  revokeArtworkPreviewUrl,
  onArtworksChanged,
} from '../core/artwork_store.js';
import {
  getAllowedSubtabs,
  isSubtabRecommendedForAge,
  resolveSafeSubtab,
} from '../core/age_filter.js';
import { playTap } from '../core/sfx.js';
import {
  SHARED_COLOR_PALETTE,
  SHARED_PALETTE_HEXES,
  RAINBOW_COLOR_ENTRY,
  getColorAudioSpec,
  resolveSafePaletteHex,
  renderPaletteSwatchesHtml,
  syncPaletteSwatchSelection,
} from '../core/palette.js';
import { createPointerGuard } from '../core/pointer_guard.js';
import { mountColoring } from './coloring.js';
import { mountTracing } from './tracing.js';
import { mountConnectDots } from './connect_dots.js';
import { mountMusicStudio } from './music_studio.js';
import { mountStickerSandbox } from './sticker_sandbox.js';
import { mountColorLab } from './color_lab.js';

const CANVAS_W = 1200;
const CANVAS_H = 750;
export const MAX_UNDO_STEPS = 15;
export const RAINBOW_HUE_DEGREES_PER_PX = 0.45;

export const SKETCH_PALETTE = SHARED_PALETTE_HEXES;
const PALETTE = SKETCH_PALETTE;
export const DEFAULT_SKETCH_BRUSH_HEX = '#1565C0';

/**
 * Normalize any numeric hue angle into `[0, 360)`.
 * @param {unknown} hue
 * @returns {number}
 */
function normalizeHue(hue) {
  const num = typeof hue === 'number' && Number.isFinite(hue) ? hue : 0;
  return ((num % 360) + 360) % 360;
}

/**
 * Advance the Magic Rainbow Brush HSL hue smoothly by stroke distance in canvas px.
 * @param {number} currentHue
 * @param {number} distancePx
 * @param {number} [degreesPerPx=RAINBOW_HUE_DEGREES_PER_PX]
 * @returns {number}
 */
export function advanceRainbowHue(
  currentHue,
  distancePx,
  degreesPerPx = RAINBOW_HUE_DEGREES_PER_PX,
) {
  const safeHue = normalizeHue(currentHue);
  const safeDist =
    typeof distancePx === 'number' && Number.isFinite(distancePx) && distancePx > 0
      ? distancePx
      : 0;
  const safeRate =
    typeof degreesPerPx === 'number' && Number.isFinite(degreesPerPx) && degreesPerPx > 0
      ? degreesPerPx
      : RAINBOW_HUE_DEGREES_PER_PX;
  return normalizeHue(safeHue + safeDist * safeRate);
}

/**
 * Format an HSL color string (`hsl(hue, 90%, 55%)`) for the Magic Rainbow Brush.
 * @param {number} hue
 * @returns {string}
 */
export function formatRainbowColor(hue) {
  const rounded = Math.round(normalizeHue(hue)) % 360;
  return `hsl(${rounded}, 90%, 55%)`;
}

/**
 * Resolve the effective Canvas2D stroke/fill hex color for Free Sketchpad.
 * Keeps the dedicated eraser mode separate while allowing `#FFFFFF` as a normal
 * white brush over colored strokes/fills, failing closed on invalid inputs.
 * @param {'brush'|'rainbow'|'eraser'|'stamp'} mode
 * @param {unknown} selectedHex
 * @param {number} [rainbowHue=0]
 * @returns {string}
 */
export function resolveSketchStrokeColor(mode, selectedHex, rainbowHue = 0) {
  if (mode === 'eraser') {
    return '#FFFFFF';
  }
  if (mode === 'rainbow') {
    return formatRainbowColor(rainbowHue);
  }
  return resolveSafePaletteHex(selectedHex, { fallbackHex: DEFAULT_SKETCH_BRUSH_HEX });
}

/**
 * Three tactile brush sizes tuned proportionally for the 1200x750 logical canvas
 * (corresponding to ~6px, ~14px, ~26px CSS px on tablet viewports) with concentric
 * visual dot radii for zero-reading icon buttons.
 */
export const SKETCH_BRUSH_SIZES = Object.freeze([
  Object.freeze({ id: 's', labelKey: 'create.brushSizeSmall', shortKey: 'create.sizeS', px: 8, iconRadius: 5 }),
  Object.freeze({ id: 'm', labelKey: 'create.brushSizeMedium', shortKey: 'create.sizeM', px: 18, iconRadius: 9 }),
  Object.freeze({ id: 'l', labelKey: 'create.brushSizeLarge', shortKey: 'create.sizeL', px: 34, iconRadius: 14 }),
]);

const BRUSH_SIZES = SKETCH_BRUSH_SIZES;
const DEFAULT_BRUSH_SIZE_PX = SKETCH_BRUSH_SIZES[1].px;

/**
 * Fail-closed resolver ensuring brush size stays strictly within `SKETCH_BRUSH_SIZES`.
 * @param {unknown} candidatePx
 * @returns {number}
 */
export function resolveSafeBrushSizePx(candidatePx) {
  const num = Number(candidatePx);
  const found = SKETCH_BRUSH_SIZES.find((entry) => entry.px === num);
  return found ? found.px : DEFAULT_BRUSH_SIZE_PX;
}

/**
 * Bounded multi-step Undo stack (default cap 15 snapshots) that safely drops
 * oldest snapshots when full and handles empty pops without throwing.
 * @template T
 * @param {number} [maxSteps=MAX_UNDO_STEPS]
 */
export function createUndoStack(maxSteps = MAX_UNDO_STEPS) {
  const cap =
    typeof maxSteps === 'number' && Number.isInteger(maxSteps) && maxSteps > 0
      ? maxSteps
      : MAX_UNDO_STEPS;
  /** @type {T[]} */
  const entries = [];

  return {
    maxSteps: cap,
    /** @param {T} snapshot */
    push(snapshot) {
      if (snapshot === null || snapshot === undefined) {
        return entries.length;
      }
      entries.push(snapshot);
      if (entries.length > cap) {
        entries.shift();
      }
      return entries.length;
    },
    /** @returns {T | null} */
    pop() {
      if (entries.length === 0) {
        return null;
      }
      return entries.pop() ?? null;
    },
    canUndo() {
      return entries.length > 0;
    },
    size() {
      return entries.length;
    },
    clear() {
      entries.length = 0;
    },
  };
}

/**
 * Create a clean initial tool state for Free Sketchpad.
 * @returns {{
 *   toolMode: 'brush'|'rainbow'|'eraser'|'stamp',
 *   brushColor: string,
 *   brushSizePx: number,
 *   activeStamp: string,
 *   rainbowHue: number
 * }}
 */
export function createSketchToolState() {
  return {
    toolMode: 'brush',
    brushColor: resolveSafePaletteHex(DEFAULT_SKETCH_BRUSH_HEX, {
      fallbackHex: DEFAULT_SKETCH_BRUSH_HEX,
    }),
    brushSizePx: DEFAULT_BRUSH_SIZE_PX,
    activeStamp: 'star',
    rainbowHue: 0,
  };
}

/**
 * Select a solid palette color swatch, cleanly exiting Rainbow or Eraser mode.
 * @param {ReturnType<typeof createSketchToolState>} state
 * @param {unknown} hex
 */
export function selectSketchColor(state, hex) {
  const nextColor = resolveSafePaletteHex(hex, { fallbackHex: DEFAULT_SKETCH_BRUSH_HEX });
  const nextMode =
    state.toolMode === 'eraser' || state.toolMode === 'rainbow' ? 'brush' : state.toolMode;
  return {
    ...state,
    brushColor: nextColor,
    toolMode: nextMode,
  };
}

/**
 * Toggle the Magic Rainbow Brush on/off, mutually exclusive with Eraser, solid swatches & Stamps.
 * @param {ReturnType<typeof createSketchToolState>} state
 */
export function toggleRainbowTool(state) {
  return {
    ...state,
    toolMode: state.toolMode === 'rainbow' ? 'brush' : 'rainbow',
  };
}

/**
 * Toggle the Eraser on/off, mutually exclusive with Rainbow Brush, solid swatches & Stamps.
 * @param {ReturnType<typeof createSketchToolState>} state
 */
export function toggleEraserTool(state) {
  return {
    ...state,
    toolMode: state.toolMode === 'eraser' ? 'brush' : 'eraser',
  };
}

/**
 * Update the active brush size bounded safely to `SKETCH_BRUSH_SIZES`.
 * @param {ReturnType<typeof createSketchToolState>} state
 * @param {unknown} sizePx
 */
export function selectBrushSize(state, sizePx) {
  return {
    ...state,
    brushSizePx: resolveSafeBrushSizePx(sizePx),
  };
}

/**
 * Toggle a stamp tool cleanly, exiting Rainbow or Eraser mode when activated.
 * @param {ReturnType<typeof createSketchToolState>} state
 * @param {string} stampId
 */
export function toggleStampTool(state, stampId) {
  const validStamp = STAMPS.some((st) => st.id === stampId) ? stampId : state.activeStamp;
  if (state.toolMode === 'stamp' && state.activeStamp === validStamp) {
    return {
      ...state,
      toolMode: 'brush',
    };
  }
  return {
    ...state,
    toolMode: 'stamp',
    activeStamp: validStamp,
  };
}

const STAMPS = [
  { id: 'star', labelKey: 'create.stampStar' },
  { id: 'rocket', labelKey: 'create.stampRocket' },
  { id: 'dino', labelKey: 'create.stampDino' },
  { id: 'heart', labelKey: 'create.stampHeart' },
];

/**
 * Show a brief, non-blocking celebratory sparkle toast inside `hostEl`
 * after saving an artwork so creative play continues uninterrupted.
 * @param {HTMLElement | null} hostEl
 * @param {string} message
 */
export function showSparkleSaveToast(hostEl, message) {
  const target = hostEl || document.body;
  if (!target || typeof document === 'undefined') {
    return;
  }
  target.querySelectorAll('.artwork-save-toast').forEach((node) => node.remove());

  const toast = document.createElement('div');
  toast.className = 'artwork-save-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  const sparkle = document.createElement('span');
  sparkle.className = 'artwork-save-toast-icon';
  sparkle.setAttribute('aria-hidden', 'true');
  sparkle.textContent = '✨💖✨';

  const label = document.createElement('span');
  label.className = 'artwork-save-toast-text';
  label.textContent = message;

  toast.appendChild(sparkle);
  toast.appendChild(label);
  target.appendChild(toast);

  window.setTimeout(() => {
    toast.classList.add('is-fading');
    window.setTimeout(() => {
      toast.remove();
    }, 320);
  }, 1600);
}

/**
 * Return the visual badge emoji & localized source label for a saved artwork.
 * @param {{ source?: string }} artwork
 * @returns {{ icon: string, label: string, sourceClass: string }}
 */
function getArtworkSourceBadge(artwork) {
  if (artwork && artwork.source === 'coloring') {
    return {
      icon: '🖍️',
      label: t('create.gallerySourceColoring'),
      sourceClass: 'source-coloring',
    };
  }
  return {
    icon: '🎨',
    label: t('create.gallerySourceSketch'),
    sourceClass: 'source-sketchpad',
  };
}

let activeArtworkLightboxCleanup = null;
let activeGalleryModalCleanup = null;

/**
 * Close any currently open full-screen artwork lightbox cleanly.
 */
export function closeArtworkLightbox() {
  if (activeArtworkLightboxCleanup) {
    activeArtworkLightboxCleanup();
    activeArtworkLightboxCleanup = null;
  }
}

/**
 * Close any currently open "My Gallery" drawer/modal cleanly.
 */
export function closeMyGalleryModal() {
  closeArtworkLightbox();
  if (activeGalleryModalCleanup) {
    activeGalleryModalCleanup();
    activeGalleryModalCleanup = null;
  }
}

/**
 * Open a kid-friendly Full-Screen Lightbox Preview for a saved artwork.
 * Includes large (`>= 56x56px`) icon-led buttons:
 * - Re-open on Canvas (shown for Sketchpad works when `onReopenSketch` is provided)
 * - Kid-Safe 2-Tap Delete (first tap arms confirmation for 4s; second tap deletes)
 * - Close button (`✕`)
 *
 * @param {object} artwork
 * @param {{
 *   onReopenSketch?: (artwork: object) => void,
 *   onDeleted?: (id: string) => void | Promise<void>,
 * }} [options]
 * @returns {() => void}
 */
export function openArtworkLightbox(artwork, options = {}) {
  closeArtworkLightbox();
  if (!artwork || typeof document === 'undefined') {
    return () => {};
  }

  const preview = resolveArtworkPreviewUrl(artwork);
  if (!preview) {
    playGentleError();
    return () => {};
  }

  const badge = getArtworkSourceBadge(artwork);
  const canReopen =
    artwork.source === 'sketchpad' && typeof options.onReopenSketch === 'function';

  const overlay = document.createElement('div');
  overlay.id = 'kidnet-gallery-lightbox';
  overlay.className = 'artwork-lightbox-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('create.galleryPreviewLabel'));

  const card = document.createElement('div');
  card.className = 'artwork-lightbox-card';

  const header = document.createElement('div');
  header.className = 'artwork-lightbox-header';

  const sourcePill = document.createElement('span');
  sourcePill.className = `artwork-source-badge ${badge.sourceClass}`;
  sourcePill.innerHTML = `<span aria-hidden="true">${badge.icon}</span><span class="artwork-source-label">${badge.label}</span>`;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.id = 'btn-lightbox-close';
  closeBtn.className = 'artwork-lightbox-close';
  closeBtn.setAttribute('aria-label', t('create.galleryClose'));
  closeBtn.title = t('create.galleryClose');
  closeBtn.textContent = '✕';

  header.appendChild(sourcePill);
  header.appendChild(closeBtn);

  const stage = document.createElement('div');
  stage.className = 'artwork-lightbox-stage';

  const img = document.createElement('img');
  img.className = 'artwork-lightbox-img';
  img.src = preview.url;
  img.alt = badge.label;
  stage.appendChild(img);

  const actions = document.createElement('div');
  actions.className = 'artwork-lightbox-actions';

  let deleteArmed = false;
  let disarmTimerId = null;

  const cleanup = () => {
    if (disarmTimerId !== null) {
      window.clearTimeout(disarmTimerId);
      disarmTimerId = null;
    }
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
    revokeArtworkPreviewUrl(preview);
    if (activeArtworkLightboxCleanup === cleanup) {
      activeArtworkLightboxCleanup = null;
    }
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      playPop();
      cleanup();
    }
  };

  if (canReopen) {
    const reopenBtn = document.createElement('button');
    reopenBtn.type = 'button';
    reopenBtn.id = 'btn-lightbox-reopen';
    reopenBtn.className = 'pill-btn primary-btn artwork-lightbox-action-btn';
    reopenBtn.setAttribute('aria-label', t('create.galleryReopenCanvas'));
    reopenBtn.title = t('create.galleryReopenCanvas');
    reopenBtn.innerHTML = `
      <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
        <path d="M5 20.5V23h2.5l11.2-11.2-2.5-2.5L5 20.5z" fill="currentColor"/>
        <path d="M21.8 8.7a1.75 1.75 0 0 0 0-2.5l-1.5-1.5a1.75 1.75 0 0 0-2.5 0l-1.3 1.3 4 4 1.3-1.3z" fill="currentColor"/>
      </svg>
      <span class="artwork-action-label">${t('create.galleryReopenCanvas')}</span>
    `;
    reopenBtn.addEventListener('click', () => {
      cleanup();
      closeMyGalleryModal();
      options.onReopenSketch(artwork);
    });
    actions.appendChild(reopenBtn);
  }

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.id = 'btn-lightbox-delete';
  deleteBtn.className = 'pill-btn artwork-delete-btn artwork-lightbox-action-btn';
  deleteBtn.setAttribute('data-confirm-armed', 'false');
  deleteBtn.setAttribute('aria-label', t('create.galleryDelete'));
  deleteBtn.title = t('create.galleryDelete');

  const renderDeleteButtonState = () => {
    deleteBtn.setAttribute('data-confirm-armed', deleteArmed ? 'true' : 'false');
    deleteBtn.classList.toggle('is-armed', deleteArmed);
    if (deleteArmed) {
      deleteBtn.setAttribute('aria-label', t('create.galleryDeleteArm'));
      deleteBtn.title = t('create.galleryDeleteArm');
      deleteBtn.innerHTML = `
        <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
          <path d="M6 14.5l5.5 5.5L22 8.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span class="artwork-action-label">${t('create.galleryDeleteArm')}</span>
      `;
    } else {
      deleteBtn.setAttribute('aria-label', t('create.galleryDelete'));
      deleteBtn.title = t('create.galleryDelete');
      deleteBtn.innerHTML = `
        <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
          <path d="M6 8h16M10 8V6a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 18 6v2M9 8l1 14a1.5 1.5 0 0 0 1.5 1.4h5A1.5 1.5 0 0 0 18 22l1-14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span class="artwork-action-label">${t('create.galleryDelete')}</span>
      `;
    }
  };
  renderDeleteButtonState();

  deleteBtn.addEventListener('click', async () => {
    if (!deleteArmed) {
      deleteArmed = true;
      renderDeleteButtonState();
      playPop();
      if (disarmTimerId !== null) {
        window.clearTimeout(disarmTimerId);
      }
      disarmTimerId = window.setTimeout(() => {
        deleteArmed = false;
        disarmTimerId = null;
        renderDeleteButtonState();
      }, 4000);
      return;
    }

    deleteBtn.disabled = true;
    const res = await deleteArtwork(artwork.id);
    if (res.ok) {
      playPop();
      cleanup();
      if (typeof options.onDeleted === 'function') {
        await options.onDeleted(artwork.id);
      }
    } else {
      deleteBtn.disabled = false;
      deleteArmed = false;
      renderDeleteButtonState();
      playGentleError();
    }
  });
  actions.appendChild(deleteBtn);

  closeBtn.addEventListener('click', () => {
    playPop();
    cleanup();
  });

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) {
      playPop();
      cleanup();
    }
  });

  card.appendChild(header);
  card.appendChild(stage);
  card.appendChild(actions);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKeyDown);

  activeArtworkLightboxCleanup = cleanup;
  return cleanup;
}

/**
 * Open the visual-first "My Gallery" modal drawer displaying up to 24 saved
 * artworks (newest first) in a responsive 2–4 column tablet grid.
 *
 * @param {{
 *   onReopenSketch?: (artwork: object) => void,
 *   onChanged?: () => void | Promise<void>,
 * }} [options]
 * @returns {() => void}
 */
export function openMyGalleryModal(options = {}) {
  closeMyGalleryModal();
  if (typeof document === 'undefined') {
    return () => {};
  }

  /** @type {Array<{ url: string, isObjectUrl: boolean }>} */
  let modalPreviewHandles = [];

  const revokeModalPreviews = () => {
    for (const handle of modalPreviewHandles) {
      revokeArtworkPreviewUrl(handle);
    }
    modalPreviewHandles = [];
  };

  const overlay = document.createElement('div');
  overlay.id = 'kidnet-gallery-modal';
  overlay.className = 'gallery-modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'gallery-modal-title');

  const card = document.createElement('div');
  card.className = 'gallery-modal-card';

  const header = document.createElement('div');
  header.className = 'gallery-modal-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'gallery-modal-title-wrap';
  titleWrap.innerHTML = `
    <span class="gallery-modal-icon" aria-hidden="true">🖼️</span>
    <h2 id="gallery-modal-title" class="gallery-modal-title">${t('create.galleryTitle')}</h2>
    <span id="gallery-modal-count" class="gallery-count-pill">0 / ${MAX_ARTWORKS}</span>
  `;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.id = 'btn-gallery-modal-close';
  closeBtn.className = 'artwork-lightbox-close';
  closeBtn.setAttribute('aria-label', t('create.galleryClose'));
  closeBtn.title = t('create.galleryClose');
  closeBtn.textContent = '✕';

  header.appendChild(titleWrap);
  header.appendChild(closeBtn);

  const grid = document.createElement('div');
  grid.id = 'gallery-modal-grid';
  grid.className = 'gallery-modal-grid';

  card.appendChild(header);
  card.appendChild(grid);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  const populateModal = async () => {
    revokeModalPreviews();
    const items = await listArtworks();
    const countEl = card.querySelector('#gallery-modal-count');
    if (countEl) {
      countEl.textContent = t('create.galleryCount', {
        count: items.length,
        max: MAX_ARTWORKS,
      });
    }

    grid.innerHTML = '';
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'gallery-empty-state';
      empty.innerHTML = `
        <span class="gallery-empty-icon" aria-hidden="true">🎨✨</span>
        <p class="gallery-empty-text">${t('create.galleryEmpty')}</p>
      `;
      grid.appendChild(empty);
      return;
    }

    for (const item of items) {
      const preview = resolveArtworkPreviewUrl(item);
      if (!preview) {
        continue;
      }
      modalPreviewHandles.push(preview);
      const badge = getArtworkSourceBadge(item);

      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'gallery-thumb-card';
      tile.setAttribute('data-artwork-id', item.id);
      tile.setAttribute('data-artwork-source', item.source);
      tile.setAttribute('aria-label', `${badge.label} — ${t('create.galleryPreviewLabel')}`);

      const img = document.createElement('img');
      img.className = 'gallery-thumb-img';
      img.src = preview.url;
      img.alt = '';
      img.loading = 'lazy';

      const sourceTag = document.createElement('span');
      sourceTag.className = `gallery-source-chip ${badge.sourceClass}`;
      sourceTag.setAttribute('aria-hidden', 'true');
      sourceTag.textContent = badge.icon;

      tile.appendChild(img);
      tile.appendChild(sourceTag);

      tile.addEventListener('click', () => {
        playPop();
        openArtworkLightbox(item, {
          onReopenSketch: options.onReopenSketch,
          onDeleted: async () => {
            await populateModal();
            if (typeof options.onChanged === 'function') {
              await options.onChanged();
            }
          },
        });
      });

      grid.appendChild(tile);
    }
  };

  const cleanup = () => {
    closeArtworkLightbox();
    revokeModalPreviews();
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
    if (activeGalleryModalCleanup === cleanup) {
      activeGalleryModalCleanup = null;
    }
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape' && !activeArtworkLightboxCleanup) {
      event.preventDefault();
      playPop();
      cleanup();
    }
  };

  closeBtn.addEventListener('click', () => {
    playPop();
    cleanup();
  });

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) {
      playPop();
      cleanup();
    }
  });

  document.addEventListener('keydown', onKeyDown);
  activeGalleryModalCleanup = cleanup;
  void populateModal();
  return cleanup;
}

const XYLO_PADS = [
  { note: 'C', color: '#EF4444', height: 290 },
  { note: 'D', color: '#F97316', height: 270 },
  { note: 'E', color: '#EAB308', height: 250 },
  { note: 'G', color: '#22C55E', height: 230 },
  { note: 'A', color: '#06B6D4', height: 210 },
  { note: 'C+', color: '#3B82F6', height: 190 },
  { note: 'D+', color: '#6366F1', height: 170 },
  { note: 'E+', color: '#EC4899', height: 150 },
];

/** Draw one of the 4 playful vector stamps onto the Canvas2D context. */
function drawStamp(ctx, stampId, x, y, color, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (stampId === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 42 : 18;
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (stampId === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.bezierCurveTo(-48, 2, -46, -34, -18, -34);
    ctx.bezierCurveTo(-6, -34, 0, -24, 0, -18);
    ctx.bezierCurveTo(0, -24, 6, -34, 18, -34);
    ctx.bezierCurveTo(46, -34, 48, 2, 0, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (stampId === 'rocket') {
    // Nose & body
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.quadraticCurveTo(28, -14, 24, 34);
    ctx.lineTo(-24, 34);
    ctx.quadraticCurveTo(-28, -14, 0, -48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Porthole window
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, -4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Fins
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-24, 12);
    ctx.lineTo(-42, 36);
    ctx.lineTo(-22, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(24, 12);
    ctx.lineTo(42, 36);
    ctx.lineTo(22, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (stampId === 'dino') {
    ctx.beginPath();
    ctx.moveTo(-36, 30);
    ctx.lineTo(-22, 2);
    ctx.lineTo(-6, -24);
    ctx.lineTo(18, -30);
    ctx.quadraticCurveTo(36, -28, 36, -12);
    ctx.quadraticCurveTo(36, 0, 14, 4);
    ctx.lineTo(8, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cute eye
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(20, -16, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Mount the Art & Sound Studio module into `container`.
 * @param {HTMLElement} container
 * @param {{ announceWelcome?: boolean }} [options]
 * @returns {() => void} Cleanup callback invoked on unmount.
 */
export function mountCreate(container, options = {}) {
  const createTabIds = ['sketch', 'tracing', 'connectDots', 'musicStudio', 'coloring', 'stickerSandbox', 'colorLab'];
  const getAgeProfile = () => {
    try {
      return getState().ageProfile || 'all';
    } catch (error) {
      console.warn('[KidNet Create] State unavailable while reading ageProfile; using "all":', error);
      return 'all';
    }
  };
  let activeTab =
    options.initialSubtab === 'xylophone'
      ? 'xylophone'
      : resolveSafeSubtab('create', options.initialSubtab, createTabIds, getAgeProfile()); // 'sketch' | 'tracing' | 'connectDots' | 'musicStudio' | 'coloring' | 'stickerSandbox' | 'xylophone'
  let unmountSub = null;
  let sketchTool = createSketchToolState();

  const cleanupSub = () => {
    if (unmountSub) {
      unmountSub();
      unmountSub = null;
    }
  };

  // Keep drawing state off-screen so switching to Xylophone and back preserves art.
  const bufferCanvas = document.createElement('canvas');
  bufferCanvas.width = CANVAS_W;
  bufferCanvas.height = CANVAS_H;
  const bufferCtx = bufferCanvas.getContext('2d');
  bufferCtx.fillStyle = '#FFFFFF';
  bufferCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  /** @type {ReturnType<typeof createUndoStack<ImageData>>} */
  const undoStack = createUndoStack(MAX_UNDO_STEPS);
  let keyListener = null;

  const syncUndoButtonState = () => {
    const undoBtn = container.querySelector('#btn-undo');
    if (!undoBtn) return;
    const enabled = undoStack.canUndo();
    undoBtn.disabled = !enabled;
    undoBtn.setAttribute('aria-disabled', enabled ? 'false' : 'true');
    undoBtn.classList.toggle('is-disabled', !enabled);
  };

  const pushUndoSnapshot = () => {
    try {
      const snap = bufferCtx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      undoStack.push(snap);
      syncUndoButtonState();
    } catch (error) {
      console.error('[KidNet Create] Failed to push undo snapshot:', error);
    }
  };

  const syncBufferToVisible = (visibleCtx) => {
    if (!visibleCtx) return;
    visibleCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    visibleCtx.drawImage(bufferCanvas, 0, 0);
  };

  const detachKeyListener = () => {
    if (keyListener) {
      document.removeEventListener('keydown', keyListener);
      keyListener = null;
    }
  };

  /** @type {Array<{ url: string, isObjectUrl: boolean }>} */
  let inlinePreviewHandles = [];

  const revokeInlinePreviews = () => {
    for (const handle of inlinePreviewHandles) {
      revokeArtworkPreviewUrl(handle);
    }
    inlinePreviewHandles = [];
  };

  /**
   * Load a saved Sketchpad artwork onto the offscreen 1200x750 buffer canvas,
   * capturing an Undo snapshot first so the previous drawing is always recoverable.
   * Switches back to the Free Sketchpad tab automatically if invoked from Coloring.
   * @param {object} artwork
   */
  const reopenArtworkOnSketchCanvas = (artwork) => {
    if (!artwork) return;
    const preview = resolveArtworkPreviewUrl(artwork);
    if (!preview) {
      playGentleError();
      return;
    }
    const img = new Image();
    img.onload = () => {
      pushUndoSnapshot();
      bufferCtx.fillStyle = '#FFFFFF';
      bufferCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      bufferCtx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
      revokeArtworkPreviewUrl(preview);
      if (activeTab !== 'sketch') {
        activeTab = 'sketch';
        stopSpeech();
        render();
      } else {
        const canvas = container.querySelector('#sketch-canvas');
        if (canvas) {
          syncBufferToVisible(canvas.getContext('2d'));
        }
        syncUndoButtonState();
      }
      playSuccess();
    };
    img.onerror = (err) => {
      revokeArtworkPreviewUrl(preview);
      console.error('[KidNet Create] Failed to load drawing from gallery:', err);
      playGentleError();
    };
    img.src = preview.url;
  };

  const refreshGallery = async () => {
    revokeInlinePreviews();
    const grid = container.querySelector('#gallery-grid');
    const badge = container.querySelector('#sketch-gallery-badge');
    const countPill = container.querySelector('#sketch-gallery-section-count');
    try {
      const items = await listArtworks();
      if (badge) {
        badge.textContent = String(items.length);
      }
      if (countPill) {
        countPill.textContent = t('create.galleryCount', {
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
        inlinePreviewHandles.push(preview);
        const sourceBadge = getArtworkSourceBadge(item);

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'gallery-thumb-card';
        tile.setAttribute('data-artwork-id', item.id);
        tile.setAttribute('data-artwork-source', item.source);
        tile.setAttribute('aria-label', `${sourceBadge.label} — ${t('create.galleryPreviewLabel')}`);

        const img = document.createElement('img');
        img.className = 'gallery-thumb-img';
        img.src = preview.url;
        img.alt = '';
        img.loading = 'lazy';

        const sourceChip = document.createElement('span');
        sourceChip.className = `gallery-source-chip ${sourceBadge.sourceClass}`;
        sourceChip.setAttribute('aria-hidden', 'true');
        sourceChip.textContent = sourceBadge.icon;

        tile.appendChild(img);
        tile.appendChild(sourceChip);

        tile.addEventListener('click', () => {
          playPop();
          openArtworkLightbox(item, {
            onReopenSketch: reopenArtworkOnSketchCanvas,
            onDeleted: () => refreshGallery(),
          });
        });

        grid.appendChild(tile);
      }
    } catch (error) {
      console.error('[KidNet Create] Failed to list IndexedDB gallery:', error);
      if (grid) {
        grid.innerHTML = `<p style="color:#DC2626; font-weight:700; grid-column:1 / -1;">${t('create.saveError')}</p>`;
      }
    }
  };

  const unsubscribeArtworks = onArtworksChanged(() => {
    if (activeTab === 'sketch') {
      void refreshGallery();
    }
  });

  const renderSketch = () => {
    const isSolidSwatchActive =
      sketchTool.toolMode === 'brush' || sketchTool.toolMode === 'stamp';
    const isRainbowActive = sketchTool.toolMode === 'rainbow';
    const isEraserActive = sketchTool.toolMode === 'eraser';
    const canUndo = undoStack.canUndo();

    const swatchesHtml = renderPaletteSwatchesHtml(SHARED_COLOR_PALETTE, {
      selectedHex: sketchTool.brushColor,
      isToolActive: isSolidSwatchActive,
      dataAttr: 'data-color',
      lang: getLang(),
    });

    const sizesHtml = BRUSH_SIZES.map((s) => {
      const isSelected = sketchTool.brushSizePx === s.px;
      const ariaLabel = t(s.labelKey);
      return `
        <button
          type="button"
          class="size-btn size-icon-btn ${isSelected ? 'active' : ''}"
          data-size="${s.px}"
          data-size-id="${s.id}"
          aria-label="${ariaLabel}"
          aria-pressed="${isSelected ? 'true' : 'false'}"
          title="${ariaLabel}"
        >
          <svg class="brush-size-icon" viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
            <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" stroke-width="2" stroke-opacity="0.28" />
            <circle cx="20" cy="20" r="${s.iconRadius}" fill="currentColor" />
          </svg>
        </button>`;
    }).join('');

    const stampsHtml = STAMPS.map((st) => {
      const isSelected = sketchTool.toolMode === 'stamp' && sketchTool.activeStamp === st.id;
      return `
        <button
          type="button"
          class="stamp-btn ${isSelected ? 'active' : ''}"
          data-stamp="${st.id}"
          aria-pressed="${isSelected ? 'true' : 'false'}"
        >
          ${t(st.labelKey)}
        </button>`;
    }).join('');

    const rainbowLabel = t('create.rainbowBrush');
    const undoAriaLabel = t('create.undoLabel');

    return `
      <div class="studio-toolbar">
        <div class="palette-with-rainbow">
          <div class="palette-grid" role="group" aria-label="${t('create.connectDots.colorPalette')}">
            ${swatchesHtml}
          </div>
          <button
            type="button"
            id="btn-rainbow"
            class="rainbow-btn ${isRainbowActive ? 'active' : ''}"
            aria-label="${rainbowLabel}"
            aria-pressed="${isRainbowActive ? 'true' : 'false'}"
            title="${rainbowLabel}"
          >
            <svg class="rainbow-icon" viewBox="0 0 40 40" width="30" height="30" aria-hidden="true">
              <path d="M7 27 A13 13 0 0 1 33 27" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" />
              <path d="M12 27 A8 8 0 0 1 28 27" fill="none" stroke="#FEF08A" stroke-width="3.5" stroke-linecap="round" />
              <circle cx="20" cy="12" r="2.2" fill="#FFFFFF" />
              <circle cx="31" cy="16" r="1.8" fill="#FFFFFF" />
              <circle cx="9" cy="16" r="1.8" fill="#FFFFFF" />
            </svg>
          </button>
        </div>
        <div class="tool-group">
          <button
            type="button"
            id="btn-eraser"
            class="studio-action-btn ${isEraserActive ? 'active' : ''}"
            aria-pressed="${isEraserActive ? 'true' : 'false'}"
          >${t('create.eraser')}</button>
          <div class="brush-size-group" role="group" aria-label="${t('create.brushSizesGroup')}">
            ${sizesHtml}
          </div>
        </div>
      </div>
      <div class="studio-toolbar">
        <div class="tool-group">
          <span style="font-weight:800; color:#475569;">${t('create.stamps')}:</span>
          ${stampsHtml}
        </div>
        <div class="tool-group">
          <button
            type="button"
            id="btn-undo"
            class="studio-action-btn undo-btn ${canUndo ? '' : 'is-disabled'}"
            aria-label="${undoAriaLabel}"
            aria-disabled="${canUndo ? 'false' : 'true'}"
            title="${undoAriaLabel}"
            ${canUndo ? '' : 'disabled'}
          >
            <svg class="undo-icon" viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
              <path d="M11 7 L5 13 L11 19" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M6 13 H16 A7 7 0 1 1 16 25 H12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
            </svg>
            <span>${t('create.undo')}</span>
          </button>
          <button type="button" id="btn-clear" class="studio-action-btn danger-btn">${t('create.clear')}</button>
          <button
            type="button"
            id="btn-save-gallery"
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
            id="btn-open-gallery"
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
            <span id="sketch-gallery-badge" class="gallery-count-pill">0</span>
          </button>
          <button type="button" id="btn-download-png" class="pill-btn primary-btn">${t('create.downloadPng')}</button>
        </div>
      </div>
      <div class="canvas-frame">
        <canvas id="sketch-canvas" class="sketch-canvas" width="${CANVAS_W}" height="${CANVAS_H}"></canvas>
      </div>
      <p id="studio-feedback" class="form-feedback" aria-live="polite" style="text-align:center; margin-top:10px;"></p>
      <section class="gallery-section">
        <div class="gallery-section-header">
          <h3 style="margin:0; font-size:1.25rem; font-weight:900;">${t('create.galleryTitle')}</h3>
          <span id="sketch-gallery-section-count" class="gallery-count-pill">0 / ${MAX_ARTWORKS}</span>
        </div>
        <div id="gallery-grid" class="gallery-grid"></div>
      </section>
    `;
  };

  const renderXylophone = () => {
    const barsHtml = XYLO_PADS.map(
      (pad, idx) => `
        <button
          type="button"
          class="xylo-bar"
          data-note-idx="${idx}"
          style="background:${pad.color}; height:${pad.height}px;"
        >
          <span class="xylo-dot" aria-hidden="true"></span>
          <span>${pad.note}</span>
          <span class="xylo-dot" aria-hidden="true"></span>
        </button>`,
    ).join('');

    return `
      <div class="xylophone-frame">
        <p style="margin:0; font-size:1.18rem; font-weight:700; color:#475569; text-align:center;">${t('create.xyloHint')}</p>
        <div id="xylo-bars" class="xylophone-bars">${barsHtml}</div>
      </div>
    `;
  };

  const wireSketch = () => {
    const canvas = container.querySelector('#sketch-canvas');
    if (!canvas) return;
    canvas.style.touchAction = 'none';
    const ctx = canvas.getContext('2d');
    syncBufferToVisible(ctx);
    syncUndoButtonState();

    const pointerGuard = createPointerGuard();
    let lastX = 0;
    let lastY = 0;

    const toCanvasPoint = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * CANVAS_W,
        y: ((event.clientY - rect.top) / rect.height) * CANVAS_H,
      };
    };

    const getStrokeWidth = (event) => {
      // Stylus pressure scales stroke naturally while keeping finger strokes steady.
      if (event.pointerType === 'pen' && typeof event.pressure === 'number' && event.pressure > 0) {
        return Math.max(4, sketchTool.brushSizePx * (0.45 + event.pressure * 1.1));
      }
      return sketchTool.brushSizePx;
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
        console.warn('[KidNet Create] setPointerCapture skipped:', error);
      }

      const pt = toCanvasPoint(event);
      pushUndoSnapshot();

      if (sketchTool.toolMode === 'stamp') {
        const scale =
          sketchTool.brushSizePx === SKETCH_BRUSH_SIZES[0].px
            ? 0.75
            : sketchTool.brushSizePx === SKETCH_BRUSH_SIZES[2].px
              ? 1.45
              : 1.05;
        drawStamp(
          bufferCtx,
          sketchTool.activeStamp,
          pt.x,
          pt.y,
          resolveSketchStrokeColor('stamp', sketchTool.brushColor),
          scale,
        );
        syncBufferToVisible(ctx);
        playPop();
        pointerGuard.releaseActivePointer();
        return;
      }

      lastX = pt.x;
      lastY = pt.y;
      const strokeColor = resolveSketchStrokeColor(
        sketchTool.toolMode,
        sketchTool.brushColor,
        sketchTool.rainbowHue,
      );
      const width = getStrokeWidth(event);
      bufferCtx.fillStyle = strokeColor;
      bufferCtx.beginPath();
      bufferCtx.arc(pt.x, pt.y, width / 2, 0, Math.PI * 2);
      bufferCtx.fill();
      syncBufferToVisible(ctx);
    });

    canvas.addEventListener('pointermove', (event) => {
      if (!pointerGuard.handlePointerMove(event) || sketchTool.toolMode === 'stamp') return;
      event.preventDefault();
      const pt = toCanvasPoint(event);
      const width = getStrokeWidth(event);
      bufferCtx.lineWidth = width;
      bufferCtx.lineCap = 'round';
      bufferCtx.lineJoin = 'round';

      if (sketchTool.toolMode === 'rainbow') {
        const dist = Math.hypot(pt.x - lastX, pt.y - lastY);
        const steps = Math.max(1, Math.ceil(dist / 16));
        let segX = lastX;
        let segY = lastY;
        const stepDist = dist / steps;
        for (let s = 1; s <= steps; s += 1) {
          const frac = s / steps;
          const nextX = lastX + (pt.x - lastX) * frac;
          const nextY = lastY + (pt.y - lastY) * frac;
          sketchTool = {
            ...sketchTool,
            rainbowHue: advanceRainbowHue(sketchTool.rainbowHue, stepDist),
          };
          bufferCtx.strokeStyle = resolveSketchStrokeColor(
            'rainbow',
            sketchTool.brushColor,
            sketchTool.rainbowHue,
          );
          bufferCtx.beginPath();
          bufferCtx.moveTo(segX, segY);
          bufferCtx.lineTo(nextX, nextY);
          bufferCtx.stroke();
          segX = nextX;
          segY = nextY;
        }
      } else {
        bufferCtx.strokeStyle = resolveSketchStrokeColor(
          sketchTool.toolMode,
          sketchTool.brushColor,
        );
        bufferCtx.beginPath();
        bufferCtx.moveTo(lastX, lastY);
        bufferCtx.lineTo(pt.x, pt.y);
        bufferCtx.stroke();
      }

      lastX = pt.x;
      lastY = pt.y;
      syncBufferToVisible(ctx);
    });

    const endStroke = (event) => {
      pointerGuard.handlePointerUp(event);
    };
    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);

    const syncSketchToolStates = () => {
      const isSolidActive = sketchTool.toolMode === 'brush' || sketchTool.toolMode === 'stamp';
      syncPaletteSwatchSelection(container, 'data-color', sketchTool.brushColor, isSolidActive);

      const rainbowBtn = container.querySelector('#btn-rainbow');
      if (rainbowBtn) {
        const isRainbow = sketchTool.toolMode === 'rainbow';
        rainbowBtn.classList.toggle('active', isRainbow);
        rainbowBtn.setAttribute('aria-pressed', isRainbow ? 'true' : 'false');
      }

      const eraserBtn = container.querySelector('#btn-eraser');
      if (eraserBtn) {
        const isEraser = sketchTool.toolMode === 'eraser';
        eraserBtn.classList.toggle('active', isEraser);
        eraserBtn.setAttribute('aria-pressed', isEraser ? 'true' : 'false');
      }

      container.querySelectorAll('.size-btn[data-size]').forEach((sizeBtn) => {
        const isSelected = Number(sizeBtn.getAttribute('data-size')) === sketchTool.brushSizePx;
        sizeBtn.classList.toggle('active', isSelected);
        sizeBtn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      });

      container.querySelectorAll('.stamp-btn[data-stamp]').forEach((stBtn) => {
        const isSelected =
          sketchTool.toolMode === 'stamp' &&
          stBtn.getAttribute('data-stamp') === sketchTool.activeStamp;
        stBtn.classList.toggle('active', isSelected);
        stBtn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      });
    };

    container.querySelectorAll('.color-swatch[data-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sketchTool = selectSketchColor(sketchTool, btn.getAttribute('data-color'));
        syncSketchToolStates();
        const lang = getLang();
        const colorAudio = getColorAudioSpec(sketchTool.brushColor, lang);
        if (colorAudio) {
          void announceColorSwatch(colorAudio.audioKey, colorAudio.label, lang);
        } else {
          playPop();
        }
      });
    });

    container.querySelector('#btn-rainbow')?.addEventListener('click', () => {
      sketchTool = toggleRainbowTool(sketchTool);
      syncSketchToolStates();
      if (sketchTool.toolMode === 'rainbow') {
        const lang = getLang();
        const rainbowAudio = getColorAudioSpec(RAINBOW_COLOR_ENTRY.id, lang);
        if (rainbowAudio) {
          void announceColorSwatch(rainbowAudio.audioKey, rainbowAudio.label, lang);
        } else {
          playPop();
        }
      } else {
        playPop();
      }
    });

    container.querySelector('#btn-eraser')?.addEventListener('click', () => {
      playPop();
      sketchTool = toggleEraserTool(sketchTool);
      syncSketchToolStates();
    });

    container.querySelectorAll('.size-btn[data-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playPop();
        sketchTool = selectBrushSize(sketchTool, btn.getAttribute('data-size'));
        syncSketchToolStates();
      });
    });

    container.querySelectorAll('.stamp-btn[data-stamp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playPop();
        sketchTool = toggleStampTool(sketchTool, btn.getAttribute('data-stamp') || '');
        syncSketchToolStates();
      });
    });

    container.querySelector('#btn-undo')?.addEventListener('click', () => {
      const prev = undoStack.pop();
      if (!prev) {
        syncUndoButtonState();
        return;
      }
      playPop();
      bufferCtx.putImageData(prev, 0, 0);
      syncBufferToVisible(ctx);
      syncUndoButtonState();
    });

    container.querySelector('#btn-clear')?.addEventListener('click', () => {
      playPop();
      pushUndoSnapshot();
      bufferCtx.fillStyle = '#FFFFFF';
      bufferCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      syncBufferToVisible(ctx);
    });

    container.querySelector('#btn-save-gallery')?.addEventListener('click', async () => {
      const feedback = container.querySelector('#studio-feedback');
      const saveBtn = container.querySelector('#btn-save-gallery');
      try {
        const encoded = await encodeCanvasForStorage(bufferCanvas);
        const res = await saveArtwork({
          source: 'sketchpad',
          templateId: null,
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
        showSparkleSaveToast(container.querySelector('#create-subview'), t('create.savedNotice'));
        if (feedback) {
          feedback.className = 'form-feedback ok';
          feedback.textContent = t('create.savedNotice');
        }
        void speakKey('create.savedNotice', t('create.savedNotice'), getLang());
        await refreshGallery();
      } catch (error) {
        console.error('[KidNet Create] Failed to save drawing to IndexedDB:', error);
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

    container.querySelector('#btn-open-gallery')?.addEventListener('click', () => {
      playPop();
      openMyGalleryModal({
        onReopenSketch: reopenArtworkOnSketchCanvas,
        onChanged: () => refreshGallery(),
      });
    });

    container.querySelector('#btn-download-png')?.addEventListener('click', () => {
      try {
        const dataUrl = bufferCanvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `kidnet-art-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        playSuccess();
      } catch (error) {
        console.error('[KidNet Create] PNG download failed:', error);
        playGentleError();
      }
    });

    void refreshGallery();
  };

  const wireXylophone = () => {
    const barsWrap = container.querySelector('#xylo-bars');
    if (!barsWrap) return;

    /** Track which bar each active pointer last struck for smooth glissando slides. */
    const activePointerBar = new Map();

    const triggerBar = (idx) => {
      const bar = barsWrap.querySelector(`.xylo-bar[data-note-idx="${idx}"]`);
      if (!bar) return;
      playXylophoneNote(idx);
      bar.classList.add('active');
      window.setTimeout(() => bar.classList.remove('active'), 160);
    };

    barsWrap.addEventListener('pointerdown', (event) => {
      const target = event.target.closest('.xylo-bar');
      if (!target) return;
      event.preventDefault();
      const idx = Number(target.getAttribute('data-note-idx'));
      activePointerBar.set(event.pointerId, idx);
      triggerBar(idx);
    });

    barsWrap.addEventListener('pointermove', (event) => {
      if (!activePointerBar.has(event.pointerId)) return;
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      const bar = hit ? hit.closest('.xylo-bar') : null;
      if (!bar) return;
      const idx = Number(bar.getAttribute('data-note-idx'));
      if (activePointerBar.get(event.pointerId) !== idx) {
        activePointerBar.set(event.pointerId, idx);
        triggerBar(idx);
      }
    });

    const releasePointer = (event) => {
      activePointerBar.delete(event.pointerId);
    };
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    // Allow keys 1-8 to play the pentatonic scale on desktop keyboards.
    keyListener = (event) => {
      const num = Number(event.key);
      if (num >= 1 && num <= 8) {
        triggerBar(num - 1);
      }
    };
    document.addEventListener('keydown', keyListener);
  };

  const render = () => {
    revokeInlinePreviews();
    detachKeyListener();
    cleanupSub();
    const ageProfile = getAgeProfile();
    const visibleTabs = getAllowedSubtabs('create', createTabIds, ageProfile);
    if (activeTab !== 'xylophone') {
      activeTab = resolveSafeSubtab('create', activeTab, createTabIds, ageProfile);
    }

    const tabsHtml = visibleTabs
      .map((tabId) => {
        const recBadge = isSubtabRecommendedForAge('create', tabId, ageProfile)
          ? '<span class="age-rec-badge" aria-hidden="true">5–6 ★</span>'
          : '';
        return `<button type="button" class="subtab-btn ${activeTab === tabId ? 'active' : ''}" data-tab="${tabId}">${t(`create.tabs.${tabId}`)}${recBadge}</button>`;
      })
      .join('');

    const inlineHtml =
      activeTab === 'sketch'
        ? renderSketch()
        : activeTab === 'xylophone'
          ? renderXylophone()
          : '';

    container.innerHTML = `
      <div class="subtab-bar">${tabsHtml}</div>
      <div class="module-panel" id="create-subview">${inlineHtml}</div>
    `;

    container.querySelectorAll('.subtab-btn[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.getAttribute('data-tab');
        if (!nextTab || nextTab === activeTab) {
          return;
        }
        playTap();
        activeTab = nextTab;
        stopSpeech();
        render();
        if (activeTab === 'xylophone') {
          void speakKey('create.xyloHint', t('create.xyloHint'), getLang());
        }
      });
    });

    if (activeTab === 'sketch') {
      wireSketch();
    } else if (activeTab === 'tracing') {
      const host = container.querySelector('#create-subview');
      if (host) unmountSub = mountTracing(host);
    } else if (activeTab === 'connectDots') {
      const host = container.querySelector('#create-subview');
      if (host) unmountSub = mountConnectDots(host);
    } else if (activeTab === 'musicStudio') {
      const host = container.querySelector('#create-subview');
      if (host) unmountSub = mountMusicStudio(host);
    } else if (activeTab === 'stickerSandbox') {
      const host = container.querySelector('#create-subview');
      if (host) unmountSub = mountStickerSandbox(host);
    } else if (activeTab === 'colorLab') {
      const host = container.querySelector('#create-subview');
      if (host) unmountSub = mountColorLab(host);
    } else if (activeTab === 'xylophone') {
      wireXylophone();
    } else {
      const host = container.querySelector('#create-subview');
      if (host) {
        unmountSub = mountColoring(host, {
          onOpenGallery: () =>
            openMyGalleryModal({
              onReopenSketch: reopenArtworkOnSketchCanvas,
            }),
          onOpenLightbox: (artwork, onDeleted) =>
            openArtworkLightbox(artwork, {
              onReopenSketch: reopenArtworkOnSketchCanvas,
              onDeleted,
            }),
          onShowSaveToast: (targetEl, message) => showSparkleSaveToast(targetEl, message),
        });
      }
    }
  };

  render();
  if (options.announceWelcome !== false) {
    void speakKey(
      'welcome.create',
      `${t('modules.create.title')}. ${t('modules.create.desc')}.`,
      getLang(),
    );
  }

  return () => {
    unsubscribeArtworks();
    closeMyGalleryModal();
    revokeInlinePreviews();
    detachKeyListener();
    cleanupSub();
    stopSpeech();
  };
}
