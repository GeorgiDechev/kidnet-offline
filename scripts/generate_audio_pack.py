"""Build-time / developer-only neural female TTS audio pack generator.

Generates compact local MP3 narration clips for Bulgarian (bg-BG-KalinaNeural)
and English (en-US-AnaNeural) deterministically from ``js/i18n/bg.json`` and
``js/i18n/en.json``, and writes ``assets/audio/manifest.json``.

IMPORTANT: This script is strictly a developer build-time utility and is NEVER
executed or contacted by the offline runtime application.

Windows 11 / Python 3.12+ native (zero Unix-only modules).
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
I18N_DIR = REPO_ROOT / "js" / "i18n"
AUDIO_DIR = REPO_ROOT / "assets" / "audio"
MANIFEST_PATH = AUDIO_DIR / "manifest.json"

VOICE_CONFIG: dict[str, dict[str, str]] = {
    "bg": {
        "voice": "bg-BG-KalinaNeural",
        "rate": "-6%",
    },
    "en": {
        "voice": "en-US-AnaNeural",
        "rate": "-4%",
    },
}

MAX_CONCURRENCY = 1
MAX_RETRIES = 6
REQUEST_PACING_SEC = 0.25


def _require_str(obj: dict[str, Any], key: str, path_label: str) -> str:
    """Validate and return a non-empty string field from a dictionary."""
    val = obj.get(key)
    if not isinstance(val, str) or not val.strip():
        raise ValueError(f"Expected non-empty string at '{path_label}.{key}', got {val!r}")
    return val.strip()


def _require_dict(obj: dict[str, Any], key: str, path_label: str) -> dict[str, Any]:
    """Validate and return a nested dictionary field."""
    val = obj.get(key)
    if not isinstance(val, dict):
        raise ValueError(f"Expected object at '{path_label}.{key}', got {type(val).__name__}")
    return val


def _require_list(obj: dict[str, Any], key: str, path_label: str) -> list[Any]:
    """Validate and return a nested list field."""
    val = obj.get(key)
    if not isinstance(val, list):
        raise ValueError(f"Expected list at '{path_label}.{key}', got {type(val).__name__}")
    return val


def extract_spoken_strings(i18n_data: dict[str, Any], lang: str) -> dict[str, str]:
    """Deterministically extract all spoken logical keys -> text from an i18n JSON dict."""
    clips: dict[str, str] = {}

    # 1. Break-time message
    brk = _require_dict(i18n_data, "break", lang)
    break_title = _require_str(brk, "title", f"{lang}.break")
    break_msg = _require_str(brk, "message", f"{lang}.break")
    clips["break.message"] = f"{break_title} {break_msg}"

    # 2. Module welcome prompts
    modules = _require_dict(i18n_data, "modules", lang)
    explore = _require_dict(i18n_data, "explore", lang)
    clips["welcome.explore"] = (
        f"{_require_str(explore, 'title', f'{lang}.explore')}. "
        f"{_require_str(explore, 'hint', f'{lang}.explore')}"
    )
    for mod_key in ("learn", "play", "create"):
        mod = _require_dict(modules, mod_key, f"{lang}.modules")
        title = _require_str(mod, "title", f"{lang}.modules.{mod_key}")
        desc = _require_str(mod, "desc", f"{lang}.modules.{mod_key}")
        suffix = "" if desc.endswith((".", "!", "?")) else "."
        clips[f"welcome.{mod_key}"] = f"{title}. {desc}{suffix}"

    # 3. Explore — Sun & 8 Planets (names + all facts)
    objects = _require_dict(explore, "objects", f"{lang}.explore")
    for obj_key in sorted(objects.keys()):
        obj = _require_dict(objects, obj_key, f"{lang}.explore.objects")
        name = _require_str(obj, "name", f"{lang}.explore.objects.{obj_key}")
        facts = _require_list(obj, "facts", f"{lang}.explore.objects.{obj_key}")
        fact_texts: list[str] = []
        for idx, fact in enumerate(facts):
            if not isinstance(fact, dict):
                raise ValueError(
                    f"Expected fact object at '{lang}.explore.objects.{obj_key}.facts[{idx}]'"
                )
            fact_texts.append(
                _require_str(fact, "text", f"{lang}.explore.objects.{obj_key}.facts[{idx}]")
            )
        clips[f"explore.objects.{obj_key}"] = f"{name}. " + " ".join(fact_texts)

    # 4. Learn — Discovery Cards (titles + facts) and Mini-Quiz prompts
    learn = _require_dict(i18n_data, "learn", lang)
    categories = _require_dict(learn, "categories", f"{lang}.learn")
    for cat_key in sorted(categories.keys()):
        cat = _require_dict(categories, cat_key, f"{lang}.learn.categories")
        items = _require_dict(cat, "items", f"{lang}.learn.categories.{cat_key}")
        for item_key in sorted(items.keys()):
            item = _require_dict(items, item_key, f"{lang}.learn.categories.{cat_key}.items")
            name = _require_str(
                item, "name", f"{lang}.learn.categories.{cat_key}.items.{item_key}"
            )
            fact = _require_str(
                item, "fact", f"{lang}.learn.categories.{cat_key}.items.{item_key}"
            )
            clips[f"learn.categories.{cat_key}.items.{item_key}"] = f"{name}. {fact}"

        quiz = _require_list(cat, "quiz", f"{lang}.learn.categories.{cat_key}")
        for idx, question in enumerate(quiz):
            if not isinstance(question, dict):
                raise ValueError(
                    f"Expected quiz object at '{lang}.learn.categories.{cat_key}.quiz[{idx}]'"
                )
            prompt = _require_str(
                question, "prompt", f"{lang}.learn.categories.{cat_key}.quiz[{idx}]"
            )
            clips[f"learn.categories.{cat_key}.quiz.{idx}"] = prompt

    # 5. Learn feedback & completion phrases
    for key in ("quizCorrect", "quizTryAgain", "quizCompleteTitle"):
        clips[f"learn.{key}"] = _require_str(learn, key, f"{lang}.learn")

    # 6. Play feedback & game prompts
    play = _require_dict(i18n_data, "play", lang)
    for key in ("memoryWinTitle", "oddPrompt", "oddCorrect", "oddTryAgain"):
        clips[f"play.{key}"] = _require_str(play, key, f"{lang}.play")

    # 7. Create feedback & xylophone hint
    create = _require_dict(i18n_data, "create", lang)
    for key in ("savedNotice", "xyloHint"):
        clips[f"create.{key}"] = _require_str(create, key, f"{lang}.create")

    return dict(sorted(clips.items()))


async def synthesize_clip(
    edge_tts_mod: Any,
    text: str,
    voice: str,
    rate: str,
    dest_path: Path,
    semaphore: asyncio.Semaphore,
    force: bool,
) -> bool:
    """Synthesize a single MP3 clip with retries and atomic file replacement.

    Returns True when newly synthesized, False when reused from existing file.
    """
    if not force and dest_path.is_file() and dest_path.stat().st_size > 0:
        return False

    dest_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = dest_path.with_suffix(".mp3.tmp")

    async with semaphore:
        last_exc: Exception | None = None
        for attempt in range(1, MAX_RETRIES + 1):
            try:
                communicate = edge_tts_mod.Communicate(text=text, voice=voice, rate=rate)
                await communicate.save(str(tmp_path))
                if not tmp_path.is_file() or tmp_path.stat().st_size == 0:
                    raise RuntimeError(f"Generated empty audio file for {dest_path.name}")
                tmp_path.replace(dest_path)
                await asyncio.sleep(REQUEST_PACING_SEC)
                return True
            except Exception as exc:  # noqa: BLE001 - retry transient network/TTS errors
                last_exc = exc
                if tmp_path.exists():
                    try:
                        tmp_path.unlink()
                    except OSError as cleanup_exc:
                        print(
                            f"[AudioPack] Cleanup warning for {tmp_path}: {cleanup_exc}",
                            file=sys.stderr,
                        )
                print(
                    f"[AudioPack] Attempt {attempt}/{MAX_RETRIES} failed for {dest_path.name}: {exc}",
                    file=sys.stderr,
                    flush=True,
                )
                if attempt < MAX_RETRIES:
                    await asyncio.sleep(2.0 * attempt)

        raise RuntimeError(f"Failed to synthesize {dest_path} after {MAX_RETRIES} attempts: {last_exc}")


async def generate_all(force: bool) -> int:
    """Load i18n JSON files, synthesize all BG/EN MP3 clips, and write manifest.json."""
    try:
        import edge_tts  # type: ignore[import-not-found]
    except ImportError as exc:
        print(
            "[AudioPack] Missing developer dependency 'edge-tts'. "
            "Install with: python -m pip install -r requirements-dev.txt",
            file=sys.stderr,
        )
        print(f"[AudioPack] Import error: {exc}", file=sys.stderr)
        return 1

    spoken_by_lang: dict[str, dict[str, str]] = {}
    for lang in ("bg", "en"):
        json_path = I18N_DIR / f"{lang}.json"
        if not json_path.is_file():
            print(f"[AudioPack] Missing i18n file: {json_path}", file=sys.stderr)
            return 1
        with json_path.open("r", encoding="utf-8") as handle:
            raw_data = json.load(handle)
        spoken_by_lang[lang] = extract_spoken_strings(raw_data, lang)

    if set(spoken_by_lang["bg"].keys()) != set(spoken_by_lang["en"].keys()):
        bg_only = sorted(set(spoken_by_lang["bg"]) - set(spoken_by_lang["en"]))
        en_only = sorted(set(spoken_by_lang["en"]) - set(spoken_by_lang["bg"]))
        print(
            f"[AudioPack] Spoken key mismatch! bg_only={bg_only}, en_only={en_only}",
            file=sys.stderr,
        )
        return 1

    semaphore = asyncio.Semaphore(MAX_CONCURRENCY)
    tasks: list[asyncio.Task[bool]] = []
    manifest_clips: dict[str, dict[str, str]] = {"bg": {}, "en": {}}

    for lang in ("bg", "en"):
        voice = VOICE_CONFIG[lang]["voice"]
        rate = VOICE_CONFIG[lang]["rate"]
        for logical_key, text in spoken_by_lang[lang].items():
            rel_posix = f"assets/audio/{lang}/{logical_key}.mp3"
            manifest_clips[lang][logical_key] = rel_posix
            dest_path = REPO_ROOT / rel_posix
            tasks.append(
                asyncio.create_task(
                    synthesize_clip(edge_tts, text, voice, rate, dest_path, semaphore, force)
                )
            )

    results = await asyncio.gather(*tasks)
    synthesized_count = sum(1 for created in results if created)
    reused_count = len(results) - synthesized_count

    # Verify every clip exists and is non-empty before writing manifest.json.
    total_bytes = 0
    for lang, mapping in manifest_clips.items():
        for logical_key, rel_posix in mapping.items():
            file_path = REPO_ROOT / rel_posix
            if not file_path.is_file() or file_path.stat().st_size == 0:
                print(
                    f"[AudioPack] Verification failed: missing or empty clip {lang}/{logical_key} -> {rel_posix}",
                    file=sys.stderr,
                )
                return 1
            total_bytes += file_path.stat().st_size

    manifest_payload = {
        "version": 1,
        "voices": VOICE_CONFIG,
        "clips": manifest_clips,
    }
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(
        json.dumps(manifest_payload, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )

    print(
        f"[AudioPack] Done: {len(results)} clips total "
        f"({synthesized_count} generated, {reused_count} reused), "
        f"{total_bytes / 1024:.1f} KiB across bg & en."
    )
    print(f"[AudioPack] Manifest written to {MANIFEST_PATH}")
    return 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate Offline KidNet neural female voice MP3 pack (BG/EN)."
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Regenerate all MP3 files even if they already exist.",
    )
    return parser.parse_args()


def main() -> int:
    if sys.version_info < (3, 12):
        print(
            f"[AudioPack] Python 3.12+ is required (found {sys.version.split()[0]}).",
            file=sys.stderr,
        )
        return 1
    args = parse_args()
    return asyncio.run(generate_all(force=args.force))


if __name__ == "__main__":
    raise SystemExit(main())
