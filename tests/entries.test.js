import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcile, makeEntry } from '../src/entries.js';
import { analyse } from '../src/analysis.js';

const card = makeEntry({ kind: 'ausgabe', d: '2026-11-10', amount: 23.47, text: 'REWE', cat: 'Lebensmittel', pay: 'karte', src: 'bon' });
const cash = makeEntry({ kind: 'ausgabe', d: '2026-11-12', amount: 30, text: 'Wochenmarkt', cat: 'Lebensmittel', pay: 'bar' });
const atmOpen = makeEntry({ kind: 'abhebung', d: '2026-11-11', amount: 100, text: 'Wochenende', cat: 'Bargeld & Sonstiges' });
const atmFriseur = makeEntry({ kind: 'abhebung', d: '2026-11-20', amount: 50, text: 'Friseur', cat: 'Gesundheit & Drogerie' });

test('makeEntry: Ausgaben negativ, Abhebung mit Zweck', () => {
  assert.equal(card.amt, -23.47);
  assert.equal(atmFriseur.zweck, 'Friseur');
  assert.equal(atmFriseur.text, 'Bargeld abgehoben · Friseur');
});

test('Kartenzahlung wird mit dem Kontoauszug abgeglichen und übergibt die Kategorie', () => {
  const imported = [{ d: '2026-11-12', amt: -23.47, text: 'REWE SAGT DANKE 1234' }];
  const { tx, matched } = reconcile(imported, [card]);
  assert.equal(tx.length, 1);
  assert.ok(matched.has(card.id));
  assert.equal(tx[0].cat, 'Lebensmittel');
});

test('Kein Abgleich bei anderem Betrag oder zu großem Abstand', () => {
  assert.equal(reconcile([{ d: '2026-11-12', amt: -23.48, text: 'REWE' }], [card]).tx.length, 2);
  assert.equal(reconcile([{ d: '2026-11-20', amt: -23.47, text: 'REWE' }], [card]).tx.length, 2);
});

test('Abhebung: Zweck landet auf der Geldautomaten-Buchung, nicht auf einem Einkauf', () => {
  const imported = [
    { d: '2026-11-20', amt: -50, text: 'Zalando' },
    { d: '2026-11-21', amt: -50, text: 'Geldautomat Sparkasse' },
  ];
  const { tx } = reconcile(imported, [atmFriseur]);
  assert.equal(tx.length, 2);
  const atm = tx.find((t) => t.text.startsWith('Geldautomat'));
  assert.equal(atm.cat, 'Gesundheit & Drogerie');
  assert.equal(atm.note, 'Friseur');
});

test('Barzahlung bleibt immer stehen', () => {
  const { tx } = reconcile([{ d: '2026-11-12', amt: -30, text: 'Geldautomat' }], [cash]);
  assert.equal(tx.length, 2);
});

test('Bar-Ausgaben werden mit offenen Abhebungen verrechnet, nicht doppelt gezählt', () => {
  const { tx } = reconcile([], [atmOpen, cash, atmFriseur]);
  const a = analyse(tx);
  // 100 € abgehoben (offen) + 30 € bar ausgegeben + 50 € Friseur = 150 € tatsächlich weg
  assert.equal(a.cons, 150);
  assert.equal(a.byCat['Bargeld & Sonstiges'], 70);
  assert.equal(a.byCat['Lebensmittel'], 30);
  assert.equal(a.per[0].out, 150);
});
