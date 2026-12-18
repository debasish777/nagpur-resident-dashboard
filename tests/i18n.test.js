// Every language must have the same texts, the same {values} and the same tags as English.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import en from '../src/i18n/en.js';
import hi from '../src/i18n/hi.js';
import mr from '../src/i18n/mr.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const marks = (text) => (text.match(/\{\w+\}|<[^>]+>/g) || []).sort();

function compare(a, b, path) {
  assert.equal(typeof b, typeof a, path);
  if (typeof a === 'string') {
    assert.ok(b.trim(), `${path} is empty`);
    assert.deepEqual(marks(b), marks(a), path);
  } else if (a && typeof a === 'object') {
    assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), path);
    for (const k of Object.keys(a)) compare(a[k], b[k], `${path}.${k}`);
  } else assert.equal(b, a, path); // quiz answers
}

for (const [name, texts] of Object.entries({ hi, mr })) {
  test(`${name} matches English`, () => compare(en, texts, name));
}

test('every text marked in index.html exists', () => {
  for (const [, key] of read('index.html').matchAll(/data-i18n(?:-\w+)?="([^"]+)"/g)) assert.ok(en[key], key);
});

test('every heat driver has a reason and advice', () => {
  const { drivers } = JSON.parse(read('public/data/grid.json'));
  assert.equal(en.reasons.length, drivers.length);
  assert.equal(en.advice.length, drivers.length);
});

test('every place has a name in all languages', () => {
  for (const { name } of JSON.parse(read('public/data/places.json')))
    assert.ok(name.en && name.hi && name.mr, name.en);
});
