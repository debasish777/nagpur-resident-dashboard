import { $, choice, formatAmount, formatTemp, scrollMode } from '../dom.js';
import { t } from '../i18n/index.js';
import { onChange } from '../state.js';
import { heat, house, tree } from './drawing.js';

const GROUND = 300;
// Left and right edges of each place in the picture, hottest by day first.
const PLACES = { bare: [0, 220], few: [220, 560], leafy: [560, 840], park: [840, 1010], lake: [1010, 1200] };
const SCALE = [30, 50]; // °C shown on the comparison bars

/** "Why it gets hot": the day and night picture, the comparison, and the tree slider. Facts come from facts.json. */
export function initLearn(facts) {
  initPlaces(facts.places);
  initTrees(facts.trees);
}

function initPlaces(temps) {
  let place = 'few';
  let time = 'day';
  const scene = $('scene');
  const list = $('place-list');
  scene.innerHTML = picture();

  function render() {
    scene.dataset.time = time;
    markTime(time);
    scene
      .querySelectorAll('[data-place]')
      .forEach((g) => g.classList.toggle('on', g.dataset.place === place));
    $('place-info').innerHTML = `<h3>${t(`place.${place}`)}</h3><p>${t(`place.${place}.${time}`)}</p>`;
    list.innerHTML = Object.keys(PLACES)
      .map((key) => {
        const at = ((temps[key] - SCALE[0]) / (SCALE[1] - SCALE[0])) * 100;
        return `<button type="button" data-place="${key}" aria-pressed="${key === place}">
          <span>${t(`place.${key}`)}</span><b>${formatTemp(temps[key])}</b><i class="trk"><i style="left:${at}%"></i></i></button>`;
      })
      .join('');
  }
  const pick = (e) => {
    const key = e.target.closest('[data-place]')?.dataset.place;
    if (!key) return;
    const fromList = list.contains(document.activeElement);
    place = key;
    render();
    showPlace(scrollMode());
    if (fromList) list.querySelector(`[data-place="${key}"]`).focus({ preventScroll: true });
  };
  const markTime = choice($('daynight'), (v) => {
    time = v;
    render();
  });
  scene.addEventListener('click', pick);
  list.addEventListener('click', pick);
  render();
  showPlace('auto');
  onChange(['lang'], render);

  // On phones the picture is wider than the screen, so slide it to the chosen place.
  function showPlace(behavior) {
    const middle = (PLACES[place][0] + PLACES[place][1]) / 2 / 1200;
    scene.scrollTo({ left: middle * scene.scrollWidth - scene.clientWidth / 2, behavior });
  }
}

function picture() {
  const stars = [60, 170, 290, 455, 590, 700, 815, 930, 1120]
    .map((x, i) => `<circle cx="${x}" cy="${26 + ((i * 37) % 70)}" r="2"/>`)
    .join('');
  const area = (key, body) => {
    const [a, b] = PLACES[key];
    return `<g data-place="${key}"><rect class="hit" x="${a}" y="0" width="${b - a}" height="380"/>${body}<rect class="mark" x="${a + 8}" y="366" width="${b - a - 16}" height="8" rx="4"/></g>`;
  };
  const soil = (key, color) =>
    `<rect x="${PLACES[key][0]}" y="${GROUND}" width="${PLACES[key][1] - PLACES[key][0] + 1}" height="80" fill="${color}"/>`;
  const road = (
    key,
  ) => `<rect x="${PLACES[key][0]}" y="${GROUND + 14}" width="${PLACES[key][1] - PLACES[key][0] + 1}" height="38" fill="#4a4644"/>
    <path d="M${PLACES[key][0] + 10} ${GROUND + 33}H${PLACES[key][1]}" stroke="#cfc8c4" stroke-width="3" stroke-dasharray="20 16"/>`;
  return `<svg viewBox="0 0 1200 380" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect class="sky" width="1200" height="380"/>
    <g class="stars">${stars}</g>
    <circle class="sun" cx="120" cy="74" r="36"/>
    <path class="moon" d="M132 40a36 36 0 1 0 22 58 30 30 0 0 1-22-58z"/>
    ${area(
      'bare',
      `${soil('bare', '#c98b52')}<path d="M30 322l22 12-10 16M110 316l-8 18 20 14M170 330l14 10" stroke="#8f5c30" stroke-width="3" fill="none"/>
      <path d="M60 300l-6-20m6 20 3-24m-3 24 10-17M180 300l-5-16m5 16 5-18" stroke="#9a7b3c" stroke-width="3"/>${heat(90, 288)}`,
    )}
    ${area(
      'few',
      `${soil('few', '#a39a94')}${road('few')}${house(234, GROUND, 78, 150, 0)}${house(318, GROUND, 66, 104, 1)}${house(390, GROUND, 88, 190, 3)}${house(484, GROUND, 66, 126, 4)}
      ${heat(250, 136)}${heat(328, 182)}${heat(412, 96)}${heat(494, 160)}`,
    )}
    ${area('leafy', `${soil('leafy', '#a39a94')}${road('leafy')}${house(596, GROUND, 74, 118, 2)}${house(728, GROUND, 74, 136, 0)}${tree(584, GROUND + 6, 1.15)}${tree(698, GROUND + 6, 1.35)}${tree(818, GROUND + 6, 1.2)}`)}
    ${area('park', `${soil('park', '#5e9c50')}${tree(872, GROUND + 4, 1.2)}${tree(935, GROUND + 20, 0.9)}${tree(984, GROUND + 2, 1.4)}<path d="M890 344h44m-38 0v14m32-14v14" stroke="#6b4a32" stroke-width="5"/>`)}
    ${area('lake', `${soil('lake', '#5e9c50')}<path class="water" d="M1020 312q90-18 180-8v76h-180q-14-40 0-68z"/><path class="ripple" d="M1050 334h44m30 14h50m-110 14h34" stroke-width="4"/>`)}
  </svg>`;
}

function initTrees(temps) {
  const slider = $('trees');
  $('lane').innerHTML = lane();
  const trees = [...$('lane').querySelectorAll('.tree')];

  function render() {
    const step = Number(slider.value);
    const drop = temps[0] - temps[step];
    $('trees-temp').textContent = formatTemp(temps[step]);
    $('trees-step').innerHTML =
      `<strong>${t('trees.steps')[step]}</strong><br>${step ? `<span class="cool">${t('trees.drop', { t: formatAmount(drop) })}</span>` : t('trees.start')}`;
    slider.setAttribute('aria-valuetext', `${t('trees.steps')[step]}, ${formatTemp(temps[step])}`);
    slider.style.setProperty('--at', `${step * 25}%`);
    trees.forEach((tr) => tr.classList.toggle('grown', Number(tr.dataset.step) <= step));
  }
  slider.addEventListener('input', render);
  render();
  onChange(['lang'], render);
}

function lane() {
  // [x, size, slider step at which it appears]
  const spots = [
    [250, 1.1, 1],
    [96, 1, 1],
    [420, 1.2, 2],
    [172, 1.3, 2],
    [335, 1.1, 3],
    [520, 1.15, 3],
    [30, 1.25, 3],
    [295, 1.4, 4],
    [470, 1.4, 4],
    [130, 1.1, 4],
    [560, 1.3, 4],
    [380, 1, 4],
  ];
  const trees = spots
    .map(([x, size, step]) =>
      tree(x, 306 + ((x * 7) % 12), size).replace(
        'class="tree"',
        `class="tree" data-step="${step}" style="transform-origin:${x}px 310px"`,
      ),
    )
    .join('');
  return `<svg viewBox="0 0 590 380" preserveAspectRatio="xMidYMax slice">
    <rect width="590" height="380" fill="#f9d9a0"/><circle cx="500" cy="70" r="34" fill="#f08a24"/>
    <rect y="300" width="590" height="80" fill="#a39a94"/><rect y="322" width="590" height="40" fill="#4a4644"/>
    <path d="M10 342H590" stroke="#cfc8c4" stroke-width="3" stroke-dasharray="20 16"/>
    ${house(20, 300, 100, 128, 1)}${house(136, 300, 80, 170, 3)}${house(230, 300, 110, 116, 0)}${house(354, 300, 84, 186, 2)}${house(452, 300, 116, 140, 4)}${trees}</svg>`;
}
