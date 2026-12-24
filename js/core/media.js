/**
 * Offline KidNet — Shared Real-Photo + Drawing Toggle & Lightbox Component.
 *
 * Provides a reusable, 100% offline, subpath-safe media layer shared across
 * Animal Kingdom, Space Planetarium / Deep Space, Vehicles & Machines, and
 * Nature Wonders:
 * - Resolves local WebP photo paths safely against `document.baseURI`
 *   (works identically at `/` and under `/kidnet-offline/`).
 * - Defaults to Real Photo mode with a large kid-friendly "Photo / Drawing"
 *   pill toggle persisted in `localStorage`.
 * - Fail-closed `onerror` fallback immediately swaps to the item's crisp inline
 *   SVG illustration so zero broken-image icons can ever appear.
 * - Calm tap-to-zoom lightbox with title, subtle plain-text attribution badge,
 *   speaker button to replay narration, and large close `✕` button.
 *
 * Pure helpers (`resolvePhotoRelPath`, `getMediaMode`, `setMediaMode`) work
 * safely in Node unit tests without a DOM.
 */

import { t } from './i18n.js';
import { playPop } from './audio.js';

const PHOTO_MANIFEST_URL = './assets/photos/manifest.json';
const MEDIA_MODE_STORAGE_KEY = 'kidnet.mediaMode.v1';

let photoManifest = null;
let photoManifestPromise = null;
let inMemoryMediaMode = 'photo';
let activeLightboxCleanup = null;

/**
 * Resolve a relative app asset path safely against `document.baseURI` so the
 * app works identically at root `/` and under any subpath (e.g. `/kidnet-offline/`).
 * @param {string} relPath
 * @returns {string}
 */
function resolveAssetUrl(relPath) {
  if (typeof globalThis.document !== 'undefined' && typeof globalThis.document.baseURI === 'string') {
    try {
      return new URL(relPath, globalThis.document.baseURI).href;
    } catch (error) {
      console.warn('[KidNet Media] Failed to resolve relative asset URL against baseURI:', relPath, error);
    }
  }
  return relPath;
}

/**
 * Validate a local photo relative path (strictly under `assets/photos/*.webp`).
 * @param {unknown} relPath
 * @returns {boolean}
 */
function isSafeLocalPhotoPath(relPath) {
  return (
    typeof relPath === 'string' &&
    relPath.startsWith('assets/photos/') &&
    relPath.endsWith('.webp') &&
    !relPath.includes('..') &&
    !relPath.includes('://')
  );
}

/**
 * Deterministically map a logical `photoKey` (`<category>.<id>`) to its local
 * relative WebP path (`assets/photos/<category>/<id>.webp`).
 * @param {string} photoKey
 * @returns {string | null}
 */
export function resolvePhotoRelPath(photoKey) {
  if (typeof photoKey !== 'string' || !photoKey.includes('.')) {
    return null;
  }
  const manifestEntry =
    photoManifest && photoManifest.photos && photoManifest.photos[photoKey];
  if (manifestEntry && isSafeLocalPhotoPath(manifestEntry.path)) {
    return manifestEntry.path;
  }
  const [category, itemId] = photoKey.split('.');
  if (!category || !itemId || /[^a-z0-9_]/i.test(category) || /[^a-z0-9_]/i.test(itemId)) {
    return null;
  }
  return `assets/photos/${category}/${itemId}.webp`;
}

/**
 * Escape HTML attribute/text characters safely.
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
 * Preload and cache `assets/photos/manifest.json` so attribution credits and
 * verified photo paths are available across encyclopedia views.
 * @returns {Promise<{ version: number, count: number, photos: Record<string, object> } | null>}
 */
export function preloadPhotoManifest() {
  if (photoManifest) {
    return Promise.resolve(photoManifest);
  }
  if (photoManifestPromise) {
    return photoManifestPromise;
  }
  if (typeof globalThis.fetch !== 'function') {
    return Promise.resolve(null);
  }
  photoManifestPromise = globalThis
    .fetch(resolveAssetUrl(PHOTO_MANIFEST_URL), { cache: 'default' })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} while loading ${PHOTO_MANIFEST_URL}`);
      }
      return response.json();
    })
    .then((data) => {
      if (!data || typeof data !== 'object' || typeof data.photos !== 'object' || data.photos === null) {
        throw new Error('Invalid photo manifest schema.');
      }
      photoManifest = data;
      return photoManifest;
    })
    .catch((error) => {
      console.warn('[KidNet Media] Failed to load photo manifest; using direct relative paths:', error);
      photoManifestPromise = null;
      return null;
    });
  return photoManifestPromise;
}

/**
 * Return resolved URL and plain-text attribution credit for a logical `photoKey`.
 * @param {string} photoKey
 * @returns {{ url: string | null, relPath: string | null, credit: string }}
 */
export function getPhotoInfo(photoKey) {
  const relPath = resolvePhotoRelPath(photoKey);
  const url = relPath ? resolveAssetUrl(`./${relPath}`) : null;
  const manifestEntry =
    photoManifest && photoManifest.photos && photoManifest.photos[photoKey];
  const credit =
    manifestEntry && typeof manifestEntry.credit === 'string'
      ? manifestEntry.credit
      : '';
  return { url, relPath, credit };
}

/**
 * Get the current encyclopedia visual mode (`'photo'` default or `'drawing'`).
 * @returns {'photo' | 'drawing'}
 */
export function getMediaMode() {
  if (typeof globalThis.localStorage !== 'undefined') {
    try {
      const stored = globalThis.localStorage.getItem(MEDIA_MODE_STORAGE_KEY);
      if (stored === 'photo' || stored === 'drawing') {
        inMemoryMediaMode = stored;
        return stored;
      }
    } catch (error) {
      console.warn('[KidNet Media] Could not read mediaMode from localStorage:', error);
    }
  }
  return inMemoryMediaMode;
}

/**
 * Persist the encyclopedia visual mode (`'photo'` or `'drawing'`).
 * @param {'photo' | 'drawing'} mode
 * @returns {'photo' | 'drawing'}
 */
export function setMediaMode(mode) {
  const safeMode = mode === 'drawing' ? 'drawing' : 'photo';
  inMemoryMediaMode = safeMode;
  if (typeof globalThis.localStorage !== 'undefined') {
    try {
      globalThis.localStorage.setItem(MEDIA_MODE_STORAGE_KEY, safeMode);
    } catch (error) {
      console.warn('[KidNet Media] Could not persist mediaMode to localStorage:', error);
    }
  }
  return safeMode;
}

/**
 * Render the kid-friendly "Photo / Drawing" pill toggle control.
 * @param {'photo' | 'drawing'} [mode]
 * @returns {string}
 */
export function renderMediaToggleHtml(mode = getMediaMode()) {
  const isPhoto = mode !== 'drawing';
  return `
    <div class="media-mode-toggle" role="group" aria-label="${escapeHtml(t('media.toggleLabel'))}">
      <button
        type="button"
        class="media-mode-btn ${isPhoto ? 'active' : ''}"
        data-media-set="photo"
        aria-pressed="${isPhoto ? 'true' : 'false'}"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M4 7h3l2-2h6l2 2h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>
          <circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2.1"/>
        </svg>
        <span>${escapeHtml(t('media.photo'))}</span>
      </button>
      <button
        type="button"
        class="media-mode-btn ${!isPhoto ? 'active' : ''}"
        data-media-set="drawing"
        aria-pressed="${!isPhoto ? 'true' : 'false'}"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4.5A4.5 4.5 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>
          <circle cx="8.5" cy="9.5" r="1.2" fill="currentColor"/>
          <circle cx="12.5" cy="7.5" r="1.2" fill="currentColor"/>
          <circle cx="16.5" cy="9.5" r="1.2" fill="currentColor"/>
        </svg>
        <span>${escapeHtml(t('media.drawing'))}</span>
      </button>
    </div>
  `;
}

/**
 * Render either a Real Photo (with fail-closed SVG fallback + optional zoom)
 * or the crisp SVG Drawing for an encyclopedia card or hero portrait.
 *
 * @param {{
 *   photoKey: string,
 *   alt: string,
 *   fallbackSvg: string,
 *   mode?: 'photo' | 'drawing',
 *   variant?: 'thumb' | 'hero',
 *   zoomable?: boolean,
 *   title?: string,
 *   className?: string,
 * }} opts
 * @returns {string}
 */
export function renderMediaVisualHtml(opts) {
  const mode = opts.mode || getMediaMode();
  const variant = opts.variant === 'hero' ? 'hero' : 'thumb';
  const extraClass = opts.className ? ` ${opts.className}` : '';
  const safeAlt = escapeHtml(opts.alt || opts.title || '');
  const safeTitle = escapeHtml(opts.title || opts.alt || '');

  if (mode === 'drawing' || !opts.photoKey) {
    return `<span class="kid-media-frame kid-media-${variant} kid-media-drawing${extraClass}">${opts.fallbackSvg}</span>`;
  }

  const info = getPhotoInfo(opts.photoKey);
  if (!info.url) {
    return `<span class="kid-media-frame kid-media-${variant} kid-media-drawing${extraClass}">${opts.fallbackSvg}</span>`;
  }

  const loadingAttr = variant === 'hero' ? 'eager' : 'lazy';
  const zoomAttrs = opts.zoomable
    ? ` data-zoom-photo="${escapeHtml(opts.photoKey)}" data-zoom-title="${safeTitle}" role="button" tabindex="0" aria-label="${escapeHtml(t('media.tapToZoom', { name: opts.title || opts.alt || '' }))}"`
    : '';
  const zoomBadge = opts.zoomable
    ? `<span class="kid-media-zoom-badge" aria-hidden="true">🔍</span>`
    : '';

  return `
    <span class="kid-media-frame kid-media-${variant} kid-media-photo${opts.zoomable ? ' is-zoomable' : ''}${extraClass}"${zoomAttrs}>
      <img
        src="${escapeHtml(info.url)}"
        alt="${safeAlt}"
        class="kid-media-img"
        width="640"
        height="480"
        loading="${loadingAttr}"
        decoding="async"
        data-photo-key="${escapeHtml(opts.photoKey)}"
      />
      <span class="kid-media-fallback" hidden>${opts.fallbackSvg}</span>
      ${zoomBadge}
    </span>
  `;
}

/**
 * Close any currently open photo lightbox overlay cleanly.
 */
export function closePhotoLightbox() {
  if (activeLightboxCleanup) {
    activeLightboxCleanup();
    activeLightboxCleanup = null;
  }
}

/**
 * Open a calm, child-friendly full-card photo zoom lightbox with title, subtle
 * credit badge, big speaker button to replay narration, and huge close `✕` button.
 *
 * @param {{
 *   photoKey: string,
 *   title: string,
 *   fallbackSvg?: string,
 *   onSpeak?: (photoKey: string) => void,
 * }} opts
 * @returns {() => void} Cleanup callback.
 */
export function openPhotoLightbox(opts) {
  closePhotoLightbox();
  if (typeof globalThis.document === 'undefined' || !globalThis.document.body) {
    return () => {};
  }

  const info = getPhotoInfo(opts.photoKey);
  const overlay = document.createElement('div');
  overlay.className = 'photo-lightbox-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', opts.title || t('media.photo'));

  const creditHtml = info.credit
    ? `<span class="photo-lightbox-credit">${escapeHtml(info.credit)}</span>`
    : '';

  overlay.innerHTML = `
    <div class="photo-lightbox-card">
      <div class="photo-lightbox-header">
        <h2 class="photo-lightbox-title">${escapeHtml(opts.title || '')}</h2>
        <button type="button" class="photo-lightbox-close" id="btn-lightbox-close" aria-label="${escapeHtml(t('common.close'))}">
          ✕
        </button>
      </div>
      <div class="photo-lightbox-stage">
        <img
          src="${escapeHtml(info.url || '')}"
          alt="${escapeHtml(opts.title || '')}"
          class="photo-lightbox-img kid-media-img"
          width="640"
          height="480"
          decoding="async"
          data-photo-key="${escapeHtml(opts.photoKey)}"
        />
        <span class="kid-media-fallback photo-lightbox-fallback" hidden>${opts.fallbackSvg || ''}</span>
      </div>
      <div class="photo-lightbox-footer">
        ${creditHtml}
        ${
          typeof opts.onSpeak === 'function'
            ? `<button type="button" id="btn-lightbox-listen" class="pill-btn accent-btn">
                 <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                   <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>
                   <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
                 </svg>
                 <span>${escapeHtml(t('common.listen'))}</span>
               </button>`
            : ''
        }
      </div>
    </div>
  `;

  const img = overlay.querySelector('.kid-media-img');
  const fallback = overlay.querySelector('.kid-media-fallback');
  if (img && fallback) {
    const swapToFallback = () => {
      img.hidden = true;
      fallback.hidden = false;
    };
    img.addEventListener('error', swapToFallback, { once: true });
    if (!info.url) {
      swapToFallback();
    }
  }

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      playPop();
      cleanup();
    }
  };

  const cleanup = () => {
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
    if (activeLightboxCleanup === cleanup) {
      activeLightboxCleanup = null;
    }
  };

  overlay.querySelector('#btn-lightbox-close')?.addEventListener('click', () => {
    playPop();
    cleanup();
  });

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) {
      playPop();
      cleanup();
    }
  });

  overlay.querySelector('#btn-lightbox-listen')?.addEventListener('click', () => {
    if (typeof opts.onSpeak === 'function') {
      opts.onSpeak(opts.photoKey);
    }
  });

  document.addEventListener('keydown', onKeyDown);
  document.body.appendChild(overlay);
  activeLightboxCleanup = cleanup;

  // Refresh credit text asynchronously if manifest finishes loading while open.
  if (!info.credit) {
    void preloadPhotoManifest().then(() => {
      const updated = getPhotoInfo(opts.photoKey);
      if (updated.credit && overlay.isConnected) {
        const footer = overlay.querySelector('.photo-lightbox-footer');
        if (footer && !footer.querySelector('.photo-lightbox-credit')) {
          const span = document.createElement('span');
          span.className = 'photo-lightbox-credit';
          span.textContent = updated.credit;
          footer.prepend(span);
        }
      }
    });
  }

  return cleanup;
}

/**
 * Attach fail-closed image `onerror` fallbacks, Photo/Drawing toggle handlers,
 * and tap-to-zoom lightbox listeners inside `rootEl`.
 *
 * @param {HTMLElement} rootEl
 * @param {{
 *   onModeChange?: (mode: 'photo' | 'drawing') => void,
 *   onSpeak?: (photoKey: string) => void,
 *   getFallbackSvg?: (photoKey: string) => string,
 * }} [options]
 */
export function attachMediaBehaviors(rootEl, options = {}) {
  if (!rootEl) {
    return;
  }

  // 1. Fail-closed image error handling -> instant swap to SVG fallback.
  rootEl.querySelectorAll('.kid-media-img').forEach((img) => {
    const frame = img.closest('.kid-media-frame');
    const fallback = frame ? frame.querySelector('.kid-media-fallback') : null;
    if (!fallback) {
      return;
    }
    const showFallback = () => {
      img.hidden = true;
      fallback.hidden = false;
      if (frame) {
        frame.classList.add('is-fallback');
      }
    };
    img.addEventListener('error', showFallback, { once: true });
    if (img.complete && img.naturalWidth === 0) {
      showFallback();
    }
  });

  // 2. Photo / Drawing toggle buttons.
  rootEl.querySelectorAll('[data-media-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.getAttribute('data-media-set');
      if (nextMode !== 'photo' && nextMode !== 'drawing') {
        return;
      }
      if (nextMode === getMediaMode()) {
        return;
      }
      playPop();
      setMediaMode(nextMode);
      if (typeof options.onModeChange === 'function') {
        options.onModeChange(nextMode);
      }
    });
  });

  // 3. Tap-to-Zoom Lightbox triggers.
  rootEl.querySelectorAll('[data-zoom-photo]').forEach((trigger) => {
    const handleZoom = (event) => {
      event.stopPropagation();
      const photoKey = trigger.getAttribute('data-zoom-photo');
      const title = trigger.getAttribute('data-zoom-title') || '';
      if (!photoKey) {
        return;
      }
      playPop();
      const fallbackSvg =
        typeof options.getFallbackSvg === 'function'
          ? options.getFallbackSvg(photoKey)
          : trigger.querySelector('.kid-media-fallback')?.innerHTML || '';
      openPhotoLightbox({
        photoKey,
        title,
        fallbackSvg,
        onSpeak: options.onSpeak,
      });
    };

    trigger.addEventListener('click', handleZoom);
    trigger.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleZoom(event);
      }
    });
  });
}
