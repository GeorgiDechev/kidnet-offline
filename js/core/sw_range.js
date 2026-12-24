/**
 * Offline KidNet — Service Worker HTTP Range Parsing & 206 Slicing Helper.
 *
 * Mobile browsers (especially Android Chrome and Safari) routinely issue
 * `Range: bytes=0-...` requests when playing `<audio>` elements. Cache Storage
 * stores full `200 OK` MP3 payloads, so this helper parses single-range `bytes`
 * headers and slices cached `ArrayBuffer` payloads into valid `206 Partial
 * Content` responses for reliable 100% offline audio playback.
 *
 * Authored as a universal classic script (zero external imports) so it can be
 * loaded both inside `sw.js` via `importScripts('./js/core/sw_range.js')` and
 * directly in Node.js unit tests (`tests/test_sw_range.mjs`).
 */

(function attachKidNetSwRange(globalScope) {
  'use strict';

  const SINGLE_BYTES_RANGE_RE = /^bytes=(\d*)-(\d*)$/i;

  /**
   * Parse an HTTP `Range` header against a known byte length.
   *
   * Supported valid single-range forms (RFC 9110 §14.1.2):
   * - `bytes=0-1023` (bounded; end is clamped to `totalLength - 1`)
   * - `bytes=500-`   (open-ended to EOF)
   * - `bytes=-500`   (suffix range: last N bytes)
   *
   * Invalid or multi-range headers fall back cleanly with `{ valid: false, status: 200 }`.
   * Out-of-bounds satisfiability failures return `{ valid: false, status: 416 }`.
   *
   * @param {string | null | undefined} rangeHeader
   * @param {number} totalLength
   * @returns {
   *   | { valid: true, start: number, end: number, totalLength: number }
   *   | { valid: false, status: 200 | 416, reason: string }
   * }
   */
  function parseByteRange(rangeHeader, totalLength) {
    if (!Number.isInteger(totalLength) || totalLength < 0) {
      return { valid: false, status: 200, reason: 'invalid-total-length' };
    }
    if (typeof rangeHeader !== 'string') {
      return { valid: false, status: 200, reason: 'missing-header' };
    }

    const trimmed = rangeHeader.trim();
    const match = SINGLE_BYTES_RANGE_RE.exec(trimmed);
    if (!match) {
      return { valid: false, status: 200, reason: 'invalid-syntax' };
    }

    const startStr = match[1];
    const endStr = match[2];
    if (startStr === '' && endStr === '') {
      return { valid: false, status: 200, reason: 'empty-bounds' };
    }
    if (totalLength === 0) {
      return { valid: false, status: 416, reason: 'empty-payload' };
    }

    let start;
    let end;

    if (startStr === '') {
      // Suffix byte range: `bytes=-N` returns the last N bytes.
      const suffixLength = Number(endStr);
      if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
        return { valid: false, status: 416, reason: 'unsatisfiable-suffix' };
      }
      start = Math.max(0, totalLength - suffixLength);
      end = totalLength - 1;
    } else if (endStr === '') {
      // Open-ended byte range: `bytes=start-` returns from `start` through EOF.
      start = Number(startStr);
      if (!Number.isSafeInteger(start) || start < 0) {
        return { valid: false, status: 200, reason: 'invalid-start' };
      }
      if (start >= totalLength) {
        return { valid: false, status: 416, reason: 'start-out-of-range' };
      }
      end = totalLength - 1;
    } else {
      // Explicit bounded range: `bytes=start-end`.
      start = Number(startStr);
      const requestedEnd = Number(endStr);
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(requestedEnd) ||
        start < 0 ||
        requestedEnd < 0 ||
        start > requestedEnd
      ) {
        return { valid: false, status: 200, reason: 'inverted-or-invalid-bounds' };
      }
      if (start >= totalLength) {
        return { valid: false, status: 416, reason: 'start-out-of-range' };
      }
      end = Math.min(requestedEnd, totalLength - 1);
    }

    return {
      valid: true,
      start,
      end,
      totalLength,
    };
  }

  /**
   * Build a `206 Partial Content` (or clean `200`/`416` fallback) Response from
   * a cached full `200 OK` Response and an incoming `Range` header.
   *
   * @param {Response} cachedResponse
   * @param {string | null | undefined} rangeHeader
   * @returns {Promise<Response>}
   */
  async function buildRangeResponse(cachedResponse, rangeHeader) {
    const buffer = await cachedResponse.arrayBuffer();
    const totalLength = buffer.byteLength;
    const contentType =
      (cachedResponse.headers && cachedResponse.headers.get('Content-Type')) || 'audio/mpeg';

    const parsed = parseByteRange(rangeHeader, totalLength);

    if (parsed.valid) {
      const sliced = buffer.slice(parsed.start, parsed.end + 1);
      const headers = new Headers();
      headers.set('Content-Type', contentType);
      headers.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${parsed.totalLength}`);
      headers.set('Content-Length', String(sliced.byteLength));
      headers.set('Accept-Ranges', 'bytes');
      return new Response(sliced, {
        status: 206,
        statusText: 'Partial Content',
        headers,
      });
    }

    if (parsed.status === 416) {
      const headers = new Headers();
      headers.set('Content-Range', `bytes */${totalLength}`);
      headers.set('Accept-Ranges', 'bytes');
      return new Response(null, {
        status: 416,
        statusText: 'Range Not Satisfiable',
        headers,
      });
    }

    // Invalid or unsupported Range syntax: fail gracefully with the full 200 OK payload.
    const fallbackHeaders = new Headers();
    fallbackHeaders.set('Content-Type', contentType);
    fallbackHeaders.set('Content-Length', String(totalLength));
    fallbackHeaders.set('Accept-Ranges', 'bytes');
    return new Response(buffer, {
      status: 200,
      statusText: 'OK',
      headers: fallbackHeaders,
    });
  }

  const api = {
    parseByteRange,
    buildRangeResponse,
  };

  globalScope.KidNetSwRange = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof self !== 'undefined' ? self : globalThis);
