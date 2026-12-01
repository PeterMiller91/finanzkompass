import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categorize } from '../src/categories.js';
import { analyse, recurring } from '../src/analysis.js';
import { potentials, tips } from '../src/insights.js';
import { futureValue } from '../src/projection.js';
import { sampleTransactions } from '../src/sample.js';

const withCats = (list) => list.map((t) => ({ ...t, cat: categorize(t) }));

test('categorize: Reihenfolge der Regeln und gelernte Korrekturen', () => {
  assert.equal(categorize({ text: 'Amazon Prime', amt: -8.99 }), 'Abos & Streaming');
  assert.equal(categorize({ text: 'Amazon Marketplace', amt: -40 }), 'Shopping');
  assert.equal(categorize({ text: 'dm Drogerie', amt: -10 }), 'Gesundheit & Drogerie');
  assert.equal(categorize({ text: 'Admin Service', amt: -10 }), 'Bargeld & Sonstiges');
  assert.equal(categorize({ text: 'ARBEITGEBER GMBH Gehalt', amt: 3000 }), 'Gehalt');
  assert.equal(categorize({ text: 'Umbuchung Tagesgeld', amt: -500 }), 'Sparen & Investieren');
  assert.equal(categorize({ text: 'Kiosk', amt: -5 }, { Kiosk: 'Lebensmittel' }), 'Lebensmittel');
});

test('analyse: Durchschnitte über die Monate, Sparplan zählt nicht als Ausgabe', () => {
  const tx = withCats([
    { d: '2026-10-01', amt: 3000, text: 'Gehalt' },
    { d: '2026-10-03', amt: -1000, text: 'Miete' },
    { d: '2026-10-15', amt: -200, text: 'Sparplan ETF' },
    { d: '2026-11-01', amt: 3000, text: 'Gehalt' },
    { d: '2026-11-03', amt: -1000, text: 'Miete' },
    { d: '2026-11-15', amt: -200, text: 'Sparplan ETF' },
  ]);
  const a = analyse(tx, 5000);
  assert.equal(a.n, 2);
  assert.equal(a.inc, 3000);
  assert.equal(a.cons, 1000);
  assert.equal(a.etf, 200);
  assert.equal(a.save, 2000);
});

test('recurring: feste Beträge ja, schwankende Einkäufe nein', () => {
  const rec = recurring(withCats(sampleTransactions()));
  const names = rec.map((r) => r.name);
  assert.ok(names.includes('Netflix'));
  assert.ok(names.includes('Hausverwaltung Müller Miete'));
  assert.ok(!names.some((n) => /rewe|lieferando/i.test(n)));
});

test('potentials & tips auf Beispieldaten', () => {
  const a = analyse(withCats(sampleTransactions()), 6800);
  const pots = potentials(a);
  assert.ok(pots.length >= 3);
  assert.ok(pots.every((p, i) => i === 0 || pots[i - 1].m >= p.m), 'nach Wirkung sortiert');
  const t = tips(a, pots);
  assert.ok(t.length > 0 && t.length <= 5);
});

test('futureValue', () => {
  assert.equal(futureValue(1000, 100, 0, 10), 1000 + 100 * 120);
  // 100 €/Monat, 7 % p. a., 20 Jahre ≈ 50.000 €
  const v = futureValue(0, 100, 0.07, 20);
  assert.ok(v > 49000 && v < 51000, String(v));
});
