"""Automated tests for Offline KidNet static offline audit and local HTTP server.

Verifies:
1. ``scripts/audit_offline.py`` exits with status 0 across the repository.
2. ``scripts/serve_local.py`` serves HTTP 200 with strict MIME types for
   ``.html``, ``.js``, ``.json``, ``.svg``, ``.mp3``, and ``.webmanifest``.
3. ``ExclusiveThreadingHTTPServer`` fails closed when a second server attempts
   to bind an already-occupied port (``SO_EXCLUSIVEADDRUSE`` on Windows).
"""

from __future__ import annotations

import functools
import json
import socket
import subprocess
import sys
import threading
import unittest
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

import serve_local  # noqa: E402


class TestOfflineAuditAndServer(unittest.TestCase):
    """End-to-end verification of offline guarantees and Windows HTTP server."""

    def test_audit_offline_script_passes(self) -> None:
        result = subprocess.run(
            [sys.executable, str(REPO_ROOT / "scripts" / "audit_offline.py")],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(
            result.returncode,
            0,
            msg=f"audit_offline.py failed:\nSTDOUT:\n{result.stdout}\nSTDERR:\n{result.stderr}",
        )
        self.assertIn("[AuditOffline] PASSED", result.stdout)

    def test_serve_local_mime_types_and_http_200(self) -> None:
        manifest_path = REPO_ROOT / "assets" / "audio" / "manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        sample_bg_mp3 = manifest["clips"]["bg"]["break.message"]
        sample_en_mp3 = manifest["clips"]["en"]["break.message"]

        handler = functools.partial(
            serve_local.KidNetRequestHandler,
            directory=str(REPO_ROOT),
        )
        server = serve_local.ExclusiveThreadingHTTPServer(("127.0.0.1", 0), handler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()

        try:
            checks = [
                ("/", "text/html"),
                ("/js/app.js", "text/javascript"),
                ("/js/core/sha256.js", "text/javascript"),
                ("/js/i18n/bg.json", "application/json"),
                ("/assets/audio/manifest.json", "application/json"),
                ("/assets/icons/icon.svg", "image/svg+xml"),
                ("/manifest.webmanifest", "application/manifest+json"),
                (f"/{sample_bg_mp3}", "audio/mpeg"),
                (f"/{sample_en_mp3}", "audio/mpeg"),
            ]

            for url_path, expected_mime_prefix in checks:
                url = f"http://127.0.0.1:{port}{url_path}"
                with urllib.request.urlopen(url, timeout=5) as resp:
                    self.assertEqual(resp.status, 200, f"Expected 200 for {url_path}")
                    content_type = resp.headers.get("Content-Type", "")
                    self.assertTrue(
                        content_type.startswith(expected_mime_prefix),
                        f"Wrong MIME for {url_path}: got {content_type!r}, expected prefix {expected_mime_prefix!r}",
                    )
                    self.assertEqual(resp.headers.get("X-Content-Type-Options"), "nosniff")
                    body = resp.read()
                    self.assertGreater(len(body), 0, f"Empty body returned for {url_path}")
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)

    def test_exclusive_port_bind_fails_closed(self) -> None:
        handler = functools.partial(
            serve_local.KidNetRequestHandler,
            directory=str(REPO_ROOT),
        )
        first_server = serve_local.ExclusiveThreadingHTTPServer(("127.0.0.1", 0), handler)
        bound_port = first_server.server_address[1]

        try:
            if sys.platform == "win32":
                self.assertTrue(
                    hasattr(socket, "SO_EXCLUSIVEADDRUSE"),
                    "Expected SO_EXCLUSIVEADDRUSE on Windows",
                )
            with self.assertRaises(OSError):
                second_server = serve_local.ExclusiveThreadingHTTPServer(
                    ("127.0.0.1", bound_port), handler
                )
                second_server.server_close()
        finally:
            first_server.server_close()


if __name__ == "__main__":
    unittest.main()
