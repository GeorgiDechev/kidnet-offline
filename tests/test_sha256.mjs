/**
 * Unit tests for Offline KidNet's pure-JS FIPS 180-4 SHA-256 implementation
 * (`js/core/sha256.js`) and transparent LAN HTTP fallback in `js/core/state.js`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { sha256Hex, sha256Bytes } from '../js/core/sha256.js';
import { sha256Hex as stateSha256Hex } from '../js/core/state.js';

/** Official NIST FIPS 180-4 / CAVP SHA-256 test vectors. */
const FIPS_180_4_VECTORS = [
  {
    label: 'empty string',
    input: '',
    expected: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  },
  {
    label: 'short message "abc"',
    input: 'abc',
    expected: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  },
  {
    label: '448-bit two-block message',
    input: 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
    expected: '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
  },
  {
    label: '896-bit multi-block message',
    input:
      'abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu',
    expected: 'cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1',
  },
  {
    label: '1,000,000 repetitions of "a"',
    input: 'a'.repeat(1_000_000),
    expected: 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
  },
];

test('pure-JS sha256Hex matches all NIST FIPS 180-4 test vectors', () => {
  for (const vec of FIPS_180_4_VECTORS) {
    assert.equal(sha256Hex(vec.input), vec.expected, `Mismatch for ${vec.label}`);
  }
});

test('pure-JS sha256Bytes returns 32 bytes matching Node crypto across boundary lengths and UTF-8', () => {
  const boundaryInputs = [
    '',
    'Здравей, Космос!',
    'x'.repeat(55),
    'x'.repeat(56),
    'x'.repeat(63),
    'x'.repeat(64),
    'x'.repeat(65),
    'x'.repeat(119),
    'x'.repeat(120),
    'x'.repeat(128),
  ];

  for (const sample of boundaryInputs) {
    const expectedHex = crypto.createHash('sha256').update(sample, 'utf8').digest('hex');
    const actualBytes = sha256Bytes(sample);
    assert.equal(actualBytes.length, 32);
    assert.equal(sha256Hex(sample), expectedHex);
    assert.equal(sha256Hex(new TextEncoder().encode(sample)), expectedHex);
  }
});

test('sha256Hex rejects invalid input types fail-closed', () => {
  assert.throws(() => sha256Hex(null), TypeError);
  assert.throws(() => sha256Hex(1234), TypeError);
  assert.throws(() => sha256Hex({}), TypeError);
});

test('salted PIN hashing produces identical hex with crypto.subtle and LAN HTTP pure-JS fallback', async () => {
  const saltedSamples = [
    '0123456789abcdef0123456789abcdef:1234',
    'deadbeefcafebabe0011223344556677:9087',
    'ffffffffffffffffffffffffffffffff:0000',
  ];

  const originalCryptoDesc = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

  for (const saltedInput of saltedSamples) {
    const nodeHex = crypto.createHash('sha256').update(saltedInput, 'utf8').digest('hex');
    const pureJsHex = sha256Hex(saltedInput);

    // 1. With crypto.subtle available (Secure Context / localhost)
    const subtleStateHex = await stateSha256Hex(saltedInput);
    assert.equal(subtleStateHex, nodeHex);
    assert.equal(pureJsHex, nodeHex);

    // 2. Without crypto.subtle (plain LAN HTTP http://192.168.x.x:8765)
    Object.defineProperty(globalThis, 'crypto', {
      value: {
        getRandomValues: (arr) => crypto.webcrypto.getRandomValues(arr),
      },
      configurable: true,
      writable: true,
    });

    try {
      const fallbackStateHex = await stateSha256Hex(saltedInput);
      assert.equal(
        fallbackStateHex,
        subtleStateHex,
        `LAN HTTP fallback digest diverged for ${saltedInput}`,
      );
    } finally {
      if (originalCryptoDesc) {
        Object.defineProperty(globalThis, 'crypto', originalCryptoDesc);
      }
    }
  }
});
