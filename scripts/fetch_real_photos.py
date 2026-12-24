"""Build-time / developer-only real photograph fetcher & WebP optimizer.

Downloads strictly allowlisted, kid-friendly real photographs for all 111
Offline KidNet encyclopedia entries:
- 60 Animals (`assets/photos/animals/<id>.webp`)
- 25 Space Objects (`assets/photos/space/<id>.webp`: 9 Solar System + 16 Deep Space)
- 18 Vehicles & Machines (`assets/photos/vehicles/<id>.webp`)
- 8 Nature Wonders (`assets/photos/nature_wonders/<id>.webp`)

Sources & Licensing:
- Space entries query the official NASA Images API (Public Domain) first,
  falling back to Wikimedia Commons (`Public domain`, `CC0`, `CC BY`, `CC BY-SA`).
- Animals, Vehicles, and Nature Wonders resolve curated Wikimedia Commons
  featured/lead photographs via the official MediaWiki API (`prop=pageimages`
  + `commons.wikimedia.org` `prop=imageinfo&iiprop=url|extmetadata|mime|size`)
  with Wikimedia Commons `generator=search` as fallback, enforcing strict MIME
  (`image/jpeg`, `image/png`), minimum width (`>= 600px`), kid-safety keyword
  filtering, and strict license allowlisting.

Outputs (Strict Zero-External-URL Runtime Separation):
1. ``assets/photos/manifest.json`` — runtime manifest with local relative paths,
   dimensions, byte sizes, SHA-256 digests, and plain-text attribution credits
   (ZERO ``http://`` or ``https://`` URLs).
2. ``docs/PHOTO_ATTRIBUTION.md`` — complete repository license & source URL
   attribution table excluded from the GitHub Pages ``_site/`` runtime deploy.

IMPORTANT: This script is strictly a build-time developer tool and is NEVER
executed or contacted by the offline runtime application.

Windows 11 / Python 3.12+ native (zero Unix-only modules).
"""

from __future__ import annotations

import argparse
import hashlib
import html
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
PHOTOS_DIR = REPO_ROOT / "assets" / "photos"
MANIFEST_PATH = PHOTOS_DIR / "manifest.json"
ATTRIBUTION_PATH = REPO_ROOT / "docs" / "PHOTO_ATTRIBUTION.md"

USER_AGENT = (
    "OfflineKidNetPhotoBuilder/1.0 "
    "(https://github.com/GeorgiDechev/kidnet-offline; educational-offline-pwa)"
)

TARGET_WIDTH = 640
TARGET_HEIGHT = 480
WEBP_QUALITY = 76
WEBP_METHOD = 4

MIN_SOURCE_WIDTH = 600
MIN_SOURCE_HEIGHT = 380
MIN_ASPECT = 0.50
MAX_ASPECT = 2.65

REQUEST_SPACING_SEC = 0.45
MAX_RETRIES = 5
HTTP_TIMEOUT_SEC = 25

NASA_SEARCH_URL = "https://images-api.nasa.gov/search"
WIKIPEDIA_API_URL = "https://en.wikipedia.org/w/api.php"
COMMONS_API_URL = "https://commons.wikimedia.org/w/api.php"

URL_RE = re.compile(r"https?://\S+", re.IGNORECASE)
HTML_TAG_RE = re.compile(r"<[^>]+>")
WHITESPACE_RE = re.compile(r"\s+")

# Reject non-photographic, clinical, scary, or unsuitable Wikimedia/NASA results.
REJECT_TITLE_TOKENS = (
    ".svg",
    ".gif",
    ".tif",
    ".tiff",
    ".pdf",
    ".ogv",
    ".webm",
    "diagram",
    "chart",
    "graph",
    "schema",
    "schematic",
    "blueprint",
    "range_map",
    "distribution",
    "locator",
    "_map",
    " map",
    "logo",
    "icon",
    "emblem",
    "coat_of_arms",
    "coat of arms",
    "flag_of",
    "flag of",
    "stamp",
    "postage",
    "coin",
    "medal",
    "poster",
    "book",
    "page",
    "scan",
    "manuscript",
    "drawing",
    "illustration",
    "painting",
    "cartoon",
    "clipart",
    "etching",
    "engraving",
    "woodcut",
    "lithograph",
    "watercolor",
    "sketch",
    "skeleton",
    "skull",
    "fossil",
    "taxidermy",
    "stuffed",
    "specimen",
    "museum_specimen",
    "mounted",
    "anatomy",
    "dissection",
    "carcass",
    "dead",
    "roadkill",
    "slaughter",
    "butcher",
    "meat",
    "cooked",
    "steak",
    "bacon",
    "sausage",
    "burger",
    "hunting",
    "hunter",
    "trophy",
    "plush",
    "toy",
    "lego",
    "figurine",
    "statue",
    "sculpture",
    "monument",
    "memorial",
    "grave",
    "cemetery",
    "collage",
    "montage",
    "comparison",
    "warning_sign",
    "traffic_sign",
    "crash",
    "wreck",
    "accident",
    "destroyed",
    "ruins",
    "infographic",
    "artist_concept",
    "artist's_concept",
    "artist_impression",
    "artist's_impression",
    "istockphoto",
    "shutterstock",
    "getty",
    "watermark",
)

ALLOW_ARTIST_CONCEPT_IDS = {"black_hole", "milky_way", "supernova", "pluto"}

# Dinosaurs are prehistoric, so Wikimedia Commons life restorations and museum
# reconstructions naturally carry paleoart/model/skeleton keywords in filenames.
ALLOW_DINOSAUR_RECON_TOKENS = {
    "drawing",
    "illustration",
    "painting",
    "watercolor",
    "sketch",
    "skeleton",
    "skull",
    "fossil",
    "mounted",
    "statue",
    "sculpture",
    "artist_concept",
    "artist's_concept",
    "artist_impression",
    "artist's_impression",
}

ALLOWED_LICENSE_RE = re.compile(
    r"^(?:"
    r"public\s*domain|"
    r"pd(?:-[a-z0-9-]+)?|"
    r"cc0(?:\s*1\.0)?|"
    r"cc[-\s]by(?:[-\s]sa)?(?:[-\s]\d\.\d(?:\s*[a-z]{2})?)?"
    r")$",
    re.IGNORECASE,
)

FORBIDDEN_LICENSE_TOKENS = (
    "nc",
    "nd",
    "non-commercial",
    "noncommercial",
    "noderivs",
    "fair use",
    "copyrighted",
    "all rights reserved",
    "restricted",
    "permission",
)


@dataclass(frozen=True)
class PhotoSpec:
    """Specification for a single real-photo encyclopedia entry."""

    category: str
    item_id: str
    label: str
    wiki_titles: tuple[str, ...]
    queries: tuple[str, ...]
    prefer_nasa: bool = False

    @property
    def photo_key(self) -> str:
        return f"{self.category}.{self.item_id}"

    @property
    def rel_path(self) -> str:
        return f"assets/photos/{self.category}/{self.item_id}.webp"


# Complete curated catalog of strictly 111 real-photo entries:
# 60 Animals + 25 Space Objects + 18 Vehicles + 8 Nature Wonders = 111.
PHOTO_CATALOG: tuple[PhotoSpec, ...] = (
    # --- A. ANIMALS (60) ---
    # 1. Wild Mammals (14)
    PhotoSpec("animals", "lion", "Lion", ("Lion", "Panthera leo"), ("Panthera leo", "African lion")),
    PhotoSpec("animals", "elephant", "Elephant", ("African bush elephant", "Asian elephant"), ("Loxodonta africana", "African elephant")),
    PhotoSpec("animals", "bear", "Bear", ("Brown bear", "Grizzly bear"), ("Ursus arctos", "Brown bear")),
    PhotoSpec("animals", "dolphin", "Dolphin", ("Common bottlenose dolphin", "Bottlenose dolphin"), ("Tursiops truncatus", "Bottlenose dolphin")),
    PhotoSpec("animals", "giraffe", "Giraffe", ("Giraffe", "Masai giraffe"), ("Giraffa camelopardalis", "Giraffe")),
    PhotoSpec("animals", "tiger", "Tiger", ("Bengal tiger", "Tiger"), ("Panthera tigris", "Bengal tiger")),
    PhotoSpec("animals", "cheetah", "Cheetah", ("Cheetah", "Southeast African cheetah"), ("Acinonyx jubatus", "Cheetah")),
    PhotoSpec("animals", "panda", "Giant Panda", ("Giant panda", "Qinling panda"), ("Ailuropoda melanoleuca", "Giant panda")),
    PhotoSpec("animals", "kangaroo", "Kangaroo", ("Red kangaroo", "Eastern grey kangaroo"), ("Macropus rufus", "Kangaroo")),
    PhotoSpec("animals", "koala", "Koala", ("Koala",), ("Phascolarctos cinereus", "Koala")),
    PhotoSpec("animals", "hippo", "Hippopotamus", ("Hippopotamus",), ("Hippopotamus amphibius", "Hippopotamus")),
    PhotoSpec("animals", "rhino", "Rhinoceros", ("White rhinoceros", "Black rhinoceros"), ("Ceratotherium simum", "Rhinoceros")),
    PhotoSpec("animals", "zebra", "Zebra", ("Plains zebra", "Grévy's zebra"), ("Equus quagga", "Zebra")),
    PhotoSpec("animals", "wolf", "Wolf", ("Wolf", "Eurasian wolf"), ("Canis lupus", "Gray wolf")),
    # 2. Farm & Pets (10)
    PhotoSpec("animals", "dog", "Dog", ("Golden Retriever", "Labrador Retriever", "Dog"), ("Golden Retriever", "Domestic dog")),
    PhotoSpec("animals", "cat", "Cat", ("Tabby cat", "Cat", "European Shorthair"), ("Tabby cat", "Felis catus")),
    PhotoSpec("animals", "horse", "Horse", ("Horse", "Arabian horse", "Thoroughbred"), ("Equus caballus", "Horse pasture")),
    PhotoSpec("animals", "cow", "Cow", ("Dairy cattle", "Holstein Friesian", "Cattle"), ("Bos taurus", "Dairy cow")),
    PhotoSpec("animals", "sheep", "Sheep", ("Sheep", "Texel sheep", "Merino"), ("Ovis aries", "Sheep meadow")),
    PhotoSpec("animals", "pig", "Pig", ("Domestic pig", "Pig", "Yorkshire pig"), ("Sus scrofa domesticus", "Domestic pig")),
    PhotoSpec("animals", "rabbit", "Rabbit", ("European rabbit", "Domestic rabbit", "Rabbit"), ("Oryctolagus cuniculus", "Rabbit")),
    PhotoSpec("animals", "goat", "Goat", ("Goat", "Alpine goat", "Saanen goat"), ("Capra hircus", "Domestic goat")),
    PhotoSpec("animals", "rooster", "Rooster", ("Rooster", "Chicken", "Red junglefowl"), ("Rooster", "Gallus gallus")),
    PhotoSpec("animals", "duck", "Duck", ("Mallard", "Domestic duck", "Duck"), ("Anas platyrhynchos", "Mallard duck")),
    # 3. Birds (10)
    PhotoSpec("animals", "eagle", "Eagle", ("Bald eagle", "Golden eagle"), ("Haliaeetus leucocephalus", "Bald eagle")),
    PhotoSpec("animals", "penguin", "Penguin", ("Emperor penguin", "King penguin"), ("Aptenodytes forsteri", "Emperor penguin")),
    PhotoSpec("animals", "owl", "Owl", ("Eurasian eagle-owl", "Barn owl", "Snowy owl"), ("Bubo bubo", "Owl")),
    PhotoSpec("animals", "parrot", "Parrot", ("Scarlet macaw", "Blue-and-yellow macaw", "Parrot"), ("Ara macao", "Macaw parrot")),
    PhotoSpec("animals", "flamingo", "Flamingo", ("Greater flamingo", "American flamingo"), ("Phoenicopterus roseus", "Flamingo")),
    PhotoSpec("animals", "peacock", "Peacock", ("Indian peafowl", "Peafowl"), ("Pavo cristatus", "Peacock")),
    PhotoSpec("animals", "toucan", "Toucan", ("Toco toucan", "Keel-billed toucan"), ("Ramphastos toco", "Toucan")),
    PhotoSpec("animals", "stork", "Stork", ("White stork",), ("Ciconia ciconia", "White stork")),
    PhotoSpec("animals", "swan", "Swan", ("Mute swan", "Whooper swan"), ("Cygnus olor", "Mute swan")),
    PhotoSpec("animals", "woodpecker", "Woodpecker", ("Great spotted woodpecker", "Pileated woodpecker"), ("Dendrocopos major", "Woodpecker")),
    # 4. Reptiles & Amphibians (8)
    PhotoSpec("animals", "crocodile", "Crocodile", ("Nile crocodile", "Saltwater crocodile"), ("Crocodylus niloticus", "Crocodile")),
    PhotoSpec("animals", "turtle", "Turtle", ("Green sea turtle", "Hawksbill sea turtle"), ("Chelonia mydas", "Green sea turtle")),
    PhotoSpec("animals", "chameleon", "Chameleon", ("Veiled chameleon", "Panther chameleon", "Chameleon"), ("Chamaeleo calyptratus", "Chameleon")),
    PhotoSpec("animals", "frog", "Frog", ("Red-eyed tree frog", "European tree frog"), ("Agalychnis callidryas", "Tree frog")),
    PhotoSpec("animals", "iguana", "Iguana", ("Green iguana", "Iguana"), ("Iguana iguana", "Green iguana")),
    PhotoSpec("animals", "cobra", "Cobra", ("Indian cobra", "King cobra"), ("Naja naja", "Cobra")),
    PhotoSpec("animals", "salamander", "Salamander", ("Fire salamander", "Spotted salamander"), ("Salamandra salamandra", "Fire salamander")),
    PhotoSpec("animals", "gecko", "Gecko", ("Madagascar giant day gecko", "Leopard gecko", "Day gecko"), ("Phelsuma grandis", "Gecko")),
    # 5. Marine Life (10)
    PhotoSpec("animals", "shark", "Shark", ("Great white shark", "Whale shark", "Grey reef shark"), ("Carcharodon carcharias", "Shark")),
    PhotoSpec("animals", "octopus", "Octopus", ("Common octopus", "Giant Pacific octopus", "Octopus"), ("Octopus vulgaris", "Octopus")),
    PhotoSpec("animals", "whale", "Whale", ("Humpback whale", "Blue whale"), ("Megaptera novaeangliae", "Humpback whale")),
    PhotoSpec("animals", "clownfish", "Clownfish", ("Ocellaris clownfish", "Clownfish"), ("Amphiprion ocellaris", "Clownfish")),
    PhotoSpec("animals", "orca", "Orca", ("Orca",), ("Orcinus orca", "Killer whale")),
    PhotoSpec("animals", "seahorse", "Seahorse", ("Seahorse", "Lined seahorse", "Spotted seahorse"), ("Hippocampus", "Seahorse")),
    PhotoSpec("animals", "manta_ray", "Manta Ray", ("Giant oceanic manta ray", "Reef manta ray"), ("Mobula birostris", "Manta ray")),
    PhotoSpec("animals", "jellyfish", "Jellyfish", ("Pacific sea nettle", "Moon jelly", "Jellyfish"), ("Chrysaora fuscescens", "Jellyfish")),
    PhotoSpec("animals", "crab", "Crab", ("Sally Lightfoot crab", "Christmas Island red crab", "Crab"), ("Grapsus grapsus", "Crab")),
    PhotoSpec("animals", "seal", "Seal", ("Harbor seal", "Grey seal", "Harp seal"), ("Phoca vitulina", "Harbor seal")),
    # 6. Insects (8)
    PhotoSpec("animals", "bee", "Honeybee", ("Western honey bee", "Honey bee"), ("Apis mellifera", "Honey bee")),
    PhotoSpec("animals", "butterfly", "Butterfly", ("Monarch butterfly", "Old World swallowtail"), ("Danaus plexippus", "Butterfly")),
    PhotoSpec("animals", "ladybug", "Ladybug", ("Coccinella septempunctata", "Coccinellidae"), ("Coccinella septempunctata", "Ladybug")),
    PhotoSpec("animals", "ant", "Ant", ("Red wood ant", "Black garden ant", "Ant"), ("Formica rufa", "Ant")),
    PhotoSpec("animals", "dragonfly", "Dragonfly", ("Emperor dragonfly", "Four-spotted chaser", "Dragonfly"), ("Anax imperator", "Dragonfly")),
    PhotoSpec("animals", "grasshopper", "Grasshopper", ("Great green bush-cricket", "Grasshopper", "Meadow grasshopper"), ("Tettigonia viridissima", "Grasshopper")),
    PhotoSpec("animals", "firefly", "Firefly", ("Photinus pyralis", "Firefly", "Lampyris noctiluca"), ("Photinus pyralis", "Firefly")),
    PhotoSpec("animals", "stag_beetle", "Stag Beetle", ("Lucanus cervus", "Stag beetle"), ("Lucanus cervus", "Stag beetle")),
    # --- B. SPACE (25: 9 Solar System + 16 Deep Space) ---
    PhotoSpec("space", "sun", "The Sun", ("Sun",), ("SDO Sun full disk", "Solar Dynamics Observatory Sun"), prefer_nasa=True),
    PhotoSpec("space", "mercury", "Mercury", ("Mercury (planet)",), ("Planet Mercury MESSENGER",), prefer_nasa=False),
    PhotoSpec("space", "venus", "Venus", ("Venus",), ("Planet Venus Mariner 10",), prefer_nasa=False),
    PhotoSpec("space", "earth", "Earth", ("The Blue Marble", "Earth"), ("Blue Marble Earth Apollo 17",), prefer_nasa=False),
    PhotoSpec("space", "mars", "Mars", ("Mars",), ("Mars Hubble opposition", "Planet Mars Viking mosaic"), prefer_nasa=True),
    PhotoSpec("space", "jupiter", "Jupiter", ("Jupiter",), ("Jupiter Hubble portrait", "Planet Jupiter Great Red Spot"), prefer_nasa=True),
    PhotoSpec("space", "saturn", "Saturn", ("Saturn",), ("Saturn Cassini rings natural color", "Saturn Equinox Cassini"), prefer_nasa=True),
    PhotoSpec("space", "uranus", "Uranus", ("Uranus",), ("Uranus Voyager 2 full disk", "Planet Uranus Voyager"), prefer_nasa=True),
    PhotoSpec("space", "neptune", "Neptune", ("Neptune",), ("Neptune Voyager 2 full disk", "Planet Neptune Voyager"), prefer_nasa=True),
    # Deep Space (16: 10 existing + 6 new)
    PhotoSpec("space", "moon", "The Moon", ("Moon", "Full moon"), ("Full Moon Apollo lunar", "Moon full disk NASA"), prefer_nasa=True),
    PhotoSpec("space", "pluto", "Pluto", ("Pluto",), ("Pluto New Horizons Tombaugh Regio", "Pluto full disk New Horizons"), prefer_nasa=True),
    PhotoSpec("space", "comet", "Comet", ("Comet NEOWISE", "Comet Hale-Bopp"), ("Comet NEOWISE", "Comet Hale-Bopp"), prefer_nasa=True),
    PhotoSpec("space", "asteroid", "Asteroid", ("101955 Bennu", "4 Vesta"), ("Asteroid Bennu",), prefer_nasa=False),
    PhotoSpec("space", "black_hole", "Black Hole", ("Black hole", "Sagittarius A*"), ("Event Horizon Telescope M87 black hole",), prefer_nasa=False),
    PhotoSpec("space", "milky_way", "Milky Way Galaxy", ("Milky Way",), ("Milky Way night sky", "Milky Way galactic center"), prefer_nasa=True),
    PhotoSpec("space", "nebula", "Nebula", ("Carina Nebula", "Orion Nebula"), ("Carina Nebula James Webb", "Orion Nebula Hubble"), prefer_nasa=True),
    PhotoSpec("space", "supernova", "Supernova", ("Crab Nebula", "Cassiopeia A"), ("Crab Nebula Hubble", "Cassiopeia A supernova"), prefer_nasa=True),
    PhotoSpec("space", "mars_rover", "Mars Rover", ("Perseverance (rover)", "Curiosity (rover)"), ("Perseverance Mars rover selfie", "Curiosity Mars rover selfie"), prefer_nasa=True),
    PhotoSpec("space", "space_station", "Space Station", ("International Space Station",), ("International Space Station orbit Earth",), prefer_nasa=False),
    PhotoSpec("space", "aurora", "Aurora Borealis", ("Aurora",), ("Aurora Borealis International Space Station", "Aurora northern lights"), prefer_nasa=True),
    PhotoSpec("space", "solar_eclipse", "Solar Eclipse", ("Solar eclipse", "Solar eclipse of August 21, 2017"), ("Total solar eclipse corona", "Solar eclipse diamond ring"), prefer_nasa=True),
    PhotoSpec("space", "andromeda", "Andromeda Galaxy", ("Andromeda Galaxy",), ("Andromeda Galaxy M31",), prefer_nasa=False),
    PhotoSpec("space", "james_webb", "James Webb Space Telescope", ("James Webb Space Telescope",), ("James Webb Space Telescope golden mirror",), prefer_nasa=False),
    PhotoSpec("space", "astronaut_spacewalk", "Astronaut Spacewalk", ("Bruce McCandless II", "Extravehicular activity"), ("Astronaut spacewalk EVA",), prefer_nasa=False),
    PhotoSpec("space", "meteor_shower", "Meteor Shower", ("Perseids", "Meteor shower"), ("Perseid meteor shower", "Perseids night sky"), prefer_nasa=True),
    # --- C. VEHICLES & MACHINES (18: 8 existing + 10 new) ---
    PhotoSpec("vehicles", "fire_truck", "Fire Truck", ("Fire engine", "Firefighting apparatus"), ("Fire engine", "Fire truck")),
    PhotoSpec("vehicles", "police_car", "Police Car", ("Police car", "Patrol car"), ("Police car", "Police cruiser")),
    PhotoSpec("vehicles", "excavator", "Excavator", ("Excavator", "Compact excavator"), ("Excavator", "Hydraulic excavator")),
    PhotoSpec("vehicles", "train", "Train", ("High-speed rail", "Passenger train", "Train"), ("Passenger train", "High-speed train")),
    PhotoSpec("vehicles", "airplane", "Airplane", ("Airliner", "Boeing 787 Dreamliner", "Airbus A350"), ("Airliner", "Passenger airplane")),
    PhotoSpec("vehicles", "boat", "Boat", ("Sailboat", "Yacht", "Boat"), ("Sailboat", "Sailing boat")),
    PhotoSpec("vehicles", "rocket", "Rocket", ("Space Launch System", "Falcon 9", "Saturn V"), ("Artemis SLS rocket launch", "Space Shuttle liftoff"), prefer_nasa=True),
    PhotoSpec("vehicles", "bicycle", "Bicycle", ("Bicycle", "Utility bicycle", "Road bicycle"), ("Bicycle", "City bicycle")),
    PhotoSpec("vehicles", "ambulance", "Ambulance", ("Ambulance", "Emergency medical services"), ("Ambulance", "Emergency ambulance")),
    PhotoSpec("vehicles", "tractor", "Tractor", ("Tractor", "Agricultural machinery"), ("Tractor", "Farm tractor")),
    PhotoSpec("vehicles", "dump_truck", "Dump Truck", ("Dump truck", "Haul truck"), ("Dump truck", "Haul truck")),
    PhotoSpec("vehicles", "crane", "Crane", ("Crane (machine)", "Tower crane", "Mobile crane"), ("Tower crane", "Construction crane")),
    PhotoSpec("vehicles", "helicopter", "Helicopter", ("Helicopter", "Air ambulance", "Eurocopter EC145"), ("Rescue helicopter", "Helicopter")),
    PhotoSpec("vehicles", "submarine", "Submarine", ("Submersible", "Alvin (DSV-2)", "Submarine"), ("Submersible", "Yellow submarine")),
    PhotoSpec("vehicles", "motorcycle", "Motorcycle", ("BMW R1200GS", "Ducati Monster", "Motorcycle"), ("Motorcycle", "Motorbike")),
    PhotoSpec("vehicles", "tram", "Tram", ("Tram", "Trams in Sofia", "Trams in Prague"), ("City tram", "Tramway")),
    PhotoSpec("vehicles", "snowplow", "Snowplow", ("Snowplow", "Winter service vehicle"), ("Snowplow", "Snow plow")),
    PhotoSpec("vehicles", "hot_air_balloon", "Hot Air Balloon", ("Hot air balloon", "Hot air ballooning"), ("Hot air balloon", "Hot air balloons")),
    # --- D. NATURE WONDERS (8) ---
    PhotoSpec("nature_wonders", "volcano", "Volcano", ("Volcano", "Mount Etna", "Kīlauea"), ("Volcano eruption", "Mount Etna")),
    PhotoSpec("nature_wonders", "waterfall", "Waterfall", ("Iguazu Falls", "Skógafoss", "Waterfall"), ("Iguazu Falls", "Waterfall")),
    PhotoSpec("nature_wonders", "rainbow", "Rainbow", ("Rainbow",), ("Double rainbow", "Rainbow landscape")),
    PhotoSpec("nature_wonders", "desert", "Desert", ("Sahara", "Sossusvlei", "Desert"), ("Sahara sand dunes", "Namib desert")),
    PhotoSpec("nature_wonders", "coral_reef", "Coral Reef", ("Coral reef", "Coral"), ("Coral reef", "Coral")),
    PhotoSpec("nature_wonders", "rainforest", "Rainforest", ("Amazon rainforest", "Tropical rainforest", "Rainforest"), ("Amazon rainforest", "Tropical rainforest")),
    PhotoSpec("nature_wonders", "glacier", "Glacier", ("Perito Moreno Glacier", "Glacier"), ("Perito Moreno Glacier", "Blue glacier")),
    PhotoSpec("nature_wonders", "mountain", "Mountain", ("Matterhorn", "Mount Fuji"), ("Matterhorn", "Snow mountain")),
    # --- E. DINOSAURS & PREHISTORIC REPTILES (12 — PR #13 Wave 3) ---
    PhotoSpec("dinosaurs", "trex", "Tyrannosaurus Rex", ("Tyrannosaurus",), ("Tyrannosaurus rex life restoration", "Tyrannosaurus rex model museum")),
    PhotoSpec("dinosaurs", "triceratops", "Triceratops", ("Triceratops",), ("Triceratops life restoration", "Triceratops dinosaur model")),
    PhotoSpec("dinosaurs", "stegosaurus", "Stegosaurus", ("Stegosaurus",), ("Stegosaurus life restoration", "Stegosaurus dinosaur model")),
    PhotoSpec("dinosaurs", "brachiosaurus", "Brachiosaurus", ("Brachiosaurus",), ("Brachiosaurus life restoration", "Brachiosaurus dinosaur")),
    PhotoSpec("dinosaurs", "velociraptor", "Velociraptor", ("Velociraptor",), ("Velociraptor life restoration", "Velociraptor dinosaur")),
    PhotoSpec("dinosaurs", "ankylosaurus", "Ankylosaurus", ("Ankylosaurus",), ("Ankylosaurus life restoration", "Ankylosaurus dinosaur")),
    PhotoSpec("dinosaurs", "diplodocus", "Diplodocus", ("Diplodocus",), ("Diplodocus life restoration", "Diplodocus dinosaur")),
    PhotoSpec("dinosaurs", "spinosaurus", "Spinosaurus", ("Spinosaurus",), ("Spinosaurus life restoration", "Spinosaurus dinosaur")),
    PhotoSpec("dinosaurs", "pteranodon", "Pteranodon", ("Pteranodon",), ("Pteranodon life restoration", "Pteranodon museum")),
    PhotoSpec("dinosaurs", "parasaurolophus", "Parasaurolophus", ("Parasaurolophus",), ("Parasaurolophus life restoration", "Parasaurolophus dinosaur")),
    PhotoSpec("dinosaurs", "plesiosaurus", "Plesiosaurus", ("Plesiosaurus", "Plesiosauria"), ("Plesiosaurus life restoration", "Plesiosaur museum")),
    PhotoSpec("dinosaurs", "iguanodon", "Iguanodon", ("Iguanodon",), ("Iguanodon life restoration", "Iguanodon dinosaur")),
)


class RateLimitedFetcher:
    """Polite HTTP client with compliant User-Agent, pacing, and exponential backoff."""

    def __init__(self, spacing_sec: float = REQUEST_SPACING_SEC) -> None:
        self._spacing_sec = spacing_sec
        self._last_request_ts = 0.0

    def _pace(self) -> None:
        now = time.monotonic()
        elapsed = now - self._last_request_ts
        if elapsed < self._spacing_sec:
            time.sleep(self._spacing_sec - elapsed)
        self._last_request_ts = time.monotonic()

    def get_bytes(self, url: str) -> bytes:
        last_err: Exception | None = None
        for attempt in range(1, MAX_RETRIES + 1):
            self._pace()
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": USER_AGENT,
                    "Accept": "application/json, image/*;q=0.9, */*;q=0.5",
                },
            )
            try:
                with urllib.request.urlopen(req, timeout=HTTP_TIMEOUT_SEC) as resp:
                    return resp.read()
            except urllib.error.HTTPError as exc:
                last_err = exc
                if exc.code in (429, 500, 502, 503, 504):
                    retry_after = exc.headers.get("Retry-After")
                    wait_sec = (
                        float(retry_after)
                        if retry_after and retry_after.isdigit()
                        else (1.5 * (2 ** (attempt - 1)))
                    )
                    wait_sec = min(wait_sec, 20.0)
                    print(
                        f"  [retry {attempt}/{MAX_RETRIES}] HTTP {exc.code} sleeping {wait_sec:.1f}s",
                        file=sys.stderr,
                        flush=True,
                    )
                    time.sleep(wait_sec)
                    continue
                raise
            except (urllib.error.URLError, TimeoutError, OSError) as exc:
                last_err = exc
                wait_sec = min(1.5 * (2 ** (attempt - 1)), 15.0)
                print(
                    f"  [retry {attempt}/{MAX_RETRIES}] Network error ({exc}) sleeping {wait_sec:.1f}s",
                    file=sys.stderr,
                    flush=True,
                )
                time.sleep(wait_sec)

        raise RuntimeError(f"HTTP fetch failed after {MAX_RETRIES} retries for {url}: {last_err}")

    def get_json(self, url: str) -> dict[str, Any]:
        raw = self.get_bytes(url)
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict):
            raise ValueError(f"Expected JSON object from {url}")
        return data


def clean_plain_text(raw: str) -> str:
    """Strip HTML tags, entities, and any URLs to produce safe plain-text credits."""
    text = HTML_TAG_RE.sub(" ", raw or "")
    text = html.unescape(text)
    text = URL_RE.sub("", text)
    text = text.replace("|", "/")
    text = WHITESPACE_RE.sub(" ", text).strip(" -;,./")
    return text


def is_valid_webp_file(path: Path) -> bool:
    """Return True if path exists, is non-empty, and has valid RIFF....WEBP magic bytes."""
    if not path.is_file():
        return False
    try:
        header = path.read_bytes()[:12]
    except OSError:
        return False
    return len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP"


def is_allowed_commons_license(license_short: str, license_code: str = "") -> str | None:
    """Return normalized license label if allowlisted, or None if rejected."""
    combined = f"{license_short} {license_code}".strip().lower()
    if not combined:
        return None
    for forbidden in FORBIDDEN_LICENSE_TOKENS:
        if re.search(rf"\b{re.escape(forbidden)}\b", combined):
            return None

    short_clean = clean_plain_text(license_short)
    if not short_clean:
        return None
    if ALLOWED_LICENSE_RE.match(short_clean):
        return short_clean

    low = short_clean.lower()
    if low.startswith("public domain") or low.startswith("pd-") or low == "pd":
        return "Public domain"
    if low.startswith("cc0"):
        return "CC0"
    if re.match(r"^cc[\s-]by(?:[\s-]sa)?[\s-]\d\.\d", low):
        return short_clean
    return None


DINOSAUR_TITLE_STEMS: dict[str, tuple[str, ...]] = {
    "trex": ("tyrannosaur", "t-rex", "t_rex", "trex", "sue_"),
    "triceratops": ("triceratops",),
    "stegosaurus": ("stegosaur",),
    "brachiosaurus": ("brachiosaur", "giraffatitan"),
    "velociraptor": ("velociraptor",),
    "ankylosaurus": ("ankylosaur",),
    "diplodocus": ("diplodoc",),
    "spinosaurus": ("spinosaur",),
    "pteranodon": ("pteranodon",),
    "parasaurolophus": ("parasauroloph",),
    "plesiosaurus": ("plesiosaur",),
    "iguanodon": ("iguanodon",),
}


def is_title_kid_friendly_photo(title: str, item_id: str, category: str = "") -> bool:
    """Filter out maps, diagrams, skeletons, logos, and unsuitable images by title."""
    low = title.lower()
    if category == "dinosaurs":
        stems = DINOSAUR_TITLE_STEMS.get(item_id)
        if stems and not any(stem in low for stem in stems):
            return False
    for token in REJECT_TITLE_TOKENS:
        if category == "dinosaurs" and token in ALLOW_DINOSAUR_RECON_TOKENS:
            continue
        if token in (
            "artist_concept",
            "artist's_concept",
            "artist_impression",
            "artist's_impression",
        ):
            if item_id in ALLOW_ARTIST_CONCEPT_IDS:
                continue
        if token in low:
            return False
    return True


@dataclass
class PhotoCandidate:
    title: str
    image_url: str
    source_page_url: str
    author: str
    license_label: str
    width: int
    height: int
    score: float


def _parse_commons_page_to_candidate(
    page: dict[str, Any],
    spec: PhotoSpec,
    base_score: float,
) -> PhotoCandidate | None:
    """Validate a single Wikimedia Commons File page and convert to PhotoCandidate."""
    title = str(page.get("title", "")).strip()
    if not title or not is_title_kid_friendly_photo(title, spec.item_id, spec.category):
        return None

    imageinfo_list = page.get("imageinfo")
    if not isinstance(imageinfo_list, list) or not imageinfo_list:
        return None
    info = imageinfo_list[0]
    if not isinstance(info, dict):
        return None

    mime = str(info.get("mime", "")).lower()
    if mime not in ("image/jpeg", "image/png"):
        return None

    width = int(info.get("width") or 0)
    height = int(info.get("height") or 0)
    if width < MIN_SOURCE_WIDTH or height < MIN_SOURCE_HEIGHT:
        return None

    aspect = width / float(height)
    if aspect < MIN_ASPECT or aspect > MAX_ASPECT:
        return None

    extmeta = info.get("extmetadata")
    if not isinstance(extmeta, dict):
        return None

    lic_short = str(extmeta.get("LicenseShortName", {}).get("value", ""))
    lic_code = str(extmeta.get("License", {}).get("value", ""))
    usage_terms = str(extmeta.get("UsageTerms", {}).get("value", ""))
    if any(tok in usage_terms.lower() for tok in ("non-commercial", "noderivs", "fair use")):
        return None

    normalized_license = is_allowed_commons_license(lic_short, lic_code)
    if not normalized_license:
        return None

    artist_raw = str(extmeta.get("Artist", {}).get("value", ""))
    credit_raw = str(extmeta.get("Credit", {}).get("value", ""))
    author = (
        clean_plain_text(artist_raw)
        or clean_plain_text(credit_raw)
        or "Wikimedia Commons contributor"
    )
    if len(author) > 72:
        author = author[:69].rstrip() + "..."

    download_url = str(info.get("thumburl") or info.get("url") or "")
    source_page_url = str(
        info.get("descriptionurl")
        or f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}"
    )
    if not download_url:
        return None

    aspect_penalty = abs(aspect - (TARGET_WIDTH / TARGET_HEIGHT)) * 10.0
    jpeg_bonus = 6.0 if mime == "image/jpeg" else 0.0
    dino_bonus = 0.0
    if spec.category == "dinosaurs":
        low_title = title.lower()
        if any(tok in low_title for tok in ("restoration", "reconstruction", "life", "model", "statue")):
            dino_bonus += 12.0
        if any(tok in low_title for tok in ("skull", "tooth", "teeth", "bone", "footprint")):
            dino_bonus -= 18.0
    score = base_score - aspect_penalty + jpeg_bonus + dino_bonus

    clean_title = title.removeprefix("File:")
    clean_title = re.sub(r"\.[a-zA-Z0-9]+$", "", clean_title).replace("_", " ").strip()

    return PhotoCandidate(
        title=clean_title[:100] or spec.label,
        image_url=download_url,
        source_page_url=source_page_url,
        author=author,
        license_label=normalized_license,
        width=width,
        height=height,
        score=score,
    )


def fetch_commons_file_metadata(
    fetcher: RateLimitedFetcher,
    file_titles: list[str],
    spec: PhotoSpec,
    base_score: float = 110.0,
) -> list[PhotoCandidate]:
    """Fetch exact Commons imageinfo + extmetadata for a list of File: titles (no CirrusSearch)."""
    if not file_titles:
        return []
    params = urllib.parse.urlencode(
        {
            "action": "query",
            "format": "json",
            "redirects": "1",
            "titles": "|".join(file_titles[:20]),
            "prop": "imageinfo",
            "iiprop": "url|extmetadata|mime|size",
            "iiurlwidth": "960",
        }
    )
    url = f"{COMMONS_API_URL}?{params}"
    try:
        payload = fetcher.get_json(url)
    except Exception as exc:  # noqa: BLE001
        print(f"  [Commons info warn] {exc}", file=sys.stderr, flush=True)
        return []

    pages = payload.get("query", {}).get("pages", {})
    if not isinstance(pages, dict):
        return []

    # Preserve input order preference (earlier titles get higher base score).
    order_map = {t.lower().replace("_", " "): idx for idx, t in enumerate(file_titles)}
    candidates: list[PhotoCandidate] = []
    for page in pages.values():
        if not isinstance(page, dict) or "missing" in page:
            continue
        norm_title = str(page.get("title", "")).lower().replace("_", " ")
        rank = order_map.get(norm_title, 10)
        cand = _parse_commons_page_to_candidate(page, spec, base_score - rank * 3.0)
        if cand:
            candidates.append(cand)
    candidates.sort(key=lambda c: c.score, reverse=True)
    return candidates


def search_wikipedia_curated_candidates(
    fetcher: RateLimitedFetcher,
    spec: PhotoSpec,
) -> list[PhotoCandidate]:
    """Resolve curated Wikimedia Commons lead & article photos from Wikipedia titles."""
    if not spec.wiki_titles:
        return []

    params = urllib.parse.urlencode(
        {
            "action": "query",
            "format": "json",
            "redirects": "1",
            "titles": "|".join(spec.wiki_titles),
            "prop": "pageimages|images",
            "piprop": "name",
            "imlimit": "20",
        }
    )
    url = f"{WIKIPEDIA_API_URL}?{params}"
    try:
        payload = fetcher.get_json(url)
    except Exception as exc:  # noqa: BLE001
        print(f"  [Wikipedia warn] {exc}", file=sys.stderr, flush=True)
        return []

    pages = payload.get("query", {}).get("pages", {})
    if not isinstance(pages, dict):
        return []

    lead_files: list[str] = []
    extra_files: list[str] = []
    seen: set[str] = set()

    for page in pages.values():
        if not isinstance(page, dict):
            continue
        lead = page.get("pageimage")
        if isinstance(lead, str) and lead.lower().endswith((".jpg", ".jpeg", ".png")):
            ft = f"File:{lead}"
            if ft.lower() not in seen and is_title_kid_friendly_photo(ft, spec.item_id, spec.category):
                seen.add(ft.lower())
                lead_files.append(ft)

        for img in page.get("images") or []:
            if not isinstance(img, dict):
                continue
            ft = str(img.get("title", ""))
            if not ft.lower().endswith((".jpg", ".jpeg", ".png")):
                continue
            if ft.lower() in seen or not is_title_kid_friendly_photo(ft, spec.item_id, spec.category):
                continue
            seen.add(ft.lower())
            extra_files.append(ft)

    candidates: list[PhotoCandidate] = []
    if lead_files:
        candidates.extend(fetch_commons_file_metadata(fetcher, lead_files, spec, base_score=120.0))
    if (not candidates or spec.category == "dinosaurs") and extra_files:
        candidates.extend(fetch_commons_file_metadata(fetcher, extra_files[:18], spec, base_score=115.0))
    candidates.sort(key=lambda c: c.score, reverse=True)
    return candidates


def search_nasa_candidates(fetcher: RateLimitedFetcher, spec: PhotoSpec) -> list[PhotoCandidate]:
    """Query NASA Images API for public-domain space photography."""
    candidates: list[PhotoCandidate] = []
    seen_urls: set[str] = set()

    for q_idx, query in enumerate(spec.queries):
        params = urllib.parse.urlencode(
            {
                "q": query,
                "media_type": "image",
                "page": 1,
                "page_size": 12,
            }
        )
        url = f"{NASA_SEARCH_URL}?{params}"
        try:
            payload = fetcher.get_json(url)
        except Exception as exc:  # noqa: BLE001
            print(f"  [NASA warn] Query '{query}' failed: {exc}", file=sys.stderr, flush=True)
            continue

        items = payload.get("collection", {}).get("items", [])
        if not isinstance(items, list):
            continue

        for rank, item in enumerate(items[:8]):
            if not isinstance(item, dict):
                continue
            data_list = item.get("data") or []
            links = item.get("links") or []
            if not data_list or not links:
                continue
            meta = data_list[0] if isinstance(data_list[0], dict) else {}
            title = clean_plain_text(str(meta.get("title", "")))
            desc = clean_plain_text(str(meta.get("description", "")))
            nasa_id = str(meta.get("nasa_id", "")).strip()
            if not title or not nasa_id:
                continue

            if not is_title_kid_friendly_photo(title, spec.item_id):
                continue
            combined_check = f"{title} {desc[:200]}"
            if "all rights reserved" in combined_check.lower() or "©" in combined_check:
                continue

            thumb_href = ""
            for link in links:
                if isinstance(link, dict) and link.get("render") == "image":
                    href = str(link.get("href", ""))
                    if href.lower().endswith((".jpg", ".jpeg", ".png")):
                        thumb_href = href
                        break
            if not thumb_href:
                continue

            candidate_img_url = thumb_href
            if "~thumb." in thumb_href:
                candidate_img_url = thumb_href.replace("~thumb.", "~medium.")
            elif "~small." in thumb_href:
                candidate_img_url = thumb_href.replace("~small.", "~medium.")

            if candidate_img_url in seen_urls:
                continue
            seen_urls.add(candidate_img_url)

            center = clean_plain_text(str(meta.get("center", "")))
            photographer = clean_plain_text(
                str(meta.get("photographer") or meta.get("secondary_creator") or "")
            )
            if photographer and "nasa" not in photographer.lower():
                author = f"NASA / {photographer}"
            elif center:
                author = f"NASA/{center}"
            else:
                author = "NASA"

            source_page = f"https://images.nasa.gov/details/{urllib.parse.quote(nasa_id)}"
            score = 105.0 - q_idx * 14.0 - rank * 2.5
            candidates.append(
                PhotoCandidate(
                    title=title[:100],
                    image_url=candidate_img_url,
                    source_page_url=source_page,
                    author=author[:80],
                    license_label="Public domain (NASA)",
                    width=0,
                    height=0,
                    score=score,
                )
            )
            if len(candidates) >= 5:
                return candidates

    return candidates


def search_commons_candidates(fetcher: RateLimitedFetcher, spec: PhotoSpec) -> list[PhotoCandidate]:
    """Fallback: query Wikimedia Commons MediaWiki generator=search API."""
    candidates: list[PhotoCandidate] = []
    seen_titles: set[str] = set()

    for q_idx, query in enumerate(spec.queries):
        params = urllib.parse.urlencode(
            {
                "action": "query",
                "format": "json",
                "generator": "search",
                "gsrnamespace": "6",
                "gsrsearch": f"filetype:bitmap {query}",
                "gsrlimit": "12",
                "prop": "imageinfo",
                "iiprop": "url|extmetadata|mime|size",
                "iiurlwidth": "960",
            }
        )
        url = f"{COMMONS_API_URL}?{params}"
        try:
            payload = fetcher.get_json(url)
        except Exception as exc:  # noqa: BLE001
            print(f"  [Commons warn] Query '{query}' failed: {exc}", file=sys.stderr, flush=True)
            continue

        if "error" in payload:
            code = payload["error"].get("code", "unknown")
            print(f"  [Commons search error] {code}; skipping search fallback.", file=sys.stderr, flush=True)
            break

        pages = payload.get("query", {}).get("pages", {})
        if not isinstance(pages, dict):
            continue

        ordered_pages = sorted(
            (p for p in pages.values() if isinstance(p, dict)),
            key=lambda p: int(p.get("index", 999)),
        )
        for rank, page in enumerate(ordered_pages):
            title = str(page.get("title", "")).strip()
            if not title or title in seen_titles:
                continue
            seen_titles.add(title)
            cand = _parse_commons_page_to_candidate(page, spec, 90.0 - q_idx * 12.0 - rank * 2.0)
            if cand:
                candidates.append(cand)

        if len(candidates) >= 4:
            break

    candidates.sort(key=lambda c: c.score, reverse=True)
    return candidates


def download_and_convert_webp(
    fetcher: RateLimitedFetcher,
    candidate: PhotoCandidate,
    dest_path: Path,
    is_space: bool,
) -> tuple[int, str]:
    """Download candidate image, validate dimensions, fit to 640x480 WebP, return (bytes, sha256)."""
    from PIL import Image, ImageOps  # type: ignore[import-not-found]

    raw = fetcher.get_bytes(candidate.image_url)
    with Image.open(io.BytesIO(raw)) as img:
        img = ImageOps.exif_transpose(img)
        src_w, src_h = img.size
        if src_w < MIN_SOURCE_WIDTH or src_h < MIN_SOURCE_HEIGHT:
            raise ValueError(f"Downloaded image too small: {src_w}x{src_h}")
        aspect = src_w / float(src_h)
        if aspect < MIN_ASPECT or aspect > MAX_ASPECT:
            raise ValueError(f"Downloaded image extreme aspect ratio: {aspect:.2f}")

        if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
            bg_color = (15, 23, 42) if is_space else (248, 250, 252)
            rgba = img.convert("RGBA")
            canvas = Image.new("RGB", rgba.size, bg_color)
            canvas.paste(rgba, mask=rgba.split()[-1])
            rgb_img = canvas
        else:
            rgb_img = img.convert("RGB")

        fitted = ImageOps.fit(
            rgb_img,
            (TARGET_WIDTH, TARGET_HEIGHT),
            method=Image.Resampling.LANCZOS,
            centering=(0.5, 0.5),
        )

        dest_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = dest_path.with_suffix(".webp.tmp")
        fitted.save(
            tmp_path,
            format="WEBP",
            quality=WEBP_QUALITY,
            method=WEBP_METHOD,
        )

    if not is_valid_webp_file(tmp_path):
        tmp_path.unlink(missing_ok=True)
        raise RuntimeError(f"Generated invalid WebP for {dest_path.name}")

    tmp_path.replace(dest_path)
    webp_bytes = dest_path.read_bytes()
    digest = hashlib.sha256(webp_bytes).hexdigest()
    return len(webp_bytes), digest


def load_existing_manifest(path: Path) -> dict[str, dict[str, Any]]:
    """Read previously stored runtime manifest entries if present."""
    if not path.is_file():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    photos = data.get("photos")
    return photos if isinstance(photos, dict) else {}


def load_existing_attribution(path: Path) -> dict[str, dict[str, str]]:
    """Parse existing docs/PHOTO_ATTRIBUTION.md rows so incremental runs stay 100% offline."""
    rows: dict[str, dict[str, str]] = {}
    if not path.is_file():
        return rows
    try:
        text = path.read_text(encoding="utf-8")
    except OSError:
        return rows

    for line in text.splitlines():
        if not line.startswith("|"):
            continue
        parts = [p.strip() for p in line.strip("|").split("|")]
        if len(parts) < 7 or not parts[0].isdigit():
            continue
        photo_key = parts[1].strip("` ")
        title = parts[3]
        author = parts[4]
        license_label = parts[5]
        source_cell = parts[6]
        url_match = re.search(r"\((https?://[^)]+)\)", source_cell)
        source_url = url_match.group(1) if url_match else source_cell
        if photo_key:
            rows[photo_key] = {
                "title": title,
                "author": author,
                "license": license_label,
                "source_url": source_url,
            }
    return rows


def format_credit(author: str, license_label: str) -> str:
    """Build a concise, URL-free attribution string safe for runtime manifest.json."""
    safe_author = clean_plain_text(author) or "NASA / Wikimedia"
    safe_license = clean_plain_text(license_label) or "Public domain"
    credit = f"{safe_author} ({safe_license})"
    if URL_RE.search(credit):
        credit = URL_RE.sub("", credit).strip()
    return credit


def write_attribution_doc(records: list[dict[str, str]]) -> None:
    """Write docs/PHOTO_ATTRIBUTION.md with full license & source URL compliance."""
    ATTRIBUTION_PATH.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "# Offline KidNet — Real-Photo Encyclopedia Attribution",
        "",
        f"All {len(records)} real photographs bundled in `assets/photos/` were fetched at build time",
        "from Public Domain (NASA Images API) and Wikimedia Commons (`Public domain`,",
        "`CC0`, `CC BY`, `CC BY-SA`), resized to `640×480` WebP for 100% offline playback.",
        "",
        "> This file is repository documentation only and is excluded from the runtime",
        "> GitHub Pages `_site/` bundle so zero external URLs exist in runtime assets.",
        "",
        "| # | Photo Key | Category | Title | Author / Source | License | Source URL |",
        "|---:|---|---|---|---|---|---|",
    ]
    for idx, rec in enumerate(records, start=1):
        title = rec["title"].replace("|", "/")
        author = rec["author"].replace("|", "/")
        lic = rec["license"].replace("|", "/")
        src = rec["source_url"]
        lines.append(
            f"| {idx} | `{rec['photo_key']}` | {rec['category']} | {title} | {author} | {lic} | [Source]({src}) |"
        )
    lines.append("")
    ATTRIBUTION_PATH.write_text("\n".join(lines), encoding="utf-8")


def run_fetch(force: bool = False) -> int:
    try:
        import PIL  # noqa: F401
    except ImportError as exc:
        print(
            "[PhotoFetcher] Missing build-time dependency 'Pillow'. "
            "Install with: python -m pip install -r requirements-dev.txt",
            file=sys.stderr,
        )
        print(f"[PhotoFetcher] Import error: {exc}", file=sys.stderr)
        return 1

    if len(PHOTO_CATALOG) != 123:
        print(
            f"[PhotoFetcher] Internal catalog count error: expected 123, got {len(PHOTO_CATALOG)}.",
            file=sys.stderr,
        )
        return 1

    existing_manifest = load_existing_manifest(MANIFEST_PATH)
    existing_attrib = load_existing_attribution(ATTRIBUTION_PATH)
    fetcher = RateLimitedFetcher(spacing_sec=REQUEST_SPACING_SEC)

    manifest_photos: dict[str, dict[str, Any]] = {}
    attribution_records: list[dict[str, str]] = []

    downloaded_count = 0
    reused_count = 0
    failures: list[str] = []

    for idx, spec in enumerate(PHOTO_CATALOG, start=1):
        dest_path = REPO_ROOT / spec.rel_path
        prev_meta = existing_manifest.get(spec.photo_key)
        prev_attr = existing_attrib.get(spec.photo_key)

        if (
            not force
            and is_valid_webp_file(dest_path)
            and isinstance(prev_meta, dict)
            and isinstance(prev_attr, dict)
            and prev_attr.get("source_url", "").startswith(("http://", "https://"))
        ):
            raw_bytes = dest_path.read_bytes()
            digest = hashlib.sha256(raw_bytes).hexdigest()
            manifest_photos[spec.photo_key] = {
                "path": spec.rel_path,
                "width": TARGET_WIDTH,
                "height": TARGET_HEIGHT,
                "bytes": len(raw_bytes),
                "sha256": digest,
                "credit": format_credit(prev_attr["author"], prev_attr["license"]),
            }
            attribution_records.append(
                {
                    "photo_key": spec.photo_key,
                    "category": spec.category,
                    "title": prev_attr["title"],
                    "author": prev_attr["author"],
                    "license": prev_attr["license"],
                    "source_url": prev_attr["source_url"],
                }
            )
            reused_count += 1
            continue

        print(f"[{idx:03d}/{len(PHOTO_CATALOG)}] Fetching {spec.photo_key} ({spec.label})...", flush=True)

        candidates: list[PhotoCandidate] = []
        if spec.prefer_nasa:
            candidates.extend(search_nasa_candidates(fetcher, spec))
            candidates.extend(search_wikipedia_curated_candidates(fetcher, spec))
        else:
            candidates.extend(search_wikipedia_curated_candidates(fetcher, spec))
        if not candidates:
            candidates.extend(search_commons_candidates(fetcher, spec))

        chosen: PhotoCandidate | None = None
        saved_bytes = 0
        saved_sha = ""
        for cand in candidates:
            try:
                saved_bytes, saved_sha = download_and_convert_webp(
                    fetcher, cand, dest_path, is_space=(spec.category == "space")
                )
                chosen = cand
                break
            except Exception as exc:  # noqa: BLE001
                print(
                    f"  [skip candidate] {cand.title[:48]} ({exc})",
                    file=sys.stderr,
                    flush=True,
                )

        if chosen is None:
            failures.append(spec.photo_key)
            print(f"  [ERROR] Failed to resolve real photo for {spec.photo_key}", file=sys.stderr, flush=True)
            continue

        manifest_photos[spec.photo_key] = {
            "path": spec.rel_path,
            "width": TARGET_WIDTH,
            "height": TARGET_HEIGHT,
            "bytes": saved_bytes,
            "sha256": saved_sha,
            "credit": format_credit(chosen.author, chosen.license_label),
        }
        attribution_records.append(
            {
                "photo_key": spec.photo_key,
                "category": spec.category,
                "title": chosen.title,
                "author": chosen.author,
                "license": chosen.license_label,
                "source_url": chosen.source_page_url,
            }
        )
        downloaded_count += 1
        print(
            f"  [OK] {spec.rel_path} ({saved_bytes / 1024:.1f} KiB) — {chosen.author} [{chosen.license_label}]",
            flush=True,
        )

    manifest_payload = {
        "version": 1,
        "width": TARGET_WIDTH,
        "height": TARGET_HEIGHT,
        "count": len(manifest_photos),
        "photos": dict(sorted(manifest_photos.items())),
    }
    manifest_text = json.dumps(manifest_payload, ensure_ascii=False, indent=2) + "\n"
    if URL_RE.search(manifest_text):
        print(
            "[PhotoFetcher] CRITICAL: External URL leaked into assets/photos/manifest.json!",
            file=sys.stderr,
        )
        return 1

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(manifest_text, encoding="utf-8")
    write_attribution_doc(attribution_records)

    total_bytes = sum(entry["bytes"] for entry in manifest_photos.values())
    print(
        f"[PhotoFetcher] Done: {len(manifest_photos)}/{len(PHOTO_CATALOG)} photos ready "
        f"({downloaded_count} downloaded, {reused_count} reused), "
        f"{total_bytes / (1024 * 1024):.2f} MiB total."
    )

    if failures:
        print(f"[PhotoFetcher] FAILED entries ({len(failures)}): {', '.join(failures)}", file=sys.stderr)
        return 1
    return 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Fetch and optimize all 111 real offline WebP photographs for Offline KidNet."
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-download and re-encode all 111 photos even if valid WebP files already exist.",
    )
    return parser.parse_args()


def main() -> int:
    if sys.version_info < (3, 12):
        print(
            f"[PhotoFetcher] Python 3.12+ is required (found {sys.version.split()[0]}).",
            file=sys.stderr,
        )
        return 1
    args = parse_args()
    return run_fetch(force=args.force)


if __name__ == "__main__":
    raise SystemExit(main())
