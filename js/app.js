/**
 * Offline KidNet — Application Bootstrap, Router & Screen-Time Ticker.
 *
 * Coordinates state hydration, localization, Service Worker registration,
 * caregiver gate initialization, Home/module navigation, break-time overlay
 * enforcement, and the 1-second active screen-time ticker.
 */

import {
  initState,
  getState,
  subscribe,
  applyActiveTimerDelta,
  setOnStickerUnlocked,
  setOnDailyMissionCompleted,
} from './core/state.js';
import { getDailyMissionSummary } from './core/daily_mission.js';
import { getVisiblePinnedActivities } from './core/kid_home.js';
import {
  computeHomeMenuView,
  getVisualActivityMeta,
  sanitizeUiPrefs,
} from './core/ui_prefs.js';
import {
  attachScreenTimer,
  attachBreakBreathingController,
  computeTimerPhase,
  TIMER_PHASES,
} from './core/screen_timer.js';
import { initI18n, setLang, t, applyTranslations } from './core/i18n.js';
import {
  syncAudioPreferences,
  preloadAudioManifest,
  playPop,
  speakKey,
  stopSpeech,
  stopAllAudio,
} from './core/audio.js';
import { setSfxEnabled, playTap, playCelebration } from './core/sfx.js';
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
let screenTimerHandle = null;
let breakBreathingHandle = null;
let lastBreakLockedState = null;
let lastAgeProfile = null;
let warningBannerDismissed = false;
let missionToastEl = null;
let missionToastTimer = null;
let kidHomeShowAllGamesTemp = false;
let activeHomeCategory = 'all';

/** Render the Kid-Simple Home visual tile screen for pre-reading 3–5-year-olds. */
function renderKidSimpleHome(state) {
  const host = document.getElementById('kid-simple-home');
  if (!host) return;

  const summary = getDailyMissionSummary(state.dailyMission, state.enabledModules);
  const nextMissionItem =
    summary.items.find((item) => !item.done && item.moduleEnabled) ||
    summary.items.find((item) => item.moduleEnabled) ||
    null;

  const uiPrefs = sanitizeUiPrefs(state.uiPrefs);
  const pinnedItems = getVisiblePinnedActivities(
    state.pinnedActivities,
    state.enabledModules,
    state.ageProfile,
    uiPrefs.hiddenActivities,
  );

  const pinnedTilesHtml = pinnedItems
    .map(
      (item) => `
        <button
          type="button"
          class="kid-tile kid-tile-activity"
          data-kid-route="${item.route}"
          data-kid-subtab="${item.subtab}"
          aria-label="${t(item.labelKey)}"
          style="--tile-accent:${item.accent};"
        >
          <div class="kid-tile-art">${item.svg}</div>
          <span class="kid-tile-label">${t(item.labelKey)}</span>
        </button>`,
    )
    .join('');

  const bedtimeHidden = uiPrefs.hiddenActivities.includes('bedtime_stories');
  const bedtimeTileHtml =
    state.enabledModules.explore && !bedtimeHidden
      ? `
      <button
        type="button"
        class="kid-tile kid-tile-bedtime"
        data-kid-route="explore"
        data-kid-subtab="bedtimeStories"
        aria-label="${t('home.bedtimeCardTitle')}"
      >
        <div class="kid-tile-art" aria-hidden="true">
          <svg viewBox="0 0 96 96" width="84" height="84">
            <rect x="4" y="4" width="88" height="88" rx="24" fill="#1E1B4B"/>
            <path d="M56 22a24 24 0 1 0 14 42 19 19 0 1 1-14-42z" fill="#FDE68A" stroke="#F59E0B" stroke-width="2.5" stroke-linejoin="round"/>
            <circle cx="68" cy="28" r="4" fill="#FEF08A"/>
            <circle cx="76" cy="40" r="2.6" fill="#E0F2FE"/>
          </svg>
        </div>
        <span class="kid-tile-label">${t('home.bedtimeCardTitle')}</span>
      </button>`
      : '';

  const missionTileHtml = `
    <button
      type="button"
      class="kid-tile kid-tile-mission ${summary.isComplete ? 'is-complete' : ''}"
      id="btn-kid-simple-mission"
      ${nextMissionItem ? '' : 'disabled'}
    >
      <div class="kid-tile-art" aria-hidden="true">
        <svg viewBox="0 0 96 96" width="84" height="84">
          <rect x="4" y="4" width="88" height="88" rx="24" fill="#FEF3C7"/>
          <path d="M48 16l9.5 20 22 2.6-16 15.2 4.2 21.8L48 65l-19.7 10.6 4.2-21.8-16-15.2 22-2.6z" fill="#FACC15" stroke="#B45309" stroke-width="3" stroke-linejoin="round"/>
        </svg>
      </div>
      <span class="kid-tile-label">${t('dailyMission.title', { done: summary.completedCount, total: summary.targetCount })}</span>
      <span class="kid-tile-badge">${summary.isComplete ? '🏆 3/3' : `${summary.completedCount}/${summary.targetCount} ⭐`}</span>
    </button>`;

  const allGamesBtnHtml = !state.kidHomeLockNav
    ? `
      <div class="kid-simple-footer">
        <button type="button" id="btn-kid-all-games" class="pill-btn secondary-btn kid-all-games-btn">
          🎮 ${t('home.allGamesBtn')}
        </button>
      </div>`
    : '';

  host.innerHTML = `
    <div class="kid-simple-grid" role="list">
      ${missionTileHtml}
      ${bedtimeTileHtml}
      ${pinnedTilesHtml}
    </div>
    ${allGamesBtnHtml}
  `;

  host.querySelector('#btn-kid-simple-mission')?.addEventListener('click', () => {
    if (!nextMissionItem) return;
    playTap();
    navigateTo(nextMissionItem.route, { initialSubtab: nextMissionItem.subtab });
  });

  host.querySelectorAll('.kid-tile[data-kid-route]').forEach((tile) => {
    tile.addEventListener('click', () => {
      playTap();
      const route = tile.getAttribute('data-kid-route');
      const subtab = tile.getAttribute('data-kid-subtab');
      if (route) {
        navigateTo(route, { initialSubtab: subtab || undefined });
      }
    });
  });

  host.querySelector('#btn-kid-all-games')?.addEventListener('click', () => {
    playTap();
    kidHomeShowAllGamesTemp = true;
    renderHomeCards(getState());
  });
}

/** Render the visual-first activity grid & category bar respecting `enabledModules`, `uiPrefs`, and `kidSimpleHome`. */
function renderHomeCards(state) {
  const grid = document.getElementById('home-cards');
  const categoryBar = document.getElementById('home-category-bar');
  const kidHomeHost = document.getElementById('kid-simple-home');
  const dailyCard = document.getElementById('daily-mission-card');
  const homeBedtimeBanner = document.getElementById('home-bedtime-banner');
  if (!grid) return;

  const uiPrefs = sanitizeUiPrefs(state.uiPrefs);
  const isSimpleActive = Boolean(state.kidSimpleHome) && (!kidHomeShowAllGamesTemp || Boolean(state.kidHomeLockNav));

  if (isSimpleActive) {
    grid.hidden = true;
    if (categoryBar) categoryBar.hidden = true;
    if (dailyCard) dailyCard.hidden = true;
    if (homeBedtimeBanner) homeBedtimeBanner.hidden = true;
    if (kidHomeHost) {
      kidHomeHost.hidden = false;
      renderKidSimpleHome(state);
    }
    return;
  }

  if (kidHomeHost) {
    kidHomeHost.hidden = true;
    kidHomeHost.innerHTML = '';
  }
  grid.hidden = false;
  if (dailyCard) dailyCard.hidden = false;
  if (homeBedtimeBanner) {
    const bedtimeHidden = uiPrefs.hiddenActivities.includes('bedtime_stories');
    homeBedtimeBanner.hidden = !Boolean(state.enabledModules.explore) || bedtimeHidden;
  }

  const menuView = computeHomeMenuView({
    hiddenActivities: uiPrefs.hiddenActivities,
    enabledModules: state.enabledModules,
    activeCategory: activeHomeCategory,
  });
  activeHomeCategory = menuView.resolvedCategory;

  if (categoryBar) {
    categoryBar.setAttribute('aria-label', t('home.categoryBarLabel'));
    if (menuView.allVisibleActivities.length === 0) {
      categoryBar.hidden = true;
      categoryBar.innerHTML = '';
    } else {
      categoryBar.hidden = false;
      categoryBar.innerHTML = menuView.visibleCategories
        .map((cat) => {
          const isSelected = cat.id === activeHomeCategory;
          const catLabel = t(cat.labelKey);
          return `
            <button
              type="button"
              class="category-pill ${isSelected ? 'active' : ''}"
              data-category-filter="${cat.id}"
              aria-pressed="${isSelected ? 'true' : 'false'}"
              aria-label="${catLabel}"
            >
              <span class="category-pill-icon" aria-hidden="true">${cat.icon}</span>
              <span class="category-pill-label">${catLabel}</span>
            </button>`;
        })
        .join('');

      categoryBar.querySelectorAll('.category-pill[data-category-filter]').forEach((pill) => {
        pill.addEventListener('click', () => {
          const nextCat = pill.getAttribute('data-category-filter');
          if (!nextCat || nextCat === activeHomeCategory) return;
          playTap();
          activeHomeCategory = nextCat;
          renderHomeCards(getState());
        });
      });
    }
  }

  if (menuView.filteredActivities.length === 0) {
    grid.innerHTML = `<div class="home-empty-state">${t('home.noModules')}</div>`;
    return;
  }

  const backToSimpleHtml = state.kidSimpleHome && kidHomeShowAllGamesTemp && !state.kidHomeLockNav
    ? `<div class="kid-simple-return-wrap" style="grid-column:1 / -1; text-align:center;">
        <button type="button" id="btn-return-kid-simple" class="pill-btn primary-btn">
          🏠 ${t('home.backToSimpleHomeBtn')}
        </button>
      </div>`
    : '';

  grid.innerHTML =
    backToSimpleHtml +
    menuView.filteredActivities
      .map((item) => {
        const label = t(item.labelKey);
        return `
        <button
          type="button"
          class="activity-card"
          data-activity-id="${item.id}"
          data-category="${item.category}"
          data-route="${item.route}"
          data-subtab="${item.subtab}"
          role="listitem"
          aria-label="${label}"
          style="--card-accent:${item.accent};"
        >
          <div class="activity-card-visual" aria-hidden="true">${item.svg}</div>
          <span class="activity-card-title">${label}</span>
        </button>`;
      })
      .join('');

  grid.querySelector('#btn-return-kid-simple')?.addEventListener('click', () => {
    playTap();
    kidHomeShowAllGamesTemp = false;
    renderHomeCards(getState());
  });

  grid.querySelectorAll('.activity-card[data-route]').forEach((card) => {
    card.addEventListener('click', () => {
      playTap();
      const route = card.getAttribute('data-route');
      const subtab = card.getAttribute('data-subtab');
      if (route) {
        navigateTo(route, { initialSubtab: subtab || undefined });
      }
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

/** Render the compact colorful Daily Mission (X/3) card on the Home screen. */
function renderDailyMissionCard(state) {
  const card = document.getElementById('daily-mission-card');
  if (!card || !state || !state.dailyMission) return;

  const summary = getDailyMissionSummary(state.dailyMission, state.enabledModules);
  card.classList.toggle('is-complete', summary.isComplete);

  const chipsHtml = summary.items
    .map((item) => {
      const visualMeta = getVisualActivityMeta(item.id);
      const visualArt = visualMeta
        ? `<span class="daily-mission-chip-art" aria-hidden="true">${visualMeta.svg}</span>`
        : `<span class="daily-mission-chip-icon" aria-hidden="true">${item.icon}</span>`;
      return `
        <button
          type="button"
          class="daily-mission-chip ${item.done ? 'is-done' : ''}"
          data-mission-id="${item.id}"
          data-mission-route="${item.route}"
          data-mission-subtab="${item.subtab}"
          ${!item.moduleEnabled ? 'disabled' : ''}
          aria-label="${t(item.labelKey)}${item.done ? ` (${t('dailyMission.doneLabel')})` : ''}"
        >
          ${visualArt}
          <span class="daily-mission-chip-label">${t(item.labelKey)}</span>
          <span class="daily-mission-chip-status" aria-hidden="true">${item.done ? '✓' : '⭐'}</span>
        </button>`;
    })
    .join('');

  const statusText = summary.isComplete
    ? t('dailyMission.completedBanner')
    : t('dailyMission.subtitle');

  card.innerHTML = `
    <div class="daily-mission-header">
      <div class="daily-mission-title-wrap">
        <span class="daily-mission-badge-icon" aria-hidden="true">${summary.isComplete ? '🏆' : '🌟'}</span>
        <div>
          <h2 id="daily-mission-title" class="daily-mission-title">
            ${t('dailyMission.title', { done: summary.completedCount, total: summary.targetCount })}
          </h2>
          <p class="daily-mission-subtitle">${statusText}</p>
        </div>
      </div>
      <div class="daily-mission-progress-pill">
        <span>${summary.completedCount}/${summary.targetCount}</span>
        ${summary.totalMissionsCompleted > 0 ? `<span class="daily-mission-streak">🏆 ${summary.totalMissionsCompleted}</span>` : ''}
      </div>
    </div>
    <div class="daily-mission-chips" role="list">
      ${chipsHtml}
    </div>
  `;

  card.querySelectorAll('.daily-mission-chip[data-mission-route]').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (chip.disabled) return;
      playTap();
      const route = chip.getAttribute('data-mission-route');
      const subtab = chip.getAttribute('data-mission-subtab');
      if (route) {
        navigateTo(route, { initialSubtab: subtab || undefined });
      }
    });
  });
}

/** Dismiss any currently visible Daily Mission completed toast cleanly. */
function dismissDailyMissionToast() {
  if (missionToastTimer !== null) {
    clearTimeout(missionToastTimer);
    missionToastTimer = null;
  }
  if (missionToastEl) {
    missionToastEl.remove();
    missionToastEl = null;
  }
}

/** Show a joyful celebration toast when the child finishes 3/3 Daily Mission activities. */
function showDailyMissionCompleteToast(info) {
  if (typeof document === 'undefined' || !document.body) return;
  dismissDailyMissionToast();

  const toast = document.createElement('div');
  toast.className = 'sticker-unlock-toast daily-mission-toast bounce-pop';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  const bonusSticker =
    Array.isArray(info?.bonusStickers) && info.bonusStickers.length > 0
      ? STICKER_CATALOG.find((s) => s.id === info.bonusStickers[0])
      : null;

  toast.innerHTML = `
    <div class="sticker-toast-art" aria-hidden="true">
      ${bonusSticker ? bonusSticker.svg : '<span style="font-size:2.4rem;">🏆</span>'}
    </div>
    <div class="sticker-toast-body">
      <strong class="sticker-toast-title">🏆 ${t('dailyMission.completeToastTitle')}</strong>
      <span class="sticker-toast-name">${t('dailyMission.completeToastBody')}</span>
    </div>
    <button type="button" class="pill-btn accent-btn sticker-toast-open" id="btn-mission-open-album">
      ${t('stickers.openAlbumBtn')}
    </button>
    <button type="button" class="sticker-toast-close" id="btn-mission-toast-close" aria-label="${t('common.close')}">✕</button>
  `;

  toast.querySelector('#btn-mission-open-album')?.addEventListener('click', () => {
    playPop();
    dismissDailyMissionToast();
    navigateTo('stickers');
  });
  toast.querySelector('#btn-mission-toast-close')?.addEventListener('click', () => {
    playPop();
    dismissDailyMissionToast();
  });

  document.body.appendChild(toast);
  missionToastEl = toast;

  if (!info?.quiet) {
    window.setTimeout(() => {
      playCelebration();
      void speakKey(
        'dailyMission.completeSpoken',
        t('dailyMission.completeSpoken'),
        getState().lang,
      );
    }, 1400);
  }

  missionToastTimer = window.setTimeout(() => {
    dismissDailyMissionToast();
  }, 7500);
}

/** Render the non-intrusive 2-minute remaining soft warning banner. */
function renderTimerWarningBanner(state) {
  const banner = document.getElementById('timer-warning-banner');
  const countdownEl = document.getElementById('timer-warning-countdown');
  if (!banner || !countdownEl) return;

  const phase = computeTimerPhase({
    limitSec: state.dailyLimitSec,
    usedSec: state.usedSec,
    isLocked: state.isLocked,
  });

  if (phase !== TIMER_PHASES.WARNING_2M) {
    banner.hidden = true;
    warningBannerDismissed = false;
    return;
  }

  const remaining = Math.max(0, state.dailyLimitSec - state.usedSec);
  countdownEl.textContent = formatSeconds(remaining);
  banner.hidden = warningBannerDismissed;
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
    // Stop all active game audio & Web Audio synthesizers cleanly before gentle break cue.
    stopAllAudio();
    void speakKey('timer.breakTime', t('timer.breakTime'), state.lang);
  } else if (shouldLock) {
    stopAllAudio();
  } else if (breakBreathingHandle) {
    breakBreathingHandle.stop();
  }
  syncBodyModalClass();
}

/** Navigate cleanly between `'home'`, `'stickers'`, and any enabled module route. */
function navigateTo(route, navOptions = {}) {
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

  const isKidNavLocked = Boolean(state.kidSimpleHome && state.kidHomeLockNav);
  document.body.classList.toggle('kid-home-locked-nav', isKidNavLocked);

  if (targetRoute === 'home') {
    if (state.kidHomeLockNav) {
      kidHomeShowAllGamesTemp = false;
    }
    if (homeView) homeView.hidden = false;
    if (moduleView) {
      moduleView.hidden = true;
      moduleView.innerHTML = '';
    }
    if (homeBtn) homeBtn.hidden = true;
    if (headerTitle) headerTitle.textContent = t('app.title');
    renderHomeCards(state);
    renderHomeStickerBadge(state);
    renderDailyMissionCard(state);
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
    let mountHost = moduleView;
    if (isKidNavLocked && moduleView) {
      const backBar = document.createElement('div');
      backBar.className = 'kid-locked-back-bar';
      backBar.innerHTML = `
        <button type="button" id="btn-kid-locked-back" class="pill-btn primary-btn kid-locked-back-btn">
          🏠 ${t('home.backToHomeBigBtn')}
        </button>`;
      backBar.querySelector('#btn-kid-locked-back')?.addEventListener('click', () => {
        playPop();
        navigateTo('home');
      });
      const contentHost = document.createElement('div');
      contentHost.className = 'kid-locked-module-host';
      moduleView.appendChild(backBar);
      moduleView.appendChild(contentHost);
      mountHost = contentHost;
    }
    const mountFn = targetRoute === 'stickers' ? mountStickers : MODULE_REGISTRY[targetRoute].mount;
    unmountCurrentModule = mountFn(mountHost, {
      navigateTo,
      announceWelcome: !isCaregiverUiOpen() && !navOptions.initialSubtab,
      initialSubtab: navOptions.initialSubtab,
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
  const langChanged = prevLang !== state.lang;
  const ageChanged = lastAgeProfile !== null && lastAgeProfile !== state.ageProfile;
  lastAgeProfile = state.ageProfile || 'all';

  if (langChanged) {
    setLang(state.lang);
    applyTranslations(document);
    if (breakBreathingHandle) {
      breakBreathingHandle.refreshText();
    }
  }

  syncAudioPreferences({
    soundEnabled: state.soundEnabled,
    ttsEnabled: state.ttsEnabled,
  });
  setSfxEnabled(Boolean(state.soundEnabled && state.sfxEnabled !== false));

  const uiPrefs = sanitizeUiPrefs(state.uiPrefs);
  document.body.classList.toggle('pre-reader-mode', Boolean(uiPrefs.preReaderMode));

  document.body.classList.toggle(
    'kid-home-locked-nav',
    Boolean(state.kidSimpleHome && state.kidHomeLockNav),
  );
  if (!state.kidSimpleHome || state.kidHomeLockNav) {
    kidHomeShowAllGamesTemp = false;
  }

  renderTimerChip(state);
  renderTimerWarningBanner(state);
  renderBreakOverlay(state);
  renderDashboard(state);
  renderHomeStickerBadge(state);
  renderDailyMissionCard(state);

  if (activeRoute !== 'home' && activeRoute !== 'stickers' && !state.enabledModules[activeRoute]) {
    navigateTo('home');
  } else if (activeRoute === 'home') {
    renderHomeCards(state);
  } else if (langChanged || ageChanged) {
    // Re-render active module so language and age-filtered subtabs stay 100% consistent.
    navigateTo(activeRoute);
  }
}

/** Start the visibility-aware, delta-clamped active screen-time ticker. */
function startScreenTimeTicker() {
  if (screenTimerHandle) {
    screenTimerHandle.stop();
    screenTimerHandle = null;
  }
  screenTimerHandle = attachScreenTimer({
    getPersistedTimer: () => {
      const s = getState();
      return {
        limitSec: s.dailyLimitSec,
        usedSec: s.usedSec,
        isLocked: s.isLocked,
        warningShownForSession: Boolean(s.warningShownForSession),
      };
    },
    isPausedByCaregiver: () => isCaregiverUiOpen(),
    onApplyDelta: (deltaSec, meta) => {
      applyActiveTimerDelta(deltaSec, { markWarningShown: meta.shouldTriggerWarning });
      if (meta.shouldTriggerWarning && !meta.justLocked) {
        warningBannerDismissed = false;
        const latest = getState();
        renderTimerWarningBanner(latest);
        void speakKey('timer.warning2m', t('timer.warning2m'), latest.lang);
      }
    },
  });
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
    setSfxEnabled(Boolean(initialState.soundEnabled && initialState.sfxEnabled !== false));
    void preloadAudioManifest();
    void preloadPhotoManifest();
    applyTranslations(document);

    breakBreathingHandle = attachBreakBreathingController({
      translate: (key, params) => t(key, params),
      onStart: () => {
        const latest = getState();
        void speakKey('break.breathePrompt', t('break.breathePrompt'), latest.lang);
      },
    });

    document.getElementById('btn-home')?.addEventListener('click', () => {
      playPop();
      navigateTo('home');
    });

    document.getElementById('btn-home-stickers')?.addEventListener('click', () => {
      playPop();
      navigateTo('stickers');
    });

    document.getElementById('btn-home-bedtime')?.addEventListener('click', () => {
      playTap();
      navigateTo('explore', { initialSubtab: 'bedtimeStories' });
    });

    document.getElementById('btn-dismiss-timer-warning')?.addEventListener('click', () => {
      playPop();
      warningBannerDismissed = true;
      const banner = document.getElementById('timer-warning-banner');
      if (banner) banner.hidden = true;
    });

    setOnStickerUnlocked((newlyUnlockedIds, _sourceModule, meta) => {
      showStickerUnlockedToast(newlyUnlockedIds, {
        onOpenAlbum: () => navigateTo('stickers'),
        quiet: Boolean(meta && meta.quiet),
      });
    });

    setOnDailyMissionCompleted((info) => {
      showDailyMissionCompleteToast(info);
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
