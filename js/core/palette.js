/**
 * Offline KidNet — Canonical Shared 16-Color Drawing, Coloring & Tracing Palette.
 *
 * Centralizes the 16 kid-friendly colors used across Tap-to-Color (`coloring.js`),
 * Free Sketchpad (`create.js`), and Stylus Tracing Studio (`tracing.js`).
 *
 * Guarantees:
 * - Every swatch carries a stable `id`, uppercase `#RRGGBB` `hex`, localized
 *   Bulgarian (`bg`) and English (`en`) names, `tracingAllowed` flag (excluding
 *   white and low-contrast pastels against Tracing Studio's `#FFFDF7` paper),
 *   and `needsBorder` flag (`true` for `#FFFFFF`).
 * - Fail-closed hex resolution and legacy artwork fill sanitization so unknown
 *   or corrupted values safely fall back to valid defaults.
 */

const HEX6_ANY_CASE_RE = /^#[0-9A-Fa-f]{6}$/;

/**
 * Canonical 16-color palette ordered for intuitive 2x8 tablet swatch grids.
 * @type {ReadonlyArray<Readonly<{
 *   id: string,
 *   hex: string,
 *   bg: string,
 *   en: string,
 *   tracingAllowed: boolean,
 *   needsBorder: boolean
 * }>>}
 */
export const SHARED_COLOR_PALETTE = Object.freeze([
  Object.freeze({
    id: 'red',
    hex: '#E53935',
    bg: 'Червено',
    en: 'Red',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'orange',
    hex: '#FB8C00',
    bg: 'Оранжево',
    en: 'Orange',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'yellow',
    hex: '#FDD835',
    bg: 'Жълто',
    en: 'Yellow',
    tracingAllowed: false,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'light_green',
    hex: '#7CB342',
    bg: 'Светлозелено',
    en: 'Light Green',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'dark_green',
    hex: '#2E7D32',
    bg: 'Тъмнозелено',
    en: 'Dark Green',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'teal',
    hex: '#00ACC1',
    bg: 'Тюркоаз',
    en: 'Teal',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'sky_blue',
    hex: '#29B6F6',
    bg: 'Светлосиньо',
    en: 'Sky Blue',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'blue',
    hex: '#1565C0',
    bg: 'Тъмносиньо',
    en: 'Blue',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'purple',
    hex: '#8E24AA',
    bg: 'Лилаво',
    en: 'Purple',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'pink',
    hex: '#EC407A',
    bg: 'Розово',
    en: 'Pink',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'peach',
    hex: '#FFCC99',
    bg: 'Прасковено',
    en: 'Peach',
    tracingAllowed: false,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'light_brown',
    hex: '#C68642',
    bg: 'Светлокафяво',
    en: 'Light Brown',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'brown',
    hex: '#6D4C41',
    bg: 'Кафяво',
    en: 'Brown',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'gray',
    hex: '#757575',
    bg: 'Сиво',
    en: 'Gray',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'black',
    hex: '#212121',
    bg: 'Черно',
    en: 'Black',
    tracingAllowed: true,
    needsBorder: false,
  }),
  Object.freeze({
    id: 'white',
    hex: '#FFFFFF',
    bg: 'Бяло',
    en: 'White',
    tracingAllowed: false,
    needsBorder: true,
  }),
]);

/** High-contrast 13-color subset approved for Stylus & Finger Tracing Studio. */
export const TRACING_COLOR_PALETTE = Object.freeze(
  SHARED_COLOR_PALETTE.filter((entry) => entry.tracingAllowed === true),
);

/** Ergonomic alias for the canonical 16-color shared palette. */
export const COLOR_PALETTE = SHARED_COLOR_PALETTE;

/**
 * Canonical metadata for the Magic Rainbow Brush (`#btn-rainbow` in Free Sketchpad)
 * used for localized labels and bilingual offline TTS narration.
 */
export const RAINBOW_COLOR_ENTRY = Object.freeze({
  id: 'rainbow',
  bg: 'Дъга',
  en: 'Rainbow',
  audioKey: 'create.palette.colors.rainbow',
});

/**
 * Mapping from canonical color ID (all 16 palette colors + `'rainbow'`) to its
 * offline neural TTS manifest clip ID. Reuses existing Color Lab clips where
 * BG/EN text matches identically so zero duplicate MP3 assets are created.
 * @type {Readonly<Record<string, string>>}
 */
export const PALETTE_COLOR_AUDIO_KEYS = Object.freeze({
  red: 'create.colorLab.colors.red',
  orange: 'create.colorLab.colors.orange',
  yellow: 'create.colorLab.colors.yellow',
  light_green: 'create.palette.colors.light_green',
  dark_green: 'create.palette.colors.dark_green',
  teal: 'create.palette.colors.teal',
  sky_blue: 'create.palette.colors.sky_blue',
  blue: 'create.palette.colors.blue',
  purple: 'create.colorLab.colors.purple',
  pink: 'create.colorLab.colors.pink',
  peach: 'create.palette.colors.peach',
  light_brown: 'create.palette.colors.light_brown',
  brown: 'create.colorLab.colors.brown',
  gray: 'create.colorLab.colors.gray',
  black: 'create.colorLab.colors.black',
  white: 'create.colorLab.colors.white',
  rainbow: 'create.palette.colors.rainbow',
});

/** Ordered uppercase `#RRGGBB` hex list for full 16-color activities. */
export const SHARED_PALETTE_HEXES = Object.freeze(
  SHARED_COLOR_PALETTE.map((entry) => entry.hex),
);

/** Ordered uppercase `#RRGGBB` hex list for 13-color Tracing Studio. */
export const TRACING_PALETTE_HEXES = Object.freeze(
  TRACING_COLOR_PALETTE.map((entry) => entry.hex),
);

const PALETTE_BY_HEX = new Map(SHARED_COLOR_PALETTE.map((entry) => [entry.hex, entry]));
const PALETTE_BY_ID = new Map(SHARED_COLOR_PALETTE.map((entry) => [entry.id, entry]));
const SHARED_HEX_SET = new Set(SHARED_PALETTE_HEXES);
const TRACING_HEX_SET = new Set(TRACING_PALETTE_HEXES);
const ALLOWED_DATA_ATTR_RE = /^data-[a-z][a-z0-9-]*$/;

/**
 * Return true when `value` is a syntactically valid 6-digit `#RRGGBB` hex color.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidHexColor(value) {
  return typeof value === 'string' && HEX6_ANY_CASE_RE.test(value.trim());
}

/**
 * Normalize a 6-digit hex color string to trimmed uppercase `#RRGGBB`, or `null` if invalid.
 * @param {unknown} value
 * @returns {string | null}
 */
export function normalizeHexColor(value) {
  if (!isValidHexColor(value)) {
    return null;
  }
  return value.trim().toUpperCase();
}

/**
 * Look up a canonical palette entry by its hex code (case-insensitive).
 * @param {unknown} hex
 * @returns {object | null}
 */
export function getPaletteEntryByHex(hex) {
  const normalized = normalizeHexColor(hex);
  if (!normalized) {
    return null;
  }
  return PALETTE_BY_HEX.get(normalized) || null;
}

/**
 * Look up a canonical palette entry (or `'rainbow'`) by its stable ID.
 * @param {unknown} id
 * @returns {object | null}
 */
export function getPaletteEntryById(id) {
  if (typeof id !== 'string') {
    return null;
  }
  const trimmed = id.trim();
  if (trimmed === RAINBOW_COLOR_ENTRY.id) {
    return RAINBOW_COLOR_ENTRY;
  }
  return PALETTE_BY_ID.get(trimmed) || null;
}

/**
 * Resolve the offline neural TTS clip ID and localized label for any canonical
 * palette color (by hex, ID, `'rainbow'`, or entry object). Fails closed to
 * `null` on unknown or malformed values.
 * @param {{ id?: string, hex?: string, bg?: string, en?: string } | string} entryOrHexOrId
 * @param {string} [lang='bg']
 * @returns {{ id: string, audioKey: string, label: string } | null}
 */
export function getColorAudioSpec(entryOrHexOrId, lang = 'bg') {
  let entry = null;
  if (typeof entryOrHexOrId === 'string') {
    entry = getPaletteEntryById(entryOrHexOrId) || getPaletteEntryByHex(entryOrHexOrId);
  } else if (entryOrHexOrId && typeof entryOrHexOrId === 'object') {
    entry =
      (typeof entryOrHexOrId.id === 'string' && getPaletteEntryById(entryOrHexOrId.id)) ||
      (typeof entryOrHexOrId.hex === 'string' && getPaletteEntryByHex(entryOrHexOrId.hex)) ||
      null;
  }
  if (!entry) {
    return null;
  }
  const audioKey = PALETTE_COLOR_AUDIO_KEYS[entry.id];
  if (typeof audioKey !== 'string' || !audioKey) {
    return null;
  }
  const label = lang === 'en' ? entry.en : entry.bg;
  return { id: entry.id, audioKey, label };
}

/**
 * Return the localized accessible color name (`bg` or `en`) for a palette entry or hex string.
 * @param {{ bg?: string, en?: string, hex?: string } | string} entryOrHex
 * @param {string} [lang='bg']
 * @returns {string}
 */
export function getColorSwatchLabel(entryOrHex, lang = 'bg') {
  const entry =
    typeof entryOrHex === 'string'
      ? getPaletteEntryByHex(entryOrHex)
      : entryOrHex && typeof entryOrHex === 'object'
        ? entryOrHex
        : null;

  if (entry) {
    return lang === 'en' ? entry.en : entry.bg;
  }
  const normalized = typeof entryOrHex === 'string' ? normalizeHexColor(entryOrHex) : null;
  return normalized || '';
}

/**
 * Fail-closed resolver for an active swatch selection or persisted color preference.
 * Unknown, corrupted, or disallowed values fall back cleanly to a valid member of
 * the target palette (`SHARED_COLOR_PALETTE` or `TRACING_COLOR_PALETTE`).
 *
 * @param {unknown} value
 * @param {{ tracingOnly?: boolean, fallbackHex?: string }} [options]
 * @returns {string}
 */
export function resolveSafePaletteHex(value, options = {}) {
  const tracingOnly = Boolean(options.tracingOnly);
  const allowedSet = tracingOnly ? TRACING_HEX_SET : SHARED_HEX_SET;
  const defaultList = tracingOnly ? TRACING_PALETTE_HEXES : SHARED_PALETTE_HEXES;

  const normFallback = normalizeHexColor(options.fallbackHex);
  const safeDefault = normFallback && allowedSet.has(normFallback) ? normFallback : defaultList[0];

  const normalized = normalizeHexColor(value);
  if (normalized && allowedSet.has(normalized)) {
    return normalized;
  }
  return safeDefault;
}

/**
 * Sanitize a persisted/legacy region-fill hex value for saved coloring state.
 * Preserves any valid `#RRGGBB` hex string (including legacy palette colors and
 * `#FFFFFF`) while failing closed to `fallbackHex` on malformed or corrupted values.
 *
 * @param {unknown} value
 * @param {string} [fallbackHex='#FFFFFF']
 * @returns {string}
 */
export function sanitizeSavedFillHex(value, fallbackHex = '#FFFFFF') {
  const safeFallback = normalizeHexColor(fallbackHex) || '#FFFFFF';
  const normalized = normalizeHexColor(value);
  return normalized || safeFallback;
}

/** Escape HTML attribute text cleanly. */
function escapeHtmlAttr(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Render accessible swatch `<button>` HTML for a palette list (`16` or `13` items).
 * Includes localized `aria-label`, `aria-pressed`, `title`, and `.swatch-white` border hook.
 *
 * @param {ReadonlyArray<{ id: string, hex: string, bg: string, en: string, needsBorder: boolean }>} palette
 * @param {{
 *   selectedHex?: string,
 *   isToolActive?: boolean,
 *   dataAttr?: string,
 *   lang?: string
 * }} [options]
 * @returns {string}
 */
export function renderPaletteSwatchesHtml(palette, options = {}) {
  const dataAttr =
    typeof options.dataAttr === 'string' && ALLOWED_DATA_ATTR_RE.test(options.dataAttr)
      ? options.dataAttr
      : 'data-color';
  const lang = options.lang === 'en' ? 'en' : 'bg';
  const isToolActive = options.isToolActive !== false;
  const normalizedSelected = normalizeHexColor(options.selectedHex);

  return palette
    .map((entry) => {
      const isActive = isToolActive && normalizedSelected === entry.hex;
      const classes = [
        'color-swatch',
        isActive ? 'active' : '',
        entry.needsBorder ? 'swatch-white' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const label = escapeHtmlAttr(getColorSwatchLabel(entry, lang));
      return `
        <button
          type="button"
          class="${classes}"
          ${dataAttr}="${entry.hex}"
          data-color-id="${escapeHtmlAttr(entry.id)}"
          style="background-color:${entry.hex};"
          aria-label="${label}"
          aria-pressed="${isActive ? 'true' : 'false'}"
          title="${label}"
        ></button>`;
    })
    .join('');
}

/**
 * Synchronize `.active` class and `aria-pressed` attribute across live swatch buttons in `rootEl`.
 *
 * @param {ParentNode | null | undefined} rootEl
 * @param {string} dataAttr
 * @param {string} selectedHex
 * @param {boolean} [isToolActive=true]
 */
export function syncPaletteSwatchSelection(rootEl, dataAttr, selectedHex, isToolActive = true) {
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') {
    return;
  }
  if (typeof dataAttr !== 'string' || !ALLOWED_DATA_ATTR_RE.test(dataAttr)) {
    return;
  }
  const normalizedSelected = normalizeHexColor(selectedHex);
  rootEl.querySelectorAll(`.color-swatch[${dataAttr}]`).forEach((swatch) => {
    const swatchHex = normalizeHexColor(swatch.getAttribute(dataAttr));
    const active = Boolean(isToolActive) && swatchHex !== null && swatchHex === normalizedSelected;
    swatch.classList.toggle('active', active);
    swatch.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}
