/**
 * Offline KidNet — Shared Pure Inline SVG Library.
 *
 * Provides crisp, zero-dependency inline SVG artwork for:
 * - Vehicles & Machines (8 vehicles, transparent backgrounds for silhouettes)
 * - Shadow Match targets (vehicles + iconic dinosaurs and animals)
 * - Alphabet Explorer icons (covering all 30 BG Cyrillic + 26 EN Latin letters)
 * - Counting 1–10 themes (stars, apples, rockets, dinosaurs)
 * - Sorting shapes and basket icons (circle, square, triangle, star)
 *
 * Pure ES module with zero DOM globals so it can be imported directly in Node tests.
 */

export const VEHICLE_KEYS = [
  'fire_truck',
  'police_car',
  'excavator',
  'train',
  'airplane',
  'boat',
  'rocket',
  'bicycle',
  'ambulance',
  'tractor',
  'dump_truck',
  'crane',
  'helicopter',
  'submarine',
  'motorcycle',
  'tram',
  'snowplow',
  'hot_air_balloon',
];

/**
 * 8 crisp, transparent-background vehicle SVGs (no outer circle fill so
 * Shadow Match silhouettes remain sharp and instantly recognizable).
 */
export const VEHICLE_SVGS = {
  fire_truck: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <rect x="20" y="34" width="60" height="9" rx="3" fill="#FDE047" stroke="#1E293B" stroke-width="3"/>
    <path d="M26 34v9M40 34v9M54 34v9M68 34v9" stroke="#92400E" stroke-width="3"/>
    <rect x="14" y="48" width="64" height="40" rx="6" fill="#EF4444" stroke="#1E293B" stroke-width="3.5"/>
    <path d="M78 52h18l12 18v18H78z" fill="#DC2626" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M82 57h11l7 11H82z" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="82" y="43" width="12" height="9" rx="4" fill="#3B82F6" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="22" y="58" width="48" height="10" rx="3" fill="#FFFFFF" opacity="0.9"/>
    <circle cx="34" cy="90" r="12" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="34" cy="90" r="5" fill="#E2E8F0"/>
    <circle cx="92" cy="90" r="12" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="92" cy="90" r="5" fill="#E2E8F0"/>
  </svg>`,

  police_car: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <rect x="48" y="34" width="12" height="10" rx="3" fill="#3B82F6" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="60" y="34" width="12" height="10" rx="3" fill="#EF4444" stroke="#1E293B" stroke-width="2.5"/>
    <path d="M26 62l12-20h44l14 20z" fill="#FFFFFF" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M36 59l8-13h14v13zM62 46h14l9 13H62z" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="12" y="60" width="96" height="28" rx="10" fill="#1D4ED8" stroke="#1E293B" stroke-width="3.5"/>
    <rect x="38" y="63" width="44" height="22" rx="3" fill="#FFFFFF"/>
    <path d="M60 66l2.5 5 5.5.8-4 3.8 1 5.4-5-2.6-5 2.6 1-5.4-4-3.8 5.5-.8z" fill="#FACC15" stroke="#854D0E" stroke-width="1.4"/>
    <circle cx="34" cy="90" r="12" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="34" cy="90" r="5" fill="#E2E8F0"/>
    <circle cx="88" cy="90" r="12" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="88" cy="90" r="5" fill="#E2E8F0"/>
  </svg>`,

  excavator: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M58 58L74 28l22 14" fill="none" stroke="#F59E0B" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M58 58L74 28l22 14" fill="none" stroke="#1E293B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M96 42l8 22" stroke="#D97706" stroke-width="9" stroke-linecap="round"/>
    <path d="M96 64h16l-6 22c-10 2-18-4-18-14z" fill="#94A3B8" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <rect x="20" y="42" width="38" height="34" rx="7" fill="#FACC15" stroke="#1E293B" stroke-width="3.5"/>
    <rect x="28" y="48" width="22" height="16" rx="3" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="14" y="64" width="52" height="18" rx="6" fill="#F59E0B" stroke="#1E293B" stroke-width="3.5"/>
    <rect x="12" y="80" width="60" height="20" rx="10" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="24" cy="90" r="5" fill="#CBD5E1"/>
    <circle cx="42" cy="90" r="5" fill="#CBD5E1"/>
    <circle cx="60" cy="90" r="5" fill="#CBD5E1"/>
  </svg>`,

  train: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <circle cx="88" cy="24" r="7" fill="#CBD5E1" stroke="#64748B" stroke-width="2"/>
    <circle cx="98" cy="14" r="5" fill="#E2E8F0" stroke="#64748B" stroke-width="1.8"/>
    <rect x="74" y="34" width="16" height="22" rx="3" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <rect x="18" y="38" width="36" height="44" rx="5" fill="#3B82F6" stroke="#1E293B" stroke-width="3.5"/>
    <rect x="24" y="46" width="24" height="18" rx="3" fill="#FEF08A" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="12" y="32" width="48" height="9" rx="4" fill="#1D4ED8" stroke="#1E293B" stroke-width="3"/>
    <rect x="52" y="54" width="44" height="30" rx="6" fill="#EF4444" stroke="#1E293B" stroke-width="3.5"/>
    <polygon points="96,70 112,86 96,86" fill="#FACC15" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="34" cy="92" r="13" fill="#1E293B" stroke="#0F172A" stroke-width="2"/>
    <circle cx="34" cy="92" r="5" fill="#FACC15"/>
    <circle cx="66" cy="94" r="10" fill="#1E293B"/>
    <circle cx="66" cy="94" r="4" fill="#FACC15"/>
    <circle cx="88" cy="94" r="10" fill="#1E293B"/>
    <circle cx="88" cy="94" r="4" fill="#FACC15"/>
  </svg>`,

  airplane: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M16 42l16-24h12l-6 26z" fill="#EF4444" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M14 54h72c18 0 24 8 24 12s-6 12-24 12H26l-14-10z" fill="#F8FAFC" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M46 66l18 28h14L68 66z" fill="#3B82F6" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M52 54l16-22h12l-6 22z" fill="#60A5FA" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M88 58h14c4 3 5 6 0 9H88z" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="44" cy="64" r="3.5" fill="#0EA5E9"/>
    <circle cx="58" cy="64" r="3.5" fill="#0EA5E9"/>
    <circle cx="72" cy="64" r="3.5" fill="#0EA5E9"/>
  </svg>`,

  boat: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <rect x="56" y="16" width="6" height="58" rx="3" fill="#78350F" stroke="#1E293B" stroke-width="2.5"/>
    <path d="M62 20l34 46H62z" fill="#FFFFFF" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M56 26L28 66h28z" fill="#FDE047" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M16 74h88l-14 24H30z" fill="#EF4444" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <rect x="24" y="81" width="72" height="7" rx="3" fill="#FFFFFF"/>
    <path d="M12 100q12-8 24 0t24 0 24 0 24 0" fill="none" stroke="#0284C7" stroke-width="5" stroke-linecap="round"/>
  </svg>`,

  rocket: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M46 84l14 24 14-24z" fill="#F97316" stroke="#C2410C" stroke-width="3" stroke-linejoin="round"/>
    <path d="M38 66L20 90l22-6z" fill="#EF4444" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M82 66l18 24-22-6z" fill="#EF4444" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M60 12c20 18 24 44 20 72H40c-4-28 0-54 20-72z" fill="#3B82F6" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M48 28c4-6 8-12 12-16 4 4 8 10 12 16z" fill="#EF4444" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="60" cy="48" r="12" fill="#E0F2FE" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="56" cy="44" r="3.5" fill="#FFFFFF" opacity="0.9"/>
  </svg>`,

  bicycle: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <circle cx="28" cy="82" r="20" fill="none" stroke="#1E293B" stroke-width="6"/>
    <circle cx="28" cy="82" r="6" fill="#94A3B8" stroke="#1E293B" stroke-width="2"/>
    <circle cx="92" cy="82" r="20" fill="none" stroke="#1E293B" stroke-width="6"/>
    <circle cx="92" cy="82" r="6" fill="#94A3B8" stroke="#1E293B" stroke-width="2"/>
    <path d="M28 82l24-30h28l12 30M52 52l6 30H28M80 52L58 82" fill="none" stroke="#10B981" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M40 46h20" stroke="#1E293B" stroke-width="6" stroke-linecap="round"/>
    <path d="M80 52l-4-16h12" fill="none" stroke="#1E293B" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="88" cy="34" r="5" fill="#FACC15" stroke="#854D0E" stroke-width="2"/>
  </svg>`,

  ambulance: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <rect x="78" y="38" width="12" height="9" rx="4" fill="#3B82F6" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="14" y="46" width="64" height="42" rx="7" fill="#FFFFFF" stroke="#1E293B" stroke-width="3.5"/>
    <path d="M78 50h18l12 18v20H78z" fill="#F8FAFC" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M82 55h11l7 11H82z" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="38" y="54" width="12" height="26" rx="2" fill="#EF4444"/>
    <rect x="31" y="61" width="26" height="12" rx="2" fill="#EF4444"/>
    <circle cx="34" cy="90" r="12" fill="#334155" stroke="#1E293B" stroke-width="3.5"/><circle cx="34" cy="90" r="5" fill="#E2E8F0"/>
    <circle cx="92" cy="90" r="12" fill="#334155" stroke="#1E293B" stroke-width="3.5"/><circle cx="92" cy="90" r="5" fill="#E2E8F0"/>
  </svg>`,

  tractor: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <rect x="82" y="28" width="8" height="26" rx="3" fill="#475569" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="26" y="32" width="38" height="34" rx="6" fill="#22C55E" stroke="#14532D" stroke-width="3.5"/>
    <rect x="33" y="39" width="24" height="18" rx="3" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="58" y="52" width="44" height="28" rx="6" fill="#16A34A" stroke="#14532D" stroke-width="3.5"/>
    <circle cx="40" cy="84" r="20" fill="#1E293B" stroke="#0F172A" stroke-width="3"/><circle cx="40" cy="84" r="9" fill="#FACC15"/>
    <circle cx="92" cy="90" r="12" fill="#1E293B" stroke="#0F172A" stroke-width="3"/><circle cx="92" cy="90" r="5" fill="#FACC15"/>
  </svg>`,

  dump_truck: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <polygon points="14,34 74,44 70,76 20,76" fill="#F59E0B" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M74 52h22l12 16v18H74z" fill="#FACC15" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M78 56h14l7 10H78z" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="16" y="76" width="90" height="12" rx="4" fill="#64748B" stroke="#1E293B" stroke-width="3"/>
    <circle cx="34" cy="90" r="13" fill="#1E293B"/><circle cx="34" cy="90" r="5" fill="#FDE047"/>
    <circle cx="90" cy="90" r="13" fill="#1E293B"/><circle cx="90" cy="90" r="5" fill="#FDE047"/>
  </svg>`,

  crane: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <rect x="34" y="24" width="16" height="80" fill="#FACC15" stroke="#1E293B" stroke-width="3"/>
    <rect x="16" y="24" width="88" height="12" rx="4" fill="#F59E0B" stroke="#1E293B" stroke-width="3"/>
    <path d="M90 36v32" stroke="#334155" stroke-width="3.5"/>
    <path d="M84 68c0 8 12 8 12 0" fill="none" stroke="#1E293B" stroke-width="4" stroke-linecap="round"/>
    <rect x="24" y="96" width="36" height="10" rx="4" fill="#334155"/>
  </svg>`,

  helicopter: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M18 26h84" stroke="#1E293B" stroke-width="6" stroke-linecap="round"/>
    <path d="M60 26v16" stroke="#475569" stroke-width="5"/>
    <path d="M16 58h34" stroke="#EF4444" stroke-width="10" stroke-linecap="round"/>
    <circle cx="14" cy="58" r="8" fill="#CBD5E1" stroke="#1E293B" stroke-width="2.5"/>
    <ellipse cx="68" cy="60" rx="30" ry="20" fill="#EF4444" stroke="#1E293B" stroke-width="3.5"/>
    <path d="M68 42c16 0 28 8 28 18H68z" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <path d="M46 90h44M56 80v10M80 80v10" stroke="#334155" stroke-width="4.5" stroke-linecap="round"/>
  </svg>`,

  submarine: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M58 22h12v22H58z" fill="#F59E0B" stroke="#1E293B" stroke-width="3"/>
    <path d="M64 22v-8h10" fill="none" stroke="#1E293B" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="60" cy="66" rx="44" ry="22" fill="#FACC15" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="44" cy="66" r="8" fill="#BAE6FD" stroke="#1E293B" stroke-width="3"/>
    <circle cx="64" cy="66" r="8" fill="#BAE6FD" stroke="#1E293B" stroke-width="3"/>
    <circle cx="84" cy="66" r="8" fill="#BAE6FD" stroke="#1E293B" stroke-width="3"/>
    <rect x="8" y="56" width="8" height="20" rx="3" fill="#EF4444" stroke="#1E293B" stroke-width="2.5"/>
  </svg>`,

  motorcycle: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <circle cx="28" cy="84" r="18" fill="#334155" stroke="#0F172A" stroke-width="3.5"/><circle cx="28" cy="84" r="7" fill="#E2E8F0"/>
    <circle cx="92" cy="84" r="18" fill="#334155" stroke="#0F172A" stroke-width="3.5"/><circle cx="92" cy="84" r="7" fill="#E2E8F0"/>
    <path d="M28 84l20-26h28l16 26" fill="none" stroke="#EF4444" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M46 56h28l10-12" fill="none" stroke="#1E293B" stroke-width="6" stroke-linecap="round"/>
    <circle cx="88" cy="52" r="6" fill="#FDE047" stroke="#1E293B" stroke-width="2.5"/>
  </svg>`,

  tram: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M46 28l14-14 14 14M40 14h40" fill="none" stroke="#475569" stroke-width="3.5" stroke-linecap="round"/>
    <rect x="16" y="30" width="88" height="56" rx="12" fill="#FACC15" stroke="#1E293B" stroke-width="3.5"/>
    <rect x="24" y="40" width="20" height="22" rx="4" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="50" y="40" width="20" height="22" rx="4" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="76" y="40" width="20" height="22" rx="4" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <circle cx="34" cy="92" r="9" fill="#1E293B"/><circle cx="86" cy="92" r="9" fill="#1E293B"/>
    <path d="M10 102h100" stroke="#64748B" stroke-width="4" stroke-linecap="round"/>
  </svg>`,

  snowplow: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <rect x="18" y="44" width="52" height="38" rx="7" fill="#F97316" stroke="#1E293B" stroke-width="3.5"/>
    <rect x="46" y="50" width="18" height="16" rx="3" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <path d="M74 56c16 0 28 12 34 32H74z" fill="#FACC15" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="34" cy="88" r="12" fill="#334155" stroke="#1E293B" stroke-width="3.5"/><circle cx="34" cy="88" r="5" fill="#E2E8F0"/>
    <circle cx="66" cy="88" r="12" fill="#334155" stroke="#1E293B" stroke-width="3.5"/><circle cx="66" cy="88" r="5" fill="#E2E8F0"/>
  </svg>`,

  hot_air_balloon: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M60 12c24 0 36 18 32 40-3 16-14 26-22 30H50c-8-4-19-14-22-30-4-22 8-40 32-40z" fill="#EC4899" stroke="#1E293B" stroke-width="3.5"/>
    <path d="M60 12c10 16 10 48 0 70M60 12c-10 16-10 48 0 70" fill="none" stroke="#FACC15" stroke-width="7"/>
    <path d="M52 82v10M68 82v10" stroke="#78350F" stroke-width="3"/>
    <rect x="48" y="92" width="24" height="16" rx="4" fill="#B45309" stroke="#451A03" stroke-width="3"/>
  </svg>`,
};

/** Transparent-background animal & dinosaur SVGs for Shadow Match. */
const SHADOW_CREATURE_SVGS = {
  trex: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M16 86c16-12 24-26 28-48h34c16 0 26 10 26 22s-10 16-20 16H68l-6 26H44l2-18-24 14z" fill="#16A34A" stroke="#14532D" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="84" cy="50" r="4.5" fill="#0F172A"/>
    <path d="M76 66l4 6 4-6 4 6 4-6" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round"/>
  </svg>`,
  brachiosaurus: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M16 96h48l10-58h18l8 12-14 8-12 46H16z" fill="#0D9488" stroke="#115E59" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="84" cy="44" r="4" fill="#0F172A"/>
    <circle cx="42" cy="80" r="6" fill="#99F6E4"/>
    <circle cx="56" cy="70" r="4.5" fill="#99F6E4"/>
  </svg>`,
  stegosaurus: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <polygon points="32,62 42,30 52,62" fill="#FB923C" stroke="#9A3412" stroke-width="2.5"/>
    <polygon points="48,58 60,22 72,58" fill="#F97316" stroke="#9A3412" stroke-width="2.5"/>
    <polygon points="68,62 78,34 88,62" fill="#FB923C" stroke="#9A3412" stroke-width="2.5"/>
    <path d="M16 90c12-30 34-38 60-32l28 16v20H28l-4-8z" fill="#22C55E" stroke="#14532D" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="92" cy="72" r="4" fill="#0F172A"/>
  </svg>`,
  whale: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <path d="M44 38c-6-14-18-12-16-4M52 36c4-16 16-14 16-4" fill="none" stroke="#38BDF8" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M14 74c0-24 24-34 56-28 20 4 28 16 32 28l10-16v30l-12-12c-14 14-34 20-54 20-20 0-32-8-32-22z" fill="#2563EB" stroke="#1E3A8A" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M22 76c16 12 42 12 64 0" fill="none" stroke="#BFDBFE" stroke-width="6" stroke-linecap="round"/>
    <circle cx="34" cy="66" r="4" fill="#0F172A"/>
  </svg>`,
  turtle: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="26" cy="82" rx="16" ry="9" fill="#16A34A" stroke="#14532D" stroke-width="3"/>
    <ellipse cx="78" cy="84" rx="14" ry="8" fill="#16A34A" stroke="#14532D" stroke-width="3"/>
    <circle cx="98" cy="60" r="14" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
    <circle cx="102" cy="56" r="3" fill="#0F172A"/>
    <path d="M20 72a36 32 0 0 1 68 0z" fill="#059669" stroke="#14532D" stroke-width="3.5"/>
    <path d="M38 54h32M54 40v32" stroke="#6EE7B7" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`,
  butterfly: `<svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
    <ellipse cx="34" cy="46" rx="24" ry="20" fill="#F43F5E" stroke="#9F1239" stroke-width="3" transform="rotate(-18 34 46)"/>
    <ellipse cx="86" cy="46" rx="24" ry="20" fill="#F43F5E" stroke="#9F1239" stroke-width="3" transform="rotate(18 86 46)"/>
    <ellipse cx="40" cy="80" rx="18" ry="15" fill="#FB923C" stroke="#9A3412" stroke-width="3"/>
    <ellipse cx="80" cy="80" rx="18" ry="15" fill="#FB923C" stroke="#9A3412" stroke-width="3"/>
    <rect x="54" y="34" width="12" height="54" rx="6" fill="#312E81"/>
    <path d="M56 34q-8-14-16-14M64 34q8-14 16-14" fill="none" stroke="#312E81" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`,
};

/** Combined Shadow Match pool: 8 vehicles + 6 iconic creatures = 14 unique silhouettes. */
export const SHADOW_ITEMS = [
  ...VEHICLE_KEYS.map((key) => ({ id: key, group: 'vehicle', svg: VEHICLE_SVGS[key] })),
  ...Object.entries(SHADOW_CREATURE_SVGS).map(([id, svg]) => ({ id, group: 'creature', svg })),
];

/**
 * Crisp inline SVG icons for every entry in the 30-letter BG Cyrillic alphabet
 * and the 26-letter EN Latin alphabet.
 */
export const ALPHABET_ICON_SVGS = {
  apple: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M40 22c2-8 10-12 16-10-2 8-8 12-16 10z" fill="#22C55E" stroke="#14532D" stroke-width="2.5"/>
    <path d="M40 24c-10-6-26 2-26 20 0 18 14 28 22 24 3-1 5-1 8 0 8 4 22-6 22-24 0-18-16-26-26-20z" fill="#EF4444" stroke="#991B1B" stroke-width="3"/>
    <circle cx="28" cy="39" r="4" fill="#FCA5A5" opacity="0.8"/>
  </svg>`,
  balloon: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M40 54q-6 10 0 20" fill="none" stroke="#64748B" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="40" cy="32" rx="20" ry="23" fill="#EC4899" stroke="#9D174D" stroke-width="3"/>
    <ellipse cx="32" cy="24" rx="5" ry="9" fill="#FBCFE8" opacity="0.8"/>
  </svg>`,
  bear: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <circle cx="22" cy="24" r="10" fill="#92400E" stroke="#451A03" stroke-width="3"/>
    <circle cx="58" cy="24" r="10" fill="#92400E" stroke="#451A03" stroke-width="3"/>
    <circle cx="40" cy="44" r="24" fill="#B45309" stroke="#451A03" stroke-width="3"/>
    <ellipse cx="40" cy="52" rx="11" ry="9" fill="#FDE68A"/>
    <circle cx="31" cy="40" r="3" fill="#1E293B"/><circle cx="49" cy="40" r="3" fill="#1E293B"/>
    <circle cx="40" cy="49" r="3.5" fill="#451A03"/>
  </svg>`,
  blue_drop: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M40 12C24 34 18 46 18 54a22 22 0 0 0 44 0c0-8-6-20-22-42z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3"/>
    <ellipse cx="31" cy="48" rx="4" ry="8" fill="#BAE6FD" opacity="0.85"/>
  </svg>`,
  butterfly: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <ellipse cx="24" cy="30" rx="16" ry="13" fill="#F43F5E" stroke="#9F1239" stroke-width="2.5" transform="rotate(-18 24 30)"/>
    <ellipse cx="56" cy="30" rx="16" ry="13" fill="#F43F5E" stroke="#9F1239" stroke-width="2.5" transform="rotate(18 56 30)"/>
    <ellipse cx="27" cy="52" rx="12" ry="10" fill="#FB923C" stroke="#9A3412" stroke-width="2.5"/>
    <ellipse cx="53" cy="52" rx="12" ry="10" fill="#FB923C" stroke="#9A3412" stroke-width="2.5"/>
    <rect x="36" y="22" width="8" height="38" rx="4" fill="#312E81"/>
  </svg>`,
  cake: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <rect x="37" y="14" width="6" height="14" rx="2" fill="#FACC15" stroke="#854D0E" stroke-width="2"/>
    <path d="M40 6q6 6 0 10-6-4 0-10z" fill="#F97316"/>
    <rect x="16" y="28" width="48" height="38" rx="8" fill="#FBCFE8" stroke="#9D174D" stroke-width="3"/>
    <path d="M16 40q12 10 24 0t24 0" fill="none" stroke="#EC4899" stroke-width="6" stroke-linecap="round"/>
  </svg>`,
  cat: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <polygon points="18,36 22,14 38,28" fill="#F59E0B" stroke="#78350F" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="62,36 58,14 42,28" fill="#F59E0B" stroke="#78350F" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="40" cy="46" r="22" fill="#FBBF24" stroke="#78350F" stroke-width="3"/>
    <circle cx="32" cy="42" r="3" fill="#1E293B"/><circle cx="48" cy="42" r="3" fill="#1E293B"/>
    <polygon points="36,49 44,49 40,54" fill="#EC4899"/>
  </svg>`,
  cloud: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M22 56h38a12 12 0 0 0 2-24 16 16 0 0 0-30-6 13 13 0 0 0-10 30z" fill="#E0F2FE" stroke="#0284C7" stroke-width="3.5" stroke-linejoin="round"/>
  </svg>`,
  corner: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M18 16v48h48" fill="none" stroke="#4F46E5" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="23" y="45" width="14" height="14" fill="#FACC15" stroke="#854D0E" stroke-width="2.5"/>
  </svg>`,
  deer: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M28 28L18 12M24 20l-8 2M52 28l10-16M56 20l8 2" stroke="#78350F" stroke-width="4" stroke-linecap="round"/>
    <circle cx="40" cy="46" r="20" fill="#D97706" stroke="#78350F" stroke-width="3"/>
    <circle cx="33" cy="42" r="3" fill="#1E293B"/><circle cx="47" cy="42" r="3" fill="#1E293B"/>
    <circle cx="40" cy="54" r="4" fill="#451A03"/>
  </svg>`,
  dog: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <ellipse cx="18" cy="44" rx="9" ry="18" fill="#78350F" stroke="#451A03" stroke-width="2.5"/>
    <ellipse cx="62" cy="44" rx="9" ry="18" fill="#78350F" stroke="#451A03" stroke-width="2.5"/>
    <circle cx="40" cy="44" r="22" fill="#D97706" stroke="#451A03" stroke-width="3"/>
    <circle cx="32" cy="39" r="3" fill="#1E293B"/><circle cx="48" cy="39" r="3" fill="#1E293B"/>
    <ellipse cx="40" cy="52" rx="6" ry="4" fill="#1E293B"/>
  </svg>`,
  elephant: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <circle cx="20" cy="40" r="14" fill="#94A3B8" stroke="#334155" stroke-width="3"/>
    <circle cx="60" cy="40" r="14" fill="#94A3B8" stroke="#334155" stroke-width="3"/>
    <circle cx="40" cy="38" r="20" fill="#CBD5E1" stroke="#334155" stroke-width="3"/>
    <path d="M36 46v18c0 6 10 6 10 0v-6" fill="none" stroke="#64748B" stroke-width="8" stroke-linecap="round"/>
    <circle cx="33" cy="34" r="3" fill="#0F172A"/><circle cx="47" cy="34" r="3" fill="#0F172A"/>
  </svg>`,
  fish: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M12 40c12-20 34-20 44 0-10 20-32 20-44 0z" fill="#06B6D4" stroke="#155E75" stroke-width="3"/>
    <polygon points="54,40 70,24 70,56" fill="#0891B2" stroke="#155E75" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="26" cy="36" r="3.5" fill="#0F172A"/>
  </svg>`,
  flower: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <circle cx="40" cy="20" r="11" fill="#F472B6" stroke="#9D174D" stroke-width="2.5"/>
    <circle cx="40" cy="60" r="11" fill="#F472B6" stroke="#9D174D" stroke-width="2.5"/>
    <circle cx="20" cy="40" r="11" fill="#F472B6" stroke="#9D174D" stroke-width="2.5"/>
    <circle cx="60" cy="40" r="11" fill="#F472B6" stroke="#9D174D" stroke-width="2.5"/>
    <circle cx="40" cy="40" r="12" fill="#FACC15" stroke="#854D0E" stroke-width="2.5"/>
  </svg>`,
  frog: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <circle cx="26" cy="26" r="9" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
    <circle cx="54" cy="26" r="9" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
    <ellipse cx="40" cy="48" rx="26" ry="20" fill="#4ADE80" stroke="#14532D" stroke-width="3"/>
    <circle cx="26" cy="26" r="4" fill="#FFFFFF"/><circle cx="26" cy="26" r="2" fill="#0F172A"/>
    <circle cx="54" cy="26" r="4" fill="#FFFFFF"/><circle cx="54" cy="26" r="2" fill="#0F172A"/>
    <path d="M26 52q14 10 28 0" fill="none" stroke="#14532D" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  giraffe: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M32 70l4-44h12l4 44z" fill="#FACC15" stroke="#854D0E" stroke-width="3"/>
    <ellipse cx="44" cy="24" rx="14" ry="10" fill="#FACC15" stroke="#854D0E" stroke-width="3"/>
    <circle cx="40" cy="44" r="4" fill="#B45309"/><circle cx="46" cy="58" r="4" fill="#B45309"/>
    <circle cx="49" cy="22" r="2.5" fill="#0F172A"/>
  </svg>`,
  hat: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <circle cx="40" cy="18" r="7" fill="#FDE047" stroke="#854D0E" stroke-width="2.5"/>
    <path d="M18 52c0-18 10-28 22-28s22 10 22 28z" fill="#6366F1" stroke="#312E81" stroke-width="3"/>
    <rect x="12" y="50" width="56" height="14" rx="7" fill="#4F46E5" stroke="#312E81" stroke-width="3"/>
  </svg>`,
  house: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <polygon points="12,38 40,12 68,38" fill="#EF4444" stroke="#991B1B" stroke-width="3" stroke-linejoin="round"/>
    <rect x="18" y="38" width="44" height="30" rx="3" fill="#FEF3C7" stroke="#92400E" stroke-width="3"/>
    <rect x="34" y="48" width="12" height="20" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2.5"/>
  </svg>`,
  igloo: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M10 62a30 30 0 0 1 60 0z" fill="#E0F2FE" stroke="#0284C7" stroke-width="3"/>
    <path d="M30 62a10 14 0 0 1 20 0z" fill="#0EA5E9" stroke="#0369A1" stroke-width="3"/>
    <path d="M16 48h48M22 36h36" stroke="#7DD3FC" stroke-width="2.5"/>
  </svg>`,
  jellyfish: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M18 42a22 22 0 0 1 44 0z" fill="#E879F9" stroke="#86198F" stroke-width="3"/>
    <path d="M26 42q-4 14 2 24M40 42q4 14-2 26M54 42q6 14 0 24" fill="none" stroke="#C026D3" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  kite: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <polygon points="40,10 64,34 40,58 16,34" fill="#FACC15" stroke="#854D0E" stroke-width="3" stroke-linejoin="round"/>
    <path d="M40 10v48M16 34h48" stroke="#EF4444" stroke-width="2.5"/>
    <path d="M40 58q8 8 0 14" fill="none" stroke="#3B82F6" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  lighthouse: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <polygon points="32,18 48,18 54,68 26,68" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
    <rect x="29" y="34" width="22" height="10" fill="#EF4444"/>
    <rect x="27" y="52" width="26" height="10" fill="#EF4444"/>
    <rect x="33" y="10" width="14" height="10" fill="#FACC15" stroke="#854D0E" stroke-width="2.5"/>
  </svg>`,
  lion: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <circle cx="40" cy="40" r="28" fill="#F59E0B" stroke="#92400E" stroke-width="3"/>
    <circle cx="40" cy="42" r="18" fill="#FDE68A" stroke="#B45309" stroke-width="2.5"/>
    <circle cx="33" cy="39" r="2.8" fill="#1E293B"/><circle cx="47" cy="39" r="2.8" fill="#1E293B"/>
    <polygon points="36,46 44,46 40,51" fill="#78350F"/>
  </svg>`,
  moon: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M48 12a28 28 0 1 0 18 46 22 22 0 1 1-18-46z" fill="#FDE047" stroke="#CA8A04" stroke-width="3" stroke-linejoin="round"/>
  </svg>`,
  mushroom: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <rect x="30" y="42" width="20" height="26" rx="6" fill="#FEF3C7" stroke="#92400E" stroke-width="3"/>
    <path d="M12 44a28 24 0 0 1 56 0z" fill="#EF4444" stroke="#991B1B" stroke-width="3"/>
    <circle cx="28" cy="32" r="5" fill="#FFFFFF"/><circle cx="48" cy="28" r="6" fill="#FFFFFF"/>
  </svg>`,
  nest: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <ellipse cx="32" cy="38" rx="8" ry="10" fill="#BAE6FD" stroke="#0284C7" stroke-width="2.5"/>
    <ellipse cx="48" cy="38" rx="8" ry="10" fill="#E0F2FE" stroke="#0284C7" stroke-width="2.5"/>
    <path d="M12 42c4 22 52 22 56 0z" fill="#92400E" stroke="#451A03" stroke-width="3"/>
  </svg>`,
  owl: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M22 18l10 8h16l10-8-2 22c2 20-6 28-16 28s-18-8-16-28z" fill="#92400E" stroke="#451A03" stroke-width="3"/>
    <circle cx="32" cy="36" r="8" fill="#FFFFFF"/><circle cx="32" cy="36" r="3.5" fill="#0F172A"/>
    <circle cx="48" cy="36" r="8" fill="#FFFFFF"/><circle cx="48" cy="36" r="3.5" fill="#0F172A"/>
    <polygon points="36,42 44,42 40,49" fill="#F59E0B"/>
  </svg>`,
  pineapple: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M40 8l-10 18h20zM26 14l8 14h-6zM54 14l-8 14h6z" fill="#22C55E" stroke="#14532D" stroke-width="2" stroke-linejoin="round"/>
    <ellipse cx="40" cy="48" rx="18" ry="22" fill="#FACC15" stroke="#A16207" stroke-width="3"/>
    <path d="M26 38l28 20M54 38L26 58" stroke="#CA8A04" stroke-width="2.5"/>
  </svg>`,
  planet: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <ellipse cx="40" cy="40" rx="32" ry="9" fill="none" stroke="#FDE047" stroke-width="5" transform="rotate(-18 40 40)"/>
    <circle cx="40" cy="40" r="18" fill="#8B5CF6" stroke="#4C1D95" stroke-width="3"/>
  </svg>`,
  queen: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M12 58l6-30 16 14 6-22 6 22 16-14 6 30z" fill="#FACC15" stroke="#854D0E" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="40" cy="50" r="4" fill="#EF4444"/><circle cx="24" cy="50" r="3" fill="#3B82F6"/><circle cx="56" cy="50" r="3" fill="#22C55E"/>
  </svg>`,
  rhino: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M18 62V36c0-10 10-16 24-16h12l14 14v18H56v10H42V52H30v10z" fill="#94A3B8" stroke="#334155" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="68,36 76,18 60,28" fill="#FEF9C3" stroke="#334155" stroke-width="2.5"/>
    <circle cx="54" cy="34" r="3" fill="#0F172A"/>
  </svg>`,
  rocket: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M40 10c14 14 16 30 14 48H26c-2-18 0-34 14-48z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3"/>
    <circle cx="40" cy="34" r="8" fill="#E0F2FE" stroke="#1E3A8A" stroke-width="2.5"/>
    <path d="M32 58l8 14 8-14z" fill="#F97316"/>
  </svg>`,
  smile: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <circle cx="40" cy="40" r="28" fill="#FACC15" stroke="#A16207" stroke-width="3"/>
    <circle cx="30" cy="34" r="4" fill="#1E293B"/><circle cx="50" cy="34" r="4" fill="#1E293B"/>
    <path d="M26 46q14 16 28 0" fill="none" stroke="#1E293B" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  star: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M40 8l9 20 22 2-17 15 5 22-19-11-19 11 5-22-17-15 22-2z" fill="#FACC15" stroke="#A16207" stroke-width="3" stroke-linejoin="round"/>
  </svg>`,
  stork: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M34 52v18M44 52v18" stroke="#F97316" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="38" cy="42" rx="18" ry="12" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
    <circle cx="50" cy="24" r="9" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
    <polygon points="58,22 76,26 58,28" fill="#F97316"/>
  </svg>`,
  sun: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <circle cx="40" cy="40" r="18" fill="#FACC15" stroke="#CA8A04" stroke-width="3"/>
    <path d="M40 8v10M40 62v10M8 40h10M62 40h10M18 18l7 7M55 55l7 7M62 18l-7 7M25 55l-7 7" stroke="#F59E0B" stroke-width="4.5" stroke-linecap="round"/>
  </svg>`,
  train: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <rect x="48" y="18" width="12" height="16" rx="2" fill="#334155"/>
    <rect x="12" y="24" width="26" height="32" rx="4" fill="#3B82F6" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="36" y="34" width="32" height="22" rx="4" fill="#EF4444" stroke="#1E293B" stroke-width="2.5"/>
    <circle cx="24" cy="60" r="8" fill="#1E293B"/><circle cx="56" cy="60" r="8" fill="#1E293B"/>
  </svg>`,
  tree: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <rect x="33" y="48" width="14" height="22" rx="3" fill="#92400E" stroke="#451A03" stroke-width="2.5"/>
    <circle cx="40" cy="34" r="22" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
  </svg>`,
  umbrella: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M12 40a28 24 0 0 1 56 0z" fill="#8B5CF6" stroke="#4C1D95" stroke-width="3"/>
    <path d="M40 40v20a6 6 0 0 1-12 0" fill="none" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  violin: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M36 10h8v24h-8z" fill="#78350F"/>
    <ellipse cx="40" cy="40" rx="14" ry="12" fill="#D97706" stroke="#78350F" stroke-width="3"/>
    <ellipse cx="40" cy="56" rx="18" ry="14" fill="#D97706" stroke="#78350F" stroke-width="3"/>
    <path d="M38 14v52M42 14v52" stroke="#FEF3C7" stroke-width="1.5"/>
  </svg>`,
  whale: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <path d="M10 48c0-16 18-24 40-18 14 4 20 12 22 18-10 8-22 14-38 14-14 0-24-6-24-14z" fill="#2563EB" stroke="#1E3A8A" stroke-width="3"/>
    <circle cx="24" cy="44" r="3" fill="#0F172A"/>
  </svg>`,
  xylophone: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <rect x="10" y="18" width="12" height="44" rx="4" fill="#EF4444" stroke="#1E293B" stroke-width="2"/>
    <rect x="26" y="22" width="12" height="36" rx="4" fill="#FACC15" stroke="#1E293B" stroke-width="2"/>
    <rect x="42" y="26" width="12" height="28" rx="4" fill="#22C55E" stroke="#1E293B" stroke-width="2"/>
    <rect x="58" y="30" width="12" height="20" rx="4" fill="#3B82F6" stroke="#1E293B" stroke-width="2"/>
  </svg>`,
  yarn: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <circle cx="40" cy="40" r="24" fill="#EC4899" stroke="#9D174D" stroke-width="3"/>
    <path d="M20 32c14 14 26 20 40 16M22 48c14-16 26-22 38-18M62 56q12 6 4 14" fill="none" stroke="#FBCFE8" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`,
  yogurt: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <polygon points="20,28 60,28 54,68 26,68" fill="#FFFFFF" stroke="#0284C7" stroke-width="3" stroke-linejoin="round"/>
    <rect x="16" y="22" width="48" height="8" rx="4" fill="#38BDF8" stroke="#0284C7" stroke-width="2.5"/>
    <circle cx="40" cy="48" r="8" fill="#BAE6FD"/>
  </svg>`,
  zebra: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
    <ellipse cx="40" cy="44" rx="22" ry="20" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
    <path d="M28 28l6 28M40 24v38M52 28l-6 28" stroke="#1E293B" stroke-width="5" stroke-linecap="round"/>
    <circle cx="32" cy="39" r="3" fill="#0F172A"/><circle cx="48" cy="39" r="3" fill="#0F172A"/>
  </svg>`,
};

/** 4 switchable SVG counting objects for Counting 1–10. */
export const COUNTING_THEME_SVGS = {
  stars: `<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true">
    <path d="M40 8l9 20 22 2-17 15 5 22-19-11-19 11 5-22-17-15 22-2z" fill="#FACC15" stroke="#A16207" stroke-width="3" stroke-linejoin="round"/>
  </svg>`,
  apples: ALPHABET_ICON_SVGS.apple.replace('width="56" height="56"', 'width="68" height="68"'),
  rockets: ALPHABET_ICON_SVGS.rocket.replace('width="56" height="56"', 'width="68" height="68"'),
  dinosaurs: `<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true">
    <path d="M12 60c10-8 16-18 18-32h24c10 0 16 6 16 14s-6 10-14 10H46l-4 14H30l2-12-16 8z" fill="#22C55E" stroke="#14532D" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="56" cy="35" r="3" fill="#0F172A"/>
  </svg>`,
};

/**
 * Render a crisp geometric SVG shape used by the Shape & Color Sorting game.
 * @param {'circle'|'square'|'triangle'|'star'} shape
 * @param {string} fillHex
 * @param {number} [size=110]
 * @returns {string}
 */
export function renderSortShapeSvg(shape, fillHex, size = 110) {
  const safeFill = typeof fillHex === 'string' && fillHex.startsWith('#') ? fillHex : '#3B82F6';
  let body = '';
  switch (shape) {
    case 'circle':
      body = `<circle cx="50" cy="50" r="36" fill="${safeFill}" stroke="#1E293B" stroke-width="4.5"/>`;
      break;
    case 'square':
      body = `<rect x="16" y="16" width="68" height="68" rx="12" fill="${safeFill}" stroke="#1E293B" stroke-width="4.5"/>`;
      break;
    case 'triangle':
      body = `<polygon points="50,12 88,84 12,84" fill="${safeFill}" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>`;
      break;
    case 'star':
    default:
      body = `<path d="M50 10l11 25 27 3-20 19 6 27-24-14-24 14 6-27-20-19 27-3z" fill="${safeFill}" stroke="#1E293B" stroke-width="4.5" stroke-linejoin="round"/>`;
      break;
  }
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}

/**
 * Render a compact basket emblem for Shape or Color sorting baskets.
 * @param {'circle'|'square'|'triangle'|'star'} shape
 * @param {string} fillHex
 * @returns {string}
 */
export function renderBasketShapeIcon(shape, fillHex) {
  return renderSortShapeSvg(shape, fillHex, 52);
}

/**
 * 6 crisp, transparent-background Hero -> Goal SVG pairs for Adventure Mazes.
 * Each SVG uses a uniform `0 0 80 80` viewBox so it scales cleanly inside any
 * 5x5, 7x7, or 9x9 maze cell and inside theme selector pills.
 */
export const MAZE_THEME_SVGS = {
  bunny: {
    hero: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <ellipse cx="29" cy="20" rx="7" ry="17" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
      <ellipse cx="29" cy="21" rx="3.2" ry="11" fill="#FBCFE8"/>
      <ellipse cx="51" cy="20" rx="7" ry="17" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
      <ellipse cx="51" cy="21" rx="3.2" ry="11" fill="#FBCFE8"/>
      <circle cx="40" cy="48" r="22" fill="#FFFFFF" stroke="#1E293B" stroke-width="3.2"/>
      <circle cx="32" cy="44" r="3.4" fill="#0F172A"/>
      <circle cx="48" cy="44" r="3.4" fill="#0F172A"/>
      <circle cx="26" cy="51" r="4" fill="#FBCFE8" opacity="0.85"/>
      <circle cx="54" cy="51" r="4" fill="#FBCFE8" opacity="0.85"/>
      <polygon points="36,51 44,51 40,56" fill="#F472B6"/>
      <path d="M35 58q5 4 10 0" fill="none" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`,
    goal: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <path d="M40 24c-6-10-14-12-16-8 4 6 8 10 14 10M40 24c0-12 6-16 10-14-2 7-4 12-8 14M42 26c8-8 16-8 18-4-6 4-10 6-16 6" fill="#22C55E" stroke="#14532D" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M26 30c6-6 22-6 28 0L42 70c-1 3-3 3-4 0z" fill="#F97316" stroke="#9A3412" stroke-width="3" stroke-linejoin="round"/>
      <path d="M31 40h10M35 50h9M37 59h6" stroke="#FED7AA" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`,
  },
  astronaut: {
    hero: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <rect x="24" y="48" width="32" height="22" rx="10" fill="#F8FAFC" stroke="#1E293B" stroke-width="3"/>
      <rect x="33" y="54" width="14" height="9" rx="3" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2"/>
      <circle cx="40" cy="32" r="21" fill="#F8FAFC" stroke="#1E293B" stroke-width="3.2"/>
      <rect x="25" y="21" width="30" height="20" rx="10" fill="#38BDF8" stroke="#0369A1" stroke-width="2.6"/>
      <path d="M30 26c3-3 7-3 10-1" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
      <circle cx="19" cy="32" r="4" fill="#EF4444" stroke="#1E293B" stroke-width="2.2"/>
      <circle cx="61" cy="32" r="4" fill="#EF4444" stroke="#1E293B" stroke-width="2.2"/>
    </svg>`,
    goal: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <path d="M31 58l9 16 9-16z" fill="#F97316" stroke="#C2410C" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M26 46L14 60l14-4zM54 46l12 14-14-4z" fill="#EF4444" stroke="#1E293B" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M40 8c14 14 16 32 13 50H27c-3-18-1-36 13-50z" fill="#3B82F6" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="40" cy="34" r="8.5" fill="#E0F2FE" stroke="#1E293B" stroke-width="2.6"/>
      <circle cx="37" cy="31" r="2.5" fill="#FFFFFF"/>
    </svg>`,
  },
  fire_truck: {
    hero: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <rect x="12" y="24" width="38" height="7" rx="2.5" fill="#FDE047" stroke="#1E293B" stroke-width="2.4"/>
      <rect x="10" y="34" width="42" height="26" rx="5" fill="#EF4444" stroke="#1E293B" stroke-width="3"/>
      <path d="M52 36h12l8 12v12H52z" fill="#DC2626" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
      <path d="M55 40h7l5 7H55z" fill="#BAE6FD" stroke="#1E293B" stroke-width="2"/>
      <rect x="55" y="29" width="8" height="7" rx="3" fill="#3B82F6" stroke="#1E293B" stroke-width="2"/>
      <circle cx="24" cy="62" r="8" fill="#334155" stroke="#1E293B" stroke-width="2.8"/>
      <circle cx="24" cy="62" r="3" fill="#E2E8F0"/>
      <circle cx="60" cy="62" r="8" fill="#334155" stroke="#1E293B" stroke-width="2.8"/>
      <circle cx="60" cy="62" r="3" fill="#E2E8F0"/>
    </svg>`,
    goal: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <path d="M40 10c14 14 22 28 22 40a22 22 0 0 1-44 0c0-10 6-20 12-28 1 6 4 8 6 6 2-5 2-12 4-18z" fill="#F97316" stroke="#9A3412" stroke-width="3" stroke-linejoin="round"/>
      <path d="M40 30c8 8 12 16 12 22a12 12 0 0 1-24 0c0-7 5-15 12-22z" fill="#FACC15"/>
      <circle cx="35" cy="52" r="2.6" fill="#7C2D12"/>
      <circle cx="45" cy="52" r="2.6" fill="#7C2D12"/>
      <path d="M36 58q4 3 8 0" fill="none" stroke="#7C2D12" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,
  },
  kitten: {
    hero: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <polygon points="18,36 22,12 38,26" fill="#F59E0B" stroke="#78350F" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="62,36 58,12 42,26" fill="#F59E0B" stroke="#78350F" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="40" cy="46" r="22" fill="#FBBF24" stroke="#78350F" stroke-width="3.2"/>
      <circle cx="31" cy="43" r="3.4" fill="#0F172A"/>
      <circle cx="49" cy="43" r="3.4" fill="#0F172A"/>
      <polygon points="36,50 44,50 40,55" fill="#EC4899"/>
      <path d="M16 48h10M16 54h10M54 48h10M54 54h10" stroke="#78350F" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`,
    goal: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <polygon points="52,40 70,22 70,58" fill="#0284C7" stroke="#0C4A6E" stroke-width="3" stroke-linejoin="round"/>
      <path d="M10 40c12-22 34-22 46 0-12 22-34 22-46 0z" fill="#38BDF8" stroke="#0C4A6E" stroke-width="3" stroke-linejoin="round"/>
      <path d="M34 26c6 8 6 20 0 28" fill="none" stroke="#E0F2FE" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="24" cy="36" r="3.5" fill="#0F172A"/>
      <circle cx="23" cy="35" r="1.2" fill="#FFFFFF"/>
    </svg>`,
  },
  dinosaur: {
    hero: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <polygon points="24,36 30,22 36,34" fill="#F97316" stroke="#9A3412" stroke-width="2"/>
      <polygon points="36,32 42,18 48,30" fill="#FB923C" stroke="#9A3412" stroke-width="2"/>
      <path d="M12 60c10-10 16-20 18-32h22c11 0 18 7 18 15s-7 11-15 11H46l-4 14H30l2-12-16 8z" fill="#22C55E" stroke="#14532D" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="56" cy="36" r="3.4" fill="#0F172A"/>
      <path d="M56 44q5 2 9 0" fill="none" stroke="#14532D" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`,
    goal: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <ellipse cx="40" cy="34" rx="14" ry="18" fill="#FEF9C3" stroke="#854D0E" stroke-width="3"/>
      <circle cx="34" cy="28" r="3" fill="#4ADE80"/>
      <circle cx="45" cy="36" r="3.5" fill="#4ADE80"/>
      <circle cx="36" cy="40" r="2.2" fill="#4ADE80"/>
      <path d="M12 44c4 22 52 22 56 0z" fill="#B45309" stroke="#451A03" stroke-width="3" stroke-linejoin="round"/>
      <path d="M18 50q22 8 44 0M22 56q18 6 36 0" fill="none" stroke="#FDE68A" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`,
  },
  pirate_ship: {
    hero: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <rect x="38" y="10" width="5" height="40" rx="2" fill="#78350F" stroke="#1E293B" stroke-width="2"/>
      <path d="M43 12l22 28H43z" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M38 18L18 40h20z" fill="#EF4444" stroke="#1E293B" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M12 46h56l-10 18H22z" fill="#92400E" stroke="#451A03" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="30" cy="54" r="3" fill="#FACC15"/>
      <circle cx="40" cy="54" r="3" fill="#FACC15"/>
      <circle cx="50" cy="54" r="3" fill="#FACC15"/>
      <path d="M10 68q10-6 20 0t20 0 20 0" fill="none" stroke="#0284C7" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
    goal: `<svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
      <path d="M14 36c0-12 10-18 26-18s26 6 26 18z" fill="#B45309" stroke="#451A03" stroke-width="3"/>
      <rect x="14" y="36" width="52" height="30" rx="6" fill="#D97706" stroke="#451A03" stroke-width="3"/>
      <rect x="14" y="34" width="52" height="8" fill="#FACC15" stroke="#854D0E" stroke-width="2.4"/>
      <rect x="34" y="34" width="12" height="14" rx="3" fill="#FDE047" stroke="#854D0E" stroke-width="2.6"/>
      <circle cx="40" cy="41" r="2.2" fill="#451A03"/>
    </svg>`,
  },
};

/** 5 crisp SVG visual themes for Number-to-Count Matching (reusing Counting 1-10 + Cars). */
export const NUMBER_MATCH_THEME_SVGS = {
  ...COUNTING_THEME_SVGS,
  cars: `<svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true">
    <path d="M18 42l10-16h24l10 16z" fill="#60A5FA" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
    <path d="M25 40l6-10h18l6 10z" fill="#E0F2FE" stroke="#1E293B" stroke-width="2.2" stroke-linejoin="round"/>
    <rect x="10" y="40" width="60" height="18" rx="8" fill="#EF4444" stroke="#1E293B" stroke-width="3"/>
    <circle cx="24" cy="59" r="8" fill="#334155" stroke="#1E293B" stroke-width="3"/>
    <circle cx="24" cy="59" r="3" fill="#E2E8F0"/>
    <circle cx="56" cy="59" r="8" fill="#334155" stroke="#1E293B" stroke-width="3"/>
    <circle cx="56" cy="59" r="3" fill="#E2E8F0"/>
  </svg>`,
};

/**
 * 24 crisp, transparent-background custom SVGs covering all 8 curated Size Ordering sets
 * (3 items per set: Smallest -> Medium -> Largest).
 */
export const SIZE_ORDER_SVGS = {
  // Set 1: Mouse -> Dog -> Elephant
  mouse: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <path d="M74 68c14 0 18-10 12-18" fill="none" stroke="#F472B6" stroke-width="5" stroke-linecap="round"/>
    <circle cx="34" cy="34" r="14" fill="#CBD5E1" stroke="#334155" stroke-width="3.5"/>
    <circle cx="34" cy="34" r="7" fill="#FBCFE8"/>
    <circle cx="54" cy="34" r="14" fill="#CBD5E1" stroke="#334155" stroke-width="3.5"/>
    <circle cx="54" cy="34" r="7" fill="#FBCFE8"/>
    <ellipse cx="48" cy="58" rx="28" ry="20" fill="#94A3B8" stroke="#334155" stroke-width="3.5"/>
    <circle cx="34" cy="54" r="3.5" fill="#0F172A"/>
    <circle cx="22" cy="58" r="4.5" fill="#EC4899"/>
  </svg>`,
  dog: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <ellipse cx="22" cy="52" rx="11" ry="22" fill="#78350F" stroke="#451A03" stroke-width="3"/>
    <ellipse cx="78" cy="52" rx="11" ry="22" fill="#78350F" stroke="#451A03" stroke-width="3"/>
    <circle cx="50" cy="52" r="28" fill="#D97706" stroke="#451A03" stroke-width="3.5"/>
    <ellipse cx="50" cy="62" rx="14" ry="11" fill="#FEF3C7"/>
    <circle cx="39" cy="45" r="4" fill="#0F172A"/>
    <circle cx="61" cy="45" r="4" fill="#0F172A"/>
    <ellipse cx="50" cy="58" rx="6.5" ry="4.5" fill="#1E293B"/>
    <path d="M44 66q6 5 12 0" fill="none" stroke="#451A03" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  elephant: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <circle cx="22" cy="48" r="19" fill="#94A3B8" stroke="#334155" stroke-width="3.5"/>
    <circle cx="22" cy="48" r="11" fill="#FBCFE8" opacity="0.5"/>
    <circle cx="78" cy="48" r="19" fill="#94A3B8" stroke="#334155" stroke-width="3.5"/>
    <circle cx="78" cy="48" r="11" fill="#FBCFE8" opacity="0.5"/>
    <circle cx="50" cy="44" r="26" fill="#CBD5E1" stroke="#334155" stroke-width="3.5"/>
    <path d="M45 54v24c0 8 14 8 14 0v-7" fill="none" stroke="#64748B" stroke-width="10" stroke-linecap="round"/>
    <circle cx="40" cy="40" r="3.8" fill="#0F172A"/>
    <circle cx="60" cy="40" r="3.8" fill="#0F172A"/>
  </svg>`,

  // Set 2: Bicycle -> Car -> Rocket
  bicycle: VEHICLE_SVGS.bicycle.replace('width="108" height="108"', 'width="96" height="96"'),
  car: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <path d="M22 54l12-20h32l12 20z" fill="#3B82F6" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M31 51l7-12h24l7 12z" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.6" stroke-linejoin="round"/>
    <rect x="10" y="52" width="80" height="24" rx="10" fill="#2563EB" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="28" cy="76" r="11" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="28" cy="76" r="4.5" fill="#E2E8F0"/>
    <circle cx="72" cy="76" r="11" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="72" cy="76" r="4.5" fill="#E2E8F0"/>
  </svg>`,
  rocket: VEHICLE_SVGS.rocket.replace('width="108" height="108"', 'width="96" height="96"'),

  // Set 3: Moon -> Earth -> Sun
  moon: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <circle cx="50" cy="50" r="34" fill="#E2E8F0" stroke="#64748B" stroke-width="4"/>
    <circle cx="38" cy="38" r="8" fill="#CBD5E1"/>
    <circle cx="62" cy="56" r="10" fill="#CBD5E1"/>
    <circle cx="42" cy="64" r="5" fill="#CBD5E1"/>
  </svg>`,
  earth: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <circle cx="50" cy="50" r="38" fill="#38BDF8" stroke="#0369A1" stroke-width="4"/>
    <path d="M26 38c8-10 22-8 24 2s-8 14-6 22-14 8-18-2c-4-8-4-16 0-22z" fill="#22C55E"/>
    <path d="M58 28c10-2 20 8 18 18-2 8-12 10-16 4s-8-20-2-22z" fill="#22C55E"/>
    <path d="M56 64c8-2 16 2 14 10-4 6-14 8-18 2-2-4 0-10 4-12z" fill="#22C55E"/>
  </svg>`,
  sun: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <path d="M50 6v12M50 82v12M6 50h12M82 50h12M19 19l9 9M72 72l9 9M81 19l-9 9M28 72l-9 9" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>
    <circle cx="50" cy="50" r="28" fill="#FACC15" stroke="#CA8A04" stroke-width="4"/>
    <circle cx="41" cy="46" r="3.5" fill="#78350F"/>
    <circle cx="59" cy="46" r="3.5" fill="#78350F"/>
    <path d="M40 58q10 8 20 0" fill="none" stroke="#78350F" stroke-width="3.2" stroke-linecap="round"/>
  </svg>`,

  // Set 4: Ant -> Frog -> Whale
  ant: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <path d="M30 42L20 26M34 42L28 24" stroke="#451A03" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M42 62l-8 16M50 64v16M58 62l8 16M72 60l10 14" stroke="#451A03" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="30" cy="52" r="12" fill="#DC2626" stroke="#7F1D1D" stroke-width="3"/>
    <circle cx="50" cy="56" r="11" fill="#EF4444" stroke="#7F1D1D" stroke-width="3"/>
    <ellipse cx="72" cy="54" rx="15" ry="12" fill="#B91C1C" stroke="#7F1D1D" stroke-width="3"/>
    <circle cx="25" cy="49" r="2.6" fill="#FFFFFF"/>
  </svg>`,
  frog: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <circle cx="32" cy="30" r="12" fill="#22C55E" stroke="#14532D" stroke-width="3.5"/>
    <circle cx="68" cy="30" r="12" fill="#22C55E" stroke="#14532D" stroke-width="3.5"/>
    <ellipse cx="50" cy="58" rx="34" ry="26" fill="#4ADE80" stroke="#14532D" stroke-width="3.5"/>
    <ellipse cx="50" cy="66" rx="22" ry="13" fill="#DCFCE7"/>
    <circle cx="32" cy="30" r="5" fill="#FFFFFF"/><circle cx="32" cy="30" r="2.5" fill="#0F172A"/>
    <circle cx="68" cy="30" r="5" fill="#FFFFFF"/><circle cx="68" cy="30" r="2.5" fill="#0F172A"/>
    <path d="M32 58q18 12 36 0" fill="none" stroke="#14532D" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`,
  whale: SHADOW_CREATURE_SVGS.whale.replace('width="108" height="108"', 'width="96" height="96"'),

  // Set 5: Sprout -> Flower -> Tree
  sprout: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <ellipse cx="50" cy="82" rx="28" ry="10" fill="#A16207" stroke="#713F12" stroke-width="3"/>
    <path d="M50 80V46" stroke="#16A34A" stroke-width="6" stroke-linecap="round"/>
    <path d="M50 52c-16-2-24-12-22-22 14-2 22 6 22 22z" fill="#4ADE80" stroke="#14532D" stroke-width="3" stroke-linejoin="round"/>
    <path d="M50 48c16-2 24-12 22-22-14-2-22 6-22 22z" fill="#22C55E" stroke="#14532D" stroke-width="3" stroke-linejoin="round"/>
  </svg>`,
  flower: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <path d="M50 54v36" stroke="#16A34A" stroke-width="6" stroke-linecap="round"/>
    <path d="M50 74c12-4 18-10 18-16-10 0-16 6-18 16z" fill="#22C55E" stroke="#14532D" stroke-width="2.5"/>
    <circle cx="50" cy="22" r="13" fill="#F472B6" stroke="#9D174D" stroke-width="3"/>
    <circle cx="50" cy="60" r="13" fill="#F472B6" stroke="#9D174D" stroke-width="3"/>
    <circle cx="31" cy="41" r="13" fill="#F472B6" stroke="#9D174D" stroke-width="3"/>
    <circle cx="69" cy="41" r="13" fill="#F472B6" stroke="#9D174D" stroke-width="3"/>
    <circle cx="50" cy="41" r="14" fill="#FACC15" stroke="#854D0E" stroke-width="3"/>
  </svg>`,
  tree: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <rect x="40" y="54" width="20" height="36" rx="5" fill="#92400E" stroke="#451A03" stroke-width="3.5"/>
    <circle cx="32" cy="44" r="20" fill="#16A34A" stroke="#14532D" stroke-width="3"/>
    <circle cx="68" cy="44" r="20" fill="#16A34A" stroke="#14532D" stroke-width="3"/>
    <circle cx="50" cy="30" r="24" fill="#22C55E" stroke="#14532D" stroke-width="3.5"/>
    <circle cx="40" cy="36" r="4.5" fill="#EF4444"/>
    <circle cx="60" cy="40" r="4.5" fill="#EF4444"/>
    <circle cx="50" cy="22" r="4.5" fill="#EF4444"/>
  </svg>`,

  // Set 6: Chick -> Penguin -> Eagle
  chick: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <path d="M40 78v10M60 78v10" stroke="#EA580C" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="50" cy="54" r="26" fill="#FDE047" stroke="#A16207" stroke-width="3.5"/>
    <path d="M46 28q4-10 8 0" fill="none" stroke="#CA8A04" stroke-width="4" stroke-linecap="round"/>
    <circle cx="40" cy="48" r="3.6" fill="#0F172A"/>
    <circle cx="60" cy="48" r="3.6" fill="#0F172A"/>
    <polygon points="44,54 56,54 50,62" fill="#F97316" stroke="#9A3412" stroke-width="2"/>
  </svg>`,
  penguin: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <ellipse cx="38" cy="84" rx="10" ry="5" fill="#F97316" stroke="#9A3412" stroke-width="2.5"/>
    <ellipse cx="62" cy="84" rx="10" ry="5" fill="#F97316" stroke="#9A3412" stroke-width="2.5"/>
    <ellipse cx="50" cy="52" rx="28" ry="34" fill="#1E293B" stroke="#0F172A" stroke-width="3.5"/>
    <ellipse cx="50" cy="58" rx="18" ry="24" fill="#FFFFFF"/>
    <circle cx="40" cy="36" r="4" fill="#FFFFFF"/><circle cx="40" cy="36" r="2" fill="#0F172A"/>
    <circle cx="60" cy="36" r="4" fill="#FFFFFF"/><circle cx="60" cy="36" r="2" fill="#0F172A"/>
    <polygon points="44,42 56,42 50,51" fill="#F97316"/>
  </svg>`,
  eagle: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <path d="M8 44c14-14 28-14 42-4 14-10 28-10 42 4-10 12-22 16-32 14l-10 18-10-18c-10 2-22-2-32-14z" fill="#78350F" stroke="#451A03" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="50" cy="36" r="14" fill="#FFFFFF" stroke="#451A03" stroke-width="3"/>
    <circle cx="45" cy="34" r="2.8" fill="#0F172A"/>
    <circle cx="55" cy="34" r="2.8" fill="#0F172A"/>
    <polygon points="46,40 54,40 50,49" fill="#FACC15" stroke="#854D0E" stroke-width="2"/>
  </svg>`,

  // Set 7: Toy Car -> Bus -> Train
  toy_car: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <path d="M26 54l10-18h28l10 18z" fill="#FDE047" stroke="#1E293B" stroke-width="3.5" stroke-linejoin="round"/>
    <rect x="14" y="52" width="72" height="22" rx="10" fill="#EF4444" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="30" cy="76" r="10" fill="#334155" stroke="#1E293B" stroke-width="3"/>
    <circle cx="30" cy="76" r="4" fill="#FDE047"/>
    <circle cx="70" cy="76" r="10" fill="#334155" stroke="#1E293B" stroke-width="3"/>
    <circle cx="70" cy="76" r="4" fill="#FDE047"/>
  </svg>`,
  bus: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <rect x="10" y="28" width="80" height="46" rx="10" fill="#FACC15" stroke="#1E293B" stroke-width="3.5"/>
    <rect x="18" y="36" width="16" height="16" rx="3" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="40" y="36" width="16" height="16" rx="3" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="62" y="36" width="20" height="16" rx="3" fill="#BAE6FD" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="10" y="58" width="80" height="6" fill="#F59E0B"/>
    <circle cx="28" cy="76" r="10" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="28" cy="76" r="4" fill="#E2E8F0"/>
    <circle cx="72" cy="76" r="10" fill="#334155" stroke="#1E293B" stroke-width="3.5"/>
    <circle cx="72" cy="76" r="4" fill="#E2E8F0"/>
  </svg>`,
  train: VEHICLE_SVGS.train.replace('width="108" height="108"', 'width="96" height="96"'),

  // Set 8: Pebble -> Hill -> Mountain
  pebble: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <ellipse cx="50" cy="64" rx="32" ry="20" fill="#94A3B8" stroke="#334155" stroke-width="4"/>
    <ellipse cx="40" cy="56" rx="10" ry="5" fill="#CBD5E1" opacity="0.8"/>
  </svg>`,
  hill: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <path d="M8 82c10-42 32-52 44-52s34 10 40 52z" fill="#4ADE80" stroke="#14532D" stroke-width="4" stroke-linejoin="round"/>
    <path d="M24 82c8-20 20-26 28-26s20 6 26 26z" fill="#22C55E"/>
  </svg>`,
  mountain: `<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
    <polygon points="8,86 42,16 76,86" fill="#64748B" stroke="#1E293B" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="44,86 68,36 92,86" fill="#94A3B8" stroke="#1E293B" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="31,39 42,16 53,39 46,35 42,41 37,35" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round"/>
  </svg>`,
};
