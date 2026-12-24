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
    "pinSaveError": "Could not save the new PIN."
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
    }
  },
  "learn": {
    "tabs": {
      "dinosaurs": "Dinosaurs",
      "oceans": "Oceans",
      "nature": "Nature"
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
      "odd": "Odd One Out"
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
      "xylophone": "Xylophone"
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
