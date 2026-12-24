/**
 * Offline KidNet — Bulgarian dictionary ES module mirror.
 *
 * Synced directly from canonical js/i18n/bg.json so js/core/i18n.js loads
 * translations under script-src 'self' while keeping connect-src 'none'.
 */

export default {
  "app": {
    "title": "KidNet"
  },
  "nav": {
    "home": "Начало",
    "parents": "Родители"
  },
  "common": {
    "cancel": "Отказ",
    "done": "Готово",
    "listen": "Чуй пак",
    "next": "Напред",
    "playAgain": "Играй отново",
    "backToCards": "Към картите",
    "stars": "Звезди",
    "close": "Затвори"
  },
  "home": {
    "greeting": "Здравей, малък изследователю!",
    "subtitle": "Избери какво искаш да правим днес",
    "noModules": "В момента всички модули са изключени. Родител може да ги включи от бутона „Родители“."
  },
  "modules": {
    "explore": {
      "title": "Космос",
      "desc": "Слънцето и 8 планети"
    },
    "learn": {
      "title": "Открития",
      "desc": "Динозаври, океани и природа"
    },
    "play": {
      "title": "Игри",
      "desc": "Памет и логически задачи"
    },
    "create": {
      "title": "Ателие",
      "desc": "Рисуване и ксилофон"
    }
  },
  "break": {
    "title": "Време е за почивка!",
    "message": "Днес игра много и научи страхотни неща. Нека очите ти си починат малко!",
    "hint": "Родител: задръж бутона за 3 секунди"
  },
  "pin": {
    "title": "Родителски PIN",
    "subtitle": "Въведете 4-цифрения код за достъп",
    "clear": "C",
    "wrong": "Грешен PIN. Остават {left} опита.",
    "lockout": "Твърде много опити. Опитайте след {sec} сек.",
    "cryptoError": "Грешка при проверка на кода. Опитайте отново."
  },
  "caregiver": {
    "title": "Родителски панел",
    "subtitle": "Настройки за безопасно и спокойно ползване",
    "defaultPinTitle": "Използвате стандартния PIN (1234).",
    "defaultPinBody": "Препоръчваме да го смените по-долу за по-добра защита.",
    "screenTimeTitle": "Дневно екранно време",
    "usedToday": "Използвано днес",
    "remainingToday": "Оставащо",
    "statusLabel": "Статус",
    "statusActive": "Активно",
    "statusLocked": "Почивка",
    "unlimited": "Без лимит",
    "limit15": "15 мин",
    "limit30": "30 мин",
    "limit45": "45 мин",
    "limit60": "60 мин",
    "limitUnlimited": "Без лимит",
    "extend15": "+15 мин",
    "resetTimer": "Нулирай днешния таймер",
    "lockNow": "Почивка сега",
    "generalTitle": "Език и звук",
    "language": "Език",
    "sound": "Звукови ефекти",
    "tts": "Гласово четене",
    "modulesTitle": "Активни модули",
    "changePinTitle": "Смяна на родителски PIN",
    "newPin": "Нов PIN (4 цифри)",
    "confirmPin": "Потвърдете PIN",
    "savePin": "Запази PIN",
    "pinInvalid": "PIN кодът трябва да е точно 4 цифри.",
    "pinMismatch": "Двата PIN кода не съвпадат.",
    "pinSaved": "Новият PIN е запазен успешно!",
    "pinSaveError": "Неуспешно запазване на новия PIN."
  },
  "explore": {
    "title": "Планетариум",
    "hint": "Докосни планета или Слънцето, за да чуеш интересни факти!",
    "objects": {
      "sun": {
        "name": "Слънцето",
        "facts": [
          {
            "icon": "fire",
            "text": "Слънцето е голяма топла звезда, която ни дава светлина."
          },
          {
            "icon": "orbit",
            "text": "Всички планети обикалят около него в кръг."
          },
          {
            "icon": "sparkle",
            "text": "То помага на цветята и дърветата да растат."
          }
        ]
      },
      "mercury": {
        "name": "Меркурий",
        "facts": [
          {
            "icon": "speed",
            "text": "Меркурий е най-близката и най-бърза планета до Слънцето."
          },
          {
            "icon": "size",
            "text": "Тя е най-малката планета в Слънчевата система."
          },
          {
            "icon": "rock",
            "text": "Има много кратери, точно като нашата Луна."
          }
        ]
      },
      "venus": {
        "name": "Венера",
        "facts": [
          {
            "icon": "cloud",
            "text": "Венера е обвита в гъсти златисти облаци."
          },
          {
            "icon": "fire",
            "text": "Тя е най-горещата планета от всички."
          },
          {
            "icon": "sparkle",
            "text": "Свети много ярко на небето рано сутрин и вечер."
          }
        ]
      },
      "earth": {
        "name": "Земята",
        "facts": [
          {
            "icon": "heart",
            "text": "Земята е нашият красив дом в космоса!"
          },
          {
            "icon": "wave",
            "text": "Повече от половината ѝ е покрита със синя вода."
          },
          {
            "icon": "leaf",
            "text": "Тук живеят хора, животни и милиони растения."
          }
        ]
      },
      "mars": {
        "name": "Марс",
        "facts": [
          {
            "icon": "rock",
            "text": "Марс е Червената планета заради ръждивия си прах."
          },
          {
            "icon": "size",
            "text": "Там се намира най-високият вулкан в Слънчевата система."
          },
          {
            "icon": "sparkle",
            "text": "Учени изпращат малки роботчета да го разглеждат."
          }
        ]
      },
      "jupiter": {
        "name": "Юпитер",
        "facts": [
          {
            "icon": "size",
            "text": "Юпитер е най-голямата планета – истински гигант!"
          },
          {
            "icon": "wind",
            "text": "Направен е от газ и има шарени облачни ивици."
          },
          {
            "icon": "sparkle",
            "text": "Има огромно червено петно като голяма буря."
          }
        ]
      },
      "saturn": {
        "name": "Сатурн",
        "facts": [
          {
            "icon": "ring",
            "text": "Сатурн има прекрасни пръстени от лед и скали."
          },
          {
            "icon": "wind",
            "text": "Той е много лек газов гигант."
          },
          {
            "icon": "orbit",
            "text": "Пръстените му се виждат дори с малък телескоп."
          }
        ]
      },
      "uranus": {
        "name": "Уран",
        "facts": [
          {
            "icon": "snow",
            "text": "Уран е студен синьо-зелен леден гигант."
          },
          {
            "icon": "orbit",
            "text": "Той се върти настрани, сякаш се търкаля!"
          },
          {
            "icon": "ring",
            "text": "Има тънки и тихи пръстени около себе си."
          }
        ]
      },
      "neptune": {
        "name": "Нептун",
        "facts": [
          {
            "icon": "wave",
            "text": "Нептун е тъмносиня и най-далечната планета."
          },
          {
            "icon": "wind",
            "text": "Там духат най-силните ветрове в космоса."
          },
          {
            "icon": "snow",
            "text": "Много е студен, защото е далеч от Слънцето."
          }
        ]
      }
    }
  },
  "learn": {
    "tabs": {
      "dinosaurs": "Динозаври",
      "oceans": "Океани",
      "nature": "Природа"
    },
    "startQuiz": "Мини викторина (3 въпроса)",
    "quizLabel": "Въпрос {current} от {total}",
    "quizCorrect": "Браво! Точен отговор!",
    "quizTryAgain": "Почти! Опитай отново.",
    "quizCompleteTitle": "Страхотна работа!",
    "quizCompleteMsg": "Спечели {stars} от {total} звезди!",
    "categories": {
      "dinosaurs": {
        "items": {
          "trex": {
            "name": "Тиранозавър Рекс",
            "fact": "Имаше огромна усмивка с големи зъби и мънички лапички!"
          },
          "triceratops": {
            "name": "Трицератопс",
            "fact": "Носеше три рога и голяма яка на главата си. Обичаше растения."
          },
          "stegosaurus": {
            "name": "Стегозавър",
            "fact": "По гърба му имаше големи триъгълни плочки за защита."
          },
          "brachiosaurus": {
            "name": "Брахиозавър",
            "fact": "С дългата си шия достигаше листата най-горе по дърветата."
          }
        },
        "quiz": [
          {
            "prompt": "Кой динозавър има три рога на главата?",
            "choices": [
              "trex",
              "triceratops",
              "stegosaurus"
            ],
            "answer": "triceratops"
          },
          {
            "prompt": "Кой има най-дългата шия за високите дървета?",
            "choices": [
              "brachiosaurus",
              "trex",
              "triceratops"
            ],
            "answer": "brachiosaurus"
          },
          {
            "prompt": "Кой има триъгълни плочки по гърба си?",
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
            "name": "Син кит",
            "fact": "Синият кит е най-голямото животно на цялата Земя и обича да пее."
          },
          "dolphin": {
            "name": "Делфин",
            "fact": "Делфините са много умни, приятелски и обичат да скачат над вълните."
          },
          "turtle": {
            "name": "Морска костенурка",
            "fact": "Има здрава черупка и плува хиляди километри в топлия океан."
          },
          "octopus": {
            "name": "Октопод",
            "fact": "Има цели осем меки пипала и може да сменя цвета си!"
          }
        },
        "quiz": [
          {
            "prompt": "Кое морско животно има осем пипала?",
            "choices": [
              "dolphin",
              "octopus",
              "turtle"
            ],
            "answer": "octopus"
          },
          {
            "prompt": "Кое е най-голямото животно в океана?",
            "choices": [
              "whale",
              "turtle",
              "dolphin"
            ],
            "answer": "whale"
          },
          {
            "prompt": "Кое животно носи къщичката си като черупка?",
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
            "name": "Бухал",
            "fact": "Бухалът вижда отлично през нощта и тихо казва „бу-ху“."
          },
          "hedgehog": {
            "name": "Таралеж",
            "fact": "Когато се изплаши, таралежът се свива на бодлива топчица."
          },
          "butterfly": {
            "name": "Пеперуда",
            "fact": "Пеперудите имат шарени крилца и пият сладък нектар от цветята."
          },
          "bee": {
            "name": "Пчеличка",
            "fact": "Трудолюбивата пчела прави вкусен златист мед и помага на цветята."
          }
        },
        "quiz": [
          {
            "prompt": "Кой прави вкусен златист мед?",
            "choices": [
              "owl",
              "bee",
              "hedgehog"
            ],
            "answer": "bee"
          },
          {
            "prompt": "Кой обича да лети и да будува през нощта?",
            "choices": [
              "owl",
              "butterfly",
              "bee"
            ],
            "answer": "owl"
          },
          {
            "prompt": "Кое животинче се свива на бодлива топчица?",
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
      "memory": "Памет",
      "odd": "Кое е различно?"
    },
    "tierEasy": "Лесно (2×3)",
    "tierMedium": "Средно (3×4)",
    "tierHard": "Трудно (4×4)",
    "moves": "Ходове: {count}",
    "memoryWinTitle": "Браво! Намери всички двойки!",
    "memoryWinMsg": "Справи се за {moves} хода.",
    "oddPrompt": "Докосни картинката, която е различна!",
    "oddRound": "Задача {current}",
    "oddCorrect": "Точно така! Много наблюдателно!",
    "oddTryAgain": "Разгледай внимателно още веднъж!",
    "oddScore": "Звезди: {score}",
    "nextPuzzle": "Следваща задача"
  },
  "create": {
    "tabs": {
      "sketch": "Рисуване",
      "xylophone": "Ксилофон"
    },
    "brushSize": "Четка",
    "sizeS": "Малка",
    "sizeM": "Средна",
    "sizeL": "Голяма",
    "eraser": "Гума",
    "stamps": "Печати",
    "stampStar": "Звезда",
    "stampRocket": "Ракета",
    "stampDino": "Дино",
    "stampHeart": "Сърце",
    "undo": "Назад",
    "clear": "Изчисти",
    "saveGallery": "Запази",
    "downloadPng": "Свали PNG",
    "savedNotice": "Рисунката е запазена в галерията!",
    "saveError": "Не успяхме да запазим рисунката.",
    "galleryTitle": "Моята галерия",
    "galleryEmpty": "Все още няма запазени рисунки.",
    "galleryLoad": "Отвори",
    "galleryDelete": "Изтрий",
    "xyloHint": "Докосни цветните плочки или плъзни пръстче за музика!"
  }
};
