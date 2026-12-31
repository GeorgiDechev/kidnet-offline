/**
 * Offline KidNet — English dictionary ES module mirror.
 *
 * Synced directly from canonical js/i18n/en.json so js/core/i18n.js loads
 * translations under script-src 'self' while keeping connect-src 'none'.
 */

export default {
  "app": {
    "title": "KidNet"
  },
  "nav": {
    "home": "Home",
    "parents": "Parents"
  },
  "common": {
    "cancel": "Cancel",
    "done": "Done",
    "listen": "Listen",
    "next": "Next",
    "playAgain": "Play Again",
    "backToCards": "Back to Cards",
    "stars": "Stars",
    "close": "Close"
  },
  "home": {
    "greeting": "Hello, little explorer!",
    "subtitle": "Pick what we want to do today",
    "stickersBtn": "Stickers",
    "noModules": "All modules are currently turned off. A parent can enable them from the Parents button.",
    "bedtimeCardTitle": "Bedtime Stories",
    "bedtimeCardDesc": "Gentle stories with choices and calm night mode",
    "bedtimeCardBtn": "Listen",
    "allGamesBtn": "All Games",
    "backToSimpleHomeBtn": "Back to Simple Home",
    "backToHomeBigBtn": "Back to Home",
    "categoryBarLabel": "Activity categories",
    "categories": {
      "all": "All",
      "create": "Create",
      "play": "Play",
      "learn": "Learn",
      "explore": "Explore"
    }
  },
  "modules": {
    "explore": {
      "title": "Explore",
      "desc": "The Sun and 8 planets"
    },
    "learn": {
      "title": "Learn",
      "desc": "Dinosaurs, oceans, and nature"
    },
    "play": {
      "title": "Play",
      "desc": "Memory and logic games"
    },
    "create": {
      "title": "Create",
      "desc": "Sketchpad and xylophone"
    }
  },
  "break": {
    "title": "Time for a break!",
    "message": "You played and learned so much today. Let's rest your eyes for a little while!",
    "hint": "Parent: press and hold for 3 seconds",
    "parentPinBtn": "For Parent (PIN)",
    "parentPinShort": "PIN",
    "unlockTitle": "Extend Play Session",
    "unlockSubtitle": "Choose how much time to add, or stop the timer for today:",
    "disableToday": "Stop Timer for Today",
    "breatheBtn": "🎈 Breathe with the Balloon",
    "breatheStopBtn": "Close Breathing",
    "breatheInhale": "Breathe in slowly...",
    "breatheHold": "Hold...",
    "breatheExhale": "Breathe out gently...",
    "breatheDone": "Well done! You are calm and ready to rest.",
    "breatheCycle": "Cycle {current}/{total}",
    "breathePrompt": "Breathe in slowly with the balloon, hold, and breathe out."
  },
  "timer": {
    "warningBanner": "2 minutes left",
    "warning2m": "Only two minutes of play left. Soon it will be time for a break!",
    "breakTime": "Time for a break! Let's rest your eyes for a little while."
  },
  "pin": {
    "title": "Parent PIN",
    "subtitle": "Enter the 4-digit passcode to continue",
    "clear": "C",
    "wrong": "Wrong PIN. {left} attempts remaining.",
    "lockout": "Too many attempts. Try again in {sec} s.",
    "cryptoError": "Could not verify PIN. Please try again."
  },
  "caregiver": {
    "title": "Caregiver Dashboard",
    "subtitle": "Settings for safe, calm tablet play",
    "defaultPinTitle": "You are using the default PIN (1234).",
    "defaultPinBody": "Please change it below for stronger protection.",
    "screenTimeTitle": "Daily Screen Time",
    "usedToday": "Used today",
    "remainingToday": "Remaining",
    "statusLabel": "Status",
    "statusActive": "Active",
    "statusLocked": "Break Lock",
    "unlimited": "Unlimited",
    "limitOff": "Off",
    "limit15": "15m",
    "limit20": "20m",
    "limit30": "30m",
    "limit45": "45m",
    "limit60": "60m",
    "limitUnlimited": "Unlimited",
    "extend10": "+10 min",
    "extend15": "+15 min",
    "resetTimer": "Reset Current Session",
    "lockNow": "Start Break Now",
    "generalTitle": "Language & Audio",
    "language": "Language",
    "sound": "Sound Effects",
    "sfx": "Micro Sound Effects (Web Audio)",
    "tts": "Voice Narration",
    "ageTitle": "Age Profile Filter",
    "ageAll": "All Ages (3–6)",
    "age34": "3–4 yrs (Little Explorers)",
    "age56": "5–6 yrs (Preschool)",
    "ageAllShort": "All",
    "age34Short": "3–4 yrs",
    "age56Short": "5–6 yrs",
    "ageDescAll": "All modules, games, and daily missions are visible.",
    "ageDesc34": "Shows calm 3–4 yr modules and hides Word Builder, Visual Math, Logic Patterns, and Connect-the-Dots 1–20 (including in Daily Missions).",
    "ageDesc56": "Shows all modules and highlights preschool challenges (Word Builder, Visual Math, Logic Patterns, Connect-the-Dots 1–20).",
    "modulesTitle": "Enabled Modules",
    "changePinTitle": "Change Caregiver PIN",
    "newPin": "New PIN (4 digits)",
    "confirmPin": "Confirm PIN",
    "savePin": "Save PIN",
    "pinInvalid": "PIN must be exactly 4 digits.",
    "pinMismatch": "The two PIN entries do not match.",
    "pinSaved": "Your new PIN has been saved!",
    "pinSaveError": "Could not save the new PIN.",
    "offlineTitle": "Offline Readiness (Airplane Mode)",
    "offlineChecking": "Checking offline cache...",
    "offlineReady": "Offline Ready: Audio: {cachedAudio}/{totalAudio} • Photos: {cachedPhotos}/{totalPhotos} — Ready for Airplane Mode",
    "offlineSyncing": "Downloading offline pack: Audio {cachedAudio}/{totalAudio} • Photos {cachedPhotos}/{totalPhotos}...",
    "offlinePartial": "Offline cache: Audio {cachedAudio}/{totalAudio} • Photos {cachedPhotos}/{totalPhotos} ({cachedCore}/{totalCore} app files)",
    "offlineUnavailable": "Offline caching requires HTTPS (GitHub Pages) or localhost.",
    "offlineError": "Some files are not cached yet. Connect to the internet and try again.",
    "offlineSyncBtn": "Verify & Preload Offline Pack",
    "offlineSyncingBtn": "Syncing...",
    "offlineMeta": "App files: {cachedCore}/{totalCore} • Version: {version}",
    "stickersTitle": "Sticker Album",
    "resetStickersBtn": "Reset Album & Stats",
    "resetStickersConfirm": "Are you sure? All stars, stickers, daily missions, and statistics will be reset.",
    "resetStickersYes": "Yes, reset",
    "resetStickersDone": "Sticker Album, daily missions, and statistics have been reset!",
    "statsTitle": "Activity Statistics",
    "statsStars": "Total Stars",
    "statsStickers": "Stickers",
    "statsMissions": "Daily Missions",
    "statsLastActivity": "Last: {activity}",
    "statsNoLastActivity": "No activity yet",
    "statsEmpty": "Complete your first round in any module to see local activity stats here.",
    "statsRowMeta": "{rounds} rounds • ⭐ {stars}",
    "backupTitle": "Backup (JSON + SHA-256)",
    "backupOfflineBadge": "100% Offline",
    "backupHint": "Export or restore progress, stickers, and daily missions as a signed local JSON file (PIN is never exported).",
    "backupExportBtn": "Export Backup",
    "backupImportBtn": "Import Backup (.json)",
    "backupExportOk": "Backup \"{filename}\" downloaded successfully!",
    "backupExportErr": "Could not create the backup file.",
    "backupImportOk": "Progress, stickers, and daily mission were restored!",
    "backupErrTooLarge": "File rejected: exceeds the 512 KiB size limit.",
    "backupErrJson": "File rejected: invalid or corrupted JSON format.",
    "backupErrApp": "File rejected: not an Offline KidNet backup.",
    "backupErrVersion": "File rejected: unsupported backup schema version.",
    "backupErrChecksum": "File rejected: SHA-256 checksum mismatch (data was altered or corrupted).",
    "backupErrPayload": "File rejected: invalid data structure or out-of-range values.",
    "kidHomeTitle": "Simple Kid Home (Kid-Simple Home)",
    "kidHomeRecBadge": "Recommended for ages 3–5",
    "kidHomeDesc": "Replaces complex menus with big visual tiles for Daily Mission, Bedtime Stories, and 4–6 favorite games.",
    "kidHomeToggle": "Kid-Simple Home screen",
    "kidHomeLockNavToggle": "Hide All Games button",
    "kidHomePinnedTitle": "Pinned favorite games (4–6)",
    "kidHomeResetPinned": "Restore recommended 6",
    "kidHomePinnedBounds": "Please select between {min} and {max} favorite games.",
    "kidHomePinnedResetOk": "Restored the 6 recommended games.",
    "masteryConfident": "Confident",
    "masteryInProgress": "In progress",
    "masteryNeedsHints": "With hints",
    "menuFilterTitle": "Kid Menu & Visible Activities",
    "menuFilterDesc": "Hide menu text for pre-readers and choose which activities appear on the home screen and in Daily Missions.",
    "preReaderToggle": "Pre-Reader Mode (Hide Menu Text)",
    "presetAges34": "Ages 3–4",
    "presetAdvancedPreReader": "Advanced (Pre-Reader)",
    "presetShowAll": "Show All (24)",
    "minVisibleError": "At least {min} activities must remain visible.",
    "presetApplied34": "Applied Ages 3–4 preset ({visible}/{total} visible activities).",
    "presetAppliedAdvancedPreReader": "Applied Advanced (Pre-Reader) preset ({visible}/{total} visible activities, Pre-Reader Mode on).",
    "presetAppliedAll": "All {total} activities are now visible.",
    "galleryTitle": "My Gallery (Offline Artworks)",
    "galleryDesc": "Saved drawings are stored locally in IndexedDB on this device (up to 24 items) and never bloat JSON backups.",
    "galleryCountLabel": "{count} / {max} artworks",
    "clearGalleryBtn": "Clear Gallery",
    "clearGalleryConfirm": "Are you sure? Only saved artworks will be deleted (stars and stickers stay safe).",
    "clearGalleryYes": "Yes, clear",
    "clearGalleryDone": "Gallery cleared.",
    "clearGalleryError": "Could not clear the gallery."
  },
  "explore": {
    "title": "Space Planetarium",
    "hint": "Tap a planet or the Sun to hear fun facts!",
    "objects": {
      "sun": {
        "name": "The Sun",
        "facts": [
          {
            "icon": "fire",
            "text": "The Sun is a big warm star that gives us bright light."
          },
          {
            "icon": "orbit",
            "text": "Every planet travels in a circle around it."
          },
          {
            "icon": "sparkle",
            "text": "It helps flowers and tall trees grow."
          }
        ]
      },
      "mercury": {
        "name": "Mercury",
        "facts": [
          {
            "icon": "speed",
            "text": "Mercury is the closest and fastest planet to the Sun."
          },
          {
            "icon": "size",
            "text": "It is the smallest planet in our solar system."
          },
          {
            "icon": "rock",
            "text": "It has lots of craters, just like our Moon."
          }
        ]
      },
      "venus": {
        "name": "Venus",
        "facts": [
          {
            "icon": "cloud",
            "text": "Venus is wrapped in thick golden clouds."
          },
          {
            "icon": "fire",
            "text": "It is the hottest planet of them all."
          },
          {
            "icon": "sparkle",
            "text": "It shines brightly in the morning and evening sky."
          }
        ]
      },
      "earth": {
        "name": "Earth",
        "facts": [
          {
            "icon": "heart",
            "text": "Earth is our wonderful home in space!"
          },
          {
            "icon": "wave",
            "text": "More than half of it is covered in blue water."
          },
          {
            "icon": "leaf",
            "text": "People, animals, and millions of plants live here."
          }
        ]
      },
      "mars": {
        "name": "Mars",
        "facts": [
          {
            "icon": "rock",
            "text": "Mars is the Red Planet because of its rusty dust."
          },
          {
            "icon": "size",
            "text": "It has the tallest volcano in our solar system."
          },
          {
            "icon": "sparkle",
            "text": "Scientists send cute little rovers to explore it."
          }
        ]
      },
      "jupiter": {
        "name": "Jupiter",
        "facts": [
          {
            "icon": "size",
            "text": "Jupiter is the biggest planet — a true giant!"
          },
          {
            "icon": "wind",
            "text": "It is made of gas with colorful cloud stripes."
          },
          {
            "icon": "sparkle",
            "text": "It has a giant red spot that is a big storm."
          }
        ]
      },
      "saturn": {
        "name": "Saturn",
        "facts": [
          {
            "icon": "ring",
            "text": "Saturn wears sparkling rings made of ice and rock."
          },
          {
            "icon": "wind",
            "text": "It is a very light gas giant."
          },
          {
            "icon": "orbit",
            "text": "You can spot its rings with a small telescope."
          }
        ]
      },
      "uranus": {
        "name": "Uranus",
        "facts": [
          {
            "icon": "snow",
            "text": "Uranus is a chilly blue-green ice giant."
          },
          {
            "icon": "orbit",
            "text": "It spins on its side, almost like it is rolling!"
          },
          {
            "icon": "ring",
            "text": "It has thin, quiet rings around it."
          }
        ]
      },
      "neptune": {
        "name": "Neptune",
        "facts": [
          {
            "icon": "wave",
            "text": "Neptune is a deep blue planet very far away."
          },
          {
            "icon": "wind",
            "text": "It has the fastest winds in the solar system."
          },
          {
            "icon": "snow",
            "text": "It is super cold because the Sun is far away."
          }
        ]
      }
    },
    "tabs": {
      "space": "Space Planetarium",
      "deepSpace": "Deep Space",
      "vehicles": "Vehicles & Machines",
      "dinosaurs": "Dinosaurs",
      "bedtimeStories": "Bedtime Stories"
    },
    "badges": {
      "sizeTitle": "Size vs. Earth",
      "size": {
        "smaller": "Smaller than Earth",
        "same": "Same as Earth",
        "giant": "Giant",
        "huge": "Huge"
      },
      "typeTitle": "Type",
      "type": {
        "star": "Star",
        "rocky": "Rocky",
        "gas_giant": "Gas Giant",
        "ice_giant": "Ice Giant",
        "moon": "Moon",
        "dwarf": "Dwarf Planet",
        "comet": "Icy Comet",
        "asteroid": "Space Rock",
        "black_hole": "Black Hole",
        "galaxy": "Galaxy",
        "nebula": "Star Cloud",
        "supernova": "Supernova",
        "robot": "Space Robot",
        "station": "Space Home",
        "aurora": "Northern Lights",
        "eclipse": "Eclipse",
        "telescope": "Space Telescope",
        "astronaut": "Astronaut",
        "meteors": "Shooting Stars"
      },
      "tempTitle": "Temperature",
      "temp": {
        "hot": "Hot",
        "mild": "Mild & Cozy",
        "freezing": "Freezing"
      },
      "moonsTitle": "Moons",
      "moons": {
        "0": "0 moons",
        "1": "1 moon",
        "2": "2 moons",
        "many_16": "Many (16)",
        "many_28": "Many (28)",
        "many_95": "Many (95+)",
        "many_146": "Many (146+)"
      },
      "distanceTitle": "Distance",
      "distance": {
        "near": "Near Earth",
        "solar": "In Solar System",
        "far": "Far in Space",
        "deep": "Deep Universe"
      }
    },
    "rocket": {
      "btn": "Launch the Rocket!",
      "pickDestination": "Pick a rocket destination:",
      "flyingTo": "Flying to {name}!",
      "blastOff": "Blast Off!",
      "landed": "We landed on {name}!",
      "launch": "Three, two, one, blast off! Flying into space!"
    },
    "spaceQuiz": {
      "openBtn": "Space Quiz!",
      "backBtn": "Back to Space",
      "title": "Space Quiz!",
      "starsLabel": "Stars: {count}",
      "nextBtn": "Next Question!",
      "questions": {
        "saturn": "Which planet wears sparkling rings?",
        "moon": "Which close neighbor of Earth shines brightly at night?",
        "comet": "Which space object has a long glowing tail?",
        "mars": "Which one is the Red Planet?",
        "jupiter": "Which planet is the biggest giant of all?",
        "mars_rover": "Which wheeled robot explores Mars?",
        "space_station": "Where do astronauts live high above Earth?"
      }
    },
    "deepSpace": {
      "title": "Deep Space",
      "prompt": "Tap a cosmic wonder to explore the secrets of the universe!",
      "items": {
        "moon": {
          "name": "The Moon",
          "spoken": "The Moon. It is Earth's closest neighbor and shines softly in the night sky!",
          "facts": [
            "The Moon travels around Earth and lights up our night sky.",
            "It has round craters, and brave astronauts have walked right on it!",
            "It gently pulls on Earth's oceans to make tides."
          ]
        },
        "pluto": {
          "name": "Pluto",
          "spoken": "Pluto. A tiny icy dwarf planet with a giant heart shape made of frost!",
          "facts": [
            "Pluto is a small dwarf planet very far away from the Sun.",
            "It has a bright heart-shaped glacier right on its surface!",
            "It is so chilly there that the air freezes into snow."
          ]
        },
        "comet": {
          "name": "Comet",
          "spoken": "Comet. A flying cosmic snowball with a long glowing tail!",
          "facts": [
            "A comet is a giant ball of ice and space dust zooming around the Sun.",
            "When it warms up near the Sun, it grows a bright sparkly tail!"
          ]
        },
        "asteroid": {
          "name": "Asteroid",
          "spoken": "Asteroid. A lumpy space rock tumbling peacefully around the Sun!",
          "facts": [
            "Asteroids are rocky boulders in all kinds of funny shapes.",
            "Thousands of them travel together in a big ring between Mars and Jupiter."
          ]
        },
        "black_hole": {
          "name": "Black Hole",
          "spoken": "Black Hole. A mysterious cosmic wonder with super strong gravity!",
          "facts": [
            "A black hole pulls so strongly that not even light can escape it.",
            "Swirling star dust often glows like a golden ring around it!"
          ]
        },
        "milky_way": {
          "name": "Milky Way Galaxy",
          "spoken": "Milky Way Galaxy. Our giant spinning home made of billions of stars!",
          "facts": [
            "The Milky Way is shaped like a huge sparkling pinwheel of stars.",
            "Our Sun, Earth, and billions of star neighbors live inside it!"
          ]
        },
        "nebula": {
          "name": "Nebula",
          "spoken": "Nebula. A colorful space cloud where brand-new baby stars are born!",
          "facts": [
            "A nebula glows in pink, purple, and blue like cotton candy in space.",
            "Tiny baby stars grow right inside these giant gas clouds!"
          ]
        },
        "supernova": {
          "name": "Star & Supernova",
          "spoken": "Star and Supernova. When a giant star bursts into the brightest cosmic firework!",
          "facts": [
            "A supernova shines brighter than billions of stars like a space firework.",
            "Its sparkling stardust helps build brand-new planets and stars!"
          ]
        },
        "mars_rover": {
          "name": "Mars Rover",
          "spoken": "Mars Rover. A clever six-wheeled robot exploring the red dust of Mars!",
          "facts": [
            "The Mars Rover rolls over red rocks and snaps awesome photos.",
            "It beams pictures all the way back to scientists on Earth!"
          ]
        },
        "space_station": {
          "name": "Space Station",
          "spoken": "Space Station. The orbiting home where astronauts float high above Earth!",
          "facts": [
            "The Space Station spreads huge blue solar wings to catch sunlight.",
            "Inside, astronauts float in the air and do cool science experiments!"
          ]
        },
        "aurora": {
          "name": "Aurora Borealis",
          "spoken": "Aurora Borealis. Magical green and purple ribbons of light dancing across the night sky!",
          "facts": [
            "Gentle solar winds paint glowing curtains of light high above the snowy poles.",
            "Auroras shimmer in bright green, blue, and pink across cold starry nights!"
          ]
        },
        "solar_eclipse": {
          "name": "Solar Eclipse",
          "spoken": "Solar Eclipse. When the Moon glides right in front of the Sun and reveals a glowing crown!",
          "facts": [
            "For a few magical minutes, the Moon covers the Sun and daytime feels like twilight.",
            "A glowing white halo called the corona shines brightly around the dark ring!"
          ]
        },
        "andromeda": {
          "name": "Andromeda Galaxy",
          "spoken": "Andromeda Galaxy. The giant sparkling spiral neighbor next door to our Milky Way!",
          "facts": [
            "Andromeda is a huge spinning galaxy filled with about a trillion bright stars.",
            "It is the farthest cosmic wonder you can spot in a dark sky with just your eyes!"
          ]
        },
        "james_webb": {
          "name": "James Webb Telescope",
          "spoken": "James Webb Space Telescope. A giant space explorer with shiny golden honeycomb mirrors!",
          "facts": [
            "Its huge golden mirror looks like a honeycomb and peers deep into space.",
            "It snaps dazzling photos of baby stars and ancient faraway galaxies!"
          ]
        },
        "astronaut_spacewalk": {
          "name": "Astronaut Spacewalk",
          "spoken": "Astronaut Spacewalk. A brave astronaut in a white spacesuit floating high above Earth!",
          "facts": [
            "A spacesuit works like a mini spaceship, keeping the astronaut cozy with fresh air.",
            "Astronauts float outside to fix and upgrade the Space Station in orbit!"
          ]
        },
        "meteor_shower": {
          "name": "Meteor Shower",
          "spoken": "Meteor Shower. Dozens of bright shooting stars zipping across the starry night sky!",
          "facts": [
            "Shooting stars are tiny bits of space dust that sparkle brightly as they zoom past.",
            "On clear summer nights you can watch them streak across the sky and make a wish!"
          ]
        }
      }
    },
    "vehicles": {
      "hint": "Tap a vehicle to hear its sound and a fun fact!",
      "items": {
        "fire_truck": {
          "name": "Fire Truck",
          "fact": "Races with a tall ladder and water to help people."
        },
        "police_car": {
          "name": "Police Car",
          "fact": "Keeps the town safe and flashes blue lights when hurrying."
        },
        "excavator": {
          "name": "Excavator",
          "fact": "Uses its big scoop arm to dig sand and dirt."
        },
        "train": {
          "name": "Train",
          "fact": "Rides along tracks with a cheerful choo-choo whistle!"
        },
        "airplane": {
          "name": "Airplane",
          "fact": "Stretches big wings to fly high above the clouds."
        },
        "boat": {
          "name": "Boat",
          "fact": "Floats across water carrying friends and cargo far away."
        },
        "rocket": {
          "name": "Rocket",
          "fact": "Blasts straight up into space to visit stars and planets!"
        },
        "bicycle": {
          "name": "Bicycle",
          "fact": "Pedal with your feet and ring the bright little bell."
        },
        "ambulance": {
          "name": "Ambulance",
          "fact": "Rushes with flashing lights and helpful medics to care for people."
        },
        "tractor": {
          "name": "Tractor",
          "fact": "Rolls on giant knobby tires to help farmers grow healthy crops."
        },
        "dump_truck": {
          "name": "Dump Truck",
          "fact": "Carries big loads of sand and rocks and tips its back bed to unload."
        },
        "crane": {
          "name": "Crane",
          "fact": "Uses a tall boom and sturdy hook to lift heavy beams high in the sky."
        },
        "helicopter": {
          "name": "Helicopter",
          "fact": "Spins big overhead blades so it can lift straight up and hover in midair!"
        },
        "submarine": {
          "name": "Submarine",
          "fact": "Dives deep beneath ocean waves to explore underwater reefs and sea life."
        },
        "motorcycle": {
          "name": "Motorcycle",
          "fact": "A zippy two-wheeled ride where riders always wear a safe helmet."
        },
        "tram": {
          "name": "Tram",
          "fact": "Glides smoothly along city rails using electric power and rings a cheerful bell!"
        },
        "snowplow": {
          "name": "Snowplow",
          "fact": "Pushes deep winter snow aside with its wide front blade to clear roads."
        },
        "hot_air_balloon": {
          "name": "Hot Air Balloon",
          "fact": "Fills with warm air and floats gently above hills like a colorful cloud!"
        }
      }
    },
    "dinosaurs": {
      "title": "Dinosaurs & Fossil Dig",
      "prompt": "Meet mighty dinosaurs or brush away sand to uncover a hidden fossil!",
      "digPrompt": "Brush the sand with your finger or stylus to uncover the hidden fossil!",
      "digWin": "Hooray! You uncovered a real dinosaur fossil!",
      "digRoundComplete": "Awesome paleontologist! You completed three digs and earned a star!",
      "modeEncyclopedia": "Encyclopedia",
      "modeDig": "Fossil Dig",
      "filters": {
        "all": "All (12)",
        "herbivore": "Plant-Eaters",
        "carnivore": "Meat-Eaters"
      },
      "badges": {
        "dietLabel": "Diet",
        "sizeLabel": "Size"
      },
      "diets": {
        "herbivore": "Plant-Eater",
        "carnivore": "Meat-Eater"
      },
      "sizes": {
        "small": "Small",
        "medium": "Medium",
        "large": "Large",
        "giant": "Giant"
      },
      "digProgress": "Sand cleared: {percent}%",
      "digCounter": "Digs: {done}/{total}",
      "helpBrushBtn": "Help Brush",
      "nextDigBtn": "Next Dig",
      "playAgainBtn": "Dig 3 More",
      "discoveredTitle": "You found {name}!",
      "quizPrompt": "Which dinosaur did you uncover?",
      "quizCorrect": "That is right! You recognized the dinosaur!",
      "quizTryAgain": "Take a close look at the photo and try again!",
      "items": {
        "trex": {
          "name": "Tyrannosaurus Rex",
          "fact": "Had a massive head, sharp teeth, and was known as the dinosaur king."
        },
        "triceratops": {
          "name": "Triceratops",
          "fact": "Had three strong horns and a wide frill to stay safe while eating plants."
        },
        "stegosaurus": {
          "name": "Stegosaurus",
          "fact": "Wore tall plates along its back and four spikes on its tail."
        },
        "brachiosaurus": {
          "name": "Brachiosaurus",
          "fact": "Used its extra-long neck to reach the highest treetop leaves."
        },
        "velociraptor": {
          "name": "Velociraptor",
          "fact": "Was a small, super-fast feathered runner and clever hunter."
        },
        "ankylosaurus": {
          "name": "Ankylosaurus",
          "fact": "Wore tough bony armor and carried a heavy club at the end of its tail."
        },
        "diplodocus": {
          "name": "Diplodocus",
          "fact": "One of the longest dinosaurs ever, with a neck and tail like a bridge."
        },
        "spinosaurus": {
          "name": "Spinosaurus",
          "fact": "Had a huge sail on its back and loved catching fish in rivers."
        },
        "pteranodon": {
          "name": "Pteranodon",
          "fact": "An ancient flying reptile with giant wings that soared above the sea."
        },
        "parasaurolophus": {
          "name": "Parasaurolophus",
          "fact": "Wore a long hollow crest on its head that could toot like a trumpet."
        },
        "plesiosaurus": {
          "name": "Plesiosaurus",
          "fact": "A sea reptile with a long neck and four flippers that glided underwater."
        },
        "iguanodon": {
          "name": "Iguanodon",
          "fact": "A gentle plant-eating dinosaur with a spiky thumb to protect itself."
        }
      }
    },
    "bedtimeStories": {
      "title": "Bedtime Stories",
      "subtitle": "Gentle tales for sweet, peaceful dreams",
      "prompt": "Pick a cozy bedtime story and snuggle in for a peaceful night.",
      "controlsLabel": "Bedtime controls",
      "nightModeToggle": "Night Mode",
      "autoPlayToggle": "Listen-Only (Auto-Play)",
      "startStoryBtn": "Start Story",
      "stepLabel": "Step {current} of {total}",
      "readingNow": "Story playing...",
      "choosePrompt": "What should happen next?",
      "autoChoiceHint": "Tap a choice or relax — the story continues by itself...",
      "continueBtn": "Continue",
      "replaySceneBtn": "Listen Again",
      "backBtn": "Back",
      "otherStoryBtn": "Another Story",
      "goodnightBadge": "Goodnight and sweet dreams!",
      "quietStarEarned": "A quiet bedtime star was added to your album",
      "listenAgainStoryBtn": "Listen Again",
      "toStoriesBtn": "All Stories",
      "stories": {
        "little_fox": {
          "title": "The Little Fox and the Moon Lantern",
          "subtitle": "A quiet forest tale with fireflies and a wise owl",
          "choices": {
            "follow_fireflies": "Follow the fireflies",
            "ask_owl": "Ask Wise Owl",
            "visit_rabbit": "Visit Little Rabbit",
            "visit_swan": "Walk to the quiet brook"
          },
          "scenes": {
            "intro": "Little Fox lit her warm moon lantern as the forest grew quiet and blue. It was time for a gentle walk before bed. Which way should she go?",
            "branch_a": "Little Fox followed the glowing fireflies dancing like tiny golden stars. They whispered a soft lullaby in the warm air. Who should she visit next?",
            "branch_b": "Wise Owl perched softly on a tall branch and blinked her gentle eyes. She showed Little Fox the moonlit trail ahead. Who should Little Fox visit next?",
            "middle_c": "In the soft meadow, fluffy Little Rabbit was already tucked under a cozy leaf. Little Fox waved her warm lantern gently and wished him sweet, peaceful dreams.",
            "middle_d": "By the quiet brook, a white swan floated slowly on the silver water. The gentle ripples hummed a soft lullaby, and Little Fox yawned sleepily.",
            "ending_a": "Little Fox curled up in her soft mossy bed and dimmed her lantern. The gentle moon tucked her in with silver light. Sleep tight. Goodnight!",
            "ending_b": "Quiet stars and soft glowing light shimmered gently above the peaceful forest. Little Fox hugged her fluffy tail and drifted off smiling. Sweet dreams and goodnight!"
          }
        },
        "star_bear": {
          "title": "The Little Bear Who Flew to the Stars",
          "subtitle": "A cozy space bedtime tale among the moon and clouds",
          "choices": {
            "fly_balloon": "Float in a warm balloon",
            "fly_rocket": "Fly a silver rocket",
            "visit_moon": "Visit the smiling moon",
            "visit_saturn": "Drift past Saturn's rings"
          },
          "scenes": {
            "intro": "Before bed, Little Bear looked out his window at the twinkling stars in the sky. He wanted to tell them goodnight up close. How should he fly?",
            "branch_a": "Little Bear climbed into a warm balloon and floated gently over the soft clouds. The evening breeze rocked him like a cradle. Where should he go?",
            "branch_b": "Little Bear sat in his quiet silver rocket and glided smoothly into the night sky. Friendly little stars winked through his window. Where next?",
            "middle_c": "The smiling moon greeted Little Bear with soft golden light and hummed a quiet tune. Little Bear smiled warmly, waved his paw, and felt ready for sleep.",
            "middle_d": "Around Saturn, the golden rings glowed like a gentle starry ribbon in the quiet sky. Little Bear watched them shimmer slowly, and his eyes grew very sleepy.",
            "ending_a": "Soft clouds carried Little Bear home as the Milky Way sprinkled gentle stardust above. He hugged his warm pillow and drifted peacefully to sleep. Goodnight, Little Bear!",
            "ending_b": "Soft northern lights painted gentle waves across the sky like a cozy blanket. Little Bear snuggled into his warm bed and closed his eyes. Goodnight!"
          }
        },
        "magic_dino": {
          "title": "The Little Dinosaur and the Magic River",
          "subtitle": "A calm dinosaur bedtime story under starry skies",
          "choices": {
            "listen_waterfall": "Listen to the waterfall",
            "hear_song": "Hear the singing dino",
            "meet_triceratops": "Greet kind Triceratops",
            "watch_river": "Watch the magic river"
          },
          "scenes": {
            "intro": "In the green valley, the sun tucked away and stars filled the sky. Little Dinosaur walked beside the magic river before bedtime. What should he hear first?",
            "branch_a": "The gentle waterfall sang softly and sparkled with silver drops in the moonlight. Its quiet hush sounded like a lullaby across the valley. Who should he greet?",
            "branch_b": "Friendly Parasaurolophus hummed a warm note like a soft flute in the night. The valley leaves swayed gently with his tune. Who should he greet?",
            "middle_c": "Kind Triceratops munched one last soft leaf and let out a big sleepy yawn. The two friends nodded gently and strolled slowly toward their cozy nests.",
            "middle_d": "In the magic river, Plesiosaurus glided softly and painted silver ripples on the water. Little Dinosaur waved goodnight and felt ready for a cozy sleep.",
            "ending_a": "Little Dinosaur curled up in his soft fern nest beside his sleepy friends. Quiet stars watched gently over the valley. Sleep peacefully. Goodnight!",
            "ending_b": "A silver moonbeam glowed across the magic river, bringing gentle quiet everywhere. Little Dinosaur closed his sleepy eyes and drifted off with a smile. Goodnight!"
          }
        }
      }
    }
  },
  "learn": {
    "subtabs": {
      "discovery": "Discovery Cards",
      "animalKingdom": "Animal Kingdom",
      "professions": "Professions",
      "alphabet": "ABC",
      "counting": "Counting 1–10",
      "numberMatch": "Number Match",
      "sizeOrder": "Size Order",
      "wordBuilder": "Word Builder",
      "visualMath": "Visual Math",
      "phonicsSyllables": "Phonics & Syllables"
    },
    "animalKingdom": {
      "title": "Animal Kingdom",
      "hint": "Pick a group and tap an animal to hear its sound and fun facts!",
      "modeEncyclopedia": "Encyclopedia",
      "modeQuiz": "Animal Quiz",
      "allGroups": "All (60)",
      "quizGroupMode": "Which Group?",
      "quizHabitatMode": "Where Does It Live?",
      "quizGroupPrompt": "Which group does this animal belong to?",
      "quizHabitatPrompt": "Where does this animal live?",
      "starsLabel": "Stars: {count}",
      "nextQuestion": "Next Animal!",
      "badges": {
        "groupLabel": "Group",
        "habitatLabel": "Habitat",
        "dietLabel": "Diet"
      },
      "groups": {
        "mammals": "Mammals",
        "birds": "Birds",
        "reptiles_amphibians": "Reptiles & Amphibians",
        "marine": "Marine Life",
        "insects": "Insects",
        "farm_pets": "Farm & Pets"
      },
      "habitats": {
        "land": "Land",
        "water": "Water",
        "air": "Air"
      },
      "diets": {
        "herbivore": "Plants",
        "carnivore": "Meat",
        "omnivore": "Mixed Diet"
      },
      "animals": {
        "lion": {
          "name": "Lion",
          "spoken": "Lion. A strong mammal with a fluffy mane called the king of the savanna!",
          "facts": [
            "Lions live together in warm grassy savannas as one big family.",
            "A lion's mighty roar can be heard very far away!"
          ]
        },
        "elephant": {
          "name": "Elephant",
          "spoken": "Elephant. The biggest land mammal with a long trunk and giant ears!",
          "facts": [
            "Elephants use their trunks like hands to drink water and pick tasty leaves.",
            "They flap their big ears like fans to stay cool in the sun!"
          ]
        },
        "bear": {
          "name": "Bear",
          "spoken": "Bear. A cozy forest mammal that loves berries, fish, and sweet honey!",
          "facts": [
            "Bears are great swimmers and love munching wild berries and fish.",
            "In winter, they snuggle into a warm den for a long nap!"
          ]
        },
        "dolphin": {
          "name": "Dolphin",
          "spoken": "Dolphin. A clever mammal that lives in water but pops up to breathe air!",
          "facts": [
            "Even though it lives in the ocean, a dolphin is a mammal and breathes air!",
            "Dolphins chat with cheerful whistles and love jumping over waves."
          ]
        },
        "giraffe": {
          "name": "Giraffe",
          "spoken": "Giraffe. The tallest mammal on Earth with a super long neck and spots!",
          "facts": [
            "Its tall neck reaches crunchy green leaves at the very tops of trees.",
            "Every giraffe has its own one-of-a-kind pattern of spots!"
          ]
        },
        "eagle": {
          "name": "Eagle",
          "spoken": "Eagle. A mighty bird with wide wings that soars high and spots tiny things below!",
          "facts": [
            "Eagles have super sharp eyes that can spot a tiny mouse from high in the sky.",
            "They build giant cozy nests high on cliffs and tall trees!"
          ]
        },
        "penguin": {
          "name": "Penguin",
          "spoken": "Penguin. A playful bird that cannot fly, but zooms through icy water like a torpedo!",
          "facts": [
            "Penguins are birds that use their wings like flippers to swim super fast.",
            "They love sliding on their tummies across snow and ice!"
          ]
        },
        "owl": {
          "name": "Owl",
          "spoken": "Owl. A wise nighttime bird with big round eyes that flies without a sound!",
          "facts": [
            "Owls see wonderfully in the dark and softly call hoo-hoo at night.",
            "They can turn their heads almost all the way around to look for friends!"
          ]
        },
        "parrot": {
          "name": "Parrot",
          "spoken": "Parrot. A rainbow-colored bird that loves fruit and can even repeat words!",
          "facts": [
            "Parrots wear bright red, green, blue, and yellow feathers.",
            "They are super clever and can learn to talk and whistle tunes!"
          ]
        },
        "crocodile": {
          "name": "Crocodile",
          "spoken": "Crocodile. A strong reptile that swims quietly in rivers and naps on sunny banks!",
          "facts": [
            "Crocodiles live both in the water and on land beside warm rivers.",
            "They have bumpy scaly armor and a powerful tail for swimming!"
          ]
        },
        "turtle": {
          "name": "Turtle",
          "spoken": "Turtle. A gentle reptile that carries its sturdy shell right on its back!",
          "facts": [
            "Turtles tuck into their strong shell like a cozy house when resting.",
            "Many turtles enjoy both sunny land and cool splashing water!"
          ]
        },
        "chameleon": {
          "name": "Chameleon",
          "spoken": "Chameleon. A magical reptile that changes color to blend in with green leaves!",
          "facts": [
            "Chameleons shift skin colors to hide or show how they feel.",
            "Each of its eyes can look in a different direction at the same time!"
          ]
        },
        "frog": {
          "name": "Frog",
          "spoken": "Frog. A bouncy amphibian that lives on land and in water and says ribbit!",
          "facts": [
            "Frogs leap super high with their strong back legs.",
            "They love ponds — swimming in the water and hopping on green grass!"
          ]
        },
        "shark": {
          "name": "Shark",
          "spoken": "Shark. A speedy ocean swimmer gliding smoothly through the deep blue sea!",
          "facts": [
            "Sharks have rows of sharp teeth and zoom quickly through the ocean.",
            "They breathe underwater with gills and sense splashes far away!"
          ]
        },
        "octopus": {
          "name": "Octopus",
          "spoken": "Octopus. A clever sea creature with eight wiggly arms and three beating hearts!",
          "facts": [
            "An octopus has eight bendy arms with suction cups and three hearts!",
            "It can change color in a blink to hide among coral reefs."
          ]
        },
        "whale": {
          "name": "Whale",
          "spoken": "Whale. The biggest ocean giant on Earth, singing gentle songs underwater!",
          "facts": [
            "The blue whale is the largest animal that has ever lived on our planet.",
            "It sprays a tall water spout above the waves and sings across the sea!"
          ]
        },
        "clownfish": {
          "name": "Clownfish",
          "spoken": "Clownfish. A cheerful orange striped fish living safely inside sea anemones!",
          "facts": [
            "Clownfish snuggle safely among the soft tentacles of sea anemones.",
            "They love warm colorful coral reefs filled with ocean friends!"
          ]
        },
        "bee": {
          "name": "Bee",
          "spoken": "Bee. A busy buzzing insect that gathers nectar and makes yummy golden honey!",
          "facts": [
            "Honeybees help flowers and fruit trees bloom all spring and summer.",
            "They share directions with hive friends by doing a wiggly dance!"
          ]
        },
        "butterfly": {
          "name": "Butterfly",
          "spoken": "Butterfly. A delicate insect with colorful wings that sips sweet flower nectar!",
          "facts": [
            "Every butterfly starts life as a tiny munching caterpillar.",
            "Butterflies taste sweet flowers using their tiny feet!"
          ]
        },
        "ladybug": {
          "name": "Ladybug",
          "spoken": "Ladybug. A bright red spotted insect that helps gardens and brings good luck!",
          "facts": [
            "Under its shiny red shell, a ladybug hides two delicate flying wings.",
            "It protects garden plants by snacking on tiny leaf bugs!"
          ]
        },
        "ant": {
          "name": "Ant",
          "spoken": "Ant. A tiny super-strong insect that always works together in a team!",
          "facts": [
            "An ant can carry crumbs many times heavier than its own body!",
            "Thousands of ants build cozy underground tunnels together."
          ]
        },
        "tiger": {
          "name": "Tiger",
          "spoken": "Tiger. A big striped wild cat that loves swimming and leaping quietly!",
          "facts": [
            "Every tiger has its own one-of-a-kind pattern of dark stripes.",
            "Unlike house cats, tigers love splashing and swimming in cool rivers!"
          ]
        },
        "cheetah": {
          "name": "Cheetah",
          "spoken": "Cheetah. The fastest land animal on Earth with sleek spotted fur!",
          "facts": [
            "A cheetah can sprint faster than a car driving on the highway.",
            "Dark tear stripes under its eyes help shield it from the bright savanna sun!"
          ]
        },
        "panda": {
          "name": "Giant Panda",
          "spoken": "Giant Panda. A cuddly black-and-white bear that munches crunchy bamboo all day!",
          "facts": [
            "Giant pandas live in misty mountain bamboo forests in China.",
            "They spend most of their day happily snacking on fresh bamboo shoots!"
          ]
        },
        "kangaroo": {
          "name": "Kangaroo",
          "spoken": "Kangaroo. A bouncy Australian mammal that carries its baby in a cozy pouch!",
          "facts": [
            "Kangaroos make huge leaps and balance using their strong long tails.",
            "A baby joey grows safe and snug inside its mother's warm pouch!"
          ]
        },
        "koala": {
          "name": "Koala",
          "spoken": "Koala. A sleepy fluffy tree-hugger living high in Australian eucalyptus trees!",
          "facts": [
            "Koalas nap up to twenty hours a day tucked safely among tree branches.",
            "They eat almost nothing except fresh eucalyptus leaves!"
          ]
        },
        "hippo": {
          "name": "Hippopotamus",
          "spoken": "Hippopotamus. A giant river lover that stays cool in the water all day long!",
          "facts": [
            "Hippos have wide mouths and spend sunny afternoons relaxing in rivers.",
            "At sunset, they wander onto land to munch fresh green grass!"
          ]
        },
        "rhino": {
          "name": "Rhinoceros",
          "spoken": "Rhinoceros. A mighty mammal with thick armor-like skin and a curved horn!",
          "facts": [
            "Rhinos love rolling in cool mud to protect their skin from the hot sun.",
            "Even though they are huge, they are gentle plant eaters!"
          ]
        },
        "zebra": {
          "name": "Zebra",
          "spoken": "Zebra. A speedy wild horse wearing dazzling black-and-white stripes on the savanna!",
          "facts": [
            "No two zebras share the exact same stripe pattern.",
            "Zebras travel together in big herds to look out for one another!"
          ]
        },
        "wolf": {
          "name": "Wolf",
          "spoken": "Wolf. A clever forest mammal that lives in a close family pack and howls at the moon!",
          "facts": [
            "Wolves are wild cousins of the friendly pet dogs we know today.",
            "They sing long howls across the forest to keep in touch with their pack!"
          ]
        },
        "dog": {
          "name": "Dog",
          "spoken": "Dog. A loyal and cheerful pet friend that loves games and sunny walks!",
          "facts": [
            "Dogs have super noses and can hear soft sounds from far away.",
            "They wag their tails when happy and love playing fetch!"
          ]
        },
        "cat": {
          "name": "Cat",
          "spoken": "Cat. A soft graceful pet that purrs softly whenever it feels cozy and happy!",
          "facts": [
            "Cats see wonderfully in dim light and leap silently on padded paws.",
            "Their long whiskers help them sense tiny spaces around them!"
          ]
        },
        "horse": {
          "name": "Horse",
          "spoken": "Horse. A strong friendly animal with a flowing mane that gallops like the wind!",
          "facts": [
            "Horses love munching green grass, crunchy apples, and sweet carrots.",
            "They can even take short naps while standing right up!"
          ]
        },
        "cow": {
          "name": "Cow",
          "spoken": "Cow. A gentle farm friend that grazes in green meadows and gives us fresh milk!",
          "facts": [
            "Cows peacefully munch meadow grass and say a friendly moo.",
            "Their fresh milk helps make yummy cheese, butter, and yogurt!"
          ]
        },
        "sheep": {
          "name": "Sheep",
          "spoken": "Sheep. A fluffy farm friend like a soft cloud whose wool makes cozy sweaters!",
          "facts": [
            "Sheep grow thick curly wool coats that keep them warm in winter.",
            "They love grazing together in happy flocks on grassy hills!"
          ]
        },
        "pig": {
          "name": "Pig",
          "spoken": "Pig. A clever pink farm friend with a wiggly snout that loves cool mud baths!",
          "facts": [
            "Pigs are very smart and use their sensitive noses to sniff out snacks.",
            "A cool mud splash helps keep their skin comfortable on sunny days!"
          ]
        },
        "rabbit": {
          "name": "Rabbit",
          "spoken": "Rabbit. A fluffy hopper with long ears that loves nibbling crunchy veggies!",
          "facts": [
            "A rabbit's tall ears help it hear even the tiniest rustle in the grass.",
            "Rabbits love munching clover, leafy greens, and sweet carrots!"
          ]
        },
        "goat": {
          "name": "Goat",
          "spoken": "Goat. A curious farm friend with a cute beard that climbs rocky hills with ease!",
          "facts": [
            "Goats are amazing climbers and love balancing on rocks and steep slopes.",
            "They are super playful and curious about everything around the farm!"
          ]
        },
        "rooster": {
          "name": "Rooster",
          "spoken": "Rooster. A colorful farm bird that wakes up the morning with a loud cock-a-doodle-doo!",
          "facts": [
            "Roosters wear a bright red comb and shiny curved tail feathers.",
            "They greet every sunrise with a cheerful morning crow!"
          ]
        },
        "duck": {
          "name": "Duck",
          "spoken": "Duck. A cheerful pond bird that says quack-quack and paddles smoothly across water!",
          "facts": [
            "Waterproof feathers keep ducks warm and dry while swimming.",
            "Their webbed feet work just like little paddles underwater!"
          ]
        },
        "flamingo": {
          "name": "Flamingo",
          "spoken": "Flamingo. A tall pink wading bird that loves balancing on just one leg!",
          "facts": [
            "Flamingos get their bright pink feathers from tiny shrimp and algae they eat.",
            "Standing on one leg helps them rest comfortably in shallow water!"
          ]
        },
        "peacock": {
          "name": "Peacock",
          "spoken": "Peacock. A dazzling bird that fans out its giant tail like a sparkling rainbow!",
          "facts": [
            "A peacock's tail shimmers with bright blue, green, and golden eye spots.",
            "When showing off, it spreads its feathers wide like a royal crown!"
          ]
        },
        "toucan": {
          "name": "Toucan",
          "spoken": "Toucan. A rainforest bird with a huge colorful beak that is light as a feather!",
          "facts": [
            "Its long beak helps it reach juicy fruit growing on skinny branches.",
            "Even though its beak looks big, it is hollow and super lightweight!"
          ]
        },
        "stork": {
          "name": "Stork",
          "spoken": "Stork. A tall white bird with a long red beak that flies back every spring!",
          "facts": [
            "White storks travel far across continents and return to their cozy nests.",
            "Instead of singing, storks say hello by clattering their beaks together!"
          ]
        },
        "swan": {
          "name": "Swan",
          "spoken": "Swan. A graceful white bird with a long curved neck gliding calmly on lakes!",
          "facts": [
            "Swans are among the biggest flying water birds on Earth.",
            "They glide peacefully across ponds and take loving care of their cygnets!"
          ]
        },
        "woodpecker": {
          "name": "Woodpecker",
          "spoken": "Woodpecker. The forest helper that taps on tree trunks with its sturdy beak!",
          "facts": [
            "Woodpeckers peek under tree bark for bugs, helping keep forests healthy.",
            "You can hear their cheerful rat-a-tat drumming echoing through the woods!"
          ]
        },
        "iguana": {
          "name": "Iguana",
          "spoken": "Iguana. A leafy-green lizard with a spiky crest that loves sunbathing in trees!",
          "facts": [
            "Green iguanas climb high into rainforest branches to munch tasty leaves.",
            "Their long whippy tail helps them balance high off the ground!"
          ]
        },
        "cobra": {
          "name": "Cobra",
          "spoken": "Cobra. A famous snake that spreads a wide hood to look extra tall and grand!",
          "facts": [
            "When warning others to stay back, a cobra lifts up and opens its wide hood.",
            "Snakes smell the air around them using their flicking forked tongue!"
          ]
        },
        "salamander": {
          "name": "Salamander",
          "spoken": "Salamander. A forest amphibian with bright yellow spots that loves cool mossy streams!",
          "facts": [
            "Fire salamanders love coming out to explore right after a gentle rain.",
            "Their bright yellow spots warn other animals to leave them in peace!"
          ]
        },
        "gecko": {
          "name": "Gecko",
          "spoken": "Gecko. A nimble little lizard that can climb right up smooth glass windows!",
          "facts": [
            "Tiny gripping pads on a gecko's toes let it walk upside down with ease.",
            "Many geckos chirp cute little clicking sounds at dusk!"
          ]
        },
        "orca": {
          "name": "Orca",
          "spoken": "Orca. A sleek black-and-white ocean swimmer that travels in a loving family pod!",
          "facts": [
            "Orcas are actually the largest members of the dolphin family.",
            "Each orca family pod shares its own special songs underwater!"
          ]
        },
        "seahorse": {
          "name": "Seahorse",
          "spoken": "Seahorse. A gentle curly-tailed fish that swims upright among swaying seaweeds!",
          "facts": [
            "A seahorse wraps its curly tail around seagrass so waves don't sweep it away.",
            "Seahorse dads carry the tiny baby eggs safe inside a front pouch!"
          ]
        },
        "manta_ray": {
          "name": "Manta Ray",
          "spoken": "Manta Ray. A gentle ocean giant that flaps its wide fins like underwater wings!",
          "facts": [
            "Manta rays look like they are flying peacefully through the deep blue sea.",
            "Even though they are huge, they snack only on tiny floating plankton!"
          ]
        },
        "jellyfish": {
          "name": "Jellyfish",
          "spoken": "Jellyfish. A glowing sea umbrella drifting gracefully along gentle ocean currents!",
          "facts": [
            "Jellyfish have no bones and glide by gently pulsing their soft bell.",
            "Some deep-sea jellyfish glow like tiny lanterns in the dark ocean!"
          ]
        },
        "crab": {
          "name": "Crab",
          "spoken": "Crab. A busy beach friend with a hard shell and two pincers that scuttles sideways!",
          "facts": [
            "Most crabs zip fastest across sandy beaches by walking sideways.",
            "Their sturdy shell protects them like a cozy suit of armor!"
          ]
        },
        "seal": {
          "name": "Seal",
          "spoken": "Seal. A playful whiskered swimmer that zooms underwater and naps on sunny shores!",
          "facts": [
            "Seals twirl like ocean acrobats and can hold their breath for a long time.",
            "A cozy layer of blubber keeps them warm even in chilly northern seas!"
          ]
        },
        "dragonfly": {
          "name": "Dragonfly",
          "spoken": "Dragonfly. A speedy pond acrobat with four shimmering wings that hovers like a helicopter!",
          "facts": [
            "Dragonflies can fly forward, backward, and hover right in one spot.",
            "Their giant wraparound eyes let them spot movement in almost every direction!"
          ]
        },
        "grasshopper": {
          "name": "Grasshopper",
          "spoken": "Grasshopper. A bouncy green meadow jumper that plays summer music with its legs!",
          "facts": [
            "A grasshopper can leap twenty times farther than the length of its body.",
            "Its leafy green color helps it hide right inside tall grass!"
          ]
        },
        "firefly": {
          "name": "Firefly",
          "spoken": "Firefly. A magical summer beetle that blinks a warm golden lantern in the dusk!",
          "facts": [
            "Fireflies flash cozy yellow lights to say hello to friends on summer nights.",
            "Their glowing tail light stays cool and never gets hot!"
          ]
        },
        "stag_beetle": {
          "name": "Stag Beetle",
          "spoken": "Stag Beetle. A mighty woodland beetle wearing giant jaws shaped like deer antlers!",
          "facts": [
            "The stag beetle is one of the largest beetles living in oak forests.",
            "It loves sipping sweet tree sap on warm summer evenings!"
          ]
        }
      },
      "farmPetsPrompt": "Meet our friendly animals on the farm and at home!"
    },
    "tabs": {
      "dinosaurs": "Dinosaurs",
      "oceans": "Oceans",
      "nature": "Nature",
      "nature_wonders": "Nature Wonders"
    },
    "alphabet": {
      "modeExplore": "Explore Letters",
      "modeQuiz": "Find the Letter!",
      "quizPrompt": "Find the letter!",
      "hint": "Tap a letter to hear how it sounds!",
      "starsLabel": "Stars: {count}",
      "letters": [
        {
          "id": "01",
          "letter": "A",
          "word": "Apple",
          "icon": "apple",
          "audioKey": "learn.alphabet.letters.01",
          "spoken": "A — Apple."
        },
        {
          "id": "02",
          "letter": "B",
          "word": "Bear",
          "icon": "bear",
          "audioKey": "learn.alphabet.letters.02",
          "spoken": "B — Bear."
        },
        {
          "id": "03",
          "letter": "C",
          "word": "Cat",
          "icon": "cat",
          "audioKey": "learn.alphabet.letters.03",
          "spoken": "C — Cat."
        },
        {
          "id": "04",
          "letter": "D",
          "word": "Dog",
          "icon": "dog",
          "audioKey": "learn.alphabet.letters.04",
          "spoken": "D — Dog."
        },
        {
          "id": "05",
          "letter": "E",
          "word": "Elephant",
          "icon": "elephant",
          "audioKey": "learn.alphabet.letters.05",
          "spoken": "E — Elephant."
        },
        {
          "id": "06",
          "letter": "F",
          "word": "Fish",
          "icon": "fish",
          "audioKey": "learn.alphabet.letters.06",
          "spoken": "F — Fish."
        },
        {
          "id": "07",
          "letter": "G",
          "word": "Giraffe",
          "icon": "giraffe",
          "audioKey": "learn.alphabet.letters.07",
          "spoken": "G — Giraffe."
        },
        {
          "id": "08",
          "letter": "H",
          "word": "House",
          "icon": "house",
          "audioKey": "learn.alphabet.letters.08",
          "spoken": "H — House."
        },
        {
          "id": "09",
          "letter": "I",
          "word": "Igloo",
          "icon": "igloo",
          "audioKey": "learn.alphabet.letters.09",
          "spoken": "I — Igloo."
        },
        {
          "id": "10",
          "letter": "J",
          "word": "Jellyfish",
          "icon": "jellyfish",
          "audioKey": "learn.alphabet.letters.10",
          "spoken": "J — Jellyfish."
        },
        {
          "id": "11",
          "letter": "K",
          "word": "Kite",
          "icon": "kite",
          "audioKey": "learn.alphabet.letters.11",
          "spoken": "K — Kite."
        },
        {
          "id": "12",
          "letter": "L",
          "word": "Lion",
          "icon": "lion",
          "audioKey": "learn.alphabet.letters.12",
          "spoken": "L — Lion."
        },
        {
          "id": "13",
          "letter": "M",
          "word": "Moon",
          "icon": "moon",
          "audioKey": "learn.alphabet.letters.13",
          "spoken": "M — Moon."
        },
        {
          "id": "14",
          "letter": "N",
          "word": "Nest",
          "icon": "nest",
          "audioKey": "learn.alphabet.letters.14",
          "spoken": "N — Nest."
        },
        {
          "id": "15",
          "letter": "O",
          "word": "Owl",
          "icon": "owl",
          "audioKey": "learn.alphabet.letters.15",
          "spoken": "O — Owl."
        },
        {
          "id": "16",
          "letter": "P",
          "word": "Pineapple",
          "icon": "pineapple",
          "audioKey": "learn.alphabet.letters.16",
          "spoken": "P — Pineapple."
        },
        {
          "id": "17",
          "letter": "Q",
          "word": "Queen",
          "icon": "queen",
          "audioKey": "learn.alphabet.letters.17",
          "spoken": "Q — Queen."
        },
        {
          "id": "18",
          "letter": "R",
          "word": "Rocket",
          "icon": "rocket",
          "audioKey": "learn.alphabet.letters.18",
          "spoken": "R — Rocket."
        },
        {
          "id": "19",
          "letter": "S",
          "word": "Sun",
          "icon": "sun",
          "audioKey": "learn.alphabet.letters.19",
          "spoken": "S — Sun."
        },
        {
          "id": "20",
          "letter": "T",
          "word": "Train",
          "icon": "train",
          "audioKey": "learn.alphabet.letters.20",
          "spoken": "T — Train."
        },
        {
          "id": "21",
          "letter": "U",
          "word": "Umbrella",
          "icon": "umbrella",
          "audioKey": "learn.alphabet.letters.21",
          "spoken": "U — Umbrella."
        },
        {
          "id": "22",
          "letter": "V",
          "word": "Violin",
          "icon": "violin",
          "audioKey": "learn.alphabet.letters.22",
          "spoken": "V — Violin."
        },
        {
          "id": "23",
          "letter": "W",
          "word": "Whale",
          "icon": "whale",
          "audioKey": "learn.alphabet.letters.23",
          "spoken": "W — Whale."
        },
        {
          "id": "24",
          "letter": "X",
          "word": "Xylophone",
          "icon": "xylophone",
          "audioKey": "learn.alphabet.letters.24",
          "spoken": "X — Xylophone."
        },
        {
          "id": "25",
          "letter": "Y",
          "word": "Yarn",
          "icon": "yarn",
          "audioKey": "learn.alphabet.letters.25",
          "spoken": "Y — Yarn."
        },
        {
          "id": "26",
          "letter": "Z",
          "word": "Zebra",
          "icon": "zebra",
          "audioKey": "learn.alphabet.letters.26",
          "spoken": "Z — Zebra."
        }
      ]
    },
    "counting": {
      "modeExplore": "Count 1–10",
      "modeQuiz": "Count & Tap!",
      "quizPrompt": "Count and tap!",
      "hint": "Tap a number to count together!",
      "starsLabel": "Stars: {count}",
      "themes": {
        "stars": "Stars",
        "apples": "Apples",
        "rockets": "Rockets",
        "dinosaurs": "Dinosaurs"
      },
      "numbers": {
        "1": "One",
        "2": "Two",
        "3": "Three",
        "4": "Four",
        "5": "Five",
        "6": "Six",
        "7": "Seven",
        "8": "Eight",
        "9": "Nine",
        "10": "Ten",
        "11": "Eleven",
        "12": "Twelve",
        "13": "Thirteen",
        "14": "Fourteen",
        "15": "Fifteen",
        "16": "Sixteen",
        "17": "Seventeen",
        "18": "Eighteen",
        "19": "Nineteen",
        "20": "Twenty"
      }
    },
    "numberMatch": {
      "prompt": "Match each number to the right count!",
      "hint": "Draw a line with your finger or tap both matching cards!",
      "starsLabel": "Stars: {count}",
      "tryAgain": "Hmm, count one more time!",
      "nextRound": "Next Round!",
      "levels": {
        "easy": "Easy (1–5)",
        "hard": "Challenge (1–10)"
      },
      "themes": {
        "stars": "Stars",
        "apples": "Apples",
        "rockets": "Rockets",
        "dinosaurs": "Dinosaurs",
        "cars": "Cars"
      },
      "wins": [
        "Hooray! You matched every number!",
        "Awesome counting! You are a superstar!"
      ]
    },
    "sizeOrder": {
      "prompt": "Put them in order from smallest to largest!",
      "hint": "Tap or drag each picture onto the matching size box!",
      "setProgress": "Set {current} of {total}",
      "starsLabel": "Stars: {count}",
      "slotCorrect": "Right spot! Keep going!",
      "tryAgain": "Try another size spot!",
      "nextSet": "Next Set!",
      "slots": {
        "small": "Smallest",
        "medium": "Medium",
        "large": "Largest"
      },
      "items": {
        "mouse": "Mouse",
        "dog": "Dog",
        "elephant": "Elephant",
        "bicycle": "Bicycle",
        "car": "Car",
        "rocket": "Rocket",
        "moon": "Moon",
        "earth": "Earth",
        "sun": "Sun",
        "ant": "Ant",
        "frog": "Frog",
        "whale": "Whale",
        "sprout": "Sprout",
        "flower": "Flower",
        "tree": "Tree",
        "chick": "Chick",
        "penguin": "Penguin",
        "eagle": "Eagle",
        "toy_car": "Toy Car",
        "bus": "Bus",
        "train": "Train",
        "pebble": "Pebble",
        "hill": "Hill",
        "mountain": "Mountain"
      },
      "wins": [
        "Wonderful! You ordered them from smallest to largest!",
        "Great job! Smallest, medium, and largest!"
      ]
    },
    "startQuiz": "Mini Quiz (3 Questions)",
    "quizLabel": "Question {current} of {total}",
    "quizCorrect": "Hooray! You got it right!",
    "quizTryAgain": "Almost! Give it another try.",
    "quizCompleteTitle": "Awesome job!",
    "quizCompleteMsg": "You earned {stars} out of {total} stars!",
    "categories": {
      "dinosaurs": {
        "items": {
          "trex": {
            "name": "T. Rex",
            "fact": "Had a huge toothy smile and tiny little arms!"
          },
          "triceratops": {
            "name": "Triceratops",
            "fact": "Wore three horns and a big frill on its head. It loved plants."
          },
          "stegosaurus": {
            "name": "Stegosaurus",
            "fact": "Had big triangle plates along its back to stay safe."
          },
          "brachiosaurus": {
            "name": "Brachiosaurus",
            "fact": "Used its super long neck to reach leaves high in the trees."
          }
        },
        "quiz": [
          {
            "prompt": "Which dinosaur has three horns on its head?",
            "choices": [
              "trex",
              "triceratops",
              "stegosaurus"
            ],
            "answer": "triceratops"
          },
          {
            "prompt": "Which one has a long neck for tall trees?",
            "choices": [
              "brachiosaurus",
              "trex",
              "triceratops"
            ],
            "answer": "brachiosaurus"
          },
          {
            "prompt": "Which one has triangle plates on its back?",
            "choices": [
              "triceratops",
              "brachiosaurus",
              "stegosaurus"
            ],
            "answer": "stegosaurus"
          }
        ]
      },
      "oceans": {
        "items": {
          "whale": {
            "name": "Blue Whale",
            "fact": "The biggest animal on Earth, and it loves to sing underwater."
          },
          "dolphin": {
            "name": "Dolphin",
            "fact": "Dolphins are clever, friendly, and love jumping over waves."
          },
          "turtle": {
            "name": "Sea Turtle",
            "fact": "Wears a strong shell and swims far across warm oceans."
          },
          "octopus": {
            "name": "Octopus",
            "fact": "Has eight wiggly arms and can even change its color!"
          }
        },
        "quiz": [
          {
            "prompt": "Which ocean friend has eight wiggly arms?",
            "choices": [
              "dolphin",
              "octopus",
              "turtle"
            ],
            "answer": "octopus"
          },
          {
            "prompt": "Which is the biggest animal in the ocean?",
            "choices": [
              "whale",
              "turtle",
              "dolphin"
            ],
            "answer": "whale"
          },
          {
            "prompt": "Which animal carries a shell like a cozy house?",
            "choices": [
              "octopus",
              "dolphin",
              "turtle"
            ],
            "answer": "turtle"
          }
        ]
      },
      "nature": {
        "items": {
          "owl": {
            "name": "Owl",
            "fact": "Owls see well in the dark and softly hoot at night."
          },
          "hedgehog": {
            "name": "Hedgehog",
            "fact": "When surprised, it curls up into a prickly little ball."
          },
          "butterfly": {
            "name": "Butterfly",
            "fact": "Has colorful wings and sips sweet nectar from flowers."
          },
          "bee": {
            "name": "Honeybee",
            "fact": "Busy bees make yummy golden honey and help flowers bloom."
          }
        },
        "quiz": [
          {
            "prompt": "Who makes yummy golden honey?",
            "choices": [
              "owl",
              "bee",
              "hedgehog"
            ],
            "answer": "bee"
          },
          {
            "prompt": "Who loves staying awake and flying at night?",
            "choices": [
              "owl",
              "butterfly",
              "bee"
            ],
            "answer": "owl"
          },
          {
            "prompt": "Which little friend curls into a prickly ball?",
            "choices": [
              "butterfly",
              "owl",
              "hedgehog"
            ],
            "answer": "hedgehog"
          }
        ]
      },
      "nature_wonders": {
        "prompt": "Tap a wonder of nature to see a real photo and hear a fun fact!",
        "items": {
          "volcano": {
            "name": "Volcano",
            "fact": "A mountain with a warm heart that sometimes glows with bright melted lava."
          },
          "waterfall": {
            "name": "Waterfall",
            "fact": "A rushing river leaping joyfully off a tall cliff in a cloud of mist!"
          },
          "rainbow": {
            "name": "Rainbow",
            "fact": "Seven bright colors painted across the sky when sunlight shines through raindrops."
          },
          "desert": {
            "name": "Desert",
            "fact": "A sunny sea of golden sand dunes where camels walk far across the sand."
          },
          "coral_reef": {
            "name": "Coral Reef",
            "fact": "A colorful underwater garden teeming with bright tropical fish and sea turtles!"
          },
          "rainforest": {
            "name": "Rainforest",
            "fact": "A lush emerald jungle filled with towering trees, toucans, and playful monkeys."
          },
          "glacier": {
            "name": "Glacier",
            "fact": "A giant sparkling blue river of ancient ice slowly gliding down mountains."
          },
          "mountain": {
            "name": "Mountain",
            "fact": "A mighty rocky peak wearing a snowy cap that reaches right up into the clouds!"
          }
        },
        "quiz": [
          {
            "prompt": "Which wonder paints seven bright colors in the sky after rain?",
            "choices": [
              "rainbow",
              "volcano",
              "glacier"
            ],
            "answer": "rainbow"
          },
          {
            "prompt": "Where do colorful tropical fish live in an underwater garden?",
            "choices": [
              "desert",
              "coral_reef",
              "mountain"
            ],
            "answer": "coral_reef"
          },
          {
            "prompt": "Which wonder is a giant blue river made of ice?",
            "choices": [
              "rainforest",
              "waterfall",
              "glacier"
            ],
            "answer": "glacier"
          }
        ]
      }
    },
    "visualMath": {
      "prompt": "Count the pictures and find the right answer!",
      "zero": "Zero",
      "plus": "plus",
      "minus": "minus",
      "equals": "equals",
      "roundWin": "Hooray! You solved all the math problems!",
      "roundWinSub": "You earned a new star for your Sticker Album!",
      "chooseMode": "Choose operation",
      "modes": {
        "add": "Addition (+)",
        "sub": "Subtraction (−)"
      },
      "hearBtn": "Hear the Problem",
      "chooseAnswer": "Choose an answer",
      "taskCounter": "Problem {current} of {total}"
    },
    "wordBuilder": {
      "prompt": "Build the word from the letters!",
      "roundWin": "Awesome! You built all the words!",
      "roundWinSub": "You earned a new star for your Sticker Album!",
      "chooseLevel": "Choose difficulty",
      "levels": {
        "easy": "Easy (1 letter)",
        "medium": "Medium (whole word)"
      },
      "hearWord": "Hear Word",
      "hintBtn": "Hint",
      "hintShown": "Look at the glowing letter!",
      "tapSlotToRemove": "Tap the glowing letter above to move it back!",
      "tryMoveLetter": "Almost! Tap a letter above to move it back!",
      "emptySlot": "Empty slot",
      "slotsLabel": "Word slots",
      "lettersLabel": "Letter tiles",
      "wordCounter": "Word {current} of {total}"
    },
    "professions": {
      "title": "Professions & Tools",
      "prompt": "Meet friendly helpers and learn which tools they use every day!",
      "modeExplore": "Explore",
      "modeQuiz": "Who Uses What?",
      "quizPromptTool": "Which tool does this helper use?",
      "quizPromptWho": "Who works with this tool?",
      "quizQuestionTool": "What does the {name} use?",
      "quizQuestionWho": "Who uses the {tool}?",
      "quizCorrect": "Hooray! That is the right match!",
      "quizTryAgain": "Give it another friendly try!",
      "roundWin": "Wonderful! You matched all five helpers and earned a star!",
      "roundWinSub": "A shiny new star joined your album!",
      "taskCounter": "Task {current}/{total}",
      "toolsHeading": "Tools",
      "vehicleHeading": "Work Vehicle",
      "newRoundBtn": "Play Again",
      "items": {
        "firefighter": {
          "name": "Firefighter",
          "desc": "The firefighter puts out fires and helps people stay safe."
        },
        "doctor": {
          "name": "Doctor",
          "desc": "The doctor checks on kids and helps everyone feel healthy."
        },
        "astronaut": {
          "name": "Astronaut",
          "desc": "The astronaut flies in a rocket to explore stars and planets."
        },
        "chef": {
          "name": "Chef",
          "desc": "The chef cooks tasty soups, pancakes, and warm meals."
        },
        "builder": {
          "name": "Builder",
          "desc": "The builder builds sturdy houses, bridges, and cozy schools."
        },
        "police": {
          "name": "Police Officer",
          "desc": "The police officer keeps streets safe and helps everyone cross."
        },
        "teacher": {
          "name": "Teacher",
          "desc": "The teacher helps kids learn letters, numbers, and fun songs."
        },
        "farmer": {
          "name": "Farmer",
          "desc": "The farmer grows fresh fruits, vegetables, and cares for farm animals."
        }
      },
      "tools": {
        "fire_hose": "Fire Hose",
        "fire_helmet": "Fire Helmet",
        "fire_ladder": "Ladder",
        "stethoscope": "Stethoscope",
        "thermometer": "Thermometer",
        "first_aid": "First Aid Kit",
        "space_helmet": "Space Helmet",
        "rocket_model": "Rocket",
        "telescope": "Telescope",
        "chef_hat": "Chef Hat",
        "frying_pan": "Frying Pan",
        "wooden_spoon": "Wooden Spoon",
        "hammer": "Hammer",
        "hard_hat": "Hard Hat",
        "trowel": "Trowel",
        "police_badge": "Badge",
        "whistle": "Whistle",
        "patrol_light": "Patrol Light",
        "chalkboard": "Chalkboard",
        "book": "Book",
        "pencil": "Pencil",
        "watering_can": "Watering Can",
        "tractor_tool": "Tractor",
        "wheat": "Wheat"
      }
    },
    "phonics": {
      "chooseMode": "Choose mode",
      "modes": {
        "initial": "Initial Sound",
        "syllables": "Syllable Train"
      },
      "counter": "Task {current} of {total}",
      "promptInitial": "Which word starts with this sound?",
      "promptTrain": "Build the word on the train with two syllables!",
      "hearSound": "Hear sound",
      "hearWord": "Hear word",
      "initialHint": "Listen to the start of the word for the sound \"{letter}\"!",
      "wagonLabel": "Wagon {num}",
      "wagonsGroup": "Train wagons",
      "tilesGroup": "Syllable tiles",
      "trainTryAgain": "Try a different order of syllables!",
      "roundWinTitle": "Awesome! Phonics Champion!",
      "roundWin": "Awesome! You are a phonics and syllables star!",
      "syllables": {
        "s01": "tie",
        "s02": "ger",
        "s03": "zee",
        "s04": "brah",
        "s05": "coe",
        "s06": "rab",
        "s07": "bit",
        "s08": "tur",
        "s09": "tul",
        "s10": "dol",
        "s11": "fin",
        "s12": "pen",
        "s13": "gwin",
        "s14": "rock",
        "s15": "et",
        "s16": "com",
        "s17": "track",
        "s18": "tor",
        "s19": "par",
        "s20": "rot",
        "s21": "rain",
        "s22": "bow",
        "s23": "sea",
        "s24": "horse"
      }
    }
  },
  "play": {
    "tabs": {
      "memory": "Memory Match",
      "patterns": "Logic Patterns",
      "puzzles": "Photo Puzzles",
      "seasonsDressup": "Seasons Dress-Up",
      "odd": "Odd One Out",
      "shadow": "Shadow Match",
      "sorting": "Shape & Color Sort",
      "maze": "Adventure Mazes",
      "tangram": "Tangram",
      "robotCoder": "Robot Explorer"
    },
    "memory": {
      "prompt": "Find the matching photo pairs!",
      "peekSpoken": "Remember where the pictures are!",
      "chooseTheme": "Choose a memory theme",
      "chooseDifficulty": "Choose memory difficulty",
      "themes": {
        "all": "All",
        "animals": "Animals",
        "space": "Space",
        "vehicles": "Vehicles",
        "nature_wonders": "Nature Wonders"
      },
      "levels": {
        "easy": "Easy (3×2)",
        "medium": "Medium (4×3)",
        "hard": "Hard (4×4)",
        "expert": "Master (4×5)"
      },
      "pairsCounter": "Pairs: {found}/{total}",
      "peekBtn": "Peek (2s)",
      "newGame": "New Game",
      "pairFound": "Pair found: {name}!",
      "cardHidden": "Hidden card {num}"
    },
    "patterns": {
      "chooseMode": "Choose a logic game",
      "modes": {
        "sequence": "What Comes Next?",
        "odd": "Odd One Out"
      },
      "levels": {
        "abab": "ABAB",
        "aab_abb": "AAB / ABB",
        "abc": "ABC"
      },
      "seqPrompt": "What comes next in the pattern?",
      "oddPrompt": "Which picture does not belong?",
      "seqCorrect": "That is right! You found what comes next!",
      "roundWin": "Hooray! You finished all five logic puzzles!",
      "roundWinSub": "You earned a star for your sticker album!",
      "newRound": "New Round",
      "taskCounter": "Puzzle {current}/{total}",
      "missingSlot": "Missing shape",
      "tokens": {
        "star": "Yellow Star",
        "circle": "Blue Circle",
        "heart": "Red Heart",
        "triangle": "Green Triangle",
        "diamond": "Purple Diamond",
        "square": "Orange Square",
        "moon": "Teal Moon",
        "flower": "Pink Flower"
      },
      "explain": {
        "mammals": "Great job! The other three are mammals!",
        "farm_pets": "Great job! The other three are farm animals and pets!",
        "birds": "Great job! The other three are birds!",
        "reptiles_amphibians": "Great job! The other three are reptiles and amphibians!",
        "marine": "Great job! The other three are sea creatures!",
        "insects": "Great job! The other three are insects!",
        "space": "Great job! The other three are from space!",
        "vehicles": "Great job! The other three are vehicles!",
        "nature_wonders": "Great job! The other three are wonders of nature!"
      }
    },
    "puzzles": {
      "prompt": "Put the picture puzzle together!",
      "win": "Hooray! You solved the puzzle!",
      "peekSpoken": "Take a peek at the full picture!",
      "controlsHint": "Drag a piece onto the board or tap a piece and tap its spot!",
      "chooseCategory": "Choose a puzzle theme",
      "chooseDifficulty": "Choose puzzle difficulty",
      "peekBtn": "Peek",
      "nextBtn": "Next Puzzle!",
      "starsLabel": "Stars: {count}",
      "slotLabel": "Spot {num}",
      "pieceLabel": "Piece {num}",
      "tryOtherSlot": "Try another spot!",
      "levels": {
        "easy": "Easy (2×2)",
        "medium": "Medium (3×2)",
        "hard": "Hard (3×3)",
        "challenge": "Challenge (4×4)",
        "master": "Master (5×5)"
      },
      "categories": {
        "animals": "Animals",
        "space": "Space",
        "vehicles": "Machines",
        "nature_wonders": "Nature",
        "random": "Random"
      }
    },
    "maze": {
      "prompt": "Help our friend reach the goal!",
      "controlsHint": "Trace along the path, tap a square, or use the big arrows!",
      "chooseTheme": "Choose adventure",
      "chooseDifficulty": "Choose maze difficulty",
      "hintBtn": "Hint",
      "hintSpoken": "Follow the glowing steps!",
      "newMaze": "New Maze!",
      "starsLabel": "Stars: {count}",
      "dirUp": "Up",
      "dirDown": "Down",
      "dirLeft": "Left",
      "dirRight": "Right",
      "levels": {
        "easy": "Easy (5×5)",
        "medium": "Medium (7×7)",
        "hard": "Hard (9×9)",
        "challenge": "Challenge (11×11)",
        "master": "Master (13×13)"
      },
      "themes": {
        "bunny": "Bunny → Carrot",
        "astronaut": "Astronaut → Rocket",
        "fire_truck": "Fire Truck → Flame",
        "kitten": "Kitten → Fish",
        "dinosaur": "Dinosaur → Nest",
        "pirate_ship": "Ship → Treasure"
      },
      "wins": {
        "bunny": "Hooray! The bunny found the crunchy carrot!",
        "astronaut": "Awesome! The astronaut reached the rocket!",
        "fire_truck": "Super! The fire truck put out the little flame!",
        "kitten": "Yay! The kitten found the yummy fish!",
        "dinosaur": "Wonderful! The dinosaur reached the egg nest!",
        "pirate_ship": "Hooray! The pirate ship found the treasure chest!"
      }
    },
    "shadow": {
      "prompt": "Find the shadow!",
      "roundLabel": "Round {current}",
      "starsLabel": "Stars: {score}",
      "correct": "Yay! You matched the shadow!",
      "tryAgain": "Try another picture!",
      "nextRound": "Next Shadow"
    },
    "sorting": {
      "modeColor": "By Color",
      "modeShape": "By Shape",
      "promptColor": "Sort by color!",
      "promptShape": "Sort by shape!",
      "hint": "Tap or drag to the matching basket!",
      "starsLabel": "Stars: {score}",
      "correct": "Awesome! Right basket!",
      "tryAgain": "Hmm, try another basket!",
      "colors": {
        "red": "Red",
        "blue": "Blue",
        "yellow": "Yellow",
        "green": "Green"
      },
      "shapes": {
        "circle": "Circle",
        "square": "Square",
        "triangle": "Triangle",
        "star": "Star"
      }
    },
    "tierEasy": "Easy (2×3)",
    "tierMedium": "Medium (3×4)",
    "tierHard": "Challenge (4×4)",
    "moves": "Moves: {count}",
    "memoryWinTitle": "Yay! You found every pair!",
    "memoryWinMsg": "Finished in {moves} moves.",
    "oddPrompt": "Tap the picture that is different!",
    "oddRound": "Puzzle {current}",
    "oddCorrect": "Great eye! You found it!",
    "oddTryAgain": "Take one more friendly look!",
    "oddScore": "Stars: {score}",
    "nextPuzzle": "Next Puzzle",
    "seasonsDressup": {
      "title": "Seasons & Dress-Up",
      "prompt": "Look at the weather outside and pick three right clothes for our friend!",
      "tryAgain": "Hmm, another outfit fits this weather better! Try again!",
      "roundWin": "Hooray! You dressed our friend for all four seasons and earned a star!",
      "roundWinSub": "A shiny new star joined your album!",
      "seasonComplete": "Great outfit! Our friend is ready to play outside!",
      "modeGame": "Dress for the Weather",
      "modeFree": "Free Dress-Up",
      "nextSeasonBtn": "Next Season",
      "playAgainBtn": "Play Again",
      "resetOutfitBtn": "Clear Outfit",
      "progressLabel": "Dressed: {done}/{total}",
      "seasonCounter": "Season {current}/{total}",
      "freeHint": "Pick any season and mix outfits freely!",
      "slots": {
        "head": "Head & Accessory",
        "top": "Top & Coat",
        "bottom": "Shoes & Bottoms"
      },
      "seasonLabels": {
        "spring": "Spring",
        "summer": "Summer",
        "autumn": "Autumn",
        "winter": "Winter"
      },
      "weatherLabels": {
        "spring": "Rain & Puddles",
        "summer": "Sun & Heat",
        "autumn": "Wind & Leaves",
        "winter": "Snow & Cold"
      },
      "prompts": {
        "spring": "It is spring with rain and puddles! What should we wear?",
        "summer": "It is summer with bright sun and heat! What should we wear?",
        "autumn": "It is autumn with wind and falling leaves! What should we wear?",
        "winter": "It is winter with snow and cold! What should we wear?"
      },
      "items": {
        "winter_hat": "Winter Hat",
        "sun_cap": "Sun Cap",
        "sun_glasses": "Sunglasses",
        "umbrella": "Umbrella",
        "scarf": "Warm Scarf",
        "winter_coat": "Winter Coat",
        "raincoat": "Raincoat",
        "tshirt": "T-Shirt",
        "hoodie": "Cozy Hoodie",
        "windbreaker": "Windbreaker",
        "winter_boots": "Snow Boots",
        "rain_boots": "Rain Boots",
        "shorts": "Shorts",
        "sneakers": "Sneakers",
        "sandals": "Sandals"
      }
    },
    "tangram": {
      "prompt": "Build the figure with the colorful shapes!",
      "chooseMode": "Choose mode",
      "chooseDifficulty": "Choose tangram difficulty",
      "tiers": {
        "guided": "Guided",
        "shadow": "Shadow-Only"
      },
      "modes": {
        "build": "Build the Figure",
        "free": "Free Builder"
      },
      "chooseFigure": "Choose figure",
      "piecesTray": "Shape pieces",
      "buildHint": "Drag the colorful shapes or tap a shape and then its spot.",
      "freeHint": "Arrange the wooden shapes freely, rotate them, and change colors!",
      "figureComplete": "Great job! You built {name}!",
      "nextFigureBtn": "Next Figure",
      "addShape": "Add shape",
      "removePiece": "Remove",
      "clearBoard": "Clear",
      "shapes": {
        "triangle": "Triangle",
        "square": "Square",
        "rect": "Rectangle",
        "rhombus": "Diamond",
        "circle": "Circle"
      },
      "figures": {
        "house": "House",
        "rocket": "Rocket",
        "fish": "Fish",
        "cat": "Cat",
        "pine_tree": "Pine Tree",
        "boat": "Boat",
        "butterfly": "Butterfly",
        "dinosaur": "Dinosaur",
        "robot": "Robot",
        "train": "Train",
        "castle": "Castle",
        "owl": "Owl"
      }
    },
    "robotCoder": {
      "prompt": "Help the little robot reach the star using the arrows!",
      "chooseLevel": "Choose level",
      "levelLabel": "Level {num}",
      "boardLabel": "{size} by {size} robot grid",
      "tiers": {
        "easy": "Easy",
        "medium": "Medium",
        "challenge": "Challenge"
      },
      "dirs": {
        "up": "Up",
        "right": "Right",
        "down": "Down",
        "left": "Left"
      },
      "arrowsLabel": "Direction arrows",
      "tapeTitle": "Command tape",
      "tapePlaceholder": "Tap the arrows to build the robot's path!",
      "tapToRemove": "Tap to remove this step",
      "runBtn": "Go",
      "stepBtn": "Step",
      "undoBtn": "Undo",
      "clearBtn": "Clear",
      "hintBtn": "Hint",
      "nextLevel": "Next Level",
      "emptyTape": "Add some arrows to the command tape first!",
      "running": "The robot is moving...",
      "stepProgress": "Step {current} of {total}",
      "notThereYet": "Almost there! Add more arrows to reach the star!",
      "outOfBounds": "Oops! On step {step} the robot reached the edge. Fix that step and try again!",
      "hitObstacle": "Oops! Step {step} bumped into an obstacle. Fix that step and try again!",
      "tryAgain": "Oops! The robot bumped into something. Fix that step and try again!",
      "levelWin": "Yay! The robot reached the star!",
      "hintSpoken": "Here is a hint for the next arrow!",
      "hintReadyRun": "Your path is ready! Tap Go ▶!",
      "hintAddArrow": "Try adding the {arrow} ({dir}) arrow!",
      "hintFixStep": "Check step {step} and try going {dir}!"
    }
  },
  "create": {
    "tabs": {
      "sketch": "Sketchpad",
      "tracing": "Tracing Studio",
      "connectDots": "Connect the Dots",
      "xylophone": "Xylophone",
      "coloring": "Coloring Book",
      "musicStudio": "Music Studio",
      "stickerSandbox": "Sticker Sandbox",
      "colorLab": "Color Lab"
    },
    "stickerSandbox": {
      "prompt": "Decorate the scene with your favorite stickers!",
      "reward": "Wonderful scene! You earned a star!"
    },
    "connectDots": {
      "prompt": "Connect the dots in order starting from one!",
      "hintSpoken": "Look at the glowing number!",
      "controlsHint": "Drag with your stylus or finger from dot to dot, or tap the next number!",
      "chooseRange": "Choose number range",
      "chooseMode": "Choose sequence mode",
      "chooseFigure": "Choose a figure",
      "canvasLabel": "Connect the dots drawing area",
      "mysteryFigure": "Mystery Picture",
      "nextDot": "Next: {num}",
      "hintBtn": "Hint",
      "restartBtn": "Start Over",
      "colorBtn": "Color It!",
      "nextFigure": "Next Shape",
      "colorPalette": "Coloring palette",
      "pickFillColor": "Pick a color",
      "fillShapeBtn": "Fill Shape",
      "ranges": {
        "easy_10": "Easy (1–10)",
        "medium_20": "Medium (1–20)"
      },
      "tiers": {
        "easy": "Easy",
        "medium": "Medium",
        "hard": "Hard"
      },
      "modes": {
        "numbers": "Numbers 1-2-3",
        "skip2": "Skip by 2s (2-4-6)",
        "alphabet": "Alphabet A-B-C"
      },
      "names": {
        "star": "Star",
        "house": "House",
        "boat": "Boat",
        "heart": "Heart",
        "fish": "Fish",
        "crown": "Crown",
        "tulip": "Tulip",
        "rocket": "Rocket",
        "butterfly": "Butterfly",
        "pine_tree": "Pine Tree",
        "dinosaur": "Dinosaur",
        "car": "Car",
        "cat": "Cat",
        "owl": "Owl",
        "airplane": "Airplane",
        "whale": "Whale",
        "train": "Train",
        "elephant": "Elephant",
        "tractor": "Tractor",
        "helicopter": "Helicopter",
        "trex": "T-Rex",
        "castle": "Castle",
        "robot": "Robot",
        "octopus": "Octopus"
      },
      "figures": {
        "star": "Hooray! You drew a star!",
        "house": "Hooray! You drew a house!",
        "boat": "Hooray! You drew a boat!",
        "heart": "Hooray! You drew a heart!",
        "fish": "Hooray! You drew a fish!",
        "crown": "Hooray! You drew a crown!",
        "tulip": "Hooray! You drew a tulip!",
        "rocket": "Hooray! You drew a rocket!",
        "butterfly": "Hooray! You drew a butterfly!",
        "pine_tree": "Hooray! You drew a pine tree!",
        "dinosaur": "Hooray! You drew a dinosaur!",
        "car": "Hooray! You drew a car!",
        "cat": "Hooray! You drew a cat!",
        "owl": "Hooray! You drew an owl!",
        "airplane": "Hooray! You drew an airplane!",
        "whale": "Hooray! You drew a whale!",
        "train": "Hooray! You drew a train!",
        "elephant": "Hooray! You drew an elephant!",
        "tractor": "Hooray! You drew a tractor!",
        "helicopter": "Hooray! You drew a helicopter!",
        "trex": "Hooray! You drew a T-Rex!",
        "castle": "Hooray! You drew a castle!",
        "robot": "Hooray! You drew a robot!",
        "octopus": "Hooray! You drew an octopus!"
      }
    },
    "tracing": {
      "prompt": "Trace along the dotted line!",
      "win": "Awesome tracing!",
      "winLines": "Great job! Super smooth line!",
      "winShapes": "Wonderful! You traced the shape!",
      "hint": "Start at the green dot and trace along the dashes with your stylus or finger!",
      "hintGhost": "Follow the faint ghost guide and turn waypoints with your stylus!",
      "stayOnPathHint": "Try staying a little closer to the guide!",
      "chooseItem": "Choose a guide",
      "chooseDifficulty": "Choose difficulty",
      "ghostGuideBadge": "Ghost Guide",
      "starsLabel": "Stars: {count}",
      "traceAgain": "Trace Again",
      "nextBtn": "Next!",
      "tiers": {
        "easy": "Easy (⭐)",
        "medium": "Medium (⭐⭐)",
        "hard": "Challenge — Ghost Guide (⭐⭐⭐)"
      },
      "packs": {
        "lines": "Lines & Waves",
        "shapes": "Shapes",
        "challenges": "Challenges",
        "numbers": "Numbers 1–10",
        "letters": "Letters"
      },
      "lines": {
        "horizontal": "Straight Line",
        "vertical": "Vertical Line",
        "zigzag": "Zigzag",
        "wave": "Wave",
        "rainbow": "Rainbow Arc",
        "spiral": "Spiral"
      },
      "shapes": {
        "circle": "Circle",
        "square": "Square",
        "triangle": "Triangle",
        "star": "Star",
        "heart": "Heart"
      },
      "challenges": {
        "spiral": "Spiral",
        "figure_eight": "Figure Eight",
        "sharp_zigzag": "Sharp Zigzag",
        "double_wave": "Double Wave",
        "loops": "Loops",
        "castle_steps": "Castle Steps",
        "hexagon": "Hexagon",
        "diamond": "Diamond",
        "crescent": "Crescent Moon",
        "crown_trace": "Crown",
        "house_trace": "House",
        "rocket_trace": "Rocket",
        "boat_trace": "Sailboat"
      }
    },
    "coloring": {
      "prompt": "Pick a color and tap to fill!",
      "reset": "Reset Picture",
      "templates": {
        "dino": "Friendly Dinosaur",
        "rocket": "Space Rocket",
        "whale": "Happy Whale",
        "firetruck": "Fire Truck",
        "butterfly": "Butterfly",
        "castle": "Castle",
        "space_adventure": "Space Adventure",
        "underwater_reef": "Underwater Reef",
        "dino_valley": "Dino Valley",
        "medieval_castle": "Medieval Castle",
        "express_train": "Express Train"
      }
    },
    "brushSize": "Brush",
    "brushSizesGroup": "Brush size",
    "brushSizeSmall": "Small brush",
    "brushSizeMedium": "Medium brush",
    "brushSizeLarge": "Large brush",
    "rainbowBrush": "Rainbow Brush",
    "sizeS": "Small",
    "sizeM": "Medium",
    "sizeL": "Large",
    "eraser": "Eraser",
    "stamps": "Stamps",
    "stampStar": "Star",
    "stampRocket": "Rocket",
    "stampDino": "Dino",
    "stampHeart": "Heart",
    "undo": "Undo",
    "undoLabel": "Undo last step",
    "clear": "Clear",
    "saveGallery": "Save",
    "downloadPng": "Save PNG",
    "savedNotice": "Drawing saved to your gallery!",
    "saveError": "Could not save your drawing.",
    "galleryTitle": "My Gallery",
    "galleryEmpty": "No saved drawings yet.",
    "galleryLoad": "Open",
    "galleryDelete": "Delete",
    "galleryOpen": "My Gallery",
    "galleryCount": "{count} / {max}",
    "gallerySourceSketch": "Sketchpad",
    "gallerySourceColoring": "Coloring",
    "galleryReopenCanvas": "Open on Canvas",
    "galleryDeleteArm": "Tap again to delete",
    "galleryDeletedNotice": "Artwork removed.",
    "galleryClose": "Close",
    "galleryPreviewLabel": "Artwork preview",
    "galleryStorageFullError": "Storage is unavailable or full on this device.",
    "xyloHint": "Tap the rainbow bars or slide your finger to play music!",
    "musicStudio": {
      "prompt": "Play the xylophone or piano, or repeat the melody!",
      "rhythmPrompt": "Listen carefully and repeat the melody!",
      "win": "Bravo! You played a wonderful melody!",
      "chooseMode": "Choose mode",
      "chooseInstrument": "Choose instrument",
      "modes": {
        "free": "Free Play & Melodies",
        "rhythm": "Rhythm Memory"
      },
      "instruments": {
        "xylophone": "Xylophone",
        "piano": "Piano"
      },
      "notes": {
        "do": "Do",
        "re": "Re",
        "mi": "Mi",
        "fa": "Fa",
        "sol": "Sol",
        "la": "La",
        "si": "Si",
        "doHigh": "Do"
      },
      "melodiesTitle": "Kids Melodies",
      "guideMeLabel": "Guide Me",
      "melodies": {
        "twinkle": "Twinkle Star",
        "bunny": "Little Bunny",
        "rainbow": "Rainbow Walk",
        "ladder": "Happy Ladder"
      },
      "playDemo": "Play Demo",
      "restartMelody": "Restart",
      "freePlayBtn": "Free Play",
      "listenDemo": "Listen to the melody...",
      "guideHint": "Tap the glowing key!",
      "watchListen": "Listen and watch the glowing keys...",
      "yourTurn": "Your turn! Repeat the melody!",
      "rhythmLevel": "Level {level}/{total} • {notes} notes",
      "replaySeq": "Replay",
      "newRhythm": "New Game",
      "rhythmRetry": "Almost! Listen again and try once more!",
      "rhythmLevelClear": "Awesome! Moving to the next level!",
      "rhythmStarEarned": "Hooray! You earned a star! Ready for 5 notes?",
      "rhythmAllClear": "Super musician! You mastered all 4 levels!"
    },
    "colorLab": {
      "prompt": "Mix two colors in the bowl!",
      "challengeBtn": "Challenge",
      "challengeTarget": "Challenge: Make {color}!",
      "challengeWon": "Hooray! You made {color}!",
      "nextChallengeBtn": "Next Color",
      "hintBtn": "Hint",
      "rinseBtn": "Rinse Bowl",
      "emptyBowlHint": "Tap or drop 2 paint drops into the bowl!",
      "jarsLabel": "Paint jars",
      "colors": {
        "red": "Red",
        "yellow": "Yellow",
        "blue": "Blue",
        "white": "White",
        "black": "Black",
        "orange": "Orange",
        "green": "Green",
        "purple": "Purple",
        "pink": "Pink",
        "lightBlue": "Light blue",
        "gray": "Gray",
        "brown": "Brown",
        "lightYellow": "Light yellow",
        "darkRed": "Dark red",
        "darkBlue": "Dark blue"
      }
    },
    "palette": {
      "colors": {
        "light_green": "Light green",
        "dark_green": "Dark green",
        "teal": "Teal",
        "sky_blue": "Sky blue",
        "blue": "Blue",
        "peach": "Peach",
        "light_brown": "Light brown",
        "rainbow": "Rainbow"
      }
    }
  },
  "media": {
    "toggleLabel": "View mode",
    "photo": "Photo",
    "drawing": "Drawing",
    "tapToZoom": "Zoom photo: {name}"
  },
  "stickers": {
    "title": "Sticker Album",
    "modeAlbum": "Album",
    "modeSandbox": "Sandbox",
    "welcome": "Welcome to your sticker album!",
    "unlockedToast": "Hooray! You unlocked a new sticker!",
    "tapLocked": "Earn more stars to unlock this sticker!",
    "sceneCleared": "Scene cleared! Place your stickers again!",
    "openAlbumBtn": "Open Album",
    "starsTotal": "Stars: {count}",
    "collectedCount": "Stickers: {count}/{total}",
    "nextUnlockHint": "{stars} more stars until your next sticker!",
    "allUnlocked": "Hooray! You collected all 36 stickers!",
    "boardHint": "Tap an unlocked sticker to stamp it, then drag it anywhere on the scene!",
    "clearScene": "Clear Scene",
    "sceneEmpty": "Tap a sticker below to decorate this scene!",
    "lockedLabel": "Locked — {stars} more stars needed",
    "removeSticker": "Remove sticker",
    "pages": {
      "space": "Space Explorers",
      "animals": "Animal Friends",
      "machines": "Mighty Machines",
      "magic": "Magic & Nature"
    },
    "items": {
      "rocket": "Rocket",
      "astronaut": "Astronaut",
      "saturn": "Saturn",
      "shooting_star": "Shooting Star",
      "moon_rover": "Moon Rover",
      "alien_friend": "Alien Friend",
      "ufo": "UFO",
      "telescope": "Telescope",
      "sun_smile": "Sun Smile",
      "baby_lion": "Baby Lion",
      "happy_elephant": "Happy Elephant",
      "cute_panda": "Cute Panda",
      "jumping_dolphin": "Jumping Dolphin",
      "smiling_dino": "Smiling Dino",
      "little_owl": "Little Owl",
      "puppy": "Puppy",
      "kitten": "Kitten",
      "butterfly": "Butterfly",
      "fire_truck": "Fire Truck",
      "steam_train": "Steam Train",
      "excavator": "Excavator",
      "airplane": "Airplane",
      "pirate_ship": "Pirate Ship",
      "submarine": "Submarine",
      "helicopter": "Helicopter",
      "hot_air_balloon": "Hot Air Balloon",
      "racing_car": "Racing Car",
      "rainbow": "Rainbow",
      "golden_crown": "Golden Crown",
      "magic_wand": "Magic Wand",
      "treasure_chest": "Treasure Chest",
      "castle": "Castle",
      "volcano": "Volcano",
      "cupcake": "Cupcake",
      "trophy": "Trophy",
      "glowing_diamond": "Glowing Diamond"
    }
  },
  "dailyMission": {
    "title": "Daily Mission ({done}/{total})",
    "subtitle": "Finish 3 fun activities today for a bonus sticker!",
    "completedBanner": "Hooray! Today's mission is complete and your bonus sticker is unlocked!",
    "doneLabel": "Done",
    "completeToastTitle": "Daily Mission 3/3!",
    "completeToastBody": "You earned a bonus sticker and +2 stars!",
    "completeSpoken": "Hooray! You completed today's mission and earned a bonus sticker!"
  },
  "activities": {
    "discovery_quiz": "Discovery Quiz",
    "animal_quiz": "Animal Kingdom",
    "word_builder": "Word Builder",
    "visual_math": "Visual Math",
    "number_match": "Number Match",
    "size_order": "Size Order",
    "space_quiz": "Space Quiz",
    "memory": "Memory Match",
    "logic_patterns": "Logic Patterns",
    "puzzles": "Photo Puzzles",
    "shadow_match": "Shadow Match",
    "sorting": "Shape & Color Sort",
    "maze": "Adventure Mazes",
    "tracing": "Stylus Tracing",
    "connect_dots": "Connect the Dots",
    "music_studio": "Music Studio",
    "dinosaurs": "Dinosaurs & Fossils",
    "seasons_dressup": "Seasons Dress-Up",
    "professions": "Professions",
    "bedtime_stories": "Bedtime Stories",
    "tangram": "Tangram",
    "color_lab": "Color Lab",
    "sticker_sandbox": "Sticker Scene",
    "phonics_syllables": "Phonics & Syllable Train",
    "robot_coder": "Robot Explorer"
  },
  "stickerSandbox": {
    "scenesLabel": "Choose a scene",
    "controlsLabel": "Sticker controls",
    "countBadge": "{count}/{max} stickers",
    "emptyHint": "Tap or drag a sticker from below onto the scene!",
    "bigger": "Bigger",
    "smaller": "Smaller",
    "flip": "Flip",
    "deleteSelected": "Delete",
    "clearScene": "Clear Scene",
    "paletteTitle": "Your Stickers",
    "starterHint": "3 starter stickers • Earn stars to unlock all 36!",
    "sceneFull": "Scene is full (max {max} stickers). Remove a sticker to add a new one!",
    "scenes": {
      "space": "Space",
      "jungle": "Jungle & Meadow",
      "ocean": "Ocean",
      "city": "City & Road"
    }
  },
  "scaffolding": {
    "tryRemaining": "Try one of the remaining choices!",
    "countAndTryRemaining": "Count carefully and try one of the remaining choices!"
  }
};
