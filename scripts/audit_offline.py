"""Static offline & integrity auditor for Offline KidNet.

Verifies fail-closed runtime guarantees using only the Python 3.12+ standard
library (Windows 11 native, zero Unix-only modules):

1. Zero external URLs (``http://`` / ``https://``) in all runtime files
   (``index.html``, ``manifest.webmanifest``, ``sw.js``, ``css/**``, ``js/**``,
   ``assets/**``), permitting only standard SVG XML namespace declarations
   (``http://www.w3.org/2000/svg`` and ``http://www.w3.org/1999/xlink``).
2. Strict Content-Security-Policy meta tag in ``index.html`` containing
   ``default-src 'self'``, ``connect-src 'self'``, and ``media-src 'self'``.
3. 100% key and structural parity between ``js/i18n/bg.json`` and
   ``js/i18n/en.json``.
4. Every entry in ``assets/audio/manifest.json`` maps to an existing,
   non-empty local ``.mp3`` file with full BG/EN clip parity.
5. Subpath-safe routing: ``index.html``, ``manifest.webmanifest``, ``sw.js``,
   and ``js/**`` contain zero root-absolute runtime asset paths so the PWA runs
   identically at ``/`` and under GitHub Pages subpaths (e.g. ``/kidnet-offline/``).
6. Static PNG launcher icons (``assets/icons/icon-192.png`` and
   ``assets/icons/icon-512.png``) exist and are valid non-empty PNG images.
"""

from __future__ import annotations

import json
import re
import struct
import sys
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent

RUNTIME_TOP_FILES = [
    "index.html",
    "manifest.webmanifest",
    "sw.js",
]
RUNTIME_DIRS = [
    "css",
    "js",
    "assets",
]

ALLOWED_XML_NS_URLS = {
    "http://www.w3.org/2000/svg",
    "http://www.w3.org/1999/xlink",
}

ALPHABET_LETTERS_PATH = "learn.alphabet.letters"
ALPHABET_AUDIO_PREFIX = "learn.alphabet.letters."
EXPECTED_ALPHABET_COUNTS: dict[str, int] = {"bg": 30, "en": 26}
HASH_HEX_RE = re.compile(r"^[0-9a-f]{16}$")

URL_BYTES_RE = re.compile(rb"https?://[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+")

ROOT_ABSOLUTE_ASSET_RE = re.compile(
    r"""(?P<quote>["'`])/(?:js/|css/|assets/|sw\.js\b|manifest\.webmanifest\b|index\.html\b)"""
)
MANIFEST_ROOT_START_RE = re.compile(r'"(?:start_url|scope)"\s*:\s*"/"')

PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
MIN_PHOTO_COUNT = 111
REQUIRED_PNG_ICONS: dict[str, tuple[int, int]] = {
    "assets/icons/icon-192.png": (192, 192),
    "assets/icons/icon-512.png": (512, 512),
}


class _CspMetaParser(HTMLParser):
    """Minimal HTML parser extracting Content-Security-Policy meta tags."""

    def __init__(self) -> None:
        super().__init__()
        self.csp_values: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() != "meta":
            return
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        if attr_map.get("http-equiv", "").strip().lower() == "content-security-policy":
            content = attr_map.get("content", "").strip()
            if content:
                self.csp_values.append(content)


def collect_runtime_files(repo_root: Path) -> list[Path]:
    """Collect every runtime file shipped to the browser."""
    files: list[Path] = []
    for rel in RUNTIME_TOP_FILES:
        path = repo_root / rel
        if path.is_file():
            files.append(path)
    for rel_dir in RUNTIME_DIRS:
        dir_path = repo_root / rel_dir
        if dir_path.is_dir():
            for child in sorted(dir_path.rglob("*")):
                if child.is_file():
                    files.append(child)
    return files


def audit_zero_external_urls(repo_root: Path) -> list[str]:
    """Scan all runtime files and report any forbidden http:// or https:// URLs."""
    errors: list[str] = []
    runtime_files = collect_runtime_files(repo_root)
    if not runtime_files:
        errors.append("No runtime files found to audit.")
        return errors

    for file_path in runtime_files:
        rel_label = file_path.relative_to(repo_root).as_posix()
        try:
            raw_bytes = file_path.read_bytes()
        except OSError as exc:
            errors.append(f"Failed to read runtime file {rel_label}: {exc}")
            continue

        for match in URL_BYTES_RE.finditer(raw_bytes):
            url_str = match.group(0).decode("ascii", errors="replace").rstrip(".,;:")
            if url_str.rstrip("'\")") in ALLOWED_XML_NS_URLS:
                continue
            errors.append(f"Forbidden external URL in {rel_label}: {url_str}")

    return errors


def _parse_csp_directives(csp_content: str) -> dict[str, list[str]]:
    """Parse a CSP header value into directive -> source token list."""
    directives: dict[str, list[str]] = {}
    for raw_part in csp_content.split(";"):
        part = raw_part.strip()
        if not part:
            continue
        tokens = part.split()
        directives[tokens[0].lower()] = tokens[1:]
    return directives


def audit_strict_csp(repo_root: Path) -> list[str]:
    """Verify index.html enforces strict offline CSP directives."""
    errors: list[str] = []
    index_path = repo_root / "index.html"
    if not index_path.is_file():
        return ["Missing required runtime file: index.html"]

    try:
        html_text = index_path.read_text(encoding="utf-8")
    except OSError as exc:
        return [f"Failed to read index.html: {exc}"]

    parser = _CspMetaParser()
    parser.feed(html_text)
    if not parser.csp_values:
        return ["Missing <meta http-equiv=\"Content-Security-Policy\"> tag in index.html."]

    directives = _parse_csp_directives(parser.csp_values[0])

    required_self_directives = ("default-src", "connect-src", "media-src")
    for directive in required_self_directives:
        tokens = directives.get(directive)
        if not tokens:
            errors.append(f"CSP in index.html is missing required directive '{directive}'.")
            continue
        if "'self'" not in tokens:
            errors.append(
                f"CSP directive '{directive}' in index.html must include \"'self'\" (got: {tokens})."
            )
        for forbidden in ("*", "http:", "https:"):
            if forbidden in tokens:
                errors.append(
                    f"CSP directive '{directive}' in index.html contains forbidden source '{forbidden}'."
                )

    return errors


def _compare_i18n_structures(bg_val: Any, en_val: Any, path: str, errors: list[str]) -> None:
    """Recursively assert 100% key and structural parity between BG and EN i18n objects."""
    if type(bg_val) is not type(en_val):
        errors.append(
            f"i18n type mismatch at '{path}': bg={type(bg_val).__name__}, en={type(en_val).__name__}"
        )
        return

    if isinstance(bg_val, dict):
        bg_keys = set(bg_val.keys())
        en_keys = set(en_val.keys())
        for missing in sorted(bg_keys - en_keys):
            errors.append(f"i18n key missing in en.json: '{path}.{missing}'".lstrip("."))
        for missing in sorted(en_keys - bg_keys):
            errors.append(f"i18n key missing in bg.json: '{path}.{missing}'".lstrip("."))
        for key in sorted(bg_keys & en_keys):
            next_path = f"{path}.{key}" if path else key
            _compare_i18n_structures(bg_val[key], en_val[key], next_path, errors)
    elif isinstance(bg_val, list):
        if path == ALPHABET_LETTERS_PATH:
            if len(bg_val) != EXPECTED_ALPHABET_COUNTS["bg"]:
                errors.append(
                    f"BG alphabet length mismatch at '{path}': expected "
                    f"{EXPECTED_ALPHABET_COUNTS['bg']}, got {len(bg_val)}"
                )
            if len(en_val) != EXPECTED_ALPHABET_COUNTS["en"]:
                errors.append(
                    f"EN alphabet length mismatch at '{path}': expected "
                    f"{EXPECTED_ALPHABET_COUNTS['en']}, got {len(en_val)}"
                )
            if not bg_val or not isinstance(bg_val[0], dict):
                errors.append(f"Invalid alphabet entry schema at '{path}' in bg.json")
                return
            expected_keys = set(bg_val[0].keys())
            for lang_label, items in (("bg", bg_val), ("en", en_val)):
                for idx, item in enumerate(items):
                    if not isinstance(item, dict):
                        errors.append(
                            f"Alphabet entry must be object at '{path}[{idx}]' in {lang_label}.json"
                        )
                        continue
                    item_keys = set(item.keys())
                    if item_keys != expected_keys:
                        errors.append(
                            f"Alphabet schema mismatch at '{path}[{idx}]' in {lang_label}.json: "
                            f"expected {sorted(expected_keys)}, got {sorted(item_keys)}"
                        )
                    for key, val in item.items():
                        if not isinstance(val, str) or not val.strip():
                            errors.append(
                                f"Empty/non-string alphabet value at '{path}[{idx}].{key}' in {lang_label}.json"
                            )
            return
        if len(bg_val) != len(en_val):
            errors.append(
                f"i18n list length mismatch at '{path}': bg={len(bg_val)}, en={len(en_val)}"
            )
            return
        for idx, (b_item, e_item) in enumerate(zip(bg_val, en_val)):
            _compare_i18n_structures(b_item, e_item, f"{path}[{idx}]", errors)
    elif isinstance(bg_val, str):
        if not bg_val.strip():
            errors.append(f"Empty i18n string in bg.json at '{path}'")
        if not en_val.strip():
            errors.append(f"Empty i18n string in en.json at '{path}'")


def audit_i18n_parity(repo_root: Path) -> list[str]:
    """Verify 100% key parity between js/i18n/bg.json and js/i18n/en.json."""
    errors: list[str] = []
    bg_path = repo_root / "js" / "i18n" / "bg.json"
    en_path = repo_root / "js" / "i18n" / "en.json"

    for path in (bg_path, en_path):
        if not path.is_file():
            errors.append(f"Missing i18n file: {path.relative_to(repo_root).as_posix()}")
    if errors:
        return errors

    try:
        bg_data = json.loads(bg_path.read_text(encoding="utf-8"))
        en_data = json.loads(en_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"Failed to parse i18n JSON: {exc}"]

    _compare_i18n_structures(bg_data, en_data, "", errors)
    return errors


def audit_audio_manifest(repo_root: Path) -> list[str]:
    """Verify assets/audio/manifest.json entries all point to existing non-empty local MP3 files."""
    errors: list[str] = []
    manifest_path = repo_root / "assets" / "audio" / "manifest.json"
    if not manifest_path.is_file():
        return ["Missing required audio manifest: assets/audio/manifest.json"]

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"Failed to parse assets/audio/manifest.json: {exc}"]

    if not isinstance(manifest, dict) or not isinstance(manifest.get("clips"), dict):
        return ["Invalid schema in assets/audio/manifest.json: missing top-level 'clips' object."]

    clips = manifest["clips"]
    for lang in ("bg", "en"):
        if not isinstance(clips.get(lang), dict) or len(clips[lang]) == 0:
            errors.append(f"Audio manifest missing non-empty '{lang}' clip map.")

    if errors:
        return errors

    bg_keys = set(clips["bg"].keys())
    en_keys = set(clips["en"].keys())
    bg_non_alpha = {k for k in bg_keys if not k.startswith(ALPHABET_AUDIO_PREFIX)}
    en_non_alpha = {k for k in en_keys if not k.startswith(ALPHABET_AUDIO_PREFIX)}
    if bg_non_alpha != en_non_alpha:
        errors.append(
            f"Audio manifest key parity mismatch: bg_only={sorted(bg_non_alpha - en_non_alpha)}, "
            f"en_only={sorted(en_non_alpha - bg_non_alpha)}"
        )

    for lang, expected_count in EXPECTED_ALPHABET_COUNTS.items():
        actual_alpha = {k for k in clips[lang].keys() if k.startswith(ALPHABET_AUDIO_PREFIX)}
        expected_alpha = {f"{ALPHABET_AUDIO_PREFIX}{i:02d}" for i in range(1, expected_count + 1)}
        if actual_alpha != expected_alpha:
            errors.append(
                f"Audio manifest alphabet mismatch for '{lang}': expected {expected_count} "
                f"clips, got {len(actual_alpha)}"
            )

    if "hashes" in manifest:
        hashes = manifest["hashes"]
        if not isinstance(hashes, dict):
            errors.append("Audio manifest 'hashes' field must be an object.")
        else:
            for lang in ("bg", "en"):
                lang_hashes = hashes.get(lang)
                if not isinstance(lang_hashes, dict):
                    errors.append(f"Audio manifest missing 'hashes.{lang}' object.")
                    continue
                if set(lang_hashes.keys()) != set(clips[lang].keys()):
                    errors.append(f"Audio manifest hash keys do not match clip keys for '{lang}'.")
                for logical_key, digest in sorted(lang_hashes.items()):
                    if not isinstance(digest, str) or not HASH_HEX_RE.match(digest):
                        errors.append(
                            f"Invalid audio hash for '{lang}/{logical_key}': {digest!r}"
                        )

    for lang in ("bg", "en"):
        for logical_key, rel_path in sorted(clips[lang].items()):
            if not isinstance(rel_path, str):
                errors.append(f"Audio manifest entry '{lang}/{logical_key}' path is not a string.")
                continue
            if (
                not rel_path.startswith(f"assets/audio/{lang}/")
                or not rel_path.endswith(".mp3")
                or ".." in rel_path
                or "://" in rel_path
            ):
                errors.append(
                    f"Audio manifest entry '{lang}/{logical_key}' has unsafe/invalid path: {rel_path!r}"
                )
                continue

            abs_path = (repo_root / rel_path).resolve()
            try:
                abs_path.relative_to(repo_root.resolve())
            except ValueError:
                errors.append(
                    f"Audio manifest entry '{lang}/{logical_key}' escapes repository root: {rel_path}"
                )
                continue

            if not abs_path.is_file():
                errors.append(
                    f"Audio manifest entry '{lang}/{logical_key}' points to missing file: {rel_path}"
                )
            elif abs_path.stat().st_size == 0:
                errors.append(
                    f"Audio manifest entry '{lang}/{logical_key}' points to empty MP3 file: {rel_path}"
                )

    return errors


def audit_subpath_safe_paths(repo_root: Path) -> list[str]:
    """Verify runtime files contain no root-absolute asset paths that break subpath hosting."""
    errors: list[str] = []

    target_files: list[Path] = [
        repo_root / "index.html",
        repo_root / "manifest.webmanifest",
        repo_root / "sw.js",
    ]
    js_dir = repo_root / "js"
    if js_dir.is_dir():
        target_files.extend(sorted(p for p in js_dir.rglob("*") if p.is_file()))

    for file_path in target_files:
        rel_label = file_path.relative_to(repo_root).as_posix()
        if not file_path.is_file():
            errors.append(f"Missing required runtime file for subpath audit: {rel_label}")
            continue
        try:
            text = file_path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError) as exc:
            errors.append(f"Failed to read {rel_label} during subpath audit: {exc}")
            continue

        for match in ROOT_ABSOLUTE_ASSET_RE.finditer(text):
            line_no = text.count("\n", 0, match.start()) + 1
            errors.append(
                f"Forbidden root-absolute runtime asset path in {rel_label}:{line_no}: {match.group(0)}"
            )

        if rel_label == "manifest.webmanifest":
            if MANIFEST_ROOT_START_RE.search(text):
                errors.append(
                    "manifest.webmanifest must not set root-absolute start_url or scope '/'."
                )
            try:
                manifest = json.loads(text)
            except json.JSONDecodeError as exc:
                errors.append(f"Failed to parse manifest.webmanifest: {exc}")
                continue
            for field in ("start_url", "scope"):
                val = manifest.get(field)
                if not isinstance(val, str) or not val.startswith("./"):
                    errors.append(
                        f"manifest.webmanifest '{field}' must be relative (starting with './'), got {val!r}"
                    )
            icons = manifest.get("icons")
            if not isinstance(icons, list) or len(icons) == 0:
                errors.append("manifest.webmanifest must declare non-empty 'icons' array.")
            else:
                icon_srcs: set[str] = set()
                for idx, icon in enumerate(icons):
                    src = icon.get("src") if isinstance(icon, dict) else None
                    if not isinstance(src, str) or not src.startswith("./assets/icons/"):
                        errors.append(
                            f"manifest.webmanifest icons[{idx}].src must start with './assets/icons/', got {src!r}"
                        )
                    else:
                        icon_srcs.add(src)
                for req_rel in REQUIRED_PNG_ICONS:
                    expected_src = f"./{req_rel}"
                    if expected_src not in icon_srcs:
                        errors.append(
                            f"manifest.webmanifest is missing required PNG icon entry: {expected_src}"
                        )

    return errors


def audit_pwa_png_icons(repo_root: Path) -> list[str]:
    """Verify static PWA PNG icons exist and are valid non-empty PNG files."""
    errors: list[str] = []
    for rel_path, (expected_w, expected_h) in REQUIRED_PNG_ICONS.items():
        icon_path = repo_root / rel_path
        if not icon_path.is_file():
            errors.append(f"Missing required PWA PNG icon: {rel_path}")
            continue
        try:
            raw = icon_path.read_bytes()
        except OSError as exc:
            errors.append(f"Failed to read PWA PNG icon {rel_path}: {exc}")
            continue
        if len(raw) < 24:
            errors.append(f"PWA PNG icon {rel_path} is too small ({len(raw)} bytes).")
            continue
        if not raw.startswith(PNG_MAGIC):
            errors.append(f"PWA PNG icon {rel_path} has invalid PNG magic header.")
            continue
        if raw[12:16] != b"IHDR":
            errors.append(f"PWA PNG icon {rel_path} is missing IHDR chunk.")
            continue
        width, height = struct.unpack(">II", raw[16:24])
        if (width, height) != (expected_w, expected_h):
            errors.append(
                f"PWA PNG icon {rel_path} dimensions mismatch: expected {expected_w}x{expected_h}, got {width}x{height}."
            )
    return errors


def audit_photo_manifest(repo_root: Path) -> list[str]:
    """Verify assets/photos/manifest.json has zero external URLs and >= 111 valid local WebP files."""
    errors: list[str] = []
    manifest_path = repo_root / "assets" / "photos" / "manifest.json"
    if not manifest_path.is_file():
        return ["Missing required photo manifest: assets/photos/manifest.json"]

    try:
        raw_text = manifest_path.read_text(encoding="utf-8")
    except OSError as exc:
        return [f"Failed to read assets/photos/manifest.json: {exc}"]

    for match in URL_BYTES_RE.finditer(raw_text.encode("utf-8")):
        errors.append(
            f"Forbidden external URL in assets/photos/manifest.json: "
            f"{match.group(0).decode('ascii', errors='replace')}"
        )

    try:
        manifest = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        return errors + [f"Failed to parse assets/photos/manifest.json: {exc}"]

    if not isinstance(manifest, dict) or not isinstance(manifest.get("photos"), dict):
        return errors + ["Invalid schema in assets/photos/manifest.json: missing top-level 'photos' object."]

    photos = manifest["photos"]
    if len(photos) < MIN_PHOTO_COUNT:
        errors.append(
            f"Photo manifest count too low: expected >= {MIN_PHOTO_COUNT}, got {len(photos)}."
        )

    for photo_key, entry in sorted(photos.items()):
        if not isinstance(entry, dict):
            errors.append(f"Photo manifest entry '{photo_key}' must be an object.")
            continue
        rel_path = entry.get("path")
        if (
            not isinstance(rel_path, str)
            or not rel_path.startswith("assets/photos/")
            or not rel_path.endswith(".webp")
            or ".." in rel_path
            or "://" in rel_path
        ):
            errors.append(f"Photo manifest entry '{photo_key}' has unsafe/invalid path: {rel_path!r}")
            continue

        abs_path = (repo_root / rel_path).resolve()
        try:
            abs_path.relative_to(repo_root.resolve())
        except ValueError:
            errors.append(f"Photo manifest entry '{photo_key}' escapes repository root: {rel_path}")
            continue

        if not abs_path.is_file():
            errors.append(f"Photo manifest entry '{photo_key}' points to missing WebP file: {rel_path}")
            continue

        try:
            data = abs_path.read_bytes()
        except OSError as exc:
            errors.append(f"Failed to read WebP file {rel_path}: {exc}")
            continue

        if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
            errors.append(f"Invalid RIFF/WEBP magic bytes in {rel_path} (entry '{photo_key}').")

    return errors


def run_audit(repo_root: Path = REPO_ROOT) -> list[str]:
    """Execute all offline integrity checks and return a list of failure messages."""
    failures: list[str] = []
    failures.extend(audit_zero_external_urls(repo_root))
    failures.extend(audit_strict_csp(repo_root))
    failures.extend(audit_i18n_parity(repo_root))
    failures.extend(audit_audio_manifest(repo_root))
    failures.extend(audit_photo_manifest(repo_root))
    failures.extend(audit_subpath_safe_paths(repo_root))
    failures.extend(audit_pwa_png_icons(repo_root))
    return failures


def main() -> int:
    if sys.version_info < (3, 12):
        print(
            f"[AuditOffline] Python 3.12+ is required (found {sys.version.split()[0]}).",
            file=sys.stderr,
        )
        return 1

    failures = run_audit(REPO_ROOT)
    if failures:
        print(f"[AuditOffline] FAILED with {len(failures)} error(s):", file=sys.stderr)
        for item in failures:
            print(f"  - {item}", file=sys.stderr)
        return 1

    runtime_count = len(collect_runtime_files(REPO_ROOT))
    manifest = json.loads((REPO_ROOT / "assets" / "audio" / "manifest.json").read_text(encoding="utf-8"))
    clip_count = len(manifest["clips"]["bg"]) + len(manifest["clips"]["en"])
    photo_manifest = json.loads((REPO_ROOT / "assets" / "photos" / "manifest.json").read_text(encoding="utf-8"))
    photo_count = len(photo_manifest["photos"])
    print(
        f"[AuditOffline] PASSED: {runtime_count} runtime files scanned (0 external URLs), "
        f"strict CSP verified, 100% BG/EN i18n parity, {photo_count} valid WebP photos, "
        f"and {clip_count} local MP3 clips verified."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
