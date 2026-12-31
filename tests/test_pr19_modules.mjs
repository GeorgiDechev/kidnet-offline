/**
 * Unit & integration tests for Offline KidNet PR #19:
 * - Stylus Priority & Palm Rejection (`js/core/pointer_guard.js`):
 *   * Single active pointer lock preventing multi-touch chords across canvas.
 *   * Pen-overrides-touch during active stroke, hover, and 700ms post-stroke cooldown.
 *   * Large-contact palm rejection (`width >= 40` or `height >= 40` CSS px on touch).
 *   * Normal finger drawing allowed when no stylus is active and after cooldown expires.
 * - Creative Studio Upgrades (`js/modules/create.js`):
 *   * Magic Rainbow Brush (`#btn-rainbow`) HSL hue progression (`hsl(hue, 90%, 55%)`)
 *     and mutual exclusion with solid color swatches, Eraser, and Stamps.
 *   * 3 visual concentric-dot brush size buttons (`>= 48x48px`) and fail-closed size bounds.
 *   * 15-step Undo stack cap, LIFO restore order, and empty-stack safety.
 * - Connect-the-Dots Palette Consistency (`js/modules/connect_dots.js`):
 *   * Migrated `.dots-color-bar` to shared `TRACING_COLOR_PALETTE` from `js/core/palette.js`.
 * - i18n BG/EN Parity, CSS invariants (`touch-action: none`, `>= 48px` targets),
 *   Service Worker `v20` precache parity + Range 206, and untouched 772 MP3 / 123 WebP media.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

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
  DEFAULT_PEN_COOLDOWN_MS,
  DEFAULT_PALM_CONTACT_PX,
  isLargePalmContact,
  createPointerGuard,
} = await import('../js/core/pointer_guard.js');

const {
  MAX_UNDO_STEPS,
  RAINBOW_HUE_DEGREES_PER_PX,
  SKETCH_BRUSH_SIZES,
  DEFAULT_SKETCH_BRUSH_HEX,
  advanceRainbowHue,
  formatRainbowColor,
  resolveSafeBrushSizePx,
  resolveSketchStrokeColor,
  createUndoStack,
  createSketchToolState,
  selectSketchColor,
  toggleRainbowTool,
  toggleEraserTool,
  selectBrushSize,
  toggleStampTool,
} = await import('../js/modules/create.js');

const { CONNECT_DOTS_PALETTE } = await import('../js/modules/connect_dots.js');
const { TRACING_COLOR_PALETTE, TRACING_PALETTE_HEXES } = await import('../js/core/palette.js');

const bgDict = (await import('../js/i18n/bg.js')).default;
const enDict = (await import('../js/i18n/en.js')).default;

/* ---------- 1. Pointer Guard: Single Lock, Stylus Priority & Palm Rejection ---------- */

test('pointer_guard enforces single active pointer lock and blocks non-primary mouse buttons', () => {
  let clockMs = 1000;
  const guard = createPointerGuard({ now: () => clockMs });

  // Secondary mouse button rejected
  assert.equal(guard.handlePointerDown({ pointerId: 1, pointerType: 'mouse', button: 2 }), false);

  // Normal finger pointer #10 acquires lock
  assert.equal(
    guard.handlePointerDown({ pointerId: 10, pointerType: 'touch', width: 12, height: 14 }),
    true,
  );
  assert.equal(guard.handlePointerMove({ pointerId: 10, pointerType: 'touch' }), true);

  // Second accidental finger #11 is rejected while #10 is active (no stray chords)
  assert.equal(
    guard.handlePointerDown({ pointerId: 11, pointerType: 'touch', width: 12, height: 12 }),
    false,
  );
  assert.equal(guard.handlePointerMove({ pointerId: 11, pointerType: 'touch' }), false);

  // Lifting #11 does not drop #10's lock
  assert.equal(guard.handlePointerUp({ pointerId: 11, pointerType: 'touch' }), false);
  assert.equal(guard.handlePointerMove({ pointerId: 10, pointerType: 'touch' }), true);

  // Lifting #10 releases lock cleanly
  assert.equal(guard.handlePointerUp({ pointerId: 10, pointerType: 'touch' }), true);
  assert.equal(guard.getState().activePointerId, null);

  // Finger #11 can draw cleanly afterward
  assert.equal(
    guard.handlePointerDown({ pointerId: 11, pointerType: 'touch', width: 10, height: 10 }),
    true,
  );
});

test('pointer_guard enforces pen-overrides-touch during stroke, hover, and 700ms cooldown window', () => {
  assert.equal(DEFAULT_PEN_COOLDOWN_MS, 700);
  let clockMs = 5000;
  const guard = createPointerGuard({ now: () => clockMs });

  // 1. Stylus hover triggers priority window before touching glass
  assert.equal(guard.notePenActivity({ pointerId: 1, pointerType: 'pen' }), true);
  assert.equal(guard.isPenPriorityActive(), true);
  assert.equal(
    guard.handlePointerDown({ pointerId: 2, pointerType: 'touch', width: 14, height: 14 }),
    false,
  );

  // 2. Pen starts stroke -> touch events ignored throughout stroke
  clockMs += 100;
  assert.equal(guard.handlePointerDown({ pointerId: 1, pointerType: 'pen', pressure: 0.6 }), true);
  assert.equal(
    guard.handlePointerDown({ pointerId: 3, pointerType: 'touch', width: 12, height: 12 }),
    false,
  );
  clockMs += 200;
  assert.equal(guard.handlePointerMove({ pointerId: 1, pointerType: 'pen' }), true);
  assert.equal(guard.handlePointerMove({ pointerId: 3, pointerType: 'touch' }), false);

  // 3. Pen lifts -> 700ms cooldown begins
  clockMs += 50;
  assert.equal(guard.handlePointerUp({ pointerId: 1, pointerType: 'pen' }), true);

  // 699ms after pen up: resting palm / touch is still ignored
  clockMs += 699;
  assert.equal(guard.isPenPriorityActive(), true);
  assert.equal(
    guard.handlePointerDown({ pointerId: 4, pointerType: 'touch', width: 12, height: 12 }),
    false,
  );

  // 700ms after pen up: normal finger drawing works again!
  clockMs += 1;
  assert.equal(guard.isPenPriorityActive(), false);
  assert.equal(
    guard.handlePointerDown({ pointerId: 5, pointerType: 'touch', width: 12, height: 12 }),
    true,
  );
  assert.equal(guard.handlePointerMove({ pointerId: 5, pointerType: 'touch' }), true);

  // 4. Pen pointerdown overrides an already-active touch stroke immediately
  clockMs += 20;
  assert.equal(guard.handlePointerDown({ pointerId: 6, pointerType: 'pen' }), true);
  assert.equal(guard.getState().activePointerId, 6);
  assert.equal(guard.getState().activePointerType, 'pen');
  assert.equal(guard.handlePointerMove({ pointerId: 5, pointerType: 'touch' }), false);
  assert.equal(guard.handlePointerMove({ pointerId: 6, pointerType: 'pen' }), true);
});

test('pointer_guard rejects large-contact palm touch (>= 40px) while allowing normal fingers and pens', () => {
  assert.equal(DEFAULT_PALM_CONTACT_PX, 40);

  // Pure helper assertions
  assert.equal(isLargePalmContact({ pointerType: 'touch', width: 40, height: 18 }), true);
  assert.equal(isLargePalmContact({ pointerType: 'touch', width: 18, height: 48 }), true);
  assert.equal(isLargePalmContact({ pointerType: 'touch', width: 39.9, height: 39.9 }), false);
  assert.equal(isLargePalmContact({ pointerType: 'touch', width: 0, height: 0 }), false);
  assert.equal(isLargePalmContact({ pointerType: 'pen', width: 50, height: 50 }), false);
  assert.equal(isLargePalmContact({ pointerType: 'mouse', width: 60, height: 60 }), false);

  let clockMs = 10000;
  const guard = createPointerGuard({ now: () => clockMs });

  // Palm rests before pen even hovers -> rejected
  assert.equal(
    guard.handlePointerDown({ pointerId: 20, pointerType: 'touch', width: 52, height: 44 }),
    false,
  );
  assert.equal(guard.getState().activePointerId, null);

  // Normal child finger (width 16, height 16) -> accepted cleanly
  assert.equal(
    guard.handlePointerDown({ pointerId: 21, pointerType: 'touch', width: 16, height: 16 }),
    true,
  );
  assert.equal(guard.handlePointerUp({ pointerId: 21, pointerType: 'touch' }), true);

  // Touch with zero contact dimensions (browsers that do not report contact geometry) -> allowed
  assert.equal(
    guard.handlePointerDown({ pointerId: 22, pointerType: 'touch', width: 0, height: 0 }),
    true,
  );
});

/* ---------- 2. Rainbow Brush, Brush Size Bounds & Mutual Exclusion ---------- */

test('Magic Rainbow Brush advances HSL hue smoothly along distance and respects mutual exclusion', () => {
  assert.ok(RAINBOW_HUE_DEGREES_PER_PX > 0);
  assert.equal(formatRainbowColor(0), 'hsl(0, 90%, 55%)');
  assert.equal(formatRainbowColor(180), 'hsl(180, 90%, 55%)');
  assert.equal(formatRainbowColor(360), 'hsl(0, 90%, 55%)');
  assert.equal(formatRainbowColor(-30), 'hsl(330, 90%, 55%)');

  // Hue advances proportionally along stroke distance and wraps modulo 360
  const h1 = advanceRainbowHue(0, 100, 0.5);
  assert.equal(h1, 50);
  const h2 = advanceRainbowHue(350, 40, 0.5);
  assert.equal(h2, 10);
  // Safe fail-closed on negative or NaN distance
  assert.equal(advanceRainbowHue(45, -20), 45);
  assert.equal(advanceRainbowHue(45, Number.NaN), 45);

  // Effective stroke color resolution
  assert.equal(resolveSketchStrokeColor('rainbow', '#1565C0', 120), 'hsl(120, 90%, 55%)');
  assert.equal(resolveSketchStrokeColor('eraser', '#E53935', 120), '#FFFFFF');
  assert.equal(resolveSketchStrokeColor('brush', '#E53935', 120), '#E53935');
  assert.equal(resolveSketchStrokeColor('brush', 'invalid', 120), DEFAULT_SKETCH_BRUSH_HEX);

  // Mutual exclusion between Rainbow, solid swatches, Eraser, and Stamps
  let state = createSketchToolState();
  assert.equal(state.toolMode, 'brush');

  // Activate Rainbow
  state = toggleRainbowTool(state);
  assert.equal(state.toolMode, 'rainbow');

  // Clicking a regular color swatch cleanly exits Rainbow mode without losing chosen hex
  state = selectSketchColor(state, '#E53935');
  assert.equal(state.toolMode, 'brush');
  assert.equal(state.brushColor, '#E53935');

  // Activate Rainbow again, then click Eraser -> Eraser deactivates Rainbow
  state = toggleRainbowTool(state);
  assert.equal(state.toolMode, 'rainbow');
  state = toggleEraserTool(state);
  assert.equal(state.toolMode, 'eraser');

  // Click Rainbow while Eraser active -> Rainbow activates & Eraser deactivates
  state = toggleRainbowTool(state);
  assert.equal(state.toolMode, 'rainbow');

  // Click Stamp while Rainbow active -> Stamp activates & Rainbow deactivates
  state = toggleStampTool(state, 'rocket');
  assert.equal(state.toolMode, 'stamp');
  assert.equal(state.activeStamp, 'rocket');

  // Toggle Rainbow on then off -> returns cleanly to 'brush'
  state = toggleRainbowTool(state);
  assert.equal(state.toolMode, 'rainbow');
  state = toggleRainbowTool(state);
  assert.equal(state.toolMode, 'brush');
});

test('Brush sizes enforce 3 bounded sizes and 15-step Undo stack enforces cap and empty-stack safety', () => {
  assert.equal(SKETCH_BRUSH_SIZES.length, 3);
  assert.deepEqual(
    SKETCH_BRUSH_SIZES.map((s) => s.id),
    ['s', 'm', 'l'],
  );
  assert.ok(SKETCH_BRUSH_SIZES[0].px < SKETCH_BRUSH_SIZES[1].px);
  assert.ok(SKETCH_BRUSH_SIZES[1].px < SKETCH_BRUSH_SIZES[2].px);
  assert.ok(SKETCH_BRUSH_SIZES[0].iconRadius < SKETCH_BRUSH_SIZES[1].iconRadius);
  assert.ok(SKETCH_BRUSH_SIZES[1].iconRadius < SKETCH_BRUSH_SIZES[2].iconRadius);

  // Fail-closed brush size resolution
  for (const s of SKETCH_BRUSH_SIZES) {
    assert.equal(resolveSafeBrushSizePx(s.px), s.px);
  }
  assert.equal(resolveSafeBrushSizePx(-5), SKETCH_BRUSH_SIZES[1].px);
  assert.equal(resolveSafeBrushSizePx(999), SKETCH_BRUSH_SIZES[1].px);
  assert.equal(resolveSafeBrushSizePx('bad'), SKETCH_BRUSH_SIZES[1].px);

  let state = createSketchToolState();
  state = selectBrushSize(state, SKETCH_BRUSH_SIZES[2].px);
  assert.equal(state.brushSizePx, SKETCH_BRUSH_SIZES[2].px);
  state = selectBrushSize(state, 'not-a-size');
  assert.equal(state.brushSizePx, SKETCH_BRUSH_SIZES[1].px);

  // 15-step Undo stack cap & empty safety
  assert.equal(MAX_UNDO_STEPS, 15);
  const stack = createUndoStack(MAX_UNDO_STEPS);
  assert.equal(stack.canUndo(), false);
  assert.equal(stack.size(), 0);
  assert.equal(stack.pop(), null); // Empty stack safety

  // Ignores null/undefined
  stack.push(null);
  stack.push(undefined);
  assert.equal(stack.size(), 0);

  // Push 20 snapshots -> only latest 15 (#6..#20) remain
  for (let i = 1; i <= 20; i += 1) {
    stack.push({ step: i });
  }
  assert.equal(stack.size(), 15);
  assert.equal(stack.canUndo(), true);

  // Pop in strict LIFO order from 20 down to 6
  const popped = [];
  while (stack.canUndo()) {
    popped.push(stack.pop().step);
  }
  assert.deepEqual(
    popped,
    [20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6],
  );
  assert.equal(stack.size(), 0);
  assert.equal(stack.canUndo(), false);
  assert.equal(stack.pop(), null);
});

/* ---------- 3. Connect-the-Dots Palette Consistency ---------- */

test('connect_dots.js consumes canonical high-contrast TRACING_COLOR_PALETTE from palette.js', () => {
  assert.equal(CONNECT_DOTS_PALETTE.length, TRACING_COLOR_PALETTE.length);
  assert.equal(CONNECT_DOTS_PALETTE.length, 13);
  assert.deepEqual(CONNECT_DOTS_PALETTE, TRACING_PALETTE_HEXES);
  assert.equal(CONNECT_DOTS_PALETTE.includes('#FFFFFF'), false);
  assert.equal(CONNECT_DOTS_PALETTE.includes('#FDD835'), false);
  assert.equal(CONNECT_DOTS_PALETTE.includes('#FFCC99'), false);

  const dotsSrc = fs.readFileSync(path.join(REPO_ROOT, 'js', 'modules', 'connect_dots.js'), 'utf-8');
  assert.match(dotsSrc, /from '\.\.\/core\/palette\.js'/);
  assert.match(dotsSrc, /renderPaletteSwatchesHtml\(\s*TRACING_COLOR_PALETTE/);
  assert.match(dotsSrc, /syncPaletteSwatchSelection\(/);
  assert.match(dotsSrc, /createPointerGuard\(\)/);
});

/* ---------- 4. i18n Parity, CSS & Service Worker v20 Verification ---------- */

test('BG/EN i18n parity for all PR #19 Creative Studio labels across JSON and JS mirrors', () => {
  const bgJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'bg.json'), 'utf-8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'js', 'i18n', 'en.json'), 'utf-8'));

  const newCreateKeys = [
    'brushSizesGroup',
    'brushSizeSmall',
    'brushSizeMedium',
    'brushSizeLarge',
    'rainbowBrush',
    'undoLabel',
  ];

  for (const key of newCreateKeys) {
    assert.equal(typeof bgJson.create[key], 'string', `Missing bg.json create.${key}`);
    assert.ok(bgJson.create[key].trim().length > 0, `Empty bg.json create.${key}`);
    assert.equal(typeof enJson.create[key], 'string', `Missing en.json create.${key}`);
    assert.ok(enJson.create[key].trim().length > 0, `Empty en.json create.${key}`);
    assert.equal(bgDict.create[key], bgJson.create[key], `bg.js mismatch for create.${key}`);
    assert.equal(enDict.create[key], enJson.create[key], `en.js mismatch for create.${key}`);
  }
});

test('Canvas touch-action, >=48px studio buttons, SW v20 precache parity, Range 206 & untouched media', () => {
  const cssText = fs.readFileSync(path.join(REPO_ROOT, 'css', 'styles.css'), 'utf-8');
  assert.match(cssText, /\.sketch-canvas\s*\{[\s\S]*?touch-action:\s*none;/);
  assert.match(cssText, /\.tracing-canvas\s*\{[\s\S]*?touch-action:\s*none;/);
  assert.match(cssText, /\.connect-dots-canvas\s*\{[\s\S]*?touch-action:\s*none;/);
  assert.match(cssText, /\.rainbow-btn\s*\{[\s\S]*?min-width:\s*48px;[\s\S]*?min-height:\s*48px;/);
  assert.match(cssText, /\.size-btn\.size-icon-btn\s*\{[\s\S]*?min-width:\s*48px;[\s\S]*?min-height:\s*48px;/);
  assert.match(cssText, /\.undo-btn\.is-disabled,\s*\.undo-btn:disabled\s*\{/);
  assert.match(cssText, /\.dots-color-swatches\s*\{[\s\S]*?flex-wrap:\s*wrap;/);

  const createSrc = fs.readFileSync(path.join(REPO_ROOT, 'js', 'modules', 'create.js'), 'utf-8');
  assert.match(createSrc, /id="btn-rainbow"/);
  assert.match(createSrc, /createPointerGuard\(\)/);
  assert.match(createSrc, /aria-disabled/);

  const tracingSrc = fs.readFileSync(path.join(REPO_ROOT, 'js', 'modules', 'tracing.js'), 'utf-8');
  assert.match(tracingSrc, /createPointerGuard\(\)/);

  // Service Worker v20+ precache parity & Range 206 preservation
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf-8');
  const cacheMatch = swText.match(/const CACHE_NAME = 'kidnet-offline-v(\d+)';/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 20, 'Expected SW cache version >= v20');
  assert.match(swText, /importScripts\('\.\/js\/core\/sw_range\.js'\);/);
  assert.match(swText, /buildRangeResponse/);

  const arrayMatch = swText.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'Could not locate PRECACHE_ASSETS in sw.js');
  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(
    entries.includes('./js/core/pointer_guard.js'),
    'Missing ./js/core/pointer_guard.js in sw.js PRECACHE_ASSETS',
  );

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

  // Audio pack includes all 772 baseline clips (plus any incremental PR #20+ clips) and 123 WebP photos
  const audioManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'audio', 'manifest.json'), 'utf-8'),
  );
  const bgClips = Object.keys(audioManifest.clips.bg).length;
  const enClips = Object.keys(audioManifest.clips.en).length;
  assert.ok(bgClips + enClips >= 772, `Expected >= 772 MP3 clips, got ${bgClips + enClips}`);

  const photoManifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'assets', 'photos', 'manifest.json'), 'utf-8'),
  );
  assert.equal(Object.keys(photoManifest.photos).length, 123);
});
