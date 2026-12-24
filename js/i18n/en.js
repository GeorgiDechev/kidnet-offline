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
      "deepSpace": "Deep Space",
      "vehicles": "Vehicles & Machines"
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
        "station": "Space Home"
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
        }
      }
    }
  },
  "learn": {
    "subtabs": {
      "discovery": "Discovery Cards",
      "animalKingdom": "Animal Kingdom",
      "alphabet": "ABC",
      "counting": "Counting 1–10",
      "numberMatch": "Number Match",
      "sizeOrder": "Size Order"
    },
    "animalKingdom": {
      "title": "Animal Kingdom",
      "hint": "Pick a group and tap an animal to hear its sound and fun facts!",
      "modeEncyclopedia": "Encyclopedia",
      "modeQuiz": "Animal Quiz",
      "allGroups": "All (21)",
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
        "insects": "Insects"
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
        }
      }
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
