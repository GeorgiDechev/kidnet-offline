/**
 * Offline KidNet — Cross-App Offline Sticker Album (`Албум със стикери` / `Sticker Album`).
 *
 * Provides:
 * - 36 collectible transparent-background SVG stickers across 4 themed pages (9 × 4).
 * - Mystery silhouettes for locked stickers showing how many stars remain.
 * - Interactive Sticker Scene Board per page where unlocked stickers can be
 *   stamped, dragged freely with finger/stylus (`PointerEvent`, `touch-action: none`),
 *   removed individually, or cleared per scene (persisted in `js/core/state.js`).
 * - Joyful non-blocking "New Sticker Unlocked!" celebratory toast banner with
 *   sparkle chime and spoken celebration clip.
 */

import { getLang, t } from '../core/i18n.js';
import {
  getState,
  awardActivityStar,
  placeSticker,
  updatePlacedSticker,
  removePlacedSticker,
  clearPageStickers,
} from '../core/state.js';
import {
  playPop,
  playSuccess,
  playCelebrate,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import {
  STICKER_PAGES,
  STICKER_CATALOG,
  STICKER_IDS,
  STICKER_PAGE_SCENES,
} from '../data/sticker_svgs.js';
import { playTap } from '../core/sfx.js';
import { mountStickerSandbox } from './sticker_sandbox.js';

export { STICKER_PAGES, STICKER_CATALOG, STICKER_IDS, awardActivityStar };

const STARS_PER_STICKER = 2;

let activeToastEl = null;
let toastDismissTimer = null;
let toastSpeakTimer = null;

/**
 * Look up a sticker definition by its unique ID.
 * @param {string} stickerId
 */
export function getStickerById(stickerId) {
  return STICKER_CATALOG.find((item) => item.id === stickerId) || null;
}

/**
 * Compute how many additional stars are needed to unlock the sticker at its
 * deterministic catalog position.
 * @param {string} stickerId
 * @param {number} totalStars
 * @returns {number}
 */
export function getStarsRemainingForSticker(stickerId, totalStars) {
  const idx = STICKER_IDS.indexOf(stickerId);
  if (idx === -1) return 0;
  const requiredStars = (idx + 1) * STARS_PER_STICKER;
  return Math.max(0, requiredStars - Math.max(0, Number(totalStars) || 0));
}

/** Dismiss any currently visible "New Sticker Unlocked!" toast cleanly. */
export function dismissStickerToast() {
  if (toastDismissTimer !== null) {
    clearTimeout(toastDismissTimer);
    toastDismissTimer = null;
  }
  if (toastSpeakTimer !== null) {
    clearTimeout(toastSpeakTimer);
    toastSpeakTimer = null;
  }
  if (activeToastEl) {
    activeToastEl.remove();
    activeToastEl = null;
  }
}

/**
 * Display a joyful, non-blocking "New Sticker Unlocked!" toast banner when a
 * child earns enough stars to unlock a new sticker.
 *
 * @param {string[]} newlyUnlockedIds
 * @param {{ onOpenAlbum?: () => void }} [options]
 */
export function showStickerUnlockedToast(newlyUnlockedIds, options = {}) {
  if (
    !Array.isArray(newlyUnlockedIds) ||
    newlyUnlockedIds.length === 0 ||
    typeof document === 'undefined' ||
    !document.body
  ) {
    return;
  }

  dismissStickerToast();

  const firstSticker = getStickerById(newlyUnlockedIds[0]);
  if (!firstSticker) return;

  const toast = document.createElement('div');
  toast.className = 'sticker-unlock-toast bounce-pop';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  const stickerName = t(firstSticker.labelKey);
  toast.innerHTML = `
    <div class="sticker-toast-art" aria-hidden="true">${firstSticker.svg}</div>
    <div class="sticker-toast-body">
      <strong class="sticker-toast-title">✨ ${t('stickers.unlockedToast')}</strong>
      <span class="sticker-toast-name">${stickerName}</span>
    </div>
    <button type="button" class="pill-btn accent-btn sticker-toast-open" id="btn-toast-open-album">
      ${t('stickers.openAlbumBtn')}
    </button>
    <button type="button" class="sticker-toast-close" id="btn-toast-close" aria-label="${t('common.close')}">✕</button>
  `;

  toast.querySelector('#btn-toast-open-album')?.addEventListener('click', () => {
    playPop();
    dismissStickerToast();
    if (typeof options.onOpenAlbum === 'function') {
      options.onOpenAlbum();
    }
  });

  toast.querySelector('#btn-toast-close')?.addEventListener('click', () => {
    playPop();
    dismissStickerToast();
  });

  document.body.appendChild(toast);
  activeToastEl = toast;

  // Delay unlock voice briefly so it complements (rather than cuts off) the activity victory phrase.
  // Skipped in quiet mode (e.g. Bedtime Stories Night Mode) so loud chimes never wake the child.
  if (!options.quiet) {
    toastSpeakTimer = window.setTimeout(() => {
      toastSpeakTimer = null;
      playCelebrate();
      void speakKey('stickers.unlockedToast', t('stickers.unlockedToast'), getLang());
    }, 1500);
  }

  toastDismissTimer = window.setTimeout(() => {
    dismissStickerToast();
  }, 6800);
}

/**
 * Mount the interactive Offline Sticker Album into `container`.
 * @param {HTMLElement} container
 * @param {{ announceWelcome?: boolean }} [options]
 * @returns {() => void} Cleanup callback invoked on unmount.
 */
export function mountStickers(container, options = {}) {
  let activeView = options.initialSubtab === 'sandbox' ? 'sandbox' : 'album'; // 'album' | 'sandbox'
  let activePageId = STICKER_PAGES[0].id;
  let selectedPlacedIndex = null;
  let stampJitterIndex = 0;
  let activeCleanupFns = [];
  let unmountSandbox = null;

  const cleanupListeners = () => {
    activeCleanupFns.forEach((fn) => fn());
    activeCleanupFns = [];
    if (unmountSandbox) {
      unmountSandbox();
      unmountSandbox = null;
    }
  };

  /** Pick a pleasant non-overlapping default stamp position inside the scene. */
  const getNextStampCoords = () => {
    const spots = [
      { x: 24, y: 42 },
      { x: 50, y: 36 },
      { x: 74, y: 44 },
      { x: 34, y: 68 },
      { x: 64, y: 66 },
      { x: 18, y: 64 },
      { x: 80, y: 68 },
      { x: 48, y: 58 },
      { x: 50, y: 24 },
    ];
    const spot = spots[stampJitterIndex % spots.length];
    stampJitterIndex += 1;
    return spot;
  };

  const render = () => {
    cleanupListeners();

    const state = getState();
    const rewards = state.rewards;
    const unlockedSet = new Set(rewards.unlockedStickerIds);
    const activePage = STICKER_PAGES.find((p) => p.id === activePageId) || STICKER_PAGES[0];
    const pageStickers = STICKER_CATALOG.filter((item) => item.pageId === activePage.id);

    const starsToNext =
      unlockedSet.size >= STICKER_CATALOG.length
        ? 0
        : STARS_PER_STICKER - (rewards.totalStars % STARS_PER_STICKER);

    const pageTabsHtml = STICKER_PAGES.map((page) => {
      const items = STICKER_CATALOG.filter((s) => s.pageId === page.id);
      const countOwned = items.filter((s) => unlockedSet.has(s.id)).length;
      return `
        <button
          type="button"
          class="subtab-btn sticker-page-tab ${page.id === activePage.id ? 'active' : ''}"
          data-sticker-page="${page.id}"
        >
          <span>${t(page.labelKey)}</span>
          <span class="sticker-tab-count">${countOwned}/${items.length}</span>
        </button>`;
    }).join('');

    const placedWithGlobalIdx = rewards.placedStickers
      .map((entry, globalIndex) => ({ ...entry, globalIndex }))
      .filter((entry) => entry.pageId === activePage.id);

    const placedHtml = placedWithGlobalIdx
      .map((entry) => {
        const sticker = getStickerById(entry.id);
        if (!sticker) return '';
        const isSelected = selectedPlacedIndex === entry.globalIndex;
        return `
          <div
            class="placed-sticker ${isSelected ? 'selected' : ''}"
            data-placed-idx="${entry.globalIndex}"
            style="left:${entry.x}%; top:${entry.y}%; transform:translate(-50%, -50%) scale(${entry.scale});"
            role="button"
            tabindex="0"
            aria-label="${t(sticker.labelKey)}"
          >
            ${sticker.svg}
            ${
              isSelected
                ? `<button type="button" class="placed-sticker-del" data-del-placed="${entry.globalIndex}" aria-label="${t('stickers.removeSticker')}">✕</button>`
                : ''
            }
          </div>`;
      })
      .join('');

    const trayHtml = pageStickers
      .map((sticker) => {
        const isUnlocked = unlockedSet.has(sticker.id);
        const starsLeft = getStarsRemainingForSticker(sticker.id, rewards.totalStars);
        const label = t(sticker.labelKey);
        return `
          <button
            type="button"
            class="sticker-card ${isUnlocked ? 'unlocked' : 'locked'}"
            data-sticker-id="${sticker.id}"
            aria-label="${isUnlocked ? label : t('stickers.lockedLabel', { stars: starsLeft })}"
          >
            <span class="sticker-card-art ${isUnlocked ? '' : 'is-silhouette'}">${sticker.svg}</span>
            <span class="sticker-card-label">
              ${isUnlocked ? label : `🔒 ⭐ ${starsLeft}`}
            </span>
          </button>`;
      })
      .join('');

    const progressMsg =
      starsToNext === 0
        ? t('stickers.allUnlocked')
        : t('stickers.nextUnlockHint', { stars: starsToNext });

    const modeSwitchHtml = `
      <div class="stickers-mode-switch" role="tablist">
        <button type="button" class="tier-btn ${activeView === 'album' ? 'active' : ''}" data-stickers-mode="album">
          ⭐ ${t('stickers.modeAlbum')}
        </button>
        <button type="button" class="tier-btn ${activeView === 'sandbox' ? 'active' : ''}" data-stickers-mode="sandbox">
          🎨 ${t('stickers.modeSandbox')}
        </button>
      </div>
    `;

    if (activeView === 'sandbox') {
      container.innerHTML = `
        <div class="stickers-module">
          <div class="stickers-header-bar">
            <div class="stickers-stats-group">
              <span class="stars-pill">⭐ ${t('stickers.starsTotal', { count: rewards.totalStars })}</span>
              <span class="timer-chip">${t('stickers.collectedCount', { count: unlockedSet.size, total: STICKER_CATALOG.length })}</span>
            </div>
            ${modeSwitchHtml}
          </div>
          <div class="module-panel" id="stickers-sandbox-host"></div>
        </div>
      `;

      container.querySelectorAll('[data-stickers-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextMode = btn.getAttribute('data-stickers-mode');
          if (!nextMode || nextMode === activeView) return;
          playTap();
          activeView = nextMode;
          render();
        });
      });

      const sandboxHost = container.querySelector('#stickers-sandbox-host');
      if (sandboxHost) {
        unmountSandbox = mountStickerSandbox(sandboxHost);
      }
      return;
    }

    container.innerHTML = `
      <div class="stickers-module">
        <div class="stickers-header-bar">
          <div class="stickers-stats-group">
            <span class="stars-pill">⭐ ${t('stickers.starsTotal', { count: rewards.totalStars })}</span>
            <span class="timer-chip">${t('stickers.collectedCount', { count: unlockedSet.size, total: STICKER_CATALOG.length })}</span>
          </div>
          ${modeSwitchHtml}
          <p class="stickers-progress-hint">${progressMsg}</p>
        </div>

        <div class="subtab-bar">${pageTabsHtml}</div>

        <div class="module-panel stickers-workspace">
          <div class="stickers-scene-header">
            <p class="activity-hint" style="margin:0;">${t('stickers.boardHint')}</p>
            <button
              type="button"
              id="btn-clear-sticker-scene"
              class="pill-btn secondary-btn"
              ${placedWithGlobalIdx.length === 0 ? 'disabled' : ''}
            >
              ${t('stickers.clearScene')}
            </button>
          </div>

          <div
            id="sticker-scene-board"
            class="sticker-scene-board"
            data-page-id="${activePage.id}"
            style="border-color:${activePage.border};"
          >
            ${STICKER_PAGE_SCENES[activePage.id] || ''}
            <div class="sticker-scene-layer" id="sticker-scene-layer">
              ${placedHtml}
            </div>
            ${
              placedWithGlobalIdx.length === 0
                ? `<div class="sticker-scene-empty">${t('stickers.sceneEmpty')}</div>`
                : ''
            }
          </div>

          <div id="sticker-album-feedback" class="feedback-banner" aria-live="polite"></div>

          <h3 class="stickers-tray-title">${t(activePage.labelKey)}</h3>
          <div class="stickers-tray-grid">${trayHtml}</div>
        </div>
      </div>
    `;

    // Wire Album / Sandbox mode toggle
    container.querySelectorAll('[data-stickers-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-stickers-mode');
        if (!nextMode || nextMode === activeView) return;
        playTap();
        activeView = nextMode;
        render();
      });
    });

    // Wire page tabs
    container.querySelectorAll('.sticker-page-tab[data-sticker-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextPage = btn.getAttribute('data-sticker-page');
        if (!nextPage || nextPage === activePageId) return;
        playPop();
        activePageId = nextPage;
        selectedPlacedIndex = null;
        render();
      });
    });

    // Wire Clear Scene button
    container.querySelector('#btn-clear-sticker-scene')?.addEventListener('click', () => {
      playPop();
      selectedPlacedIndex = null;
      clearPageStickers(activePage.id);
      render();
      void speakKey('stickers.sceneCleared', t('stickers.sceneCleared'), getLang());
    });

    // Wire Sticker Tray buttons (stamp unlocked / gentle hint on locked)
    container.querySelectorAll('.sticker-card[data-sticker-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stickerId = btn.getAttribute('data-sticker-id');
        if (!stickerId) return;
        const feedback = container.querySelector('#sticker-album-feedback');
        if (!unlockedSet.has(stickerId)) {
          btn.classList.remove('wobble');
          void btn.offsetWidth;
          btn.classList.add('wobble');
          playPop();
          const starsLeft = getStarsRemainingForSticker(stickerId, rewards.totalStars);
          if (feedback) {
            feedback.className = 'feedback-banner try';
            feedback.textContent = t('stickers.lockedLabel', { stars: starsLeft });
          }
          void speakKey('stickers.tapLocked', t('stickers.tapLocked'), getLang());
          return;
        }

        const coords = getNextStampCoords();
        const placedOk = placeSticker(stickerId, activePage.id, coords.x, coords.y, 1);
        if (placedOk) {
          playSuccess();
          selectedPlacedIndex = getState().rewards.placedStickers.length - 1;
          render();
          const updatedFeedback = container.querySelector('#sticker-album-feedback');
          const sticker = getStickerById(stickerId);
          if (updatedFeedback && sticker) {
            updatedFeedback.className = 'feedback-banner ok';
            updatedFeedback.textContent = `${t(sticker.labelKey)} ✨`;
          }
        }
      });
    });

    // Wire interactive dragging & removal on placed stickers in the scene board
    const boardEl = container.querySelector('#sticker-scene-board');
    if (boardEl) {
      let dragState = null;

      boardEl.addEventListener('pointerdown', (event) => {
        const delBtn = event.target.closest('[data-del-placed]');
        if (delBtn) {
          event.stopPropagation();
          const idx = Number(delBtn.getAttribute('data-del-placed'));
          playPop();
          selectedPlacedIndex = null;
          removePlacedSticker(idx);
          render();
          return;
        }

        const itemEl = event.target.closest('.placed-sticker[data-placed-idx]');
        if (!itemEl) {
          if (selectedPlacedIndex !== null) {
            selectedPlacedIndex = null;
            render();
          }
          return;
        }
        if (event.button !== 0 && event.pointerType === 'mouse') return;

        event.preventDefault();
        const placedIdx = Number(itemEl.getAttribute('data-placed-idx'));
        const rect = boardEl.getBoundingClientRect();
        const startX = event.clientX;
        const startY = event.clientY;

        dragState = {
          pointerId: event.pointerId,
          placedIdx,
          itemEl,
          boardRect: rect,
          startX,
          startY,
          moved: false,
          lastPctX: null,
          lastPctY: null,
        };
        itemEl.classList.add('dragging');
        try {
          itemEl.setPointerCapture(event.pointerId);
        } catch (error) {
          console.warn('[KidNet Stickers] setPointerCapture skipped:', error);
        }
      });

      const onPointerMove = (event) => {
        if (!dragState || dragState.pointerId !== event.pointerId) return;
        const dist = Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
        if (dist > 6) {
          dragState.moved = true;
        }
        if (!dragState.moved) return;

        const rect = dragState.boardRect;
        if (!rect.width || !rect.height) return;
        const pctX = Math.max(6, Math.min(94, ((event.clientX - rect.left) / rect.width) * 100));
        const pctY = Math.max(10, Math.min(90, ((event.clientY - rect.top) / rect.height) * 100));
        dragState.lastPctX = pctX;
        dragState.lastPctY = pctY;
        dragState.itemEl.style.left = `${pctX}%`;
        dragState.itemEl.style.top = `${pctY}%`;
      };

      const finishDrag = (event) => {
        if (!dragState || dragState.pointerId !== event.pointerId) return;
        const st = dragState;
        dragState = null;
        st.itemEl.classList.remove('dragging');

        if (st.moved && st.lastPctX !== null && st.lastPctY !== null) {
          playPop();
          updatePlacedSticker(st.placedIdx, { x: st.lastPctX, y: st.lastPctY });
          selectedPlacedIndex = st.placedIdx;
          render();
        } else {
          playPop();
          selectedPlacedIndex = selectedPlacedIndex === st.placedIdx ? null : st.placedIdx;
          render();
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', finishDrag);

      activeCleanupFns.push(() => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', finishDrag);
        window.removeEventListener('pointercancel', finishDrag);
      });
    }
  };

  render();
  if (options.announceWelcome !== false) {
    void speakKey('stickers.welcome', t('stickers.welcome'), getLang());
  }

  return () => {
    cleanupListeners();
    stopSpeech();
  };
}
