import { CLASS_COLORS, ZERO_MILE } from '../config.js';
import { $, animate } from '../dom.js';
import { t } from '../i18n/index.js';
import { onChange } from '../state.js';

const CLASS_CODES = { 'Very Low': 1, Low: 2, Moderate: 3, High: 4, 'Very High': 5 };
const SPREAD = 1500; // ms for the city to fill in from the centre to the edge

/** Opening screen. A link straight to a block skips it. */
export function initWelcome(wardsLoading) {
  const screen = $('welcome');
  if (/^#block-\d+$/.test(location.hash)) {
    screen.remove();
    return;
  }
  document.documentElement.classList.add('welcoming');
  $('page').inert = true;
  renderTitle();
  onChange(['lang'], () => screen.isConnected && renderTitle());
  wardsLoading.then(drawCity).catch(() => {}); // without the map the screen still works

  const leave = () => {
    if (screen.classList.contains('leaving')) return;
    document.documentElement.classList.remove('welcoming');
    $('page').inert = false;
    $('panel').focus({ preventScroll: true });
    screen.classList.add('leaving');
    setTimeout(() => screen.remove(), animate() ? 700 : 0);
  };
  $('enter').addEventListener('click', leave);
  screen.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || (e.key === 'Enter' && e.target === screen)) leave();
  });
  screen.focus({ preventScroll: true });
}

/** Each word rises into place. Splitting by word, not letter, keeps Devanagari joined up. */
function renderTitle() {
  $('welcome-title').innerHTML = t('welcome.title')
    .split(' ')
    .map(
      (word, i) =>
        `<span class="word"><span style="animation-delay:${250 + i * 160}ms">${word}</span></span>`,
    )
    .join(' ');
}

/** The city's wards, coloured by heat risk, appearing outward from the Zero Mile Stone. */
function drawCity(wards) {
  const squeeze = Math.cos((ZERO_MILE[0] * Math.PI) / 180);
  const project = ([lng, lat]) => [(lng - ZERO_MILE[1]) * squeeze * 5000, (ZERO_MILE[0] - lat) * 5000];
  const shapes = wards.features.map(({ geometry, properties }) => {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    const rings = polygons.flat().map((ring) => ring.map(project));
    const points = rings.flat();
    const middle = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
    return {
      rings,
      points,
      distance: Math.hypot(...middle),
      color: CLASS_COLORS[CLASS_CODES[properties.cls_B26]],
    };
  });
  const all = shapes.flatMap((s) => s.points);
  const [xs, ys] = [0, 1].map((k) => all.map((p) => p[k]));
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const farthest = Math.max(...shapes.map((s) => s.distance));
  const svg = $('welcome-map');
  svg.setAttribute(
    'viewBox',
    [x0 - 4, y0 - 4, Math.max(...xs) - x0 + 8, Math.max(...ys) - y0 + 8].map(Math.round).join(' '),
  );
  svg.innerHTML = shapes
    .map(({ rings, distance, color }) => {
      const d = rings
        .map((r) => `M${r.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`)
        .join('');
      return `<path d="${d}" fill="${color}" style="animation-delay:${Math.round((distance / farthest) * SPREAD)}ms"/>`;
    })
    .join('');
}
