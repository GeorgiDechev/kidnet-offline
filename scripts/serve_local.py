"""Zero-dependency Python 3.12+ static HTTP server for Offline KidNet.

Serves the repository root over localhost and local Wi-Fi (LAN) using only
the Python standard library (no Unix-only modules such as ``fcntl``).
Registers explicit MIME types required for ES Modules, JSON module imports,
local SVGs, and Web App Manifests.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import mimetypes
import socket
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

# Explicit MIME overrides guarantee strict browser validation for ES modules,
# JSON import attributes (`with { type: 'json' }`), SVGs, and PWA manifests.
MIME_MAP = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".mp3": "audio/mpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
}


class KidNetRequestHandler(http.server.SimpleHTTPRequestHandler):
    """Static handler enforcing explicit MIME types and calm cache headers."""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        **MIME_MAP,
    }

    def guess_type(self, path: str) -> str:
        ext = Path(path).suffix.lower()
        if ext in MIME_MAP:
            return MIME_MAP[ext]
        guessed, _ = mimetypes.guess_type(path)
        return guessed or "application/octet-stream"

    def end_headers(self) -> None:
        # Avoid stale dev copies while the Service Worker handles offline caching.
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()


class ExclusiveThreadingHTTPServer(http.server.ThreadingHTTPServer):
    """Multi-threaded HTTP server enforcing fail-closed port binding on Windows.

    Prevents silent port hijacking/double-binding by disabling address reuse
    and enabling ``SO_EXCLUSIVEADDRUSE`` before calling ``bind()``.
    """

    allow_reuse_address = False

    def server_bind(self) -> None:
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def discover_lan_ipv4() -> str | None:
    """Return the machine's preferred LAN IPv4 address without sending packets."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            # UDP connect selects the local outbound interface without traffic.
            sock.connect(("192.0.2.1", 80))
            ip_addr = sock.getsockname()[0]
            if ip_addr and not ip_addr.startswith("127."):
                return ip_addr
    except OSError as exc:
        print(f"[KidNet Server] LAN interface probe fallback: {exc}", file=sys.stderr)

    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            candidate = info[4][0]
            if candidate and not candidate.startswith("127."):
                return candidate
    except OSError as exc:
        print(f"[KidNet Server] Hostname IPv4 lookup failed: {exc}", file=sys.stderr)

    return None


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Serve Offline KidNet locally.")
    parser.add_argument(
        "--host",
        default="0.0.0.0",
        help="Interface to bind (default: 0.0.0.0 for LAN tablet preview).",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=8765,
        help="TCP port to listen on (default: 8765).",
    )
    return parser.parse_args()


def main() -> int:
    if sys.version_info < (3, 12):
        print(
            f"[KidNet Server] Python 3.12+ is required (found {sys.version.split()[0]}).",
            file=sys.stderr,
        )
        return 1

    args = parse_args()
    handler = functools.partial(KidNetRequestHandler, directory=str(REPO_ROOT))
    server_cls = ExclusiveThreadingHTTPServer

    try:
        with server_cls((args.host, args.port), handler) as httpd:
            lan_ip = discover_lan_ipv4()
            print("=" * 56)
            print("  Offline KidNet — Local Server Ready")
            print(f"  Root:      {REPO_ROOT}")
            print(f"  Local:     http://localhost:{args.port}")
            if lan_ip:
                print(f"  LAN/Wi-Fi: http://{lan_ip}:{args.port}")
            else:
                print("  LAN/Wi-Fi: (no active non-loopback IPv4 detected)")
            print("  Press Ctrl+C to stop.")
            print("=" * 56, flush=True)
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n[KidNet Server] Stopped cleanly.")
    except OSError as exc:
        print(
            f"[KidNet Server] Failed to bind {args.host}:{args.port}: {exc}. "
            f"The port may already be in use; retry with '--port <free_port>'.",
            file=sys.stderr,
        )
        return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
