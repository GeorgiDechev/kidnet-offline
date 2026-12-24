/**
 * Offline KidNet — Custom Inline SVG Library for Space 2.0 & Animal Kingdom.
 *
 * Provides colorful, preschool-friendly, transparent-background custom SVGs
 * (zero external assets, zero DOM globals) for:
 * - 10 Deep Space objects (Moon, Pluto, Comet, Asteroid, Black Hole,
 *   Milky Way Galaxy, Nebula, Star/Supernova, Mars Rover, Space Station)
 * - Space 2.0 planet & cosmic visual badges (size, type, temperature, moons, rocket)
 * - 5 Animal Kingdom classification icons (Mammals, Birds, Reptiles & Amphibians,
 *   Marine Life, Insects)
 * - 21 curated Animal Kingdom illustrations
 * - Habitat (Land, Water, Air) and Diet (Herbivore, Carnivore, Omnivore) badges
 */

export const DEEP_SPACE_SVGS = {
  moon: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <circle cx="60" cy="60" r="46" fill="#FEF08A" opacity="0.22"/>
    <circle cx="60" cy="60" r="39" fill="#E2E8F0" stroke="#64748B" stroke-width="3.5"/>
    <path d="M72 24a38 38 0 0 1 0 72 34 34 0 0 0 0-72z" fill="#CBD5E1" opacity="0.65"/>
    <circle cx="44" cy="45" r="9" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
    <circle cx="72" cy="54" r="6.5" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
    <circle cx="52" cy="74" r="7.5" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
    <circle cx="75" cy="76" r="4" fill="#94A3B8" opacity="0.7"/>
    <circle cx="48" cy="58" r="2.6" fill="#334155"/>
    <circle cx="64" cy="58" r="2.6" fill="#334155"/>
    <path d="M51 66q5 4.5 10 0" fill="none" stroke="#334155" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  pluto: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <circle cx="60" cy="60" r="38" fill="#D6C7B2" stroke="#78716C" stroke-width="3.5"/>
    <ellipse cx="44" cy="44" rx="16" ry="12" fill="#A8A29E" opacity="0.5"/>
    <ellipse cx="76" cy="78" rx="14" ry="9" fill="#9A7B63" opacity="0.55"/>
    <path d="M62 76c-12-8-17-15-17-22a9.5 9.5 0 0 1 17-5.5A9.5 9.5 0 0 1 79 54c0 7-5 14-17 22z" fill="#FEF3C7" stroke="#D97706" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="24" cy="30" r="3" fill="#BAE6FD"/>
    <circle cx="98" cy="34" r="2.4" fill="#FEF08A"/>
  </svg>`,

  comet: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M52 54L108 16L94 46L114 44L72 74z" fill="#38BDF8" opacity="0.45"/>
    <path d="M46 58L98 22L64 76z" fill="#7DD3FC" opacity="0.78"/>
    <path d="M44 64L84 36L56 78z" fill="#FEF08A" opacity="0.88"/>
    <circle cx="42" cy="74" r="22" fill="#E0F2FE" stroke="#0284C7" stroke-width="3.5"/>
    <circle cx="35" cy="68" r="5" fill="#93C5FD"/>
    <circle cx="48" cy="80" r="3.5" fill="#7DD3FC"/>
    <path d="M22 36l2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5z" fill="#FACC15"/>
  </svg>`,

  asteroid: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M26 52l14-26 30-10 28 16 10 30-14 30-32 12-30-14-10-22z" fill="#A8A29E" stroke="#44403C" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M40 26l30-10 28 16-14 14-24-8z" fill="#D6D3D1" opacity="0.55"/>
    <circle cx="46" cy="52" r="10" fill="#78716C" stroke="#57534E" stroke-width="2.2"/>
    <circle cx="76" cy="64" r="12" fill="#78716C" stroke="#57534E" stroke-width="2.2"/>
    <circle cx="52" cy="82" r="6.5" fill="#57534E"/>
    <circle cx="74" cy="38" r="5" fill="#57534E"/>
  </svg>`,

  black_hole: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="60" cy="60" rx="52" ry="22" fill="none" stroke="#F97316" stroke-width="9" opacity="0.5" transform="rotate(-18 60 60)"/>
    <ellipse cx="60" cy="60" rx="46" ry="18" fill="none" stroke="#FACC15" stroke-width="5" transform="rotate(-18 60 60)"/>
    <circle cx="60" cy="60" r="29" fill="#7C3AED" opacity="0.35"/>
    <circle cx="60" cy="60" r="22" fill="#0F172A" stroke="#F59E0B" stroke-width="3.5"/>
    <path d="M16 74a50 20 -18 0 0 88-28" fill="none" stroke="#FEF08A" stroke-width="4" stroke-linecap="round"/>
    <circle cx="26" cy="30" r="3" fill="#C4B5FD"/>
    <circle cx="96" cy="88" r="2.6" fill="#FDE047"/>
  </svg>`,

  milky_way: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="60" cy="60" rx="50" ry="26" fill="#312E81" opacity="0.38" transform="rotate(-24 60 60)"/>
    <path d="M60 60c-12-22 14-40 36-26 14 9 14 26-2 36" fill="none" stroke="#A78BFA" stroke-width="7" stroke-linecap="round"/>
    <path d="M60 60c12 22-14 40-36 26-14-9-14-26 2-36" fill="none" stroke="#60A5FA" stroke-width="7" stroke-linecap="round"/>
    <path d="M60 60c-20-6-32-24-18-36M60 60c20 6 32 24 18 36" fill="none" stroke="#F472B6" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="60" cy="60" r="14" fill="#FEF08A"/>
    <circle cx="60" cy="60" r="8" fill="#FFFFFF"/>
    <circle cx="28" cy="40" r="2.6" fill="#FEF08A"/>
    <circle cx="94" cy="44" r="3" fill="#E0F2FE"/>
    <circle cx="34" cy="88" r="2.5" fill="#FBCFE8"/>
    <circle cx="88" cy="82" r="2.5" fill="#FEF08A"/>
  </svg>`,

  nebula: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <circle cx="46" cy="54" r="30" fill="#EC4899" opacity="0.48"/>
    <circle cx="74" cy="50" r="28" fill="#8B5CF6" opacity="0.52"/>
    <circle cx="62" cy="74" r="26" fill="#06B6D4" opacity="0.48"/>
    <circle cx="58" cy="58" r="18" fill="#FDE047" opacity="0.55"/>
    <path d="M60 36l3.5 9.5L73 49l-9.5 3.5L60 62l-3.5-9.5L47 49l9.5-3.5z" fill="#FFFFFF"/>
    <path d="M36 74l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FEF08A"/>
    <path d="M86 68l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#BAE6FD"/>
    <circle cx="40" cy="36" r="2.5" fill="#FFFFFF"/>
    <circle cx="84" cy="34" r="2.5" fill="#FFFFFF"/>
  </svg>`,

  supernova: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <circle cx="60" cy="60" r="46" fill="#FB923C" opacity="0.22"/>
    <polygon points="60,10 70,42 104,26 80,54 112,68 78,74 92,106 60,82 32,108 42,74 10,66 40,52 18,24 50,42" fill="#FACC15" stroke="#EA580C" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="60,26 67,48 90,46 72,62 80,86 60,72 40,86 48,62 30,46 53,48" fill="#FEF9C3"/>
    <circle cx="60" cy="60" r="14" fill="#FFFFFF"/>
  </svg>`,

  mars_rover: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M74 28v24" stroke="#475569" stroke-width="6" stroke-linecap="round"/>
    <rect x="62" y="18" width="28" height="16" rx="5" fill="#F8FAFC" stroke="#1E293B" stroke-width="3"/>
    <circle cx="72" cy="26" r="4" fill="#0EA5E9" stroke="#1E293B" stroke-width="2"/>
    <circle cx="83" cy="26" r="3" fill="#EF4444"/>
    <rect x="24" y="48" width="68" height="28" rx="8" fill="#F59E0B" stroke="#1E293B" stroke-width="3.5"/>
    <rect x="32" y="54" width="32" height="14" rx="3" fill="#FEF3C7" stroke="#92400E" stroke-width="2"/>
    <path d="M18 42l14 14M28 76l-6 14M60 76v14M88 76l6 14" stroke="#475569" stroke-width="5" stroke-linecap="round"/>
    <circle cx="16" cy="40" r="5" fill="#38BDF8" stroke="#1E293B" stroke-width="2.5"/>
    <circle cx="24" cy="92" r="11" fill="#334155" stroke="#1E293B" stroke-width="3"/>
    <circle cx="24" cy="92" r="4" fill="#CBD5E1"/>
    <circle cx="60" cy="92" r="11" fill="#334155" stroke="#1E293B" stroke-width="3"/>
    <circle cx="60" cy="92" r="4" fill="#CBD5E1"/>
    <circle cx="94" cy="92" r="11" fill="#334155" stroke="#1E293B" stroke-width="3"/>
    <circle cx="94" cy="92" r="4" fill="#CBD5E1"/>
  </svg>`,

  space_station: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <rect x="10" y="24" width="24" height="72" rx="4" fill="#2563EB" stroke="#1E293B" stroke-width="3"/>
    <path d="M10 42h24M10 60h24M10 78h24M22 24v72" stroke="#93C5FD" stroke-width="2"/>
    <rect x="86" y="24" width="24" height="72" rx="4" fill="#2563EB" stroke="#1E293B" stroke-width="3"/>
    <path d="M86 42h24M86 60h24M86 78h24M98 24v72" stroke="#93C5FD" stroke-width="2"/>
    <rect x="34" y="54" width="52" height="12" rx="4" fill="#CBD5E1" stroke="#1E293B" stroke-width="3"/>
    <rect x="46" y="36" width="28" height="48" rx="10" fill="#F8FAFC" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="60" cy="54" r="7" fill="#38BDF8" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="53" y="68" width="14" height="8" rx="3" fill="#F59E0B"/>
    <path d="M60 36v-12" stroke="#475569" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="60" cy="21" r="4" fill="#EF4444"/>
  </svg>`,
};

/** Small crisp SVG icons for Planet & Deep Space visual badges + Rocket launch art. */
export const SPACE_BADGE_SVGS = {
  type_star: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><circle cx="14" cy="14" r="7" fill="#FACC15" stroke="#D97706" stroke-width="2"/><path d="M14 2v3M14 23v3M2 14h3M23 14h3M5.5 5.5l2.2 2.2M20.3 20.3l2.2 2.2M22.5 5.5l-2.2 2.2M7.7 20.3l-2.2 2.2" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  type_rocky: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><path d="M4 20l5-11 7-4 8 6-2 11H4z" fill="#A8A29E" stroke="#57534E" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="15" r="2" fill="#57534E"/><circle cx="18" cy="13" r="1.5" fill="#57534E"/></svg>`,
  type_gas_giant: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><circle cx="14" cy="14" r="10" fill="#F59E0B" stroke="#B45309" stroke-width="2"/><path d="M5 12h18M6 17h16" stroke="#FEF3C7" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  type_ice_giant: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><circle cx="14" cy="14" r="10" fill="#38BDF8" stroke="#0369A1" stroke-width="2"/><path d="M14 7v14M8 10.5l12 7M20 10.5l-12 7" stroke="#E0F2FE" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  type_cosmic: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><path d="M14 3l2.6 7.4L24 13l-7.4 2.6L14 23l-2.6-7.4L4 13l7.4-2.6z" fill="#8B5CF6" stroke="#5B21B6" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  type_explorer: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><rect x="6" y="8" width="16" height="10" rx="3" fill="#F59E0B" stroke="#1E293B" stroke-width="2"/><circle cx="10" cy="21" r="2.8" fill="#334155"/><circle cx="18" cy="21" r="2.8" fill="#334155"/><path d="M14 8V4" stroke="#1E293B" stroke-width="2" stroke-linecap="round"/></svg>`,
  temp_hot: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><path d="M14 3c1.5 4.8 7 7 7 13a7 7 0 1 1-14 0c0-3.5 2-5.8 3.5-8 .3 2.2 1.2 3.2 2.4 3.2C12 8.2 13 5.5 14 3z" fill="#EF4444" stroke="#991B1B" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  temp_mild: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><circle cx="11" cy="11" r="5" fill="#FACC15" stroke="#D97706" stroke-width="1.6"/><path d="M10 22h11a4 4 0 0 0 .8-7.9A5 5 0 0 0 12 12a3.5 3.5 0 0 0-2 10z" fill="#38BDF8" stroke="#0284C7" stroke-width="1.6"/></svg>`,
  temp_freezing: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><path d="M14 3v22M4.5 8.5l19 11M23.5 8.5l-19 11" stroke="#06B6D4" stroke-width="2.6" stroke-linecap="round"/><circle cx="14" cy="14" r="3" fill="#CFFAFE" stroke="#0891B2" stroke-width="1.6"/></svg>`,
  moons: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><path d="M18.5 5a9.5 9.5 0 1 0 4.5 17.8A8 8 0 0 1 18.5 5z" fill="#FDE047" stroke="#CA8A04" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  distance: `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true"><circle cx="6" cy="18" r="3.5" fill="#2563EB"/><circle cx="22" cy="10" r="4" fill="#A855F7"/><path d="M9 16l10-4.5" stroke="#64748B" stroke-width="2.2" stroke-dasharray="3 3" stroke-linecap="round"/></svg>`,
  rocket_launch: `<svg viewBox="0 0 120 140" width="110" height="128" aria-hidden="true">
    <path d="M46 98c4 14 9 24 14 34 5-10 10-20 14-34z" fill="#F97316"/>
    <path d="M52 98c2.5 9 5.5 16 8 22 2.5-6 5.5-13 8-22z" fill="#FEF08A"/>
    <path d="M36 78l-16 20 18-4z" fill="#EF4444" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
    <path d="M84 78l16 20-18-4z" fill="#EF4444" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
    <path d="M60 10c18 16 24 40 24 68l-6 18H42l-6-18c0-28 6-52 24-68z" fill="#F8FAFC" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M46 28c4-7 9-13 14-18 5 5 10 11 14 18z" fill="#EF4444" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="60" cy="56" r="13" fill="#38BDF8" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="56" cy="52" r="4" fill="#E0F2FE"/>
    <rect x="44" y="88" width="32" height="10" rx="4" fill="#334155" stroke="#1E293B" stroke-width="3"/>
  </svg>`,
};

/** 5 Animal Kingdom classification badge SVG icons. */
export const ANIMAL_GROUP_SVGS = {
  mammals: `<svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
    <circle cx="15" cy="17" r="5" fill="#D97706"/>
    <circle cx="24" cy="13" r="5" fill="#D97706"/>
    <circle cx="33" cy="17" r="5" fill="#D97706"/>
    <path d="M13 31c0-6 5-10 11-10s11 4 11 10c0 5-4 8-11 8s-11-3-11-8z" fill="#B45309"/>
  </svg>`,
  birds: `<svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
    <path d="M8 36c4-14 16-24 32-26-4 14-12 24-26 26z" fill="#0284C7" stroke="#0C4A6E" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M10 38L32 16" stroke="#E0F2FE" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,
  reptiles_amphibians: `<svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
    <ellipse cx="24" cy="27" rx="15" ry="11" fill="#16A34A" stroke="#14532D" stroke-width="2.5"/>
    <circle cx="17" cy="16" r="5" fill="#22C55E" stroke="#14532D" stroke-width="2.2"/>
    <circle cx="31" cy="16" r="5" fill="#22C55E" stroke="#14532D" stroke-width="2.2"/>
    <circle cx="17" cy="16" r="2" fill="#0F172A"/>
    <circle cx="31" cy="16" r="2" fill="#0F172A"/>
    <path d="M17 29q7 5 14 0" fill="none" stroke="#14532D" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,
  marine: `<svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
    <path d="M6 26c6-5 12 5 18 0s12 5 18 0" fill="none" stroke="#0284C7" stroke-width="4" stroke-linecap="round"/>
    <path d="M6 36c6-5 12 5 18 0s12 5 18 0" fill="none" stroke="#38BDF8" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="24" cy="16" rx="10" ry="6" fill="#F97316" stroke="#9A3412" stroke-width="2"/>
    <polygon points="34,16 42,11 42,21" fill="#F97316" stroke="#9A3412" stroke-width="2" stroke-linejoin="round"/>
  </svg>`,
  insects: `<svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
    <circle cx="24" cy="27" r="12" fill="#EF4444" stroke="#1E293B" stroke-width="2.4"/>
    <circle cx="24" cy="14" r="6" fill="#1E293B"/>
    <path d="M24 16v23" stroke="#1E293B" stroke-width="2.4"/>
    <circle cx="18" cy="25" r="2.2" fill="#1E293B"/>
    <circle cx="30" cy="25" r="2.2" fill="#1E293B"/>
    <circle cx="19" cy="32" r="2.2" fill="#1E293B"/>
    <circle cx="29" cy="32" r="2.2" fill="#1E293B"/>
  </svg>`,
};

/** 3 Habitat badge SVG icons: Land, Water, Air. */
export const HABITAT_SVGS = {
  land: `<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
    <path d="M4 28l9-14 7 9 5-7 7 12z" fill="#22C55E" stroke="#15803D" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="26" cy="9" r="4" fill="#FACC15"/>
  </svg>`,
  water: `<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
    <path d="M4 15c4-4 8 4 12 0s8 4 12 0 4 2 4 2" fill="none" stroke="#0284C7" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M4 24c4-4 8 4 12 0s8 4 12 0 4 2 4 2" fill="none" stroke="#38BDF8" stroke-width="3.2" stroke-linecap="round"/>
  </svg>`,
  air: `<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
    <path d="M9 24h18a5 5 0 0 0 1-9.8A6.5 6.5 0 0 0 15.5 11 4.5 4.5 0 0 0 9 24z" fill="#BAE6FD" stroke="#0284C7" stroke-width="2.2" stroke-linejoin="round"/>
  </svg>`,
};

/** 3 Diet badge SVG icons: Herbivore (leaf), Carnivore (meat), Omnivore (fruit + fish). */
export const DIET_SVGS = {
  herbivore: `<svg viewBox="0 0 36 36" width="26" height="26" aria-hidden="true">
    <path d="M7 29C7 15 16 7 29 7c0 13-8 22-22 22z" fill="#22C55E" stroke="#15803D" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M7 29L22 14" stroke="#DCFCE7" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,
  carnivore: `<svg viewBox="0 0 36 36" width="26" height="26" aria-hidden="true">
    <path d="M22 22l7 7" stroke="#E2E8F0" stroke-width="5" stroke-linecap="round"/>
    <circle cx="30" cy="28" r="2.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.5"/>
    <circle cx="28" cy="30" r="2.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.5"/>
    <ellipse cx="16" cy="16" rx="10" ry="8" fill="#EF4444" stroke="#991B1B" stroke-width="2.2" transform="rotate(-35 16 16)"/>
    <circle cx="14" cy="14" r="3" fill="#FCA5A5"/>
  </svg>`,
  omnivore: `<svg viewBox="0 0 36 36" width="26" height="26" aria-hidden="true">
    <circle cx="12" cy="21" r="7" fill="#EF4444" stroke="#991B1B" stroke-width="2"/>
    <path d="M12 14c1-3 3-4 5-4" fill="none" stroke="#16A34A" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="25" cy="15" rx="7" ry="4.5" fill="#38BDF8" stroke="#0369A1" stroke-width="2"/>
    <polygon points="31,15 35,11 35,19" fill="#0284C7"/>
  </svg>`,
};

/** 21 colorful, transparent-background custom SVGs for the Animal Kingdom Encyclopedia. */
export const ANIMAL_SVGS = {
  // ---- Mammals (5) ----
  lion: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <circle cx="60" cy="56" r="38" fill="#D97706" stroke="#78350F" stroke-width="3.5" stroke-dasharray="14 4"/>
    <circle cx="60" cy="56" r="34" fill="#B45309"/>
    <circle cx="36" cy="34" r="9" fill="#FBBF24" stroke="#78350F" stroke-width="3"/>
    <circle cx="84" cy="34" r="9" fill="#FBBF24" stroke="#78350F" stroke-width="3"/>
    <circle cx="60" cy="58" r="24" fill="#FBBF24" stroke="#78350F" stroke-width="3"/>
    <ellipse cx="60" cy="68" rx="11" ry="8" fill="#FEF3C7"/>
    <circle cx="51" cy="54" r="3.8" fill="#1E293B"/>
    <circle cx="69" cy="54" r="3.8" fill="#1E293B"/>
    <polygon points="55,62 65,62 60,68" fill="#78350F"/>
    <path d="M54 72q6 5 12 0" fill="none" stroke="#78350F" stroke-width="2.8" stroke-linecap="round"/>
    <rect x="44" y="84" width="32" height="20" rx="10" fill="#F59E0B" stroke="#78350F" stroke-width="3"/>
  </svg>`,

  elephant: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="26" cy="56" rx="18" ry="26" fill="#94A3B8" stroke="#334155" stroke-width="3.5"/>
    <ellipse cx="26" cy="58" rx="10" ry="16" fill="#FBCFE8" opacity="0.65"/>
    <ellipse cx="94" cy="56" rx="18" ry="26" fill="#94A3B8" stroke="#334155" stroke-width="3.5"/>
    <ellipse cx="94" cy="58" rx="10" ry="16" fill="#FBCFE8" opacity="0.65"/>
    <circle cx="60" cy="56" r="28" fill="#CBD5E1" stroke="#334155" stroke-width="3.5"/>
    <path d="M52 64c0 18-2 28 8 34 8 4 14-2 12-10-2-4-6-2-6 2" fill="#94A3B8" stroke="#334155" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M40 72l-6 12M80 72l6 12" stroke="#FEF9C3" stroke-width="5.5" stroke-linecap="round"/>
    <circle cx="49" cy="50" r="3.8" fill="#0F172A"/>
    <circle cx="71" cy="50" r="3.8" fill="#0F172A"/>
  </svg>`,

  bear: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <circle cx="34" cy="30" r="13" fill="#92400E" stroke="#451A03" stroke-width="3.5"/>
    <circle cx="34" cy="30" r="6" fill="#FDE68A"/>
    <circle cx="86" cy="30" r="13" fill="#92400E" stroke="#451A03" stroke-width="3.5"/>
    <circle cx="86" cy="30" r="6" fill="#FDE68A"/>
    <ellipse cx="60" cy="88" rx="30" ry="20" fill="#92400E" stroke="#451A03" stroke-width="3.5"/>
    <circle cx="60" cy="56" r="28" fill="#A16207" stroke="#451A03" stroke-width="3.5"/>
    <ellipse cx="60" cy="66" rx="14" ry="11" fill="#FEF3C7"/>
    <circle cx="49" cy="51" r="3.8" fill="#1E293B"/>
    <circle cx="71" cy="51" r="3.8" fill="#1E293B"/>
    <ellipse cx="60" cy="61" rx="6" ry="4.5" fill="#1E293B"/>
    <path d="M54 70q6 5 12 0" fill="none" stroke="#451A03" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  dolphin: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M56 32l12-14 4 18z" fill="#0284C7" stroke="#0C4A6E" stroke-width="3" stroke-linejoin="round"/>
    <path d="M16 74c12-30 46-44 74-24 10 7 15 14 18 18-10 5-18 4-24 0-18-8-34 4-42 22l-14-4-12 6 6-14z" fill="#38BDF8" stroke="#0C4A6E" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M40 70c14-10 30-10 44-2" fill="none" stroke="#E0F2FE" stroke-width="6" stroke-linecap="round"/>
    <circle cx="84" cy="56" r="3.8" fill="#0F172A"/>
    <path d="M94 64c4 1 8 0 12-2" fill="none" stroke="#0C4A6E" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="28" cy="36" r="4" fill="#BAE6FD"/>
    <circle cx="38" cy="24" r="3" fill="#BAE6FD"/>
  </svg>`,

  giraffe: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M48 24v-10M66 24v-10" stroke="#92400E" stroke-width="4" stroke-linecap="round"/>
    <circle cx="48" cy="13" r="4.5" fill="#92400E"/>
    <circle cx="66" cy="13" r="4.5" fill="#92400E"/>
    <ellipse cx="42" cy="28" rx="8" ry="4.5" fill="#FBBF24" stroke="#92400E" stroke-width="2.5" transform="rotate(-20 42 28)"/>
    <ellipse cx="72" cy="28" rx="8" ry="4.5" fill="#FBBF24" stroke="#92400E" stroke-width="2.5" transform="rotate(20 72 28)"/>
    <rect x="46" y="42" width="22" height="62" rx="10" fill="#FACC15" stroke="#92400E" stroke-width="3.5"/>
    <ellipse cx="58" cy="34" rx="16" ry="14" fill="#FACC15" stroke="#92400E" stroke-width="3.5"/>
    <ellipse cx="64" cy="40" rx="9" ry="6" fill="#FEF3C7"/>
    <circle cx="54" cy="31" r="3.2" fill="#1E293B"/>
    <circle cx="66" cy="31" r="3.2" fill="#1E293B"/>
    <circle cx="53" cy="62" r="5" fill="#B45309"/>
    <circle cx="61" cy="78" r="5.5" fill="#B45309"/>
    <circle cx="52" cy="92" r="4.5" fill="#B45309"/>
  </svg>`,

  // ---- Birds (4) ----
  eagle: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M10 48c16-14 34-10 46 6L34 74c-12-4-20-12-24-26z" fill="#78350F" stroke="#451A03" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M110 48c-16-14-34-10-46 6l22 20c12-4 20-12 24-26z" fill="#78350F" stroke="#451A03" stroke-width="3.5" stroke-linejoin="round"/>
    <ellipse cx="60" cy="72" rx="20" ry="26" fill="#92400E" stroke="#451A03" stroke-width="3.5"/>
    <circle cx="60" cy="40" r="18" fill="#FFFFFF" stroke="#334155" stroke-width="3"/>
    <path d="M54 44h14l-7 13z" fill="#FACC15" stroke="#92400E" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="53" cy="38" r="3.2" fill="#0F172A"/>
    <circle cx="67" cy="38" r="3.2" fill="#0F172A"/>
    <path d="M52 96v10M68 96v10" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/>
  </svg>`,

  penguin: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="32" cy="68" rx="10" ry="22" fill="#1E293B" transform="rotate(18 32 68)"/>
    <ellipse cx="88" cy="68" rx="10" ry="22" fill="#1E293B" transform="rotate(-18 88 68)"/>
    <ellipse cx="60" cy="64" rx="28" ry="38" fill="#1E293B" stroke="#0F172A" stroke-width="3"/>
    <ellipse cx="60" cy="72" rx="19" ry="26" fill="#FFFFFF"/>
    <circle cx="50" cy="44" r="5" fill="#FFFFFF"/><circle cx="50" cy="44" r="2.6" fill="#0F172A"/>
    <circle cx="70" cy="44" r="5" fill="#FFFFFF"/><circle cx="70" cy="44" r="2.6" fill="#0F172A"/>
    <polygon points="53,51 67,51 60,61" fill="#F97316" stroke="#9A3412" stroke-width="2" stroke-linejoin="round"/>
    <ellipse cx="48" cy="102" rx="11" ry="5" fill="#F97316" stroke="#9A3412" stroke-width="2"/>
    <ellipse cx="72" cy="102" rx="11" ry="5" fill="#F97316" stroke="#9A3412" stroke-width="2"/>
  </svg>`,

  owl: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M32 24l14 14h28l14-14-4 28c6 26-8 46-24 46S30 78 36 52z" fill="#92400E" stroke="#451A03" stroke-width="3.5" stroke-linejoin="round"/>
    <ellipse cx="60" cy="76" rx="19" ry="20" fill="#FEF3C7"/>
    <path d="M48 70q4 4 8 0M64 70q4 4 8 0M56 82q4 4 8 0" fill="none" stroke="#B45309" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="48" cy="50" r="11" fill="#FFFFFF" stroke="#451A03" stroke-width="2.5"/>
    <circle cx="48" cy="50" r="4.8" fill="#1E293B"/>
    <circle cx="72" cy="50" r="11" fill="#FFFFFF" stroke="#451A03" stroke-width="2.5"/>
    <circle cx="72" cy="50" r="4.8" fill="#1E293B"/>
    <polygon points="55,57 65,57 60,67" fill="#F59E0B" stroke="#92400E" stroke-width="2" stroke-linejoin="round"/>
  </svg>`,

  parrot: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M54 20c-8-8-18-6-16 4" fill="none" stroke="#EF4444" stroke-width="6" stroke-linecap="round"/>
    <path d="M44 82l-16 24 18-4 10-18z" fill="#2563EB" stroke="#1E3A8A" stroke-width="3" stroke-linejoin="round"/>
    <path d="M42 54c0-20 12-30 26-30s22 12 20 30c-2 22-14 36-28 36s-18-16-18-36z" fill="#EF4444" stroke="#991B1B" stroke-width="3.5"/>
    <path d="M50 54c12-4 26 2 28 18-8 10-20 12-28 4z" fill="#22C55E" stroke="#14532D" stroke-width="3" stroke-linejoin="round"/>
    <path d="M56 64c8-2 16 2 18 10-6 4-14 4-18-2z" fill="#FACC15"/>
    <circle cx="74" cy="40" r="7" fill="#FFFFFF"/>
    <circle cx="75" cy="40" r="3.4" fill="#0F172A"/>
    <path d="M84 40c10 0 14 8 10 16-4-4-8-4-12-2z" fill="#F59E0B" stroke="#78350F" stroke-width="2.8" stroke-linejoin="round"/>
  </svg>`,

  // ---- Reptiles & Amphibians (4) ----
  crocodile: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M12 72c10-20 28-24 48-20h44c6 0 8 8 4 14l-14 4h12c2 8-4 14-14 14H28c-10 0-18-4-16-12z" fill="#16A34A" stroke="#14532D" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="34,51 40,42 46,51" fill="#15803D"/>
    <polygon points="48,50 54,41 60,50" fill="#15803D"/>
    <circle cx="74" cy="46" r="7" fill="#22C55E" stroke="#14532D" stroke-width="2.5"/>
    <circle cx="75" cy="46" r="3" fill="#0F172A"/>
    <path d="M82 70l4 5 4-5 4 5 4-5" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linejoin="round"/>
    <rect x="34" y="82" width="12" height="14" rx="5" fill="#15803D" stroke="#14532D" stroke-width="2.5"/>
    <rect x="68" y="82" width="12" height="14" rx="5" fill="#15803D" stroke="#14532D" stroke-width="2.5"/>
  </svg>`,

  turtle: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="32" cy="84" rx="14" ry="8" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
    <ellipse cx="76" cy="84" rx="14" ry="8" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
    <circle cx="96" cy="64" r="14" fill="#4ADE80" stroke="#14532D" stroke-width="3"/>
    <circle cx="100" cy="60" r="3.2" fill="#0F172A"/>
    <path d="M98 70q4 3 8 0" fill="none" stroke="#14532D" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M22 76a36 32 0 0 1 68 0z" fill="#059669" stroke="#14532D" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="56,48 68,56 64,70 48,70 44,56" fill="#34D399" stroke="#065F46" stroke-width="2.5" stroke-linejoin="round"/>
  </svg>`,

  chameleon: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M26 78c-12 0-16-14-6-20 8-4 14 4 8 10-4 4-8 0-6-4" fill="none" stroke="#10B981" stroke-width="8" stroke-linecap="round"/>
    <path d="M26 76c4-24 22-38 46-36l24-8 8 24-16 14H40z" fill="#22C55E" stroke="#14532D" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M44 46c6 8 6 18 2 26M60 44c6 10 6 20 2 28" stroke="#FACC15" stroke-width="5" stroke-linecap="round"/>
    <circle cx="84" cy="48" r="8" fill="#FEF08A" stroke="#14532D" stroke-width="2.5"/>
    <circle cx="85" cy="48" r="3.5" fill="#0F172A"/>
    <path d="M44 76v14M74 76v14" stroke="#15803D" stroke-width="5" stroke-linecap="round"/>
    <path d="M18 92h84" stroke="#92400E" stroke-width="6" stroke-linecap="round"/>
  </svg>`,

  frog: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="26" cy="84" rx="14" ry="12" fill="#16A34A" stroke="#14532D" stroke-width="3"/>
    <ellipse cx="94" cy="84" rx="14" ry="12" fill="#16A34A" stroke="#14532D" stroke-width="3"/>
    <ellipse cx="60" cy="70" rx="34" ry="26" fill="#22C55E" stroke="#14532D" stroke-width="3.5"/>
    <ellipse cx="60" cy="78" rx="22" ry="14" fill="#DCFCE7"/>
    <circle cx="42" cy="40" r="13" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
    <circle cx="78" cy="40" r="13" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
    <circle cx="42" cy="40" r="7" fill="#FFFFFF"/><circle cx="42" cy="40" r="3.5" fill="#0F172A"/>
    <circle cx="78" cy="40" r="7" fill="#FFFFFF"/><circle cx="78" cy="40" r="3.5" fill="#0F172A"/>
    <path d="M44 64q16 12 32 0" fill="none" stroke="#14532D" stroke-width="3.2" stroke-linecap="round"/>
  </svg>`,

  // ---- Marine Life (4) ----
  shark: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <polygon points="56,42 70,16 78,44" fill="#64748B" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="10,60 28,44 24,60 28,78" fill="#64748B" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
    <path d="M22 60c14-18 44-24 72-12 10 4 16 10 16 14-8 10-26 18-50 18-18 0-30-8-38-20z" fill="#94A3B8" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M36 68c18 10 44 10 66-2" fill="#F8FAFC"/>
    <circle cx="88" cy="54" r="3.8" fill="#0F172A"/>
    <path d="M74 66l4 4 4-4 4 4 4-4" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M58 55v10M64 55v10" stroke="#334155" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,

  octopus: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M24 74c-6 18 8 26 16 14M42 76c0 20 14 22 18 10M60 76c4 20 18 22 18 8M78 74c8 18 22 18 18-2" fill="none" stroke="#DB2777" stroke-width="8" stroke-linecap="round"/>
    <circle cx="60" cy="48" r="28" fill="#EC4899" stroke="#831843" stroke-width="3.5"/>
    <circle cx="49" cy="48" r="6" fill="#FFFFFF"/><circle cx="49" cy="48" r="3" fill="#0F172A"/>
    <circle cx="71" cy="48" r="6" fill="#FFFFFF"/><circle cx="71" cy="48" r="3" fill="#0F172A"/>
    <path d="M52 60q8 6 16 0" fill="none" stroke="#831843" stroke-width="3" stroke-linecap="round"/>
    <circle cx="44" cy="34" r="4" fill="#F9A8D4" opacity="0.7"/>
  </svg>`,

  whale: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M44 38c-4-12-16-12-16-4M52 36c2-14 14-14 16-4" fill="none" stroke="#38BDF8" stroke-width="4" stroke-linecap="round"/>
    <path d="M16 72c0-24 24-34 56-28 20 4 28 16 32 28-14 12-32 18-54 18-20 0-34-6-34-18z" fill="#2563EB" stroke="#1E3A8A" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M22 76c16 10 42 10 66 0" fill="none" stroke="#BFDBFE" stroke-width="7" stroke-linecap="round"/>
    <circle cx="36" cy="64" r="4" fill="#0F172A"/>
    <path d="M28 73q6 4 12 0" fill="none" stroke="#1E3A8A" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  clownfish: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <polygon points="88,60 112,40 112,80" fill="#F97316" stroke="#9A3412" stroke-width="3.5" stroke-linejoin="round"/>
    <ellipse cx="56" cy="60" rx="36" ry="24" fill="#F97316" stroke="#9A3412" stroke-width="3.5"/>
    <path d="M46 37v46M68 38v44" stroke="#FFFFFF" stroke-width="9"/>
    <path d="M41.5 38v44M50.5 38v44M63.5 39v42M72.5 39v42" stroke="#1E293B" stroke-width="2.2"/>
    <circle cx="34" cy="56" r="5" fill="#FFFFFF"/><circle cx="33" cy="56" r="2.8" fill="#0F172A"/>
    <path d="M24 65q5 4 10 0" fill="none" stroke="#9A3412" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  // ---- Insects (4) ----
  bee: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="44" cy="36" rx="18" ry="12" fill="#E0F2FE" stroke="#38BDF8" stroke-width="3" transform="rotate(-24 44 36)"/>
    <ellipse cx="76" cy="36" rx="18" ry="12" fill="#E0F2FE" stroke="#38BDF8" stroke-width="3" transform="rotate(24 76 36)"/>
    <ellipse cx="60" cy="68" rx="32" ry="22" fill="#FACC15" stroke="#854D0E" stroke-width="3.5"/>
    <rect x="44" y="48" width="9" height="40" rx="4" fill="#1E293B"/>
    <rect x="64" y="48" width="9" height="40" rx="4" fill="#1E293B"/>
    <circle cx="82" cy="63" r="3.6" fill="#1E293B"/>
    <path d="M84 48q6-10 12-8" fill="none" stroke="#1E293B" stroke-width="2.8" stroke-linecap="round"/>
  </svg>`,

  butterfly: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="34" cy="46" rx="24" ry="20" fill="#F43F5E" stroke="#9F1239" stroke-width="3" transform="rotate(-18 34 46)"/>
    <ellipse cx="86" cy="46" rx="24" ry="20" fill="#F43F5E" stroke="#9F1239" stroke-width="3" transform="rotate(18 86 46)"/>
    <ellipse cx="38" cy="78" rx="18" ry="15" fill="#FB923C" stroke="#9A3412" stroke-width="3"/>
    <ellipse cx="82" cy="78" rx="18" ry="15" fill="#FB923C" stroke="#9A3412" stroke-width="3"/>
    <circle cx="34" cy="46" r="7" fill="#FEF08A"/>
    <circle cx="86" cy="46" r="7" fill="#FEF08A"/>
    <rect x="54" y="34" width="12" height="54" rx="6" fill="#312E81"/>
    <path d="M55 34q-8-14-15-12M65 34q8-14 15-12" fill="none" stroke="#312E81" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  ladybug: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M26 54l-12-6M24 72l-12 4M94 54l12-6M96 72l12 4" stroke="#1E293B" stroke-width="4" stroke-linecap="round"/>
    <circle cx="60" cy="34" r="16" fill="#1E293B"/>
    <path d="M52 20q-6-10-12-8M68 20q6-10 12-8" fill="none" stroke="#1E293B" stroke-width="3" stroke-linecap="round"/>
    <circle cx="54" cy="30" r="3" fill="#FFFFFF"/>
    <circle cx="66" cy="30" r="3" fill="#FFFFFF"/>
    <circle cx="60" cy="68" r="32" fill="#EF4444" stroke="#1E293B" stroke-width="3.5"/>
    <path d="M60 36v64" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="44" cy="58" r="5.5" fill="#1E293B"/>
    <circle cx="76" cy="58" r="5.5" fill="#1E293B"/>
    <circle cx="46" cy="78" r="5.5" fill="#1E293B"/>
    <circle cx="74" cy="78" r="5.5" fill="#1E293B"/>
  </svg>`,

  ant: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M40 72l-10 18M58 72v20M76 72l10 18M88 42q8-14 16-12M82 40q2-14 10-18" fill="none" stroke="#7F1D1D" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="32" cy="64" rx="18" ry="14" fill="#B91C1C" stroke="#450A0A" stroke-width="3.5"/>
    <circle cx="58" cy="64" r="12" fill="#DC2626" stroke="#450A0A" stroke-width="3.5"/>
    <circle cx="82" cy="54" r="15" fill="#EF4444" stroke="#450A0A" stroke-width="3.5"/>
    <circle cx="87" cy="50" r="3.4" fill="#FFFFFF"/>
    <circle cx="88" cy="50" r="1.8" fill="#0F172A"/>
    <path d="M84 60q4 3 8 0" fill="none" stroke="#450A0A" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
};
