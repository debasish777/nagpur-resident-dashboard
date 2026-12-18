import { CLASS_COLORS, MOBILE_WIDTH } from './config.js';
import { t } from './i18n/index.js';

export const $ = (id) => document.getElementById(id);
export const isMobile = () => innerWidth <= MOBILE_WIDTH;

const still = matchMedia('(prefers-reduced-motion: reduce)');
export const animate = () => !still.matches;
export const scrollMode = () => (still.matches ? 'auto' : 'smooth');

export const formatInt = (n) => n.toLocaleString('en-IN');
export const formatTemp = (t) => `${t.toFixed(1)} °C`;
export const formatAmount = (t) => formatTemp(Math.abs(t));

export const riskTag = (cls) =>
  `<span class="risk"><span class="sw" style="background:${CLASS_COLORS[cls] || '#ccc'}"></span>${t('risk')[cls]}</span>`;

export const setStatus = (text) => ($('status').textContent = text);

/** Change the part of the address after # without adding to the back button. */
export function setHash(hash) {
  try {
    history.replaceState(null, '', hash);
  } catch {
    /* not allowed in some embedded frames */
  }
}

export function scrollToMap() {
  if (isMobile()) document.querySelector('.mapcol').scrollIntoView({ behavior: scrollMode() });
  else scrollTo({ top: 0, behavior: scrollMode() });
}

/** Make a group of buttons (data-v on each) act as one choice. Returns a function that marks the chosen one. */
export function choice(group, onPick) {
  const buttons = [...group.querySelectorAll('button')];
  group.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && !b.disabled) onPick(b.dataset.v);
  });
  return (value) => buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === value));
}
