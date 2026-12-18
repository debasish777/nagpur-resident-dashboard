import { $, choice, riskTag } from '../dom.js';
import { LANGUAGES, t } from '../i18n/index.js';
import { isFuture, onChange, setState, state } from '../state.js';

const LANGUAGE_NAMES = { en: ['English', 'EN'], hi: ['हिन्दी', 'हिं'], mr: ['मराठी', 'मरा'] };

/** Language switches: one on the welcome screen, one in the header. */
export function initLanguageSwitches() {
  const marks = [...document.querySelectorAll('[data-lang-switch]')].map((group) => {
    group.innerHTML = Object.keys(LANGUAGES)
      .map((lang) => {
        const [name, short] = LANGUAGE_NAMES[lang];
        return `<button type="button" lang="${lang}" data-v="${lang}" aria-label="${name}"><span class="full">${name}</span><span class="short">${short}</span></button>`;
      })
      .join('');
    return choice(group, (lang) => setState({ lang }));
  });
  const render = () => marks.forEach((mark) => mark(state.lang));
  render();
  onChange(['lang'], render);
}

/** Map controls, legend and caption. World warming has two switches that stay in step. */
export function initControls() {
  const markYear = choice($('year'), (year) => setState({ year }));
  const markPath = choice($('path'), (path) => setState({ path }));
  const markClimate = [...document.querySelectorAll('[data-climate-switch]')].map((group) =>
    choice(group, (climate) => setState({ climate })),
  );

  const render = () => {
    const { year, path, climate } = state;
    const future = isFuture();
    markYear(year);
    markPath(future ? path : '');
    markClimate.forEach((mark) => mark(climate));
    $('path').classList.toggle('off', !future);
    for (const b of $('path').querySelectorAll('button')) {
      b.disabled = !future;
      b.title = future ? '' : t('map.pickyear');
    }
    $('legend').innerHTML = [1, 2, 3, 4, 5, 6].map((k) => `<li>${riskTag(k)}</li>`).join('');
    $('legend').hidden = year === 'none';
    if (future) $('caption').textContent = t(`caption.${path}`, { year: `20${year}` });
    else $('caption').textContent = t(year === 'none' ? 'caption.off' : 'caption.today');
  };
  render();
  onChange(['year', 'path', 'climate', 'lang'], render);
}

/** Lists of text that are more than a single element. */
export function initTextLists() {
  const render = () => {
    $('hint-steps').innerHTML = t('hint.steps')
      .map((s) => `<li>${s}</li>`)
      .join('');
    $('about-items').innerHTML = t('about.items')
      .map(([q, a]) => `<div><h3>${q}</h3><p>${a}</p></div>`)
      .join('');
  };
  render();
  onChange(['lang'], render);
}
