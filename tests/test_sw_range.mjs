/**
 * Automated Node unit tests for Service Worker HTTP `Range` parsing & slicing
 * (`js/core/sw_range.js`).
 *
 * Ensures cached full `200 OK` MP3 responses produce RFC-compliant `206 Partial
 * Content` slices for Android Chrome / mobile HTML5 `<audio>` seeking and
 * playback, and fall back gracefully on invalid or out-of-bounds Range headers.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import swRange from '../js/core/sw_range.js';

const { parseByteRange, buildRangeResponse } = swRange;

/** Create a deterministic 4096-byte test payload where byte[i] = i % 251. */
function createSampleAudioPayload(length = 4096) {
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) {
    bytes[i] = i % 251;
  }
  return bytes;
}

test('parseByteRange handles bounded, open-ended, suffix, and clamped ranges', () => {
  assert.deepEqual(parseByteRange('bytes=0-1023', 4096), {
    valid: true,
    start: 0,
    end: 1023,
    totalLength: 4096,
  });

  assert.deepEqual(parseByteRange('bytes=500-', 4096), {
    valid: true,
    start: 500,
    end: 4095,
    totalLength: 4096,
  });

  // End beyond EOF clamps cleanly to totalLength - 1 (RFC 9110 §14.1.2).
  assert.deepEqual(parseByteRange('bytes=3500-99999', 4096), {
    valid: true,
    start: 3500,
    end: 4095,
    totalLength: 4096,
  });

  // Suffix range: last 256 bytes.
  assert.deepEqual(parseByteRange('bytes=-256', 4096), {
    valid: true,
    start: 3840,
    end: 4095,
    totalLength: 4096,
  });

  // Suffix larger than payload clamps start to 0.
  assert.deepEqual(parseByteRange('bytes=-9999', 4096), {
    valid: true,
    start: 0,
    end: 4095,
    totalLength: 4096,
  });
});

test('parseByteRange rejects invalid syntax (200 fallback) and out-of-bounds ranges (416)', () => {
  for (const invalidHeader of [
    '',
    null,
    undefined,
    'bytes=-',
    'bytes=abc-def',
    'items=0-100',
    'bytes=500-200',
    'bytes=0-10, 20-30',
  ]) {
    const parsed = parseByteRange(invalidHeader, 4096);
    assert.equal(parsed.valid, false, `Expected invalid for ${String(invalidHeader)}`);
    assert.equal(parsed.status, 200, `Expected 200 fallback for ${String(invalidHeader)}`);
  }

  for (const oobHeader of ['bytes=4096-', 'bytes=5000-6000', 'bytes=-0']) {
    const parsed = parseByteRange(oobHeader, 4096);
    assert.equal(parsed.valid, false, `Expected unsatisfiable for ${oobHeader}`);
    assert.equal(parsed.status, 416, `Expected 416 for ${oobHeader}`);
  }
});

test('buildRangeResponse returns exact 206 Partial Content slice for bytes=0-1023', async () => {
  const payload = createSampleAudioPayload(4096);
  const cached = new Response(payload, {
    status: 200,
    headers: { 'Content-Type': 'audio/mpeg' },
  });

  const resp = await buildRangeResponse(cached, 'bytes=0-1023');
  assert.equal(resp.status, 206);
  assert.equal(resp.headers.get('Content-Type'), 'audio/mpeg');
  assert.equal(resp.headers.get('Content-Range'), 'bytes 0-1023/4096');
  assert.equal(resp.headers.get('Content-Length'), '1024');
  assert.equal(resp.headers.get('Accept-Ranges'), 'bytes');

  const body = new Uint8Array(await resp.arrayBuffer());
  assert.equal(body.byteLength, 1024);
  assert.deepEqual(body, payload.slice(0, 1024));
});

test('buildRangeResponse returns exact 206 Partial Content slice for open-ended bytes=500-', async () => {
  const payload = createSampleAudioPayload(4096);
  const cached = new Response(payload, {
    status: 200,
    headers: { 'Content-Type': 'audio/mpeg' },
  });

  const resp = await buildRangeResponse(cached, 'bytes=500-');
  assert.equal(resp.status, 206);
  assert.equal(resp.headers.get('Content-Range'), 'bytes 500-4095/4096');
  assert.equal(resp.headers.get('Content-Length'), '3596');

  const body = new Uint8Array(await resp.arrayBuffer());
  assert.equal(body.byteLength, 3596);
  assert.deepEqual(body, payload.slice(500));
});

test('buildRangeResponse falls back cleanly to 200 OK on invalid Range and 416 on out-of-bounds', async () => {
  const payload = createSampleAudioPayload(2048);

  const cachedForInvalid = new Response(payload, {
    status: 200,
    headers: { 'Content-Type': 'audio/mpeg' },
  });
  const fallbackResp = await buildRangeResponse(cachedForInvalid, 'bytes=not-a-range');
  assert.equal(fallbackResp.status, 200);
  assert.equal(fallbackResp.headers.get('Content-Type'), 'audio/mpeg');
  assert.equal(fallbackResp.headers.get('Content-Length'), '2048');
  assert.equal(fallbackResp.headers.get('Accept-Ranges'), 'bytes');
  const fullBody = new Uint8Array(await fallbackResp.arrayBuffer());
  assert.deepEqual(fullBody, payload);

  const cachedForOob = new Response(payload, {
    status: 200,
    headers: { 'Content-Type': 'audio/mpeg' },
  });
  const oobResp = await buildRangeResponse(cachedForOob, 'bytes=4096-');
  assert.equal(oobResp.status, 416);
  assert.equal(oobResp.headers.get('Content-Range'), 'bytes */2048');
  assert.equal(oobResp.headers.get('Accept-Ranges'), 'bytes');
});
