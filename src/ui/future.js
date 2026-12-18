import { $, choice, formatTemp } from '../dom.js';
import { t } from '../i18n/index.js';
import { onChange, state } from '../state.js';
import { scenarioSummary } from '../stats.js';

const HOUSE = 'M1 9 10 1l9 8v10H1z';

/** "Nagpur tomorrow": 100 houses for today and for each of the two futures. */
export function initFuture(grid) {
  let year = '50';
  const markYear = choice($('future-year'), (v) => {
    year = v;
    render();
  });

  // The houses are drawn once and then only change colour, so the difference is easy to see.
  $('houses').innerHTML = ['now', 'bau', 'res']
    .map(
      (id) => `<div id="f-${id}"><h3></h3><p class="count"></p>
        <svg viewBox="0 0 236 236" aria-hidden="true">${Array.from(
          { length: 100 },
          (_, k) => `<path d="${HOUSE}" transform="translate(${(k % 10) * 24} ${Math.floor(k / 10) * 24})"/>`,
        ).join('')}</svg>
        <p class="what"></p><p class="note avg"></p></div>`,
    )
    .join('');

  function panel(id, title, summary, text) {
    const box = $(`f-${id}`);
    const n = Math.round(summary.share);
    box.querySelector('h3').textContent = title;
    box.querySelector('.count').textContent = t('future.count', { n });
    box.querySelector('.what').textContent = text;
    box.querySelector('.avg').textContent = t('future.average', { t: formatTemp(summary.mean) });
    // Fill from the bottom row up.
    box.querySelectorAll('path').forEach((house, k) => house.classList.toggle('high', k >= 100 - n));
    return n;
  }

  function render() {
    const summary = (scenario) => scenarioSummary(grid, scenario, state.climate);
    const full = `20${year}`;
    const a = panel('now', t('map.today'), summary('B26'), t('future.now'));
    const n = panel('bau', `${full}: ${t('map.bau')}`, summary(`BAU${year}`), t('future.bau'));
    const b = panel('res', `${full}: ${t('map.res')}`, summary(`RES${year}`), t('future.res'));
    $('future-title').textContent = t('future.title', { year: full, n });
    $('future-text').textContent = t('future.text', { a, b });
    markYear(year);
  }
  render();
  onChange(['climate', 'lang'], render);
}
