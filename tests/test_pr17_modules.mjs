/**
 * Unit & integration tests for Offline KidNet PR #17 (Expanded 16-Color Palette
 * for Drawing, Coloring & Tracing):
 * - Canonical shared palette (`js/core/palette.js`):
 *   * Exactly 16 frozen swatches with unique IDs, valid uppercase `#RRGGBB` hexes,
 *     localized BG/EN labels, `needsBorder: true` strictly on `#FFFFFF`, and
 *     `tracingAllowed` excluding `#FFFFFF` and low-contrast swatches (`#FDD835`, `#FFCC99`).
 *   * Accessible swatch rendering (`aria-label` in BG/EN, `aria-pressed`, `.swatch-white`)
 *     and live selection sync (`syncPaletteSwatchSelection`).
 *   * Fail-closed hex resolution and legacy artwork fill sanitization.
 * - Activity Integration:
 *   * Tap-to-Color (`js/modules/coloring.js`): all 16 colors, clean `#FFFFFF` region
 *     fill over colored regions, no-op on already-white regions, and full undo history.
 *   * Free Sketchpad (`js/modules/create.js`): all 16 colors, dedicated eraser kept
 *     separate while `#FFFFFF` works naturally as a white brush/stamp, safe fallbacks.
 *   * Tracing Studio (`js/modules/tracing.js`): exact 13 `tracingAllowed === true`
 *     high-contrast colors.
 * - Responsive Tablet CSS, Backward Compatibility & Offline Integrity:
 *   * 2x8 palette grid, >=44x44px (48x48px tablet) touch targets, `1.5px solid #BDBDBD`
 *     border on `#FFFFFF`, legacy `localStorage` state + signed JSON Backup compatibility,
 *     SW `v18` precache parity + Range 206 preservation, and Case A untouched 772 MP3 clips.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const STORAGE_KEY = 'kidnet_state_v1';

/** Minimal spec-compliant in-memory localStorage mock for pure Node tests. */
function installMockLocalStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(String(key), String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  return store;
}

installMockLocalStorage();

const {
  SHARED_COLOR_PALETTE,
  TRACING_COLOR_PALETTE,
  SHARED_PALETTE_HEXES,
  TRACING_PALETTE_HEXES,
  isValidHexColor,
  normalizeHexColor,
  getPaletteEntryByHex,
  getColorSwatchLabel,
  resolveSafePaletteHex,
  sanitizeSavedFillHex,
  renderPaletteSwatchesHtml,
  syncPaletteSwatchSelection,
} = await import('../js/core/palette.js');

const {
  COLORING_PALETTE,
  COLORING_TEMPLATES,
  validateColoringTemplates,
  sanitizeRegionFills,
  applyRegionFill,
  undoRegionFill,
} = await import('../js/modules/coloring.js');

const {
  SKETCH_PALETTE,
  DEFAULT_SKETCH_BRUSH_HEX,
  resolveSketchStrokeColor,
} = await import('../js/modules/create.js');

const {
  TRACING_CRAYON_COLORS,
  TRACING_TEMPLATES,
  evaluateTracingProgress,
  sampleTemplateCheckpoints,
} = await import('../js/modules/tracing.js');

const { STICKER_IDS } = await import('../js/data/sticker_svgs.js');

const {
  initState,
  getState,
  changePin,
  verifyPin,
  awardActivityStar,
} = await import('../js/core/state.js');

const {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  computeBackupChecksum,
  createBackupEnvelope,
  serializeBackupJson,
  validateBackupJson,
} = await import('../js/core/backup.js');

/* ---------- 1. Shared 16-Color Palette Structure & Accessibility ---------- */

test('SHARED_COLOR_PALETTE defines 16 unique canonical #RRGGBB colors and 13 high-contrast tracing colors', () => {
  const expectedSpec = [
    { id: 'red', hex: '#E53935', bg: 'Червено', en: 'Red', tracingAllowed: true, needsBorder: false },
    { id: 'orange', hex: '#FB8C00', bg: 'Оранжево', en: 'Orange', tracingAllowed: true, needsBorder: false },
    { id: 'yellow', hex: '#FDD835', bg: 'Жълто', en: 'Yellow', tracingAllowed: false, needsBorder: false },
    { id: 'light_green', hex: '#7CB342', bg: 'Светлозелено', en: 'Light Green', tracingAllowed: true, needsBorder: false },
    { id: 'dark_green', hex: '#2E7D32', bg: 'Тъмнозелено', en: 'Dark Green', tracingAllowed: true, needsBorder: false },
    { id: 'teal', hex: '#00ACC1', bg: 'Тюркоаз', en: 'Teal', tracingAllowed: true, needsBorder: false },
    { id: 'sky_blue', hex: '#29B6F6', bg: 'Светлосиньо', en: 'Sky Blue', tracingAllowed: true, needsBorder: false },
    { id: 'blue', hex: '#1565C0', bg: 'Тъмносиньо', en: 'Blue', tracingAllowed: true, needsBorder: false },
    { id: 'purple', hex: '#8E24AA', bg: 'Лилаво', en: 'Purple', tracingAllowed: true, needsBorder: false },
    { id: 'pink', hex: '#EC407A', bg: 'Розово', en: 'Pink', tracingAllowed: true, needsBorder: false },
    { id: 'peach', hex: '#FFCC99', bg: 'Прасковено', en: 'Peach', tracingAllowed: false, needsBorder: false },
    { id: 'light_brown', hex: '#C68642', bg: 'Светлокафяво', en: 'Light Brown', tracingAllowed: true, needsBorder: false },
    { id: 'brown', hex: '#6D4C41', bg: 'Кафяво', en: 'Brown', tracingAllowed: true, needsBorder: false },
    { id: 'gray', hex: '#757575', bg: 'Сиво', en: 'Gray', tracingAllowed: true, needsBorder: false },
    { id: 'black', hex: '#212121', bg: 'Черно', en: 'Black', tracingAllowed: true, needsBorder: false },
    { id: 'white', hex: '#FFFFFF', bg: 'Бяло', en: 'White', tracingAllowed: false, needsBorder: true },
  ];

  assert.equal(Object.isFrozen(SHARED_COLOR_PALETTE), true);
  assert.equal(Object.isFrozen(TRACING_COLOR_PALETTE), true);
  assert.equal(SHARED_COLOR_PALETTE.length, 16);
  assert.equal(SHARED_PALETTE_HEXES.length, 16);
  assert.equal(new Set(SHARED_PALETTE_HEXES).size, 16);
  assert.equal(new Set(SHARED_COLOR_PALETTE.map((c) => c.id)).size, 16);

  for (let i = 0; i < expectedSpec.length; i += 1) {
    const actual = SHARED_COLOR_PALETTE[i];
    assert.equal(Object.isFrozen(actual), true);
    assert.deepEqual(actual, expectedSpec[i]);
    assert.match(actual.hex, /^#[0-9A-F]{6}$/);
    assert.equal(getPaletteEntryByHex(actual.hex.toLowerCase()), actual);
    assert.equal(getColorSwatchLabel(actual, 'bg'), expectedSpec[i].bg);
    assert.equal(getColorSwatchLabel(actual.hex, 'en'), expectedSpec[i].en);
  }

  // Only #FFFFFF needs the visible light border
  const bordered = SHARED_COLOR_PALETTE.filter((c) => c.needsBorder);
  assert.equal(bordered.length, 1);
  assert.equal(bordered[0].hex, '#FFFFFF');

  // Tracing subset has strictly 13 high-contrast colors, excluding white, yellow & peach
  assert.equal(TRACING_COLOR_PALETTE.length, 13);
  assert.equal(TRACING_PALETTE_HEXES.length, 13);
  assert.equal(TRACING_PALETTE_HEXES.includes('#FFFFFF'), false);
  assert.equal(TRACING_PALETTE_HEXES.includes('#FDD835'), false);
  assert.equal(TRACING_PALETTE_HEXES.includes('#FFCC99'), false);
  for (const entry of TRACING_COLOR_PALETTE) {
    assert.equal(entry.tracingAllowed, true);
  }
});

test('Palette helpers fail closed on unknown/corrupted hex values and render accessible ARIA swatch markup', () => {
  assert.equal(isValidHexColor('#E53935'), true);
  assert.equal(isValidHexColor(' #ffffff '), true);
  assert.equal(isValidHexColor('#FFF'), false);
  assert.equal(isValidHexColor('rgb(255,0,0)'), false);
  assert.equal(isValidHexColor(null), false);
  assert.equal(normalizeHexColor(' #29b6f6 '), '#29B6F6');
  assert.equal(normalizeHexColor('invalid'), null);

  // Full 16-color resolver accepts #FFFFFF and rejects unknown/corrupted colors
  assert.equal(resolveSafePaletteHex('#ffffff'), '#FFFFFF');
  assert.equal(resolveSafePaletteHex('#e53935'), '#E53935');
  assert.equal(resolveSafePaletteHex('#123456', { fallbackHex: '#1565C0' }), '#1565C0');
  assert.equal(resolveSafePaletteHex(null, { fallbackHex: '#1565C0' }), '#1565C0');
  assert.equal(resolveSafePaletteHex('corrupted'), '#E53935');

  // Tracing-only resolver rejects #FFFFFF, #FDD835, #FFCC99 and falls back safely
  assert.equal(resolveSafePaletteHex('#FFFFFF', { tracingOnly: true, fallbackHex: '#1565C0' }), '#1565C0');
  assert.equal(resolveSafePaletteHex('#FDD835', { tracingOnly: true }), '#E53935');
  assert.equal(resolveSafePaletteHex('#FFCC99', { tracingOnly: true }), '#E53935');
  assert.equal(resolveSafePaletteHex('#8e24aa', { tracingOnly: true }), '#8E24AA');

  // Localized ARIA rendering (BG & EN) + aria-pressed + swatch-white hook
  const htmlBg = renderPaletteSwatchesHtml(SHARED_COLOR_PALETTE, {
    selectedHex: '#FFFFFF',
    dataAttr: 'data-fill-color',
    lang: 'bg',
  });
  const bgButtons = [...htmlBg.matchAll(/<button\b[\s\S]*?<\/button>/g)].map((m) => m[0]);
  assert.equal(bgButtons.length, 16);
  assert.equal((htmlBg.match(/aria-pressed="true"/g) || []).length, 1);
  assert.equal((htmlBg.match(/aria-pressed="false"/g) || []).length, 15);
  assert.match(bgButtons[15], /class="color-swatch active swatch-white"/);
  assert.match(bgButtons[15], /aria-label="Бяло"/);
  assert.match(bgButtons[15], /aria-pressed="true"/);
  assert.match(bgButtons[0], /aria-label="Червено"/);

  const htmlEnEraser = renderPaletteSwatchesHtml(SHARED_COLOR_PALETTE, {
    selectedHex: '#1565C0',
    isToolActive: false,
    dataAttr: 'data-color',
    lang: 'en',
  });
  assert.equal((htmlEnEraser.match(/aria-pressed="true"/g) || []).length, 0);
  assert.equal((htmlEnEraser.match(/aria-pressed="false"/g) || []).length, 16);
  assert.match(htmlEnEraser, /aria-label="Sky Blue"/);
  assert.match(htmlEnEraser, /aria-label="White"/);

  // Verify syncPaletteSwatchSelection updates classes and aria-pressed accurately
  const mockSwatches = SHARED_COLOR_PALETTE.map((entry) => {
    const classes = new Set(['color-swatch']);
    const attrs = new Map([
      ['data-color', entry.hex],
      ['aria-pressed', 'false'],
    ]);
    return {
      getAttribute: (name) => attrs.get(name) ?? null,
      setAttribute: (name, val) => attrs.set(name, String(val)),
      classList: {
        toggle: (cls, force) => {
          if (force) classes.add(cls);
          else classes.delete(cls);
        },
        contains: (cls) => classes.has(cls),
      },
    };
  });
  const mockRoot = {
    querySelectorAll: () => mockSwatches,
  };

  syncPaletteSwatchSelection(mockRoot, 'data-color', '#FFFFFF', true);
  assert.equal(mockSwatches[15].classList.contains('active'), true);
  assert.equal(mockSwatches[15].getAttribute('aria-pressed'), 'true');
  assert.equal(mockSwatches[0].classList.contains('active'), false);
  assert.equal(mockSwatches[0].getAttribute('aria-pressed'), 'false');

  // Deactivating tool (e.g. Sketchpad Eraser active) clears active swatch state cleanly
  syncPaletteSwatchSelection(mockRoot, 'data-color', '#FFFFFF', false);
  assert.equal(mockSwatches.every((s) => !s.classList.contains('active')), true);
  assert.equal(mockSwatches.every((s) => s.getAttribute('aria-pressed') === 'false'), true);
});

/* ---------- 2. Tap-to-Color, Free Sketchpad & Tracing Integration ---------- */

test('Tap-to-Color integrates all 16 colors and supports #FFFFFF fill + multi-step undo cleanly', () => {
  assert.equal(COLORING_PALETTE.length, 16);
  assert.deepEqual(COLORING_PALETTE, SHARED_PALETTE_HEXES);
  assert.equal(validateColoringTemplates(COLORING_TEMPLATES).ok, true);

  const fills = {};
  const undoStack = [];

  // 1. Painting an uncolored (default #FFFFFF) region with #FFFFFF is a clean no-op
  const noopWhite = applyRegionFill(fills, undoStack, 'sky', '#FFFFFF');
  assert.equal(noopWhite.changed, false);
  assert.equal(noopWhite.fill, '#FFFFFF');
  assert.equal(undoStack.length, 0);

  // 2. Paint sky with Sky Blue (#29B6F6), then sun with Yellow (#FDD835)
  const fillSky = applyRegionFill(fills, undoStack, 'sky', '#29B6F6');
  assert.equal(fillSky.changed, true);
  assert.equal(fills.sky, '#29B6F6');
  assert.equal(undoStack.length, 1);

  const fillSun = applyRegionFill(fills, undoStack, 'sun', '#FDD835');
  assert.equal(fillSun.changed, true);
  assert.equal(fills.sun, '#FDD835');
  assert.equal(undoStack.length, 2);

  // 3. Paint colored sky region back to crisp White (#FFFFFF)
  const paintBackWhite = applyRegionFill(fills, undoStack, 'sky', '#ffffff');
  assert.equal(paintBackWhite.changed, true);
  assert.equal(paintBackWhite.fill, '#FFFFFF');
  assert.equal(paintBackWhite.prevColor, '#29B6F6');
  assert.equal(fills.sky, '#FFFFFF');
  assert.equal(undoStack.length, 3);

  // 4. Tapping white again on white-painted sky does not add duplicate undo entries
  assert.equal(applyRegionFill(fills, undoStack, 'sky', '#FFFFFF').changed, false);
  assert.equal(undoStack.length, 3);

  // 5. Undo restores Sky Blue (#29B6F6), then Yellow -> White, then Sky Blue -> White
  const u1 = undoRegionFill(fills, undoStack);
  assert.deepEqual(u1, { undone: true, regionId: 'sky', fill: '#29B6F6' });
  assert.equal(fills.sky, '#29B6F6');

  const u2 = undoRegionFill(fills, undoStack);
  assert.deepEqual(u2, { undone: true, regionId: 'sun', fill: '#FFFFFF' });
  assert.equal(fills.sun, '#FFFFFF');

  const u3 = undoRegionFill(fills, undoStack);
  assert.deepEqual(u3, { undone: true, regionId: 'sky', fill: '#FFFFFF' });
  assert.equal(fills.sky, '#FFFFFF');

  assert.equal(undoRegionFill(fills, undoStack).undone, false);

  // 6. Unknown/corrupted color selection falls back safely to default palette hex (#E53935)
  const fallbackFill = applyRegionFill(fills, undoStack, 'body', 'not-a-valid-hex');
  assert.equal(fallbackFill.changed, true);
  assert.equal(fallbackFill.fill, '#E53935');
  assert.equal(fills.body, '#E53935');
});

test('Free Sketchpad & Tracing Studio expose exact 16-color and 13-color subsets with white brush + separate eraser', () => {
  // Free Sketchpad: 16 colors, white brush works naturally, eraser stays separate
  assert.equal(SKETCH_PALETTE.length, 16);
  assert.deepEqual(SKETCH_PALETTE, SHARED_PALETTE_HEXES);
  assert.equal(SKETCH_PALETTE.includes('#FFFFFF'), true);

  assert.equal(resolveSketchStrokeColor('brush', '#FFFFFF'), '#FFFFFF');
  assert.equal(resolveSketchStrokeColor('stamp', '#FFFFFF'), '#FFFFFF');
  assert.equal(resolveSketchStrokeColor('brush', '#2E7D32'), '#2E7D32');
  assert.equal(resolveSketchStrokeColor('eraser', '#2E7D32'), '#FFFFFF');
  assert.equal(resolveSketchStrokeColor('brush', 'legacy-or-corrupt'), DEFAULT_SKETCH_BRUSH_HEX);
  assert.equal(resolveSketchStrokeColor('brush', '#EF4444'), DEFAULT_SKETCH_BRUSH_HEX);

  // Tracing Studio: 13 high-contrast colors only
  assert.equal(TRACING_CRAYON_COLORS.length, 13);
  assert.deepEqual(TRACING_CRAYON_COLORS, TRACING_PALETTE_HEXES);
  assert.equal(TRACING_CRAYON_COLORS.includes('#FFFFFF'), false);
  assert.equal(TRACING_CRAYON_COLORS.includes('#FDD835'), false);
  assert.equal(TRACING_CRAYON_COLORS.includes('#FFCC99'), false);

  // Tracing evaluator remains 100% intact
  const tpl = TRACING_TEMPLATES.shapes[0];
  const pts = sampleTemplateCheckpoints(tpl);
  assert.equal(evaluateTracingProgress(pts, tpl).completed, true);
});

/* ---------- 3. Responsive CSS, Legacy State/Backup Compatibility & SW v18 ---------- */

test('Responsive CSS enforces 2x8 tablet grid, >=44px (48px tablet) touch targets, and 1.5px solid #BDBDBD white swatch border', () => {
  const cssText = fs.readFileSync(path.join(REPO_ROOT, 'css', 'styles.css'), 'utf-8');

  assert.match(cssText, /\.palette-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(8,\s*48px\);/);
  assert.match(cssText, /\.color-swatch\s*\{[\s\S]*?width:\s*48px;[\s\S]*?height:\s*48px;[\s\S]*?min-width:\s*44px;[\s\S]*?min-height:\s*44px;/);
  assert.match(cssText, /\.color-swatch\.swatch-white\s*\{[\s\S]*?border:\s*1\.5px\s+solid\s+#BDBDBD;/i);
  assert.match(cssText, /\.color-swatch\.active,\s*\.color-swatch\.swatch-white\.active\s*\{/);
});

test('Backward compatibility: legacy region fills, legacy localStorage state, and signed JSON backups load 100% cleanly', async () => {
  // 1. Legacy saved coloring region fills (pre-PR #17 hexes + corrupted entries)
  const sanitizedFills = sanitizeRegionFills({
    sky: '#3B82F6', // legacy PR #3 blue
    sun: '#facc15', // legacy lowercase yellow
    cloud: '#FFFFFF',
    corruptStr: 'javascript:void(0)',
    corruptNum: 999,
    corruptNull: null,
  });
  assert.deepEqual(sanitizedFills, {
    sky: '#3B82F6',
    sun: '#FACC15',
    cloud: '#FFFFFF',
    corruptStr: '#FFFFFF',
    corruptNum: '#FFFFFF',
    corruptNull: '#FFFFFF',
  });
  assert.equal(sanitizeSavedFillHex('#ef4444'), '#EF4444');
  assert.equal(sanitizeSavedFillHex('unknown-color'), '#FFFFFF');

  // 2. Legacy localStorage state (missing newer optional fields) loads fail-closed without data loss
  globalThis.localStorage.clear();
  await initState();
  await changePin('2468');
  awardActivityStar('tracing', 2);

  const savedRaw = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY));
  delete savedRaw.sfxEnabled;
  delete savedRaw.ageProfile;
  delete savedRaw.kidSimpleHome;
  delete savedRaw.kidHomeLockNav;
  delete savedRaw.pinnedActivities;
  delete savedRaw.scaffoldingMastery;
  globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedRaw));

  const reloaded = await initState();
  assert.equal(reloaded.rewards.totalStars, 2);
  assert.equal(reloaded.rewards.unlockedStickerIds.length, 1);
  assert.equal((await verifyPin('2468')).ok, true);
  assert.equal(reloaded.ageProfile, 'all');
  assert.equal(reloaded.sfxEnabled, true);

  // 3. Legacy PR #11 minimal signed JSON backup + current signed JSON backup round-trip cleanly
  const legacyPayload = {
    settings: {
      lang: 'bg',
      soundEnabled: true,
      ttsEnabled: true,
      dailyLimitSec: 1800,
      enabledModules: { explore: true, learn: true, play: true, create: true },
    },
    rewards: {
      totalStars: 4,
      unlockedStickerIds: [STICKER_IDS[0], STICKER_IDS[1]],
      placedStickers: [{ id: STICKER_IDS[0], pageId: 'space', x: 50, y: 50, scale: 1 }],
    },
    dailyMission: {
      dateKey: '2026-12-25',
      activityIds: ['tracing', 'puzzles', 'maze'],
      completedIds: ['tracing'],
      bonusClaimed: false,
      totalMissionsCompleted: 3,
    },
    activityStats: {
      byActivity: {
        tracing: { rounds: 2, stars: 2, lastPlayedAt: 1700000000000 },
      },
      lastActivityId: 'tracing',
      lastActivityAt: 1700000000000,
    },
  };
  const legacyEnvelope = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt: '2026-12-25T10:00:00.000Z',
    payload: legacyPayload,
    checksum: computeBackupChecksum(legacyPayload),
  };
  const legacyCheck = validateBackupJson(JSON.stringify(legacyEnvelope));
  assert.equal(legacyCheck.ok, true, `Legacy backup rejected: ${legacyCheck.errorDetail || ''}`);
  assert.equal(legacyCheck.payload.rewards.totalStars, 4);
  assert.equal(legacyCheck.payload.settings.ageProfile, 'all');

  const currentJson = serializeBackupJson(getState(), '2026-12-31T10:00:00.000Z');
  const currentCheck = validateBackupJson(currentJson);
  assert.equal(currentCheck.ok, true);
  assert.equal(createBackupEnvelope(getState()).schemaVersion, 1);
});

test('Service Worker v18+ precaches palette.js, preserves Range 206, and keeps Case A 772 MP3 audio clips untouched', () => {
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 18, 'Expected SW cache version >= v18');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.includes('./js/core/palette.js'), 'Missing ./js/core/palette.js in sw.js PRECACHE_ASSETS');

  for (const rel of entries) {
    assert.ok(rel.startsWith('./'), `SW asset must be subpath-safe: ${rel}`);
    if (rel === './') continue;
    assert.equal(fs.existsSync(path.join(REPO_ROOT, rel.slice(2))), true, `Missing SW asset: ${rel}`);
  }

  for (const dirName of ['core', 'modules']) {
    const jsFiles = fs
      .readdirSync(path.join(REPO_ROOT, 'js', dirName))
      .filter((f) => f.endsWith('.js'));
    for (const file of jsFiles) {
      assert.ok(
        entries.includes(`./js/${dirName}/${file}`),
        `File js/${dirName}/${file} missing from sw.js PRECACHE_ASSETS`,
      );
    }
  }

  const caregiverText = fs.readFileSync(path.join(REPO_ROOT, 'js', 'core', 'caregiver.js'), 'utf-8');
  assert.match(caregiverText, /kidnet-offline-v\d+/);

  // Audio pack includes all 772 baseline clips (plus any incremental PR #20+ palette TTS clips)
  const audioManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
  );
  const bgClips = Object.keys(audioManifest.clips.bg).length;
  const enClips = Object.keys(audioManifest.clips.en).length;
  assert.ok(bgClips + enClips >= 772, `Expected >= 772 MP3 clips, got ${bgClips + enClips}`);
});
