/**
 * Offline KidNet — Visual-First Kid Menu, Pre-Reader Mode & Activity Visibility Filter (PR #18).
 *
 * Pure, fail-closed helpers governing:
 * - `uiPrefs.preReaderMode` (boolean, default `true`): hides non-essential text
 *   labels in the kid view via accessible CSS while preserving DOM text and ARIA.
 * - `uiPrefs.hiddenActivities` (string[], default `[]`): caregiver-selected list
 *   of hidden canonical activity IDs (from the 24 activities in `DAILY_MISSION_CATALOG`).
 * - Hard safety floor: at least `MIN_VISIBLE_ACTIVITIES` (3) activities MUST
 *   always remain visible so the kid home grid and Daily Mission can never empty.
 * - Curated "Ages 3–4" quick preset (12 visible / 12 hidden) and "Show All (24)" reset.
 * - Visual-first home catalog & icon-first category filter pills with automatic
 *   hiding of empty categories and safe fallback to `'all'`.
 */

import {
  DAILY_MISSION_CATALOG,
  DAILY_MISSION_ACTIVITY_IDS,
  isValidActivityId,
} from './daily_mission.js';
import { getKidHomeActivityMeta } from './kid_home.js';

export const MIN_VISIBLE_ACTIVITIES = 3;
export const TOTAL_ACTIVITIES_COUNT = DAILY_MISSION_ACTIVITY_IDS.length; // 24
export const MAX_HIDDEN_ACTIVITIES = TOTAL_ACTIVITIES_COUNT - MIN_VISIBLE_ACTIVITIES; // 21

export const DEFAULT_PRE_READER_MODE = true;
export const DEFAULT_UI_PREFS = Object.freeze({
  preReaderMode: DEFAULT_PRE_READER_MODE,
  hiddenActivities: Object.freeze([]),
});

/**
 * Curated "Ages 3–4" quick preset: 13 joyful, visual, pre-reader-friendly
 * activities across all 4 categories (create, play, explore, learn), including
 * Connect-the-Dots for immediate home-screen discovery (PR #22).
 */
export const AGES_3_4_VISIBLE_ACTIVITIES = Object.freeze([
  // Create & Art (4)
  'tracing',
  'connect_dots',
  'music_studio',
  'color_lab',
  // Play & Puzzles (4)
  'puzzles',
  'shadow_match',
  'sorting',
  'seasons_dressup',
  // Explore & Stories (2)
  'dinosaurs',
  'bedtime_stories',
  // Learn & Animals (3)
  'animal_quiz',
  'size_order',
  'professions',
]);

const AGES_3_4_VISIBLE_SET = new Set(AGES_3_4_VISIBLE_ACTIVITIES);

/**
 * Exact complement of `AGES_3_4_VISIBLE_ACTIVITIES` within the 24 canonical
 * activities: 11 advanced reading, phonics, math, trivia, logic, and coding games.
 */
export const AGES_3_4_HIDDEN_ACTIVITIES = Object.freeze(
  DAILY_MISSION_ACTIVITY_IDS.filter((id) => !AGES_3_4_VISIBLE_SET.has(id)),
);

/**
 * Curated "Advanced (Pre-Reader)" quick preset (PR #24): 20 spatial, creative,
 * logic, coding, visual math, and exploration challenge activities while keeping
 * `preReaderMode: true` (hiding only the 4 reading/text-dependent activities).
 */
export const ADVANCED_PRE_READER_VISIBLE_ACTIVITIES = Object.freeze([
  // Create & Art (4)
  'tracing',
  'connect_dots',
  'color_lab',
  'music_studio',
  // Play & Logic (9)
  'puzzles',
  'maze',
  'memory',
  'tangram',
  'logic_patterns',
  'robot_coder',
  'shadow_match',
  'sorting',
  'seasons_dressup',
  // Explore (2)
  'dinosaurs',
  'space_quiz',
  // Learn (5)
  'animal_quiz',
  'size_order',
  'professions',
  'number_match',
  'visual_math',
]);

const ADVANCED_PRE_READER_VISIBLE_SET = new Set(ADVANCED_PRE_READER_VISIBLE_ACTIVITIES);

/**
 * Exact complement of `ADVANCED_PRE_READER_VISIBLE_ACTIVITIES` within the 24
 * canonical activities: only the 4 text/reading-dependent activities
 * (`word_builder`, `phonics_syllables`, `bedtime_stories`, `discovery_quiz`).
 */
export const ADVANCED_PRE_READER_HIDDEN_ACTIVITIES = Object.freeze(
  DAILY_MISSION_ACTIVITY_IDS.filter((id) => !ADVANCED_PRE_READER_VISIBLE_SET.has(id)),
);

/**
 * Icon-first category filter definitions for the visual kid home screen.
 * Maps `'all'` plus the 4 existing top-level routes (`create`, `play`, `learn`, `explore`).
 */
export const HOME_CATEGORIES = Object.freeze([
  Object.freeze({
    id: 'all',
    icon: '⭐',
    labelKey: 'home.categories.all',
  }),
  Object.freeze({
    id: 'create',
    icon: '🎨',
    labelKey: 'home.categories.create',
  }),
  Object.freeze({
    id: 'play',
    icon: '🧩',
    labelKey: 'home.categories.play',
  }),
  Object.freeze({
    id: 'learn',
    icon: '🦁',
    labelKey: 'home.categories.learn',
  }),
  Object.freeze({
    id: 'explore',
    icon: '🚀',
    labelKey: 'home.categories.explore',
  }),
]);

/** Crisp inline SVG artwork for Bedtime Stories (96x96 viewBox matching kid_home tiles). */
const BEDTIME_STORIES_TILE_SVG =
  '<svg viewBox="0 0 96 96" width="84" height="84" aria-hidden="true">' +
  '<rect x="4" y="4" width="88" height="88" rx="24" fill="#1E1B4B"/>' +
  '<path d="M56 22a24 24 0 1 0 14 42 19 19 0 1 1-14-42z" fill="#FDE68A" stroke="#F59E0B" stroke-width="2.5" stroke-linejoin="round"/>' +
  '<circle cx="68" cy="28" r="4" fill="#FEF08A"/>' +
  '<circle cx="76" cy="40" r="2.6" fill="#E0F2FE"/>' +
  '</svg>';

/** Category-level fallback accent colors for activity cards. */
const CATEGORY_ACCENT_FALLBACK = Object.freeze({
  explore: '#DBEAFE',
  learn: '#DCFCE7',
  play: '#FEF3C7',
  create: '#FCE7F3',
});

/**
 * Display-ready catalog of all 24 canonical activities ordered in a kid-friendly
 * visual progression (Create -> Play -> Learn -> Explore), each backed by an
 * inline SVG illustration (zero external URLs) and localized `labelKey`.
 */
export const VISUAL_HOME_ACTIVITY_CATALOG = Object.freeze(
  DAILY_MISSION_CATALOG.map((entry) => {
    const kidMeta = getKidHomeActivityMeta(entry.id);
    const svg =
      entry.id === 'bedtime_stories'
        ? BEDTIME_STORIES_TILE_SVG
        : kidMeta?.svg ||
          `<svg viewBox="0 0 96 96" width="84" height="84" aria-hidden="true"><rect x="4" y="4" width="88" height="88" rx="24" fill="${CATEGORY_ACCENT_FALLBACK[entry.route] || '#EEF2FF'}"/><text x="48" y="60" text-anchor="middle" font-size="44">${entry.icon}</text></svg>`;
    const accent =
      entry.id === 'bedtime_stories'
        ? '#E0E7FF'
        : kidMeta?.accent || CATEGORY_ACCENT_FALLBACK[entry.route] || '#EEF2FF';
    return Object.freeze({
      id: entry.id,
      category: entry.route,
      bucket: entry.bucket,
      route: entry.route,
      subtab: entry.subtab,
      icon: entry.icon,
      labelKey: entry.labelKey,
      accent,
      svg,
    });
  }),
);

const VISUAL_ACTIVITY_BY_ID = new Map(
  VISUAL_HOME_ACTIVITY_CATALOG.map((entry) => [entry.id, entry]),
);

/**
 * Look up visual home card metadata (including inline SVG) for a canonical activity ID.
 * @param {string} activityId
 */
export function getVisualActivityMeta(activityId) {
  return VISUAL_ACTIVITY_BY_ID.get(activityId) || null;
}

/**
 * Create a fresh default `uiPrefs` object.
 * @returns {{ preReaderMode: boolean, hiddenActivities: string[] }}
 */
export function createDefaultUiPrefs() {
  return {
    preReaderMode: DEFAULT_PRE_READER_MODE,
    hiddenActivities: [],
  };
}

/**
 * Fail-closed sanitization for `uiPrefs.hiddenActivities`:
 * - Non-arrays fail closed to `[]`.
 * - Ignores unknown, non-string, or duplicate activity IDs.
 * - Strictly enforces the hard floor: at least `MIN_VISIBLE_ACTIVITIES` (3)
 *   canonical activities MUST remain visible at all times.
 *
 * @param {unknown} rawHidden
 * @returns {string[]}
 */
export function sanitizeHiddenActivities(rawHidden) {
  if (rawHidden === undefined) {
    return [];
  }
  if (!Array.isArray(rawHidden)) {
    console.warn(
      '[KidNet UiPrefs] Corrupted hiddenActivities payload; failing closed to [].',
      rawHidden,
    );
    return [];
  }

  const seen = new Set();
  const cleaned = [];
  for (const item of rawHidden) {
    if (typeof item === 'string' && isValidActivityId(item) && !seen.has(item)) {
      seen.add(item);
      cleaned.push(item);
    } else if (item !== undefined) {
      console.warn('[KidNet UiPrefs] Ignoring unknown or duplicate hiddenActivity ID:', item);
    }
  }

  if (cleaned.length > MAX_HIDDEN_ACTIVITIES) {
    console.warn(
      `[KidNet UiPrefs] Too many hidden activities (${cleaned.length}/${TOTAL_ACTIVITIES_COUNT}); ` +
        `clamping to ${MAX_HIDDEN_ACTIVITIES} so at least ${MIN_VISIBLE_ACTIVITIES} remain visible.`,
    );
    return cleaned.slice(0, MAX_HIDDEN_ACTIVITIES);
  }

  return cleaned;
}

/**
 * Fail-closed sanitization for the complete `uiPrefs` state object.
 * Legacy state/backups missing `uiPrefs` resolve cleanly to
 * `{ preReaderMode: true, hiddenActivities: [] }`.
 *
 * @param {unknown} rawUiPrefs
 * @returns {{ preReaderMode: boolean, hiddenActivities: string[] }}
 */
export function sanitizeUiPrefs(rawUiPrefs) {
  if (rawUiPrefs === undefined) {
    return createDefaultUiPrefs();
  }
  if (typeof rawUiPrefs !== 'object' || rawUiPrefs === null || Array.isArray(rawUiPrefs)) {
    console.warn('[KidNet UiPrefs] Corrupted uiPrefs payload; failing closed to defaults.');
    return createDefaultUiPrefs();
  }

  let preReaderMode = DEFAULT_PRE_READER_MODE;
  if (typeof rawUiPrefs.preReaderMode === 'boolean') {
    preReaderMode = rawUiPrefs.preReaderMode;
  } else if (rawUiPrefs.preReaderMode !== undefined) {
    console.warn(
      '[KidNet UiPrefs] Invalid uiPrefs.preReaderMode; failing closed to true:',
      rawUiPrefs.preReaderMode,
    );
  }

  return {
    preReaderMode,
    hiddenActivities: sanitizeHiddenActivities(rawUiPrefs.hiddenActivities),
  };
}

/**
 * Return how many of the 24 canonical activities are currently visible
 * given `hiddenActivities`. Always clamped in `[3..24]`.
 * @param {unknown} hiddenActivities
 * @returns {number}
 */
export function getVisibleActivityCount(hiddenActivities) {
  const sanitized = sanitizeHiddenActivities(hiddenActivities);
  return TOTAL_ACTIVITIES_COUNT - sanitized.length;
}

/**
 * Pure transition helper for toggling a single activity's visibility in Caregiver.
 * Refuses to hide an activity if doing so would drop visible activities below
 * `MIN_VISIBLE_ACTIVITIES` (3).
 *
 * @param {unknown} currentHidden
 * @param {string} activityId
 * @param {boolean} shouldBeVisible
 * @returns {{
 *   ok: boolean,
 *   reason: 'ok' | 'invalid_id' | 'min_visible_floor',
 *   hiddenActivities: string[],
 *   visibleCount: number
 * }}
 */
export function toggleActivityVisibility(currentHidden, activityId, shouldBeVisible) {
  const sanitized = sanitizeHiddenActivities(currentHidden);
  if (!isValidActivityId(activityId)) {
    return {
      ok: false,
      reason: 'invalid_id',
      hiddenActivities: sanitized,
      visibleCount: TOTAL_ACTIVITIES_COUNT - sanitized.length,
    };
  }

  const hiddenSet = new Set(sanitized);
  if (shouldBeVisible) {
    hiddenSet.delete(activityId);
    const next = Array.from(hiddenSet);
    return {
      ok: true,
      reason: 'ok',
      hiddenActivities: next,
      visibleCount: TOTAL_ACTIVITIES_COUNT - next.length,
    };
  }

  // Attempting to hide `activityId`
  if (hiddenSet.has(activityId)) {
    return {
      ok: true,
      reason: 'ok',
      hiddenActivities: sanitized,
      visibleCount: TOTAL_ACTIVITIES_COUNT - sanitized.length,
    };
  }

  const nextVisibleCount = TOTAL_ACTIVITIES_COUNT - (hiddenSet.size + 1);
  if (nextVisibleCount < MIN_VISIBLE_ACTIVITIES) {
    return {
      ok: false,
      reason: 'min_visible_floor',
      hiddenActivities: sanitized,
      visibleCount: TOTAL_ACTIVITIES_COUNT - sanitized.length,
    };
  }

  hiddenSet.add(activityId);
  const next = Array.from(hiddenSet);
  return {
    ok: true,
    reason: 'ok',
    hiddenActivities: next,
    visibleCount: TOTAL_ACTIVITIES_COUNT - next.length,
  };
}

/**
 * Return the exact `hiddenActivities` array for a named Caregiver quick preset.
 * @param {'3-4' | 'advanced-pre-reader' | 'all'} presetId
 * @returns {string[]}
 */
export function getActivityPresetHiddenIds(presetId) {
  if (presetId === '3-4') {
    return [...AGES_3_4_HIDDEN_ACTIVITIES];
  }
  if (presetId === 'advanced-pre-reader') {
    return [...ADVANCED_PRE_READER_HIDDEN_ACTIVITIES];
  }
  return [];
}

/**
 * Return the full `uiPrefs` patch for a named Caregiver quick preset.
 * `'advanced-pre-reader'` explicitly preserves `preReaderMode: true`.
 * @param {'3-4' | 'advanced-pre-reader' | 'all'} presetId
 * @returns {{ hiddenActivities: string[], preReaderMode?: boolean }}
 */
export function getActivityPresetUiPrefs(presetId) {
  if (presetId === 'advanced-pre-reader') {
    return {
      preReaderMode: true,
      hiddenActivities: [...ADVANCED_PRE_READER_HIDDEN_ACTIVITIES],
    };
  }
  return {
    hiddenActivities: getActivityPresetHiddenIds(presetId),
  };
}

/**
 * Identify which quick preset currently matches `hiddenActivities` (and optional
 * `preReaderMode`), if any.
 * @param {unknown} hiddenActivities
 * @param {boolean} [preReaderMode]
 * @returns {'all' | '3-4' | 'advanced-pre-reader' | 'custom'}
 */
export function detectActiveActivityPreset(hiddenActivities, preReaderMode) {
  const sanitized = sanitizeHiddenActivities(hiddenActivities);
  if (sanitized.length === 0) {
    return 'all';
  }
  if (sanitized.length === AGES_3_4_HIDDEN_ACTIVITIES.length) {
    const hiddenSet = new Set(sanitized);
    if (AGES_3_4_HIDDEN_ACTIVITIES.every((id) => hiddenSet.has(id))) {
      return '3-4';
    }
  }
  if (sanitized.length === ADVANCED_PRE_READER_HIDDEN_ACTIVITIES.length) {
    const hiddenSet = new Set(sanitized);
    if (
      ADVANCED_PRE_READER_HIDDEN_ACTIVITIES.every((id) => hiddenSet.has(id)) &&
      preReaderMode !== false
    ) {
      return 'advanced-pre-reader';
    }
  }
  return 'custom';
}

/**
 * Compute visible activity cards and non-empty category filter pills for the
 * visual-first Kid Home grid.
 *
 * Automatically hides any category pill that has 0 visible activities and falls
 * back `activeCategory` cleanly to `'all'` if the selected category is empty.
 *
 * @param {{
 *   hiddenActivities?: unknown,
 *   enabledModules?: Record<string, boolean> | null,
 *   activeCategory?: string
 * }} [options]
 * @returns {{
 *   allVisibleActivities: Array<typeof VISUAL_HOME_ACTIVITY_CATALOG[number]>,
 *   filteredActivities: Array<typeof VISUAL_HOME_ACTIVITY_CATALOG[number]>,
 *   visibleCategories: Array<typeof HOME_CATEGORIES[number] & { count: number }>,
 *   resolvedCategory: string
 * }}
 */
export function computeHomeMenuView({
  hiddenActivities = [],
  enabledModules = null,
  activeCategory = 'all',
} = {}) {
  const hiddenSet = new Set(sanitizeHiddenActivities(hiddenActivities));

  const allVisibleActivities = VISUAL_HOME_ACTIVITY_CATALOG.filter((item) => {
    if (hiddenSet.has(item.id)) {
      return false;
    }
    if (
      enabledModules &&
      typeof enabledModules[item.route] === 'boolean' &&
      !enabledModules[item.route]
    ) {
      return false;
    }
    return true;
  });

  const countByCat = new Map();
  for (const item of allVisibleActivities) {
    countByCat.set(item.category, (countByCat.get(item.category) || 0) + 1);
  }

  const visibleCategories = HOME_CATEGORIES.map((cat) => ({
    ...cat,
    count: cat.id === 'all' ? allVisibleActivities.length : countByCat.get(cat.id) || 0,
  })).filter((cat) => cat.id === 'all' || cat.count > 0);

  const validCategoryIds = new Set(visibleCategories.map((c) => c.id));
  const resolvedCategory = validCategoryIds.has(activeCategory) ? activeCategory : 'all';

  const filteredActivities =
    resolvedCategory === 'all'
      ? allVisibleActivities
      : allVisibleActivities.filter((item) => item.category === resolvedCategory);

  return {
    allVisibleActivities,
    filteredActivities,
    visibleCategories,
    resolvedCategory,
  };
}
