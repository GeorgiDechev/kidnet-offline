/**
 * Offline KidNet — PR #14 (Wave 3 FINAL): Interactive Bedtime Stories & Night Auto-Play Mode.
 *
 * Delivers 3 gentle, original BG/EN interactive bedtime stories tailored for
 * ages 3–6 (zero scary elements, calm "Goodnight" endings, 0 new WebP photos):
 *   1. `little_fox` : The Little Fox and the Moon Lantern (forest story)
 *   2. `star_bear`  : The Little Bear Who Flew to the Stars (space story)
 *   3. `magic_dino` : The Little Dinosaur and the Magic River (dinosaur story)
 *
 * Each story is a deterministic 7-scene, 4-step acyclic DAG:
 *   Step 1 (`intro`) -> Choice 1 (2 options) -> Step 2 (`branch_a` | `branch_b`)
 *   -> Choice 2 (2 options) -> Step 3 (`middle_c` | `middle_d`, linear calm wind-down)
 *   -> Step 4 (`ending_a` | `ending_b`, peaceful Goodnight ending)
 *
 * Built-in Night Mode & Listen-Only Auto-Play:
 * - Low-brightness midnight palette without white glare (`prefers-reduced-motion` safe).
 * - Automatically suppresses `sfx.js` micro-effects while Night Mode is active.
 * - Listen-Only Auto-Play waits strictly for `speakKeyAndWait()` completion, then
 *   runs a gentle 4s visual ring countdown before selecting `isAutoDefault` on choice
 *   scenes (or a 1.5s pause on linear scenes), and stops peacefully on endings.
 * - Generation-counter guard + `registerAudioStopHook` + `visibilitychange` cleanup
 *   guarantee zero stale transitions or timer leaks on taps, Break-Time lock,
 *   language switches, or module unmount.
 */

import { getLang, t } from '../core/i18n.js';
import { awardActivityStar } from '../core/state.js';
import {
  registerAudioStopHook,
  speakKeyAndWait,
  stopSpeech,
} from '../core/audio.js';
import { playTap, setSfxSuppressed } from '../core/sfx.js';
import {
  attachMediaBehaviors,
  getPhotoInfo,
} from '../core/media.js';

export const BEDTIME_PREFS_STORAGE_KEY = 'kidnet_bedtime_prefs_v1';
export const AUTO_CHOICE_DELAY_MS = 4000;
export const AUTO_LINEAR_DELAY_MS = 1500;
export const STORY_TOTAL_STEPS = 4;

/** Small crisp inline SVG choice icons (100% offline, 0 external URLs). */
export const CHOICE_ICON_SVGS = Object.freeze({
  firefly: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <circle cx="20" cy="24" r="9" fill="#FDE047" opacity="0.35"/>
    <ellipse cx="14" cy="17" rx="6" ry="3.5" fill="#CBD5E1" opacity="0.85" transform="rotate(-24 14 17)"/>
    <ellipse cx="26" cy="17" rx="6" ry="3.5" fill="#CBD5E1" opacity="0.85" transform="rotate(24 26 17)"/>
    <ellipse cx="20" cy="20" rx="4.5" ry="7.5" fill="#475569"/>
    <circle cx="20" cy="25" r="4" fill="#FACC15"/>
  </svg>`,
  owl: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <ellipse cx="20" cy="22" rx="10" ry="11" fill="#92400E"/>
    <ellipse cx="20" cy="25" rx="6.5" ry="6.5" fill="#FEF3C7"/>
    <circle cx="16" cy="18" r="3.4" fill="#FEF08A"/>
    <circle cx="24" cy="18" r="3.4" fill="#FEF08A"/>
    <circle cx="16" cy="18" r="1.5" fill="#0F172A"/>
    <circle cx="24" cy="18" r="1.5" fill="#0F172A"/>
    <polygon points="20,20 18,23 22,23" fill="#F59E0B"/>
  </svg>`,
  rabbit: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <ellipse cx="16" cy="11" rx="3" ry="7" fill="#E2E8F0"/>
    <ellipse cx="24" cy="11" rx="3" ry="7" fill="#E2E8F0"/>
    <circle cx="20" cy="23" r="9" fill="#F8FAFC"/>
    <circle cx="17" cy="22" r="1.5" fill="#1E293B"/>
    <circle cx="23" cy="22" r="1.5" fill="#1E293B"/>
    <circle cx="20" cy="25" r="1.6" fill="#F472B6"/>
  </svg>`,
  swan: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <path d="M9 28q5-3 11 0t11 0" fill="none" stroke="#38BDF8" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M14 25c0-6 10-6 13 0H14z" fill="#F8FAFC"/>
    <path d="M23 21c0-6 4-10 1-11-2-1-4 1-3 3" fill="none" stroke="#F8FAFC" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="24.5" cy="11.5" r="1.2" fill="#F59E0B"/>
  </svg>`,
  balloon: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <ellipse cx="20" cy="16" rx="9" ry="10" fill="#F59E0B"/>
    <path d="M20 6c-3 4-3 16 0 20M20 6c3 4 3 16 0 20" fill="none" stroke="#FEF08A" stroke-width="2"/>
    <rect x="16.5" y="29" width="7" height="4.5" rx="1.2" fill="#B45309"/>
    <path d="M17 26l1 3M23 26l-1 3" stroke="#CBD5E1" stroke-width="1.4"/>
  </svg>`,
  rocket: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <path d="M20 7c5 4 6 11 5 18H15c-1-7 0-14 5-18z" fill="#E2E8F0"/>
    <circle cx="20" cy="17" r="3.2" fill="#38BDF8"/>
    <path d="M15 22l-4 5h4zM25 22l4 5h-4z" fill="#6366F1"/>
    <path d="M18 26l2 5 2-5z" fill="#FDE047"/>
  </svg>`,
  moon: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <path d="M24 9a11 11 0 1 0 6 19 9 9 0 1 1-6-19z" fill="#FDE68A"/>
    <circle cx="29" cy="13" r="1.8" fill="#FEF9C3"/>
  </svg>`,
  saturn: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <ellipse cx="20" cy="20" rx="14" ry="4.5" fill="none" stroke="#FDE68A" stroke-width="2.6" transform="rotate(-18 20 20)"/>
    <circle cx="20" cy="20" r="7.5" fill="#F59E0B"/>
  </svg>`,
  waterfall: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <rect x="13" y="9" width="14" height="19" rx="5" fill="#38BDF8"/>
    <path d="M17 12v14M23 11v15" stroke="#E0F2FE" stroke-width="2" stroke-linecap="round"/>
    <path d="M9 29q5-3 11 0t11 0" fill="none" stroke="#7DD3FC" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,
  music: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <path d="M16 26V13l12-3v13" fill="none" stroke="#FDE047" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="14" cy="26" r="3.4" fill="#FDE047"/>
    <circle cx="26" cy="23" r="3.4" fill="#FDE047"/>
  </svg>`,
  leaf: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <path d="M11 28c0-11 7-17 18-17 0 10-6 17-18 17z" fill="#4ADE80"/>
    <path d="M12 27l12-12" stroke="#DCFCE7" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  river: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#1E293B"/>
    <path d="M8 16q6-4 12 0t12 0M8 23q6-4 12 0t12 0M10 29q5-3 10 0t10 0" fill="none" stroke="#60A5FA" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
});

/**
 * Helper to build a calm midnight sky SVG wrapper with soft glowing stars & moon.
 * All artwork is 100% inline SVG (0 external URLs, 0 extra image bytes).
 * @param {string} innerContent
 * @param {{ skyTop?: string, skyBottom?: string, moonX?: number, moonY?: number }} [opts]
 * @returns {string}
 */
function wrapNightSceneSvg(innerContent, opts = {}) {
  const skyTop = opts.skyTop || '#0B132B';
  const skyBottom = opts.skyBottom || '#1C2541';
  const moonX = opts.moonX ?? 268;
  const moonY = opts.moonY ?? 48;
  return `<svg viewBox="0 0 340 210" width="340" height="210" class="bedtime-svg-art" aria-hidden="true">
    <rect x="0" y="0" width="340" height="210" rx="18" fill="${skyTop}"/>
    <rect x="0" y="96" width="340" height="114" rx="0" fill="${skyBottom}" opacity="0.65"/>
    <circle cx="42" cy="36" r="2.2" fill="#FEF08A" opacity="0.9"/>
    <circle cx="96" cy="24" r="1.8" fill="#E0F2FE" opacity="0.8"/>
    <circle cx="152" cy="42" r="2.4" fill="#FEF9C3" opacity="0.85"/>
    <circle cx="208" cy="28" r="1.7" fill="#E0F2FE" opacity="0.8"/>
    <circle cx="308" cy="34" r="2.1" fill="#FEF08A" opacity="0.85"/>
    <circle cx="64" cy="72" r="1.6" fill="#FFFFFF" opacity="0.65"/>
    <circle cx="292" cy="78" r="1.8" fill="#FEF08A" opacity="0.7"/>
    <circle cx="${moonX}" cy="${moonY}" r="32" fill="#FDE68A" opacity="0.16"/>
    <path d="M${moonX + 6} ${moonY - 18}a18 18 0 1 0 10 32 14 14 0 1 1-10-32z" fill="#FDE68A"/>
    ${innerContent}
  </svg>`;
}

/** Cozy inline SVG night illustrations used as fallback & night artwork across all 3 stories. */
export const STORY_SVG_SCENES = Object.freeze({
  // Story 1: Little Fox & Moon Lantern
  fox_moon_lantern: wrapNightSceneSvg(`
    <path d="M0 165 Q90 135 180 158 T340 152 L340 210 L0 210 Z" fill="#1B3B36"/>
    <polygon points="48,162 66,104 84,162" fill="#134E4A"/>
    <polygon points="264,158 286,96 308,158" fill="#134E4A"/>
    <ellipse cx="150" cy="158" rx="28" ry="20" fill="#EA580C"/>
    <circle cx="156" cy="134" r="17" fill="#F97316"/>
    <polygon points="143,124 147,108 156,122" fill="#EA580C"/>
    <polygon points="160,122 170,108 172,125" fill="#EA580C"/>
    <ellipse cx="156" cy="140" rx="11" ry="8" fill="#FEF3C7"/>
    <circle cx="150" cy="133" r="2" fill="#1E293B"/>
    <circle cx="162" cy="133" r="2" fill="#1E293B"/>
    <path d="M124 162 Q104 150 112 138 Q128 144 134 158 Z" fill="#FB923C"/>
    <circle cx="198" cy="140" r="20" fill="#FDE047" opacity="0.28"/>
    <rect x="190" y="130" width="16" height="20" rx="5" fill="#FDE68A" stroke="#F59E0B" stroke-width="2"/>
    <path d="M170 144 L190 136" stroke="#CBD5E1" stroke-width="2.2" stroke-linecap="round"/>
  `),
  fox_fireflies: wrapNightSceneSvg(`
    <path d="M0 162 Q120 136 220 158 T340 148 L340 210 L0 210 Z" fill="#163832"/>
    <circle cx="95" cy="112" r="12" fill="#FDE047" opacity="0.3"/><circle cx="95" cy="112" r="4" fill="#FEF08A"/>
    <circle cx="164" cy="94" r="14" fill="#FDE047" opacity="0.32"/><circle cx="164" cy="94" r="4.5" fill="#FEF08A"/>
    <circle cx="228" cy="118" r="12" fill="#FDE047" opacity="0.28"/><circle cx="228" cy="118" r="4" fill="#FEF08A"/>
    <circle cx="136" cy="138" r="10" fill="#FDE047" opacity="0.26"/><circle cx="136" cy="138" r="3.5" fill="#FEF08A"/>
    <ellipse cx="176" cy="166" rx="22" ry="15" fill="#EA580C"/>
    <circle cx="182" cy="148" r="13" fill="#F97316"/>
    <circle cx="186" cy="146" r="1.8" fill="#1E293B"/>
  `),
  fox_owl: wrapNightSceneSvg(`
    <path d="M0 170 Q140 150 340 168 L340 210 L0 210 Z" fill="#163832"/>
    <path d="M20 110 Q110 92 210 108" fill="none" stroke="#5C4033" stroke-width="10" stroke-linecap="round"/>
    <ellipse cx="144" cy="92" rx="18" ry="22" fill="#92400E"/>
    <ellipse cx="144" cy="98" rx="11" ry="12" fill="#FEF3C7"/>
    <circle cx="138" cy="86" r="4.5" fill="#FEF08A"/><circle cx="138" cy="86" r="2" fill="#0F172A"/>
    <circle cx="150" cy="86" r="4.5" fill="#FEF08A"/><circle cx="150" cy="86" r="2" fill="#0F172A"/>
    <polygon points="144,90 141,94 147,94" fill="#F59E0B"/>
    <ellipse cx="212" cy="168" rx="22" ry="14" fill="#EA580C"/>
    <circle cx="204" cy="152" r="13" fill="#F97316"/>
  `),
  fox_meadow: wrapNightSceneSvg(`
    <path d="M0 154 Q170 130 340 156 L340 210 L0 210 Z" fill="#1B4332"/>
    <ellipse cx="118" cy="158" rx="18" ry="13" fill="#E2E8F0"/>
    <circle cx="128" cy="142" r="11" fill="#F8FAFC"/>
    <ellipse cx="124" cy="128" rx="3.2" ry="9" fill="#E2E8F0"/>
    <ellipse cx="132" cy="128" rx="3.2" ry="9" fill="#E2E8F0"/>
    <ellipse cx="216" cy="160" rx="22" ry="15" fill="#EA580C"/>
    <circle cx="206" cy="144" r="13" fill="#F97316"/>
    <circle cx="170" cy="154" r="14" fill="#FDE047" opacity="0.25"/>
    <rect x="164" y="146" width="12" height="15" rx="4" fill="#FDE68A"/>
  `),
  fox_brook: wrapNightSceneSvg(`
    <path d="M0 150 Q160 136 340 150 L340 210 L0 210 Z" fill="#1E3A5F"/>
    <path d="M24 176 Q95 166 168 176 T316 176" fill="none" stroke="#7DD3FC" stroke-width="3" opacity="0.65" stroke-linecap="round"/>
    <path d="M132 162c4-14 28-14 34 0H132z" fill="#F8FAFC"/>
    <path d="M162 154c2-11 10-16 6-19-4-2-7 1-6 5" fill="none" stroke="#F8FAFC" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="238" cy="154" rx="20" ry="13" fill="#EA580C"/>
    <circle cx="228" cy="140" r="12" fill="#F97316"/>
  `),
  fox_goodnight_moon: wrapNightSceneSvg(`
    <path d="M0 162 Q170 136 340 164 L340 210 L0 210 Z" fill="#1B4332"/>
    <ellipse cx="170" cy="166" rx="46" ry="22" fill="#2D6A4F"/>
    <ellipse cx="168" cy="160" rx="28" ry="16" fill="#EA580C"/>
    <circle cx="186" cy="152" r="14" fill="#F97316"/>
    <path d="M180 152 Q184 156 188 152" fill="none" stroke="#1E293B" stroke-width="2" stroke-linecap="round"/>
    <text x="210" y="128" fill="#FEF08A" font-size="16" font-weight="800">z</text>
    <text x="224" y="114" fill="#FDE68A" font-size="13" font-weight="800">z</text>
  `, { moonX: 168, moonY: 56 }),
  fox_goodnight_stars: wrapNightSceneSvg(`
    <path d="M0 112 Q90 80 180 104 T340 94" fill="none" stroke="#34D399" stroke-width="14" opacity="0.22" stroke-linecap="round"/>
    <path d="M0 164 Q170 144 340 164 L340 210 L0 210 Z" fill="#163832"/>
    <ellipse cx="170" cy="164" rx="34" ry="18" fill="#EA580C"/>
    <circle cx="190" cy="156" r="14" fill="#F97316"/>
    <path d="M184 156 Q188 160 192 156" fill="none" stroke="#1E293B" stroke-width="2" stroke-linecap="round"/>
    <text x="214" y="132" fill="#FEF08A" font-size="16" font-weight="800">z</text>
    <text x="228" y="118" fill="#BAE6FD" font-size="13" font-weight="800">z</text>
  `),

  // Story 2: Little Bear Who Flew to the Stars
  bear_starry_window: wrapNightSceneSvg(`
    <rect x="64" y="124" width="212" height="86" rx="14" fill="#233054"/>
    <circle cx="170" cy="128" r="24" fill="#92400E"/>
    <circle cx="152" cy="110" r="8" fill="#78350F"/>
    <circle cx="188" cy="110" r="8" fill="#78350F"/>
    <ellipse cx="170" cy="134" rx="11" ry="8" fill="#FDE68A"/>
    <circle cx="162" cy="124" r="2.4" fill="#0F172A"/>
    <circle cx="178" cy="124" r="2.4" fill="#0F172A"/>
    <circle cx="170" cy="131" r="3" fill="#451A03"/>
    <ellipse cx="170" cy="176" rx="36" ry="26" fill="#6366F1"/>
  `),
  bear_balloon: wrapNightSceneSvg(`
    <path d="M30 170 Q80 154 130 170 T250 170 T340 166 L340 210 L0 210 Z" fill="#1E293B" opacity="0.7"/>
    <ellipse cx="170" cy="84" rx="40" ry="44" fill="#F59E0B"/>
    <path d="M170 40c-14 16-14 72 0 88M170 40c14 16 14 72 0 88" fill="none" stroke="#FEF08A" stroke-width="4"/>
    <path d="M154 126 L158 148 M186 126 L182 148" stroke="#CBD5E1" stroke-width="2.4"/>
    <circle cx="170" cy="144" r="12" fill="#92400E"/>
    <rect x="150" y="148" width="40" height="24" rx="6" fill="#B45309"/>
  `),
  bear_rocket: wrapNightSceneSvg(`
    <path d="M170 44c22 18 26 48 22 84h-44c-4-36 0-66 22-84z" fill="#E2E8F0"/>
    <circle cx="170" cy="86" r="16" fill="#1E3A8A" stroke="#94A3B8" stroke-width="3"/>
    <circle cx="170" cy="88" r="10" fill="#92400E"/>
    <path d="M148 112l-18 22h18zM192 112l18 22h-18z" fill="#6366F1"/>
    <path d="M160 128l10 26 10-26z" fill="#FDE047"/>
  `),
  bear_moon: wrapNightSceneSvg(`
    <circle cx="170" cy="126" r="56" fill="#FDE68A" stroke="#F59E0B" stroke-width="3"/>
    <circle cx="146" cy="112" r="10" fill="#FCD34D" opacity="0.7"/>
    <circle cx="194" cy="138" r="13" fill="#FCD34D" opacity="0.7"/>
    <circle cx="170" cy="82" r="14" fill="#92400E"/>
    <circle cx="158" cy="70" r="5" fill="#78350F"/>
    <circle cx="182" cy="70" r="5" fill="#78350F"/>
    <ellipse cx="170" cy="102" rx="16" ry="12" fill="#78350F"/>
  `, { moonX: 300, moonY: 36 }),
  bear_saturn: wrapNightSceneSvg(`
    <ellipse cx="170" cy="116" rx="92" ry="22" fill="none" stroke="#FDE68A" stroke-width="10" transform="rotate(-14 170 116)"/>
    <circle cx="170" cy="116" r="38" fill="#EAB308"/>
    <path d="M84 138 A92 22 -14 0 0 256 94" fill="none" stroke="#FCD34D" stroke-width="8" stroke-linecap="round"/>
    <circle cx="118" cy="96" r="12" fill="#92400E"/>
  `),
  bear_goodnight_clouds: wrapNightSceneSvg(`
    <path d="M64 156h212a28 28 0 0 0 4-54 38 38 0 0 0-72-12 34 34 0 0 0-66 4 30 30 0 0 0-78 62z" fill="#CBD5E1" opacity="0.9"/>
    <circle cx="170" cy="122" r="18" fill="#92400E"/>
    <circle cx="155" cy="108" r="6" fill="#78350F"/>
    <circle cx="185" cy="108" r="6" fill="#78350F"/>
    <path d="M162 124 Q166 128 170 124 M174 124 Q178 128 182 124" fill="none" stroke="#FEF3C7" stroke-width="2" stroke-linecap="round"/>
    <text x="206" y="102" fill="#FEF08A" font-size="16" font-weight="800">z</text>
    <text x="220" y="88" fill="#E0E7FF" font-size="13" font-weight="800">z</text>
  `),
  bear_goodnight_aurora: wrapNightSceneSvg(`
    <path d="M0 98 Q85 60 170 92 T340 80" fill="none" stroke="#34D399" stroke-width="18" opacity="0.28" stroke-linecap="round"/>
    <path d="M0 118 Q110 82 210 112 T340 100" fill="none" stroke="#818CF8" stroke-width="14" opacity="0.28" stroke-linecap="round"/>
    <ellipse cx="170" cy="166" rx="80" ry="26" fill="#334155"/>
    <circle cx="170" cy="144" r="18" fill="#92400E"/>
    <path d="M162 146 Q166 150 170 146 M174 146 Q178 150 182 146" fill="none" stroke="#FEF3C7" stroke-width="2" stroke-linecap="round"/>
    <text x="206" y="124" fill="#FEF08A" font-size="16" font-weight="800">z</text>
  `),

  // Story 3: Little Dinosaur & Magic River
  dino_valley_dusk: wrapNightSceneSvg(`
    <path d="M0 156 Q110 132 220 152 T340 148 L340 210 L0 210 Z" fill="#1E3A5F"/>
    <path d="M0 176 Q170 158 340 176 L340 210 L0 210 Z" fill="#1B4332"/>
    <ellipse cx="152" cy="160" rx="30" ry="18" fill="#4ADE80"/>
    <path d="M170 152 Q180 116 196 112" fill="none" stroke="#4ADE80" stroke-width="14" stroke-linecap="round"/>
    <circle cx="200" cy="110" r="12" fill="#4ADE80"/>
    <circle cx="204" cy="108" r="2.2" fill="#0F172A"/>
    <path d="M124 162 Q104 168 96 158" fill="none" stroke="#22C55E" stroke-width="10" stroke-linecap="round"/>
  `),
  dino_waterfall: wrapNightSceneSvg(`
    <rect x="208" y="88" width="52" height="90" rx="14" fill="#38BDF8" opacity="0.75"/>
    <path d="M224 98v74M244 96v76" stroke="#E0F2FE" stroke-width="3.5" stroke-linecap="round" opacity="0.8"/>
    <path d="M0 166 Q170 152 340 168 L340 210 L0 210 Z" fill="#1E3A5F"/>
    <ellipse cx="122" cy="162" rx="26" ry="16" fill="#4ADE80"/>
    <path d="M140 154 Q148 122 162 120" fill="none" stroke="#4ADE80" stroke-width="12" stroke-linecap="round"/>
    <circle cx="166" cy="118" r="10" fill="#4ADE80"/>
  `),
  dino_song: wrapNightSceneSvg(`
    <path d="M0 164 Q170 144 340 164 L340 210 L0 210 Z" fill="#1B4332"/>
    <ellipse cx="144" cy="158" rx="28" ry="18" fill="#38BDF8"/>
    <path d="M164 148 Q174 120 188 118" fill="none" stroke="#38BDF8" stroke-width="12" stroke-linecap="round"/>
    <circle cx="192" cy="116" r="11" fill="#38BDF8"/>
    <path d="M188 108 L170 96" stroke="#0284C7" stroke-width="7" stroke-linecap="round"/>
    <text x="214" y="102" fill="#FEF08A" font-size="20">♪</text>
    <text x="234" y="86" fill="#BAE6FD" font-size="16">♫</text>
  `),
  dino_triceratops: wrapNightSceneSvg(`
    <path d="M0 164 Q170 142 340 164 L340 210 L0 210 Z" fill="#1B4332"/>
    <ellipse cx="164" cy="154" rx="34" ry="20" fill="#2DD4BF"/>
    <circle cx="204" cy="142" r="20" fill="#14B8A6"/>
    <circle cx="212" cy="146" r="14" fill="#2DD4BF"/>
    <path d="M222 140 L236 134 M222 148 L234 146" stroke="#FEF9C3" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="214" cy="143" r="2" fill="#0F172A"/>
  `),
  dino_river: wrapNightSceneSvg(`
    <path d="M0 146 Q170 132 340 146 L340 210 L0 210 Z" fill="#1E3A8A"/>
    <path d="M28 176 Q100 166 172 176 T312 176" fill="none" stroke="#93C5FD" stroke-width="3" opacity="0.7" stroke-linecap="round"/>
    <ellipse cx="168" cy="154" rx="34" ry="14" fill="#60A5FA"/>
    <path d="M192 148 Q206 112 224 108" fill="none" stroke="#60A5FA" stroke-width="10" stroke-linecap="round"/>
    <circle cx="228" cy="108" r="9" fill="#60A5FA"/>
  `),
  dino_goodnight_nest: wrapNightSceneSvg(`
    <path d="M0 164 Q170 144 340 164 L340 210 L0 210 Z" fill="#163832"/>
    <ellipse cx="170" cy="166" rx="54" ry="22" fill="#2D6A4F"/>
    <ellipse cx="168" cy="158" rx="30" ry="15" fill="#4ADE80"/>
    <circle cx="192" cy="150" r="12" fill="#4ADE80"/>
    <path d="M188 150 Q192 154 196 150" fill="none" stroke="#0F172A" stroke-width="2" stroke-linecap="round"/>
    <text x="212" y="130" fill="#FEF08A" font-size="16" font-weight="800">z</text>
    <text x="226" y="116" fill="#BAE6FD" font-size="13" font-weight="800">z</text>
  `),
  dino_goodnight_river: wrapNightSceneSvg(`
    <path d="M0 146 Q170 136 340 146 L340 210 L0 210 Z" fill="#1E3A5F"/>
    <ellipse cx="170" cy="172" rx="64" ry="14" fill="#FDE68A" opacity="0.22"/>
    <ellipse cx="122" cy="154" rx="26" ry="14" fill="#4ADE80"/>
    <circle cx="144" cy="146" r="11" fill="#4ADE80"/>
    <path d="M140 146 Q144 150 148 146" fill="none" stroke="#0F172A" stroke-width="2" stroke-linecap="round"/>
    <text x="162" y="128" fill="#FEF08A" font-size="16" font-weight="800">z</text>
  `, { moonX: 170, moonY: 54 }),
});

/**
 * 3 original, calm, 7-scene interactive bedtime stories (BG/EN).
 * Every `photoId` reuses an existing verified WebP asset in `assets/photos/manifest.json`
 * (0 new WebP images added in PR #14).
 */
export const BEDTIME_STORIES = Object.freeze([
  Object.freeze({
    id: 'little_fox',
    theme: 'forest',
    coverPhotoId: 'animals.firefly',
    coverSvgScene: 'fox_moon_lantern',
    titleKey: 'explore.bedtimeStories.stories.little_fox.title',
    subtitleKey: 'explore.bedtimeStories.stories.little_fox.subtitle',
    titleAudioKey: 'explore.bedtimeStories.stories.little_fox.title',
    startSceneId: 'intro',
    scenes: Object.freeze({
      intro: Object.freeze({
        id: 'intro',
        step: 1,
        audioKey: 'explore.bedtimeStories.stories.little_fox.scenes.intro',
        textKey: 'explore.bedtimeStories.stories.little_fox.scenes.intro',
        photoId: 'nature_wonders.rainforest',
        svgScene: 'fox_moon_lantern',
        isEnding: false,
        nextSceneId: null,
        choices: Object.freeze([
          Object.freeze({
            id: 'follow_fireflies',
            labelKey: 'explore.bedtimeStories.stories.little_fox.choices.follow_fireflies',
            iconSvg: CHOICE_ICON_SVGS.firefly,
            nextSceneId: 'branch_a',
            isAutoDefault: true,
          }),
          Object.freeze({
            id: 'ask_owl',
            labelKey: 'explore.bedtimeStories.stories.little_fox.choices.ask_owl',
            iconSvg: CHOICE_ICON_SVGS.owl,
            nextSceneId: 'branch_b',
            isAutoDefault: false,
          }),
        ]),
      }),
      branch_a: Object.freeze({
        id: 'branch_a',
        step: 2,
        audioKey: 'explore.bedtimeStories.stories.little_fox.scenes.branch_a',
        textKey: 'explore.bedtimeStories.stories.little_fox.scenes.branch_a',
        photoId: 'animals.firefly',
        svgScene: 'fox_fireflies',
        isEnding: false,
        nextSceneId: null,
        choices: Object.freeze([
          Object.freeze({
            id: 'visit_rabbit',
            labelKey: 'explore.bedtimeStories.stories.little_fox.choices.visit_rabbit',
            iconSvg: CHOICE_ICON_SVGS.rabbit,
            nextSceneId: 'middle_c',
            isAutoDefault: true,
          }),
          Object.freeze({
            id: 'visit_swan',
            labelKey: 'explore.bedtimeStories.stories.little_fox.choices.visit_swan',
            iconSvg: CHOICE_ICON_SVGS.swan,
            nextSceneId: 'middle_d',
            isAutoDefault: false,
          }),
        ]),
      }),
      branch_b: Object.freeze({
        id: 'branch_b',
        step: 2,
        audioKey: 'explore.bedtimeStories.stories.little_fox.scenes.branch_b',
        textKey: 'explore.bedtimeStories.stories.little_fox.scenes.branch_b',
        photoId: 'animals.owl',
        svgScene: 'fox_owl',
        isEnding: false,
        nextSceneId: null,
        choices: Object.freeze([
          Object.freeze({
            id: 'visit_rabbit',
            labelKey: 'explore.bedtimeStories.stories.little_fox.choices.visit_rabbit',
            iconSvg: CHOICE_ICON_SVGS.rabbit,
            nextSceneId: 'middle_c',
            isAutoDefault: true,
          }),
          Object.freeze({
            id: 'visit_swan',
            labelKey: 'explore.bedtimeStories.stories.little_fox.choices.visit_swan',
            iconSvg: CHOICE_ICON_SVGS.swan,
            nextSceneId: 'middle_d',
            isAutoDefault: false,
          }),
        ]),
      }),
      middle_c: Object.freeze({
        id: 'middle_c',
        step: 3,
        audioKey: 'explore.bedtimeStories.stories.little_fox.scenes.middle_c',
        textKey: 'explore.bedtimeStories.stories.little_fox.scenes.middle_c',
        photoId: 'animals.rabbit',
        svgScene: 'fox_meadow',
        isEnding: false,
        nextSceneId: 'ending_a',
        choices: Object.freeze([]),
      }),
      middle_d: Object.freeze({
        id: 'middle_d',
        step: 3,
        audioKey: 'explore.bedtimeStories.stories.little_fox.scenes.middle_d',
        textKey: 'explore.bedtimeStories.stories.little_fox.scenes.middle_d',
        photoId: 'animals.swan',
        svgScene: 'fox_brook',
        isEnding: false,
        nextSceneId: 'ending_b',
        choices: Object.freeze([]),
      }),
      ending_a: Object.freeze({
        id: 'ending_a',
        step: 4,
        audioKey: 'explore.bedtimeStories.stories.little_fox.scenes.ending_a',
        textKey: 'explore.bedtimeStories.stories.little_fox.scenes.ending_a',
        photoId: 'space.moon',
        svgScene: 'fox_goodnight_moon',
        isEnding: true,
        nextSceneId: null,
        choices: Object.freeze([]),
      }),
      ending_b: Object.freeze({
        id: 'ending_b',
        step: 4,
        audioKey: 'explore.bedtimeStories.stories.little_fox.scenes.ending_b',
        textKey: 'explore.bedtimeStories.stories.little_fox.scenes.ending_b',
        photoId: 'space.aurora',
        svgScene: 'fox_goodnight_stars',
        isEnding: true,
        nextSceneId: null,
        choices: Object.freeze([]),
      }),
    }),
  }),

  Object.freeze({
    id: 'star_bear',
    theme: 'space',
    coverPhotoId: 'animals.bear',
    coverSvgScene: 'bear_starry_window',
    titleKey: 'explore.bedtimeStories.stories.star_bear.title',
    subtitleKey: 'explore.bedtimeStories.stories.star_bear.subtitle',
    titleAudioKey: 'explore.bedtimeStories.stories.star_bear.title',
    startSceneId: 'intro',
    scenes: Object.freeze({
      intro: Object.freeze({
        id: 'intro',
        step: 1,
        audioKey: 'explore.bedtimeStories.stories.star_bear.scenes.intro',
        textKey: 'explore.bedtimeStories.stories.star_bear.scenes.intro',
        photoId: 'animals.bear',
        svgScene: 'bear_starry_window',
        isEnding: false,
        nextSceneId: null,
        choices: Object.freeze([
          Object.freeze({
            id: 'fly_balloon',
            labelKey: 'explore.bedtimeStories.stories.star_bear.choices.fly_balloon',
            iconSvg: CHOICE_ICON_SVGS.balloon,
            nextSceneId: 'branch_a',
            isAutoDefault: true,
          }),
          Object.freeze({
            id: 'fly_rocket',
            labelKey: 'explore.bedtimeStories.stories.star_bear.choices.fly_rocket',
            iconSvg: CHOICE_ICON_SVGS.rocket,
            nextSceneId: 'branch_b',
            isAutoDefault: false,
          }),
        ]),
      }),
      branch_a: Object.freeze({
        id: 'branch_a',
        step: 2,
        audioKey: 'explore.bedtimeStories.stories.star_bear.scenes.branch_a',
        textKey: 'explore.bedtimeStories.stories.star_bear.scenes.branch_a',
        photoId: 'vehicles.hot_air_balloon',
        svgScene: 'bear_balloon',
        isEnding: false,
        nextSceneId: null,
        choices: Object.freeze([
          Object.freeze({
            id: 'visit_moon',
            labelKey: 'explore.bedtimeStories.stories.star_bear.choices.visit_moon',
            iconSvg: CHOICE_ICON_SVGS.moon,
            nextSceneId: 'middle_c',
            isAutoDefault: true,
          }),
          Object.freeze({
            id: 'visit_saturn',
            labelKey: 'explore.bedtimeStories.stories.star_bear.choices.visit_saturn',
            iconSvg: CHOICE_ICON_SVGS.saturn,
            nextSceneId: 'middle_d',
            isAutoDefault: false,
          }),
        ]),
      }),
      branch_b: Object.freeze({
        id: 'branch_b',
        step: 2,
        audioKey: 'explore.bedtimeStories.stories.star_bear.scenes.branch_b',
        textKey: 'explore.bedtimeStories.stories.star_bear.scenes.branch_b',
        photoId: 'vehicles.rocket',
        svgScene: 'bear_rocket',
        isEnding: false,
        nextSceneId: null,
        choices: Object.freeze([
          Object.freeze({
            id: 'visit_moon',
            labelKey: 'explore.bedtimeStories.stories.star_bear.choices.visit_moon',
            iconSvg: CHOICE_ICON_SVGS.moon,
            nextSceneId: 'middle_c',
            isAutoDefault: true,
          }),
          Object.freeze({
            id: 'visit_saturn',
            labelKey: 'explore.bedtimeStories.stories.star_bear.choices.visit_saturn',
            iconSvg: CHOICE_ICON_SVGS.saturn,
            nextSceneId: 'middle_d',
            isAutoDefault: false,
          }),
        ]),
      }),
      middle_c: Object.freeze({
        id: 'middle_c',
        step: 3,
        audioKey: 'explore.bedtimeStories.stories.star_bear.scenes.middle_c',
        textKey: 'explore.bedtimeStories.stories.star_bear.scenes.middle_c',
        photoId: 'space.moon',
        svgScene: 'bear_moon',
        isEnding: false,
        nextSceneId: 'ending_a',
        choices: Object.freeze([]),
      }),
      middle_d: Object.freeze({
        id: 'middle_d',
        step: 3,
        audioKey: 'explore.bedtimeStories.stories.star_bear.scenes.middle_d',
        textKey: 'explore.bedtimeStories.stories.star_bear.scenes.middle_d',
        photoId: 'space.saturn',
        svgScene: 'bear_saturn',
        isEnding: false,
        nextSceneId: 'ending_b',
        choices: Object.freeze([]),
      }),
      ending_a: Object.freeze({
        id: 'ending_a',
        step: 4,
        audioKey: 'explore.bedtimeStories.stories.star_bear.scenes.ending_a',
        textKey: 'explore.bedtimeStories.stories.star_bear.scenes.ending_a',
        photoId: 'space.milky_way',
        svgScene: 'bear_goodnight_clouds',
        isEnding: true,
        nextSceneId: null,
        choices: Object.freeze([]),
      }),
      ending_b: Object.freeze({
        id: 'ending_b',
        step: 4,
        audioKey: 'explore.bedtimeStories.stories.star_bear.scenes.ending_b',
        textKey: 'explore.bedtimeStories.stories.star_bear.scenes.ending_b',
        photoId: 'space.aurora',
        svgScene: 'bear_goodnight_aurora',
        isEnding: true,
        nextSceneId: null,
        choices: Object.freeze([]),
      }),
    }),
  }),

  Object.freeze({
    id: 'magic_dino',
    theme: 'dinosaur',
    coverPhotoId: 'dinosaurs.brachiosaurus',
    coverSvgScene: 'dino_valley_dusk',
    titleKey: 'explore.bedtimeStories.stories.magic_dino.title',
    subtitleKey: 'explore.bedtimeStories.stories.magic_dino.subtitle',
    titleAudioKey: 'explore.bedtimeStories.stories.magic_dino.title',
    startSceneId: 'intro',
    scenes: Object.freeze({
      intro: Object.freeze({
        id: 'intro',
        step: 1,
        audioKey: 'explore.bedtimeStories.stories.magic_dino.scenes.intro',
        textKey: 'explore.bedtimeStories.stories.magic_dino.scenes.intro',
        photoId: 'dinosaurs.brachiosaurus',
        svgScene: 'dino_valley_dusk',
        isEnding: false,
        nextSceneId: null,
        choices: Object.freeze([
          Object.freeze({
            id: 'listen_waterfall',
            labelKey: 'explore.bedtimeStories.stories.magic_dino.choices.listen_waterfall',
            iconSvg: CHOICE_ICON_SVGS.waterfall,
            nextSceneId: 'branch_a',
            isAutoDefault: true,
          }),
          Object.freeze({
            id: 'hear_song',
            labelKey: 'explore.bedtimeStories.stories.magic_dino.choices.hear_song',
            iconSvg: CHOICE_ICON_SVGS.music,
            nextSceneId: 'branch_b',
            isAutoDefault: false,
          }),
        ]),
      }),
      branch_a: Object.freeze({
        id: 'branch_a',
        step: 2,
        audioKey: 'explore.bedtimeStories.stories.magic_dino.scenes.branch_a',
        textKey: 'explore.bedtimeStories.stories.magic_dino.scenes.branch_a',
        photoId: 'nature_wonders.waterfall',
        svgScene: 'dino_waterfall',
        isEnding: false,
        nextSceneId: null,
        choices: Object.freeze([
          Object.freeze({
            id: 'meet_triceratops',
            labelKey: 'explore.bedtimeStories.stories.magic_dino.choices.meet_triceratops',
            iconSvg: CHOICE_ICON_SVGS.leaf,
            nextSceneId: 'middle_c',
            isAutoDefault: true,
          }),
          Object.freeze({
            id: 'watch_river',
            labelKey: 'explore.bedtimeStories.stories.magic_dino.choices.watch_river',
            iconSvg: CHOICE_ICON_SVGS.river,
            nextSceneId: 'middle_d',
            isAutoDefault: false,
          }),
        ]),
      }),
      branch_b: Object.freeze({
        id: 'branch_b',
        step: 2,
        audioKey: 'explore.bedtimeStories.stories.magic_dino.scenes.branch_b',
        textKey: 'explore.bedtimeStories.stories.magic_dino.scenes.branch_b',
        photoId: 'dinosaurs.parasaurolophus',
        svgScene: 'dino_song',
        isEnding: false,
        nextSceneId: null,
        choices: Object.freeze([
          Object.freeze({
            id: 'meet_triceratops',
            labelKey: 'explore.bedtimeStories.stories.magic_dino.choices.meet_triceratops',
            iconSvg: CHOICE_ICON_SVGS.leaf,
            nextSceneId: 'middle_c',
            isAutoDefault: true,
          }),
          Object.freeze({
            id: 'watch_river',
            labelKey: 'explore.bedtimeStories.stories.magic_dino.choices.watch_river',
            iconSvg: CHOICE_ICON_SVGS.river,
            nextSceneId: 'middle_d',
            isAutoDefault: false,
          }),
        ]),
      }),
      middle_c: Object.freeze({
        id: 'middle_c',
        step: 3,
        audioKey: 'explore.bedtimeStories.stories.magic_dino.scenes.middle_c',
        textKey: 'explore.bedtimeStories.stories.magic_dino.scenes.middle_c',
        photoId: 'dinosaurs.triceratops',
        svgScene: 'dino_triceratops',
        isEnding: false,
        nextSceneId: 'ending_a',
        choices: Object.freeze([]),
      }),
      middle_d: Object.freeze({
        id: 'middle_d',
        step: 3,
        audioKey: 'explore.bedtimeStories.stories.magic_dino.scenes.middle_d',
        textKey: 'explore.bedtimeStories.stories.magic_dino.scenes.middle_d',
        photoId: 'dinosaurs.plesiosaurus',
        svgScene: 'dino_river',
        isEnding: false,
        nextSceneId: 'ending_b',
        choices: Object.freeze([]),
      }),
      ending_a: Object.freeze({
        id: 'ending_a',
        step: 4,
        audioKey: 'explore.bedtimeStories.stories.magic_dino.scenes.ending_a',
        textKey: 'explore.bedtimeStories.stories.magic_dino.scenes.ending_a',
        photoId: 'dinosaurs.stegosaurus',
        svgScene: 'dino_goodnight_nest',
        isEnding: true,
        nextSceneId: null,
        choices: Object.freeze([]),
      }),
      ending_b: Object.freeze({
        id: 'ending_b',
        step: 4,
        audioKey: 'explore.bedtimeStories.stories.magic_dino.scenes.ending_b',
        textKey: 'explore.bedtimeStories.stories.magic_dino.scenes.ending_b',
        photoId: 'space.moon',
        svgScene: 'dino_goodnight_river',
        isEnding: true,
        nextSceneId: null,
        choices: Object.freeze([]),
      }),
    }),
  }),
]);

export const BEDTIME_STORY_IDS = Object.freeze(BEDTIME_STORIES.map((story) => story.id));

/**
 * Look up a bedtime story by ID.
 * @param {string} storyId
 */
export function getStoryById(storyId) {
  if (typeof storyId !== 'string') return null;
  return BEDTIME_STORIES.find((story) => story.id === storyId) || null;
}

/**
 * Look up a scene inside a story object cleanly.
 * @param {object | null} story
 * @param {string} sceneId
 */
export function getSceneById(story, sceneId) {
  if (!story || !story.scenes || typeof sceneId !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(story.scenes, sceneId) ? story.scenes[sceneId] : null;
}

/**
 * Return the `isAutoDefault` choice for a branching scene (failing closed to first choice).
 * @param {object | null} scene
 */
export function getAutoDefaultChoice(scene) {
  if (!scene || !Array.isArray(scene.choices) || scene.choices.length === 0) {
    return null;
  }
  return scene.choices.find((choice) => Boolean(choice.isAutoDefault)) || scene.choices[0];
}

/**
 * Validate a story DAG purely and deterministically:
 * - Valid `startSceneId`
 * - Zero broken `nextSceneId` references
 * - Zero cycles (3-color DFS)
 * - Every reachable branch terminates cleanly in an ending scene (`isEnding: true`)
 * - At least 2 distinct choice points reachable from `startSceneId`
 * - Every choice scene has exactly 1 `isAutoDefault: true` choice
 *
 * @param {object} story
 * @returns {{
 *   valid: boolean,
 *   errors: string[],
 *   reachableSceneIds: string[],
 *   endingSceneIds: string[],
 *   choicePointCount: number
 * }}
 */
export function validateStoryDag(story) {
  const errors = [];
  if (!story || typeof story !== 'object' || !story.scenes || typeof story.scenes !== 'object') {
    return {
      valid: false,
      errors: ['Story object or scenes map is missing.'],
      reachableSceneIds: [],
      endingSceneIds: [],
      choicePointCount: 0,
    };
  }

  const scenes = story.scenes;
  if (typeof story.startSceneId !== 'string' || !getSceneById(story, story.startSceneId)) {
    errors.push(`Invalid startSceneId: ${String(story.startSceneId)}`);
    return {
      valid: false,
      errors,
      reachableSceneIds: [],
      endingSceneIds: [],
      choicePointCount: 0,
    };
  }

  const visitState = new Map(); // 0/undefined=unvisited, 1=visiting, 2=visited
  const reachable = new Set();
  const endings = new Set();
  const choiceScenes = new Set();

  const dfs = (sceneId) => {
    const state = visitState.get(sceneId) || 0;
    if (state === 1) {
      errors.push(`Cycle detected involving scene "${sceneId}".`);
      return false;
    }
    if (state === 2) {
      return true;
    }

    const scene = getSceneById(story, sceneId);
    if (!scene) {
      errors.push(`Broken scene reference: "${sceneId}".`);
      return false;
    }

    visitState.set(sceneId, 1);
    reachable.add(sceneId);

    const choices = Array.isArray(scene.choices) ? scene.choices : [];
    const hasChoices = choices.length > 0;
    const hasLinearNext = typeof scene.nextSceneId === 'string' && scene.nextSceneId.length > 0;

    if (scene.isEnding) {
      if (hasChoices || hasLinearNext) {
        errors.push(`Ending scene "${sceneId}" must have 0 choices and no nextSceneId.`);
      }
      endings.add(sceneId);
    } else {
      if (!hasChoices && !hasLinearNext) {
        errors.push(`Non-ending scene "${sceneId}" has neither choices nor nextSceneId.`);
      }
      if (hasChoices) {
        choiceScenes.add(sceneId);
        if (choices.length !== 2) {
          errors.push(`Choice scene "${sceneId}" must have exactly 2 choices (got ${choices.length}).`);
        }
        const autoDefaults = choices.filter((c) => Boolean(c.isAutoDefault));
        if (autoDefaults.length !== 1) {
          errors.push(
            `Choice scene "${sceneId}" must have exactly 1 isAutoDefault choice (got ${autoDefaults.length}).`,
          );
        }
        for (const choice of choices) {
          if (!choice || typeof choice.nextSceneId !== 'string' || !getSceneById(story, choice.nextSceneId)) {
            errors.push(
              `Broken choice nextSceneId "${String(choice?.nextSceneId)}" in scene "${sceneId}".`,
            );
          } else {
            dfs(choice.nextSceneId);
          }
        }
      }
      if (hasLinearNext) {
        if (!getSceneById(story, scene.nextSceneId)) {
          errors.push(`Broken linear nextSceneId "${scene.nextSceneId}" in scene "${sceneId}".`);
        } else {
          dfs(scene.nextSceneId);
        }
      }
    }

    visitState.set(sceneId, 2);
    return true;
  };

  dfs(story.startSceneId);

  // Also ensure no unreachable orphan scenes exist in the story definition.
  for (const sceneId of Object.keys(scenes)) {
    if (!reachable.has(sceneId)) {
      errors.push(`Unreachable scene "${sceneId}" in story "${story.id}".`);
    }
  }

  if (endings.size === 0) {
    errors.push(`Story "${story.id}" has no reachable ending scenes.`);
  }
  if (choiceScenes.size < 2) {
    errors.push(`Story "${story.id}" must have >= 2 choice scenes (got ${choiceScenes.size}).`);
  }

  return {
    valid: errors.length === 0,
    errors,
    reachableSceneIds: Array.from(reachable),
    endingSceneIds: Array.from(endings),
    choicePointCount: choiceScenes.size,
  };
}

/**
 * Parse and validate persisted Night Mode / Auto-Play preferences fail-closed.
 * Corrupted JSON or wrong types always recover safely to `{ nightMode: false, autoPlay: false }`.
 * @param {string | null | undefined} rawJson
 * @returns {{ nightMode: boolean, autoPlay: boolean }}
 */
export function parseBedtimePrefs(rawJson) {
  const defaults = { nightMode: false, autoPlay: false };
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return defaults;
  }
  try {
    const parsed = JSON.parse(rawJson);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      console.warn('[KidNet Bedtime] Invalid bedtime prefs payload; failing closed to defaults.');
      return defaults;
    }
    return {
      nightMode: typeof parsed.nightMode === 'boolean' ? parsed.nightMode : false,
      autoPlay: typeof parsed.autoPlay === 'boolean' ? parsed.autoPlay : false,
    };
  } catch (error) {
    console.warn('[KidNet Bedtime] Corrupted bedtime prefs JSON; failing closed to defaults:', error);
    return defaults;
  }
}

/**
 * Load persisted Bedtime Stories preferences from `localStorage` fail-closed.
 * @returns {{ nightMode: boolean, autoPlay: boolean }}
 */
export function loadBedtimePrefs() {
  if (typeof globalThis.localStorage === 'undefined') {
    return { nightMode: false, autoPlay: false };
  }
  try {
    return parseBedtimePrefs(globalThis.localStorage.getItem(BEDTIME_PREFS_STORAGE_KEY));
  } catch (error) {
    console.warn('[KidNet Bedtime] Could not read bedtime prefs from localStorage:', error);
    return { nightMode: false, autoPlay: false };
  }
}

/**
 * Save Bedtime Stories preferences to `localStorage` fail-closed.
 * @param {{ nightMode: boolean, autoPlay: boolean }} prefs
 * @returns {boolean}
 */
export function saveBedtimePrefs(prefs) {
  if (typeof globalThis.localStorage === 'undefined') {
    return false;
  }
  const safe = {
    nightMode: Boolean(prefs && prefs.nightMode),
    autoPlay: Boolean(prefs && prefs.autoPlay),
  };
  try {
    globalThis.localStorage.setItem(BEDTIME_PREFS_STORAGE_KEY, JSON.stringify(safe));
    return true;
  } catch (error) {
    console.warn('[KidNet Bedtime] Could not persist bedtime prefs:', error);
    return false;
  }
}

/**
 * Create a pure, deterministic state-machine controller for Bedtime Stories,
 * Night Mode SFX suppression, and Listen-Only Auto-Play with strict generation-counter
 * timer cancellation (zero race conditions / zero stale transitions).
 *
 * All side effects (audio playback, timers, reward star awarding, SFX suppression)
 * are injectable for 100% deterministic unit tests.
 *
 * @param {{
 *   initialPrefs?: { nightMode?: boolean, autoPlay?: boolean },
 *   onStateChange?: (snapshot: object) => void,
 *   speakScene?: (scene: object, story: object) => Promise<{ completed: boolean, cancelled: boolean }>,
 *   stopAudio?: () => void,
 *   scheduleTimeout?: (fn: () => void, delayMs: number) => any,
 *   clearScheduledTimeout?: (id: any) => void,
 *   onStoryComplete?: (storyId: string, meta: { quiet: boolean }) => void,
 *   setNightSfxSuppression?: (suppressed: boolean) => void,
 *   persistPrefs?: (prefs: { nightMode: boolean, autoPlay: boolean }) => void,
 * }} [deps]
 */
export function createBedtimeController(deps = {}) {
  const initialPrefs = deps.initialPrefs || { nightMode: false, autoPlay: false };
  const onStateChange = typeof deps.onStateChange === 'function' ? deps.onStateChange : () => {};
  const speakScene =
    typeof deps.speakScene === 'function'
      ? deps.speakScene
      : () => Promise.resolve({ completed: true, cancelled: false });
  const stopAudio = typeof deps.stopAudio === 'function' ? deps.stopAudio : () => {};
  const scheduleTimeout =
    typeof deps.scheduleTimeout === 'function'
      ? deps.scheduleTimeout
      : (fn, ms) => globalThis.setTimeout(fn, ms);
  const clearScheduledTimeout =
    typeof deps.clearScheduledTimeout === 'function'
      ? deps.clearScheduledTimeout
      : (id) => globalThis.clearTimeout(id);
  const onStoryComplete =
    typeof deps.onStoryComplete === 'function' ? deps.onStoryComplete : () => {};
  const setNightSfxSuppression =
    typeof deps.setNightSfxSuppression === 'function'
      ? deps.setNightSfxSuppression
      : () => {};
  const persistPrefs =
    typeof deps.persistPrefs === 'function' ? deps.persistPrefs : () => {};

  const state = {
    storyId: null,
    sceneId: null,
    history: [],
    nightMode: Boolean(initialPrefs.nightMode),
    autoPlay: Boolean(initialPrefs.autoPlay),
    phase: 'library', // 'library' | 'speaking' | 'waiting_choice' | 'waiting_linear' | 'idle' | 'ended'
    autoCountdownMs: 0,
    autoDefaultChoiceId: null,
    completedThisRun: false,
    generation: 0,
    disposed: false,
  };

  let activeTimerId = null;

  // Apply initial Night Mode SFX suppression immediately.
  setNightSfxSuppression(state.nightMode);

  const getSnapshot = () => {
    const story = getStoryById(state.storyId);
    const scene = getSceneById(story, state.sceneId);
    return {
      storyId: state.storyId,
      sceneId: state.sceneId,
      story,
      scene,
      history: state.history.slice(),
      nightMode: state.nightMode,
      autoPlay: state.autoPlay,
      phase: state.phase,
      autoCountdownMs: state.autoCountdownMs,
      autoDefaultChoiceId: state.autoDefaultChoiceId,
      completedThisRun: state.completedThisRun,
      generation: state.generation,
      disposed: state.disposed,
    };
  };

  const emit = () => {
    if (!state.disposed) {
      onStateChange(getSnapshot());
    }
  };

  const clearPendingTimer = () => {
    if (activeTimerId !== null) {
      clearScheduledTimeout(activeTimerId);
      activeTimerId = null;
    }
  };

  const cancelPending = ({ silenceAudio = true } = {}) => {
    state.generation += 1;
    clearPendingTimer();
    state.autoCountdownMs = 0;
    state.autoDefaultChoiceId = null;
    if (silenceAudio) {
      stopAudio();
    }
  };

  const scheduleAutoAdvanceForCurrentScene = (expectedGen) => {
    if (state.disposed || expectedGen !== state.generation || !state.autoPlay) {
      return;
    }
    const story = getStoryById(state.storyId);
    const scene = getSceneById(story, state.sceneId);
    if (!story || !scene) {
      return;
    }

    if (scene.isEnding) {
      state.phase = 'ended';
      state.autoCountdownMs = 0;
      state.autoDefaultChoiceId = null;
      emit();
      return;
    }

    if (Array.isArray(scene.choices) && scene.choices.length > 0) {
      const defaultChoice = getAutoDefaultChoice(scene);
      if (!defaultChoice) {
        state.phase = 'idle';
        emit();
        return;
      }
      state.phase = 'waiting_choice';
      state.autoCountdownMs = AUTO_CHOICE_DELAY_MS;
      state.autoDefaultChoiceId = defaultChoice.id;
      emit();

      activeTimerId = scheduleTimeout(() => {
        activeTimerId = null;
        if (state.disposed || expectedGen !== state.generation || !state.autoPlay) {
          return;
        }
        enterScene(defaultChoice.nextSceneId, { pushHistory: true });
      }, AUTO_CHOICE_DELAY_MS);
      return;
    }

    if (typeof scene.nextSceneId === 'string' && scene.nextSceneId.length > 0) {
      state.phase = 'waiting_linear';
      state.autoCountdownMs = AUTO_LINEAR_DELAY_MS;
      state.autoDefaultChoiceId = null;
      emit();

      activeTimerId = scheduleTimeout(() => {
        activeTimerId = null;
        if (state.disposed || expectedGen !== state.generation || !state.autoPlay) {
          return;
        }
        enterScene(scene.nextSceneId, { pushHistory: true });
      }, AUTO_LINEAR_DELAY_MS);
      return;
    }

    state.phase = 'idle';
    emit();
  };

  const enterScene = (sceneId, { pushHistory = true } = {}) => {
    if (state.disposed) return false;
    const story = getStoryById(state.storyId);
    const scene = getSceneById(story, sceneId);
    if (!story || !scene) {
      return false;
    }

    const prevSceneId = state.sceneId;
    cancelPending({ silenceAudio: true });
    const myGen = state.generation;

    if (pushHistory && prevSceneId && prevSceneId !== sceneId) {
      state.history.push(prevSceneId);
    }
    state.sceneId = sceneId;
    state.phase = 'speaking';

    if (scene.isEnding && !state.completedThisRun) {
      state.completedThisRun = true;
      onStoryComplete(story.id, { quiet: true });
    }

    emit();

    Promise.resolve()
      .then(() => speakScene(scene, story))
      .then((result) => {
        if (state.disposed || myGen !== state.generation) {
          return;
        }
        if (result && result.cancelled) {
          return;
        }
        if (scene.isEnding) {
          state.phase = 'ended';
          state.autoCountdownMs = 0;
          state.autoDefaultChoiceId = null;
          emit();
          return;
        }
        if (state.autoPlay) {
          scheduleAutoAdvanceForCurrentScene(myGen);
        } else {
          state.phase = 'idle';
          state.autoCountdownMs = 0;
          state.autoDefaultChoiceId = null;
          emit();
        }
      })
      .catch((error) => {
        console.warn('[KidNet Bedtime] Scene narration promise failed cleanly:', error);
        if (state.disposed || myGen !== state.generation) {
          return;
        }
        if (scene.isEnding) {
          state.phase = 'ended';
          emit();
        } else if (state.autoPlay) {
          scheduleAutoAdvanceForCurrentScene(myGen);
        } else {
          state.phase = 'idle';
          emit();
        }
      });

    return true;
  };

  return {
    getState: getSnapshot,

    openStory(storyId) {
      if (state.disposed) return false;
      const story = getStoryById(storyId);
      if (!story) return false;
      cancelPending({ silenceAudio: true });
      state.storyId = story.id;
      state.sceneId = null;
      state.history = [];
      state.completedThisRun = false;
      return enterScene(story.startSceneId, { pushHistory: false });
    },

    chooseOption(choiceId) {
      if (state.disposed) return false;
      const story = getStoryById(state.storyId);
      const scene = getSceneById(story, state.sceneId);
      if (!story || !scene || !Array.isArray(scene.choices)) return false;
      const picked = scene.choices.find((c) => c.id === choiceId);
      if (!picked) return false;
      return enterScene(picked.nextSceneId, { pushHistory: true });
    },

    advanceLinear() {
      if (state.disposed) return false;
      const story = getStoryById(state.storyId);
      const scene = getSceneById(story, state.sceneId);
      if (!story || !scene || typeof scene.nextSceneId !== 'string' || !scene.nextSceneId) {
        return false;
      }
      return enterScene(scene.nextSceneId, { pushHistory: true });
    },

    replayScene() {
      if (state.disposed || !state.storyId || !state.sceneId) return false;
      return enterScene(state.sceneId, { pushHistory: false });
    },

    restartStory() {
      if (state.disposed || !state.storyId) return false;
      return this.openStory(state.storyId);
    },

    goBack() {
      if (state.disposed) return false;
      if (!state.storyId) return false;
      if (state.history.length === 0) {
        return this.returnToLibrary();
      }
      const prevId = state.history.pop();
      return enterScene(prevId, { pushHistory: false });
    },

    returnToLibrary() {
      if (state.disposed) return false;
      cancelPending({ silenceAudio: true });
      state.storyId = null;
      state.sceneId = null;
      state.history = [];
      state.phase = 'library';
      state.completedThisRun = false;
      emit();
      return true;
    },

    setNightMode(enabled) {
      if (state.disposed) return;
      state.nightMode = Boolean(enabled);
      setNightSfxSuppression(state.nightMode);
      persistPrefs({ nightMode: state.nightMode, autoPlay: state.autoPlay });
      emit();
    },

    setAutoPlay(enabled) {
      if (state.disposed) return;
      const nextVal = Boolean(enabled);
      if (nextVal === state.autoPlay) {
        return;
      }
      state.autoPlay = nextVal;
      persistPrefs({ nightMode: state.nightMode, autoPlay: state.autoPlay });

      if (!nextVal) {
        // Cancel any active countdown immediately while keeping current narration intact if speaking.
        if (state.phase === 'waiting_choice' || state.phase === 'waiting_linear') {
          clearPendingTimer();
          state.generation += 1;
          state.autoCountdownMs = 0;
          state.autoDefaultChoiceId = null;
          state.phase = 'idle';
        }
        emit();
        return;
      }

      // Turning Auto-Play ON while sitting idle on a non-ending scene starts the calm countdown right away.
      if (state.storyId && state.sceneId && state.phase === 'idle') {
        const myGen = state.generation;
        scheduleAutoAdvanceForCurrentScene(myGen);
        return;
      }
      emit();
    },

    /**
     * Immediately cancel all pending timers and invalidate in-flight narration callbacks
     * (used on `stopAllAudio()`, Break-Time overlay lock, or `document.hidden`).
     */
    stop({ silenceAudio = false } = {}) {
      if (state.disposed) return;
      cancelPending({ silenceAudio });
      if (state.storyId && state.sceneId) {
        const story = getStoryById(state.storyId);
        const scene = getSceneById(story, state.sceneId);
        state.phase = scene && scene.isEnding ? 'ended' : 'idle';
      } else {
        state.phase = 'library';
      }
      emit();
    },

    /** Permanently clean up timers, invalidate promises, and restore SFX suppression. */
    dispose() {
      if (state.disposed) return;
      cancelPending({ silenceAudio: true });
      state.disposed = true;
      setNightSfxSuppression(false);
    },
  };
}

/**
 * Escape HTML attribute/text values safely.
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Render a moonlit story scene visual reusing an existing WebP photo from `media.js`
 * with fail-closed fallback to the scene's bespoke inline SVG night illustration.
 * @param {string} photoId
 * @param {string} svgSceneKey
 * @param {string} altText
 * @param {boolean} isCover
 * @returns {string}
 */
function renderBedtimeVisualHtml(photoId, svgSceneKey, altText, isCover = false) {
  const fallbackSvg = STORY_SVG_SCENES[svgSceneKey] || STORY_SVG_SCENES.fox_moon_lantern;
  const photoInfo = photoId ? getPhotoInfo(photoId) : { url: null };
  const frameClass = isCover ? 'bedtime-cover-visual' : 'bedtime-scene-visual';

  if (!photoInfo.url) {
    return `<div class="${frameClass} kid-media-frame is-fallback">${fallbackSvg}</div>`;
  }

  return `
    <div class="${frameClass} kid-media-frame">
      <img
        src="${escapeHtml(photoInfo.url)}"
        alt="${escapeHtml(altText)}"
        class="kid-media-img bedtime-photo-img"
        width="640"
        height="480"
        loading="${isCover ? 'lazy' : 'eager'}"
        decoding="async"
        data-photo-key="${escapeHtml(photoId)}"
      />
      <span class="kid-media-fallback bedtime-svg-fallback" hidden>${fallbackSvg}</span>
      <span class="bedtime-moon-vignette" aria-hidden="true"></span>
    </div>
  `;
}

/**
 * Mount the Interactive Bedtime Stories & Night Auto-Play module into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount.
 */
export function mountBedtimeStories(container) {
  const savedPrefs = loadBedtimePrefs();
  let lastRenderedSceneKey = null;

  const syncBodyNightClass = (enabled) => {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('kidnet-night-mode', Boolean(enabled));
    }
  };

  const controller = createBedtimeController({
    initialPrefs: savedPrefs,
    speakScene: (scene) => {
      const lang = getLang();
      const text = t(scene.textKey);
      return speakKeyAndWait(scene.audioKey, text, lang, { silentFallbackChime: true });
    },
    stopAudio: () => stopSpeech(),
    onStoryComplete: (_storyId, meta) => {
      awardActivityStar('bedtime_stories', 1, { quiet: Boolean(meta && meta.quiet) });
    },
    setNightSfxSuppression: (suppressed) => {
      setSfxSuppressed(suppressed);
      syncBodyNightClass(suppressed);
    },
    persistPrefs: (prefs) => saveBedtimePrefs(prefs),
    onStateChange: (snap) => render(snap),
  });

  // Immediately sync night theme class if persisted Night Mode was ON.
  syncBodyNightClass(savedPrefs.nightMode);

  // Silence and cancel Auto-Play immediately on `stopAllAudio()` / Break-Time lock.
  const unregisterStopHook = registerAudioStopHook(() => {
    controller.stop({ silenceAudio: false });
  });

  // Cleanly pause Auto-Play timers when tablet screen locks or tab hides (zero double-play).
  const onVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      controller.stop({ silenceAudio: true });
    }
  };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  const renderProgressDots = (currentStep) => {
    const items = [];
    for (let s = 1; s <= STORY_TOTAL_STEPS; s += 1) {
      const cls =
        s < currentStep
          ? 'bedtime-step-dot is-done'
          : s === currentStep
            ? 'bedtime-step-dot is-current'
            : 'bedtime-step-dot';
      items.push(`<span class="${cls}" aria-hidden="true">${s <= currentStep ? '★' : '☆'}</span>`);
    }
    return `
      <div class="bedtime-progress" aria-label="${escapeHtml(t('explore.bedtimeStories.stepLabel', { current: currentStep, total: STORY_TOTAL_STEPS }))}">
        <span class="bedtime-progress-text">${escapeHtml(t('explore.bedtimeStories.stepLabel', { current: currentStep, total: STORY_TOTAL_STEPS }))}</span>
        <div class="bedtime-step-dots">${items.join('')}</div>
      </div>
    `;
  };

  const renderToolbar = (snap) => `
    <div class="bedtime-toolbar">
      <div class="bedtime-toolbar-heading">
        <span class="bedtime-moon-emblem" aria-hidden="true">🌙</span>
        <div>
          <h2 class="bedtime-title">${escapeHtml(t('explore.bedtimeStories.title'))}</h2>
          <p class="bedtime-subtitle">${escapeHtml(t('explore.bedtimeStories.subtitle'))}</p>
        </div>
      </div>
      <div class="bedtime-toggles" role="group" aria-label="${escapeHtml(t('explore.bedtimeStories.controlsLabel'))}">
        <button
          type="button"
          id="btn-bedtime-night"
          class="bedtime-toggle-btn ${snap.nightMode ? 'is-active' : ''}"
          aria-pressed="${snap.nightMode ? 'true' : 'false'}"
        >
          <span aria-hidden="true">🌌</span>
          <span>${escapeHtml(t('explore.bedtimeStories.nightModeToggle'))}</span>
        </button>
        <button
          type="button"
          id="btn-bedtime-autoplay"
          class="bedtime-toggle-btn ${snap.autoPlay ? 'is-active' : ''}"
          aria-pressed="${snap.autoPlay ? 'true' : 'false'}"
        >
          <span aria-hidden="true">🎧</span>
          <span>${escapeHtml(t('explore.bedtimeStories.autoPlayToggle'))}</span>
        </button>
      </div>
    </div>
  `;

  const renderLibraryBody = () => {
    const cardsHtml = BEDTIME_STORIES.map((story) => {
      const storyTitle = t(story.titleKey);
      const storySub = t(story.subtitleKey);
      return `
        <button
          type="button"
          class="bedtime-story-card bedtime-theme-${story.theme}"
          data-story-id="${story.id}"
        >
          ${renderBedtimeVisualHtml(story.coverPhotoId, story.coverSvgScene, storyTitle, true)}
          <div class="bedtime-story-card-body">
            <h3 class="bedtime-story-card-title">${escapeHtml(storyTitle)}</h3>
            <p class="bedtime-story-card-sub">${escapeHtml(storySub)}</p>
            <span class="bedtime-story-card-cta">✨ ${escapeHtml(t('explore.bedtimeStories.startStoryBtn'))}</span>
          </div>
        </button>
      `;
    }).join('');

    return `
      <div class="bedtime-library-grid" role="list">
        ${cardsHtml}
      </div>
    `;
  };

  const renderReaderBody = (snap) => {
    const { story, scene, phase, autoDefaultChoiceId, autoCountdownMs } = snap;
    const storyTitle = t(story.titleKey);
    const sceneText = t(scene.textKey);
    const sceneKey = `${story.id}:${scene.id}`;
    const isFreshScene = sceneKey !== lastRenderedSceneKey;
    lastRenderedSceneKey = sceneKey;

    let interactionHtml = '';

    if (scene.isEnding) {
      interactionHtml = `
        <div class="bedtime-ending-panel">
          <div class="bedtime-goodnight-badge">🌙 ${escapeHtml(t('explore.bedtimeStories.goodnightBadge'))}</div>
          <p class="bedtime-star-note">⭐ ${escapeHtml(t('explore.bedtimeStories.quietStarEarned'))}</p>
          <div class="bedtime-ending-actions">
            <button type="button" id="btn-bedtime-restart" class="pill-btn bedtime-primary-btn">
              🔁 ${escapeHtml(t('explore.bedtimeStories.listenAgainStoryBtn'))}
            </button>
            <button type="button" id="btn-bedtime-other-end" class="pill-btn bedtime-secondary-btn">
              📚 ${escapeHtml(t('explore.bedtimeStories.toStoriesBtn'))}
            </button>
          </div>
        </div>
      `;
    } else if (Array.isArray(scene.choices) && scene.choices.length > 0) {
      const isCounting = phase === 'waiting_choice' && autoCountdownMs > 0;
      const choicesHtml = scene.choices
        .map((choice) => {
          const isAutoTarget = isCounting && choice.id === autoDefaultChoiceId;
          const ringHtml = isAutoTarget
            ? `
              <span class="bedtime-auto-ring" aria-hidden="true">
                <svg viewBox="0 0 44 44" width="44" height="44">
                  <circle class="bedtime-auto-ring-track" cx="22" cy="22" r="18" />
                  <circle class="bedtime-auto-ring-progress" cx="22" cy="22" r="18" style="animation-duration:${AUTO_CHOICE_DELAY_MS}ms;" />
                </svg>
              </span>`
            : '';
          return `
            <button
              type="button"
              class="bedtime-choice-btn ${isAutoTarget ? 'is-auto-countdown' : ''}"
              data-choice-id="${choice.id}"
            >
              <span class="bedtime-choice-icon" aria-hidden="true">${choice.iconSvg}</span>
              <span class="bedtime-choice-label">${escapeHtml(t(choice.labelKey))}</span>
              ${ringHtml}
            </button>
          `;
        })
        .join('');

      const hintText = isCounting
        ? t('explore.bedtimeStories.autoChoiceHint')
        : t('explore.bedtimeStories.choosePrompt');

      interactionHtml = `
        <div class="bedtime-choices-wrap">
          <p class="bedtime-choices-hint">${escapeHtml(hintText)}</p>
          <div class="bedtime-choices-grid">
            ${choicesHtml}
          </div>
        </div>
      `;
    } else if (scene.nextSceneId) {
      const isLinearCounting = phase === 'waiting_linear' && autoCountdownMs > 0;
      interactionHtml = `
        <div class="bedtime-linear-wrap">
          ${
            isLinearCounting
              ? `<div class="bedtime-linear-bar-track" aria-hidden="true">
                   <div class="bedtime-linear-bar-fill" style="animation-duration:${AUTO_LINEAR_DELAY_MS}ms;"></div>
                 </div>`
              : ''
          }
          <button type="button" id="btn-bedtime-next" class="pill-btn bedtime-primary-btn">
            ✨ ${escapeHtml(t('explore.bedtimeStories.continueBtn'))}
          </button>
        </div>
      `;
    }

    const statusBadge =
      phase === 'speaking'
        ? `<span class="bedtime-speaking-pill">🔊 ${escapeHtml(t('explore.bedtimeStories.readingNow'))}</span>`
        : '';

    return `
      <article class="bedtime-reader-card ${isFreshScene ? 'bedtime-scene-enter' : ''}">
        <div class="bedtime-reader-top">
          <h3 class="bedtime-reader-story-title">${escapeHtml(storyTitle)}</h3>
          ${renderProgressDots(scene.step)}
        </div>

        <div class="bedtime-stage-grid">
          <div class="bedtime-stage-media">
            ${renderBedtimeVisualHtml(scene.photoId, scene.svgScene, storyTitle, false)}
            ${statusBadge}
          </div>
          <div class="bedtime-stage-copy">
            <p class="bedtime-scene-text">${escapeHtml(sceneText)}</p>
            ${interactionHtml}
          </div>
        </div>

        <div class="bedtime-reader-footer">
          <button type="button" id="btn-bedtime-replay" class="pill-btn bedtime-secondary-btn">
            🔊 ${escapeHtml(t('explore.bedtimeStories.replaySceneBtn'))}
          </button>
          <button type="button" id="btn-bedtime-back" class="pill-btn bedtime-secondary-btn">
            ← ${escapeHtml(t('explore.bedtimeStories.backBtn'))}
          </button>
          <button type="button" id="btn-bedtime-library" class="pill-btn bedtime-secondary-btn">
            📚 ${escapeHtml(t('explore.bedtimeStories.otherStoryBtn'))}
          </button>
        </div>
      </article>
    `;
  };

  const render = (snap) => {
    const isNight = Boolean(snap.nightMode);
    container.innerHTML = `
      <section class="bedtime-root ${isNight ? 'bedtime-night-mode' : ''}" aria-live="polite">
        ${renderToolbar(snap)}
        ${snap.story && snap.scene ? renderReaderBody(snap) : renderLibraryBody()}
      </section>
    `;

    attachMediaBehaviors(container);

    container.querySelector('#btn-bedtime-night')?.addEventListener('click', () => {
      if (!snap.nightMode) {
        // Turning Night Mode ON silences SFX immediately.
        controller.setNightMode(true);
      } else {
        controller.setNightMode(false);
        playTap();
      }
    });

    container.querySelector('#btn-bedtime-autoplay')?.addEventListener('click', () => {
      if (!snap.nightMode) playTap();
      controller.setAutoPlay(!snap.autoPlay);
    });

    container.querySelectorAll('.bedtime-story-card[data-story-id]').forEach((card) => {
      card.addEventListener('click', () => {
        if (!snap.nightMode) playTap();
        const storyId = card.getAttribute('data-story-id');
        if (storyId) {
          lastRenderedSceneKey = null;
          controller.openStory(storyId);
        }
      });
    });

    container.querySelectorAll('.bedtime-choice-btn[data-choice-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!snap.nightMode) playTap();
        const choiceId = btn.getAttribute('data-choice-id');
        if (choiceId) {
          controller.chooseOption(choiceId);
        }
      });
    });

    container.querySelector('#btn-bedtime-next')?.addEventListener('click', () => {
      if (!snap.nightMode) playTap();
      controller.advanceLinear();
    });

    container.querySelector('#btn-bedtime-replay')?.addEventListener('click', () => {
      if (!snap.nightMode) playTap();
      controller.replayScene();
    });

    container.querySelector('#btn-bedtime-back')?.addEventListener('click', () => {
      if (!snap.nightMode) playTap();
      controller.goBack();
    });

    container.querySelector('#btn-bedtime-library')?.addEventListener('click', () => {
      if (!snap.nightMode) playTap();
      lastRenderedSceneKey = null;
      controller.returnToLibrary();
    });

    container.querySelector('#btn-bedtime-other-end')?.addEventListener('click', () => {
      if (!snap.nightMode) playTap();
      lastRenderedSceneKey = null;
      controller.returnToLibrary();
    });

    container.querySelector('#btn-bedtime-restart')?.addEventListener('click', () => {
      if (!snap.nightMode) playTap();
      lastRenderedSceneKey = null;
      controller.restartStory();
    });
  };

  render(controller.getState());
  // Gently speak the bedtime prompt when opening the library (without disturbing auto-play).
  void speakKeyAndWait(
    'explore.bedtimeStories.prompt',
    t('explore.bedtimeStories.prompt'),
    getLang(),
    { silentFallbackChime: true },
  );

  return () => {
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    unregisterStopHook();
    controller.dispose();
    syncBodyNightClass(false);
    stopSpeech();
  };
}
