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
    "noModules": "All modules are currently turned off. A parent can enable them from the Parents button."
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
    "hint": "Parent: press and hold for 3 seconds"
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
    "limit15": "15m",
    "limit30": "30m",
    "limit45": "45m",
    "limit60": "60m",
    "limitUnlimited": "Unlimited",
    "extend15": "+15 min",
    "resetTimer": "Reset Today's Timer",
    "lockNow": "Start Break Now",
    "generalTitle": "Language & Audio",
    "language": "Language",
    "sound": "Sound Effects",
    "tts": "Voice Narration",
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
    "offlineReady": "Offline Ready: {cachedAudio} / {totalAudio} audio clips — Ready for Airplane Mode",
    "offlineSyncing": "Downloading offline pack: {cachedAudio} / {totalAudio} audio clips...",
    "offlinePartial": "Offline cache: {cachedAudio} / {totalAudio} audio clips ({cachedCore} / {totalCore} app files)",
    "offlineUnavailable": "Offline caching requires HTTPS (GitHub Pages) or localhost.",
    "offlineError": "Some files are not cached yet. Connect to the internet and try again.",
    "offlineSyncBtn": "Verify & Preload Offline Pack",
    "offlineSyncingBtn": "Syncing...",
    "offlineMeta": "App files: {cachedCore}/{totalCore} • Version: {version}"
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
      "vehicles": "Vehicles & Machines"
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
        }
      }
    }
  },
  "learn": {
    "subtabs": {
      "discovery": "Discovery Cards",
      "alphabet": "ABC",
      "counting": "Counting 1–10",
      "numberMatch": "Number Match",
      "sizeOrder": "Size Order"
    },
    "tabs": {
      "dinosaurs": "Dinosaurs",
      "oceans": "Oceans",
      "nature": "Nature"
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
        "10": "Ten"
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
      }
    }
  },
  "play": {
    "tabs": {
      "memory": "Memory Match",
      "odd": "Odd One Out",
      "shadow": "Shadow Match",
      "sorting": "Shape & Color Sort",
      "maze": "Adventure Mazes"
    },
    "maze": {
      "prompt": "Help our friend reach the goal!",
      "controlsHint": "Trace along the path, tap a square, or use the big arrows!",
      "chooseTheme": "Choose adventure",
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
        "hard": "Hard (9×9)"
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
    "nextPuzzle": "Next Puzzle"
  },
  "create": {
    "tabs": {
      "sketch": "Sketchpad",
      "xylophone": "Xylophone",
      "coloring": "Coloring Book"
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
        "castle": "Castle"
      }
    },
    "brushSize": "Brush",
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
    "clear": "Clear",
    "saveGallery": "Save",
    "downloadPng": "Save PNG",
    "savedNotice": "Drawing saved to your gallery!",
    "saveError": "Could not save your drawing.",
    "galleryTitle": "My Gallery",
    "galleryEmpty": "No saved drawings yet.",
    "galleryLoad": "Open",
    "galleryDelete": "Delete",
    "xyloHint": "Tap the rainbow bars or slide your finger to play music!"
  }
};
