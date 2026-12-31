/**
 * Offline KidNet — Caregiver Gate & Settings Dashboard Controller.
 *
 * Implements:
 * - Discrete 3-second press-and-hold Parents trigger with smooth SVG ring
 *   progress to prevent toddler mis-taps (bound on both header and break lock).
 * - PIN verification modal with touch keypad, keyboard digit entry, and a
 *   persisted 30-second lockout countdown after 5 failed attempts.
 * - Full Caregiver Dashboard modal: default-PIN security warning banner,
 *   daily screen-time stats & presets, +15 min extension, timer reset,
 *   BG/EN language toggle, sound/TTS toggles, per-module switches, and
 *   Change PIN flow.
 */

import {
  getState,
  verifyPin,
  changePin,
  getLockoutRemainingMs,
  extendTimeMinutes,
  resetTodayTimer,
  disableTimerForToday,
  startBreakNow,
  setDailyLimit,
  updateSettings,
  resetStickerAlbum,
  applyValidatedBackup,
} from './state.js';
import {
  BACKUP_ERROR_CODES,
  MAX_BACKUP_BYTES,
  buildCaregiverStats,
  downloadBackupFile,
  validateBackupJson,
} from './backup.js';
import { STICKER_IDS } from '../data/sticker_svgs.js';
import {
  DEFAULT_PINNED_ACTIVITIES,
  KID_HOME_ACTIVITY_CATALOG,
  MAX_PINNED_ACTIVITIES,
  MIN_PINNED_ACTIVITIES,
  normalizePinnedActivities,
} from './kid_home.js';
import {
  MIN_VISIBLE_ACTIVITIES,
  TOTAL_ACTIVITIES_COUNT,
  VISUAL_HOME_ACTIVITY_CATALOG,
  detectActiveActivityPreset,
  getActivityPresetHiddenIds,
  getActivityPresetUiPrefs,
  getVisibleActivityCount,
  sanitizeUiPrefs,
  toggleActivityVisibility,
} from './ui_prefs.js';
import { t, applyTranslations } from './i18n.js';
import { playPop, playSuccess, playGentleError, stopSpeech } from './audio.js';
import { playTap } from './sfx.js';
import {
  MAX_ARTWORKS,
  countArtworks,
  clearArtworks,
  onArtworksChanged,
} from './artwork_store.js';

const HOLD_DURATION_MS = 3000;
const RING_CIRCUMFERENCE = 169.65;

let pinBuffer = '';
let isVerifyingPin = false;
let lockoutIntervalId = null;
let latestOfflineStatus = null;
let offlineSyncRequested = false;
let pinSuccessDestination = 'dashboard'; // 'dashboard' | 'break_unlock'

const SW_MESSAGE_TIMEOUT_MS = 120000;

/**
 * Send a command message (`KIDNET_GET_OFFLINE_STATUS` or `KIDNET_PRECACHE_ALL`)
 * to the active Service Worker and await its structured readiness snapshot.
 * Returns `null` when the Service Worker is unavailable (e.g. non-HTTPS LAN HTTP).
 * @param {'KIDNET_GET_OFFLINE_STATUS' | 'KIDNET_PRECACHE_ALL'} messageType
 * @returns {Promise<object | null>}
 */
async function sendServiceWorkerCommand(messageType) {
  if (
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !window.isSecureContext
  ) {
    return null;
  }

  let worker = navigator.serviceWorker.controller;
  if (!worker) {
    try {
      const registration = await navigator.serviceWorker.ready;
      worker = registration && (registration.active || registration.waiting || registration.installing);
    } catch (error) {
      console.warn('[KidNet Caregiver] Service Worker ready wait failed:', error);
      return null;
    }
  }
  if (!worker) {
    return null;
  }

  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timerId = window.setTimeout(() => {
      console.warn(`[KidNet Caregiver] Timed out waiting for SW response to ${messageType}.`);
      resolve(null);
    }, SW_MESSAGE_TIMEOUT_MS);

    channel.port1.onmessage = (event) => {
      window.clearTimeout(timerId);
      resolve(event.data || null);
    };

    try {
      worker.postMessage({ type: messageType }, [channel.port2]);
    } catch (error) {
      window.clearTimeout(timerId);
      console.error(`[KidNet Caregiver] Failed to post ${messageType} to Service Worker:`, error);
      resolve(null);
    }
  });
}

/**
 * Render the Offline Readiness Status card inside the Caregiver Dashboard.
 * Safe to invoke whenever live SW progress arrives or the UI language changes.
 */
export function renderOfflineReadiness() {
  const badgeEl = document.getElementById('offline-status-badge');
  const textEl = document.getElementById('offline-status-text');
  const barEl = document.getElementById('offline-progress-bar');
  const metaEl = document.getElementById('offline-status-meta');
  const syncBtn = document.getElementById('btn-sync-offline');
  if (!badgeEl || !textEl || !barEl || !metaEl || !syncBtn) {
    return;
  }

  const swSupported =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.isSecureContext;

  if (!swSupported) {
    badgeEl.className = 'offline-badge offline-badge-pending';
    badgeEl.textContent = 'HTTP';
    textEl.textContent = t('caregiver.offlineUnavailable');
    barEl.style.width = '0%';
    metaEl.textContent = '';
    syncBtn.disabled = true;
    syncBtn.textContent = t('caregiver.offlineSyncBtn');
    return;
  }

  const status = latestOfflineStatus;
  if (!status) {
    badgeEl.className = 'offline-badge offline-badge-pending';
    badgeEl.textContent = '...';
    textEl.textContent = t('caregiver.offlineChecking');
    barEl.style.width = '0%';
    metaEl.textContent = '';
    syncBtn.disabled = offlineSyncRequested;
    syncBtn.textContent = offlineSyncRequested
      ? t('caregiver.offlineSyncingBtn')
      : t('caregiver.offlineSyncBtn');
    return;
  }

  const cachedAudio = Number(status.cachedAudio) || 0;
  const totalAudio = Number(status.totalAudio) || 0;
  const cachedPhotos = Number(status.cachedPhotos) || 0;
  const totalPhotos = Number(status.totalPhotos) || 0;
  const cachedCore = Number(status.cachedCore) || 0;
  const totalCore = Number(status.totalCore) || 0;
  const isBusy = Boolean(status.inProgress || offlineSyncRequested);

  const totalItems = totalCore + totalAudio + totalPhotos;
  const cachedItems = cachedCore + cachedAudio + cachedPhotos;
  const pct = totalItems > 0 ? Math.min(100, Math.round((cachedItems / totalItems) * 100)) : 0;

  barEl.style.width = `${pct}%`;
  badgeEl.textContent =
    totalAudio > 0 || totalPhotos > 0
      ? `${cachedAudio}/${totalAudio} • ${cachedPhotos}/${totalPhotos}`
      : `${pct}%`;

  const counts = {
    cachedAudio,
    totalAudio,
    cachedPhotos,
    totalPhotos,
    cachedCore,
    totalCore,
  };

  if (status.ready) {
    badgeEl.className = 'offline-badge offline-badge-ready';
    textEl.textContent = t('caregiver.offlineReady', counts);
  } else if (isBusy) {
    badgeEl.className = 'offline-badge offline-badge-syncing';
    textEl.textContent = t('caregiver.offlineSyncing', counts);
  } else if (status.error && (cachedAudio < totalAudio || cachedPhotos < totalPhotos)) {
    badgeEl.className = 'offline-badge offline-badge-pending';
    textEl.textContent = `${t('caregiver.offlinePartial', counts)} — ${t('caregiver.offlineError')}`;
  } else {
    badgeEl.className = 'offline-badge offline-badge-pending';
    textEl.textContent = t('caregiver.offlinePartial', counts);
  }

  metaEl.textContent = t('caregiver.offlineMeta', {
    cachedCore,
    totalCore,
    version: status.cacheVersion || 'kidnet-offline-v25',
  });

  syncBtn.disabled = isBusy;
  syncBtn.textContent = isBusy ? t('caregiver.offlineSyncingBtn') : t('caregiver.offlineSyncBtn');
}

/**
 * Query the Service Worker for current offline readiness and refresh the card.
 * @returns {Promise<object | null>}
 */
export async function refreshOfflineStatus() {
  const status = await sendServiceWorkerCommand('KIDNET_GET_OFFLINE_STATUS');
  if (status && status.type === 'KIDNET_OFFLINE_STATUS') {
    latestOfflineStatus = status;
  }
  renderOfflineReadiness();
  return latestOfflineStatus;
}

/**
 * Trigger a full offline pack verification & preload in the Service Worker.
 * @returns {Promise<object | null>}
 */
export async function triggerOfflinePrecache() {
  if (offlineSyncRequested) {
    return latestOfflineStatus;
  }
  offlineSyncRequested = true;
  renderOfflineReadiness();
  try {
    const status = await sendServiceWorkerCommand('KIDNET_PRECACHE_ALL');
    if (status && status.type === 'KIDNET_OFFLINE_STATUS') {
      latestOfflineStatus = status;
    }
  } finally {
    offlineSyncRequested = false;
    renderOfflineReadiness();
  }
  return latestOfflineStatus;
}

/** Format seconds cleanly as `MM:SS` (or `H:MM:SS` if >= 1 hour). */
export function formatSeconds(totalSec) {
  const safe = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Return true when either the PIN modal, Break-Unlock modal, or Caregiver Dashboard is open.
 * The active screen-time ticker pauses while a caregiver is inside these modals.
 * @returns {boolean}
 */
export function isCaregiverUiOpen() {
  const pinModal = document.getElementById('pin-modal');
  const dashModal = document.getElementById('caregiver-modal');
  const breakUnlockModal = document.getElementById('break-unlock-modal');
  return Boolean(
    (pinModal && !pinModal.hidden) ||
      (dashModal && !dashModal.hidden) ||
      (breakUnlockModal && !breakUnlockModal.hidden),
  );
}

/** Update body scroll lock whenever modals or the break overlay are visible. */
export function syncBodyModalClass() {
  const breakOverlay = document.getElementById('break-overlay');
  const isLockedVisible = Boolean(breakOverlay && !breakOverlay.hidden);
  document.body.classList.toggle('modal-open', isCaregiverUiOpen() || isLockedVisible);
}

/**
 * Attach a 3-second press-and-hold listener with SVG progress ring animation.
 * @param {HTMLElement | null} button
 * @param {() => void} onUnlocked
 */
function bindHoldTrigger(button, onUnlocked) {
  if (!button) {
    return;
  }
  const progressCircle = button.querySelector('.hold-ring-progress');
  let rafId = null;
  let startMs = 0;
  let activePointerId = null;

  const resetRing = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    activePointerId = null;
    button.classList.remove('holding');
    if (progressCircle) {
      progressCircle.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    }
  };

  const step = (now) => {
    const elapsed = now - startMs;
    const progress = Math.min(1, elapsed / HOLD_DURATION_MS);
    if (progressCircle) {
      progressCircle.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
    }
    if (progress >= 1) {
      resetRing();
      playPop();
      onUnlocked();
      return;
    }
    rafId = requestAnimationFrame(step);
  };

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    resetRing();
    activePointerId = event.pointerId;
    startMs = performance.now();
    button.classList.add('holding');
    try {
      button.setPointerCapture(event.pointerId);
    } catch (error) {
      console.warn('[KidNet Caregiver] setPointerCapture skipped:', error);
    }
    rafId = requestAnimationFrame(step);
  });

  const cancel = (event) => {
    if (activePointerId !== null && event.pointerId !== undefined && event.pointerId !== activePointerId) {
      return;
    }
    resetRing();
  };

  button.addEventListener('pointerup', cancel);
  button.addEventListener('pointercancel', cancel);
  button.addEventListener('pointerleave', cancel);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** Update the 4 PIN dot indicators. */
function renderPinDots() {
  const dots = document.querySelectorAll('#pin-dots .pin-dot');
  dots.forEach((dot, idx) => {
    dot.classList.toggle('filled', idx < pinBuffer.length);
  });
}

/** Enable/disable keypad buttons according to active lockout state. */
function setKeypadDisabled(disabled) {
  const buttons = document.querySelectorAll('#pin-keypad .keypad-btn');
  buttons.forEach((btn) => {
    btn.disabled = disabled;
  });
}

/** Stop any running PIN lockout countdown interval. */
function stopLockoutTicker() {
  if (lockoutIntervalId !== null) {
    clearInterval(lockoutIntervalId);
    lockoutIntervalId = null;
  }
}

/** Update lockout countdown text and button lock state. */
function refreshLockoutDisplay() {
  const feedback = document.getElementById('pin-feedback');
  const remainingMs = getLockoutRemainingMs();
  if (remainingMs > 0) {
    const sec = Math.ceil(remainingMs / 1000);
    setKeypadDisabled(true);
    if (feedback) {
      feedback.textContent = t('pin.lockout', { sec });
    }
    if (lockoutIntervalId === null) {
      lockoutIntervalId = window.setInterval(refreshLockoutDisplay, 500);
    }
    return true;
  }
  stopLockoutTicker();
  setKeypadDisabled(false);
  return false;
}

/** Open the PIN entry modal. */
function openPinModal(destination = 'dashboard') {
  pinSuccessDestination = destination === 'break_unlock' ? 'break_unlock' : 'dashboard';
  stopSpeech();
  pinBuffer = '';
  renderPinDots();
  const feedback = document.getElementById('pin-feedback');
  if (feedback) {
    feedback.textContent = '';
  }
  const pinModal = document.getElementById('pin-modal');
  if (pinModal) {
    pinModal.hidden = false;
  }
  refreshLockoutDisplay();
  syncBodyModalClass();
}

/** Open the Break-Unlock Quick Actions modal after caregiver PIN verification. */
function openBreakUnlockModal() {
  const modal = document.getElementById('break-unlock-modal');
  if (modal) {
    modal.hidden = false;
  }
  syncBodyModalClass();
}

/** Close the Break-Unlock Quick Actions modal cleanly. */
function closeBreakUnlockModal() {
  const modal = document.getElementById('break-unlock-modal');
  if (modal) {
    modal.hidden = true;
  }
  syncBodyModalClass();
}

/** Close the PIN entry modal cleanly. */
function closePinModal() {
  stopLockoutTicker();
  pinBuffer = '';
  renderPinDots();
  const pinModal = document.getElementById('pin-modal');
  if (pinModal) {
    pinModal.hidden = true;
  }
  syncBodyModalClass();
}

/** Submit the 4-digit PIN buffer to state verification. */
async function submitPinBuffer() {
  if (isVerifyingPin || pinBuffer.length !== 4) {
    return;
  }
  isVerifyingPin = true;
  const feedback = document.getElementById('pin-feedback');
  try {
    const result = await verifyPin(pinBuffer);
    if (result.ok) {
      playSuccess();
      const targetDest = pinSuccessDestination;
      closePinModal();
      if (targetDest === 'break_unlock') {
        openBreakUnlockModal();
      } else {
        openDashboardModal();
      }
      return;
    }
    playGentleError();
    pinBuffer = '';
    renderPinDots();
    if (result.lockedOut) {
      refreshLockoutDisplay();
    } else if (feedback) {
      feedback.textContent = t('pin.wrong', { left: result.attemptsLeft });
    }
  } catch (error) {
    console.error('[KidNet Caregiver] PIN verification error:', error);
    pinBuffer = '';
    renderPinDots();
    if (feedback) {
      feedback.textContent = t('pin.cryptoError');
    }
  } finally {
    isVerifyingPin = false;
  }
}

/** Handle a single digit entered on the keypad or keyboard. */
function handlePinDigit(digit) {
  if (getLockoutRemainingMs() > 0 || isVerifyingPin || pinBuffer.length >= 4) {
    return;
  }
  playPop();
  pinBuffer += digit;
  renderPinDots();
  const feedback = document.getElementById('pin-feedback');
  if (feedback) {
    feedback.textContent = '';
  }
  if (pinBuffer.length === 4) {
    void submitPinBuffer();
  }
}

/** Open the Caregiver Dashboard modal and synchronize all controls from state. */
function openDashboardModal() {
  const modal = document.getElementById('caregiver-modal');
  const pinFeedback = document.getElementById('change-pin-feedback');
  if (pinFeedback) {
    pinFeedback.textContent = '';
    pinFeedback.className = 'form-feedback';
  }
  const newPin = document.getElementById('input-new-pin');
  const confirmPin = document.getElementById('input-confirm-pin');
  if (newPin) {
    newPin.value = '';
  }
  if (confirmPin) {
    confirmPin.value = '';
  }
  const resetConfirmRow = document.getElementById('reset-stickers-confirm-row');
  const resetInitialRow = document.getElementById('reset-stickers-initial-row');
  const resetFeedback = document.getElementById('reset-stickers-feedback');
  if (resetConfirmRow) resetConfirmRow.hidden = true;
  if (resetInitialRow) resetInitialRow.hidden = false;
  if (resetFeedback) {
    resetFeedback.textContent = '';
    resetFeedback.className = 'form-feedback';
  }
  const clearGalleryConfirmRow = document.getElementById('clear-gallery-confirm-row');
  const clearGalleryInitialRow = document.getElementById('clear-gallery-initial-row');
  const clearGalleryFeedback = document.getElementById('clear-gallery-feedback');
  if (clearGalleryConfirmRow) clearGalleryConfirmRow.hidden = true;
  if (clearGalleryInitialRow) clearGalleryInitialRow.hidden = false;
  if (clearGalleryFeedback) {
    clearGalleryFeedback.textContent = '';
    clearGalleryFeedback.className = 'form-feedback';
  }
  const backupFeedback = document.getElementById('backup-feedback');
  if (backupFeedback) {
    backupFeedback.textContent = '';
    backupFeedback.className = 'form-feedback';
  }
  const activityFilterFeedback = document.getElementById('activity-filter-feedback');
  if (activityFilterFeedback) {
    activityFilterFeedback.textContent = '';
    activityFilterFeedback.className = 'form-feedback';
  }
  if (modal) {
    modal.hidden = false;
  }
  renderDashboard(getState());
  void refreshOfflineStatus();
  void refreshCaregiverGalleryCount();
  syncBodyModalClass();
}

/** Close the Caregiver Dashboard modal. */
function closeDashboardModal() {
  const modal = document.getElementById('caregiver-modal');
  if (modal) {
    modal.hidden = true;
  }
  syncBodyModalClass();
}

/**
 * Sync the Caregiver Dashboard UI with the latest state snapshot.
 * Safe to call on every state change.
 * @param {object} state
 */
export function renderDashboard(state) {
  const defaultBanner = document.getElementById('default-pin-banner');
  if (defaultBanner) {
    defaultBanner.hidden = !state.pin.isDefaultPin;
  }

  const usedEl = document.getElementById('dash-used-time');
  const remEl = document.getElementById('dash-remaining-time');
  const statusEl = document.getElementById('dash-lock-status');
  if (usedEl) {
    usedEl.textContent = formatSeconds(state.usedSec);
  }
  if (remEl) {
    remEl.textContent =
      state.dailyLimitSec === 0
        ? t('caregiver.unlimited')
        : formatSeconds(Math.max(0, state.dailyLimitSec - state.usedSec));
  }
  if (statusEl) {
    statusEl.textContent = state.isLocked ? t('caregiver.statusLocked') : t('caregiver.statusActive');
  }

  document.querySelectorAll('.preset-btn[data-limit]').forEach((btn) => {
    const val = Number(btn.getAttribute('data-limit'));
    btn.classList.toggle('active', val === state.dailyLimitSec);
  });

  document.getElementById('btn-lang-bg')?.classList.toggle('active', state.lang === 'bg');
  document.getElementById('btn-lang-en')?.classList.toggle('active', state.lang === 'en');

  const soundToggle = document.getElementById('toggle-sound');
  if (soundToggle) {
    soundToggle.checked = state.soundEnabled;
  }
  const sfxToggle = document.getElementById('toggle-sfx');
  if (sfxToggle) {
    sfxToggle.checked = state.sfxEnabled !== false;
  }
  const ttsToggle = document.getElementById('toggle-tts');
  if (ttsToggle) {
    ttsToggle.checked = state.ttsEnabled;
  }

  const activeAge = state.ageProfile || 'all';
  document.querySelectorAll('.age-profile-btn[data-age-profile]').forEach((btn) => {
    const val = btn.getAttribute('data-age-profile');
    btn.classList.toggle('active', val === activeAge);
  });
  const ageDescEl = document.getElementById('dash-age-desc');
  if (ageDescEl) {
    const descKey =
      activeAge === '3-4'
        ? 'caregiver.ageDesc34'
        : activeAge === '5-6'
          ? 'caregiver.ageDesc56'
          : 'caregiver.ageDescAll';
    ageDescEl.textContent = t(descKey);
  }
  const ageBadgeEl = document.getElementById('dash-age-badge');
  if (ageBadgeEl) {
    const labelKey =
      activeAge === '3-4'
        ? 'caregiver.age34Short'
        : activeAge === '5-6'
          ? 'caregiver.age56Short'
          : 'caregiver.ageAllShort';
    ageBadgeEl.textContent = t(labelKey);
  }

  ['explore', 'learn', 'play', 'create'].forEach((modKey) => {
    const modToggle = document.getElementById(`toggle-mod-${modKey}`);
    if (modToggle) {
      modToggle.checked = Boolean(state.enabledModules[modKey]);
    }
  });

  renderActivityFilterSettings(state);
  renderKidHomeSettings(state);

  const stickersSummaryEl = document.getElementById('dash-stickers-summary');
  if (stickersSummaryEl && state.rewards) {
    const totalStars = state.rewards.totalStars || 0;
    const unlocked = Array.isArray(state.rewards.unlockedStickerIds)
      ? state.rewards.unlockedStickerIds.length
      : 0;
    stickersSummaryEl.textContent = `⭐ ${totalStars} • ${unlocked}/${STICKER_IDS.length}`;
  }

  renderCaregiverStatsCard(state);
  renderOfflineReadiness();
  void refreshCaregiverGalleryCount();
}

/**
 * Refresh the saved offline artwork counter (`X / 24`) inside the Caregiver Dashboard.
 * Reads directly from IndexedDB (`artwork_store.js`) without touching `localStorage`.
 * @returns {Promise<number>}
 */
export async function refreshCaregiverGalleryCount() {
  const countEl = document.getElementById('dash-gallery-count');
  const clearBtn = document.getElementById('btn-clear-gallery');
  if (!countEl) {
    return 0;
  }
  const count = await countArtworks();
  countEl.textContent = t('caregiver.galleryCountLabel', {
    count,
    max: MAX_ARTWORKS,
  });
  if (clearBtn) {
    clearBtn.disabled = count === 0;
  }
  return count;
}

/**
 * Render the Pre-Reader Mode toggle, quick age presets, visible count badge,
 * and per-activity visibility checkboxes inside the Caregiver Dashboard (PR #18).
 * @param {object} state
 */
function renderActivityFilterSettings(state) {
  const uiPrefs = sanitizeUiPrefs(state.uiPrefs);

  const preReaderToggle = document.getElementById('toggle-pre-reader-mode');
  if (preReaderToggle) {
    preReaderToggle.checked = Boolean(uiPrefs.preReaderMode);
  }

  const visibleCount = getVisibleActivityCount(uiPrefs.hiddenActivities);
  const countBadge = document.getElementById('dash-visible-activities-count');
  if (countBadge) {
    countBadge.textContent = `${visibleCount} / ${TOTAL_ACTIVITIES_COUNT}`;
  }

  const activePreset = detectActiveActivityPreset(uiPrefs.hiddenActivities, uiPrefs.preReaderMode);
  document.getElementById('btn-preset-ages-3-4')?.classList.toggle('active', activePreset === '3-4');
  document
    .getElementById('btn-preset-advanced-pre-reader')
    ?.classList.toggle('active', activePreset === 'advanced-pre-reader');
  document.getElementById('btn-preset-show-all')?.classList.toggle('active', activePreset === 'all');

  const gridEl = document.getElementById('dash-activity-visibility-list');
  if (!gridEl) {
    return;
  }

  const hiddenSet = new Set(uiPrefs.hiddenActivities);
  gridEl.innerHTML = '';

  for (const item of VISUAL_HOME_ACTIVITY_CATALOG) {
    const isVisible = !hiddenSet.has(item.id);
    const label = document.createElement('label');
    label.className = `activity-vis-item${isVisible ? ' is-visible' : ''}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'activity-vis-input';
    checkbox.value = item.id;
    checkbox.checked = isVisible;

    checkbox.addEventListener('change', () => {
      const fb = document.getElementById('activity-filter-feedback');
      const currentPrefs = sanitizeUiPrefs(getState().uiPrefs);
      const res = toggleActivityVisibility(
        currentPrefs.hiddenActivities,
        item.id,
        checkbox.checked,
      );
      if (!res.ok) {
        checkbox.checked = true;
        playGentleError();
        if (fb) {
          fb.className = 'form-feedback err';
          fb.textContent = t('caregiver.minVisibleError', { min: MIN_VISIBLE_ACTIVITIES });
        }
        return;
      }

      playTap();
      if (fb) {
        fb.className = 'form-feedback';
        fb.textContent = '';
      }
      updateSettings({
        uiPrefs: {
          hiddenActivities: res.hiddenActivities,
        },
      });
    });

    const iconSpan = document.createElement('span');
    iconSpan.className = 'activity-vis-icon';
    iconSpan.setAttribute('aria-hidden', 'true');
    iconSpan.textContent = item.icon;

    const textSpan = document.createElement('span');
    textSpan.className = 'activity-vis-label';
    textSpan.textContent = t(item.labelKey);

    label.appendChild(checkbox);
    label.appendChild(iconSpan);
    label.appendChild(textSpan);
    gridEl.appendChild(label);
  }
}

/**
 * Render the Kid-Simple Home toggles and 4–6 pinned favorites checklist inside Caregiver Dashboard.
 * @param {object} state
 */
function renderKidHomeSettings(state) {
  const simpleToggle = document.getElementById('toggle-kid-simple-home');
  if (simpleToggle) {
    simpleToggle.checked = Boolean(state.kidSimpleHome);
  }
  const lockNavToggle = document.getElementById('toggle-kid-home-lock-nav');
  if (lockNavToggle) {
    lockNavToggle.checked = Boolean(state.kidHomeLockNav);
  }

  const pinnedList = normalizePinnedActivities(state.pinnedActivities);
  const pinnedSet = new Set(pinnedList);
  const countEl = document.getElementById('dash-pinned-count');
  if (countEl) {
    countEl.textContent = `${pinnedList.length}/${MAX_PINNED_ACTIVITIES}`;
  }

  const gridEl = document.getElementById('dash-pinned-activities-list');
  if (!gridEl) {
    return;
  }
  gridEl.innerHTML = '';

  for (const item of KID_HOME_ACTIVITY_CATALOG) {
    const isChecked = pinnedSet.has(item.id);
    const label = document.createElement('label');
    label.className = `pinned-check-item${isChecked ? ' is-selected' : ''}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'pinned-check-input';
    checkbox.value = item.id;
    checkbox.checked = isChecked;

    checkbox.addEventListener('change', () => {
      const fb = document.getElementById('kid-home-pinned-feedback');
      const current = normalizePinnedActivities(getState().pinnedActivities);
      let next;
      if (checkbox.checked) {
        if (current.length >= MAX_PINNED_ACTIVITIES) {
          checkbox.checked = false;
          playGentleError();
          if (fb) {
            fb.className = 'form-feedback err';
            fb.textContent = t('caregiver.kidHomePinnedBounds', {
              min: MIN_PINNED_ACTIVITIES,
              max: MAX_PINNED_ACTIVITIES,
            });
          }
          return;
        }
        next = current.includes(item.id) ? current : [...current, item.id];
      } else {
        if (current.length <= MIN_PINNED_ACTIVITIES) {
          checkbox.checked = true;
          playGentleError();
          if (fb) {
            fb.className = 'form-feedback err';
            fb.textContent = t('caregiver.kidHomePinnedBounds', {
              min: MIN_PINNED_ACTIVITIES,
              max: MAX_PINNED_ACTIVITIES,
            });
          }
          return;
        }
        next = current.filter((id) => id !== item.id);
      }

      playTap();
      if (fb) {
        fb.className = 'form-feedback';
        fb.textContent = '';
      }
      updateSettings({ pinnedActivities: next });
    });

    const textSpan = document.createElement('span');
    textSpan.className = 'pinned-check-label';
    textSpan.textContent = t(item.labelKey);

    label.appendChild(checkbox);
    label.appendChild(textSpan);
    gridEl.appendChild(label);
  }
}

/**
 * Render the 100% local per-module statistics card inside the Caregiver Dashboard.
 * @param {object} state
 */
function renderCaregiverStatsCard(state) {
  const starsEl = document.getElementById('dash-stats-stars');
  const stickersEl = document.getElementById('dash-stats-stickers');
  const missionsEl = document.getElementById('dash-stats-missions');
  const lastEl = document.getElementById('dash-stats-last');
  const barsEl = document.getElementById('dash-stats-bars');
  if (!starsEl || !stickersEl || !missionsEl || !barsEl) {
    return;
  }

  const stats = buildCaregiverStats(state);
  starsEl.textContent = `⭐ ${stats.totalStars}`;
  stickersEl.textContent = `${stats.unlockedStickers}/${stats.totalStickers}`;
  missionsEl.textContent = `${stats.totalMissionsCompleted} (${stats.todayMissionDone}/${stats.todayMissionTarget})`;

  if (lastEl) {
    if (stats.lastActivity) {
      lastEl.textContent = t('caregiver.statsLastActivity', {
        activity: `${stats.lastActivity.icon} ${t(stats.lastActivity.labelKey)}`,
      });
    } else {
      lastEl.textContent = t('caregiver.statsNoLastActivity');
    }
  }

  barsEl.innerHTML = '';
  if (stats.items.length === 0) {
    const emptyMsg = document.createElement('p');
    emptyMsg.className = 'stats-empty-msg';
    emptyMsg.textContent = t('caregiver.statsEmpty');
    barsEl.appendChild(emptyMsg);
    return;
  }

  for (const item of stats.items) {
    const row = document.createElement('div');
    row.className = 'stats-bar-row';

    const header = document.createElement('div');
    header.className = 'stats-bar-header';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'stats-bar-name';
    nameSpan.textContent = `${item.icon} ${t(item.labelKey)}`;

    if (item.masteryStatus) {
      const badge = document.createElement('span');
      badge.className = `mastery-badge mastery-badge-${item.masteryStatus}`;
      const badgeKey =
        item.masteryStatus === 'confident'
          ? 'caregiver.masteryConfident'
          : item.masteryStatus === 'needs_hints'
            ? 'caregiver.masteryNeedsHints'
            : 'caregiver.masteryInProgress';
      badge.textContent = t(badgeKey);
      nameSpan.appendChild(badge);
    }

    const metaSpan = document.createElement('span');
    metaSpan.className = 'stats-bar-meta';
    metaSpan.textContent = t('caregiver.statsRowMeta', {
      rounds: item.rounds,
      stars: item.stars,
    });

    header.appendChild(nameSpan);
    header.appendChild(metaSpan);

    const track = document.createElement('div');
    track.className = 'stats-bar-track';
    const fill = document.createElement('div');
    fill.className = `stats-bar-fill stats-route-${item.route}`;
    fill.style.width = `${item.barPct}%`;
    track.appendChild(fill);

    row.appendChild(header);
    row.appendChild(track);
    barsEl.appendChild(row);
  }
}

/**
 * Translate a `BACKUP_ERROR_CODES` value into a clear localized message.
 * @param {string} errorCode
 * @returns {string}
 */
function getBackupErrorMessage(errorCode) {
  switch (errorCode) {
    case BACKUP_ERROR_CODES.TOO_LARGE:
      return t('caregiver.backupErrTooLarge');
    case BACKUP_ERROR_CODES.INVALID_JSON:
      return t('caregiver.backupErrJson');
    case BACKUP_ERROR_CODES.INVALID_APP:
      return t('caregiver.backupErrApp');
    case BACKUP_ERROR_CODES.UNSUPPORTED_VERSION:
      return t('caregiver.backupErrVersion');
    case BACKUP_ERROR_CODES.INVALID_CHECKSUM:
    case BACKUP_ERROR_CODES.CHECKSUM_MISMATCH:
      return t('caregiver.backupErrChecksum');
    case BACKUP_ERROR_CODES.INVALID_PAYLOAD:
    default:
      return t('caregiver.backupErrPayload');
  }
}

/**
 * Initialize all caregiver UI triggers, keypad events, and dashboard controls.
 */
export function initCaregiver() {
  bindHoldTrigger(document.getElementById('btn-parents-trigger'), () => openPinModal('dashboard'));
  bindHoldTrigger(document.getElementById('btn-lock-parents-trigger'), () =>
    openPinModal('break_unlock'),
  );

  document.getElementById('btn-break-unlock-cancel')?.addEventListener('click', () => {
    playPop();
    closeBreakUnlockModal();
  });

  document.getElementById('btn-break-extend-10')?.addEventListener('click', () => {
    playSuccess();
    extendTimeMinutes(10);
    closeBreakUnlockModal();
  });

  document.getElementById('btn-break-extend-15')?.addEventListener('click', () => {
    playSuccess();
    extendTimeMinutes(15);
    closeBreakUnlockModal();
  });

  document.getElementById('btn-break-disable-today')?.addEventListener('click', () => {
    playSuccess();
    disableTimerForToday();
    closeBreakUnlockModal();
  });

  document.getElementById('btn-break-open-dashboard')?.addEventListener('click', () => {
    playPop();
    closeBreakUnlockModal();
    openDashboardModal();
  });

  document.getElementById('btn-pin-cancel')?.addEventListener('click', () => {
    playPop();
    closePinModal();
  });

  document.getElementById('pin-keypad')?.addEventListener('click', (event) => {
    const btn = event.target.closest('button');
    if (!btn || btn.disabled) {
      return;
    }
    const digit = btn.getAttribute('data-digit');
    const action = btn.getAttribute('data-action');
    if (digit !== null) {
      handlePinDigit(digit);
      return;
    }
    if (action === 'clear') {
      playPop();
      pinBuffer = '';
      renderPinDots();
    } else if (action === 'backspace') {
      playPop();
      pinBuffer = pinBuffer.slice(0, -1);
      renderPinDots();
    }
  });

  // Allow physical keyboards to enter PIN digits while the PIN modal is open.
  document.addEventListener('keydown', (event) => {
    const pinModal = document.getElementById('pin-modal');
    if (!pinModal || pinModal.hidden) {
      return;
    }
    if (/^\d$/.test(event.key)) {
      event.preventDefault();
      handlePinDigit(event.key);
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      pinBuffer = pinBuffer.slice(0, -1);
      renderPinDots();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closePinModal();
    }
  });

  document.getElementById('btn-caregiver-close')?.addEventListener('click', () => {
    playPop();
    closeDashboardModal();
  });

  document.querySelectorAll('.preset-btn[data-limit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playPop();
      const limitSec = Number(btn.getAttribute('data-limit'));
      setDailyLimit(limitSec);
    });
  });

  document.getElementById('btn-extend-10')?.addEventListener('click', () => {
    playSuccess();
    extendTimeMinutes(10);
  });

  document.getElementById('btn-extend-15')?.addEventListener('click', () => {
    playSuccess();
    extendTimeMinutes(15);
  });

  document.getElementById('btn-reset-timer')?.addEventListener('click', () => {
    playSuccess();
    resetTodayTimer();
  });

  document.getElementById('btn-lock-now')?.addEventListener('click', () => {
    playPop();
    startBreakNow();
    closeDashboardModal();
  });

  document.getElementById('btn-lang-bg')?.addEventListener('click', () => {
    playPop();
    updateSettings({ lang: 'bg' });
    applyTranslations(document);
  });

  document.getElementById('btn-lang-en')?.addEventListener('click', () => {
    playPop();
    updateSettings({ lang: 'en' });
    applyTranslations(document);
  });

  document.getElementById('toggle-sound')?.addEventListener('change', (event) => {
    updateSettings({ soundEnabled: event.target.checked });
  });

  document.getElementById('toggle-sfx')?.addEventListener('change', (event) => {
    updateSettings({ sfxEnabled: event.target.checked });
    if (event.target.checked) {
      playTap();
    }
  });

  document.getElementById('toggle-tts')?.addEventListener('change', (event) => {
    updateSettings({ ttsEnabled: event.target.checked });
  });

  document.querySelectorAll('.age-profile-btn[data-age-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextAge = btn.getAttribute('data-age-profile');
      if (!nextAge) return;
      playTap();
      updateSettings({ ageProfile: nextAge });
    });
  });

  ['explore', 'learn', 'play', 'create'].forEach((modKey) => {
    document.getElementById(`toggle-mod-${modKey}`)?.addEventListener('change', (event) => {
      playPop();
      updateSettings({ enabledModules: { [modKey]: event.target.checked } });
    });
  });

  document.getElementById('toggle-pre-reader-mode')?.addEventListener('change', (event) => {
    playTap();
    updateSettings({
      uiPrefs: {
        preReaderMode: event.target.checked,
      },
    });
  });

  document.getElementById('btn-preset-ages-3-4')?.addEventListener('click', () => {
    playSuccess();
    const hiddenIds = getActivityPresetHiddenIds('3-4');
    updateSettings({
      uiPrefs: {
        hiddenActivities: hiddenIds,
      },
    });
    const fb = document.getElementById('activity-filter-feedback');
    if (fb) {
      fb.className = 'form-feedback ok';
      fb.textContent = t('caregiver.presetApplied34', {
        visible: TOTAL_ACTIVITIES_COUNT - hiddenIds.length,
        total: TOTAL_ACTIVITIES_COUNT,
      });
    }
  });

  document.getElementById('btn-preset-advanced-pre-reader')?.addEventListener('click', () => {
    playSuccess();
    const presetPrefs = getActivityPresetUiPrefs('advanced-pre-reader');
    updateSettings({
      uiPrefs: presetPrefs,
    });
    const fb = document.getElementById('activity-filter-feedback');
    if (fb) {
      fb.className = 'form-feedback ok';
      fb.textContent = t('caregiver.presetAppliedAdvancedPreReader', {
        visible: TOTAL_ACTIVITIES_COUNT - presetPrefs.hiddenActivities.length,
        total: TOTAL_ACTIVITIES_COUNT,
      });
    }
  });

  document.getElementById('btn-preset-show-all')?.addEventListener('click', () => {
    playSuccess();
    updateSettings({
      uiPrefs: {
        hiddenActivities: getActivityPresetHiddenIds('all'),
      },
    });
    const fb = document.getElementById('activity-filter-feedback');
    if (fb) {
      fb.className = 'form-feedback ok';
      fb.textContent = t('caregiver.presetAppliedAll', {
        total: TOTAL_ACTIVITIES_COUNT,
      });
    }
  });

  document.getElementById('toggle-kid-simple-home')?.addEventListener('change', (event) => {
    playTap();
    updateSettings({ kidSimpleHome: event.target.checked });
  });

  document.getElementById('toggle-kid-home-lock-nav')?.addEventListener('change', (event) => {
    playTap();
    updateSettings({ kidHomeLockNav: event.target.checked });
  });

  document.getElementById('btn-reset-pinned-activities')?.addEventListener('click', () => {
    playSuccess();
    updateSettings({ pinnedActivities: [...DEFAULT_PINNED_ACTIVITIES] });
    const fb = document.getElementById('kid-home-pinned-feedback');
    if (fb) {
      fb.className = 'form-feedback ok';
      fb.textContent = t('caregiver.kidHomePinnedResetOk');
    }
  });

  document.getElementById('btn-sync-offline')?.addEventListener('click', () => {
    playPop();
    void triggerOfflinePrecache();
  });

  document.getElementById('btn-clear-gallery')?.addEventListener('click', () => {
    playPop();
    const initialRow = document.getElementById('clear-gallery-initial-row');
    const confirmRow = document.getElementById('clear-gallery-confirm-row');
    const fb = document.getElementById('clear-gallery-feedback');
    if (initialRow) initialRow.hidden = true;
    if (confirmRow) confirmRow.hidden = false;
    if (fb) fb.textContent = '';
  });

  document.getElementById('btn-clear-gallery-no')?.addEventListener('click', () => {
    playPop();
    const initialRow = document.getElementById('clear-gallery-initial-row');
    const confirmRow = document.getElementById('clear-gallery-confirm-row');
    if (confirmRow) confirmRow.hidden = true;
    if (initialRow) initialRow.hidden = false;
  });

  document.getElementById('btn-clear-gallery-yes')?.addEventListener('click', async () => {
    const initialRow = document.getElementById('clear-gallery-initial-row');
    const confirmRow = document.getElementById('clear-gallery-confirm-row');
    const fb = document.getElementById('clear-gallery-feedback');
    const res = await clearArtworks();
    if (confirmRow) confirmRow.hidden = true;
    if (initialRow) initialRow.hidden = false;
    await refreshCaregiverGalleryCount();
    if (res.ok) {
      playSuccess();
      if (fb) {
        fb.className = 'form-feedback ok';
        fb.textContent = t('caregiver.clearGalleryDone');
      }
    } else {
      playGentleError();
      if (fb) {
        fb.className = 'form-feedback err';
        fb.textContent = t('caregiver.clearGalleryError');
      }
    }
  });

  onArtworksChanged(() => {
    void refreshCaregiverGalleryCount();
  });

  document.getElementById('btn-backup-export')?.addEventListener('click', () => {
    const fb = document.getElementById('backup-feedback');
    try {
      const info = downloadBackupFile(getState());
      playSuccess();
      if (fb) {
        fb.className = 'form-feedback ok';
        fb.textContent = t('caregiver.backupExportOk', { filename: info.filename });
      }
    } catch (error) {
      console.error('[KidNet Caregiver] Backup export failed:', error);
      playGentleError();
      if (fb) {
        fb.className = 'form-feedback err';
        fb.textContent = t('caregiver.backupExportErr');
      }
    }
  });

  const backupFileInput = document.getElementById('input-backup-import');
  document.getElementById('btn-backup-import')?.addEventListener('click', () => {
    playPop();
    if (backupFileInput) {
      backupFileInput.value = '';
      backupFileInput.click();
    }
  });

  backupFileInput?.addEventListener('change', async (event) => {
    const fb = document.getElementById('backup-feedback');
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }

    // Fail-closed pre-read size guard (<= 512 KiB).
    if (file.size > MAX_BACKUP_BYTES) {
      playGentleError();
      if (fb) {
        fb.className = 'form-feedback err';
        fb.textContent = getBackupErrorMessage(BACKUP_ERROR_CODES.TOO_LARGE);
      }
      backupFileInput.value = '';
      return;
    }

    try {
      const rawText = await file.text();
      const validation = validateBackupJson(rawText, file.size);
      if (!validation.ok) {
        console.warn('[KidNet Caregiver] Backup import rejected fail-closed:', validation);
        playGentleError();
        if (fb) {
          fb.className = 'form-feedback err';
          fb.textContent = getBackupErrorMessage(validation.errorCode);
        }
        return;
      }

      const applied = applyValidatedBackup(validation.payload);
      if (!applied) {
        playGentleError();
        if (fb) {
          fb.className = 'form-feedback err';
          fb.textContent = t('caregiver.backupErrPayload');
        }
        return;
      }

      applyTranslations(document);
      renderDashboard(getState());
      playSuccess();
      if (fb) {
        fb.className = 'form-feedback ok';
        fb.textContent = t('caregiver.backupImportOk');
      }
    } catch (error) {
      console.error('[KidNet Caregiver] Failed to read backup file:', error);
      playGentleError();
      if (fb) {
        fb.className = 'form-feedback err';
        fb.textContent = t('caregiver.backupErrJson');
      }
    } finally {
      backupFileInput.value = '';
    }
  });

  document.getElementById('btn-reset-stickers')?.addEventListener('click', () => {
    playPop();
    const initialRow = document.getElementById('reset-stickers-initial-row');
    const confirmRow = document.getElementById('reset-stickers-confirm-row');
    const fb = document.getElementById('reset-stickers-feedback');
    if (initialRow) initialRow.hidden = true;
    if (confirmRow) confirmRow.hidden = false;
    if (fb) fb.textContent = '';
  });

  document.getElementById('btn-reset-stickers-no')?.addEventListener('click', () => {
    playPop();
    const initialRow = document.getElementById('reset-stickers-initial-row');
    const confirmRow = document.getElementById('reset-stickers-confirm-row');
    if (confirmRow) confirmRow.hidden = true;
    if (initialRow) initialRow.hidden = false;
  });

  document.getElementById('btn-reset-stickers-yes')?.addEventListener('click', () => {
    resetStickerAlbum();
    playSuccess();
    const initialRow = document.getElementById('reset-stickers-initial-row');
    const confirmRow = document.getElementById('reset-stickers-confirm-row');
    const fb = document.getElementById('reset-stickers-feedback');
    if (confirmRow) confirmRow.hidden = true;
    if (initialRow) initialRow.hidden = false;
    if (fb) {
      fb.className = 'form-feedback ok';
      fb.textContent = t('caregiver.resetStickersDone');
    }
  });

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'KIDNET_OFFLINE_STATUS') {
        latestOfflineStatus = event.data;
        if (!event.data.inProgress) {
          offlineSyncRequested = false;
        }
        renderOfflineReadiness();
      }
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      void refreshOfflineStatus();
    });
  }

  document.getElementById('change-pin-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const newInput = document.getElementById('input-new-pin');
    const confirmInput = document.getElementById('input-confirm-pin');
    const feedback = document.getElementById('change-pin-feedback');
    if (!newInput || !confirmInput || !feedback) {
      return;
    }

    const pinA = newInput.value.trim();
    const pinB = confirmInput.value.trim();
    if (!/^\d{4}$/.test(pinA)) {
      playGentleError();
      feedback.className = 'form-feedback err';
      feedback.textContent = t('caregiver.pinInvalid');
      return;
    }
    if (pinA !== pinB) {
      playGentleError();
      feedback.className = 'form-feedback err';
      feedback.textContent = t('caregiver.pinMismatch');
      return;
    }

    try {
      const saved = await changePin(pinA);
      if (!saved) {
        feedback.className = 'form-feedback err';
        feedback.textContent = t('caregiver.pinSaveError');
        return;
      }
      playSuccess();
      newInput.value = '';
      confirmInput.value = '';
      feedback.className = 'form-feedback ok';
      feedback.textContent = t('caregiver.pinSaved');
    } catch (error) {
      console.error('[KidNet Caregiver] Failed to change PIN:', error);
      feedback.className = 'form-feedback err';
      feedback.textContent = t('caregiver.pinSaveError');
    }
  });
}
