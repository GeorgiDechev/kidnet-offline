/**
 * Offline KidNet — Explore Sub-module: Vehicles & Machines.
 *
 * Displays 8 crisp inline SVG vehicles. Tapping any vehicle triggers its
 * dedicated Web Audio API synthesized sound effect followed by local neural
 * voice narration announcing the vehicle name and a short preschool fun fact.
 */

import { getLang, getRaw, t } from '../core/i18n.js';
import { playVehicleSound, speakKey, stopSpeech } from '../core/audio.js';
import { VEHICLE_KEYS, VEHICLE_SVGS } from '../data/svg_library.js';
import {
  attachMediaBehaviors,
  closePhotoLightbox,
  getMediaMode,
  renderMediaToggleHtml,
  renderMediaVisualHtml,
} from '../core/media.js';

export { VEHICLE_KEYS };

/** Complete 18-vehicle catalog pairing real offline WebP photos with SVG fallbacks. */
export const VEHICLES = VEHICLE_KEYS.map((id) => ({
  id,
  photoKey: `vehicles.${id}`,
  svg: VEHICLE_SVGS[id],
  audioKey: `explore.vehicles.items.${id}`,
}));

/**
 * Mount the Vehicles & Machines activity into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountVehicles(container) {
  let selectedKey = VEHICLE_KEYS[0];
  let speakDelayId = null;

  const clearSpeakTimer = () => {
    if (speakDelayId !== null) {
      clearTimeout(speakDelayId);
      speakDelayId = null;
    }
  };

  const announceVehicle = (key) => {
    clearSpeakTimer();
    const data = getRaw(`explore.vehicles.items.${key}`);
    if (!data || typeof data !== 'object') {
      return;
    }
    const name = typeof data.name === 'string' ? data.name : key;
    const fact = typeof data.fact === 'string' ? data.fact : '';
    // Allow the synthesized vehicle sound to lead before spoken narration starts.
    speakDelayId = window.setTimeout(() => {
      speakDelayId = null;
      void speakKey(`explore.vehicles.items.${key}`, `${name}. ${fact}`, getLang());
    }, 420);
  };

  const render = () => {
    const mediaMode = getMediaMode();
    const cardsHtml = VEHICLES.map((vehicle) => {
      const label = t(`${vehicle.audioKey}.name`);
      return `
        <button
          type="button"
          class="vehicle-card ${vehicle.id === selectedKey ? 'selected' : ''}"
          data-vehicle="${vehicle.id}"
          aria-label="${label}"
        >
          <span class="vehicle-svg-wrap">${renderMediaVisualHtml({
            photoKey: vehicle.photoKey,
            alt: label,
            fallbackSvg: vehicle.svg,
            mode: mediaMode,
            variant: 'thumb',
          })}</span>
          <span class="vehicle-card-label">${label}</span>
        </button>`;
    }).join('');

    const activeVehicle = VEHICLES.find((v) => v.id === selectedKey) || VEHICLES[0];
    const selectedName = t(`${activeVehicle.audioKey}.name`);
    const selectedFact = t(`${activeVehicle.audioKey}.fact`);

    container.innerHTML = `
      <div class="encyclopedia-toolbar">
        <p style="margin:0; color:#475569; font-weight:700; font-size:1.1rem;">${t('explore.vehicles.hint')}</p>
        ${renderMediaToggleHtml(mediaMode)}
      </div>
      <div class="module-panel">
        <div class="vehicle-detail" aria-live="polite" style="margin-bottom:20px;">
          <div class="vehicle-detail-art">${renderMediaVisualHtml({
            photoKey: activeVehicle.photoKey,
            alt: selectedName,
            title: selectedName,
            fallbackSvg: activeVehicle.svg,
            mode: mediaMode,
            variant: 'hero',
            zoomable: mediaMode === 'photo',
          })}</div>
          <div>
            <h2 class="vehicle-detail-title">${selectedName}</h2>
            <p class="vehicle-detail-fact">${selectedFact}</p>
            <button type="button" id="btn-vehicle-listen" class="pill-btn accent-btn">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>
                <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
              </svg>
              <span>${t('common.listen')}</span>
            </button>
          </div>
        </div>
        <div class="vehicle-grid">${cardsHtml}</div>
      </div>
    `;

    attachMediaBehaviors(container, {
      onModeChange: () => render(),
      onSpeak: () => {
        playVehicleSound(selectedKey);
        announceVehicle(selectedKey);
      },
      getFallbackSvg: (photoKey) => {
        const match = VEHICLES.find((v) => v.photoKey === photoKey);
        return match ? match.svg : '';
      },
    });

    container.querySelectorAll('.vehicle-card[data-vehicle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-vehicle');
        if (!key || !VEHICLE_KEYS.includes(key)) {
          return;
        }
        selectedKey = key;
        playVehicleSound(key);
        render();
        const activeBtn = container.querySelector(`.vehicle-card[data-vehicle="${key}"]`);
        if (activeBtn) {
          activeBtn.classList.add('bounce-pop');
        }
        announceVehicle(key);
      });
    });

    container.querySelector('#btn-vehicle-listen')?.addEventListener('click', () => {
      playVehicleSound(selectedKey);
      announceVehicle(selectedKey);
    });
  };

  render();

  return () => {
    clearSpeakTimer();
    closePhotoLightbox();
    stopSpeech();
  };
}
