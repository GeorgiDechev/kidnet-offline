/**
 * Unit tests for Offline KidNet fail-closed state persistence, daily dateKey
 * rollover, reload-safe screen-time lock, and 5-failed-PIN 30s lockout.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const STORAGE_KEY = 'kidnet_state_v1';

/** Minimal spec-compliant in-memory localStorage mock for Node tests. */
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
  getLocalDateKey,
  initState,
  getState,
  tickActiveSecond,
  setDailyLimit,
  startBreakNow,
  verifyPin,
  changePin,
  getLockoutRemainingMs,
} = await import('../js/core/state.js');

test('fail-closed recovery resets corrupted JSON and tampered schemas to safe defaults', async () => {
  const invalidPayloads = [
    '{not-valid-json',
    'null',
    '[]',
    JSON.stringify({ schemaVersion: 999 }),
    JSON.stringify({
      schemaVersion: 1,
      dateKey: 'not-a-date',
      dailyLimitSec: 1800,
      usedSec: 0,
      isLocked: false,
      enabledModules: { explore: true, learn: true, play: true, create: true },
      lang: 'bg',
      soundEnabled: true,
      ttsEnabled: true,
      pin: {
        saltHex: 'a'.repeat(32),
        hashHex: 'b'.repeat(64),
        isDefaultPin: true,
        failedAttempts: 0,
        lockoutUntilMs: 0,
      },
    }),
    JSON.stringify({
      schemaVersion: 1,
      dateKey: getLocalDateKey(),
      dailyLimitSec: 1800,
      usedSec: -5,
      isLocked: false,
      enabledModules: { explore: true, learn: true, play: true, create: true },
      lang: 'bg',
      soundEnabled: true,
      ttsEnabled: true,
      pin: {
        saltHex: 'a'.repeat(32),
        hashHex: 'b'.repeat(64),
        isDefaultPin: true,
        failedAttempts: 0,
        lockoutUntilMs: 0,
      },
    }),
    JSON.stringify({
      schemaVersion: 1,
      dateKey: getLocalDateKey(),
      dailyLimitSec: 1800,
      usedSec: 0,
      isLocked: false,
      enabledModules: { explore: true, learn: true, play: true, create: true },
      lang: 'bg',
      soundEnabled: true,
      ttsEnabled: true,
      pin: {
        saltHex: 'short',
        hashHex: 'not-hex',
        isDefaultPin: true,
        failedAttempts: 0,
        lockoutUntilMs: 0,
      },
    }),
  ];

  for (const payload of invalidPayloads) {
    globalThis.localStorage.clear();
    globalThis.localStorage.setItem(STORAGE_KEY, payload);

    const state = await initState();
    assert.equal(state.schemaVersion, 1);
    assert.equal(state.dateKey, getLocalDateKey());
    assert.equal(state.usedSec, 0);
    assert.equal(state.isLocked, false);
    assert.equal(state.lang, 'bg');
    assert.equal(state.pin.isDefaultPin, true);

    // Ensure plaintext default PIN is never persisted in localStorage.
    const persistedRaw = globalThis.localStorage.getItem(STORAGE_KEY);
    assert.ok(persistedRaw && !persistedRaw.includes('"1234"'));
  }
});

test('usedSec and isLocked persist across page reloads and lock on daily limit', async () => {
  globalThis.localStorage.clear();
  await initState();

  setDailyLimit(5);
  assert.equal(tickActiveSecond(), false);
  assert.equal(tickActiveSecond(), false);
  assert.equal(tickActiveSecond(), false);

  // Simulate page reload before limit is reached.
  const reloadedMid = await initState();
  assert.equal(reloadedMid.usedSec, 3);
  assert.equal(reloadedMid.isLocked, false);

  assert.equal(tickActiveSecond(), false); // 4s
  assert.equal(tickActiveSecond(), true); // 5s -> lock triggered!

  // Simulate hard reload after lock.
  const reloadedLocked = await initState();
  assert.equal(reloadedLocked.usedSec, 5);
  assert.equal(reloadedLocked.isLocked, true);

  // Further ticks while locked must not increment usedSec.
  assert.equal(tickActiveSecond(), false);
  assert.equal(getState().usedSec, 5);

  // Caregiver manual break lock also survives reload when usedSec < limit.
  setDailyLimit(1800);
  assert.equal(getState().isLocked, false);
  startBreakNow();
  const reloadedManualBreak = await initState();
  assert.equal(reloadedManualBreak.isLocked, true);
});

test('dateKey rollover resets usedSec and clears isLocked on a new local calendar day', async () => {
  globalThis.localStorage.clear();
  await initState();

  // Seed persisted state with an older calendar date and exhausted timer.
  const stored = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY));
  stored.dateKey = '2000-01-01';
  stored.usedSec = 1800;
  stored.isLocked = true;
  globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));

  const nextDayState = await initState();
  assert.equal(nextDayState.dateKey, getLocalDateKey());
  assert.equal(nextDayState.usedSec, 0);
  assert.equal(nextDayState.isLocked, false);
});

test('5 failed PIN attempts enforce a persisted 30-second lockout across reloads', async () => {
  globalThis.localStorage.clear();
  await initState();

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const res = await verifyPin('9999');
    assert.equal(res.ok, false);
    assert.equal(res.lockedOut, false);
    assert.equal(res.attemptsLeft, 5 - attempt);
  }

  const fifth = await verifyPin('9999');
  assert.equal(fifth.ok, false);
  assert.equal(fifth.lockedOut, true);
  assert.equal(fifth.attemptsLeft, 0);
  assert.ok(fifth.remainingMs > 20_000 && fifth.remainingMs <= 30_000);

  // Simulate full reload during lockout — lockout must persist and reject even the right PIN.
  await initState();
  assert.ok(getLockoutRemainingMs() > 0);
  const blockedCorrect = await verifyPin('1234');
  assert.equal(blockedCorrect.ok, false);
  assert.equal(blockedCorrect.lockedOut, true);

  // Simulate lockout expiration and verify normal unlock resumes cleanly.
  const stored = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY));
  stored.pin.lockoutUntilMs = Date.now() - 1000;
  globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  await initState();

  const unlocked = await verifyPin('1234');
  assert.equal(unlocked.ok, true);
  assert.equal(unlocked.lockedOut, false);
  assert.equal(getState().pin.failedAttempts, 0);
});

test('changePin and verifyPin work seamlessly without crypto.subtle (LAN HTTP mode)', async () => {
  globalThis.localStorage.clear();
  await initState();

  const originalCryptoDesc = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', {
    value: {
      getRandomValues: (arr) => crypto.webcrypto.getRandomValues(arr),
    },
    configurable: true,
    writable: true,
  });

  try {
    const changed = await changePin('4826');
    assert.equal(changed, true);
    assert.equal(getState().pin.isDefaultPin, false);

    // Reload and verify new PIN under non-secure LAN HTTP context.
    await initState();
    const oldCheck = await verifyPin('1234');
    assert.equal(oldCheck.ok, false);
    const newCheck = await verifyPin('4826');
    assert.equal(newCheck.ok, true);
  } finally {
    if (originalCryptoDesc) {
      Object.defineProperty(globalThis, 'crypto', originalCryptoDesc);
    }
  }
});
