import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, parseDate, mergeFiles } from '../src/normalize.js';

test('parseAmount versteht deutsche und englische Schreibweise', () => {
  assert.equal(parseAmount('1.234,56'), 1234.56);
  assert.equal(parseAmount('-25,40 €'), -25.4);
  assert.equal(parseAmount('-59.95'), -59.95);
  assert.equal(parseAmount('1,234.50'), 1234.5);
  assert.equal(parseAmount('2.000'), 2000);
  assert.equal(parseAmount('1.250.000'), 1250000);
  assert.equal(parseAmount('12.5'), 12.5);
  assert.ok(Number.isNaN(parseAmount('')));
});

test('parseDate', () => {
  assert.equal(parseDate('1.2.26'), '2026-02-01');
  assert.equal(parseDate('01.11.2026'), '2026-11-01');
  assert.equal(parseDate('2026-11-20'), '2026-11-20');
  assert.equal(parseDate('gestern'), null);
});

test('mergeFiles entfernt Duplikate nur zwischen Dateien', () => {
  const kaffee = { d: '2026-11-02', amt: -3.5, text: 'Café' };
  const merged = mergeFiles([[kaffee, { ...kaffee }], [{ ...kaffee }]]);
  assert.equal(merged.length, 2);
});
