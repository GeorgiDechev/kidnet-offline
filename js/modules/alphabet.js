/**
 * Offline KidNet — Learn Sub-module: Alphabet Explorer (BG 30 / EN 26).
 *
 * Renders the full 30-letter Bulgarian Cyrillic alphabet (А–Я) or the full
 * 26-letter English Latin alphabet (A–Z) with crisp SVG icons, spoken local
 * neural audio clips, and a gentle "Find the Letter!" audio mini-quiz mode.
 */

import bgDict from '../i18n/bg.js';
import enDict from '../i18n/en.js';
import { getLang, t } from '../core/i18n.js';
import {
  playPop,
  playSuccess,
  playGentleError,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { ALPHABET_ICON_SVGS } from '../data/svg_library.js';

/** Simple deterministic LCG helper for reproducible mini-quiz generation. */
function nextRand(state) {
  const next = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return { state: next, value: next };
}

/**
 * Retrieve the validated alphabet entry list for the requested language.
 * Pure, DOM-free helper used by both runtime UI and Node unit tests.
 * @param {'bg'|'en'} lang
 * @returns {Array<{ id: string, letter: string, word: string, icon: string, audioKey: string, spoken: string }>}
 */
export function getAlphabetData(lang) {
  const dict = lang === 'en' ? enDict : bgDict;
  const list = dict && dict.learn && dict.learn.alphabet ? dict.learn.alphabet.letters : [];
  return Array.isArray(list) ? list.slice() : [];
}

/**
 * Deterministically build a 4-option "Find the Letter!" mini-quiz round.
 * Always includes the target entry plus 3 distinct distractors.
 * @param {'bg'|'en'} lang
 * @param {number} seed
 * @returns {{ target: object, options: object[] }}
 */
export function generateAlphabetQuizRound(lang, seed) {
  const letters = getAlphabetData(lang);
  if (letters.length < 4) {
    throw new Error(`Alphabet data for "${lang}" must contain at least 4 entries.`);
  }
  let rng = (Number(seed) || 1) >>> 0;
  let r = nextRand(rng);
  rng = r.state;
  const targetIdx = r.value % letters.length;
  const target = letters[targetIdx];

  const pickedIndices = new Set([targetIdx]);
  while (pickedIndices.size < 4) {
    r = nextRand(rng);
    rng = r.state;
    pickedIndices.add(r.value % letters.length);
  }

  const options = Array.from(pickedIndices).map((idx) => letters[idx]);
  for (let i = options.length - 1; i > 0; i -= 1) {
    r = nextRand(rng);
    rng = r.state;
    const j = r.value % (i + 1);
    [options[i], options[j]] = [options[j], options[i]];
  }

  return { target, options };
}

/**
 * Mount the Alphabet Explorer into `container`.
 * @param {HTMLElement} container
 * @returns {() => void} Cleanup callback invoked on unmount or tab switch.
 */
export function mountAlphabet(container) {
  let mode = 'explore'; // 'explore' | 'quiz'
  let selectedId = '01';
  let quizSeed = Date.now() & 0x7fffffff;
  let quizRound = generateAlphabetQuizRound(getLang(), quizSeed);
  let quizStars = 0;
  let quizSolved = false;
  let timers = [];

  const schedule = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers = timers.filter((item) => item !== id);
      fn();
    }, ms);
    timers.push(id);
  };

  const clearTimers = () => {
    for (const id of timers) {
      clearTimeout(id);
    }
    timers = [];
  };

  const speakLetterEntry = (entry) => {
    if (!entry) return;
    void speakKey(entry.audioKey, entry.spoken || `${entry.letter} — ${entry.word}`, getLang());
  };

  const announceQuizTarget = (includeIntro) => {
    clearTimers();
    if (includeIntro) {
      void speakKey('learn.alphabet.quizPrompt', t('learn.alphabet.quizPrompt'), getLang());
      schedule(() => {
        speakLetterEntry(quizRound.target);
      }, 1150);
      return;
    }
    speakLetterEntry(quizRound.target);
  };

  const startNewQuizRound = (includeIntro) => {
    quizSeed = (quizSeed + 97) >>> 0;
    quizRound = generateAlphabetQuizRound(getLang(), quizSeed);
    quizSolved = false;
    render();
    announceQuizTarget(includeIntro);
  };

  const renderExplore = (letters) => {
    const featured = letters.find((entry) => entry.id === selectedId) || letters[0];
    const iconSvg = ALPHABET_ICON_SVGS[featured.icon] || ALPHABET_ICON_SVGS.star;

    const tilesHtml = letters
      .map((entry) => {
        const tileIcon = ALPHABET_ICON_SVGS[entry.icon] || ALPHABET_ICON_SVGS.star;
        return `
          <button
            type="button"
            class="alpha-tile ${entry.id === featured.id ? 'selected' : ''}"
            data-letter-id="${entry.id}"
            aria-label="${entry.letter} — ${entry.word}"
          >
            <span class="alpha-tile-letter">${entry.letter}</span>
            <span class="alpha-tile-icon">${tileIcon}</span>
            <span class="alpha-tile-word">${entry.word}</span>
          </button>`;
      })
      .join('');

    return `
      <div class="alpha-featured">
        <div class="alpha-featured-letter">${featured.letter}</div>
        <div class="alpha-featured-icon">${iconSvg}</div>
        <div class="alpha-featured-meta">
          <h2 class="alpha-featured-word">${featured.word}</h2>
          <button type="button" id="btn-alpha-listen" class="pill-btn accent-btn">${t('common.listen')}</button>
        </div>
      </div>
      <p class="activity-hint">${t('learn.alphabet.hint')}</p>
      <div class="alpha-grid">${tilesHtml}</div>
    `;
  };

  const renderQuiz = () => {
    const optionsHtml = quizRound.options
      .map((entry) => {
        const tileIcon = ALPHABET_ICON_SVGS[entry.icon] || ALPHABET_ICON_SVGS.star;
        return `
          <button
            type="button"
            class="alpha-quiz-card"
            data-quiz-id="${entry.id}"
            aria-label="${entry.letter}"
          >
            <span class="alpha-quiz-letter">${entry.letter}</span>
            <span class="alpha-quiz-icon">${tileIcon}</span>
          </button>`;
      })
      .join('');

    return `
      <div class="quiz-card">
        <div class="game-controls">
          <span class="timer-chip">${t('learn.alphabet.starsLabel', { count: quizStars })}</span>
        </div>
        <h2 class="quiz-question">${t('learn.alphabet.quizPrompt')}</h2>
        <button type="button" id="btn-alpha-quiz-listen" class="pill-btn accent-btn" style="margin-bottom:20px;">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>
            <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
          <span>${t('common.listen')}</span>
        </button>
        <div class="alpha-quiz-grid">${optionsHtml}</div>
        <div id="alpha-quiz-feedback" class="feedback-banner" aria-live="polite"></div>
      </div>
    `;
  };

  const render = () => {
    const letters = getAlphabetData(getLang());
    const modeBar = `
      <div class="game-controls">
        <button type="button" class="tier-btn ${mode === 'explore' ? 'active' : ''}" data-alpha-mode="explore">
          ${t('learn.alphabet.modeExplore')}
        </button>
        <button type="button" class="tier-btn ${mode === 'quiz' ? 'active' : ''}" data-alpha-mode="quiz">
          ${t('learn.alphabet.modeQuiz')}
        </button>
      </div>
    `;

    container.innerHTML = `${modeBar}${mode === 'explore' ? renderExplore(letters) : renderQuiz()}`;

    container.querySelectorAll('[data-alpha-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-alpha-mode');
        if (nextMode === mode) return;
        clearTimers();
        playPop();
        mode = nextMode;
        if (mode === 'quiz') {
          startNewQuizRound(true);
        } else {
          render();
        }
      });
    });

    if (mode === 'explore') {
      container.querySelectorAll('.alpha-tile[data-letter-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-letter-id');
          const entry = letters.find((item) => item.id === id);
          if (!entry) return;
          selectedId = id;
          playPop();
          render();
          speakLetterEntry(entry);
        });
      });

      container.querySelector('#btn-alpha-listen')?.addEventListener('click', () => {
        const entry = letters.find((item) => item.id === selectedId) || letters[0];
        playPop();
        speakLetterEntry(entry);
      });
    } else {
      container.querySelector('#btn-alpha-quiz-listen')?.addEventListener('click', () => {
        playPop();
        announceQuizTarget(false);
      });

      container.querySelectorAll('.alpha-quiz-card[data-quiz-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (quizSolved) return;
          const pickedId = btn.getAttribute('data-quiz-id');
          const feedback = container.querySelector('#alpha-quiz-feedback');
          if (pickedId === quizRound.target.id) {
            quizSolved = true;
            quizStars += 1;
            btn.classList.add('correct');
            playSuccess();
            if (feedback) {
              feedback.className = 'feedback-banner ok';
              feedback.textContent = t('learn.quizCorrect');
            }
            clearTimers();
            void speakKey('learn.quizCorrect', t('learn.quizCorrect'), getLang());
            schedule(() => startNewQuizRound(false), 1200);
          } else {
            btn.classList.remove('wobble');
            // Force reflow so rapid wrong taps replay the gentle wobble.
            void btn.offsetWidth;
            btn.classList.add('wrong', 'wobble');
            playGentleError();
            if (feedback) {
              feedback.className = 'feedback-banner try';
              feedback.textContent = t('learn.quizTryAgain');
            }
            void speakKey('learn.quizTryAgain', t('learn.quizTryAgain'), getLang());
          }
        });
      });
    }
  };

  render();

  return () => {
    clearTimers();
    stopSpeech();
  };
}
