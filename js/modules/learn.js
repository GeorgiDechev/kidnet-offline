/**
 * Offline KidNet — Module 2: Discovery Cards & Mini-Quiz (Learn).
 *
 * Three colorful visual tabs (Dinosaurs, Oceans, Nature & Animals), each with
 * 4 large custom SVG cards, playful synthesized sounds, short age 3-6 facts,
 * optional TTS narration, and a 3-question visual/audio mini-quiz awarding
 * up to 3 stars.
 */

import { getLang, getRaw, t } from '../core/i18n.js';
import {
  playPop,
  playAnimalEffect,
  playSuccess,
  playGentleError,
  playCelebrate,
  speakKey,
  stopSpeech,
} from '../core/audio.js';
import { mountAlphabet } from './alphabet.js';
import { mountPhonicsSyllables } from './phonics_syllables.js';
import { mountAnimalKingdom } from './animal_kingdom.js';
import { mountProfessions } from './professions.js';
import { mountCounting } from './counting.js';
import { mountNumberMatch } from './number_match.js';
import { mountSizeOrder } from './size_order.js';
import { mountVisualMath } from './visual_math.js';
import { mountWordBuilder } from './word_builder.js';
import { awardActivityStar, getState } from '../core/state.js';
import {
  getAllowedSubtabs,
  isSubtabRecommendedForAge,
  resolveSafeSubtab,
} from '../core/age_filter.js';
import { playTap } from '../core/sfx.js';
import { NATURE_WONDER_SVGS } from '../data/space_animal_svgs.js';
import {
  attachMediaBehaviors,
  closePhotoLightbox,
  getMediaMode,
  renderMediaToggleHtml,
  renderMediaVisualHtml,
} from '../core/media.js';

export const NATURE_WONDER_KEYS = [
  'volcano',
  'waterfall',
  'rainbow',
  'desert',
  'coral_reef',
  'rainforest',
  'glacier',
  'mountain',
];

/** 8 real-photo Nature Wonders cards for the 4th Discovery tab. */
export const NATURE_WONDERS = NATURE_WONDER_KEYS.map((id) => ({
  id,
  photoKey: `nature_wonders.${id}`,
  svg: NATURE_WONDER_SVGS[id],
  audioKey: `learn.categories.nature_wonders.items.${id}`,
}));

const CATEGORIES = {
  dinosaurs: ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus'],
  oceans: ['whale', 'dolphin', 'turtle', 'octopus'],
  nature: ['owl', 'hedgehog', 'butterfly', 'bee'],
  nature_wonders: NATURE_WONDER_KEYS,
};

/** Custom crisp SVG illustrations for all 12 discovery cards. */
const ITEM_SVGS = {
  trex: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#DCFCE7"/>
      <path d="M24 88c14-12 22-24 26-44h28c14 0 22 10 22 20s-8 14-18 14H66l-4 18H46l2-14-18 10z" fill="#16A34A" stroke="#14532D" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="80" cy="54" r="4" fill="#1E293B"/>
      <path d="M74 68l4 5 4-5 4 5 4-5" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M62 72l8 4" stroke="#14532D" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  triceratops: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#FEF3C7"/>
      <path d="M58 30l-10 34h36l6-22z" fill="#F59E0B" stroke="#92400E" stroke-width="3" stroke-linejoin="round"/>
      <path d="M26 84c6-22 24-30 46-26l22 12c4 8 0 18-10 18H36z" fill="#D97706" stroke="#92400E" stroke-width="3" stroke-linejoin="round"/>
      <path d="M78 58l20-16M86 64l18-6" stroke="#FEF9C3" stroke-width="5" stroke-linecap="round"/>
      <circle cx="78" cy="69" r="3.8" fill="#1E293B"/>
    </svg>`,
  stegosaurus: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#E0E7FF"/>
      <polygon points="36,60 44,36 52,60" fill="#FB923C" stroke="#9A3412" stroke-width="2"/>
      <polygon points="50,58 60,30 70,58" fill="#F97316" stroke="#9A3412" stroke-width="2"/>
      <polygon points="66,60 76,38 84,60" fill="#FB923C" stroke="#9A3412" stroke-width="2"/>
      <path d="M22 86c10-26 30-34 52-30l24 14v18H34l-4-6z" fill="#22C55E" stroke="#14532D" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="88" cy="70" r="3.6" fill="#1E293B"/>
    </svg>`,
  brachiosaurus: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#CCFBF1"/>
      <path d="M22 92h44l8-46h16l6 10-12 6-10 38H22z" fill="#0D9488" stroke="#115E59" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="80" cy="48" r="3.5" fill="#1E293B"/>
      <path d="M78 55h10" stroke="#115E59" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="42" cy="76" r="5" fill="#99F6E4" opacity="0.6"/>
      <circle cx="56" cy="68" r="4" fill="#99F6E4" opacity="0.6"/>
    </svg>`,
  whale: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#DBEAFE"/>
      <path d="M46 42c-4-10-14-10-14-4M54 40c2-12 12-12 14-4" fill="none" stroke="#38BDF8" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M20 74c0-20 22-30 50-24 18 4 24 14 28 24-12 10-28 16-48 16-18 0-30-6-30-16z" fill="#2563EB" stroke="#1E3A8A" stroke-width="3"/>
      <path d="M24 76c14 10 38 10 60 0" fill="none" stroke="#BFDBFE" stroke-width="6" stroke-linecap="round"/>
      <circle cx="38" cy="66" r="3.6" fill="#0F172A"/>
    </svg>`,
  dolphin: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#E0F2FE"/>
      <path d="M22 76c12-28 42-38 66-22 10 6 12 12 12 18-10 4-16 0-22-4-18-8-32 4-36 18l-10-4-10 4z" fill="#0284C7" stroke="#0C4A6E" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="78" cy="57" r="3.5" fill="#0F172A"/>
      <path d="M88 64c4 1 8 0 11-2" fill="none" stroke="#0C4A6E" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  turtle: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#DCFCE7"/>
      <ellipse cx="32" cy="76" rx="14" ry="8" fill="#16A34A" stroke="#14532D" stroke-width="2.5"/>
      <ellipse cx="78" cy="78" rx="12" ry="7" fill="#16A34A" stroke="#14532D" stroke-width="2.5"/>
      <circle cx="94" cy="60" r="12" fill="#22C55E" stroke="#14532D" stroke-width="2.5"/>
      <circle cx="97" cy="57" r="2.8" fill="#0F172A"/>
      <path d="M28 68a32 28 0 0 1 60 0z" fill="#059669" stroke="#14532D" stroke-width="3"/>
      <path d="M44 52h28M58 40v28" stroke="#6EE7B7" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  octopus: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#FCE7F3"/>
      <path d="M26 76c-4 14 10 20 16 10M42 78c0 16 14 18 18 8M60 78c4 16 18 18 18 6M78 76c6 14 20 14 16-2" fill="none" stroke="#DB2777" stroke-width="7" stroke-linecap="round"/>
      <circle cx="60" cy="52" r="26" fill="#EC4899" stroke="#9D174D" stroke-width="3"/>
      <circle cx="50" cy="52" r="4.5" fill="#FFFFFF"/><circle cx="50" cy="52" r="2.4" fill="#0F172A"/>
      <circle cx="70" cy="52" r="4.5" fill="#FFFFFF"/><circle cx="70" cy="52" r="2.4" fill="#0F172A"/>
      <path d="M54 62q6 5 12 0" fill="none" stroke="#9D174D" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  owl: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#EDE9FE"/>
      <path d="M36 36l12 10h24l12-10-4 24c4 22-8 36-20 36S36 82 40 60z" fill="#92400E" stroke="#451A03" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="60" cy="74" rx="16" ry="18" fill="#FEF3C7"/>
      <circle cx="50" cy="54" r="9" fill="#FFFFFF"/><circle cx="50" cy="54" r="4" fill="#1E293B"/>
      <circle cx="70" cy="54" r="9" fill="#FFFFFF"/><circle cx="70" cy="54" r="4" fill="#1E293B"/>
      <polygon points="56,60 64,60 60,68" fill="#F59E0B"/>
    </svg>`,
  hedgehog: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#FEF3C7"/>
      <path d="M24 78c4-28 24-40 46-32l6 8-6 14 22 10c-8 10-20 12-34 12H32z" fill="#78350F" stroke="#451A03" stroke-width="3" stroke-linejoin="round"/>
      <path d="M68 62l28 16c-6 10-18 12-32 10l-4-16z" fill="#FDE68A" stroke="#92400E" stroke-width="2.5"/>
      <circle cx="96" cy="78" r="3.5" fill="#1E293B"/>
      <circle cx="80" cy="71" r="3" fill="#1E293B"/>
    </svg>`,
  butterfly: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#FCE7F3"/>
      <ellipse cx="38" cy="48" rx="22" ry="18" fill="#F43F5E" stroke="#9F1239" stroke-width="2.5" transform="rotate(-18 38 48)"/>
      <ellipse cx="82" cy="48" rx="22" ry="18" fill="#F43F5E" stroke="#9F1239" stroke-width="2.5" transform="rotate(18 82 48)"/>
      <ellipse cx="42" cy="76" rx="16" ry="13" fill="#FB923C" stroke="#9A3412" stroke-width="2.5"/>
      <ellipse cx="78" cy="76" rx="16" ry="13" fill="#FB923C" stroke="#9A3412" stroke-width="2.5"/>
      <rect x="55" y="38" width="10" height="46" rx="5" fill="#312E81"/>
      <path d="M56 38q-6-10-12-10M64 38q6-10 12-10" fill="none" stroke="#312E81" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  bee: `
    <svg viewBox="0 0 120 120" width="108" height="108" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="#FEF9C3"/>
      <ellipse cx="46" cy="42" rx="16" ry="10" fill="#E0F2FE" stroke="#7DD3FC" stroke-width="2.5" transform="rotate(-24 46 42)"/>
      <ellipse cx="74" cy="42" rx="16" ry="10" fill="#E0F2FE" stroke="#7DD3FC" stroke-width="2.5" transform="rotate(24 74 42)"/>
      <ellipse cx="60" cy="66" rx="28" ry="20" fill="#FACC15" stroke="#854D0E" stroke-width="3"/>
      <rect x="46" y="48" width="8" height="36" fill="#1E293B" rx="3"/>
      <rect x="64" y="48" width="8" height="36" fill="#1E293B" rx="3"/>
      <circle cx="80" cy="62" r="3" fill="#1E293B"/>
    </svg>`,
  ...NATURE_WONDER_SVGS,
};

/** Render a filled or outline golden reward star SVG. */
function renderStar(filled) {
  return `<svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true">
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"
      fill="${filled ? '#FACC15' : '#E2E8F0'}"
      stroke="${filled ? '#CA8A04' : '#94A3B8'}"
      stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`;
}

/**
 * Mount the Discovery Cards module into `container`.
 * @param {HTMLElement} container
 * @param {{ announceWelcome?: boolean }} [options]
 * @returns {() => void} Cleanup callback invoked on unmount.
 */
export function mountLearn(container, options = {}) {
  const validLearnTabs = [
    'discovery',
    'animalKingdom',
    'professions',
    'alphabet',
    'phonicsSyllables',
    'wordBuilder',
    'counting',
    'visualMath',
    'numberMatch',
    'sizeOrder',
  ];
  const getAgeProfile = () => {
    try {
      return getState().ageProfile || 'all';
    } catch (error) {
      console.warn('[KidNet Learn] State unavailable while reading ageProfile; using "all":', error);
      return 'all';
    }
  };
  let activeSubtab = resolveSafeSubtab(
    'learn',
    options.initialSubtab,
    validLearnTabs,
    getAgeProfile(),
  ); // 'discovery' | 'animalKingdom' | 'alphabet' | 'counting' | 'numberMatch' | 'sizeOrder'
  let unmountSub = null;
  let activeCategory = 'dinosaurs';
  let selectedItemKey = CATEGORIES.dinosaurs[0];
  let mode = 'cards'; // 'cards' | 'quiz' | 'quizDone'
  let quizIndex = 0;
  let quizStars = 0;
  let hadWrongOnCurrent = false;
  let advanceTimeout = null;

  const cleanupSub = () => {
    if (unmountSub) {
      unmountSub();
      unmountSub = null;
    }
  };

  const clearPendingAdvance = () => {
    if (advanceTimeout !== null) {
      clearTimeout(advanceTimeout);
      advanceTimeout = null;
    }
  };

  const speakCurrentCard = () => {
    const data = getRaw(`learn.categories.${activeCategory}.items.${selectedItemKey}`);
    if (data && typeof data === 'object') {
      void speakKey(
        `learn.categories.${activeCategory}.items.${selectedItemKey}`,
        `${data.name}. ${data.fact}`,
        getLang(),
      );
    }
  };

  const renderDiscovery = (host) => {
    const catKeys = Object.keys(CATEGORIES);
    const tabsHtml = catKeys
      .map(
        (key) => `
          <button type="button" class="tier-btn ${key === activeCategory ? 'active' : ''}" data-cat="${key}">
            ${t(`learn.tabs.${key}`)}
          </button>`,
      )
      .join('');

    let bodyHtml = '';
    const isPhotoTab = activeCategory === 'nature_wonders';
    const mediaMode = getMediaMode();
    if (mode === 'cards') {
      const items = CATEGORIES[activeCategory];
      const gridHtml = items
        .map((itemKey) => {
          const itemLabel = t(`learn.categories.${activeCategory}.items.${itemKey}.name`);
          const visualHtml = isPhotoTab
            ? renderMediaVisualHtml({
                photoKey: `nature_wonders.${itemKey}`,
                alt: itemLabel,
                fallbackSvg: ITEM_SVGS[itemKey],
                mode: mediaMode,
                variant: 'thumb',
              })
            : ITEM_SVGS[itemKey];
          return `
            <button type="button" class="discovery-card ${itemKey === selectedItemKey ? 'selected' : ''}" data-item="${itemKey}">
              ${visualHtml}
              <span class="discovery-card-label">${itemLabel}</span>
            </button>`;
        })
        .join('');

      const selectedTitle = t(`learn.categories.${activeCategory}.items.${selectedItemKey}.name`);
      const detailVisualHtml = isPhotoTab
        ? renderMediaVisualHtml({
            photoKey: `nature_wonders.${selectedItemKey}`,
            alt: selectedTitle,
            title: selectedTitle,
            fallbackSvg: ITEM_SVGS[selectedItemKey],
            mode: mediaMode,
            variant: 'hero',
            zoomable: mediaMode === 'photo',
          })
        : ITEM_SVGS[selectedItemKey];

      bodyHtml = `
        ${isPhotoTab ? `<div class="encyclopedia-toolbar"><p class="activity-hint" style="margin:0;">${t('learn.categories.nature_wonders.prompt')}</p>${renderMediaToggleHtml(mediaMode)}</div>` : ''}
        <div class="learn-grid">${gridHtml}</div>
        <div class="discovery-detail">
          <div style="display:flex; justify-content:center;">${detailVisualHtml}</div>
          <div>
            <h2 style="margin:0 0 8px; font-size:1.7rem; font-weight:900;">${selectedTitle}</h2>
            <p style="margin:0 0 14px; font-size:1.18rem; color:#334155; font-weight:600;">${t(`learn.categories.${activeCategory}.items.${selectedItemKey}.fact`)}</p>
            <div style="display:flex; flex-wrap:wrap; gap:12px;">
              <button type="button" id="btn-card-listen" class="pill-btn accent-btn">${t('common.listen')}</button>
              <button type="button" id="btn-start-quiz" class="pill-btn primary-btn">${t('learn.startQuiz')}</button>
            </div>
          </div>
        </div>
      `;
    } else if (mode === 'quiz') {
      const quizList = getRaw(`learn.categories.${activeCategory}.quiz`);
      const q = Array.isArray(quizList) ? quizList[quizIndex] : null;
      if (q) {
        const choicesHtml = q.choices
          .map((choiceKey) => {
            const choiceLabel = t(`learn.categories.${activeCategory}.items.${choiceKey}.name`);
            const choiceVisual = isPhotoTab
              ? renderMediaVisualHtml({
                  photoKey: `nature_wonders.${choiceKey}`,
                  alt: choiceLabel,
                  fallbackSvg: ITEM_SVGS[choiceKey],
                  mode: mediaMode,
                  variant: 'thumb',
                })
              : ITEM_SVGS[choiceKey];
            return `
              <button type="button" class="quiz-choice-btn" data-choice="${choiceKey}">
                ${choiceVisual}
                <span>${choiceLabel}</span>
              </button>`;
          })
          .join('');

        bodyHtml = `
          <div class="quiz-card">
            <div class="quiz-progress">${t('learn.quizLabel', { current: quizIndex + 1, total: quizList.length })}</div>
            <h2 class="quiz-question">${q.prompt}</h2>
            <button type="button" id="btn-quiz-listen" class="pill-btn secondary-btn" style="margin-bottom:18px;">${t('common.listen')}</button>
            <div class="quiz-choices">${choicesHtml}</div>
            <div id="quiz-feedback" class="feedback-banner" aria-live="polite"></div>
            <button type="button" id="btn-back-cards" class="pill-btn secondary-btn">${t('common.backToCards')}</button>
          </div>
        `;
      }
    } else {
      const total = 3;
      const starsHtml = [0, 1, 2].map((i) => renderStar(i < quizStars)).join('');
      bodyHtml = `
        <div class="celebration-box">
          <h2 style="margin:0 0 8px; font-size:2rem; font-weight:900;">${t('learn.quizCompleteTitle')}</h2>
          <div class="stars-row">${starsHtml}</div>
          <p style="font-size:1.25rem; font-weight:700; margin:0 0 20px;">${t('learn.quizCompleteMsg', { stars: quizStars, total })}</p>
          <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:12px;">
            <button type="button" id="btn-retry-quiz" class="pill-btn primary-btn">${t('common.playAgain')}</button>
            <button type="button" id="btn-back-cards" class="pill-btn secondary-btn">${t('common.backToCards')}</button>
          </div>
        </div>
      `;
    }

    host.innerHTML = `
      <div class="game-controls">${tabsHtml}</div>
      ${bodyHtml}
    `;

    if (isPhotoTab) {
      attachMediaBehaviors(host, {
        onModeChange: () => renderDiscovery(host),
        onSpeak: () => {
          playAnimalEffect(activeCategory, selectedItemKey);
          speakCurrentCard();
        },
        getFallbackSvg: (photoKey) => {
          const itemId = photoKey.split('.')[1];
          return ITEM_SVGS[itemId] || '';
        },
      });
    }

    // Wire category tabs
    host.querySelectorAll('.tier-btn[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearPendingAdvance();
        playPop();
        activeCategory = btn.getAttribute('data-cat');
        selectedItemKey = CATEGORIES[activeCategory][0];
        mode = 'cards';
        renderDiscovery(host);
        if (activeCategory === 'nature_wonders') {
          void speakKey(
            'learn.categories.nature_wonders.prompt',
            t('learn.categories.nature_wonders.prompt'),
            getLang(),
          );
        }
      });
    });

    if (mode === 'cards') {
      host.querySelectorAll('.discovery-card[data-item]').forEach((card) => {
        card.addEventListener('click', () => {
          selectedItemKey = card.getAttribute('data-item');
          playAnimalEffect(activeCategory, selectedItemKey);
          renderDiscovery(host);
          speakCurrentCard();
        });
      });
      host.querySelector('#btn-card-listen')?.addEventListener('click', () => {
        playAnimalEffect(activeCategory, selectedItemKey);
        speakCurrentCard();
      });
      host.querySelector('#btn-start-quiz')?.addEventListener('click', () => {
        playPop();
        mode = 'quiz';
        quizIndex = 0;
        quizStars = 0;
        hadWrongOnCurrent = false;
        renderDiscovery(host);
        const quizList = getRaw(`learn.categories.${activeCategory}.quiz`);
        if (Array.isArray(quizList) && quizList[0]) {
          void speakKey(`learn.categories.${activeCategory}.quiz.0`, quizList[0].prompt, getLang());
        }
      });
    } else if (mode === 'quiz') {
      const quizList = getRaw(`learn.categories.${activeCategory}.quiz`) || [];
      const currentQ = quizList[quizIndex];
      host.querySelector('#btn-quiz-listen')?.addEventListener('click', () => {
        playPop();
        if (currentQ) {
          void speakKey(
            `learn.categories.${activeCategory}.quiz.${quizIndex}`,
            currentQ.prompt,
            getLang(),
          );
        }
      });
      host.querySelector('#btn-back-cards')?.addEventListener('click', () => {
        clearPendingAdvance();
        playPop();
        mode = 'cards';
        renderDiscovery(host);
      });
      host.querySelectorAll('.quiz-choice-btn[data-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!currentQ || advanceTimeout !== null) {
            return;
          }
          const picked = btn.getAttribute('data-choice');
          const feedback = host.querySelector('#quiz-feedback');
          if (picked === currentQ.answer) {
            btn.classList.add('correct');
            playSuccess();
            if (!hadWrongOnCurrent) {
              quizStars += 1;
            }
            if (feedback) {
              feedback.className = 'feedback-banner ok';
              feedback.textContent = t('learn.quizCorrect');
            }
            void speakKey('learn.quizCorrect', t('learn.quizCorrect'), getLang());
            advanceTimeout = window.setTimeout(() => {
              advanceTimeout = null;
              if (quizIndex + 1 < quizList.length) {
                quizIndex += 1;
                hadWrongOnCurrent = false;
                renderDiscovery(host);
                void speakKey(
                  `learn.categories.${activeCategory}.quiz.${quizIndex}`,
                  quizList[quizIndex].prompt,
                  getLang(),
                );
              } else {
                mode = 'quizDone';
                playCelebrate();
                awardActivityStar('discovery_quiz', 1);
                renderDiscovery(host);
                void speakKey('learn.quizCompleteTitle', t('learn.quizCompleteTitle'), getLang());
              }
            }, 950);
          } else {
            hadWrongOnCurrent = true;
            btn.classList.add('wrong');
            playGentleError();
            if (feedback) {
              feedback.className = 'feedback-banner try';
              feedback.textContent = t('learn.quizTryAgain');
            }
            void speakKey('learn.quizTryAgain', t('learn.quizTryAgain'), getLang());
          }
        });
      });
    } else {
      host.querySelector('#btn-retry-quiz')?.addEventListener('click', () => {
        playPop();
        mode = 'quiz';
        quizIndex = 0;
        quizStars = 0;
        hadWrongOnCurrent = false;
        renderDiscovery(host);
      });
      host.querySelector('#btn-back-cards')?.addEventListener('click', () => {
        playPop();
        mode = 'cards';
        renderDiscovery(host);
      });
    }
  };

  const render = () => {
    clearPendingAdvance();
    cleanupSub();
    stopSpeech();
    const ageProfile = getAgeProfile();
    const visibleTabs = getAllowedSubtabs('learn', validLearnTabs, ageProfile);
    activeSubtab = resolveSafeSubtab('learn', activeSubtab, validLearnTabs, ageProfile);

    const tabsHtml = visibleTabs
      .map((tabId) => {
        const recBadge = isSubtabRecommendedForAge('learn', tabId, ageProfile)
          ? '<span class="age-rec-badge" aria-hidden="true">5–6 ★</span>'
          : '';
        return `<button type="button" class="subtab-btn ${activeSubtab === tabId ? 'active' : ''}" data-learn-tab="${tabId}">${t(`learn.subtabs.${tabId}`)}${recBadge}</button>`;
      })
      .join('');

    container.innerHTML = `
      <div class="subtab-bar">
        ${tabsHtml}
      </div>
      <div class="module-panel" id="learn-subview"></div>
    `;

    container.querySelectorAll('.subtab-btn[data-learn-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.getAttribute('data-learn-tab');
        if (!nextTab || nextTab === activeSubtab) {
          return;
        }
        playTap();
        activeSubtab = nextTab;
        render();
      });
    });

    const host = container.querySelector('#learn-subview');
    if (!host) return;
    if (activeSubtab === 'discovery') {
      renderDiscovery(host);
    } else if (activeSubtab === 'animalKingdom') {
      unmountSub = mountAnimalKingdom(host);
    } else if (activeSubtab === 'professions') {
      unmountSub = mountProfessions(host);
    } else if (activeSubtab === 'alphabet') {
      unmountSub = mountAlphabet(host);
    } else if (activeSubtab === 'phonicsSyllables') {
      unmountSub = mountPhonicsSyllables(host);
    } else if (activeSubtab === 'wordBuilder') {
      unmountSub = mountWordBuilder(host);
    } else if (activeSubtab === 'counting') {
      unmountSub = mountCounting(host);
    } else if (activeSubtab === 'visualMath') {
      unmountSub = mountVisualMath(host);
    } else if (activeSubtab === 'numberMatch') {
      unmountSub = mountNumberMatch(host);
    } else {
      unmountSub = mountSizeOrder(host);
    }
  };

  render();
  if (options.announceWelcome !== false) {
    void speakKey(
      'welcome.learn',
      `${t('modules.learn.title')}. ${t('modules.learn.desc')}.`,
      getLang(),
    );
  }

  return () => {
    clearPendingAdvance();
    cleanupSub();
    closePhotoLightbox();
    stopSpeech();
  };
}
