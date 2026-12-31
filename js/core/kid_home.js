/**
 * Offline KidNet — Kid-Simple Home Engine (PR #15, Module A).
 *
 * Solves the "supermarket overload" problem for pre-reading 3–5-year-olds by
 * offering a caregiver-controlled, ultra-calm visual home screen behind the
 * SHA-256 PIN:
 * - Caregiver toggles `kidSimpleHome` (default `false` for full backward
 *   compatibility) and optional `kidHomeLockNav` (default `false`).
 * - Caregiver pins 4 to 6 favorite activities (`pinnedActivities`) with strict
 *   fail-closed validation and safe normalization to a curated 6-activity
 *   preschool default set.
 * - Every pinnable activity maps directly to a valid route + subtab and ships
 *   with a crisp inline SVG tile illustration (zero new image files).
 */

import { isActivityAllowedForAge, isSubtabAllowedForAge, normalizeAgeProfile } from './age_filter.js';

export const MIN_PINNED_ACTIVITIES = 4;
export const MAX_PINNED_ACTIVITIES = 6;

/** Curated default set of 6 top activities tailored for ages 4–5. */
export const DEFAULT_PINNED_ACTIVITIES = Object.freeze([
  'puzzles',
  'dinosaurs',
  'memory',
  'music_studio',
  'tangram',
  'sticker_sandbox',
]);

/** Wrap a crisp 88x88 inline SVG icon for Kid-Simple Home tiles. */
function wrapTileSvg(bg, inner) {
  return `<svg viewBox="0 0 96 96" width="84" height="84" aria-hidden="true"><rect x="4" y="4" width="88" height="88" rx="24" fill="${bg}"/>${inner}</svg>`;
}

/**
 * Canonical catalog of all activities that a caregiver can pin onto the
 * Kid-Simple Home screen. Each entry includes a route, subtab, localized
 * `labelKey`, accent tint, and inline SVG art.
 */
export const KID_HOME_ACTIVITY_CATALOG = Object.freeze([
  Object.freeze({
    id: 'puzzles',
    route: 'play',
    subtab: 'puzzles',
    labelKey: 'activities.puzzles',
    accent: '#FEF3C7',
    svg: wrapTileSvg(
      '#FEF3C7',
      '<rect x="18" y="18" width="28" height="28" rx="6" fill="#F59E0B" stroke="#92400E" stroke-width="3"/><rect x="50" y="18" width="28" height="28" rx="6" fill="#38BDF8" stroke="#0369A1" stroke-width="3"/><rect x="18" y="50" width="28" height="28" rx="6" fill="#34D399" stroke="#065F46" stroke-width="3"/><rect x="50" y="50" width="28" height="28" rx="6" fill="#F472B6" stroke="#9D174D" stroke-width="3"/><circle cx="48" cy="32" r="7" fill="#F59E0B"/><circle cx="32" cy="48" r="7" fill="#34D399"/>',
    ),
  }),
  Object.freeze({
    id: 'dinosaurs',
    route: 'explore',
    subtab: 'dinosaurs',
    labelKey: 'activities.dinosaurs',
    accent: '#DCFCE7',
    svg: wrapTileSvg(
      '#DCFCE7',
      '<path d="M22 72c6-20 14-34 26-40 8-4 18-4 24 4 4 6 2 14-8 16l-10 2v18H22z" fill="#22C55E" stroke="#166534" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="38" r="3.5" fill="#0F172A"/><path d="M36 42l-6-8M44 36l-4-9M54 32l-1-8" stroke="#15803D" stroke-width="4" stroke-linecap="round"/>',
    ),
  }),
  Object.freeze({
    id: 'memory',
    route: 'play',
    subtab: 'memory',
    labelKey: 'activities.memory',
    accent: '#E0E7FF',
    svg: wrapTileSvg(
      '#E0E7FF',
      '<rect x="16" y="22" width="32" height="44" rx="8" fill="#6366F1" stroke="#312E81" stroke-width="3"/><rect x="48" y="30" width="32" height="44" rx="8" fill="#FFFFFF" stroke="#312E81" stroke-width="3"/><path d="M64 42l3.5 7 7.5 1-5.5 5 1.5 7.5L64 59l-7 3.5 1.5-7.5-5.5-5 7.5-1z" fill="#FACC15" stroke="#A16207" stroke-width="1.8" stroke-linejoin="round"/>',
    ),
  }),
  Object.freeze({
    id: 'music_studio',
    route: 'create',
    subtab: 'musicStudio',
    labelKey: 'activities.music_studio',
    accent: '#FCE7F3',
    svg: wrapTileSvg(
      '#FCE7F3',
      '<rect x="16" y="28" width="12" height="44" rx="6" fill="#EF4444"/><rect x="33" y="33" width="12" height="39" rx="6" fill="#F59E0B"/><rect x="50" y="38" width="12" height="34" rx="6" fill="#22C55E"/><rect x="67" y="43" width="12" height="29" rx="6" fill="#3B82F6"/><path d="M40 24V14l18-3v10" fill="none" stroke="#9D174D" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    ),
  }),
  Object.freeze({
    id: 'tangram',
    route: 'play',
    subtab: 'tangram',
    labelKey: 'activities.tangram',
    accent: '#FFEDD5',
    svg: wrapTileSvg(
      '#FFEDD5',
      '<polygon points="48,14 78,44 18,44" fill="#EF4444" stroke="#991B1B" stroke-width="2.6" stroke-linejoin="round"/><rect x="24" y="44" width="48" height="34" rx="4" fill="#FACC15" stroke="#A16207" stroke-width="2.6"/><rect x="40" y="54" width="16" height="24" rx="3" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2.4"/>',
    ),
  }),
  Object.freeze({
    id: 'color_lab',
    route: 'create',
    subtab: 'colorLab',
    labelKey: 'activities.color_lab',
    accent: '#F3E8FF',
    svg: wrapTileSvg(
      '#F3E8FF',
      '<path d="M22 44h52c0 20-10 32-26 32S22 64 22 44z" fill="#A855F7" stroke="#581C87" stroke-width="3" stroke-linejoin="round"/><circle cx="34" cy="26" r="9" fill="#EF4444"/><circle cx="62" cy="26" r="9" fill="#3B82F6"/><path d="M32 54q16-6 32 0" fill="none" stroke="#F5D0FE" stroke-width="4" stroke-linecap="round"/>',
    ),
  }),
  Object.freeze({
    id: 'sticker_sandbox',
    route: 'create',
    subtab: 'stickerSandbox',
    labelKey: 'activities.sticker_sandbox',
    accent: '#CCFBF1',
    svg: wrapTileSvg(
      '#CCFBF1',
      '<rect x="14" y="20" width="68" height="56" rx="12" fill="#FFFFFF" stroke="#0F766E" stroke-width="3"/><circle cx="34" cy="40" r="10" fill="#FACC15"/><path d="M16 66l20-18 16 14 12-10 16 14z" fill="#14B8A6"/>',
    ),
  }),
  Object.freeze({
    id: 'seasons_dressup',
    route: 'play',
    subtab: 'seasonsDressup',
    labelKey: 'activities.seasons_dressup',
    accent: '#E0F2FE',
    svg: wrapTileSvg(
      '#E0F2FE',
      '<path d="M30 28l18-8 18 8 10 16-10 6-6-8v34H36V42l-6 8-10-6z" fill="#0EA5E9" stroke="#0369A1" stroke-width="3" stroke-linejoin="round"/><circle cx="48" cy="42" r="4" fill="#FDE047"/>',
    ),
  }),
  Object.freeze({
    id: 'professions',
    route: 'learn',
    subtab: 'professions',
    labelKey: 'activities.professions',
    accent: '#FEE2E2',
    svg: wrapTileSvg(
      '#FEE2E2',
      '<circle cx="48" cy="54" r="18" fill="#FED7AA" stroke="#9A3412" stroke-width="2.8"/><path d="M24 44c4-20 44-20 48 0h6v6H18v-6z" fill="#EF4444" stroke="#7F1D1D" stroke-width="2.8"/><circle cx="48" cy="34" r="6" fill="#FACC15"/>',
    ),
  }),
  Object.freeze({
    id: 'animal_quiz',
    route: 'learn',
    subtab: 'animalKingdom',
    labelKey: 'activities.animal_quiz',
    accent: '#FEF9C3',
    svg: wrapTileSvg(
      '#FEF9C3',
      '<circle cx="48" cy="50" r="24" fill="#F59E0B" stroke="#92400E" stroke-width="3"/><circle cx="48" cy="50" r="16" fill="#FDE68A"/><circle cx="42" cy="47" r="3" fill="#0F172A"/><circle cx="54" cy="47" r="3" fill="#0F172A"/><path d="M43 56q5 4 10 0" fill="none" stroke="#92400E" stroke-width="2.6" stroke-linecap="round"/>',
    ),
  }),
  Object.freeze({
    id: 'space_quiz',
    route: 'explore',
    subtab: 'deepSpace',
    labelKey: 'activities.space_quiz',
    accent: '#DBEAFE',
    svg: wrapTileSvg(
      '#1E3A8A',
      '<path d="M48 16c14 14 16 30 14 48H34c-2-18 0-34 14-48z" fill="#38BDF8" stroke="#FFFFFF" stroke-width="3"/><circle cx="48" cy="40" r="8" fill="#E0F2FE"/><path d="M40 64l8 14 8-14z" fill="#F97316"/>',
    ),
  }),
  Object.freeze({
    id: 'maze',
    route: 'play',
    subtab: 'maze',
    labelKey: 'activities.maze',
    accent: '#DCFCE7',
    svg: wrapTileSvg(
      '#DCFCE7',
      '<rect x="18" y="18" width="60" height="60" rx="10" fill="#FFFFFF" stroke="#15803D" stroke-width="3.5"/><path d="M18 38h28v16h16M46 18v12M32 78V54" fill="none" stroke="#15803D" stroke-width="4" stroke-linecap="round"/><circle cx="28" cy="28" r="5" fill="#F59E0B"/><circle cx="68" cy="68" r="5" fill="#EF4444"/>',
    ),
  }),
  Object.freeze({
    id: 'shadow_match',
    route: 'play',
    subtab: 'shadow',
    labelKey: 'activities.shadow_match',
    accent: '#EDE9FE',
    svg: wrapTileSvg(
      '#EDE9FE',
      '<path d="M36 22l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#1E293B" opacity="0.28"/><path d="M56 26l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#FACC15" stroke="#A16207" stroke-width="2.5" stroke-linejoin="round"/>',
    ),
  }),
  Object.freeze({
    id: 'sorting',
    route: 'play',
    subtab: 'sorting',
    labelKey: 'activities.sorting',
    accent: '#FCE7F3',
    svg: wrapTileSvg(
      '#FCE7F3',
      '<circle cx="32" cy="34" r="14" fill="#EF4444" stroke="#991B1B" stroke-width="2.5"/><rect x="52" y="20" width="26" height="26" rx="6" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2.5"/><polygon points="48,52 64,78 32,78" fill="#22C55E" stroke="#166534" stroke-width="2.5" stroke-linejoin="round"/>',
    ),
  }),
  Object.freeze({
    id: 'tracing',
    route: 'create',
    subtab: 'tracing',
    labelKey: 'activities.tracing',
    accent: '#FEF3C7',
    svg: wrapTileSvg(
      '#FEF3C7',
      '<path d="M22 68c10-34 26-34 36 0s16-16 18-38" fill="none" stroke="#D97706" stroke-width="5" stroke-dasharray="7 7" stroke-linecap="round"/><path d="M62 24l12 12-16 16-12-12z" fill="#F59E0B" stroke="#92400E" stroke-width="2.5"/>',
    ),
  }),
  Object.freeze({
    id: 'number_match',
    route: 'learn',
    subtab: 'numberMatch',
    labelKey: 'activities.number_match',
    accent: '#DBEAFE',
    svg: wrapTileSvg(
      '#DBEAFE',
      '<text x="48" y="64" text-anchor="middle" fill="#1D4ED8" font-size="44" font-weight="900">123</text>',
    ),
  }),
  Object.freeze({
    id: 'size_order',
    route: 'learn',
    subtab: 'sizeOrder',
    labelKey: 'activities.size_order',
    accent: '#DCFCE7',
    svg: wrapTileSvg(
      '#DCFCE7',
      '<circle cx="24" cy="60" r="10" fill="#22C55E"/><circle cx="48" cy="54" r="15" fill="#16A34A"/><circle cx="74" cy="48" r="19" fill="#15803D"/>',
    ),
  }),
  Object.freeze({
    id: 'discovery_quiz',
    route: 'learn',
    subtab: 'discovery',
    labelKey: 'activities.discovery_quiz',
    accent: '#E0F2FE',
    svg: wrapTileSvg(
      '#E0F2FE',
      '<circle cx="44" cy="44" r="22" fill="#FFFFFF" stroke="#0284C7" stroke-width="4"/><path d="M60 60l16 16" stroke="#0284C7" stroke-width="6" stroke-linecap="round"/><circle cx="44" cy="44" r="10" fill="#38BDF8"/>',
    ),
  }),
  Object.freeze({
    id: 'visual_math',
    route: 'learn',
    subtab: 'visualMath',
    labelKey: 'activities.visual_math',
    accent: '#FEF3C7',
    svg: wrapTileSvg(
      '#FEF3C7',
      '<path d="M26 48h20M36 38v20" stroke="#D97706" stroke-width="6" stroke-linecap="round"/><path d="M56 42h18M56 54h18" stroke="#2563EB" stroke-width="6" stroke-linecap="round"/>',
    ),
  }),
  Object.freeze({
    id: 'logic_patterns',
    route: 'play',
    subtab: 'patterns',
    labelKey: 'activities.logic_patterns',
    accent: '#F3E8FF',
    svg: wrapTileSvg(
      '#F3E8FF',
      '<circle cx="26" cy="48" r="12" fill="#EF4444"/><rect x="42" y="36" width="22" height="22" rx="5" fill="#3B82F6"/><circle cx="76" cy="48" r="10" fill="#FACC15" stroke="#A16207" stroke-width="2"/>',
    ),
  }),
  Object.freeze({
    id: 'word_builder',
    route: 'learn',
    subtab: 'wordBuilder',
    labelKey: 'activities.word_builder',
    accent: '#E0E7FF',
    svg: wrapTileSvg(
      '#E0E7FF',
      '<rect x="14" y="30" width="22" height="34" rx="6" fill="#FFFFFF" stroke="#4338CA" stroke-width="2.5"/><rect x="38" y="30" width="22" height="34" rx="6" fill="#FFFFFF" stroke="#4338CA" stroke-width="2.5"/><rect x="62" y="30" width="22" height="34" rx="6" fill="#C7D2FE" stroke="#4338CA" stroke-width="2.5"/><text x="25" y="54" text-anchor="middle" fill="#312E81" font-size="20" font-weight="900">А</text><text x="49" y="54" text-anchor="middle" fill="#312E81" font-size="20" font-weight="900">Б</text><text x="73" y="54" text-anchor="middle" fill="#312E81" font-size="20" font-weight="900">?</text>',
    ),
  }),
  Object.freeze({
    id: 'connect_dots',
    route: 'create',
    subtab: 'connectDots',
    labelKey: 'activities.connect_dots',
    accent: '#FEF9C3',
    svg: wrapTileSvg(
      '#FEF9C3',
      '<path d="M24 66L48 22L72 66Z" fill="none" stroke="#CA8A04" stroke-width="3.5" stroke-dasharray="5 5"/><circle cx="24" cy="66" r="7" fill="#3B82F6"/><circle cx="48" cy="22" r="7" fill="#EF4444"/><circle cx="72" cy="66" r="7" fill="#22C55E"/>',
    ),
  }),
  Object.freeze({
    id: 'phonics_syllables',
    route: 'learn',
    subtab: 'phonicsSyllables',
    labelKey: 'activities.phonics_syllables',
    accent: '#DBEAFE',
    svg: wrapTileSvg(
      '#DBEAFE',
      '<rect x="16" y="42" width="38" height="24" rx="7" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2.8"/><rect x="50" y="30" width="28" height="36" rx="7" fill="#EF4444" stroke="#991B1B" stroke-width="2.8"/><rect x="22" y="26" width="10" height="16" rx="3" fill="#1E293B"/><rect x="56" y="38" width="16" height="14" rx="4" fill="#E0F2FE"/><circle cx="28" cy="70" r="8" fill="#FACC15" stroke="#1E293B" stroke-width="2.5"/><circle cx="64" cy="70" r="9" fill="#FACC15" stroke="#1E293B" stroke-width="2.5"/>',
    ),
  }),
  Object.freeze({
    id: 'robot_coder',
    route: 'play',
    subtab: 'robotCoder',
    labelKey: 'activities.robot_coder',
    accent: '#EDE9FE',
    svg: wrapTileSvg(
      '#EDE9FE',
      '<line x1="48" y1="14" x2="48" y2="26" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/><circle cx="48" cy="14" r="5" fill="#FACC15" stroke="#B45309" stroke-width="2"/><rect x="22" y="26" width="52" height="40" rx="12" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3"/><rect x="30" y="34" width="36" height="24" rx="7" fill="#0F172A"/><circle cx="40" cy="45" r="4.5" fill="#38BDF8"/><circle cx="56" cy="45" r="4.5" fill="#38BDF8"/><path d="M40 53q8 4 16 0" fill="none" stroke="#34D399" stroke-width="2.6" stroke-linecap="round"/><rect x="28" y="66" width="14" height="10" rx="4" fill="#1E293B"/><rect x="54" y="66" width="14" height="10" rx="4" fill="#1E293B"/>',
    ),
  }),
]);

export const KID_HOME_ACTIVITY_IDS = Object.freeze(
  KID_HOME_ACTIVITY_CATALOG.map((entry) => entry.id),
);

const KID_HOME_BY_ID = new Map(KID_HOME_ACTIVITY_CATALOG.map((entry) => [entry.id, entry]));

/**
 * Legacy alias mapping (e.g. `memory_match` -> `memory`) so caregiver configs
 * and callers remain strictly safe without failing on alias names.
 */
const ACTIVITY_ALIASES = Object.freeze({
  memory_match: 'memory',
});

/**
 * Resolve an activity ID (supporting safe known aliases) to a canonical
 * pinnable ID, or `null` if unknown.
 * @param {unknown} id
 * @returns {string | null}
 */
export function resolvePinnableActivityId(id) {
  if (typeof id !== 'string') {
    return null;
  }
  const canonical = ACTIVITY_ALIASES[id] || id;
  return KID_HOME_BY_ID.has(canonical) ? canonical : null;
}

/**
 * Return true if `id` is a valid pinnable Kid-Simple Home activity ID.
 * @param {unknown} id
 * @returns {boolean}
 */
export function isValidPinnableActivityId(id) {
  return typeof id === 'string' && KID_HOME_BY_ID.has(id);
}

/**
 * Look up catalog metadata for a pinnable activity ID.
 * @param {string} id
 */
export function getKidHomeActivityMeta(id) {
  const canonical = resolvePinnableActivityId(id);
  return canonical ? KID_HOME_BY_ID.get(canonical) || null : null;
}

/**
 * Strict validation check for `pinnedActivities`:
 * must be an array of 4 to 6 unique canonical valid pinnable activity IDs.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isValidPinnedActivities(raw) {
  if (!Array.isArray(raw)) {
    return false;
  }
  if (raw.length < MIN_PINNED_ACTIVITIES || raw.length > MAX_PINNED_ACTIVITIES) {
    return false;
  }
  const seen = new Set();
  for (const item of raw) {
    if (!isValidPinnableActivityId(item) || seen.has(item)) {
      return false;
    }
    seen.add(item);
  }
  return true;
}

/**
 * Fail-closed normalization for `pinnedActivities`.
 * - Resolves safe aliases and deduplicates valid IDs.
 * - Rejects arrays with invalid IDs or lengths outside `[4..6]` by falling
 *   back cleanly to `DEFAULT_PINNED_ACTIVITIES` (6 curated preschool favorites).
 *
 * @param {unknown} raw
 * @returns {string[]}
 */
export function normalizePinnedActivities(raw) {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_PINNED_ACTIVITIES];
  }
  const seen = new Set();
  const cleaned = [];
  for (const item of raw) {
    const canonical = resolvePinnableActivityId(item);
    if (!canonical) {
      return [...DEFAULT_PINNED_ACTIVITIES];
    }
    if (!seen.has(canonical)) {
      seen.add(canonical);
      cleaned.push(canonical);
    }
  }
  if (cleaned.length < MIN_PINNED_ACTIVITIES || cleaned.length > MAX_PINNED_ACTIVITIES) {
    return [...DEFAULT_PINNED_ACTIVITIES];
  }
  return cleaned;
}

/**
 * Return the display-ready list of pinned Kid-Simple Home activity cards
 * filtered strictly by caregiver `enabledModules` and `ageProfile`.
 *
 * @param {unknown} pinnedActivities
 * @param {Record<string, boolean>} [enabledModules]
 * @param {string} [ageProfile='all']
 * @returns {Array<typeof KID_HOME_ACTIVITY_CATALOG[number]>}
 */
export function getVisiblePinnedActivities(
  pinnedActivities,
  enabledModules = null,
  ageProfile = 'all',
  hiddenActivities = [],
) {
  const normalizedIds = normalizePinnedActivities(pinnedActivities);
  const safeAge = normalizeAgeProfile(ageProfile);
  const hiddenSet = new Set(Array.isArray(hiddenActivities) ? hiddenActivities : []);
  return normalizedIds
    .map((id) => KID_HOME_BY_ID.get(id))
    .filter((meta) => {
      if (!meta) return false;
      if (hiddenSet.has(meta.id)) {
        return false;
      }
      if (enabledModules && typeof enabledModules[meta.route] === 'boolean' && !enabledModules[meta.route]) {
        return false;
      }
      if (!isSubtabAllowedForAge(meta.route, meta.subtab, safeAge)) {
        return false;
      }
      if (!isActivityAllowedForAge(meta.id, safeAge)) {
        return false;
      }
      return true;
    });
}
