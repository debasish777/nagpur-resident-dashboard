// The small amount of state that several parts of the page share.
const listeners = new Set();

export const state = {
  year: '26', // 'none' | '26' | '35' | '50'
  path: 'BAU', // 'BAU' | 'RES'
  climate: '45', // '45' = medium warming (SSP2-4.5) | '85' = high (SSP5-8.5)
  lang: 'en', // 'en' | 'hi' | 'mr'
  block: null, // index of the selected grid cell
};

/** Change state and tell every listener which keys changed. */
export function setState(patch) {
  const changed = Object.keys(patch).filter((k) => state[k] !== patch[k]);
  if (!changed.length) return;
  Object.assign(state, patch);
  listeners.forEach((fn) => fn(changed));
}

/** Run fn when any of the given keys change. */
export function onChange(keys, fn) {
  listeners.add((changed) => changed.some((k) => keys.includes(k)) && fn());
}

export const isFuture = (s = state) => s.year === '35' || s.year === '50';

/** Scenario shown on the map: null, 'B26', 'BAU35', 'RES50'... */
export function mapScenario(s = state) {
  if (s.year === 'none') return null;
  return isFuture(s) ? s.path + s.year : 'B26';
}

/** Grid field name, for example fieldName('cls', 'BAU50', '45') is 'cls_BAU50_45'. */
export const fieldName = (kind, scenario, climate) =>
  scenario === 'B26' ? `${kind}_B26` : `${kind}_${scenario}_${climate}`;
