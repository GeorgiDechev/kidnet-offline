/**
 * Offline KidNet — Daily Mission Engine (PR #11, Module A).
 *
 * Deterministically selects 3 unique existing activities every local calendar
 * day (`YYYY-MM-DD`), one from each balanced category bucket:
 *   1. Learn & Explore (Учене и Космос)
 *   2. Play & Logic (Игри и Логика)
 *   3. Create & Music (Творчество и Музика)
 *
 * Pure, side-effect-free logic guarantees:
 * - Same `YYYY-MM-DD` always yields the exact same 3 unique valid activity IDs.
 * - Calendar day rollover resets daily completion cleanly while preserving the
 *   lifetime `totalMissionsCompleted` counter.
 * - Activity completion and 3/3 daily bonus awarding are 100% idempotent within
 *   the same calendar day.
 */

import { filterActivitiesForAge, normalizeAgeProfile } from './age_filter.js';

export const DAILY_MISSION_TARGET_COUNT = 3;
export const DAILY_MISSION_BONUS_STARS = 2;

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Canonical catalog of every reward-bearing activity in Offline KidNet.
 * Each `id` matches the exact `sourceModule` identifier passed to
 * `awardActivityStar(sourceModule, count)` across all modules.
 */
export const DAILY_MISSION_CATALOG = Object.freeze([
  // Bucket 1: Learn & Explore
  Object.freeze({
    id: 'discovery_quiz',
    bucket: 'learn',
    route: 'learn',
    subtab: 'discovery',
    icon: '🦕',
    labelKey: 'activities.discovery_quiz',
  }),
  Object.freeze({
    id: 'animal_quiz',
    bucket: 'learn',
    route: 'learn',
    subtab: 'animalKingdom',
    icon: '🦁',
    labelKey: 'activities.animal_quiz',
  }),
  Object.freeze({
    id: 'word_builder',
    bucket: 'learn',
    route: 'learn',
    subtab: 'wordBuilder',
    icon: '🔤',
    labelKey: 'activities.word_builder',
  }),
  Object.freeze({
    id: 'visual_math',
    bucket: 'learn',
    route: 'learn',
    subtab: 'visualMath',
    icon: '➕',
    labelKey: 'activities.visual_math',
  }),
  Object.freeze({
    id: 'number_match',
    bucket: 'learn',
    route: 'learn',
    subtab: 'numberMatch',
    icon: '🔢',
    labelKey: 'activities.number_match',
  }),
  Object.freeze({
    id: 'size_order',
    bucket: 'learn',
    route: 'learn',
    subtab: 'sizeOrder',
    icon: '📏',
    labelKey: 'activities.size_order',
  }),
  Object.freeze({
    id: 'space_quiz',
    bucket: 'learn',
    route: 'explore',
    subtab: 'spaceQuiz',
    icon: '🚀',
    labelKey: 'activities.space_quiz',
  }),
  Object.freeze({
    id: 'dinosaurs',
    bucket: 'learn',
    route: 'explore',
    subtab: 'dinosaurs',
    icon: '🦖',
    labelKey: 'activities.dinosaurs',
  }),
  Object.freeze({
    id: 'bedtime_stories',
    bucket: 'learn',
    route: 'explore',
    subtab: 'bedtimeStories',
    icon: '🌙',
    labelKey: 'activities.bedtime_stories',
  }),
  Object.freeze({
    id: 'professions',
    bucket: 'learn',
    route: 'learn',
    subtab: 'professions',
    icon: '👩‍🚒',
    labelKey: 'activities.professions',
  }),
  Object.freeze({
    id: 'phonics_syllables',
    bucket: 'learn',
    route: 'learn',
    subtab: 'phonicsSyllables',
    icon: '🚂',
    labelKey: 'activities.phonics_syllables',
  }),

  // Bucket 2: Play & Logic
  Object.freeze({
    id: 'memory',
    bucket: 'play',
    route: 'play',
    subtab: 'memory',
    icon: '🃏',
    labelKey: 'activities.memory',
  }),
  Object.freeze({
    id: 'logic_patterns',
    bucket: 'play',
    route: 'play',
    subtab: 'patterns',
    icon: '🧩',
    labelKey: 'activities.logic_patterns',
  }),
  Object.freeze({
    id: 'puzzles',
    bucket: 'play',
    route: 'play',
    subtab: 'puzzles',
    icon: '🖼️',
    labelKey: 'activities.puzzles',
  }),
  Object.freeze({
    id: 'shadow_match',
    bucket: 'play',
    route: 'play',
    subtab: 'shadow',
    icon: '👤',
    labelKey: 'activities.shadow_match',
  }),
  Object.freeze({
    id: 'sorting',
    bucket: 'play',
    route: 'play',
    subtab: 'sorting',
    icon: '🎨',
    labelKey: 'activities.sorting',
  }),
  Object.freeze({
    id: 'maze',
    bucket: 'play',
    route: 'play',
    subtab: 'maze',
    icon: '🧭',
    labelKey: 'activities.maze',
  }),
  Object.freeze({
    id: 'seasons_dressup',
    bucket: 'play',
    route: 'play',
    subtab: 'seasonsDressup',
    icon: '🧥',
    labelKey: 'activities.seasons_dressup',
  }),
  Object.freeze({
    id: 'tangram',
    bucket: 'play',
    route: 'play',
    subtab: 'tangram',
    icon: '📐',
    labelKey: 'activities.tangram',
  }),
  Object.freeze({
    id: 'robot_coder',
    bucket: 'play',
    route: 'play',
    subtab: 'robotCoder',
    icon: '🤖',
    labelKey: 'activities.robot_coder',
  }),

  // Bucket 3: Create & Music
  Object.freeze({
    id: 'tracing',
    bucket: 'create',
    route: 'create',
    subtab: 'tracing',
    icon: '✏️',
    labelKey: 'activities.tracing',
  }),
  Object.freeze({
    id: 'connect_dots',
    bucket: 'create',
    route: 'create',
    subtab: 'connectDots',
    icon: '✨',
    labelKey: 'activities.connect_dots',
  }),
  Object.freeze({
    id: 'music_studio',
    bucket: 'create',
    route: 'create',
    subtab: 'musicStudio',
    icon: '🎵',
    labelKey: 'activities.music_studio',
  }),
  Object.freeze({
    id: 'color_lab',
    bucket: 'create',
    route: 'create',
    subtab: 'colorLab',
    icon: '🧪',
    labelKey: 'activities.color_lab',
  }),
]);

export const DAILY_MISSION_ACTIVITY_IDS = Object.freeze(
  DAILY_MISSION_CATALOG.map((entry) => entry.id),
);

const ACTIVITY_BY_ID = new Map(DAILY_MISSION_CATALOG.map((entry) => [entry.id, entry]));

const BUCKET_ORDER = ['learn', 'play', 'create'];
const ACTIVITIES_BY_BUCKET = Object.freeze({
  learn: Object.freeze(DAILY_MISSION_CATALOG.filter((e) => e.bucket === 'learn').map((e) => e.id)),
  play: Object.freeze(DAILY_MISSION_CATALOG.filter((e) => e.bucket === 'play').map((e) => e.id)),
  create: Object.freeze(DAILY_MISSION_CATALOG.filter((e) => e.bucket === 'create').map((e) => e.id)),
});

/**
 * Validate a calendar date string strictly in `YYYY-MM-DD` format.
 * @param {unknown} dateKey
 * @returns {boolean}
 */
export function isValidDateKey(dateKey) {
  if (typeof dateKey !== 'string' || !DATE_KEY_REGEX.test(dateKey)) {
    return false;
  }
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Return true if `activityId` is a known valid Offline KidNet activity ID.
 * @param {unknown} activityId
 * @returns {boolean}
 */
export function isValidActivityId(activityId) {
  return typeof activityId === 'string' && ACTIVITY_BY_ID.has(activityId);
}

/**
 * Look up metadata for a canonical activity ID.
 * @param {string} activityId
 * @returns {{ id: string, bucket: string, route: string, subtab: string, icon: string, labelKey: string } | null}
 */
export function getActivityMeta(activityId) {
  return ACTIVITY_BY_ID.get(activityId) || null;
}

/**
 * Compute a deterministic 32-bit FNV-1a + Murmur3 finalizer hash from a string
 * so adjacent calendar dates mix thoroughly across all bits.
 * @param {string} text
 * @returns {number} Unsigned 32-bit integer
 */
export function hashDateSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Murmur3 fmix32 avalanche
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Build a sanitized set of hidden canonical activity IDs while guaranteeing
 * that at least `DAILY_MISSION_TARGET_COUNT` (3) activities remain eligible.
 * @param {unknown} hiddenActivities
 * @returns {Set<string>}
 */
function buildSafeHiddenSet(hiddenActivities) {
  if (!Array.isArray(hiddenActivities) || hiddenActivities.length === 0) {
    return new Set();
  }
  const maxHidden = DAILY_MISSION_ACTIVITY_IDS.length - DAILY_MISSION_TARGET_COUNT;
  const hiddenSet = new Set();
  for (const id of hiddenActivities) {
    if (isValidActivityId(id) && !hiddenSet.has(id)) {
      hiddenSet.add(id);
      if (hiddenSet.size >= maxHidden) {
        break;
      }
    }
  }
  return hiddenSet;
}

/**
 * Deterministically select 3 unique valid activity IDs for `dateKey`
 * (1 from Learn/Explore, 1 from Play/Logic, 1 from Create/Music),
 * filtered strictly to activities permitted under `ageProfile` and
 * excluding any activity in `hiddenActivities`.
 *
 * @param {string} dateKey Local calendar date (`YYYY-MM-DD`)
 * @param {string} [ageProfile='all'] Caregiver age profile (`'all' | '3-4' | '5-6'`)
 * @param {readonly string[]} [hiddenActivities=[]] Caregiver-hidden activity IDs
 * @returns {string[]} Tuple of 3 unique activity IDs
 */
export function getDailyMissionActivities(dateKey, ageProfile = 'all', hiddenActivities = []) {
  const safeKey = isValidDateKey(dateKey) ? dateKey : '2026-01-01';
  if (!isValidDateKey(dateKey)) {
    console.error('[KidNet DailyMission] Invalid dateKey passed; failing closed to fallback seed:', dateKey);
  }

  const normalizedAge = normalizeAgeProfile(ageProfile);
  const hiddenSet = buildSafeHiddenSet(hiddenActivities);

  const selected = [];
  const chosenSet = new Set();

  for (let bucketIdx = 0; bucketIdx < BUCKET_ORDER.length; bucketIdx += 1) {
    const bucketName = BUCKET_ORDER[bucketIdx];
    const fullPool = ACTIVITIES_BY_BUCKET[bucketName];
    const agePool = filterActivitiesForAge(fullPool, normalizedAge);
    const visibleAgePool = agePool.filter((id) => !hiddenSet.has(id) && !chosenSet.has(id));
    const visibleFullPool = fullPool.filter((id) => !hiddenSet.has(id) && !chosenSet.has(id));

    let pool = visibleAgePool;
    if (pool.length === 0) {
      pool = visibleFullPool;
    }
    if (pool.length === 0) {
      // Bucket is completely hidden by caregiver: draw deterministically from
      // remaining visible activities across all buckets (preferring age-allowed).
      const allAgeVisible = filterActivitiesForAge(DAILY_MISSION_ACTIVITY_IDS, normalizedAge).filter(
        (id) => !hiddenSet.has(id) && !chosenSet.has(id),
      );
      pool =
        allAgeVisible.length > 0
          ? allAgeVisible
          : DAILY_MISSION_ACTIVITY_IDS.filter((id) => !hiddenSet.has(id) && !chosenSet.has(id));
    }
    if (pool.length === 0) {
      pool = fullPool;
    }

    const seed = hashDateSeed(`kidnet-daily-v1:${safeKey}:${bucketName}:${bucketIdx}`);
    const picked = pool[seed % pool.length];
    selected.push(picked);
    chosenSet.add(picked);
  }

  return selected;
}

/**
 * Create a clean initial Daily Mission state record for `dateKey`.
 * @param {string} dateKey
 * @param {number} [totalMissionsCompleted=0]
 * @param {string} [ageProfile='all']
 * @param {readonly string[]} [hiddenActivities=[]]
 * @returns {{
 *   dateKey: string,
 *   activityIds: string[],
 *   completedIds: string[],
 *   bonusClaimed: boolean,
 *   totalMissionsCompleted: number
 * }}
 */
export function createDailyMissionState(
  dateKey,
  totalMissionsCompleted = 0,
  ageProfile = 'all',
  hiddenActivities = [],
) {
  const safeKey = isValidDateKey(dateKey) ? dateKey : '2026-01-01';
  const safeTotal =
    typeof totalMissionsCompleted === 'number' &&
    Number.isInteger(totalMissionsCompleted) &&
    totalMissionsCompleted >= 0
      ? Math.min(100_000, totalMissionsCompleted)
      : 0;
  return {
    dateKey: safeKey,
    activityIds: getDailyMissionActivities(safeKey, ageProfile, hiddenActivities),
    completedIds: [],
    bonusClaimed: false,
    totalMissionsCompleted: safeTotal,
  };
}

/**
 * Strictly validate and sanitize a persisted `dailyMission` object fail-closed,
 * applying calendar day rollover when `todayKey` has advanced and ensuring all
 * activities comply with `ageProfile` and `hiddenActivities`.
 *
 * @param {unknown} rawMission
 * @param {string} todayKey
 * @param {string} [ageProfile='all']
 * @param {readonly string[]} [hiddenActivities=[]]
 * @returns {{
 *   dateKey: string,
 *   activityIds: string[],
 *   completedIds: string[],
 *   bonusClaimed: boolean,
 *   totalMissionsCompleted: number
 * }}
 */
export function sanitizeDailyMissionState(
  rawMission,
  todayKey,
  ageProfile = 'all',
  hiddenActivities = [],
) {
  if (rawMission === undefined) {
    return createDailyMissionState(todayKey, 0, ageProfile, hiddenActivities);
  }
  if (typeof rawMission !== 'object' || rawMission === null || Array.isArray(rawMission)) {
    console.error('[KidNet DailyMission] Corrupted dailyMission payload; failing closed to defaults.');
    return createDailyMissionState(todayKey, 0, ageProfile, hiddenActivities);
  }

  const totalMissionsCompleted =
    typeof rawMission.totalMissionsCompleted === 'number' &&
    Number.isInteger(rawMission.totalMissionsCompleted) &&
    rawMission.totalMissionsCompleted >= 0 &&
    rawMission.totalMissionsCompleted <= 100_000
      ? rawMission.totalMissionsCompleted
      : 0;

  if (!isValidDateKey(rawMission.dateKey) || rawMission.dateKey !== todayKey) {
    // New day (or invalid persisted date): roll over cleanly while preserving lifetime count.
    return createDailyMissionState(todayKey, totalMissionsCompleted, ageProfile, hiddenActivities);
  }

  // Recompute deterministic activities for today so tampered lists cannot inject invalid IDs.
  const deterministicIds = getDailyMissionActivities(todayKey, ageProfile, hiddenActivities);
  const deterministicSet = new Set(deterministicIds);

  const completedSet = new Set();
  if (Array.isArray(rawMission.completedIds)) {
    for (const id of rawMission.completedIds) {
      if (typeof id === 'string' && deterministicSet.has(id)) {
        completedSet.add(id);
      }
    }
  }

  const completedIds = deterministicIds.filter((id) => completedSet.has(id));
  const bonusClaimed =
    typeof rawMission.bonusClaimed === 'boolean' &&
    rawMission.bonusClaimed &&
    completedIds.length === DAILY_MISSION_TARGET_COUNT;

  return {
    dateKey: todayKey,
    activityIds: deterministicIds,
    completedIds,
    bonusClaimed,
    totalMissionsCompleted,
  };
}

/**
 * Pure transition invoked when a child completes a round in `activityId`.
 * Handles midnight rollover, idempotent completion tracking, and once-per-day
 * 3/3 bonus triggering.
 *
 * @param {object} missionState
 * @param {string} activityId
 * @param {string} todayKey
 * @param {string} [ageProfile='all']
 * @param {readonly string[]} [hiddenActivities=[]]
 * @returns {{
 *   state: {
 *     dateKey: string,
 *     activityIds: string[],
 *     completedIds: string[],
 *     bonusClaimed: boolean,
 *     totalMissionsCompleted: number
 *   },
 *   newlyCompletedActivity: boolean,
 *   missionJustCompleted: boolean,
 *   bonusAwarded: boolean
 * }}
 */
export function recordDailyMissionActivity(
  missionState,
  activityId,
  todayKey,
  ageProfile = 'all',
  hiddenActivities = [],
) {
  const current = sanitizeDailyMissionState(missionState, todayKey, ageProfile, hiddenActivities);
  if (
    !isValidActivityId(activityId) ||
    !current.activityIds.includes(activityId) ||
    current.completedIds.includes(activityId)
  ) {
    return {
      state: current,
      newlyCompletedActivity: false,
      missionJustCompleted: false,
      bonusAwarded: false,
    };
  }

  const completedSet = new Set([...current.completedIds, activityId]);
  const nextCompletedIds = current.activityIds.filter((id) => completedSet.has(id));
  const reachedAllThree = nextCompletedIds.length === DAILY_MISSION_TARGET_COUNT;
  const missionJustCompleted = reachedAllThree && !current.bonusClaimed;

  const nextState = {
    dateKey: current.dateKey,
    activityIds: [...current.activityIds],
    completedIds: nextCompletedIds,
    bonusClaimed: current.bonusClaimed || missionJustCompleted,
    totalMissionsCompleted: current.totalMissionsCompleted + (missionJustCompleted ? 1 : 0),
  };

  return {
    state: nextState,
    newlyCompletedActivity: true,
    missionJustCompleted,
    bonusAwarded: missionJustCompleted,
  };
}

/**
 * Build display-ready view items for the Home Screen Daily Mission card.
 * @param {object} missionState
 * @param {Record<string, boolean>} [enabledModules]
 * @returns {{
 *   dateKey: string,
 *   completedCount: number,
 *   targetCount: number,
 *   isComplete: boolean,
 *   bonusClaimed: boolean,
 *   totalMissionsCompleted: number,
 *   items: Array<{
 *     id: string,
 *     route: string,
 *     subtab: string,
 *     icon: string,
 *     labelKey: string,
 *     done: boolean,
 *     moduleEnabled: boolean
 *   }>
 * }}
 */
export function getDailyMissionSummary(missionState, enabledModules = null) {
  const completedSet = new Set(Array.isArray(missionState?.completedIds) ? missionState.completedIds : []);
  const ids = Array.isArray(missionState?.activityIds) ? missionState.activityIds : [];
  const items = ids
    .map((id) => {
      const meta = getActivityMeta(id);
      if (!meta) return null;
      const moduleEnabled =
        !enabledModules || typeof enabledModules[meta.route] !== 'boolean'
          ? true
          : enabledModules[meta.route];
      return {
        id: meta.id,
        route: meta.route,
        subtab: meta.subtab,
        icon: meta.icon,
        labelKey: meta.labelKey,
        done: completedSet.has(meta.id),
        moduleEnabled,
      };
    })
    .filter(Boolean);

  const completedCount = items.filter((item) => item.done).length;
  return {
    dateKey: typeof missionState?.dateKey === 'string' ? missionState.dateKey : '',
    completedCount,
    targetCount: DAILY_MISSION_TARGET_COUNT,
    isComplete: completedCount >= DAILY_MISSION_TARGET_COUNT,
    bonusClaimed: Boolean(missionState?.bonusClaimed),
    totalMissionsCompleted: Number(missionState?.totalMissionsCompleted) || 0,
    items,
  };
}
