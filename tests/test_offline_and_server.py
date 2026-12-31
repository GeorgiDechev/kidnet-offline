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
import re
import socket
import subprocess
import sys
import threading
import unittest
import urllib.error
import urllib.parse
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
                ("/js/core/media.js", "text/javascript"),
                ("/js/i18n/bg.json", "application/json"),
                ("/assets/audio/manifest.json", "application/json"),
                ("/assets/photos/manifest.json", "application/json"),
                ("/assets/photos/animals/lion.webp", "image/webp"),
                ("/assets/photos/space/saturn.webp", "image/webp"),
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

    def test_subpath_mount_serves_pwa_assets_with_zero_root_leaks(self) -> None:
        """Simulate GitHub Pages `/kidnet-offline/` subpath hosting fail-closed."""
        subpath_prefix = "/kidnet-offline"

        class SubpathRequestHandler(serve_local.KidNetRequestHandler):
            """Serve repo files exclusively under `/kidnet-offline/`, rejecting root paths."""

            def _rewrite_or_404(self) -> bool:
                parsed = urllib.parse.urlsplit(self.path)
                if parsed.path == subpath_prefix:
                    self.send_response(301)
                    self.send_header("Location", f"{subpath_prefix}/")
                    self.end_headers()
                    return False
                if not parsed.path.startswith(f"{subpath_prefix}/"):
                    self.send_error(404, f"Not found outside subpath {subpath_prefix}/")
                    return False
                stripped_path = parsed.path[len(subpath_prefix):]
                self.path = urllib.parse.urlunsplit(("", "", stripped_path, parsed.query, ""))
                return True

            def do_GET(self) -> None:
                if self._rewrite_or_404():
                    super().do_GET()

            def do_HEAD(self) -> None:
                if self._rewrite_or_404():
                    super().do_HEAD()

        handler = functools.partial(SubpathRequestHandler, directory=str(REPO_ROOT))
        server = serve_local.ExclusiveThreadingHTTPServer(("127.0.0.1", 0), handler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()

        try:
            base_url = f"http://127.0.0.1:{port}{subpath_prefix}/"

            # Verify accidental root requests fail with 404 (strict subpath mount).
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/js/app.js", timeout=5)
            self.assertEqual(ctx.exception.code, 404)

            expected_assets = [
                ("", "text/html"),
                ("index.html", "text/html"),
                ("manifest.webmanifest", "application/manifest+json"),
                ("sw.js", "text/javascript"),
                ("js/app.js", "text/javascript"),
                ("js/core/media.js", "text/javascript"),
                ("js/core/palette.js", "text/javascript"),
                ("js/core/age_filter.js", "text/javascript"),
                ("js/core/kid_home.js", "text/javascript"),
                ("js/core/ui_prefs.js", "text/javascript"),
                ("js/core/scaffolding.js", "text/javascript"),
                ("js/core/sfx.js", "text/javascript"),
                ("js/core/daily_mission.js", "text/javascript"),
                ("js/core/screen_timer.js", "text/javascript"),
                ("js/core/backup.js", "text/javascript"),
                ("js/core/artwork_store.js", "text/javascript"),
                ("js/core/sw_range.js", "text/javascript"),
                ("js/modules/maze.js", "text/javascript"),
                ("js/modules/memory_match.js", "text/javascript"),
                ("js/modules/logic_patterns.js", "text/javascript"),
                ("js/modules/puzzles.js", "text/javascript"),
                ("js/modules/tangram.js", "text/javascript"),
                ("js/modules/robot_coder.js", "text/javascript"),
                ("js/modules/tracing.js", "text/javascript"),
                ("js/modules/connect_dots.js", "text/javascript"),
                ("js/modules/music_studio.js", "text/javascript"),
                ("js/modules/visual_math.js", "text/javascript"),
                ("js/modules/phonics_syllables.js", "text/javascript"),
                ("js/modules/word_builder.js", "text/javascript"),
                ("js/modules/stickers.js", "text/javascript"),
                ("js/modules/sticker_sandbox.js", "text/javascript"),
                ("js/modules/color_lab.js", "text/javascript"),
                ("js/modules/dinosaurs.js", "text/javascript"),
                ("js/modules/bedtime_stories.js", "text/javascript"),
                ("js/modules/seasons_dressup.js", "text/javascript"),
                ("js/modules/professions.js", "text/javascript"),
                ("js/modules/number_match.js", "text/javascript"),
                ("js/modules/size_order.js", "text/javascript"),
                ("js/modules/deep_space.js", "text/javascript"),
                ("js/modules/animal_kingdom.js", "text/javascript"),
                ("js/data/space_animal_svgs.js", "text/javascript"),
                ("js/data/sticker_svgs.js", "text/javascript"),
                ("assets/audio/manifest.json", "application/json"),
                ("assets/photos/manifest.json", "application/json"),
                ("assets/icons/icon-192.png", "image/png"),
                ("assets/icons/icon-512.png", "image/png"),
            ]

            bodies: dict[str, bytes] = {}
            for rel_path, expected_mime in expected_assets:
                target_url = urllib.parse.urljoin(base_url, rel_path)
                with urllib.request.urlopen(target_url, timeout=5) as resp:
                    self.assertEqual(resp.status, 200, f"Expected 200 for {target_url}")
                    ctype = resp.headers.get("Content-Type", "")
                    self.assertTrue(
                        ctype.startswith(expected_mime),
                        f"Wrong MIME for {target_url}: got {ctype!r}, expected {expected_mime!r}",
                    )
                    bodies[rel_path] = resp.read()
                    self.assertGreater(len(bodies[rel_path]), 0)

            # Verify PNG magic headers for both launcher icons.
            self.assertTrue(bodies["assets/icons/icon-192.png"].startswith(b"\x89PNG\r\n\x1a\n"))
            self.assertTrue(bodies["assets/icons/icon-512.png"].startswith(b"\x89PNG\r\n\x1a\n"))

            # Resolve every href/src in index.html against /kidnet-offline/ and assert HTTP 200.
            html_text = bodies["index.html"].decode("utf-8")
            for ref in re.findall(r'(?:href|src)="([^"]+)"', html_text):
                self.assertFalse(ref.startswith("/"), f"Root-absolute ref in index.html: {ref}")
                resolved = urllib.parse.urljoin(base_url, ref)
                self.assertTrue(
                    resolved.startswith(base_url),
                    f"Reference {ref} escaped subpath {base_url}: {resolved}",
                )
                with urllib.request.urlopen(resolved, timeout=5) as resp:
                    self.assertEqual(resp.status, 200, f"Broken subpath asset {ref} -> {resolved}")

            # Verify manifest.webmanifest start_url, scope, and icons stay strictly inside subpath.
            manifest = json.loads(bodies["manifest.webmanifest"].decode("utf-8"))
            self.assertEqual(manifest["start_url"], "./")
            self.assertEqual(manifest["scope"], "./")
            for icon in manifest["icons"]:
                resolved_icon = urllib.parse.urljoin(base_url, icon["src"])
                self.assertTrue(resolved_icon.startswith(base_url))
                with urllib.request.urlopen(resolved_icon, timeout=5) as resp:
                    self.assertEqual(resp.status, 200)

            # Verify audio manifest dynamically lists all local clips and sample clips resolve under subpath.
            audio_manifest = json.loads(bodies["assets/audio/manifest.json"].decode("utf-8"))
            total_clips = len(audio_manifest["clips"]["bg"]) + len(audio_manifest["clips"]["en"])
            self.assertGreaterEqual(total_clips, 192)
            for sample_key in (
                "break.message",
                "play.maze.prompt",
                "learn.numberMatch.prompt",
                "learn.sizeOrder.prompt",
                "explore.rocket.launch",
                "explore.deepSpace.items.moon",
                "learn.animalKingdom.animals.dolphin",
                "learn.animalKingdom.quizGroupPrompt",
                "play.puzzles.prompt",
                "play.puzzles.win",
                "create.tracing.prompt",
                "create.tracing.win",
                "stickers.welcome",
                "stickers.unlockedToast",
                "learn.counting.numbers.11",
                "learn.counting.numbers.20",
                "play.memory.prompt",
                "play.patterns.seqPrompt",
                "play.patterns.oddPrompt",
                "play.patterns.roundWin",
                "play.patterns.explain.mammals",
                "create.connectDots.prompt",
                "create.connectDots.figures.star",
                "create.connectDots.figures.dinosaur",
                "create.connectDots.figures.trex",
                "create.connectDots.figures.castle",
                "create.connectDots.figures.octopus",
                "create.musicStudio.prompt",
                "create.musicStudio.rhythmPrompt",
                "create.musicStudio.win",
                "learn.visualMath.prompt",
                "learn.visualMath.zero",
                "learn.visualMath.plus",
                "learn.visualMath.minus",
                "learn.visualMath.equals",
                "learn.visualMath.roundWin",
                "learn.wordBuilder.prompt",
                "learn.wordBuilder.roundWin",
                "dailyMission.completeSpoken",
                "timer.warning2m",
                "timer.breakTime",
                "create.stickerSandbox.prompt",
                "create.stickerSandbox.reward",
                "break.breathePrompt",
                "explore.dinosaurs.prompt",
                "explore.dinosaurs.digPrompt",
                "explore.dinosaurs.items.trex",
                "play.seasonsDressup.prompts.winter",
                "play.seasonsDressup.roundWin",
                "learn.professions.prompt",
                "learn.professions.items.firefighter",
                "explore.bedtimeStories.prompt",
                "explore.bedtimeStories.stories.little_fox.title",
                "explore.bedtimeStories.stories.little_fox.scenes.intro",
                "explore.bedtimeStories.stories.star_bear.scenes.ending_a",
                "explore.bedtimeStories.stories.magic_dino.scenes.ending_b",
                "play.tangram.prompt",
                "create.colorLab.prompt",
                "create.colorLab.colors.red",
                "create.colorLab.colors.orange",
                "create.colorLab.colors.lightBlue",
                "create.colorLab.colors.gray",
                "create.palette.colors.light_green",
                "create.palette.colors.teal",
                "create.palette.colors.rainbow",
                "learn.phonics.promptInitial",
                "learn.phonics.promptTrain",
                "learn.phonics.roundWin",
                "learn.phonics.syllables.s01",
                "learn.phonics.syllables.s24",
                "play.robotCoder.prompt",
                "play.robotCoder.tryAgain",
                "play.robotCoder.levelWin",
                "play.robotCoder.hintSpoken",
            ):
                for lang in ("bg", "en"):
                    sample_clip = audio_manifest["clips"][lang][sample_key]
                    resolved_clip = urllib.parse.urljoin(base_url, f"./{sample_clip}")
                    with urllib.request.urlopen(resolved_clip, timeout=5) as resp:
                        self.assertEqual(resp.status, 200)
                        self.assertTrue(resp.headers.get("Content-Type", "").startswith("audio/mpeg"))

            # Verify photo manifest and sample WebP photos across all 5 categories resolve under subpath.
            photo_manifest = json.loads(bodies["assets/photos/manifest.json"].decode("utf-8"))
            self.assertGreaterEqual(len(photo_manifest["photos"]), 123)
            for sample_photo_key in (
                "animals.lion",
                "space.saturn",
                "vehicles.helicopter",
                "nature_wonders.volcano",
                "dinosaurs.trex",
                "dinosaurs.triceratops",
            ):
                photo_rel = photo_manifest["photos"][sample_photo_key]["path"]
                resolved_photo = urllib.parse.urljoin(base_url, f"./{photo_rel}")
                with urllib.request.urlopen(resolved_photo, timeout=5) as resp:
                    self.assertEqual(resp.status, 200)
                    self.assertTrue(resp.headers.get("Content-Type", "").startswith("image/webp"))
                    webp_data = resp.read()
                    self.assertEqual(webp_data[:4], b"RIFF")
                    self.assertEqual(webp_data[8:12], b"WEBP")
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)

    def test_sw_v25_precache_manifest_matches_disk(self) -> None:
        """Verify SW v25 precache manifest lists every core asset on disk and keeps Range 206."""
        sw_text = (REPO_ROOT / "sw.js").read_text(encoding="utf-8")
        self.assertIn("const CACHE_NAME = 'kidnet-offline-v25';", sw_text)
        self.assertIn("importScripts('./js/core/sw_range.js');", sw_text)
        self.assertIn("buildRangeResponse", sw_text)

        match = re.search(r"const PRECACHE_ASSETS = \[(.*?)\];", sw_text, re.DOTALL)
        self.assertIsNotNone(match, "Could not locate PRECACHE_ASSETS in sw.js")
        entries = re.findall(r"'([^']+)'", match.group(1))
        self.assertGreaterEqual(len(entries), 60)

        for rel in entries:
            self.assertTrue(rel.startswith("./"), f"SW asset must be subpath-safe: {rel}")
            if rel == "./":
                continue
            target = REPO_ROOT / rel[2:]
            self.assertTrue(target.is_file(), f"Missing SW precache asset on disk: {rel}")

        # Ensure every core file and module in js/core/ and js/modules/ is listed in PRECACHE_ASSETS.
        for sub_dir in ("core", "modules"):
            for js_file in sorted((REPO_ROOT / "js" / sub_dir).glob("*.js")):
                expected_entry = f"./js/{sub_dir}/{js_file.name}"
                self.assertIn(
                    expected_entry,
                    entries,
                    f"File js/{sub_dir}/{js_file.name} missing from sw.js PRECACHE_ASSETS",
                )


if __name__ == "__main__":
    unittest.main()
