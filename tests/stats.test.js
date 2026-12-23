// Checks the shipped data and the calculations against city_grid_summary.csv from build_city_grid.py.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { Grid } from '../src/grid.js';
import { heatRank, scenarioSummary, wardMeans, wardSummaries } from '../src/stats.js';

const read = (file) => readFileSync(new URL(`../public/data/${file}`, import.meta.url));
const raw = gunzipSync(read('grid.bin'));
const grid = new Grid(JSON.parse(read('grid.json')), new Int16Array(new Uint8Array(raw).buffer));
const expected = readFileSync(new URL('./city_grid_summary.csv', import.meta.url), 'utf8')
  .trim()
  .split(/\r?\n/)
  .slice(1);

for (const line of expected) {
  const [code, high, mean] = line.split(',');
  test(`city totals match the model summary: ${code}`, () => {
    const [scenario, climate] = code.split('_');
    const s = scenarioSummary(grid, scenario, climate);
    assert.equal(s.high, Number(high));
    assert.ok(Math.abs(s.mean - Number(mean)) < 0.01);
  });
}

test('every ward has a summary with valid shares', () => {
  const wards = wardSummaries(grid, '45');
  assert.equal(wards.length, 136);
  for (const w of wards)
    for (const k of ['now', 'bau35', 'res35', 'bau', 'res']) assert.ok(w[k] >= 0 && w[k] <= 100);
});

test('a cell centre maps back to the same cell', () => {
  for (let n = 0; n < grid.cells.length; n += 997) {
    const [lat, lng] = grid.center(grid.cells[n]);
    assert.equal(grid.cellAt({ lat, lng }), grid.cells[n]);
  }
  assert.equal(grid.cellAt({ lat: 19.07, lng: 72.87 }), -1);
});

test('heat rank runs from 0 to 100', () => {
  const rank = heatRank(grid);
  assert.equal(rank(-32768), 0);
  assert.equal(rank(32767), 100);
});

test('facts run from least to most green, and lakes are coolest', () => {
  const { trees, places } = JSON.parse(read('facts.json'));
  assert.deepEqual(
    trees,
    [...trees].sort((a, b) => b - a),
  );
  assert.equal(places.lake, Math.min(...Object.values(places)));
});

test('future ranks and ward averages use their own year', () => {
  const rank = heatRank(grid, 'lst_BAU50_45');
  assert.equal(rank(-32768), 0);
  const now = wardMeans(grid, 'lst_B26');
  const later = wardMeans(grid, 'lst_BAU50_45');
  assert.equal(later.size, 136);
  for (const [ward, mean] of now) {
    assert.ok(Math.abs(mean - grid.wardMean(ward)) < 0.01, `ward ${ward}`);
    assert.ok(later.get(ward) > mean, `ward ${ward} warms by 2050`);
  }
});