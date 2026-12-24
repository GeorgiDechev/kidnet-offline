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
    "pinSaveError": "Неуспешно запазване на новия PIN.",
    "offlineTitle": "Офлайн готовност (Самолетен режим)",
    "offlineChecking": "Проверка на офлайн кеша...",
    "offlineReady": "Офлайн готовност: {cachedAudio} / {totalAudio} аудио клипа — Готово за самолетен режим",
    "offlineSyncing": "Изтегляне за офлайн ползване: {cachedAudio} / {totalAudio} аудио клипа...",
    "offlinePartial": "Офлайн кеш: {cachedAudio} / {totalAudio} аудио клипа ({cachedCore} / {totalCore} системни файла)",
    "offlineUnavailable": "Офлайн кешът изисква HTTPS (GitHub Pages) или localhost.",
    "offlineError": "Не всички файлове са кеширани. Свържете се с интернет и опитайте отново.",
    "offlineSyncBtn": "Синхронизирай офлайн кеша",
    "offlineSyncingBtn": "Синхронизиране...",
    "offlineMeta": "Системни файлове: {cachedCore}/{totalCore} • Версия: {version}"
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
    },
    "tabs": {
      "space": "Планетариум",
      "vehicles": "Превозни средства и машини"
    },
    "vehicles": {
      "hint": "Докосни превозно средство, за да чуеш звука му и интересен факт!",
      "items": {
        "fire_truck": {
          "name": "Пожарна",
          "fact": "Бърза с дълга стълба и вода, за да помага на хората."
        },
        "police_car": {
          "name": "Полиция",
          "fact": "Пази града и пуска сини светлини, когато бърза."
        },
        "excavator": {
          "name": "Багер",
          "fact": "С голямата си кофа копае пясък и земя на строежа."
        },
        "train": {
          "name": "Влак",
          "fact": "Върви по релси и вози много пътници с весело ту-ту!"
        },
        "airplane": {
          "name": "Самолет",
          "fact": "Има големи крила и лети високо над облаците."
        },
        "boat": {
          "name": "Кораб",
          "fact": "Плува по водата и пренася хора и товари далече."
        },
        "rocket": {
          "name": "Ракета",
          "fact": "Излита право нагоре чак до звездите и планетите!"
        },
        "bicycle": {
          "name": "Колело",
          "fact": "Въртим педалите с крака и звъним весело със звънчето."
        }
      }
    }
  },
  "learn": {
    "subtabs": {
      "discovery": "Открития",
      "alphabet": "Азбука",
      "counting": "Броене 1–10",
      "numberMatch": "Свържи цифрите",
      "sizeOrder": "Подреди по големина"
    },
    "tabs": {
      "dinosaurs": "Динозаври",
      "oceans": "Океани",
      "nature": "Природа"
    },
    "alphabet": {
      "modeExplore": "Разгледай буквите",
      "modeQuiz": "Намери буквата!",
      "quizPrompt": "Намери буквата!",
      "hint": "Докосни буква, за да чуеш как звучи!",
      "starsLabel": "Звезди: {count}",
      "letters": [
        {
          "id": "01",
          "letter": "А",
          "word": "Ананас",
          "icon": "pineapple",
          "audioKey": "learn.alphabet.letters.01",
          "spoken": "А — Ананас."
        },
        {
          "id": "02",
          "letter": "Б",
          "word": "Балон",
          "icon": "balloon",
          "audioKey": "learn.alphabet.letters.02",
          "spoken": "Б — Балон."
        },
        {
          "id": "03",
          "letter": "В",
          "word": "Влак",
          "icon": "train",
          "audioKey": "learn.alphabet.letters.03",
          "spoken": "В — Влак."
        },
        {
          "id": "04",
          "letter": "Г",
          "word": "Гъба",
          "icon": "mushroom",
          "audioKey": "learn.alphabet.letters.04",
          "spoken": "Г — Гъба."
        },
        {
          "id": "05",
          "letter": "Д",
          "word": "Дърво",
          "icon": "tree",
          "audioKey": "learn.alphabet.letters.05",
          "spoken": "Д — Дърво."
        },
        {
          "id": "06",
          "letter": "Е",
          "word": "Елен",
          "icon": "deer",
          "audioKey": "learn.alphabet.letters.06",
          "spoken": "Е — Елен."
        },
        {
          "id": "07",
          "letter": "Ж",
          "word": "Жаба",
          "icon": "frog",
          "audioKey": "learn.alphabet.letters.07",
          "spoken": "Ж — Жаба."
        },
        {
          "id": "08",
          "letter": "З",
          "word": "Звезда",
          "icon": "star",
          "audioKey": "learn.alphabet.letters.08",
          "spoken": "З — Звезда."
        },
        {
          "id": "09",
          "letter": "И",
          "word": "Иглу",
          "icon": "igloo",
          "audioKey": "learn.alphabet.letters.09",
          "spoken": "И — Иглу."
        },
        {
          "id": "10",
          "letter": "Й",
          "word": "Йогурт",
          "icon": "yogurt",
          "audioKey": "learn.alphabet.letters.10",
          "spoken": "Й — Йогурт."
        },
        {
          "id": "11",
          "letter": "К",
          "word": "Коте",
          "icon": "cat",
          "audioKey": "learn.alphabet.letters.11",
          "spoken": "К — Коте."
        },
        {
          "id": "12",
          "letter": "Л",
          "word": "Лъв",
          "icon": "lion",
          "audioKey": "learn.alphabet.letters.12",
          "spoken": "Л — Лъв."
        },
        {
          "id": "13",
          "letter": "М",
          "word": "Мече",
          "icon": "bear",
          "audioKey": "learn.alphabet.letters.13",
          "spoken": "М — Мече."
        },
        {
          "id": "14",
          "letter": "Н",
          "word": "Носорог",
          "icon": "rhino",
          "audioKey": "learn.alphabet.letters.14",
          "spoken": "Н — Носорог."
        },
        {
          "id": "15",
          "letter": "О",
          "word": "Облак",
          "icon": "cloud",
          "audioKey": "learn.alphabet.letters.15",
          "spoken": "О — Облак."
        },
        {
          "id": "16",
          "letter": "П",
          "word": "Пеперуда",
          "icon": "butterfly",
          "audioKey": "learn.alphabet.letters.16",
          "spoken": "П — Пеперуда."
        },
        {
          "id": "17",
          "letter": "Р",
          "word": "Ракета",
          "icon": "rocket",
          "audioKey": "learn.alphabet.letters.17",
          "spoken": "Р — Ракета."
        },
        {
          "id": "18",
          "letter": "С",
          "word": "Слънце",
          "icon": "sun",
          "audioKey": "learn.alphabet.letters.18",
          "spoken": "С — Слънце."
        },
        {
          "id": "19",
          "letter": "Т",
          "word": "Торта",
          "icon": "cake",
          "audioKey": "learn.alphabet.letters.19",
          "spoken": "Т — Торта."
        },
        {
          "id": "20",
          "letter": "У",
          "word": "Усмивка",
          "icon": "smile",
          "audioKey": "learn.alphabet.letters.20",
          "spoken": "У — Усмивка."
        },
        {
          "id": "21",
          "letter": "Ф",
          "word": "Фар",
          "icon": "lighthouse",
          "audioKey": "learn.alphabet.letters.21",
          "spoken": "Ф — Фар."
        },
        {
          "id": "22",
          "letter": "Х",
          "word": "Хвърчило",
          "icon": "kite",
          "audioKey": "learn.alphabet.letters.22",
          "spoken": "Х — Хвърчило."
        },
        {
          "id": "23",
          "letter": "Ц",
          "word": "Цвете",
          "icon": "flower",
          "audioKey": "learn.alphabet.letters.23",
          "spoken": "Ц — Цвете."
        },
        {
          "id": "24",
          "letter": "Ч",
          "word": "Чадър",
          "icon": "umbrella",
          "audioKey": "learn.alphabet.letters.24",
          "spoken": "Ч — Чадър."
        },
        {
          "id": "25",
          "letter": "Ш",
          "word": "Шапка",
          "icon": "hat",
          "audioKey": "learn.alphabet.letters.25",
          "spoken": "Ш — Шапка."
        },
        {
          "id": "26",
          "letter": "Щ",
          "word": "Щъркел",
          "icon": "stork",
          "audioKey": "learn.alphabet.letters.26",
          "spoken": "Щ — Щъркел."
        },
        {
          "id": "27",
          "letter": "Ъ",
          "word": "Ъгъл",
          "icon": "corner",
          "audioKey": "learn.alphabet.letters.27",
          "spoken": "Ъ — Ъгъл."
        },
        {
          "id": "28",
          "letter": "Ь",
          "word": "Синьо",
          "icon": "blue_drop",
          "audioKey": "learn.alphabet.letters.28",
          "spoken": "Ер малък — синьо."
        },
        {
          "id": "29",
          "letter": "Ю",
          "word": "Юпитер",
          "icon": "planet",
          "audioKey": "learn.alphabet.letters.29",
          "spoken": "Ю — Юпитер."
        },
        {
          "id": "30",
          "letter": "Я",
          "word": "Ябълка",
          "icon": "apple",
          "audioKey": "learn.alphabet.letters.30",
          "spoken": "Я — Ябълка."
        }
      ]
    },
    "counting": {
      "modeExplore": "Брой 1–10",
      "modeQuiz": "Преброй и избери!",
      "quizPrompt": "Преброй и избери!",
      "hint": "Докосни число, за да преброим заедно!",
      "starsLabel": "Звезди: {count}",
      "themes": {
        "stars": "Звезди",
        "apples": "Ябълки",
        "rockets": "Ракети",
        "dinosaurs": "Динозаври"
      },
      "numbers": {
        "1": "Едно",
        "2": "Две",
        "3": "Три",
        "4": "Четири",
        "5": "Пет",
        "6": "Шест",
        "7": "Седем",
        "8": "Осем",
        "9": "Девет",
        "10": "Десет"
      }
    },
    "numberMatch": {
      "prompt": "Свържи цифрата с верния брой!",
      "hint": "Нарисувай линия с пръстче или докосни двете карти!",
      "starsLabel": "Звезди: {count}",
      "tryAgain": "Хм, преброй внимателно още веднъж!",
      "nextRound": "Следващ рунд!",
      "levels": {
        "easy": "Лесно (1–5)",
        "hard": "Средно (1–10)"
      },
      "themes": {
        "stars": "Звезди",
        "apples": "Ябълки",
        "rockets": "Ракети",
        "dinosaurs": "Динозаври",
        "cars": "Колички"
      },
      "wins": [
        "Браво! Свърза всички числа вярно!",
        "Страхотно броене! Истински шампион!"
      ]
    },
    "sizeOrder": {
      "prompt": "Подреди ги от най-малкото към най-голямото!",
      "hint": "Докосни или плъзни картинките върху празните места!",
      "setProgress": "Комплект {current} от {total}",
      "starsLabel": "Звезди: {count}",
      "slotCorrect": "Точно на място! Продължавай!",
      "tryAgain": "Опитай друго място по големина!",
      "nextSet": "Следващ комплект!",
      "slots": {
        "small": "Най-малко",
        "medium": "Средно",
        "large": "Най-голямо"
      },
      "items": {
        "mouse": "Мишка",
        "dog": "Куче",
        "elephant": "Слон",
        "bicycle": "Колело",
        "car": "Кола",
        "rocket": "Ракета",
        "moon": "Луна",
        "earth": "Земя",
        "sun": "Слънце",
        "ant": "Мравка",
        "frog": "Жаба",
        "whale": "Кит",
        "sprout": "Семенце",
        "flower": "Цвете",
        "tree": "Дърво",
        "chick": "Пиленце",
        "penguin": "Пингвин",
        "eagle": "Орел",
        "toy_car": "Количка",
        "bus": "Автобус",
        "train": "Влак",
        "pebble": "Камъче",
        "hill": "Хълм",
        "mountain": "Планина"
      },
      "wins": [
        "Чудесно! Подреди ги точно по големина!",
        "Браво! От най-малкото до най-голямото!"
      ]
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
      "odd": "Кое е различно?",
      "shadow": "Намери сянката",
      "sorting": "Сортиране",
      "maze": "Лабиринти"
    },
    "maze": {
      "prompt": "Помогни на героя да стигне до целта!",
      "controlsHint": "Плъзни пръстче по пътеката, докосни квадратче или ползвай стрелките!",
      "chooseTheme": "Избери приключение",
      "hintBtn": "Подсказка",
      "hintSpoken": "Следвай светещите стъпки!",
      "newMaze": "Нов лабиринт!",
      "starsLabel": "Звезди: {count}",
      "dirUp": "Нагоре",
      "dirDown": "Надолу",
      "dirLeft": "Наляво",
      "dirRight": "Надясно",
      "levels": {
        "easy": "Лесно (5×5)",
        "medium": "Средно (7×7)",
        "hard": "Трудно (9×9)"
      },
      "themes": {
        "bunny": "Зайче → Морков",
        "astronaut": "Астронавт → Ракета",
        "fire_truck": "Пожарна → Огънче",
        "kitten": "Котенце → Рибка",
        "dinosaur": "Динозавър → Гнездо",
        "pirate_ship": "Кораб → Съкровище"
      },
      "wins": {
        "bunny": "Браво! Зайчето намери вкусния морков!",
        "astronaut": "Браво! Астронавтът стигна до ракетата!",
        "fire_truck": "Супер! Пожарната изгаси огънчето!",
        "kitten": "Браво! Котенцето намери рибката!",
        "dinosaur": "Чудесно! Динозавърът стигна до гнездото!",
        "pirate_ship": "Ура! Корабът откри съкровището!"
      }
    },
    "shadow": {
      "prompt": "Намери сянката!",
      "roundLabel": "Кръг {current}",
      "starsLabel": "Звезди: {score}",
      "correct": "Браво! Точната сянка!",
      "tryAgain": "Опитай друга картинка!",
      "nextRound": "Следваща сянка"
    },
    "sorting": {
      "modeColor": "По цвят",
      "modeShape": "По форма",
      "promptColor": "Сортирай по цвят!",
      "promptShape": "Сортирай по форма!",
      "hint": "Докосни или плъзни към правилната кошница!",
      "starsLabel": "Звезди: {score}",
      "correct": "Супер! В правилната кошница!",
      "tryAgain": "Хм, опитай друга кошница!",
      "colors": {
        "red": "Червено",
        "blue": "Синьо",
        "yellow": "Жълто",
        "green": "Зелено"
      },
      "shapes": {
        "circle": "Кръг",
        "square": "Квадрат",
        "triangle": "Триъгълник",
        "star": "Звезда"
      }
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
      "xylophone": "Ксилофон",
      "coloring": "Оцветяване по контур"
    },
    "coloring": {
      "prompt": "Избери цвят и оцвети!",
      "reset": "Изчисти картинката",
      "templates": {
        "dino": "Динозавър",
        "rocket": "Ракета",
        "whale": "Кит",
        "firetruck": "Пожарна",
        "butterfly": "Пеперуда",
        "castle": "Замък"
      }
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
