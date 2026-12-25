/**
 * Offline KidNet — Module C2 (PR #15 Wave 4): Montessori Color Mixing Lab (`color_lab.js`).
 *
 * 100% open-ended cause-and-effect experimentation (0 new photos, pure inline SVG
 * + CSS animated liquid waves, zero timers or penalties):
 * - 5 base paint jars: Red, Yellow, Blue, White, Black.
 * - Child adds 2 drops into the large transparent mixing bowl (by tap OR drag)
 *   -> smooth liquid mixing wave animation -> displays the clear visual recipe
 *   (`Червено + Жълто = Оранжево`) and speaks the mixed color name in BG/EN.
 * - Covers all primary & tint/shade combinations: Orange, Green, Purple, Pink,
 *   Light Blue, Gray, Brown, Light Yellow, Dark Red, Dark Blue, plus same-color
 *   preservation when 2 identical drops are added.
 * - Optional calm Challenge button ("Предизвикателство: Направи [цвят]") with
 *   zero timer and zero punishment; 3 successful mixes award a Sticker Album
 *   star via `awardActivityStar('color_lab', 1)`.
 */

import { getLang, t } from '../core/i18n.js';
import { speakKey, stopSpeech } from '../core/audio.js';
import { playTap, playSuccess, playCelebration } from '../core/sfx.js';
import { awardActivityStar } from '../core/state.js';

export const COLOR_LAB_CHALLENGES_PER_STAR = 3;

/** Five base paint jars available in the Montessori Color Lab. */
export const BASE_COLORS = Object.freeze([
  Object.freeze({
    id: 'red',
    hex: '#EF4444',
    stroke: '#991B1B',
    labelKey: 'create.colorLab.colors.red',
    audioKey: 'create.colorLab.colors.red',
  }),
  Object.freeze({
    id: 'yellow',
    hex: '#FACC15',
    stroke: '#A16207',
    labelKey: 'create.colorLab.colors.yellow',
    audioKey: 'create.colorLab.colors.yellow',
  }),
  Object.freeze({
    id: 'blue',
    hex: '#3B82F6',
    stroke: '#1E3A8A',
    labelKey: 'create.colorLab.colors.blue',
    audioKey: 'create.colorLab.colors.blue',
  }),
  Object.freeze({
    id: 'white',
    hex: '#F8FAFC',
    stroke: '#64748B',
    labelKey: 'create.colorLab.colors.white',
    audioKey: 'create.colorLab.colors.white',
  }),
  Object.freeze({
    id: 'black',
    hex: '#1E293B',
    stroke: '#0F172A',
    labelKey: 'create.colorLab.colors.black',
    audioKey: 'create.colorLab.colors.black',
  }),
]);

export const BASE_COLOR_IDS = Object.freeze(BASE_COLORS.map((c) => c.id));
const BASE_COLOR_SET = new Set(BASE_COLOR_IDS);
const BASE_COLOR_BY_ID = new Map(BASE_COLORS.map((c) => [c.id, c]));

/** Full catalog of all resulting mixed colors (including base colors). */
export const MIXED_COLORS = Object.freeze({
  red: Object.freeze({ id: 'red', hex: '#EF4444', stroke: '#991B1B', labelKey: 'create.colorLab.colors.red', audioKey: 'create.colorLab.colors.red' }),
  yellow: Object.freeze({ id: 'yellow', hex: '#FACC15', stroke: '#A16207', labelKey: 'create.colorLab.colors.yellow', audioKey: 'create.colorLab.colors.yellow' }),
  blue: Object.freeze({ id: 'blue', hex: '#3B82F6', stroke: '#1E3A8A', labelKey: 'create.colorLab.colors.blue', audioKey: 'create.colorLab.colors.blue' }),
  white: Object.freeze({ id: 'white', hex: '#F8FAFC', stroke: '#64748B', labelKey: 'create.colorLab.colors.white', audioKey: 'create.colorLab.colors.white' }),
  black: Object.freeze({ id: 'black', hex: '#1E293B', stroke: '#0F172A', labelKey: 'create.colorLab.colors.black', audioKey: 'create.colorLab.colors.black' }),
  orange: Object.freeze({ id: 'orange', hex: '#F97316', stroke: '#9A3412', labelKey: 'create.colorLab.colors.orange', audioKey: 'create.colorLab.colors.orange' }),
  green: Object.freeze({ id: 'green', hex: '#22C55E', stroke: '#166534', labelKey: 'create.colorLab.colors.green', audioKey: 'create.colorLab.colors.green' }),
  purple: Object.freeze({ id: 'purple', hex: '#A855F7', stroke: '#581C87', labelKey: 'create.colorLab.colors.purple', audioKey: 'create.colorLab.colors.purple' }),
  pink: Object.freeze({ id: 'pink', hex: '#F472B6', stroke: '#9D174D', labelKey: 'create.colorLab.colors.pink', audioKey: 'create.colorLab.colors.pink' }),
  lightBlue: Object.freeze({ id: 'lightBlue', hex: '#7DD3FC', stroke: '#0369A1', labelKey: 'create.colorLab.colors.lightBlue', audioKey: 'create.colorLab.colors.lightBlue' }),
  gray: Object.freeze({ id: 'gray', hex: '#94A3B8', stroke: '#334155', labelKey: 'create.colorLab.colors.gray', audioKey: 'create.colorLab.colors.gray' }),
  brown: Object.freeze({ id: 'brown', hex: '#92400E', stroke: '#451A03', labelKey: 'create.colorLab.colors.brown', audioKey: 'create.colorLab.colors.brown' }),
  lightYellow: Object.freeze({ id: 'lightYellow', hex: '#FEF08A', stroke: '#A16207', labelKey: 'create.colorLab.colors.lightYellow', audioKey: 'create.colorLab.colors.lightYellow' }),
  darkRed: Object.freeze({ id: 'darkRed', hex: '#991B1B', stroke: '#450A0A', labelKey: 'create.colorLab.colors.darkRed', audioKey: 'create.colorLab.colors.darkRed' }),
  darkBlue: Object.freeze({ id: 'darkBlue', hex: '#1E3A8A', stroke: '#0F172A', labelKey: 'create.colorLab.colors.darkBlue', audioKey: 'create.colorLab.colors.darkBlue' }),
});

/**
 * Canonical sorted-pair lookup table guaranteeing strict commutativity
 * (`mixColors(a, b) === mixColors(b, a)`).
 */
const MIX_TABLE = Object.freeze({
  'red+red': 'red',
  'yellow+yellow': 'yellow',
  'blue+blue': 'blue',
  'white+white': 'white',
  'black+black': 'black',
  'red+yellow': 'orange',
  'blue+yellow': 'green',
  'blue+red': 'purple',
  'red+white': 'pink',
  'blue+white': 'lightBlue',
  'black+white': 'gray',
  'black+yellow': 'brown',
  'white+yellow': 'lightYellow',
  'black+red': 'darkRed',
  'black+blue': 'darkBlue',
});

/** Curated calm challenge targets with their exact 2-drop recipes. */
export const COLOR_CHALLENGE_RECIPES = Object.freeze([
  Object.freeze({ targetId: 'orange', pair: Object.freeze(['red', 'yellow']) }),
  Object.freeze({ targetId: 'green', pair: Object.freeze(['blue', 'yellow']) }),
  Object.freeze({ targetId: 'purple', pair: Object.freeze(['red', 'blue']) }),
  Object.freeze({ targetId: 'pink', pair: Object.freeze(['red', 'white']) }),
  Object.freeze({ targetId: 'lightBlue', pair: Object.freeze(['blue', 'white']) }),
  Object.freeze({ targetId: 'gray', pair: Object.freeze(['white', 'black']) }),
  Object.freeze({ targetId: 'brown', pair: Object.freeze(['yellow', 'black']) }),
]);

/**
 * Return true if `colorId` is one of the 5 valid base paint colors.
 * @param {unknown} colorId
 * @returns {boolean}
 */
export function isValidBaseColor(colorId) {
  return typeof colorId === 'string' && BASE_COLOR_SET.has(colorId);
}

/**
 * Pure, deterministic, commutative 2-drop color mixing function.
 * Fails closed to `null` if either input is not a valid base color ID.
 *
 * @param {string} colorA
 * @param {string} colorB
 * @returns {typeof MIXED_COLORS[keyof typeof MIXED_COLORS] | null}
 */
export function mixColors(colorA, colorB) {
  if (!isValidBaseColor(colorA) || !isValidBaseColor(colorB)) {
    return null;
  }
  const canonicalKey = [colorA, colorB].sort().join('+');
  const resultId = MIX_TABLE[canonicalKey];
  return resultId ? MIXED_COLORS[resultId] || null : null;
}

/**
 * Check whether a mixed color result matches the active calm challenge target.
 * @param {{ id: string } | null} mixedResult
 * @param {string | null} targetColorId
 * @returns {boolean}
 */
export function checkColorChallenge(mixedResult, targetColorId) {
  return Boolean(
    mixedResult &&
      typeof mixedResult.id === 'string' &&
      typeof targetColorId === 'string' &&
      mixedResult.id === targetColorId,
  );
}

/** Render an inline SVG paint jar for one of the 5 base colors. */
function renderPaintJarSvg(color) {
  return `<svg viewBox="0 0 80 96" width="68" height="82" aria-hidden="true">
    <rect x="22" y="10" width="36" height="12" rx="4" fill="#CBD5E1" stroke="#475569" stroke-width="2.5"/>
    <path d="M18 28c0-4 4-6 8-6h28c4 0 8 2 8 6l4 48c0 6-5 12-12 12H26c-7 0-12-6-12-12z" fill="#FFFFFF" stroke="#475569" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M18 42h44l3 34c0 5-4 10-10 10H25c-6 0-10-5-10-10z" fill="${color.hex}" stroke="${color.stroke}" stroke-width="2"/>
    <path d="M24 38v36" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.45"/>
  </svg>`;
}

/** Render the large transparent glass mixing bowl with animated SVG liquid fill. */
function renderMixingBowlSvg({ fillHex, strokeHex, fillLevel, isMixing }) {
  // fillLevel: 0 (empty), 1 (half), 2 (full mixed)
  const liquidTopY = fillLevel === 2 ? 78 : fillLevel === 1 ? 116 : 168;
  const showLiquid = fillLevel > 0;
  return `<svg viewBox="0 0 280 200" width="260" height="186" class="color-lab-bowl-svg ${isMixing ? 'is-mixing' : ''}" aria-hidden="true">
    <defs>
      <clipPath id="kidnet-bowl-clip">
        <path d="M36 52h208c0 80-40 124-104 124S36 132 36 52z"/>
      </clipPath>
    </defs>
    <!-- Soft outer rim shadow -->
    <ellipse cx="140" cy="182" rx="76" ry="10" fill="#CBD5E1" opacity="0.45"/>
    <!-- Glass bowl interior -->
    <path d="M36 52h208c0 80-40 124-104 124S36 132 36 52z" fill="#F8FAFC" stroke="#94A3B8" stroke-width="4"/>
    ${
      showLiquid
        ? `<g clip-path="url(#kidnet-bowl-clip)">
            <rect x="24" y="${liquidTopY}" width="232" height="${190 - liquidTopY}" fill="${fillHex}" class="color-lab-liquid-rect"/>
            <path d="M24 ${liquidTopY} Q 82 ${liquidTopY - 14}, 140 ${liquidTopY} T 256 ${liquidTopY} V 192 H 24 Z" fill="${fillHex}" opacity="0.92" class="color-lab-wave"/>
            <circle cx="96" cy="${liquidTopY + 26}" r="7" fill="#FFFFFF" opacity="0.38" class="color-lab-bubble"/>
            <circle cx="176" cy="${liquidTopY + 34}" r="5" fill="#FFFFFF" opacity="0.32" class="color-lab-bubble"/>
            <circle cx="136" cy="${liquidTopY + 18}" r="4" fill="#FFFFFF" opacity="0.42" class="color-lab-bubble"/>
          </g>`
        : ''
    }
    <!-- Glass highlight & rim -->
    <path d="M54 74c4 44 20 74 44 86" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.65"/>
    <ellipse cx="140" cy="52" rx="104" ry="14" fill="rgba(255,255,255,0.55)" stroke="${showLiquid ? strokeHex : '#94A3B8'}" stroke-width="3.5"/>
  </svg>`;
}

/**
 * Mount the Montessori Color Mixing Lab inside `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountColorLab(container) {
  /** @type {string[]} */
  let drops = [];
  let mixedResult = null;
  let challengeActive = false;
  let challengeIdx = 0;
  let challengeHintVisible = false;
  let successfulMixCount = 0;
  let challengeJustWon = false;
  let isAnimatingMix = false;
  let mixAnimTimer = null;

  let dragGhostEl = null;
  let windowMoveHandler = null;
  let windowUpHandler = null;

  const clearMixTimer = () => {
    if (mixAnimTimer !== null) {
      clearTimeout(mixAnimTimer);
      mixAnimTimer = null;
    }
  };

  const cleanupDrag = () => {
    if (windowMoveHandler) {
      window.removeEventListener('pointermove', windowMoveHandler);
      windowMoveHandler = null;
    }
    if (windowUpHandler) {
      window.removeEventListener('pointerup', windowUpHandler);
      window.removeEventListener('pointercancel', windowUpHandler);
      windowUpHandler = null;
    }
    if (dragGhostEl) {
      dragGhostEl.remove();
      dragGhostEl = null;
    }
  };

  const getActiveChallenge = () =>
    COLOR_CHALLENGE_RECIPES[challengeIdx % COLOR_CHALLENGE_RECIPES.length];

  const rinseBowl = () => {
    clearMixTimer();
    drops = [];
    mixedResult = null;
    isAnimatingMix = false;
    challengeJustWon = false;
  };

  const addDrop = (colorId) => {
    if (!isValidBaseColor(colorId)) return;
    if (drops.length >= 2) {
      // Starting a fresh mix automatically rinses the bowl for effortless toddler play.
      rinseBowl();
    }

    drops.push(colorId);
    playTap();

    if (drops.length === 1) {
      mixedResult = null;
      render();
      return;
    }

    // Two drops in bowl -> mix deterministically!
    const result = mixColors(drops[0], drops[1]);
    mixedResult = result;
    isAnimatingMix = true;
    clearMixTimer();
    mixAnimTimer = window.setTimeout(() => {
      mixAnimTimer = null;
      isAnimatingMix = false;
    }, 650);

    if (result) {
      const challenge = getActiveChallenge();
      const matchedChallenge =
        challengeActive && checkColorChallenge(result, challenge.targetId);

      if (matchedChallenge) {
        challengeJustWon = true;
        challengeHintVisible = false;
        successfulMixCount += 1;
        playSuccess();
        if (successfulMixCount % COLOR_LAB_CHALLENGES_PER_STAR === 0) {
          playCelebration();
          awardActivityStar('color_lab', 1);
        }
      } else if (!challengeActive) {
        successfulMixCount += 1;
        playSuccess();
        if (successfulMixCount % COLOR_LAB_CHALLENGES_PER_STAR === 0) {
          playCelebration();
          awardActivityStar('color_lab', 1);
        }
      } else {
        // Gentle open-ended discovery even when it's not the challenge color (zero penalty!)
        playTap();
      }

      void speakKey(result.audioKey, t(result.labelKey), getLang());
    }

    render();
  };

  const render = () => {
    cleanupDrag();

    const firstColor = drops[0] ? BASE_COLOR_BY_ID.get(drops[0]) : null;
    const secondColor = drops[1] ? BASE_COLOR_BY_ID.get(drops[1]) : null;
    const activeBowlColor = mixedResult || firstColor;
    const fillLevel = drops.length;

    const challenge = getActiveChallenge();
    const targetColorMeta = MIXED_COLORS[challenge.targetId];
    const hintColorA = BASE_COLOR_BY_ID.get(challenge.pair[0]);
    const hintColorB = BASE_COLOR_BY_ID.get(challenge.pair[1]);

    const challengeBarHtml = challengeActive
      ? `
        <div class="color-lab-challenge-card ${challengeJustWon ? 'is-won' : ''}">
          <div class="color-lab-challenge-main">
            <span class="color-lab-target-dot" style="background:${targetColorMeta.hex}; border-color:${targetColorMeta.stroke};" aria-hidden="true"></span>
            <span class="color-lab-challenge-text">
              ${
                challengeJustWon
                  ? `🌟 ${t('create.colorLab.challengeWon', { color: t(targetColorMeta.labelKey) })}`
                  : t('create.colorLab.challengeTarget', { color: t(targetColorMeta.labelKey) })
              }
            </span>
          </div>
          <div class="tool-group">
            ${
              challengeJustWon
                ? `<button type="button" id="btn-color-next-challenge" class="pill-btn primary-btn">${t('create.colorLab.nextChallengeBtn')}</button>`
                : `<button type="button" id="btn-color-hint" class="pill-btn secondary-btn">💡 ${t('create.colorLab.hintBtn')}</button>`
            }
          </div>
          ${
            challengeHintVisible && hintColorA && hintColorB
              ? `<p class="color-lab-hint-line">
                  <span class="color-lab-mini-dot" style="background:${hintColorA.hex};"></span>
                  ${t(hintColorA.labelKey)} +
                  <span class="color-lab-mini-dot" style="background:${hintColorB.hex};"></span>
                  ${t(hintColorB.labelKey)}
                </p>`
              : ''
          }
        </div>`
      : '';

    const recipeHtml =
      mixedResult && firstColor && secondColor
        ? `
          <div class="color-lab-recipe bounce-pop" aria-live="polite">
            <span class="color-lab-chip">
              <span class="color-lab-mini-dot" style="background:${firstColor.hex}; border-color:${firstColor.stroke};"></span>
              ${t(firstColor.labelKey)}
            </span>
            <span class="color-lab-op">+</span>
            <span class="color-lab-chip">
              <span class="color-lab-mini-dot" style="background:${secondColor.hex}; border-color:${secondColor.stroke};"></span>
              ${t(secondColor.labelKey)}
            </span>
            <span class="color-lab-op">=</span>
            <span class="color-lab-chip color-lab-chip-result" style="border-color:${mixedResult.stroke};">
              <span class="color-lab-mini-dot" style="background:${mixedResult.hex}; border-color:${mixedResult.stroke};"></span>
              <strong>${t(mixedResult.labelKey)}</strong>
            </span>
          </div>`
        : firstColor
          ? `<div class="color-lab-recipe" aria-live="polite">
              <span class="color-lab-chip">
                <span class="color-lab-mini-dot" style="background:${firstColor.hex}; border-color:${firstColor.stroke};"></span>
                ${t(firstColor.labelKey)}
              </span>
              <span class="color-lab-op">+</span>
              <span class="color-lab-chip color-lab-chip-placeholder">?</span>
            </div>`
          : `<p class="activity-hint" style="margin:0;">${t('create.colorLab.emptyBowlHint')}</p>`;

    const jarsHtml = BASE_COLORS.map(
      (color) => `
        <button
          type="button"
          class="color-jar-btn"
          data-color-jar="${color.id}"
          aria-label="${t(color.labelKey)}"
        >
          ${renderPaintJarSvg(color)}
          <span class="color-jar-label">${t(color.labelKey)}</span>
        </button>`,
    ).join('');

    container.innerHTML = `
      <div class="color-lab-panel">
        <div class="logic-mode-header">
          <div class="tool-group">
            <button
              type="button"
              id="btn-color-toggle-challenge"
              class="pill-btn ${challengeActive ? 'primary-btn' : 'accent-btn'}"
              aria-pressed="${challengeActive ? 'true' : 'false'}"
            >
              🎨 ${t('create.colorLab.challengeBtn')}
            </button>
            <button type="button" id="btn-color-rinse" class="pill-btn secondary-btn" ${drops.length === 0 ? 'disabled' : ''}>
              💧 ${t('create.colorLab.rinseBtn')}
            </button>
          </div>
          <button type="button" id="btn-color-listen" class="pill-btn accent-btn">🔊 ${t('common.listen')}</button>
        </div>

        ${challengeBarHtml}

        <div class="color-lab-stage">
          <div id="color-lab-bowl-zone" class="color-lab-bowl-zone">
            ${renderMixingBowlSvg({
              fillHex: activeBowlColor ? activeBowlColor.hex : '#F8FAFC',
              strokeHex: activeBowlColor ? activeBowlColor.stroke : '#94A3B8',
              fillLevel,
              isMixing: isAnimatingMix,
            })}
          </div>
          <div class="color-lab-recipe-wrap">${recipeHtml}</div>
        </div>

        <div class="color-jars-row" role="group" aria-label="${t('create.colorLab.jarsLabel')}">
          ${jarsHtml}
        </div>
      </div>
    `;

    container.querySelector('#btn-color-toggle-challenge')?.addEventListener('click', () => {
      playTap();
      challengeActive = !challengeActive;
      challengeHintVisible = false;
      challengeJustWon = false;
      rinseBowl();
      render();
    });

    container.querySelector('#btn-color-next-challenge')?.addEventListener('click', () => {
      playTap();
      challengeIdx = (challengeIdx + 1) % COLOR_CHALLENGE_RECIPES.length;
      challengeHintVisible = false;
      rinseBowl();
      render();
    });

    container.querySelector('#btn-color-hint')?.addEventListener('click', () => {
      playTap();
      challengeHintVisible = !challengeHintVisible;
      render();
    });

    container.querySelector('#btn-color-rinse')?.addEventListener('click', () => {
      playTap();
      rinseBowl();
      render();
    });

    container.querySelector('#btn-color-listen')?.addEventListener('click', () => {
      playTap();
      if (mixedResult) {
        void speakKey(mixedResult.audioKey, t(mixedResult.labelKey), getLang());
      } else {
        void speakKey('create.colorLab.prompt', t('create.colorLab.prompt'), getLang());
      }
    });

    // Support both 1-tap AND drag-a-drop onto the mixing bowl!
    const bowlZone = container.querySelector('#color-lab-bowl-zone');
    container.querySelectorAll('.color-jar-btn[data-color-jar]').forEach((jarBtn) => {
      jarBtn.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        const colorId = jarBtn.getAttribute('data-color-jar');
        const colorMeta = colorId ? BASE_COLOR_BY_ID.get(colorId) : null;
        if (!colorMeta) return;

        const startX = event.clientX;
        const startY = event.clientY;
        let dragged = false;

        cleanupDrag();

        windowMoveHandler = (moveEvt) => {
          const dist = Math.hypot(moveEvt.clientX - startX, moveEvt.clientY - startY);
          if (!dragged && dist > 10) {
            dragged = true;
            dragGhostEl = document.createElement('div');
            dragGhostEl.className = 'color-drop-ghost';
            dragGhostEl.style.background = colorMeta.hex;
            dragGhostEl.style.borderColor = colorMeta.stroke;
            document.body.appendChild(dragGhostEl);
          }
          if (dragged && dragGhostEl) {
            moveEvt.preventDefault();
            dragGhostEl.style.left = `${moveEvt.clientX}px`;
            dragGhostEl.style.top = `${moveEvt.clientY}px`;
          }
        };

        windowUpHandler = (upEvt) => {
          const wasDragged = dragged;
          cleanupDrag();
          if (!wasDragged) {
            addDrop(colorId);
            return;
          }
          if (bowlZone) {
            const rect = bowlZone.getBoundingClientRect();
            const insideBowl =
              upEvt.clientX >= rect.left - 24 &&
              upEvt.clientX <= rect.right + 24 &&
              upEvt.clientY >= rect.top - 24 &&
              upEvt.clientY <= rect.bottom + 24;
            if (insideBowl) {
              addDrop(colorId);
            }
          }
        };

        window.addEventListener('pointermove', windowMoveHandler, { passive: false });
        window.addEventListener('pointerup', windowUpHandler);
        window.addEventListener('pointercancel', windowUpHandler);
      });
    });
  };

  render();
  void speakKey('create.colorLab.prompt', t('create.colorLab.prompt'), getLang());

  return () => {
    clearMixTimer();
    cleanupDrag();
    stopSpeech();
  };
}
