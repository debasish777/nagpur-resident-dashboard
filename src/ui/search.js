import { $, setStatus } from '../dom.js';
import { t } from '../i18n/index.js';
import { onChange, state } from '../state.js';

const MAX_HITS = 6;

// "Ward 55", "वार्ड 55" and "वॉर्ड ५५" all find ward 55.
const WARD_WORD = /^(ward|वार्ड|वॉर्ड|प्रभाग)(\s*(no\.?|number|नंबर|क्रमांक))?\s*/;
const toLatinDigits = (text) => text.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966);

/** Find box for wards, lakes and parks. */
export function initSearch({ wardNumbers, places, onWard, onPlace }) {
  const form = $('search');
  const input = $('q');
  const list = $('hits');
  let hits = [];

  const wardHits = (digits) =>
    wardNumbers
      .filter((n) => String(n).startsWith(String(Number(digits))))
      .sort((a, b) => a - b)
      .map((n) => ({ label: t('ward', { n }), kind: t('kind.ward'), go: () => onWard(n) }));
  const placeHits = (text) =>
    places
      .filter((p) => Object.values(p.name).some((name) => name.toLowerCase().includes(text)))
      .map((p) => ({ label: p.name[state.lang], kind: t(`kind.${p.kind}`), go: () => onPlace(p) }));

  function find() {
    const text = toLatinDigits(input.value.trim().toLowerCase());
    const digits = text.replace(WARD_WORD, '');
    hits = !text ? [] : (/^\d+$/.test(digits) ? wardHits(digits) : placeHits(text)).slice(0, MAX_HITS);
    list.replaceChildren(...hits.map(row));
    list.hidden = !hits.length;
    const stillTyping = WARD_WORD.test(text) && !text.replace(WARD_WORD, '');
    setStatus(text && !hits.length && !stillTyping ? t('search.none') : '');
  }

  function row(hit) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    const kind = document.createElement('span');
    button.type = 'button';
    button.textContent = hit.label;
    kind.textContent = hit.kind;
    button.append(kind);
    button.addEventListener('click', () => choose(hit));
    li.append(button);
    return li;
  }

  function choose(hit) {
    input.value = hit.label;
    list.hidden = true;
    hit.go();
  }

  input.addEventListener('input', find);
  input.addEventListener('focus', () => {
    list.hidden = !hits.length;
    input.select();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    find();
    if (hits[0]) choose(hits[0]);
  });
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      input.focus();
      list.hidden = true;
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !list.hidden) {
      e.preventDefault();
      const stops = [input, ...list.querySelectorAll('button')];
      const step = e.key === 'ArrowDown' ? 1 : stops.length - 1;
      stops[(stops.indexOf(document.activeElement) + step) % stops.length].focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#search')) list.hidden = true;
  });

  // Old results would be in the wrong language.
  onChange(['lang'], () => {
    input.value = '';
    hits = [];
    list.hidden = true;
  });
}
