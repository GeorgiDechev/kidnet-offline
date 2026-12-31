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
import hashlib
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

BEDTIME_AUDIO_PREFIX = "explore.bedtimeStories."
BEDTIME_VOICE_RATES: dict[str, str] = {
    "bg": "-10%",
    "en": "-8%",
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


ALPHA_PREFIX = "learn.alphabet.letters."
EXPECTED_ALPHA_COUNTS: dict[str, int] = {"bg": 30, "en": 26}


def compute_text_hash(voice: str, rate: str, text: str) -> str:
    """Compute a short deterministic SHA-256 hash identifying voice + rate + spoken text."""
    payload = f"{voice}|{rate}|{text}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()[:16]


def _load_existing_hashes(manifest_path: Path) -> dict[str, dict[str, str]]:
    """Read previously stored clip text hashes from manifest.json when available."""
    if not manifest_path.is_file():
        return {"bg": {}, "en": {}}
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"[AudioPack] Warning: could not read existing manifest hashes: {exc}", file=sys.stderr)
        return {"bg": {}, "en": {}}
    hashes = data.get("hashes")
    if not isinstance(hashes, dict):
        return {"bg": {}, "en": {}}
    return {
        "bg": hashes["bg"] if isinstance(hashes.get("bg"), dict) else {},
        "en": hashes["en"] if isinstance(hashes.get("en"), dict) else {},
    }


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

        if isinstance(cat.get("prompt"), str) and cat["prompt"].strip():
            clips[f"learn.categories.{cat_key}.prompt"] = cat["prompt"].strip()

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

    # 8. PR 3 Explore — Vehicles & Machines (8 vehicles: name + short fun fact)
    vehicles = _require_dict(explore, "vehicles", f"{lang}.explore")
    vehicle_items = _require_dict(vehicles, "items", f"{lang}.explore.vehicles")
    for veh_key in sorted(vehicle_items.keys()):
        veh = _require_dict(vehicle_items, veh_key, f"{lang}.explore.vehicles.items")
        name = _require_str(veh, "name", f"{lang}.explore.vehicles.items.{veh_key}")
        fact = _require_str(veh, "fact", f"{lang}.explore.vehicles.items.{veh_key}")
        clips[f"explore.vehicles.items.{veh_key}"] = f"{name}. {fact}"

    # 9. PR 3 Learn — Alphabet Explorer (30 BG / 26 EN) + quiz prompt
    alphabet = _require_dict(learn, "alphabet", f"{lang}.learn")
    clips["learn.alphabet.quizPrompt"] = _require_str(alphabet, "quizPrompt", f"{lang}.learn.alphabet")
    letters = _require_list(alphabet, "letters", f"{lang}.learn.alphabet")
    for idx, entry in enumerate(letters):
        if not isinstance(entry, dict):
            raise ValueError(f"Expected alphabet object at '{lang}.learn.alphabet.letters[{idx}]'")
        audio_key = _require_str(entry, "audioKey", f"{lang}.learn.alphabet.letters[{idx}]")
        spoken = _require_str(entry, "spoken", f"{lang}.learn.alphabet.letters[{idx}]")
        clips[audio_key] = spoken

    # 10. PR 3 Learn — Counting 1–10 + quiz prompt (extended to 1–20 in PR 9 for Connect-the-Dots)
    counting = _require_dict(learn, "counting", f"{lang}.learn")
    clips["learn.counting.quizPrompt"] = _require_str(counting, "quizPrompt", f"{lang}.learn.counting")
    numbers = _require_dict(counting, "numbers", f"{lang}.learn.counting")
    for num in range(1, 21):
        num_key = str(num)
        clips[f"learn.counting.numbers.{num_key}"] = _require_str(
            numbers, num_key, f"{lang}.learn.counting.numbers"
        )

    # 11. PR 3 Play — Shadow Match & Sorting prompts
    shadow = _require_dict(play, "shadow", f"{lang}.play")
    clips["play.shadow.prompt"] = _require_str(shadow, "prompt", f"{lang}.play.shadow")
    sorting = _require_dict(play, "sorting", f"{lang}.play")
    clips["play.sorting.promptColor"] = _require_str(sorting, "promptColor", f"{lang}.play.sorting")
    clips["play.sorting.promptShape"] = _require_str(sorting, "promptShape", f"{lang}.play.sorting")

    # 12. PR 3 Create — Coloring Book prompt
    coloring = _require_dict(create, "coloring", f"{lang}.create")
    clips["create.coloring.prompt"] = _require_str(coloring, "prompt", f"{lang}.create.coloring")

    # 13. PR 5 — Adventure Mazes, Number Match, and Size Ordering prompts & praise clips
    maze = _require_dict(play, "maze", f"{lang}.play")
    clips["play.maze.prompt"] = _require_str(maze, "prompt", f"{lang}.play.maze")
    clips["play.maze.hintSpoken"] = _require_str(maze, "hintSpoken", f"{lang}.play.maze")
    maze_wins = _require_dict(maze, "wins", f"{lang}.play.maze")
    for theme_key in sorted(maze_wins.keys()):
        clips[f"play.maze.wins.{theme_key}"] = _require_str(
            maze_wins, theme_key, f"{lang}.play.maze.wins"
        )

    number_match = _require_dict(learn, "numberMatch", f"{lang}.learn")
    clips["learn.numberMatch.prompt"] = _require_str(
        number_match, "prompt", f"{lang}.learn.numberMatch"
    )
    nm_wins = _require_list(number_match, "wins", f"{lang}.learn.numberMatch")
    for idx, phrase in enumerate(nm_wins):
        if not isinstance(phrase, str) or not phrase.strip():
            raise ValueError(f"Expected non-empty string at '{lang}.learn.numberMatch.wins[{idx}]'")
        clips[f"learn.numberMatch.wins.{idx}"] = phrase.strip()

    size_order = _require_dict(learn, "sizeOrder", f"{lang}.learn")
    clips["learn.sizeOrder.prompt"] = _require_str(size_order, "prompt", f"{lang}.learn.sizeOrder")
    clips["learn.sizeOrder.tryAgain"] = _require_str(
        size_order, "tryAgain", f"{lang}.learn.sizeOrder"
    )
    so_wins = _require_list(size_order, "wins", f"{lang}.learn.sizeOrder")
    for idx, phrase in enumerate(so_wins):
        if not isinstance(phrase, str) or not phrase.strip():
            raise ValueError(f"Expected non-empty string at '{lang}.learn.sizeOrder.wins[{idx}]'")
        clips[f"learn.sizeOrder.wins.{idx}"] = phrase.strip()

    # 14. PR 6 — Space 2.0 (Deep Space 10 objects, Rocket Launch, Space Quiz) & Animal Kingdom (21 animals + quiz prompts)
    rocket = _require_dict(explore, "rocket", f"{lang}.explore")
    clips["explore.rocket.launch"] = _require_str(rocket, "launch", f"{lang}.explore.rocket")

    deep_space = _require_dict(explore, "deepSpace", f"{lang}.explore")
    clips["explore.deepSpace.prompt"] = _require_str(
        deep_space, "prompt", f"{lang}.explore.deepSpace"
    )
    ds_items = _require_dict(deep_space, "items", f"{lang}.explore.deepSpace")
    for ds_key in sorted(ds_items.keys()):
        ds_obj = _require_dict(ds_items, ds_key, f"{lang}.explore.deepSpace.items")
        clips[f"explore.deepSpace.items.{ds_key}"] = _require_str(
            ds_obj, "spoken", f"{lang}.explore.deepSpace.items.{ds_key}"
        )

    space_quiz = _require_dict(explore, "spaceQuiz", f"{lang}.explore")
    sq_questions = _require_dict(space_quiz, "questions", f"{lang}.explore.spaceQuiz")
    for sq_key in sorted(sq_questions.keys()):
        clips[f"explore.spaceQuiz.questions.{sq_key}"] = _require_str(
            sq_questions, sq_key, f"{lang}.explore.spaceQuiz.questions"
        )

    animal_kingdom = _require_dict(learn, "animalKingdom", f"{lang}.learn")
    clips["learn.animalKingdom.quizGroupPrompt"] = _require_str(
        animal_kingdom, "quizGroupPrompt", f"{lang}.learn.animalKingdom"
    )
    clips["learn.animalKingdom.quizHabitatPrompt"] = _require_str(
        animal_kingdom, "quizHabitatPrompt", f"{lang}.learn.animalKingdom"
    )
    if isinstance(animal_kingdom.get("farmPetsPrompt"), str) and animal_kingdom["farmPetsPrompt"].strip():
        clips["learn.animalKingdom.farmPetsPrompt"] = animal_kingdom["farmPetsPrompt"].strip()
    ak_animals = _require_dict(animal_kingdom, "animals", f"{lang}.learn.animalKingdom")
    for ak_key in sorted(ak_animals.keys()):
        ak_obj = _require_dict(ak_animals, ak_key, f"{lang}.learn.animalKingdom.animals")
        clips[f"learn.animalKingdom.animals.{ak_key}"] = _require_str(
            ak_obj, "spoken", f"{lang}.learn.animalKingdom.animals.{ak_key}"
        )

    # 15. PR 8 — Real-Photo Puzzles, Stylus Tracing Studio & Offline Sticker Album (11 compact clips/lang)
    puzzles = _require_dict(play, "puzzles", f"{lang}.play")
    for p_key in ("prompt", "win", "peekSpoken"):
        clips[f"play.puzzles.{p_key}"] = _require_str(puzzles, p_key, f"{lang}.play.puzzles")

    tracing = _require_dict(create, "tracing", f"{lang}.create")
    for t_key in ("prompt", "win", "winLines", "winShapes"):
        clips[f"create.tracing.{t_key}"] = _require_str(tracing, t_key, f"{lang}.create.tracing")

    stickers = _require_dict(i18n_data, "stickers", lang)
    for s_key in ("welcome", "unlockedToast", "tapLocked", "sceneCleared"):
        clips[f"stickers.{s_key}"] = _require_str(stickers, s_key, f"{lang}.stickers")

    # 16. PR 9 — Wave 2: Memory Match, Logic Patterns & Connect-the-Dots 1–20 (minimal incremental clips)
    memory = _require_dict(play, "memory", f"{lang}.play")
    for m_key in ("prompt", "peekSpoken"):
        clips[f"play.memory.{m_key}"] = _require_str(memory, m_key, f"{lang}.play.memory")

    patterns = _require_dict(play, "patterns", f"{lang}.play")
    for pat_key in ("seqPrompt", "oddPrompt", "seqCorrect", "roundWin"):
        clips[f"play.patterns.{pat_key}"] = _require_str(patterns, pat_key, f"{lang}.play.patterns")
    pat_explain = _require_dict(patterns, "explain", f"{lang}.play.patterns")
    for grp_key in sorted(pat_explain.keys()):
        clips[f"play.patterns.explain.{grp_key}"] = _require_str(
            pat_explain, grp_key, f"{lang}.play.patterns.explain"
        )

    connect_dots = _require_dict(create, "connectDots", f"{lang}.create")
    for cd_key in ("prompt", "hintSpoken"):
        clips[f"create.connectDots.{cd_key}"] = _require_str(
            connect_dots, cd_key, f"{lang}.create.connectDots"
        )
    cd_figures = _require_dict(connect_dots, "figures", f"{lang}.create.connectDots")
    for fig_key in sorted(cd_figures.keys()):
        clips[f"create.connectDots.figures.{fig_key}"] = _require_str(
            cd_figures, fig_key, f"{lang}.create.connectDots.figures"
        )

    # 17. PR 10 — Wave 2: Music Studio, Visual Math up to 10 & Word Builder (minimal incremental clips)
    music_studio = _require_dict(create, "musicStudio", f"{lang}.create")
    for ms_key in ("prompt", "rhythmPrompt", "win"):
        clips[f"create.musicStudio.{ms_key}"] = _require_str(
            music_studio, ms_key, f"{lang}.create.musicStudio"
        )

    visual_math = _require_dict(learn, "visualMath", f"{lang}.learn")
    for vm_key in ("prompt", "zero", "plus", "minus", "equals", "roundWin"):
        clips[f"learn.visualMath.{vm_key}"] = _require_str(
            visual_math, vm_key, f"{lang}.learn.visualMath"
        )

    word_builder = _require_dict(learn, "wordBuilder", f"{lang}.learn")
    for wb_key in ("prompt", "roundWin"):
        clips[f"learn.wordBuilder.{wb_key}"] = _require_str(
            word_builder, wb_key, f"{lang}.learn.wordBuilder"
        )

    # 18. PR 11 — Wave 2 FINAL: Daily Mission & Gentle Screen-Time Timer (3 short clips/lang = 6 total)
    daily_mission = _require_dict(i18n_data, "dailyMission", lang)
    clips["dailyMission.completeSpoken"] = _require_str(
        daily_mission, "completeSpoken", f"{lang}.dailyMission"
    )

    timer = _require_dict(i18n_data, "timer", lang)
    for t_key in ("warning2m", "breakTime"):
        clips[f"timer.{t_key}"] = _require_str(timer, t_key, f"{lang}.timer")

    # 19. PR 12 — Wave 3: Sticker Sandbox & Break-Time Balloon Breathing (3 short clips/lang = 6 total)
    sticker_sandbox = _require_dict(create, "stickerSandbox", f"{lang}.create")
    for sb_key in ("prompt", "reward"):
        clips[f"create.stickerSandbox.{sb_key}"] = _require_str(
            sticker_sandbox, sb_key, f"{lang}.create.stickerSandbox"
        )
    clips["break.breathePrompt"] = _require_str(brk, "breathePrompt", f"{lang}.break")

    # 20. PR 13 — Wave 3: Dinosaurs & Fossil Dig, Seasons Dress-Up & Professions (34 clips/lang = 68 total)
    dinosaurs = _require_dict(explore, "dinosaurs", f"{lang}.explore")
    for d_key in ("prompt", "digPrompt", "digWin"):
        clips[f"explore.dinosaurs.{d_key}"] = _require_str(
            dinosaurs, d_key, f"{lang}.explore.dinosaurs"
        )
    dino_items = _require_dict(dinosaurs, "items", f"{lang}.explore.dinosaurs")
    for dino_key in sorted(dino_items.keys()):
        dino_obj = _require_dict(dino_items, dino_key, f"{lang}.explore.dinosaurs.items")
        d_name = _require_str(dino_obj, "name", f"{lang}.explore.dinosaurs.items.{dino_key}")
        d_fact = _require_str(dino_obj, "fact", f"{lang}.explore.dinosaurs.items.{dino_key}")
        clips[f"explore.dinosaurs.items.{dino_key}"] = f"{d_name}. {d_fact}"

    seasons_dressup = _require_dict(play, "seasonsDressup", f"{lang}.play")
    for sd_key in ("prompt", "tryAgain", "roundWin"):
        clips[f"play.seasonsDressup.{sd_key}"] = _require_str(
            seasons_dressup, sd_key, f"{lang}.play.seasonsDressup"
        )
    sd_prompts = _require_dict(seasons_dressup, "prompts", f"{lang}.play.seasonsDressup")
    for season_key in sorted(sd_prompts.keys()):
        clips[f"play.seasonsDressup.prompts.{season_key}"] = _require_str(
            sd_prompts, season_key, f"{lang}.play.seasonsDressup.prompts"
        )

    professions = _require_dict(learn, "professions", f"{lang}.learn")
    for pr_key in ("prompt", "quizPromptTool", "quizPromptWho", "roundWin"):
        clips[f"learn.professions.{pr_key}"] = _require_str(
            professions, pr_key, f"{lang}.learn.professions"
        )
    prof_items = _require_dict(professions, "items", f"{lang}.learn.professions")
    for prof_key in sorted(prof_items.keys()):
        prof_obj = _require_dict(prof_items, prof_key, f"{lang}.learn.professions.items")
        p_name = _require_str(prof_obj, "name", f"{lang}.learn.professions.items.{prof_key}")
        p_desc = _require_str(prof_obj, "desc", f"{lang}.learn.professions.items.{prof_key}")
        clips[f"learn.professions.items.{prof_key}"] = f"{p_name}. {p_desc}"

    # 21. PR 14 — Wave 3 FINAL: Interactive Bedtime Stories BG/EN (25 clips/lang = 50 total)
    bedtime = _require_dict(explore, "bedtimeStories", f"{lang}.explore")
    clips["explore.bedtimeStories.prompt"] = _require_str(
        bedtime, "prompt", f"{lang}.explore.bedtimeStories"
    )
    bedtime_stories = _require_dict(bedtime, "stories", f"{lang}.explore.bedtimeStories")
    for story_key in sorted(bedtime_stories.keys()):
        story_obj = _require_dict(
            bedtime_stories, story_key, f"{lang}.explore.bedtimeStories.stories"
        )
        clips[f"explore.bedtimeStories.stories.{story_key}.title"] = _require_str(
            story_obj, "title", f"{lang}.explore.bedtimeStories.stories.{story_key}"
        )
        story_scenes = _require_dict(
            story_obj, "scenes", f"{lang}.explore.bedtimeStories.stories.{story_key}"
        )
        for scene_key in sorted(story_scenes.keys()):
            clips[f"explore.bedtimeStories.stories.{story_key}.scenes.{scene_key}"] = _require_str(
                story_scenes,
                scene_key,
                f"{lang}.explore.bedtimeStories.stories.{story_key}.scenes",
            )

    # 22. PR 15 — Wave 4: Montessori Tangram & Color Mixing Lab (8 compact clips/lang = 16 total)
    tangram = _require_dict(play, "tangram", f"{lang}.play")
    clips["play.tangram.prompt"] = _require_str(tangram, "prompt", f"{lang}.play.tangram")

    color_lab = _require_dict(create, "colorLab", f"{lang}.create")
    clips["create.colorLab.prompt"] = _require_str(color_lab, "prompt", f"{lang}.create.colorLab")
    color_lab_colors = _require_dict(color_lab, "colors", f"{lang}.create.colorLab")
    for color_key in ("orange", "green", "purple", "pink", "lightBlue", "gray"):
        clips[f"create.colorLab.colors.{color_key}"] = _require_str(
            color_lab_colors, color_key, f"{lang}.create.colorLab.colors"
        )

    # 23. PR 16 — Wave 4 FINAL: Phonics & Syllable Train + Pre-Coding Robot Explorer (31 clips/lang = 62 total)
    phonics = _require_dict(learn, "phonics", f"{lang}.learn")
    for ph_key in ("promptInitial", "promptTrain", "roundWin"):
        clips[f"learn.phonics.{ph_key}"] = _require_str(phonics, ph_key, f"{lang}.learn.phonics")
    phonics_syllables = _require_dict(phonics, "syllables", f"{lang}.learn.phonics")
    for syl_key in sorted(phonics_syllables.keys()):
        clips[f"learn.phonics.syllables.{syl_key}"] = _require_str(
            phonics_syllables, syl_key, f"{lang}.learn.phonics.syllables"
        )

    robot_coder = _require_dict(play, "robotCoder", f"{lang}.play")
    for rc_key in ("prompt", "tryAgain", "levelWin", "hintSpoken"):
        clips[f"play.robotCoder.{rc_key}"] = _require_str(
            robot_coder, rc_key, f"{lang}.play.robotCoder"
        )

    # 24. PR 20 — Bilingual TTS for 16-Color Shared Palette + Magic Rainbow (13 new clips/lang = 26 total;
    # reuses existing create.colorLab.colors.{orange,purple,pink,gray} with zero duplicate MP3s)
    for color_key in ("red", "yellow", "brown", "black", "white"):
        clips[f"create.colorLab.colors.{color_key}"] = _require_str(
            color_lab_colors, color_key, f"{lang}.create.colorLab.colors"
        )
    palette = _require_dict(create, "palette", f"{lang}.create")
    palette_colors = _require_dict(palette, "colors", f"{lang}.create.palette")
    for p_key in (
        "light_green",
        "dark_green",
        "teal",
        "sky_blue",
        "blue",
        "peach",
        "light_brown",
        "rainbow",
    ):
        clips[f"create.palette.colors.{p_key}"] = _require_str(
            palette_colors, p_key, f"{lang}.create.palette.colors"
        )

    return dict(sorted(clips.items()))


async def synthesize_clip(
    edge_tts_mod: Any,
    text: str,
    voice: str,
    rate: str,
    dest_path: Path,
    semaphore: asyncio.Semaphore,
    force: bool,
    current_hash: str,
    previous_hash: str | None,
) -> bool:
    """Synthesize a single MP3 clip with retries and atomic file replacement.

    Returns True when newly synthesized, False when reused from existing file.
    """
    file_ready = dest_path.is_file() and dest_path.stat().st_size > 0
    hash_unchanged = previous_hash is None or previous_hash == current_hash
    if not force and file_ready and hash_unchanged:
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

    bg_non_alpha = {k for k in spoken_by_lang["bg"] if not k.startswith(ALPHA_PREFIX)}
    en_non_alpha = {k for k in spoken_by_lang["en"] if not k.startswith(ALPHA_PREFIX)}
    if bg_non_alpha != en_non_alpha:
        bg_only = sorted(bg_non_alpha - en_non_alpha)
        en_only = sorted(en_non_alpha - bg_non_alpha)
        print(
            f"[AudioPack] Spoken non-alphabet key mismatch! bg_only={bg_only}, en_only={en_only}",
            file=sys.stderr,
        )
        return 1

    for lang, expected_count in EXPECTED_ALPHA_COUNTS.items():
        actual_alpha = {k for k in spoken_by_lang[lang] if k.startswith(ALPHA_PREFIX)}
        expected_alpha = {f"{ALPHA_PREFIX}{i:02d}" for i in range(1, expected_count + 1)}
        if actual_alpha != expected_alpha:
            print(
                f"[AudioPack] Alphabet key mismatch for {lang}: expected {expected_count} "
                f"keys, got {len(actual_alpha)}.",
                file=sys.stderr,
            )
            return 1

    existing_hashes = _load_existing_hashes(MANIFEST_PATH)
    semaphore = asyncio.Semaphore(MAX_CONCURRENCY)
    tasks: list[asyncio.Task[bool]] = []
    manifest_clips: dict[str, dict[str, str]] = {"bg": {}, "en": {}}
    manifest_hashes: dict[str, dict[str, str]] = {"bg": {}, "en": {}}

    for lang in ("bg", "en"):
        voice = VOICE_CONFIG[lang]["voice"]
        default_rate = VOICE_CONFIG[lang]["rate"]
        for logical_key, text in spoken_by_lang[lang].items():
            rel_posix = f"assets/audio/{lang}/{logical_key}.mp3"
            rate = (
                BEDTIME_VOICE_RATES[lang]
                if logical_key.startswith(BEDTIME_AUDIO_PREFIX)
                else default_rate
            )
            short_hash = compute_text_hash(voice, rate, text)
            prev_hash = existing_hashes[lang].get(logical_key)
            manifest_clips[lang][logical_key] = rel_posix
            manifest_hashes[lang][logical_key] = short_hash
            dest_path = REPO_ROOT / rel_posix
            tasks.append(
                asyncio.create_task(
                    synthesize_clip(
                        edge_tts,
                        text,
                        voice,
                        rate,
                        dest_path,
                        semaphore,
                        force,
                        short_hash,
                        prev_hash if isinstance(prev_hash, str) else None,
                    )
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
        "version": 2,
        "voices": VOICE_CONFIG,
        "clips": manifest_clips,
        "hashes": manifest_hashes,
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
