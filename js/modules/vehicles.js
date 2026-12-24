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

export { VEHICLE_KEYS };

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
    const cardsHtml = VEHICLE_KEYS.map(
      (key) => `
        <button
          type="button"
          class="vehicle-card ${key === selectedKey ? 'selected' : ''}"
          data-vehicle="${key}"
          aria-label="${t(`explore.vehicles.items.${key}.name`)}"
        >
          <span class="vehicle-svg-wrap">${VEHICLE_SVGS[key]}</span>
          <span class="vehicle-card-label">${t(`explore.vehicles.items.${key}.name`)}</span>
        </button>`,
    ).join('');

    const selectedName = t(`explore.vehicles.items.${selectedKey}.name`);
    const selectedFact = t(`explore.vehicles.items.${selectedKey}.fact`);

    container.innerHTML = `
      <div style="text-align:center; margin-bottom:14px;">
        <p style="margin:0; color:#475569; font-weight:700; font-size:1.1rem;">${t('explore.vehicles.hint')}</p>
      </div>
      <div class="module-panel">
        <div class="vehicle-grid">${cardsHtml}</div>
        <div class="vehicle-detail" aria-live="polite">
          <div class="vehicle-detail-art">${VEHICLE_SVGS[selectedKey]}</div>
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
      </div>
    `;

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
    stopSpeech();
  };
}
