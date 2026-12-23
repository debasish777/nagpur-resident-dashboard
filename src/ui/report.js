import { $, formatAmount, formatTemp, riskTag } from '../dom.js';
import { t } from '../i18n/index.js';
import { fieldName, mapScenario, state } from '../state.js';

const SMALL = 0.05; // effects below this round to 0.0 °C
const NO_HOMES = 6;

/**
 * Show the result for one block. The top part follows the year and future chosen above the map
 * (2026 when the map shows 2026 or no colours). stats.rank(field, value) gives the percentage of the
 * city that is cooler in that same year; stats.wardMean(field, ward) the ward's average.
 */
export function renderReport(grid, stats, i) {
  const { fields } = grid;
  const ward = fields.ward[i];
  const scenario = mapScenario() || 'B26';
  const lst = fieldName('lst', scenario, state.climate);
  const tempIn = (s) => grid.degrees(fieldName('lst', s, state.climate), i);
  const riskIn = (s) => fields[fieldName('cls', s, state.climate)][i];
  const block = {
    ward,
    scenario,
    temp: tempIn(scenario),
    wardMean: stats.wardMean(lst, ward),
    risk: riskIn(scenario),
    rank: Math.round(stats.rank(lst, fields[lst][i])),
    buildings: grid.degrees('bld_c', i),
    plants: grid.degrees('veg_c', i),
    greening: grid.degrees('tree_dT', i),
    driver: fields.drv[i],
    empty: fields.pop[i] === 0,
    tempIn,
    riskIn,
  };
  $('report').innerHTML = today(block) + actions(block) + unchanged(block) + cooler(block);
}

/** "Summer 2026", "2050, if nothing changes" or "2050, if the city acts". */
function when(scenario) {
  if (scenario === 'B26') return t('report.when.now');
  return t(`report.when.${scenario.slice(0, 3)}`, { year: `20${scenario.slice(3)}` });
}

function today(b) {
  const diff = b.temp - b.wardMean;
  const versusWard = Math.abs(diff) < SMALL ? 'report.same' : diff > 0 ? 'report.above' : 'report.below';
  const future = b.scenario !== 'B26';
  const risk = b.risk === NO_HOMES ? riskTag(b.risk) : t('report.risk', { risk: riskTag(b.risk) });
  return `<section><h2>${t('report.today')}</h2>
    <p class="when">${when(b.scenario)}</p>
    <div class="temp"><b>${formatTemp(b.temp)}</b><span>${risk}</span></div>
    <p class="note">${t(future ? 'report.groundfuture' : 'report.ground', { n: b.ward })}</p>
    <p class="riskwhy">${t('report.riskwhy')}</p>
    ${rankStrip(b.rank)}
    <p>${t(versusWard, { t: formatAmount(diff) })}</p>
    <h3>${t('report.why')}</h3>
    <ul class="effects">${effect('report.buildings', b.buildings, 'shade')}${effect('report.plants', b.plants, 'removes')}</ul>
    ${future ? `<p class="note">${t('report.effects2026')}</p>` : ''}
    ${b.empty ? `<p class="note">${t('report.nohomes')}</p>` : ''}
  </section>`;
}

/** Ten steps from the coolest to the hottest tenth of the city, with this block's step marked. */
function rankStrip(rank) {
  const mine = Math.min(9, Math.floor(rank / 10));
  const steps = Array.from({ length: 10 }, (_, k) =>
    k === mine ? `<i class="me"><em>${t('report.you')}</em></i>` : '<i></i>',
  ).join('');
  return `<div class="strip" aria-hidden="true">${steps}</div>
    <div class="ends" aria-hidden="true"><span>${t('report.cool')}</span><span>${t('report.hot')}</span></div>
    <p><strong>${t('report.rank', { n: rank })}</strong></p>`;
}

/** cooling is the text to use when the effect lowers the heat. */
function effect(name, degrees, cooling) {
  const kind = Math.abs(degrees) < SMALL ? 'noeffect' : degrees > 0 ? 'adds' : cooling;
  const tone = { noeffect: '', adds: 'hot' }[kind] ?? 'cool';
  return `<li><span>${t(name)}</span><b class="${tone}">${t(`report.${kind}`, { t: formatAmount(degrees) })}</b></li>`;
}

function actions(b) {
  const steps = t('advice')
    [b.driver].map((tip, k) => {
      const id = `${b.driver}-${k}`;
      return `<li><label><input type="checkbox" data-step="${id}"${pledges.has(id) ? ' checked' : ''}><span>${tip}</span></label></li>`;
    })
    .join('');
  const intro =
    b.driver === 0 ? t('report.alreadycool') : t('report.reason', { reason: t('reasons')[b.driver] });
  return `<section id="steps"><h2>${t('report.do')}</h2>
    <p>${intro}</p>
    <ul class="pledge">${steps}</ul>
    <p class="picked" role="status">${pickedText(b.driver)}</p>
    <p class="note">${t('report.heatwave')}</p>
  </section>`;
}

function unchanged(b) {
  return `<section><h2>${t('report.bau')}</h2>
    ${dotScale([
      { label: t('map.today'), temp: b.tempIn('B26'), note: riskNote(b.riskIn('B26')) },
      { label: '2035', temp: b.tempIn('BAU35'), note: riskNote(b.riskIn('BAU35')) },
      { label: '2050', temp: b.tempIn('BAU50'), note: riskNote(b.riskIn('BAU50')), tone: 'hot' },
    ])}
    <p class="note">${t('report.baunote')}</p>
    <p><strong>${t('report.act')}</strong></p>
  </section>`;
}

function cooler(b) {
  const usual = b.tempIn('BAU50');
  return `<section><h2>${t('report.better')}</h2>
    ${dotScale([
      { label: t('report.bau'), temp: usual, tone: 'hot', note: riskNote(b.riskIn('BAU50')) },
      {
        label: t('report.greener'),
        temp: usual + b.greening,
        hollow: true,
        note:
          b.greening < 0 ? t('report.greenernote', { t: formatAmount(b.greening) }) : t('report.greenernone'),
      },
      {
        label: t('report.cityacts'),
        temp: b.tempIn('RES50'),
        hollow: true,
        tone: 'cool',
        note: riskNote(b.riskIn('RES50')),
      },
    ])}
    <p class="note">${t('report.roofs')}</p>
  </section>`;
}

const riskNote = (cls) => (cls === NO_HOMES ? riskTag(cls) : t('report.risk', { risk: riskTag(cls) }));

/** Temperatures as dots on one shared scale. Rows: {label, temp, tone?, hollow?, note?}. */
function dotScale(rows) {
  const temps = rows.map((r) => r.temp);
  const lo = Math.floor(Math.min(...temps) - 0.4);
  const hi = Math.ceil(Math.max(...temps) + 0.4);
  const body = rows
    .map(({ label, temp, tone = '', hollow, note }) => {
      const left = (((temp - lo) / (hi - lo)) * 100).toFixed(1);
      return `<div><span>${label}</span><span><b class="${tone}">${formatTemp(temp)}</b></span>
        <span class="trk"><i class="${hollow ? 'o' : ''}" style="left:${left}%"></i></span>
        <small>${note}</small></div>`;
    })
    .join('');
  return `<div class="rows">${body}</div>
    <div class="ends" aria-hidden="true"><span>${lo} °C</span><span>${hi} °C</span></div>`;
}

/* ---------- steps the visitor has ticked, kept in their own browser ---------- */

const STORE = 'steps';
const pledges = new Set(readPledges());

function readPledges() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function pickedText(driver) {
  const n = [...pledges].filter((id) => id.startsWith(`${driver}-`)).length;
  return n ? t('report.picked', { n }) : t('report.picked0');
}

export function initPledges() {
  $('report').addEventListener('change', (e) => {
    const id = e.target.dataset.step;
    if (!id) return;
    if (e.target.checked) pledges.add(id);
    else pledges.delete(id);
    try {
      localStorage.setItem(STORE, JSON.stringify([...pledges]));
    } catch {
      /* the ticks then last for this visit only */
    }
    $('report').querySelector('.picked').textContent = pickedText(id.split('-')[0]);
  });
}