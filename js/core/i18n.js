/**
 * Offline KidNet — Localization (i18n) Module.
 *
 * Loads Bulgarian (default) and English dictionaries from local ES module data
 * mirrors (`bg.js`/`en.js`, generated from the canonical `bg.json`/`en.json`
 * files). This obeys the strict `connect-src 'none'` Content Security Policy
 * across all browsers — Blink blocks JSON module imports (`with { type: 'json' }`)
 * under `connect-src`, whereas JS module imports load under `script-src 'self'`.
 */

import bgDict from '../i18n/bg.js';
import enDict from '../i18n/en.js';

const DICTIONARIES = {
  bg: bgDict,
  en: enDict,
};

const SUPPORTED_LANGS = ['bg', 'en'];
let activeLang = 'bg';

/**
 * Validate that a dictionary is a non-null plain object.
 * @param {unknown} value
 * @returns {boolean}
 */
function isValidDictionary(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Resolve a dot-delimited key path inside a dictionary object.
 * @param {object} dict
 * @param {string} key
 * @returns {unknown}
 */
function lookupPath(dict, key) {
  const segments = key.split('.');
  let current = dict;
  for (const segment of segments) {
    if (
      typeof current !== 'object' ||
      current === null ||
      !Object.prototype.hasOwnProperty.call(current, segment)
    ) {
      return undefined;
    }
    current = current[segment];
  }
  return current;
}

/**
 * Initialize i18n dictionaries and select the starting language.
 * Fails closed to Bulgarian (`bg`) if an unsupported language code is passed.
 * @param {string} initialLang
 */
export function initI18n(initialLang) {
  for (const lang of SUPPORTED_LANGS) {
    if (!isValidDictionary(DICTIONARIES[lang])) {
      console.error(`[KidNet i18n] Invalid dictionary loaded for language "${lang}".`);
    }
  }
  setLang(initialLang);
}

/**
 * Change the active UI language and update `<html lang="...">`.
 * @param {string} lang
 * @returns {string} The validated active language code.
 */
export function setLang(lang) {
  if (SUPPORTED_LANGS.includes(lang)) {
    activeLang = lang;
  } else {
    console.warn(`[KidNet i18n] Unsupported language "${String(lang)}"; falling back to "bg".`);
    activeLang = 'bg';
  }
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = activeLang;
  }
  return activeLang;
}

/**
 * Return the active language code (`'bg'` or `'en'`).
 * @returns {string}
 */
export function getLang() {
  return activeLang;
}

/**
 * Retrieve any raw value (string, array, or object) from the active dictionary,
 * falling back to Bulgarian and finally to `undefined`.
 * @param {string} key
 * @returns {unknown}
 */
export function getRaw(key) {
  if (typeof key !== 'string' || key.length === 0) {
    return undefined;
  }
  const value = lookupPath(DICTIONARIES[activeLang], key);
  if (value !== undefined) {
    return value;
  }
  if (activeLang !== 'bg') {
    return lookupPath(DICTIONARIES.bg, key);
  }
  return undefined;
}

/**
 * Translate a dot-delimited key into a localized string, substituting `{param}` tokens.
 * @param {string} key
 * @param {Record<string, string | number>} [params]
 * @returns {string}
 */
export function t(key, params) {
  const value = getRaw(key);
  if (typeof value !== 'string') {
    console.warn(`[KidNet i18n] Missing string key "${key}" for language "${activeLang}".`);
    return key;
  }
  if (!params) {
    return value;
  }
  return value.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => {
    if (Object.prototype.hasOwnProperty.call(params, name)) {
      return String(params[name]);
    }
    return match;
  });
}

/**
 * Apply translations to every `[data-i18n]` element under `rootEl`.
 * @param {ParentNode} [rootEl=document]
 */
export function applyTranslations(rootEl = document) {
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') {
    return;
  }
  const nodes = rootEl.querySelectorAll('[data-i18n]');
  for (const node of nodes) {
    const key = node.getAttribute('data-i18n');
    if (key) {
      node.textContent = t(key);
    }
  }
  const homeBtn = document.getElementById('btn-home');
  if (homeBtn) {
    homeBtn.setAttribute('aria-label', t('nav.home'));
  }
  const parentsBtn = document.getElementById('btn-parents-trigger');
  if (parentsBtn) {
    parentsBtn.setAttribute('aria-label', t('nav.parents'));
  }
  const lockParentsBtn = document.getElementById('btn-lock-parents-trigger');
  if (lockParentsBtn) {
    lockParentsBtn.setAttribute('aria-label', t('break.parentPinBtn'));
  }
}
