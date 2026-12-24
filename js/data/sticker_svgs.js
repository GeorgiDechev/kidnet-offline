/**
 * Offline KidNet — Collectible Sticker Album SVG Catalog & Page Scenes.
 *
 * Defines 36 custom transparent-background inline SVG stickers organized
 * across 4 themed album pages (9 stickers per page), plus 4 illustrated
 * background scene SVGs for interactive sticker placement.
 *
 * Zero external URLs; 100% offline vector artwork tailored for ages 3–6.
 */

export const STICKER_PAGES = [
  {
    id: 'space',
    labelKey: 'stickers.pages.space',
    accent: '#4F46E5',
    bg: '#EEF2FF',
    border: '#A5B4FC',
  },
  {
    id: 'animals',
    labelKey: 'stickers.pages.animals',
    accent: '#16A34A',
    bg: '#F0FDF4',
    border: '#86EFAC',
  },
  {
    id: 'machines',
    labelKey: 'stickers.pages.machines',
    accent: '#EA580C',
    bg: '#FFF7ED',
    border: '#FDBA74',
  },
  {
    id: 'magic',
    labelKey: 'stickers.pages.magic',
    accent: '#DB2777',
    bg: '#FDF2F8',
    border: '#F9A8D4',
  },
];

export const STICKER_PAGE_IDS = STICKER_PAGES.map((page) => page.id);

/** 36 unique collectible transparent-background SVG stickers (9 × 4 pages). */
export const STICKER_CATALOG = [
  /* ---------- Page 1: Space Explorers (9) ---------- */
  {
    id: 'rocket',
    pageId: 'space',
    labelKey: 'stickers.items.rocket',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M50 8c18 16 20 38 17 58H33c-3-20-1-42 17-58z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M50 8c7 6 11 14 13 22H37c2-8 6-16 13-22z" fill="#EF4444" stroke="#1E3A8A" stroke-width="3"/>
      <circle cx="50" cy="44" r="10" fill="#E0F2FE" stroke="#1E3A8A" stroke-width="3"/>
      <circle cx="47" cy="41" r="3" fill="#FFFFFF"/>
      <path d="M33 48L17 68l16-2zM67 48l16 20-16-2z" fill="#F97316" stroke="#9A3412" stroke-width="3" stroke-linejoin="round"/>
      <path d="M40 66c0 12 6 20 10 26 4-6 10-14 10-26z" fill="#FACC15" stroke="#EA580C" stroke-width="2.5"/>
    </svg>`,
  },
  {
    id: 'astronaut',
    pageId: 'space',
    labelKey: 'stickers.items.astronaut',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <rect x="28" y="52" width="44" height="32" rx="14" fill="#F8FAFC" stroke="#334155" stroke-width="3.5"/>
      <rect x="40" y="60" width="20" height="12" rx="4" fill="#38BDF8" stroke="#1E3A8A" stroke-width="2.5"/>
      <circle cx="50" cy="34" r="22" fill="#FFFFFF" stroke="#334155" stroke-width="3.5"/>
      <rect x="34" y="22" width="32" height="22" rx="11" fill="#1E3A8A"/>
      <ellipse cx="43" cy="29" rx="5" ry="3" fill="#93C5FD" opacity="0.75"/>
      <path d="M28 58l-12 12M72 58l12-10" stroke="#F8FAFC" stroke-width="9" stroke-linecap="round"/>
      <path d="M28 58l-12 12M72 58l12-10" stroke="#334155" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="34" y="80" width="12" height="12" rx="5" fill="#F97316" stroke="#9A3412" stroke-width="2.5"/>
      <rect x="54" y="80" width="12" height="12" rx="5" fill="#F97316" stroke="#9A3412" stroke-width="2.5"/>
    </svg>`,
  },
  {
    id: 'saturn',
    pageId: 'space',
    labelKey: 'stickers.items.saturn',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <ellipse cx="50" cy="52" rx="43" ry="13" fill="none" stroke="#FDE047" stroke-width="7" transform="rotate(-18 50 52)"/>
      <circle cx="50" cy="52" r="24" fill="#F59E0B" stroke="#92400E" stroke-width="3"/>
      <path d="M29 45h42M27 54h46M31 62h38" stroke="#FEF3C7" stroke-width="3.5" opacity="0.75" stroke-linecap="round"/>
      <path d="M12 65 A43 13 -18 0 0 88 39" fill="none" stroke="#FACC15" stroke-width="6" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'shooting_star',
    pageId: 'space',
    labelKey: 'stickers.items.shooting_star',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M12 78Q34 62 56 46" stroke="#38BDF8" stroke-width="8" stroke-linecap="round" opacity="0.75"/>
      <path d="M18 86Q40 68 62 52" stroke="#FDE047" stroke-width="6" stroke-linecap="round"/>
      <path d="M66 14l7 16 17 2-13 11 4 17-15-9-15 9 4-17-13-11 17-2z" fill="#FACC15" stroke="#B45309" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="62" cy="36" r="2.3" fill="#78350F"/><circle cx="70" cy="36" r="2.3" fill="#78350F"/>
      <path d="M62 42q4 4 8 0" fill="none" stroke="#78350F" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'moon_rover',
    pageId: 'space',
    labelKey: 'stickers.items.moon_rover',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <line x1="66" y1="42" x2="72" y2="18" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
      <circle cx="73" cy="16" r="6" fill="#38BDF8" stroke="#1E3A8A" stroke-width="2.5"/>
      <rect x="20" y="42" width="58" height="24" rx="9" fill="#F8FAFC" stroke="#334155" stroke-width="3.5"/>
      <rect x="28" y="48" width="24" height="12" rx="4" fill="#FACC15" stroke="#B45309" stroke-width="2.5"/>
      <circle cx="28" cy="74" r="10" fill="#475569" stroke="#0F172A" stroke-width="3"/><circle cx="28" cy="74" r="4" fill="#CBD5E1"/>
      <circle cx="50" cy="74" r="10" fill="#475569" stroke="#0F172A" stroke-width="3"/><circle cx="50" cy="74" r="4" fill="#CBD5E1"/>
      <circle cx="72" cy="74" r="10" fill="#475569" stroke="#0F172A" stroke-width="3"/><circle cx="72" cy="74" r="4" fill="#CBD5E1"/>
    </svg>`,
  },
  {
    id: 'alien_friend',
    pageId: 'space',
    labelKey: 'stickers.items.alien_friend',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M36 24L28 12M64 24L72 12" stroke="#16A34A" stroke-width="4" stroke-linecap="round"/>
      <circle cx="26" cy="11" r="5" fill="#FACC15" stroke="#15803D" stroke-width="2"/>
      <circle cx="74" cy="11" r="5" fill="#FACC15" stroke="#15803D" stroke-width="2"/>
      <ellipse cx="50" cy="44" rx="28" ry="23" fill="#4ADE80" stroke="#15803D" stroke-width="3.5"/>
      <rect x="34" y="64" width="32" height="24" rx="12" fill="#22C55E" stroke="#15803D" stroke-width="3.5"/>
      <circle cx="38" cy="40" r="6" fill="#FFFFFF"/><circle cx="38" cy="40" r="3" fill="#0F172A"/>
      <circle cx="50" cy="36" r="6.5" fill="#FFFFFF"/><circle cx="50" cy="36" r="3.2" fill="#0F172A"/>
      <circle cx="62" cy="40" r="6" fill="#FFFFFF"/><circle cx="62" cy="40" r="3" fill="#0F172A"/>
      <path d="M40 53q10 8 20 0" fill="none" stroke="#14532D" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'ufo',
    pageId: 'space',
    labelKey: 'stickers.items.ufo',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <polygon points="36,64 64,64 78,92 22,92" fill="#FEF08A" opacity="0.5"/>
      <path d="M30 46a20 18 0 0 1 40 0z" fill="#38BDF8" stroke="#0369A1" stroke-width="3"/>
      <ellipse cx="50" cy="52" rx="40" ry="15" fill="#A855F7" stroke="#581C87" stroke-width="3.5"/>
      <circle cx="26" cy="52" r="4.5" fill="#FDE047"/>
      <circle cx="42" cy="56" r="4.5" fill="#4ADE80"/>
      <circle cx="58" cy="56" r="4.5" fill="#F472B6"/>
      <circle cx="74" cy="52" r="4.5" fill="#FDE047"/>
    </svg>`,
  },
  {
    id: 'telescope',
    pageId: 'space',
    labelKey: 'stickers.items.telescope',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M48 56L28 88M48 56L48 90M48 56L68 88" stroke="#475569" stroke-width="5" stroke-linecap="round"/>
      <g transform="rotate(-24 52 44)">
        <rect x="20" y="34" width="60" height="20" rx="8" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3.5"/>
        <rect x="74" y="30" width="12" height="28" rx="4" fill="#FACC15" stroke="#B45309" stroke-width="3"/>
        <rect x="12" y="38" width="12" height="12" rx="3" fill="#94A3B8" stroke="#334155" stroke-width="2.5"/>
      </g>
      <circle cx="50" cy="54" r="6" fill="#F97316" stroke="#9A3412" stroke-width="2.5"/>
    </svg>`,
  },
  {
    id: 'sun_smile',
    pageId: 'space',
    labelKey: 'stickers.items.sun_smile',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M50 8v12M50 80v12M8 50h12M80 50h12M20 20l9 9M71 71l9 9M80 20l-9 9M29 71l-9 9" stroke="#F97316" stroke-width="6" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="25" fill="#FACC15" stroke="#D97706" stroke-width="3.5"/>
      <circle cx="41" cy="46" r="3" fill="#78350F"/><circle cx="59" cy="46" r="3" fill="#78350F"/>
      <circle cx="35" cy="54" r="4" fill="#FCA5A5" opacity="0.7"/>
      <circle cx="65" cy="54" r="4" fill="#FCA5A5" opacity="0.7"/>
      <path d="M41 56q9 8 18 0" fill="none" stroke="#78350F" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  },

  /* ---------- Page 2: Animal Friends (9) ---------- */
  {
    id: 'baby_lion',
    pageId: 'animals',
    labelKey: 'stickers.items.baby_lion',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <circle cx="50" cy="52" r="34" fill="#EA580C" stroke="#9A3412" stroke-width="3" stroke-dasharray="10 5"/>
      <circle cx="50" cy="52" r="30" fill="#F97316" stroke="#9A3412" stroke-width="3"/>
      <circle cx="30" cy="28" r="9" fill="#FBBF24" stroke="#9A3412" stroke-width="3"/>
      <circle cx="70" cy="28" r="9" fill="#FBBF24" stroke="#9A3412" stroke-width="3"/>
      <circle cx="50" cy="53" r="22" fill="#FDE68A" stroke="#B45309" stroke-width="2.5"/>
      <circle cx="42" cy="48" r="3.2" fill="#1E293B"/><circle cx="58" cy="48" r="3.2" fill="#1E293B"/>
      <polygon points="46,54 54,54 50,59" fill="#9A3412"/>
      <path d="M43 62q7 6 14 0" fill="none" stroke="#9A3412" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'happy_elephant',
    pageId: 'animals',
    labelKey: 'stickers.items.happy_elephant',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <ellipse cx="22" cy="50" rx="16" ry="22" fill="#93C5FD" stroke="#1D4ED8" stroke-width="3"/>
      <ellipse cx="78" cy="50" rx="16" ry="22" fill="#93C5FD" stroke="#1D4ED8" stroke-width="3"/>
      <circle cx="50" cy="48" r="24" fill="#60A5FA" stroke="#1D4ED8" stroke-width="3"/>
      <path d="M50 56c0 16 10 24 18 18" fill="none" stroke="#60A5FA" stroke-width="12" stroke-linecap="round"/>
      <path d="M50 56c0 16 10 24 18 18" fill="none" stroke="#1D4ED8" stroke-width="3" stroke-linecap="round"/>
      <circle cx="41" cy="44" r="3.2" fill="#0F172A"/><circle cx="59" cy="44" r="3.2" fill="#0F172A"/>
      <circle cx="35" cy="52" r="4" fill="#F9A8D4" opacity="0.7"/>
      <circle cx="65" cy="52" r="4" fill="#F9A8D4" opacity="0.7"/>
    </svg>`,
  },
  {
    id: 'cute_panda',
    pageId: 'animals',
    labelKey: 'stickers.items.cute_panda',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <circle cx="28" cy="26" r="11" fill="#1E293B"/>
      <circle cx="72" cy="26" r="11" fill="#1E293B"/>
      <circle cx="50" cy="54" r="30" fill="#FFFFFF" stroke="#1E293B" stroke-width="3.5"/>
      <ellipse cx="38" cy="50" rx="8" ry="10" fill="#1E293B" transform="rotate(-14 38 50)"/>
      <ellipse cx="62" cy="50" rx="8" ry="10" fill="#1E293B" transform="rotate(14 62 50)"/>
      <circle cx="39" cy="48" r="2.8" fill="#FFFFFF"/><circle cx="61" cy="48" r="2.8" fill="#FFFFFF"/>
      <ellipse cx="50" cy="60" rx="5" ry="3.5" fill="#1E293B"/>
      <path d="M43 66q7 6 14 0" fill="none" stroke="#1E293B" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'jumping_dolphin',
    pageId: 'animals',
    labelKey: 'stickers.items.jumping_dolphin',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M16 68c8-30 40-44 66-24 8 6 10 12 8 18-10 4-16-1-24-4-16-6-28 6-34 20l-10-4z" fill="#0EA5E9" stroke="#0369A1" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M46 34l8-14 8 14z" fill="#0284C7" stroke="#0369A1" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="72" cy="48" r="3.2" fill="#0F172A"/>
      <path d="M16 84q12-6 24 0t24 0 24 0" fill="none" stroke="#38BDF8" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'smiling_dino',
    pageId: 'animals',
    labelKey: 'stickers.items.smiling_dino',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M22 76c8-18 16-24 22-46 4-12 20-16 32-10 10 5 10 18-2 22H60l-2 34H22z" fill="#22C55E" stroke="#15803D" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="34,40 42,32 42,44" fill="#FACC15"/>
      <polygon points="28,54 36,46 36,58" fill="#FACC15"/>
      <circle cx="64" cy="27" r="3.2" fill="#0F172A"/>
      <path d="M62 34q7 4 12 0" fill="none" stroke="#14532D" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="42" cy="60" r="5" fill="#86EFAC"/>
    </svg>`,
  },
  {
    id: 'little_owl',
    pageId: 'animals',
    labelKey: 'stickers.items.little_owl',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M26 24l14 10h20l14-10-4 24c4 22-8 36-20 36S26 70 30 48z" fill="#A855F7" stroke="#581C87" stroke-width="3.2" stroke-linejoin="round"/>
      <ellipse cx="50" cy="66" rx="15" ry="16" fill="#F3E8FF"/>
      <circle cx="40" cy="46" r="9.5" fill="#FFFFFF" stroke="#581C87" stroke-width="2.5"/>
      <circle cx="60" cy="46" r="9.5" fill="#FFFFFF" stroke="#581C87" stroke-width="2.5"/>
      <circle cx="40" cy="46" r="4" fill="#1E293B"/><circle cx="60" cy="46" r="4" fill="#1E293B"/>
      <polygon points="46,52 54,52 50,60" fill="#F59E0B"/>
    </svg>`,
  },
  {
    id: 'puppy',
    pageId: 'animals',
    labelKey: 'stickers.items.puppy',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <ellipse cx="22" cy="48" rx="11" ry="20" fill="#92400E" stroke="#451A03" stroke-width="3" transform="rotate(14 22 48)"/>
      <ellipse cx="78" cy="48" rx="11" ry="20" fill="#92400E" stroke="#451A03" stroke-width="3" transform="rotate(-14 78 48)"/>
      <circle cx="50" cy="50" r="26" fill="#F59E0B" stroke="#78350F" stroke-width="3.2"/>
      <ellipse cx="50" cy="60" rx="14" ry="11" fill="#FEF3C7"/>
      <circle cx="40" cy="46" r="3.5" fill="#1E293B"/><circle cx="60" cy="46" r="3.5" fill="#1E293B"/>
      <ellipse cx="50" cy="56" rx="5.5" ry="4" fill="#451A03"/>
      <path d="M46 66q4 8 8 0" fill="#F43F5E" stroke="#9F1239" stroke-width="2"/>
    </svg>`,
  },
  {
    id: 'kitten',
    pageId: 'animals',
    labelKey: 'stickers.items.kitten',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <polygon points="24,42 28,16 44,32" fill="#FB923C" stroke="#9A3412" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="76,42 72,16 56,32" fill="#FB923C" stroke="#9A3412" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="50" cy="54" r="26" fill="#FDBA74" stroke="#9A3412" stroke-width="3.2"/>
      <circle cx="40" cy="50" r="3.5" fill="#1E293B"/><circle cx="60" cy="50" r="3.5" fill="#1E293B"/>
      <polygon points="46,56 54,56 50,61" fill="#F43F5E"/>
      <path d="M22 56h12M22 63h12M66 56h12M66 63h12" stroke="#9A3412" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M44 65q6 5 12 0" fill="none" stroke="#9A3412" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'butterfly',
    pageId: 'animals',
    labelKey: 'stickers.items.butterfly',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <ellipse cx="30" cy="40" rx="20" ry="16" fill="#EC4899" stroke="#9D174D" stroke-width="3" transform="rotate(-18 30 40)"/>
      <ellipse cx="70" cy="40" rx="20" ry="16" fill="#EC4899" stroke="#9D174D" stroke-width="3" transform="rotate(18 70 40)"/>
      <ellipse cx="34" cy="66" rx="15" ry="12" fill="#FACC15" stroke="#B45309" stroke-width="3"/>
      <ellipse cx="66" cy="66" rx="15" ry="12" fill="#FACC15" stroke="#B45309" stroke-width="3"/>
      <rect x="45" y="28" width="10" height="48" rx="5" fill="#312E81"/>
      <path d="M47 28q-6-10-12-10M53 28q6-10 12-10" fill="none" stroke="#312E81" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`,
  },

  /* ---------- Page 3: Mighty Machines (9) ---------- */
  {
    id: 'fire_truck',
    pageId: 'machines',
    labelKey: 'stickers.items.fire_truck',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <rect x="14" y="40" width="52" height="32" rx="6" fill="#EF4444" stroke="#991B1B" stroke-width="3"/>
      <path d="M66 44h16l8 12v16H66z" fill="#DC2626" stroke="#991B1B" stroke-width="3" stroke-linejoin="round"/>
      <rect x="70" y="48" width="12" height="10" rx="2" fill="#BAE6FD"/>
      <rect x="20" y="28" width="44" height="8" rx="3" fill="#E2E8F0" stroke="#475569" stroke-width="2.5"/>
      <circle cx="74" cy="39" r="5" fill="#38BDF8" stroke="#1E3A8A" stroke-width="2"/>
      <circle cx="30" cy="74" r="10" fill="#1E293B"/><circle cx="30" cy="74" r="4" fill="#CBD5E1"/>
      <circle cx="74" cy="74" r="10" fill="#1E293B"/><circle cx="74" cy="74" r="4" fill="#CBD5E1"/>
    </svg>`,
  },
  {
    id: 'steam_train',
    pageId: 'machines',
    labelKey: 'stickers.items.steam_train',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <circle cx="70" cy="18" r="7" fill="#E2E8F0"/>
      <circle cx="60" cy="24" r="5" fill="#CBD5E1"/>
      <rect x="64" y="28" width="10" height="18" rx="3" fill="#1E293B"/>
      <rect x="16" y="34" width="28" height="36" rx="5" fill="#2563EB" stroke="#1E3A8A" stroke-width="3"/>
      <rect x="22" y="40" width="16" height="12" rx="2" fill="#FEF08A"/>
      <rect x="44" y="44" width="38" height="26" rx="6" fill="#EF4444" stroke="#991B1B" stroke-width="3"/>
      <circle cx="28" cy="74" r="10" fill="#FACC15" stroke="#854D0E" stroke-width="3"/>
      <circle cx="56" cy="74" r="9" fill="#FACC15" stroke="#854D0E" stroke-width="3"/>
      <circle cx="76" cy="74" r="9" fill="#FACC15" stroke="#854D0E" stroke-width="3"/>
    </svg>`,
  },
  {
    id: 'excavator',
    pageId: 'machines',
    labelKey: 'stickers.items.excavator',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M56 48L72 24l16 14" fill="none" stroke="#D97706" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M84 36l10 12-12 6z" fill="#475569" stroke="#0F172A" stroke-width="2.5"/>
      <rect x="18" y="38" width="38" height="28" rx="7" fill="#FACC15" stroke="#A16207" stroke-width="3"/>
      <rect x="24" y="44" width="18" height="12" rx="3" fill="#E0F2FE"/>
      <rect x="14" y="66" width="54" height="16" rx="8" fill="#334155" stroke="#0F172A" stroke-width="3"/>
      <circle cx="24" cy="74" r="4" fill="#CBD5E1"/><circle cx="41" cy="74" r="4" fill="#CBD5E1"/><circle cx="58" cy="74" r="4" fill="#CBD5E1"/>
    </svg>`,
  },
  {
    id: 'airplane',
    pageId: 'machines',
    labelKey: 'stickers.items.airplane',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M14 54h56c12 0 20-4 20-10s-8-10-20-10H36L22 22h-8l6 18H14z" fill="#38BDF8" stroke="#0369A1" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="44,50 64,50 48,78 36,78" fill="#0284C7" stroke="#0369A1" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="48" cy="43" r="3.5" fill="#FFFFFF"/><circle cx="60" cy="43" r="3.5" fill="#FFFFFF"/><circle cx="72" cy="43" r="3.5" fill="#FFFFFF"/>
    </svg>`,
  },
  {
    id: 'pirate_ship',
    pageId: 'machines',
    labelKey: 'stickers.items.pirate_ship',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <line x1="50" y1="16" x2="50" y2="62" stroke="#78350F" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M50 22c18 4 24 16 22 30H50z" fill="#FEF9C3" stroke="#92400E" stroke-width="2.5"/>
      <polygon points="50,14 68,19 50,24" fill="#EF4444"/>
      <path d="M16 60h68l-10 22H26z" fill="#92400E" stroke="#451A03" stroke-width="3" stroke-linejoin="round"/>
      <path d="M12 86q12-6 24 0t24 0 28 0" fill="none" stroke="#0EA5E9" stroke-width="4.5" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'submarine',
    pageId: 'machines',
    labelKey: 'stickers.items.submarine',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M50 38V20h10" fill="none" stroke="#B45309" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="38" y="34" width="24" height="16" rx="5" fill="#F59E0B" stroke="#92400E" stroke-width="3"/>
      <ellipse cx="52" cy="60" rx="34" ry="18" fill="#FACC15" stroke="#92400E" stroke-width="3.2"/>
      <polygon points="10,50 20,60 10,70" fill="#EF4444" stroke="#991B1B" stroke-width="2.5"/>
      <circle cx="38" cy="60" r="6.5" fill="#BAE6FD" stroke="#0369A1" stroke-width="2.5"/>
      <circle cx="56" cy="60" r="6.5" fill="#BAE6FD" stroke="#0369A1" stroke-width="2.5"/>
      <circle cx="72" cy="60" r="5.5" fill="#BAE6FD" stroke="#0369A1" stroke-width="2.5"/>
    </svg>`,
  },
  {
    id: 'helicopter',
    pageId: 'machines',
    labelKey: 'stickers.items.helicopter',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <line x1="20" y1="22" x2="84" y2="22" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
      <line x1="52" y1="22" x2="52" y2="36" stroke="#334155" stroke-width="4"/>
      <path d="M16 48h24v12H16l-6-6z" fill="#16A34A" stroke="#14532D" stroke-width="2.8"/>
      <ellipse cx="58" cy="52" rx="26" ry="18" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
      <path d="M56 36a22 15 0 0 1 24 16H56z" fill="#BAE6FD" stroke="#0369A1" stroke-width="2.5"/>
      <path d="M36 78h44M44 70v8M68 70v8" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'hot_air_balloon',
    pageId: 'machines',
    labelKey: 'stickers.items.hot_air_balloon',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M50 10c-22 0-32 16-32 32 0 18 14 26 22 32h20c8-6 22-14 22-32 0-16-10-32-32-32z" fill="#EC4899" stroke="#9D174D" stroke-width="3"/>
      <path d="M50 10c-10 12-10 48 0 64M50 10c10 12 10 48 0 64" fill="none" stroke="#FACC15" stroke-width="6"/>
      <line x1="42" y1="74" x2="42" y2="82" stroke="#78350F" stroke-width="2.5"/>
      <line x1="58" y1="74" x2="58" y2="82" stroke="#78350F" stroke-width="2.5"/>
      <rect x="38" y="81" width="24" height="12" rx="4" fill="#D97706" stroke="#78350F" stroke-width="2.5"/>
    </svg>`,
  },
  {
    id: 'racing_car',
    pageId: 'machines',
    labelKey: 'stickers.items.racing_car',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M12 64h78c0-12-12-16-24-18l-14-12H34L22 48c-6 2-10 8-10 16z" fill="#EF4444" stroke="#991B1B" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="36,38 50,38 60,48 30,48" fill="#BAE6FD"/>
      <path d="M14 58h72" stroke="#FACC15" stroke-width="4"/>
      <circle cx="28" cy="68" r="11" fill="#1E293B"/><circle cx="28" cy="68" r="4.5" fill="#FACC15"/>
      <circle cx="72" cy="68" r="11" fill="#1E293B"/><circle cx="72" cy="68" r="4.5" fill="#FACC15"/>
    </svg>`,
  },

  /* ---------- Page 4: Magic & Nature (9) ---------- */
  {
    id: 'rainbow',
    pageId: 'magic',
    labelKey: 'stickers.items.rainbow',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M14 72a36 36 0 0 1 72 0" fill="none" stroke="#EF4444" stroke-width="7" stroke-linecap="round"/>
      <path d="M21 72a29 29 0 0 1 58 0" fill="none" stroke="#FACC15" stroke-width="7" stroke-linecap="round"/>
      <path d="M28 72a22 22 0 0 1 44 0" fill="none" stroke="#22C55E" stroke-width="7" stroke-linecap="round"/>
      <path d="M35 72a15 15 0 0 1 30 0" fill="none" stroke="#3B82F6" stroke-width="7" stroke-linecap="round"/>
      <circle cx="18" cy="74" r="11" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.5"/>
      <circle cx="82" cy="74" r="11" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.5"/>
    </svg>`,
  },
  {
    id: 'golden_crown',
    pageId: 'magic',
    labelKey: 'stickers.items.golden_crown',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <polygon points="14,76 18,32 38,52 50,24 62,52 82,32 86,76" fill="#FACC15" stroke="#A16207" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="50" cy="60" r="6" fill="#EF4444" stroke="#991B1B" stroke-width="2"/>
      <circle cx="30" cy="62" r="4.5" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2"/>
      <circle cx="70" cy="62" r="4.5" fill="#22C55E" stroke="#15803D" stroke-width="2"/>
    </svg>`,
  },
  {
    id: 'magic_wand',
    pageId: 'magic',
    labelKey: 'stickers.items.magic_wand',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <line x1="18" y1="84" x2="58" y2="44" stroke="#8B5CF6" stroke-width="9" stroke-linecap="round"/>
      <line x1="18" y1="84" x2="58" y2="44" stroke="#DDD6FE" stroke-width="3" stroke-dasharray="6 8" stroke-linecap="round"/>
      <path d="M64 14l6 14 15 2-11 10 3 15-13-7-13 7 3-15-11-10 15-2z" fill="#FACC15" stroke="#B45309" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="28" cy="36" r="3.5" fill="#EC4899"/>
      <circle cx="82" cy="66" r="4" fill="#38BDF8"/>
    </svg>`,
  },
  {
    id: 'treasure_chest',
    pageId: 'magic',
    labelKey: 'stickers.items.treasure_chest',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M16 48c0-16 14-24 34-24s34 8 34 24z" fill="#B45309" stroke="#451A03" stroke-width="3"/>
      <rect x="16" y="48" width="68" height="34" rx="6" fill="#92400E" stroke="#451A03" stroke-width="3"/>
      <rect x="16" y="44" width="68" height="9" fill="#FACC15" stroke="#A16207" stroke-width="2.5"/>
      <rect x="43" y="42" width="14" height="18" rx="4" fill="#FDE047" stroke="#A16207" stroke-width="2.5"/>
      <circle cx="50" cy="51" r="2.8" fill="#451A03"/>
    </svg>`,
  },
  {
    id: 'castle',
    pageId: 'magic',
    labelKey: 'stickers.items.castle',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <rect x="20" y="42" width="18" height="44" fill="#E0E7FF" stroke="#4338CA" stroke-width="3"/>
      <rect x="62" y="42" width="18" height="44" fill="#E0E7FF" stroke="#4338CA" stroke-width="3"/>
      <rect x="34" y="48" width="32" height="38" fill="#EEF2FF" stroke="#4338CA" stroke-width="3"/>
      <polygon points="16,42 29,18 42,42" fill="#EC4899" stroke="#9D174D" stroke-width="2.8"/>
      <polygon points="58,42 71,18 84,42" fill="#EC4899" stroke="#9D174D" stroke-width="2.8"/>
      <path d="M43 86V68a7 7 0 0 1 14 0v18z" fill="#78350F"/>
    </svg>`,
  },
  {
    id: 'volcano',
    pageId: 'magic',
    labelKey: 'stickers.items.volcano',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <polygon points="10,86 38,38 62,38 90,86" fill="#78716C" stroke="#292524" stroke-width="3" stroke-linejoin="round"/>
      <path d="M38 38q12 10 24 0l-6 18-6-8-6 10z" fill="#F97316"/>
      <path d="M44 34c-4-14 4-22 10-20 8-8 20 0 14 14" fill="none" stroke="#EF4444" stroke-width="5" stroke-linecap="round"/>
      <circle cx="42" cy="18" r="5" fill="#FACC15"/>
      <circle cx="66" cy="18" r="4" fill="#FACC15"/>
    </svg>`,
  },
  {
    id: 'cupcake',
    pageId: 'magic',
    labelKey: 'stickers.items.cupcake',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <polygon points="24,54 76,54 68,86 32,86" fill="#F59E0B" stroke="#92400E" stroke-width="3" stroke-linejoin="round"/>
      <path d="M20 56c0-14 14-26 30-26s30 12 30 26z" fill="#F472B6" stroke="#BE185D" stroke-width="3"/>
      <circle cx="50" cy="24" r="8" fill="#EF4444" stroke="#991B1B" stroke-width="2.5"/>
      <circle cx="38" cy="44" r="3" fill="#FEF08A"/><circle cx="56" cy="40" r="3" fill="#38BDF8"/><circle cx="64" cy="48" r="3" fill="#4ADE80"/>
    </svg>`,
  },
  {
    id: 'trophy',
    pageId: 'magic',
    labelKey: 'stickers.items.trophy',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <path d="M28 24H14c0 16 8 24 18 24M72 24h14c0 16-8 24-18 24" fill="none" stroke="#CA8A04" stroke-width="5" stroke-linecap="round"/>
      <path d="M28 18h44v24c0 14-10 24-22 24S28 56 28 42z" fill="#FACC15" stroke="#A16207" stroke-width="3.2"/>
      <rect x="44" y="64" width="12" height="14" fill="#EAB308" stroke="#A16207" stroke-width="2.5"/>
      <rect x="30" y="76" width="40" height="12" rx="4" fill="#92400E" stroke="#451A03" stroke-width="2.5"/>
      <path d="M50 28l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#FFFFFF"/>
    </svg>`,
  },
  {
    id: 'glowing_diamond',
    pageId: 'magic',
    labelKey: 'stickers.items.glowing_diamond',
    svg: `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
      <polygon points="26,22 74,22 90,44 50,88 10,44" fill="#38BDF8" stroke="#0369A1" stroke-width="3.5" stroke-linejoin="round"/>
      <polygon points="26,22 74,22 64,44 36,44" fill="#BAE6FD"/>
      <polygon points="36,44 64,44 50,88" fill="#0EA5E9"/>
      <path d="M50 8v6M88 18l-5 4M12 18l5 4" stroke="#FACC15" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`,
  },
];

/** Deterministic ordered list of all 36 sticker IDs used for progression unlocking. */
export const STICKER_IDS = STICKER_CATALOG.map((item) => item.id);

/** Illustrated background scenes for the 4 interactive Sticker Album pages. */
export const STICKER_PAGE_SCENES = {
  space: `<svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" class="sticker-scene-bg" aria-hidden="true">
    <defs>
      <linearGradient id="st-space-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0F172A"/>
        <stop offset="65%" stop-color="#1E1B4B"/>
        <stop offset="100%" stop-color="#312E81"/>
      </linearGradient>
    </defs>
    <rect width="800" height="420" fill="url(#st-space-sky)"/>
    <circle cx="84" cy="64" r="3" fill="#FEF08A"/><circle cx="192" cy="96" r="2.2" fill="#FFFFFF"/>
    <circle cx="310" cy="48" r="3.2" fill="#E0F2FE"/><circle cx="468" cy="78" r="2.5" fill="#FEF08A"/>
    <circle cx="612" cy="54" r="3" fill="#FFFFFF"/><circle cx="728" cy="112" r="2.5" fill="#E0F2FE"/>
    <circle cx="144" cy="186" r="2" fill="#FFFFFF"/><circle cx="540" cy="166" r="2.5" fill="#FEF08A"/>
    <circle cx="676" cy="212" r="2.2" fill="#FFFFFF"/><circle cx="246" cy="224" r="2" fill="#E0F2FE"/>
    <path d="M0 340 Q200 280 420 330 T800 315 L800 420 L0 420 Z" fill="#475569"/>
    <ellipse cx="160" cy="368" rx="44" ry="14" fill="#334155"/>
    <ellipse cx="560" cy="378" rx="58" ry="16" fill="#334155"/>
    <ellipse cx="380" cy="356" rx="28" ry="9" fill="#334155"/>
  </svg>`,
  animals: `<svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" class="sticker-scene-bg" aria-hidden="true">
    <defs>
      <linearGradient id="st-meadow-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#BAE6FD"/>
        <stop offset="100%" stop-color="#E0F2FE"/>
      </linearGradient>
    </defs>
    <rect width="800" height="420" fill="url(#st-meadow-sky)"/>
    <circle cx="690" cy="74" r="42" fill="#FDE047" opacity="0.9"/>
    <path d="M90 96h90a20 20 0 0 0 0-40 28 28 0 0 0-52-8 22 22 0 0 0-38 48z" fill="#FFFFFF" opacity="0.92"/>
    <path d="M400 76h84a18 18 0 0 0 0-36 26 26 0 0 0-48-8 20 20 0 0 0-36 44z" fill="#FFFFFF" opacity="0.88"/>
    <path d="M0 264 Q220 214 440 264 T800 248 L800 420 L0 420 Z" fill="#86EFAC"/>
    <path d="M0 304 Q240 268 490 310 T800 292 L800 420 L0 420 Z" fill="#4ADE80"/>
    <ellipse cx="620" cy="358" rx="130" ry="38" fill="#38BDF8" opacity="0.85"/>
  </svg>`,
  machines: `<svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" class="sticker-scene-bg" aria-hidden="true">
    <rect width="800" height="220" fill="#DBEAFE"/>
    <path d="M120 82h78a18 18 0 0 0 0-36 24 24 0 0 0-44-6 18 18 0 0 0-34 42z" fill="#FFFFFF"/>
    <path d="M560 92h84a18 18 0 0 0 0-36 26 26 0 0 0-48-8 20 20 0 0 0-36 44z" fill="#FFFFFF"/>
    <path d="M0 220 Q180 176 380 218 T800 202 L800 278 L0 278 Z" fill="#A7F3D0"/>
    <rect y="264" width="800" height="68" fill="#475569"/>
    <line x1="20" y1="298" x2="780" y2="298" stroke="#FDE047" stroke-width="6" stroke-dasharray="28 24"/>
    <rect y="332" width="800" height="88" fill="#38BDF8"/>
    <path d="M24 374q30-10 60 0t60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0" fill="none" stroke="#BAE6FD" stroke-width="5" stroke-linecap="round"/>
  </svg>`,
  magic: `<svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" class="sticker-scene-bg" aria-hidden="true">
    <defs>
      <linearGradient id="st-magic-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FCE7F3"/>
        <stop offset="55%" stop-color="#EDE9FE"/>
        <stop offset="100%" stop-color="#E0F2FE"/>
      </linearGradient>
    </defs>
    <rect width="800" height="420" fill="url(#st-magic-sky)"/>
    <path d="M130 320 A270 250 0 0 1 670 320" fill="none" stroke="#F472B6" stroke-width="18" opacity="0.45"/>
    <path d="M150 320 A250 230 0 0 1 650 320" fill="none" stroke="#FACC15" stroke-width="18" opacity="0.45"/>
    <path d="M170 320 A230 210 0 0 1 630 320" fill="none" stroke="#34D399" stroke-width="18" opacity="0.45"/>
    <path d="M190 320 A210 190 0 0 1 610 320" fill="none" stroke="#60A5FA" stroke-width="18" opacity="0.45"/>
    <path d="M0 300 Q200 250 400 296 T800 280 L800 420 L0 420 Z" fill="#C4B5FD" opacity="0.65"/>
    <path d="M0 338 Q260 296 520 340 T800 320 L800 420 L0 420 Z" fill="#A7F3D0"/>
    <circle cx="136" cy="96" r="5" fill="#FACC15"/><circle cx="654" cy="84" r="5" fill="#F472B6"/>
    <circle cx="388" cy="64" r="4" fill="#8B5CF6"/><circle cx="242" cy="148" r="3.5" fill="#38BDF8"/>
  </svg>`,
};
