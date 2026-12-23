// Calculations over the whole grid. No page code here, so it can be tested in Node.
import { HIGH, NO_RESIDENTS } from './config.js';
import { fieldName } from './state.js';

/** High-risk blocks, their share of lived-in blocks (%), and the mean temperature for one scenario. */
export function scenarioSummary(grid, scenario, climate) {
  const cls = grid.fields[fieldName('cls', scenario, climate)];
  const lst = grid.fields[fieldName('lst', scenario, climate)];
  const counts = Array(7).fill(0);
  let sum = 0;
  for (const i of grid.cells) {
    counts[cls[i]]++;
    sum += lst[i];
  }
  const total = grid.cells.length;
  const high = counts[4] + counts[5];
  return { high, share: (high / (total - counts[NO_RESIDENTS])) * 100, mean: sum / total / 100 };
}

/** One row per ward: share of lived-in blocks at high risk now, in 2035 and in 2050. */
export function wardSummaries(grid, climate) {
  const fields = { now: 'B26', bau35: 'BAU35', res35: 'RES35', bau: 'BAU50', res: 'RES50' };
  const classes = Object.entries(fields).map(([k, s]) => [k, grid.fields[fieldName('cls', s, climate)]]);
  const wards = new Map();
  for (const i of grid.cells) {
    const ward = grid.fields.ward[i];
    let w = wards.get(ward);
    if (!w) {
      w = { ward, temp: grid.wardMean(ward), residents: 0, n: {} };
      for (const k in fields) w.n[k] = [0, 0]; // [high-risk blocks, lived-in blocks]
      wards.set(ward, w);
    }
    w.residents += grid.fields.pop[i];
    for (const [k, cls] of classes) {
      if (cls[i] === NO_RESIDENTS) continue;
      w.n[k][1]++;
      if (cls[i] >= HIGH) w.n[k][0]++;
    }
  }
  return [...wards.values()].map(({ n, ...w }) => {
    const share = ([high, all]) => (all ? (high / all) * 100 : 0);
    const shares = Object.fromEntries(Object.entries(n).map(([k, counts]) => [k, share(counts)]));
    return { ...w, ...shares, gain: shares.bau - shares.res };
  });
}

/**
 * Returns a function giving the percentage of blocks cooler than a stored value (hundredths of a degree),
 * among all blocks in the same year and future.
 */
export function heatRank(grid, field = 'lst_B26') {
  const values = grid.fields[field];
  const sorted = Int16Array.from(grid.cells, (i) => values[i]).sort();
  return (value) => {
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] < value) lo = mid + 1;
      else hi = mid;
    }
    return (lo / sorted.length) * 100;
  };
}

/** Mean temperature of each ward (°C) for one temperature field. */
export function wardMeans(grid, field) {
  const sums = new Map();
  const values = grid.fields[field];
  for (const i of grid.cells) {
    const ward = grid.fields.ward[i];
    const [sum, n] = sums.get(ward) || [0, 0];
    sums.set(ward, [sum + values[i], n + 1]);
  }
  return new Map([...sums].map(([ward, [sum, n]]) => [ward, sum / n / 100]));
}