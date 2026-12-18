import { $, formatInt, formatTemp } from '../dom.js';
import { t } from '../i18n/index.js';
import { onChange, state } from '../state.js';
import { wardSummaries } from '../stats.js';

const SHORT_LIST = 12;

/** Sortable, searchable table of all wards. Column keys are the data-k attributes in index.html. */
export function initWardsTable(grid, onWard) {
  const table = $('wt');
  const body = table.tBodies[0];
  const filter = $('wq');
  let wards = [];
  let sort = { key: 'gain', dir: -1 };
  let showAll = false;

  function update() {
    wards = wardSummaries(grid, state.climate);

    render();
  }

  function render() {
    const typed = filter.value.trim();
    const digits = typed.replace(/\D/g, '');
    const matches = wards
      .filter((w) => !typed || (digits && String(w.ward).startsWith(digits)))
      .sort((a, b) => (a[sort.key] - b[sort.key]) * sort.dir || a.ward - b.ward);
    const visible = showAll || typed ? matches : matches.slice(0, SHORT_LIST);
    body.innerHTML = visible.length
      ? visible.map(row).join('')
      : `<tr><td colspan="9">${t('wards.none')}</td></tr>`;
    for (const th of table.querySelectorAll('th')) {
      if (th.dataset.k === sort.key) th.setAttribute('aria-sort', sort.dir > 0 ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    }
    $('more').hidden = !!typed;
    $('more').textContent = showAll
      ? t('wards.fewer', { n: SHORT_LIST })
      : t('wards.all', { n: wards.length });
    $('wards-note').textContent = t('wards.note', {
      level: t(state.climate === '45' ? 'map.medium' : 'map.high'),
    });
  }

  table.tHead.addEventListener('click', (e) => {
    const key = e.target.closest('th')?.dataset.k;
    if (!key) return;
    sort = { key, dir: sort.key === key ? -sort.dir : key === 'ward' ? 1 : -1 };
    render();
  });
  body.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-ward]');
    if (tr) onWard(Number(tr.dataset.ward));
  });
  $('more').addEventListener('click', () => {
    showAll = !showAll;
    render();
  });
  filter.addEventListener('input', render);

  update();

  onChange(['climate'], update);
  onChange(['lang'], render);
}

const percent = (v) => `<td><span class="pc"><u style="width:${v}%"></u>${Math.round(v)}%</span></td>`;

function row(w) {
  return `<tr data-ward="${w.ward}">
    <td><button type="button">${t('ward', { n: w.ward })}</button></td>
    <td>${formatTemp(w.temp)}</td>
    <td class="res">${formatInt(Math.round(w.residents / 100) * 100)}</td>
    ${percent(w.now)}${percent(w.bau35)}${percent(w.res35)}${percent(w.bau)}${percent(w.res)}
    <td>${w.gain < 0.5 ? '0' : `−${Math.round(w.gain)}`}</td>
  </tr>`;
}
