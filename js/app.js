/**
 * Offline KidNet — Application Bootstrap, Router & Screen-Time Ticker.
 *
 * Coordinates state hydration, localization, Service Worker registration,
 * caregiver gate initialization, Home/module navigation, break-time overlay
 * enforcement, and the 1-second active screen-time ticker.
 */

import { initState, getState, subscribe, tickActiveSecond, setOnStickerUnlocked } from './core/state.js';
import { initI18n, setLang, t, applyTranslations } from './core/i18n.js';
import {
  syncAudioPreferences,
  preloadAudioManifest,
  playPop,
  speakKey,
  stopSpeech,
} from './core/audio.js';
import { preloadPhotoManifest } from './core/media.js';
import {
  initCaregiver,
  isCaregiverUiOpen,
  renderDashboard,
  refreshOfflineStatus,
  triggerOfflinePrecache,
  syncBodyModalClass,
  formatSeconds,
} from './core/caregiver.js';
import { mountExplore } from './modules/explore.js';
import { mountLearn } from './modules/learn.js';
import { mountPlay } from './modules/play.js';
import { mountCreate } from './modules/create.js';
import { mountStickers, showStickerUnlockedToast, STICKER_CATALOG } from './modules/stickers.js';

const MODULE_REGISTRY = {
  explore: {
    mount: mountExplore,
    iconSvg: `
      <svg viewBox="0 0 120 120" width="104" height="104" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="#1E3A8A"/>
        <ellipse cx="60" cy="62" rx="46" ry="13" fill="none" stroke="#FDE047" stroke-width="6" transform="rotate(-18 60 62)"/>
        <circle cx="60" cy="62" r="24" fill="#38BDF8" stroke="#FFFFFF" stroke-width="3"/>
        <circle cx="30" cy="30" r="4" fill="#FEF08A"/>
        <circle cx="92" cy="34" r="3" fill="#FFFFFF"/>
      </svg>`,
  },
  learn: {
    mount: mountLearn,
    iconSvg: `
      <svg viewBox="0 0 120 120" width="104" height="104" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="#A7F3D0"/>
        <path d="M24 38q18-10 36 0v48q-18-10-36 0z" fill="#FFFFFF" stroke="#047857" stroke-width="4" stroke-linejoin="round"/>
        <path d="M96 38q-18-10-36 0v48q18-10 36 0z" fill="#ECFDF5" stroke="#047857" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="60" cy="30" r="10" fill="#FACC15" stroke="#B45309" stroke-width="3"/>
      </svg>`,
  },
  play: {
    mount: mountPlay,
    iconSvg: `
      <svg viewBox="0 0 120 120" width="104" height="104" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="#FDE68A"/>
        <rect x="24" y="34" width="72" height="52" rx="18" fill="#F59E0B" stroke="#92400E" stroke-width="4"/>
        <circle cx="44" cy="60" r="10" fill="#FEF3C7" stroke="#92400E" stroke-width="3"/>
        <circle cx="72" cy="52" r="5" fill="#EF4444"/>
        <circle cx="82" cy="64" r="5" fill="#2563EB"/>
      </svg>`,
  },
  create: {
    mount: mountCreate,
    iconSvg: `
      <svg viewBox="0 0 120 120" width="104" height="104" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="#FBCFE8"/>
        <path d="M28 84l14-4 38-38-10-10-38 38z" fill="#FFFFFF" stroke="#9D174D" stroke-width="4" stroke-linejoin="round"/>
        <path d="M70 32l10 10 8-8a7 7 0 0 0-10-10z" fill="#DB2777" stroke="#9D174D" stroke-width="4"/>
        <circle cx="34" cy="40" r="8" fill="#FACC15"/>
        <circle cx="52" cy="28" r="6" fill="#3B82F6"/>
        <circle cx="86" cy="76" r="9" fill="#22C55E"/>
      </svg>`,
  },
};

let activeRoute = 'home';
let unmountCurrentModule = null;
let tickerIntervalId = null;
let lastBreakLockedState = null;

/** Render the 4 module launch cards respecting caregiver `enabledModules`. */
function renderHomeCards(state) {
  const grid = document.getElementById('home-cards');
  if (!grid) return;

  const keys = Object.keys(MODULE_REGISTRY).filter((key) => Boolean(state.enabledModules[key]));
  if (keys.length === 0) {
    grid.innerHTML = `<div class="home-empty-state">${t('home.noModules')}</div>`;
    return;
  }

  grid.innerHTML = keys
    .map(
      (key) => `
        <button type="button" class="module-card" data-module="${key}" role="listitem">
          <div class="module-card-icon">${MODULE_REGISTRY[key].iconSvg}</div>
          <h2 class="module-card-title">${t(`modules.${key}.title`)}</h2>
          <p class="module-card-desc">${t(`modules.${key}.desc`)}</p>
        </button>`,
    )
    .join('');

  grid.querySelectorAll('.module-card[data-module]').forEach((card) => {
    card.addEventListener('click', () => {
      playPop();
      navigateTo(card.getAttribute('data-module'));
    });
  });
}

/** Update the Home screen Sticker Album progress badge live from state. */
function renderHomeStickerBadge(state) {
  const progressEl = document.getElementById('home-sticker-progress');
  const btnEl = document.getElementById('btn-home-stickers');
  if (!progressEl || !state || !state.rewards) return;
  const totalStars = state.rewards.totalStars || 0;
  const unlockedCount = Array.isArray(state.rewards.unlockedStickerIds)
    ? state.rewards.unlockedStickerIds.length
    : 0;
  progressEl.textContent = `⭐ ${totalStars} • ${unlockedCount}/${STICKER_CATALOG.length}`;
  if (btnEl) {
    btnEl.setAttribute('aria-label', `${t('stickers.title')} (${progressEl.textContent})`);
  }
}

/** Update the subtle remaining-time chip in the top header. */
function renderTimerChip(state) {
  const chip = document.getElementById('timer-chip');
  const chipText = document.getElementById('timer-chip-text');
  if (!chip || !chipText) return;

  if (state.dailyLimitSec === 0) {
    chip.hidden = true;
    return;
  }
  const remaining = Math.max(0, state.dailyLimitSec - state.usedSec);
  chip.hidden = false;
  chip.classList.toggle('timer-low', remaining <= 120);
  chipText.textContent = formatSeconds(remaining);
}

/** Show or hide the full-screen Break-Time Lock Overlay. */
function renderBreakOverlay(state) {
  const overlay = document.getElementById('break-overlay');
  if (!overlay) return;
  const shouldLock = Boolean(state.isLocked);
  const transitionedToLocked = lastBreakLockedState === false && shouldLock;
  lastBreakLockedState = shouldLock;

  overlay.hidden = !shouldLock;
  if (transitionedToLocked) {
    void speakKey('break.message', `${t('break.title')} ${t('break.message')}`, state.lang);
  } else if (shouldLock) {
    stopSpeech();
  }
  syncBodyModalClass();
}

/** Navigate cleanly between `'home'`, `'stickers'`, and any enabled module route. */
function navigateTo(route) {
  const state = getState();
  const targetRoute =
    route === 'stickers'
      ? 'stickers'
      : route !== 'home' && MODULE_REGISTRY[route] && state.enabledModules[route]
        ? route
        : 'home';

  if (unmountCurrentModule) {
    try {
      unmountCurrentModule();
    } catch (error) {
      console.error('[KidNet App] Module cleanup failed:', error);
    }
    unmountCurrentModule = null;
  }

  stopSpeech();
  activeRoute = targetRoute;

  const homeView = document.getElementById('view-home');
  const moduleView = document.getElementById('view-module');
  const homeBtn = document.getElementById('btn-home');
  const headerTitle = document.getElementById('header-title');

  if (targetRoute === 'home') {
    if (homeView) homeView.hidden = false;
    if (moduleView) {
      moduleView.hidden = true;
      moduleView.innerHTML = '';
    }
    if (homeBtn) homeBtn.hidden = true;
    if (headerTitle) headerTitle.textContent = t('app.title');
    renderHomeCards(state);
    renderHomeStickerBadge(state);
    return;
  }

  if (homeView) homeView.hidden = true;
  if (moduleView) {
    moduleView.hidden = false;
    moduleView.innerHTML = '';
  }
  if (homeBtn) homeBtn.hidden = false;
  if (headerTitle) {
    headerTitle.textContent =
      targetRoute === 'stickers' ? t('stickers.title') : t(`modules.${targetRoute}.title`);
  }

  try {
    const mountFn = targetRoute === 'stickers' ? mountStickers : MODULE_REGISTRY[targetRoute].mount;
    unmountCurrentModule = mountFn(moduleView, {
      navigateTo,
      announceWelcome: !isCaregiverUiOpen(),
    });
  } catch (error) {
    console.error(`[KidNet App] Failed to mount module "${targetRoute}":`, error);
    navigateTo('home');
  }
}

/** Register the cache-first offline Service Worker when supported by the origin. */
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    console.info('[KidNet App] Service Worker API unavailable in this browser.');
    return;
  }
  if (!window.isSecureContext) {
    console.info(
      '[KidNet App] Service Worker skipped on non-secure LAN HTTP origin; app remains runnable online via LAN.',
    );
    return;
  }
  try {
    await navigator.serviceWorker.register('./sw.js', { scope: './' });
    await navigator.serviceWorker.ready;
    const status = await refreshOfflineStatus();
    if (status && !status.ready && !status.inProgress) {
      void triggerOfflinePrecache();
    }
  } catch (error) {
    console.error('[KidNet App] Service Worker registration failed:', error);
  }
}

/** React to every persisted state update (language, lock, module switches, timer). */
function handleStateUpdate(state) {
  const prevLang = document.documentElement.lang;
  if (prevLang !== state.lang) {
    setLang(state.lang);
    applyTranslations(document);
    // Re-render active module so in-module labels & facts switch language immediately.
    if (activeRoute !== 'home') {
      navigateTo(activeRoute);
    }
  }

  syncAudioPreferences({
    soundEnabled: state.soundEnabled,
    ttsEnabled: state.ttsEnabled,
  });

  renderTimerChip(state);
  renderBreakOverlay(state);
  renderDashboard(state);
  renderHomeStickerBadge(state);

  if (activeRoute !== 'home' && activeRoute !== 'stickers' && !state.enabledModules[activeRoute]) {
    navigateTo('home');
  } else if (activeRoute === 'home') {
    renderHomeCards(state);
  }
}

/** Start the 1-second active screen-time ticker. */
function startScreenTimeTicker() {
  if (tickerIntervalId !== null) {
    clearInterval(tickerIntervalId);
  }
  tickerIntervalId = window.setInterval(() => {
    const state = getState();
    if (document.hidden || state.isLocked || isCaregiverUiOpen()) {
      return;
    }
    const justLocked = tickActiveSecond();
    if (justLocked) {
      // Break-time voice message is announced via renderBreakOverlay transition.
    }
  }, 1000);
}

/** Bootstrap Offline KidNet once DOM is ready. */
async function bootstrap() {
  try {
    const initialState = await initState();
    initI18n(initialState.lang);
    syncAudioPreferences({
      soundEnabled: initialState.soundEnabled,
      ttsEnabled: initialState.ttsEnabled,
    });
    void preloadAudioManifest();
    void preloadPhotoManifest();
    applyTranslations(document);

    document.getElementById('btn-home')?.addEventListener('click', () => {
      playPop();
      navigateTo('home');
    });

    document.getElementById('btn-home-stickers')?.addEventListener('click', () => {
      playPop();
      navigateTo('stickers');
    });

    setOnStickerUnlocked((newlyUnlockedIds) => {
      showStickerUnlockedToast(newlyUnlockedIds, {
        onOpenAlbum: () => navigateTo('stickers'),
      });
    });

    initCaregiver();
    subscribe(handleStateUpdate);
    handleStateUpdate(initialState);
    navigateTo('home');
    startScreenTimeTicker();
    void registerServiceWorker();
  } catch (error) {
    console.error('[KidNet App] Fatal bootstrap error:', error);
  }
}

bootstrap();
