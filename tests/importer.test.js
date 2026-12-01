import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCSV } from '../src/importer.js';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf-8');

test('Sparkasse: Empfänger vor Verwendungszweck, deutsches Zahlenformat', () => {
  const { list, saldo } = parseCSV(fixture('sparkasse.csv'));
  assert.equal(list.length, 15);
  const miete = list.find((t) => t.text.startsWith('Hausverwaltung'));
  assert.equal(miete.amt, -1050);
  assert.equal(miete.d, '2026-09-03');
  assert.equal(miete.text, 'Hausverwaltung Müller · Miete 09');
  assert.equal(saldo, null);
});

test('ING: Metadaten überspringen, Saldo der neuesten Buchung übernehmen', () => {
  const { list, saldo } = parseCSV(fixture('ing.csv'));
  assert.equal(list.length, 2);
  assert.equal(list[0].amt, -25.4);
  assert.equal(saldo, 5432.1);
});

test('N26: Komma-getrennt, ISO-Datum, englische Spalten', () => {
  const { list } = parseCSV(fixture('n26.csv'));
  assert.equal(list.length, 2);
  assert.deepEqual(list[0], { d: '2026-11-20', amt: -59.95, text: 'Zalando SE · Order 123' });
});

test('DKB: Kontostand aus der Kopfzeile, zweistelliges Jahr', () => {
  const { list, saldo } = parseCSV(fixture('dkb.csv'));
  assert.equal(list.length, 1);
  assert.equal(list[0].d, '2026-11-28');
  assert.equal(list[0].amt, -42.1);
  assert.equal(saldo, 2345.67);
});

test('Volksbank: Soll/Haben-Spalte setzt das Vorzeichen', () => {
  const { list } = parseCSV(fixture('volksbank.csv'));
  assert.equal(list.find((t) => t.text.includes('Stadtwerke')).amt, -85);
  assert.equal(list.find((t) => t.text.includes('Gehalt')).amt, 3450);
});

test('Keine Kopfzeile: verständliche Fehlermeldung', () => {
  assert.throws(() => parseCSV('a;b;c\n1;2;3'), /Kopfzeile/);
});
