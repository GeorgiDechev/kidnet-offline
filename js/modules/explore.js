/**
 * Offline KidNet — Module 1: Space Planetarium (Explore).
 *
 * Interactive custom SVG solar system with the Sun and 8 planets along gentle
 * curved orbit arcs. Tapping a planet (or its quick-pick chip) smoothly focuses
 * it, plays a unique harmonic Web Audio tone, displays 3 icon-backed short facts,
 * and reads them aloud when voice narration is enabled.
 */

import { getLang, getRaw, t } from '../core/i18n.js';
import { getState } from '../core/state.js';
import {
  getAllowedSubtabs,
  isSubtabRecommendedForAge,
  resolveSafeSubtab,
} from '../core/age_filter.js';
import { playPlanetTone, playPop, speakKey, stopSpeech } from '../core/audio.js';
import { playTap } from '../core/sfx.js';
import { mountVehicles } from './vehicles.js';
import { mountDinosaurs } from './dinosaurs.js';
import { mountBedtimeStories } from './bedtime_stories.js';
import {
  PLANET_BADGES,
  mountDeepSpace,
  mountSpaceQuiz,
  openRocketLaunchOverlay,
  renderPlanetBadgesHtml,
} from './deep_space.js';
import {
  attachMediaBehaviors,
  closePhotoLightbox,
  getMediaMode,
  renderMediaToggleHtml,
  renderMediaVisualHtml,
} from '../core/media.js';

export { PLANET_BADGES };

/** Solar system layout coordinates inside the 860x420 SVG viewport. */
export const SOLAR_OBJECTS = [
  { key: 'sun', photoKey: 'space.sun', x: 96, y: 210, r: 58, color: '#FACC15', orbitRx: 0 },
  { key: 'mercury', photoKey: 'space.mercury', x: 196, y: 245, r: 16, color: '#A8A29E', orbitRx: 108 },
  { key: 'venus', photoKey: 'space.venus', x: 264, y: 158, r: 23, color: '#F59E0B', orbitRx: 184 },
  { key: 'earth', photoKey: 'space.earth', x: 344, y: 262, r: 26, color: '#2563EB', orbitRx: 262 },
  { key: 'mars', photoKey: 'space.mars', x: 426, y: 168, r: 20, color: '#EF4444', orbitRx: 340 },
  { key: 'jupiter', photoKey: 'space.jupiter', x: 526, y: 240, r: 40, color: '#D97706', orbitRx: 432 },
  { key: 'saturn', photoKey: 'space.saturn', x: 638, y: 160, r: 32, color: '#EAB308', orbitRx: 540, hasRings: true },
  { key: 'uranus', photoKey: 'space.uranus', x: 728, y: 274, r: 24, color: '#22D3EE', orbitRx: 640, hasRings: true, tiltRings: true },
  { key: 'neptune', photoKey: 'space.neptune', x: 806, y: 196, r: 23, color: '#3B82F6', orbitRx: 716 },
];

/** Small crisp inline SVG icons backing each planet fact card. */
const FACT_ICONS = {
  fire: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 2c1 4 6 6 6 12a6 6 0 1 1-12 0c0-3 2-5 3-7 0 2 1 3 2 3-1-3 0-6 1-8z" fill="#EA580C"/></svg>',
  orbit: '<svg viewBox="0 0 24 24" width="28" height="28"><circle cx="12" cy="12" r="4" fill="#4F46E5"/><ellipse cx="12" cy="12" rx="10" ry="4.5" fill="none" stroke="#4F46E5" stroke-width="2" transform="rotate(-22 12 12)"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z" fill="#D97706"/></svg>',
  speed: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 16a8 8 0 1 1 16 0" fill="none" stroke="#2563EB" stroke-width="2.5" stroke-linecap="round"/><path d="M12 15l5-5" stroke="#EA580C" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="15" r="2" fill="#1E293B"/></svg>',
  size: '<svg viewBox="0 0 24 24" width="28" height="28"><circle cx="8" cy="15" r="4" fill="#94A3B8"/><circle cx="16" cy="10" r="6" fill="#4F46E5"/></svg>',
  rock: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 17l4-9 6-3 6 5-1 8-15-1z" fill="#78716C"/><circle cx="10" cy="13" r="1.5" fill="#44403C"/><circle cx="15" cy="11" r="1.2" fill="#44403C"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M6 17h12a4 4 0 0 0 1-7.8A5 5 0 0 0 9.5 7 3.5 3.5 0 0 0 6 17z" fill="#F59E0B"/></svg>',
  heart: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" fill="#E11D48"/></svg>',
  wave: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0" fill="none" stroke="#0284C7" stroke-width="2.6" stroke-linecap="round"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M5 19c0-9 6-14 14-14 0 8-5 14-14 14z" fill="#16A34A"/><path d="M5 19l9-9" stroke="#DCFCE7" stroke-width="2" stroke-linecap="round"/></svg>',
  wind: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M3 9h12a2.5 2.5 0 1 0-2.5-2.5M3 14h15a2.5 2.5 0 1 1-2.5 2.5" fill="none" stroke="#0EA5E9" stroke-width="2.4" stroke-linecap="round"/></svg>',
  ring: '<svg viewBox="0 0 24 24" width="28" height="28"><circle cx="12" cy="12" r="5" fill="#EAB308"/><ellipse cx="12" cy="12" rx="10" ry="3.5" fill="none" stroke="#B45309" stroke-width="2.2" transform="rotate(-18 12 12)"/></svg>',
  snow: '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9" stroke="#06B6D4" stroke-width="2.4" stroke-linecap="round"/></svg>',
};

/**
 * Render custom detailed SVG artwork for a planet or the Sun.
 * @param {string} key
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @returns {string}
 */
function renderBodyArt(key, cx, cy, r) {
  switch (key) {
    case 'sun':
      return `
        <circle cx="${cx}" cy="${cy}" r="${r + 18}" fill="#FDE047" opacity="0.22" />
        <circle cx="${cx}" cy="${cy}" r="${r + 8}" fill="#FACC15" opacity="0.34" />
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#FACC15" stroke="#F59E0B" stroke-width="3" />
        <circle cx="${cx - r * 0.25}" cy="${cy - r * 0.22}" r="${r * 0.2}" fill="#FEF08A" opacity="0.7" />
        <circle cx="${cx - r * 0.22}" cy="${cy - r * 0.05}" r="${r * 0.06}" fill="#78350F" />
        <circle cx="${cx + r * 0.22}" cy="${cy - r * 0.05}" r="${r * 0.06}" fill="#78350F" />
        <path d="M${cx - r * 0.2} ${cy + r * 0.16} Q${cx} ${cy + r * 0.34} ${cx + r * 0.2} ${cy + r * 0.16}" fill="none" stroke="#78350F" stroke-width="${Math.max(2, r * 0.06)}" stroke-linecap="round" />`;
    case 'mercury':
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#A8A29E" stroke="#78716C" stroke-width="2" />
        <circle cx="${cx - r * 0.3}" cy="${cy - r * 0.2}" r="${r * 0.22}" fill="#78716C" opacity="0.6" />
        <circle cx="${cx + r * 0.28}" cy="${cy + r * 0.25}" r="${r * 0.18}" fill="#57534E" opacity="0.55" />`;
    case 'venus':
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#FBBF24" stroke="#D97706" stroke-width="2" />
        <ellipse cx="${cx}" cy="${cy - r * 0.25}" rx="${r * 0.78}" ry="${r * 0.22}" fill="#FEF3C7" opacity="0.7" />
        <ellipse cx="${cx}" cy="${cy + r * 0.25}" rx="${r * 0.7}" ry="${r * 0.18}" fill="#F59E0B" opacity="0.55" />`;
    case 'earth':
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#2563EB" stroke="#1D4ED8" stroke-width="2" />
        <path d="M${cx - r * 0.6} ${cy - r * 0.2} Q${cx - r * 0.1} ${cy - r * 0.55} ${cx + r * 0.15} ${cy - r * 0.1} Q${cx - r * 0.1} ${cy + r * 0.35} ${cx - r * 0.55} ${cy + r * 0.2} Z" fill="#22C55E" />
        <path d="M${cx + r * 0.15} ${cy + r * 0.1} Q${cx + r * 0.62} ${cy - r * 0.05} ${cx + r * 0.5} ${cy + r * 0.52} Q${cx + r * 0.15} ${cy + r * 0.55} ${cx + r * 0.1} ${cy + r * 0.2} Z" fill="#4ADE80" />
        <ellipse cx="${cx - r * 0.22}" cy="${cy - r * 0.58}" rx="${r * 0.32}" ry="${r * 0.14}" fill="#FFFFFF" opacity="0.8" />`;
    case 'mars':
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#EF4444" stroke="#B91C1C" stroke-width="2" />
        <ellipse cx="${cx - r * 0.22}" cy="${cy - r * 0.22}" rx="${r * 0.32}" ry="${r * 0.2}" fill="#FCA5A5" opacity="0.45" />
        <circle cx="${cx + r * 0.25}" cy="${cy + r * 0.25}" r="${r * 0.22}" fill="#991B1B" opacity="0.55" />`;
    case 'jupiter':
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#F59E0B" stroke="#B45309" stroke-width="2.5" />
        <ellipse cx="${cx}" cy="${cy - r * 0.38}" rx="${r * 0.88}" ry="${r * 0.16}" fill="#FEF3C7" opacity="0.72" />
        <ellipse cx="${cx}" cy="${cy}" rx="${r * 0.96}" ry="${r * 0.18}" fill="#D97706" opacity="0.75" />
        <ellipse cx="${cx}" cy="${cy + r * 0.38}" rx="${r * 0.86}" ry="${r * 0.14}" fill="#92400E" opacity="0.5" />
        <ellipse cx="${cx + r * 0.25}" cy="${cy + r * 0.12}" rx="${r * 0.22}" ry="${r * 0.13}" fill="#DC2626" opacity="0.85" />`;
    case 'saturn':
      return `
        <ellipse cx="${cx}" cy="${cy}" rx="${r * 1.78}" ry="${r * 0.42}" fill="none" stroke="#FDE68A" stroke-width="${Math.max(4, r * 0.22)}" transform="rotate(-16 ${cx} ${cy})" />
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#EAB308" stroke="#A16207" stroke-width="2" />
        <ellipse cx="${cx}" cy="${cy - r * 0.24}" rx="${r * 0.86}" ry="${r * 0.14}" fill="#FEF9C3" opacity="0.6" />
        <path d="M${cx - r * 1.72} ${cy + r * 0.48} A${r * 1.78} ${r * 0.42} -16 0 0 ${cx + r * 1.72} ${cy - r * 0.48}" fill="none" stroke="#FCD34D" stroke-width="${Math.max(3, r * 0.18)}" stroke-linecap="round" />`;
    case 'uranus':
      return `
        <ellipse cx="${cx}" cy="${cy}" rx="${r * 1.48}" ry="${r * 0.28}" fill="none" stroke="#A5F3FC" stroke-width="${Math.max(2.5, r * 0.1)}" transform="rotate(62 ${cx} ${cy})" opacity="0.85" />
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#22D3EE" stroke="#0891B2" stroke-width="2" />
        <circle cx="${cx - r * 0.26}" cy="${cy - r * 0.26}" r="${r * 0.22}" fill="#CFFAFE" opacity="0.6" />`;
    case 'neptune':
    default:
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#2563EB" stroke="#1E40AF" stroke-width="2" />
        <ellipse cx="${cx}" cy="${cy - r * 0.22}" rx="${r * 0.85}" ry="${r * 0.16}" fill="#60A5FA" opacity="0.65" />
        <ellipse cx="${cx}" cy="${cy + r * 0.26}" rx="${r * 0.72}" ry="${r * 0.14}" fill="#93C5FD" opacity="0.55" />`;
  }
}

/**
 * Mount the Space Planetarium & Vehicles module into `container`.
 * @param {HTMLElement} container
 * @param {{ announceWelcome?: boolean }} [options]
 * @returns {() => void} Cleanup callback invoked on unmount.
 */
export function mountExplore(container, options = {}) {
  const validSubtabs = ['space', 'deepSpace', 'vehicles', 'dinosaurs', 'bedtimeStories'];
  const getAgeProfile = () => {
    try {
      return getState().ageProfile || 'all';
    } catch (error) {
      console.warn('[KidNet Explore] State unavailable while reading ageProfile; using "all":', error);
      return 'all';
    }
  };
  let activeSubtab = resolveSafeSubtab(
    'explore',
    options.initialSubtab,
    validSubtabs,
    getAgeProfile(),
  ); // 'space' | 'deepSpace' | 'vehicles'
  let spaceQuizActive = options.initialSubtab === 'spaceQuiz';
  let unmountSub = null;
  let closeRocketOverlay = null;
  let selectedKey = 'earth';
  let selectedDeepSpaceId = 'moon';

  const cleanupSub = () => {
    if (closeRocketOverlay) {
      closeRocketOverlay();
      closeRocketOverlay = null;
    }
    if (unmountSub) {
      unmountSub();
      unmountSub = null;
    }
  };

  const launchRocketFrom = (initialTargetId) => {
    if (closeRocketOverlay) {
      closeRocketOverlay();
      closeRocketOverlay = null;
    }
    closeRocketOverlay = openRocketLaunchOverlay(container, {
      initialTargetId,
      autoLaunch: false,
      onClose: () => {
        closeRocketOverlay = null;
      },
      onArrive: (kind, targetId) => {
        closeRocketOverlay = null;
        spaceQuizActive = false;
        if (kind === 'deepSpace') {
          activeSubtab = 'deepSpace';
          selectedDeepSpaceId = targetId;
          renderShell(false, { announceSelected: true });
        } else {
          activeSubtab = 'space';
          selectedKey = targetId;
          renderShell(false, { announceSelected: true });
        }
      },
    });
  };

  const renderSpaceView = (host, { announceSelected = false } = {}) => {
    const speakSelected = () => {
      const objData = getRaw(`explore.objects.${selectedKey}`);
      if (!objData || typeof objData !== 'object') {
        return;
      }
      const factText = Array.isArray(objData.facts)
        ? objData.facts.map((f) => f.text).join(' ')
        : '';
      void speakKey(`explore.objects.${selectedKey}`, `${objData.name}. ${factText}`, getLang());
    };

    const renderFactPanel = () => {
      const panel = host.querySelector('#planet-fact-panel');
      if (!panel) {
        return;
      }
      const meta = SOLAR_OBJECTS.find((o) => o.key === selectedKey) || SOLAR_OBJECTS[0];
      const objData = getRaw(`explore.objects.${meta.key}`);
      const name = objData && typeof objData.name === 'string' ? objData.name : meta.key;
      const facts = objData && Array.isArray(objData.facts) ? objData.facts : [];
      const mediaMode = getMediaMode();
      const fallbackSvg = `<svg viewBox="0 0 140 120" width="110" height="94" class="planet-float" aria-hidden="true">${renderBodyArt(meta.key, 70, 60, meta.key === 'saturn' ? 28 : 38)}</svg>`;

      panel.innerHTML = `
        <div class="fact-portrait-wrap">
          <div class="space-hero-media">
            ${renderMediaVisualHtml({
              photoKey: meta.photoKey,
              alt: name,
              title: name,
              fallbackSvg,
              mode: mediaMode,
              variant: 'hero',
              zoomable: mediaMode === 'photo',
            })}
          </div>
          <div>
            <h2 class="fact-title" id="planet-fact-title"></h2>
            <button type="button" id="btn-planet-listen" class="pill-btn accent-btn" style="margin-top:8px;">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>
                <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
              </svg>
              <span id="planet-listen-label"></span>
            </button>
          </div>
        </div>
        ${renderPlanetBadgesHtml(meta.key)}
        <ul class="fact-list" id="planet-fact-list"></ul>
      `;

      attachMediaBehaviors(panel, {
        onModeChange: () => renderSpaceView(host, { announceSelected: false }),
        onSpeak: () => {
          const idx = SOLAR_OBJECTS.findIndex((o) => o.key === selectedKey);
          playPlanetTone(idx);
          speakSelected();
        },
        getFallbackSvg: () => fallbackSvg,
      });

      const titleEl = panel.querySelector('#planet-fact-title');
      if (titleEl) {
        titleEl.textContent = name;
      }
      const listenLabel = panel.querySelector('#planet-listen-label');
      if (listenLabel) {
        listenLabel.textContent = t('common.listen');
      }

      const listEl = panel.querySelector('#planet-fact-list');
      if (listEl) {
        for (const fact of facts) {
          const li = document.createElement('li');
          li.className = 'fact-item';
          const badge = document.createElement('span');
          badge.className = 'fact-icon-badge';
          badge.setAttribute('aria-hidden', 'true');
          badge.innerHTML = FACT_ICONS[fact.icon] || FACT_ICONS.sparkle;
          const textSpan = document.createElement('span');
          textSpan.textContent = String(fact.text || '');
          li.appendChild(badge);
          li.appendChild(textSpan);
          listEl.appendChild(li);
        }
      }

      panel.querySelector('#btn-planet-listen')?.addEventListener('click', () => {
        const idx = SOLAR_OBJECTS.findIndex((o) => o.key === selectedKey);
        playPlanetTone(idx);
        speakSelected();
      });
    };

    const selectObject = (key, announce) => {
      const idx = SOLAR_OBJECTS.findIndex((o) => o.key === key);
      if (idx === -1) {
        return;
      }
      selectedKey = key;
      host.querySelectorAll('.planet-node').forEach((node) => {
        node.classList.toggle('selected', node.getAttribute('data-planet') === key);
      });
      host.querySelectorAll('.planet-chip').forEach((chip) => {
        chip.classList.toggle('active', chip.getAttribute('data-planet') === key);
      });
      renderFactPanel();
      if (announce) {
        playPlanetTone(idx);
        speakSelected();
      }
    };

    const orbitArcs = SOLAR_OBJECTS.filter((o) => o.orbitRx > 0)
      .map(
        (o) =>
          `<circle cx="96" cy="210" r="${o.orbitRx}" fill="none" stroke="rgba(226,232,240,0.2)" stroke-width="1.6" stroke-dasharray="6 8" />`,
      )
      .join('');

    const planetNodes = SOLAR_OBJECTS.map(
      (o) => `
        <g class="planet-node ${o.key === selectedKey ? 'selected' : ''}" data-planet="${o.key}" role="button" tabindex="0" aria-label="${t(`explore.objects.${o.key}.name`)}">
          <circle cx="${o.x}" cy="${o.y}" r="${Math.max(30, o.r + 12)}" fill="transparent" />
          ${renderBodyArt(o.key, o.x, o.y, o.r)}
        </g>`,
    ).join('');

    const quickChips = SOLAR_OBJECTS.map(
      (o) => `
        <button type="button" class="planet-chip ${o.key === selectedKey ? 'active' : ''}" data-planet="${o.key}">
          <span class="planet-swatch" style="background:${o.color};"></span>
          <span>${t(`explore.objects.${o.key}.name`)}</span>
        </button>`,
    ).join('');

    host.innerHTML = `
      <div class="space-action-strip">
        <p style="margin:0; color:#475569; font-weight:700; font-size:1.1rem;" data-explore-hint></p>
        <div class="space-action-buttons">
          ${renderMediaToggleHtml()}
          <button type="button" id="btn-space-rocket" class="pill-btn rocket-launch-btn">
            <span>🚀</span>
            <span>${t('explore.rocket.btn')}</span>
          </button>
          <button type="button" id="btn-space-quiz" class="pill-btn primary-btn">
            <span>⭐</span>
            <span>${t('explore.spaceQuiz.openBtn')}</span>
          </button>
        </div>
      </div>
      <div class="explore-layout">
        <div class="space-stage">
          <svg viewBox="0 0 860 420" class="solar-svg" role="img" aria-label="${t('explore.title')}">
            <!-- Gentle twinkling background stars -->
            <circle cx="48" cy="48" r="2.2" fill="#FFFFFF" opacity="0.8"/>
            <circle cx="172" cy="70" r="1.8" fill="#FEF08A" opacity="0.85"/>
            <circle cx="312" cy="42" r="2.5" fill="#E0F2FE" opacity="0.8"/>
            <circle cx="488" cy="64" r="2" fill="#FFFFFF" opacity="0.7"/>
            <circle cx="670" cy="44" r="2.4" fill="#FEF08A" opacity="0.8"/>
            <circle cx="808" cy="68" r="2" fill="#FFFFFF" opacity="0.85"/>
            <circle cx="236" cy="366" r="2.2" fill="#FFFFFF" opacity="0.7"/>
            <circle cx="446" cy="356" r="1.9" fill="#FEF08A" opacity="0.8"/>
            <circle cx="614" cy="362" r="2.4" fill="#E0F2FE" opacity="0.75"/>
            <circle cx="782" cy="348" r="2.1" fill="#FFFFFF" opacity="0.8"/>
            ${orbitArcs}
            ${planetNodes}
          </svg>
          <div class="planet-quick-bar">${quickChips}</div>
        </div>
        <aside id="planet-fact-panel" class="fact-panel" aria-live="polite"></aside>
      </div>
    `;

    const hintEl = host.querySelector('[data-explore-hint]');
    if (hintEl) {
      hintEl.textContent = t('explore.hint');
    }

    host.querySelectorAll('.planet-node').forEach((node) => {
      const key = node.getAttribute('data-planet');
      node.addEventListener('click', () => selectObject(key, true));
      node.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectObject(key, true);
        }
      });
    });

    host.querySelectorAll('.planet-chip').forEach((chip) => {
      const key = chip.getAttribute('data-planet');
      chip.addEventListener('click', () => selectObject(key, true));
    });

    host.querySelector('#btn-space-quiz')?.addEventListener('click', () => {
      playPop();
      spaceQuizActive = true;
      renderShell(false);
    });

    host.querySelector('#btn-space-rocket')?.addEventListener('click', () => {
      playPop();
      launchRocketFrom(selectedKey);
    });

    attachMediaBehaviors(host.querySelector('.space-action-strip'), {
      onModeChange: () => renderSpaceView(host, { announceSelected: false }),
    });

    renderFactPanel();
    if (announceSelected) {
      const idx = SOLAR_OBJECTS.findIndex((o) => o.key === selectedKey);
      playPlanetTone(idx >= 0 ? idx : 3);
      speakSelected();
    }
  };

  const renderShell = (announceSpaceWelcome, viewOpts = {}) => {
    cleanupSub();
    stopSpeech();
    const ageProfile = getAgeProfile();
    const visibleSubtabs = getAllowedSubtabs('explore', validSubtabs, ageProfile);
    activeSubtab = resolveSafeSubtab('explore', activeSubtab, validSubtabs, ageProfile);

    const tabsHtml = visibleSubtabs
      .map((tabId) => {
        const recBadge = isSubtabRecommendedForAge('explore', tabId, ageProfile)
          ? '<span class="age-rec-badge" aria-hidden="true">5–6 ★</span>'
          : '';
        return `<button type="button" class="subtab-btn ${activeSubtab === tabId ? 'active' : ''}" data-explore-tab="${tabId}">${t(`explore.tabs.${tabId}`)}${recBadge}</button>`;
      })
      .join('');

    container.innerHTML = `
      <div class="subtab-bar">
        ${tabsHtml}
      </div>
      <div id="explore-subview"></div>
    `;

    container.querySelectorAll('.subtab-btn[data-explore-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.getAttribute('data-explore-tab');
        if (!nextTab || (nextTab === activeSubtab && !spaceQuizActive)) {
          return;
        }
        playTap();
        activeSubtab = nextTab;
        spaceQuizActive = false;
        renderShell(nextTab === 'space');
      });
    });

    const host = container.querySelector('#explore-subview');
    if (!host) return;
    if (spaceQuizActive && (activeSubtab === 'space' || activeSubtab === 'deepSpace')) {
      unmountSub = mountSpaceQuiz(host, {
        onBack: () => {
          spaceQuizActive = false;
          renderShell(false);
        },
      });
      return;
    }

    if (activeSubtab === 'space') {
      renderSpaceView(host, { announceSelected: Boolean(viewOpts.announceSelected) });
      if (announceSpaceWelcome && !viewOpts.announceSelected) {
        void speakKey('welcome.explore', `${t('explore.title')}. ${t('explore.hint')}`, getLang());
      }
    } else if (activeSubtab === 'deepSpace') {
      unmountSub = mountDeepSpace(host, {
        initialSelectedId: selectedDeepSpaceId,
        announcePrompt: !viewOpts.announceSelected,
        announceSelected: Boolean(viewOpts.announceSelected),
        onOpenQuiz: () => {
          spaceQuizActive = true;
          renderShell(false);
        },
        onLaunchRocket: (targetId) => {
          selectedDeepSpaceId = targetId;
          launchRocketFrom(targetId);
        },
      });
    } else if (activeSubtab === 'dinosaurs') {
      unmountSub = mountDinosaurs(host);
    } else if (activeSubtab === 'bedtimeStories') {
      unmountSub = mountBedtimeStories(host);
    } else {
      unmountSub = mountVehicles(host);
    }
  };

  renderShell(options.announceWelcome !== false);

  return () => {
    cleanupSub();
    closePhotoLightbox();
    stopSpeech();
  };
}
