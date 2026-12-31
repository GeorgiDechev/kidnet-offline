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
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { saveDrawing, listDrawings, deleteDrawing, getState } from '../core/state.js';
import {
  getAllowedSubtabs,
  isSubtabRecommendedForAge,
  resolveSafeSubtab,
} from '../core/age_filter.js';
import { playTap } from '../core/sfx.js';
import {
  SHARED_COLOR_PALETTE,
  SHARED_PALETTE_HEXES,
  resolveSafePaletteHex,
  renderPaletteSwatchesHtml,
  syncPaletteSwatchSelection,
} from '../core/palette.js';
import { mountColoring } from './coloring.js';
import { mountTracing } from './tracing.js';
import { mountConnectDots } from './connect_dots.js';
import { mountMusicStudio } from './music_studio.js';
import { mountStickerSandbox } from './sticker_sandbox.js';
import { mountColorLab } from './color_lab.js';

const CANVAS_W = 1200;
const CANVAS_H = 750;
const MAX_UNDO_STEPS = 15;

export const SKETCH_PALETTE = SHARED_PALETTE_HEXES;
const PALETTE = SKETCH_PALETTE;
export const DEFAULT_SKETCH_BRUSH_HEX = '#1565C0';

/**
 * Resolve the effective Canvas2D stroke/fill hex color for Free Sketchpad.
 * Keeps the dedicated eraser mode separate while allowing `#FFFFFF` as a normal
 * white brush over colored strokes/fills, failing closed on invalid inputs.
 * @param {'brush'|'eraser'|'stamp'} mode
 * @param {unknown} selectedHex
 * @returns {string}
 */
export function resolveSketchStrokeColor(mode, selectedHex) {
  if (mode === 'eraser') {
    return '#FFFFFF';
  }
  return resolveSafePaletteHex(selectedHex, { fallbackHex: DEFAULT_SKETCH_BRUSH_HEX });
}

const BRUSH_SIZES = [
  { id: 's', labelKey: 'create.sizeS', px: 8 },
  { id: 'm', labelKey: 'create.sizeM', px: 18 },
  { id: 'l', labelKey: 'create.sizeL', px: 34 },
];

const STAMPS = [
  { id: 'star', labelKey: 'create.stampStar' },
  { id: 'rocket', labelKey: 'create.stampRocket' },
  { id: 'dino', labelKey: 'create.stampDino' },
  { id: 'heart', labelKey: 'create.stampHeart' },
];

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
  let brushColor = resolveSafePaletteHex(DEFAULT_SKETCH_BRUSH_HEX, {
    fallbackHex: DEFAULT_SKETCH_BRUSH_HEX,
  });
  let brushSizePx = BRUSH_SIZES[1].px;
  let toolMode = 'brush'; // 'brush' | 'eraser' | 'stamp'
  let activeStamp = 'star';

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

  /** @type {ImageData[]} */
  let undoStack = [];
  let keyListener = null;

  const pushUndoSnapshot = () => {
    try {
      const snap = bufferCtx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      undoStack.push(snap);
      if (undoStack.length > MAX_UNDO_STEPS) {
        undoStack.shift();
      }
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

  const refreshGallery = async () => {
    const grid = container.querySelector('#gallery-grid');
    if (!grid) return;
    try {
      const items = await listDrawings();
      if (items.length === 0) {
        grid.innerHTML = `<p style="color:#64748B; font-weight:700; grid-column:1 / -1;">${t('create.galleryEmpty')}</p>`;
        return;
      }
      grid.innerHTML = items
        .map(
          (item) => `
            <div class="gallery-item" data-id="${item.id}">
              <img class="gallery-thumb" src="${item.dataUrl}" alt="" />
              <div class="gallery-actions">
                <button type="button" class="gallery-btn" data-action="load" data-id="${item.id}">${t('create.galleryLoad')}</button>
                <button type="button" class="gallery-btn delete" data-action="delete" data-id="${item.id}">${t('create.galleryDelete')}</button>
              </div>
            </div>`,
        )
        .join('');

      grid.querySelectorAll('button[data-action="load"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const found = items.find((i) => i.id === id);
          if (!found) return;
          const img = new Image();
          img.onload = () => {
            pushUndoSnapshot();
            bufferCtx.fillStyle = '#FFFFFF';
            bufferCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            bufferCtx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
            const canvas = container.querySelector('#sketch-canvas');
            if (canvas) {
              syncBufferToVisible(canvas.getContext('2d'));
            }
            playSuccess();
          };
          img.onerror = (err) => {
            console.error('[KidNet Create] Failed to load drawing from gallery:', err);
            playGentleError();
          };
          img.src = found.dataUrl;
        });
      });

      grid.querySelectorAll('button[data-action="delete"]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          try {
            await deleteDrawing(id);
            playPop();
            await refreshGallery();
          } catch (error) {
            console.error('[KidNet Create] Failed to delete gallery item:', error);
            playGentleError();
          }
        });
      });
    } catch (error) {
      console.error('[KidNet Create] Failed to list IndexedDB gallery:', error);
      grid.innerHTML = `<p style="color:#DC2626; font-weight:700; grid-column:1 / -1;">${t('create.saveError')}</p>`;
    }
  };

  const renderSketch = () => {
    const swatchesHtml = renderPaletteSwatchesHtml(SHARED_COLOR_PALETTE, {
      selectedHex: brushColor,
      isToolActive: toolMode !== 'eraser',
      dataAttr: 'data-color',
      lang: getLang(),
    });

    const sizesHtml = BRUSH_SIZES.map(
      (s) => `
        <button type="button" class="size-btn ${brushSizePx === s.px ? 'active' : ''}" data-size="${s.px}">
          ${t(s.labelKey)}
        </button>`,
    ).join('');

    const stampsHtml = STAMPS.map(
      (st) => `
        <button type="button" class="stamp-btn ${toolMode === 'stamp' && activeStamp === st.id ? 'active' : ''}" data-stamp="${st.id}">
          ${t(st.labelKey)}
        </button>`,
    ).join('');

    return `
      <div class="studio-toolbar">
        <div class="palette-grid" role="group" aria-label="${t('create.connectDots.colorPalette')}">
          ${swatchesHtml}
        </div>
        <div class="tool-group">
          <button
            type="button"
            id="btn-eraser"
            class="studio-action-btn ${toolMode === 'eraser' ? 'active' : ''}"
            aria-pressed="${toolMode === 'eraser' ? 'true' : 'false'}"
          >${t('create.eraser')}</button>
          ${sizesHtml}
        </div>
      </div>
      <div class="studio-toolbar">
        <div class="tool-group">
          <span style="font-weight:800; color:#475569;">${t('create.stamps')}:</span>
          ${stampsHtml}
        </div>
        <div class="tool-group">
          <button type="button" id="btn-undo" class="studio-action-btn">${t('create.undo')}</button>
          <button type="button" id="btn-clear" class="studio-action-btn danger-btn">${t('create.clear')}</button>
          <button type="button" id="btn-save-gallery" class="pill-btn accent-btn">${t('create.saveGallery')}</button>
          <button type="button" id="btn-download-png" class="pill-btn primary-btn">${t('create.downloadPng')}</button>
        </div>
      </div>
      <div class="canvas-frame">
        <canvas id="sketch-canvas" class="sketch-canvas" width="${CANVAS_W}" height="${CANVAS_H}"></canvas>
      </div>
      <p id="studio-feedback" class="form-feedback" aria-live="polite" style="text-align:center; margin-top:10px;"></p>
      <section class="gallery-section">
        <h3 style="margin:0; font-size:1.25rem; font-weight:900;">${t('create.galleryTitle')}</h3>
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
    const ctx = canvas.getContext('2d');
    syncBufferToVisible(ctx);

    let activePointerId = null;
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
        return Math.max(4, brushSizePx * (0.45 + event.pressure * 1.1));
      }
      return brushSizePx;
    };

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      if (activePointerId !== null) return; // Palm/secondary finger rejection
      event.preventDefault();
      activePointerId = event.pointerId;
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (error) {
        console.warn('[KidNet Create] setPointerCapture skipped:', error);
      }

      const pt = toCanvasPoint(event);
      pushUndoSnapshot();

      if (toolMode === 'stamp') {
        const scale = brushSizePx === 8 ? 0.75 : brushSizePx === 34 ? 1.45 : 1.05;
        drawStamp(bufferCtx, activeStamp, pt.x, pt.y, resolveSketchStrokeColor('stamp', brushColor), scale);
        syncBufferToVisible(ctx);
        playPop();
        activePointerId = null;
        return;
      }

      lastX = pt.x;
      lastY = pt.y;
      const strokeColor = resolveSketchStrokeColor(toolMode, brushColor);
      const width = getStrokeWidth(event);
      bufferCtx.fillStyle = strokeColor;
      bufferCtx.beginPath();
      bufferCtx.arc(pt.x, pt.y, width / 2, 0, Math.PI * 2);
      bufferCtx.fill();
      syncBufferToVisible(ctx);
    });

    canvas.addEventListener('pointermove', (event) => {
      if (activePointerId !== event.pointerId || toolMode === 'stamp') return;
      event.preventDefault();
      const pt = toCanvasPoint(event);
      const strokeColor = resolveSketchStrokeColor(toolMode, brushColor);
      bufferCtx.strokeStyle = strokeColor;
      bufferCtx.lineWidth = getStrokeWidth(event);
      bufferCtx.lineCap = 'round';
      bufferCtx.lineJoin = 'round';
      bufferCtx.beginPath();
      bufferCtx.moveTo(lastX, lastY);
      bufferCtx.lineTo(pt.x, pt.y);
      bufferCtx.stroke();
      lastX = pt.x;
      lastY = pt.y;
      syncBufferToVisible(ctx);
    });

    const endStroke = (event) => {
      if (activePointerId !== event.pointerId) return;
      activePointerId = null;
    };
    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);

    const syncSketchToolStates = () => {
      syncPaletteSwatchSelection(container, 'data-color', brushColor, toolMode !== 'eraser');
      const eraserBtn = container.querySelector('#btn-eraser');
      if (eraserBtn) {
        const isEraser = toolMode === 'eraser';
        eraserBtn.classList.toggle('active', isEraser);
        eraserBtn.setAttribute('aria-pressed', isEraser ? 'true' : 'false');
      }
      container.querySelectorAll('.stamp-btn[data-stamp]').forEach((stBtn) => {
        stBtn.classList.toggle(
          'active',
          toolMode === 'stamp' && stBtn.getAttribute('data-stamp') === activeStamp,
        );
      });
    };

    container.querySelectorAll('.color-swatch[data-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playPop();
        brushColor = resolveSafePaletteHex(btn.getAttribute('data-color'), {
          fallbackHex: DEFAULT_SKETCH_BRUSH_HEX,
        });
        if (toolMode === 'eraser') {
          toolMode = 'brush';
        }
        syncSketchToolStates();
      });
    });

    container.querySelector('#btn-eraser')?.addEventListener('click', () => {
      playPop();
      toolMode = toolMode === 'eraser' ? 'brush' : 'eraser';
      syncSketchToolStates();
    });

    container.querySelectorAll('.size-btn[data-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playPop();
        brushSizePx = Number(btn.getAttribute('data-size'));
        render();
      });
    });

    container.querySelectorAll('.stamp-btn[data-stamp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playPop();
        const id = btn.getAttribute('data-stamp');
        if (toolMode === 'stamp' && activeStamp === id) {
          toolMode = 'brush';
        } else {
          toolMode = 'stamp';
          activeStamp = id;
        }
        render();
      });
    });

    container.querySelector('#btn-undo')?.addEventListener('click', () => {
      if (undoStack.length === 0) return;
      playPop();
      const prev = undoStack.pop();
      bufferCtx.putImageData(prev, 0, 0);
      syncBufferToVisible(ctx);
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
      try {
        const dataUrl = bufferCanvas.toDataURL('image/png');
        await saveDrawing(dataUrl, CANVAS_W, CANVAS_H);
        playSuccess();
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
          feedback.textContent = t('create.saveError');
        }
      }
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
      if (host) unmountSub = mountColoring(host);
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
    detachKeyListener();
    cleanupSub();
    stopSpeech();
  };
}
