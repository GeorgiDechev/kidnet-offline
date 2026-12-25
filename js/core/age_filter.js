/**
 * Offline KidNet — Parental Age Filter Engine (PR #12, Module A).
 *
 * Provides a clean, declarative age-band configuration (`MODULE_AGE_BANDS`)
 * supporting three caregiver-controlled profiles behind the SHA-256 PIN:
 *   - `'all'`  : All modules & subtabs visible (default for full backward compatibility).
 *   - `'3-4'`  : Early Explorers (ages 3–4) — hides complex reading, arithmetic,
 *                pattern-logic, and 1–20 connect-the-dots modules so toddlers see
 *                calm, age-appropriate activities and matching Daily Missions.
 *   - `'5-6'`  : Preschoolers (ages 5–6) — shows all modules and highlights
 *                preschool-recommended challenges (Word Builder, Visual Math,
 *                Logic Patterns, Connect-the-Dots 1–20, Deep Space).
 *
 * Strictly pure & fail-closed: unknown or tampered profile values always fall
 * back safely to `'all'` with a structured warning.
 */

export const AGE_PROFILES = Object.freeze(['all', '3-4', '5-6']);
export const DEFAULT_AGE_PROFILE = 'all';

const AGE_PROFILE_SET = new Set(AGE_PROFILES);

/**
 * Declarative map of every module subtab and reward activity to its allowed
 * and recommended preschool age bands.
 *
 * Keys are structured as `route.subtab` (plus `activityId` cross-reference
 * where the subtab awards Daily Mission / Sticker Album stars).
 */
export const MODULE_AGE_BANDS = Object.freeze({
  // ---- Explore (Космос) ----
  'explore.space': Object.freeze({
    route: 'explore',
    subtab: 'space',
    activityId: null,
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'explore.deepSpace': Object.freeze({
    route: 'explore',
    subtab: 'deepSpace',
    activityId: 'space_quiz',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['5-6']),
  }),
  'explore.vehicles': Object.freeze({
    route: 'explore',
    subtab: 'vehicles',
    activityId: null,
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4']),
  }),
  'explore.dinosaurs': Object.freeze({
    route: 'explore',
    subtab: 'dinosaurs',
    activityId: 'dinosaurs',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'explore.bedtimeStories': Object.freeze({
    route: 'explore',
    subtab: 'bedtimeStories',
    activityId: 'bedtime_stories',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),

  // ---- Learn (Открития) ----
  'learn.discovery': Object.freeze({
    route: 'learn',
    subtab: 'discovery',
    activityId: 'discovery_quiz',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'learn.animalKingdom': Object.freeze({
    route: 'learn',
    subtab: 'animalKingdom',
    activityId: 'animal_quiz',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'learn.professions': Object.freeze({
    route: 'learn',
    subtab: 'professions',
    activityId: 'professions',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'learn.alphabet': Object.freeze({
    route: 'learn',
    subtab: 'alphabet',
    activityId: null,
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'learn.phonicsSyllables': Object.freeze({
    route: 'learn',
    subtab: 'phonicsSyllables',
    activityId: 'phonics_syllables',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['5-6']),
  }),
  'learn.wordBuilder': Object.freeze({
    route: 'learn',
    subtab: 'wordBuilder',
    activityId: 'word_builder',
    bands: Object.freeze(['5-6']),
    recommendedFor: Object.freeze(['5-6']),
  }),
  'learn.counting': Object.freeze({
    route: 'learn',
    subtab: 'counting',
    activityId: null,
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4']),
  }),
  'learn.visualMath': Object.freeze({
    route: 'learn',
    subtab: 'visualMath',
    activityId: 'visual_math',
    bands: Object.freeze(['5-6']),
    recommendedFor: Object.freeze(['5-6']),
  }),
  'learn.numberMatch': Object.freeze({
    route: 'learn',
    subtab: 'numberMatch',
    activityId: 'number_match',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'learn.sizeOrder': Object.freeze({
    route: 'learn',
    subtab: 'sizeOrder',
    activityId: 'size_order',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4']),
  }),

  // ---- Play (Игри) ----
  'play.memory': Object.freeze({
    route: 'play',
    subtab: 'memory',
    activityId: 'memory',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'play.patterns': Object.freeze({
    route: 'play',
    subtab: 'patterns',
    activityId: 'logic_patterns',
    bands: Object.freeze(['5-6']),
    recommendedFor: Object.freeze(['5-6']),
  }),
  'play.puzzles': Object.freeze({
    route: 'play',
    subtab: 'puzzles',
    activityId: 'puzzles',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'play.seasonsDressup': Object.freeze({
    route: 'play',
    subtab: 'seasonsDressup',
    activityId: 'seasons_dressup',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'play.shadow': Object.freeze({
    route: 'play',
    subtab: 'shadow',
    activityId: 'shadow_match',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4']),
  }),
  'play.sorting': Object.freeze({
    route: 'play',
    subtab: 'sorting',
    activityId: 'sorting',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4']),
  }),
  'play.maze': Object.freeze({
    route: 'play',
    subtab: 'maze',
    activityId: 'maze',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'play.tangram': Object.freeze({
    route: 'play',
    subtab: 'tangram',
    activityId: 'tangram',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'play.robotCoder': Object.freeze({
    route: 'play',
    subtab: 'robotCoder',
    activityId: 'robot_coder',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['5-6']),
  }),

  // ---- Create (Ателие) ----
  'create.sketch': Object.freeze({
    route: 'create',
    subtab: 'sketch',
    activityId: null,
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'create.tracing': Object.freeze({
    route: 'create',
    subtab: 'tracing',
    activityId: 'tracing',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'create.connectDots': Object.freeze({
    route: 'create',
    subtab: 'connectDots',
    activityId: 'connect_dots',
    bands: Object.freeze(['5-6']),
    recommendedFor: Object.freeze(['5-6']),
  }),
  'create.musicStudio': Object.freeze({
    route: 'create',
    subtab: 'musicStudio',
    activityId: 'music_studio',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'create.coloring': Object.freeze({
    route: 'create',
    subtab: 'coloring',
    activityId: null,
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4']),
  }),
  'create.stickerSandbox': Object.freeze({
    route: 'create',
    subtab: 'stickerSandbox',
    activityId: 'sticker_sandbox',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
  'create.colorLab': Object.freeze({
    route: 'create',
    subtab: 'colorLab',
    activityId: 'color_lab',
    bands: Object.freeze(['3-4', '5-6']),
    recommendedFor: Object.freeze(['3-4', '5-6']),
  }),
});

/** Reverse lookup from canonical Daily Mission / stats `activityId` -> band rule. */
const ACTIVITY_BAND_MAP = new Map();
for (const entry of Object.values(MODULE_AGE_BANDS)) {
  if (entry.activityId) {
    ACTIVITY_BAND_MAP.set(entry.activityId, entry);
  }
}

/**
 * Return true if `profile` is one of the valid caregiver age profiles (`'all'`, `'3-4'`, `'5-6'`).
 * @param {unknown} profile
 * @returns {boolean}
 */
export function isValidAgeProfile(profile) {
  return typeof profile === 'string' && AGE_PROFILE_SET.has(profile);
}

/**
 * Strictly normalize an untrusted age profile value fail-closed to `'all'`.
 * Logs a warning when a non-undefined invalid value is encountered.
 * @param {unknown} profile
 * @returns {'all' | '3-4' | '5-6'}
 */
export function normalizeAgeProfile(profile) {
  if (isValidAgeProfile(profile)) {
    return profile;
  }
  if (profile !== undefined && profile !== null) {
    console.warn('[KidNet AgeFilter] Invalid ageProfile rejected; failing closed to "all":', profile);
  }
  return DEFAULT_AGE_PROFILE;
}

/**
 * Return true if a specific `(route, subtab)` pair is visible for `ageProfile`.
 * Unknown subtabs fail open only under `'all'`, and are allowed by default if
 * not explicitly restricted so future modules degrade safely.
 * @param {string} route
 * @param {string} subtab
 * @param {string} ageProfile
 * @returns {boolean}
 */
export function isSubtabAllowedForAge(route, subtab, ageProfile) {
  const normalized = normalizeAgeProfile(ageProfile);
  if (normalized === 'all') {
    return true;
  }
  const rule = MODULE_AGE_BANDS[`${route}.${subtab}`];
  if (!rule) {
    return true;
  }
  return rule.bands.includes(normalized);
}

/**
 * Return true if a `(route, subtab)` should display a subtle preschool
 * recommendation badge (`5–6`) when the caregiver selects the `'5-6'` profile.
 * Highlights the core preschool-readiness modules (Word Builder, Visual Math,
 * Logic Patterns, Connect-the-Dots 1–20, Deep Space).
 * @param {string} route
 * @param {string} subtab
 * @param {string} ageProfile
 * @returns {boolean}
 */
export function isSubtabRecommendedForAge(route, subtab, ageProfile) {
  const normalized = normalizeAgeProfile(ageProfile);
  if (normalized !== '5-6') {
    return false;
  }
  const rule = MODULE_AGE_BANDS[`${route}.${subtab}`];
  if (!rule) {
    return false;
  }
  return (
    (rule.bands.length === 1 && rule.bands[0] === '5-6') ||
    subtab === 'deepSpace' ||
    subtab === 'phonicsSyllables' ||
    subtab === 'robotCoder'
  );
}

/**
 * Filter a route's ordered list of subtab IDs down to those permitted for `ageProfile`.
 * @param {string} route
 * @param {string[]} allSubtabs
 * @param {string} ageProfile
 * @returns {string[]}
 */
export function getAllowedSubtabs(route, allSubtabs, ageProfile) {
  if (!Array.isArray(allSubtabs)) {
    return [];
  }
  const normalized = normalizeAgeProfile(ageProfile);
  return allSubtabs.filter((subtab) => isSubtabAllowedForAge(route, subtab, normalized));
}

/**
 * Resolve a requested subtab safely for `ageProfile`.
 * If the requested subtab is hidden under the active age profile (or invalid),
 * returns the first allowed subtab for that route.
 * @param {string} route
 * @param {string | undefined | null} requestedSubtab
 * @param {string[]} allSubtabs
 * @param {string} ageProfile
 * @returns {string}
 */
export function resolveSafeSubtab(route, requestedSubtab, allSubtabs, ageProfile) {
  const allowed = getAllowedSubtabs(route, allSubtabs, ageProfile);
  if (allowed.length === 0) {
    return Array.isArray(allSubtabs) && allSubtabs.length > 0 ? allSubtabs[0] : '';
  }
  if (typeof requestedSubtab === 'string' && allowed.includes(requestedSubtab)) {
    return requestedSubtab;
  }
  return allowed[0];
}

/**
 * Return true if a canonical Daily Mission / stats `activityId` is permitted
 * under `ageProfile`.
 * @param {string} activityId
 * @param {string} ageProfile
 * @returns {boolean}
 */
export function isActivityAllowedForAge(activityId, ageProfile) {
  const normalized = normalizeAgeProfile(ageProfile);
  if (normalized === 'all') {
    return true;
  }
  const rule = ACTIVITY_BAND_MAP.get(activityId);
  if (!rule) {
    return true;
  }
  return rule.bands.includes(normalized);
}

/**
 * Filter an array of canonical `activityId`s to only those permitted for `ageProfile`.
 * @param {readonly string[]} activityIds
 * @param {string} ageProfile
 * @returns {string[]}
 */
export function filterActivitiesForAge(activityIds, ageProfile) {
  if (!Array.isArray(activityIds)) {
    return [];
  }
  const normalized = normalizeAgeProfile(ageProfile);
  if (normalized === 'all') {
    return activityIds.slice();
  }
  return activityIds.filter((id) => isActivityAllowedForAge(id, normalized));
}
