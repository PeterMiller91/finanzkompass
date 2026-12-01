import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReceipt } from '../src/receipt.js';

test('REWE-Bon mit Kartenzahlung', () => {
  const r = parseReceipt(`REWE
Musterstraße 12
12345 Musterstadt
BANANEN 1,49
VOLLMILCH 3,5% 1,19
BROT 2,79
--------------------
SUMME EUR 5,47
Geg. Girocard EUR 5,47
MwSt 7% 0,36
Datum: 28.11.2026 18:42`);
  assert.deepEqual(r, { store: 'REWE', total: 5.47, date: '2026-11-28', pay: 'karte' });
});

test('Bäcker-Bon bar: Gegeben und Rückgeld sind nicht die Summe', () => {
  const r = parseReceipt(`Bäckerei Schmidt
Tel 0123 45678
2x Brötchen 0,90
Kaffee 2,40
Gesamt 3,30
Gegeben 10,00
Rückgeld 6,70
01.12.26`);
  assert.equal(r.total, 3.3);
  assert.equal(r.pay, 'bar');
  assert.equal(r.date, '2026-12-01');
  assert.equal(r.store, 'Bäckerei');
});

test('OCR-Rauschen: O statt 0, Leerzeichen im Betrag, Zwischensumme', () => {
  const r = parseReceipt(`Wochenmarkt Stand 7
Zwischensumme 12,00
zu zahlen 1O, 50
Karte kontaktlos`);
  assert.equal(r.total, 10.5);
  assert.equal(r.store, 'Wochenmarkt Stand 7');
});

test('Ohne Summen-Zeile: größter plausibler Betrag', () => {
  assert.equal(parseReceipt('Kiosk\nZeitung 2,80\nKaugummi 1,20\n4,00').total, 4);
});

test('Leerer Text', () => {
  assert.deepEqual(parseReceipt(''), { store: null, total: null, date: null, pay: null });
});
