import { onChange, state } from '../state.js';
import en from './en.js';
import hi from './hi.js';
import mr from './mr.js';

export const LANGUAGES = { en, hi, mr };

/** Text for a key in the current language, with {name} values filled in. Lists are returned as they are. */
export function t(key, values) {
  const text = LANGUAGES[state.lang][key];
  if (text === undefined) throw new Error(`No text for "${key}" in ${state.lang}`);
  if (!values || typeof text !== 'string') return text;
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

const STORE = 'language';

/** The language chosen last time, else the browser's language, else English. */
export function firstLanguage() {
  let saved = null;
  try {
    saved = localStorage.getItem(STORE);
  } catch {
    /* storage can be blocked */
  }
  if (LANGUAGES[saved]) return saved;
  const wanted = (navigator.languages || []).map((l) => l.slice(0, 2)).find((l) => LANGUAGES[l]);
  return wanted || 'en';
}

/** Fill in every element marked data-i18n (text), data-i18n-placeholder or data-i18n-label (aria-label). */
function translatePage() {
  document.documentElement.lang = state.lang;
  document.title = t('meta.title');
  document.querySelector('meta[name="description"]').content = t('meta.description');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-placeholder]'))
    el.placeholder = t(el.dataset.i18nPlaceholder);
  for (const el of document.querySelectorAll('[data-i18n-label]'))
    el.setAttribute('aria-label', t(el.dataset.i18nLabel));
}

export function initLanguage() {
  translatePage();
  onChange(['lang'], () => {
    try {
      localStorage.setItem(STORE, state.lang);
    } catch {
      /* the choice then lasts for this visit only */
    }
    translatePage();
  });
}
