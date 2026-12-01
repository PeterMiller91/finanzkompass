// Analyse: Monatswerte, Sparquote, Ausgaben je Kategorie, laufende Verträge.

import { SAVING } from './categories.js';
import { CASH, isWithdrawal } from './entries.js';

// Kategorien mit schwankenden Einzelkäufen sind keine Verträge, auch wenn Beträge zufällig ähneln.
const NOT_CONTRACT = [SAVING, 'Lebensmittel', 'Restaurants & Lieferdienste', 'Shopping', 'Bargeld & Sonstiges', 'Gesundheit & Drogerie'];

/**
 * Laufende Verträge: gleicher Empfänger (erste drei Wörter, ohne Zahlen) und
 * gleicher Betrag (±5 %) in mindestens drei verschiedenen Monaten.
 */
export function recurring(tx) {
  const groups = {};
  for (const t of tx) {
    if (t.amt >= 0 || NOT_CONTRACT.includes(t.cat)) continue;
    const key = t.text.toLowerCase().replace(/[0-9.,/\-·]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
    (groups[key] ||= []).push(t);
  }
  const out = [];
  for (const list of Object.values(groups)) {
    const months = new Set(list.map((t) => t.d.slice(0, 7)));
    if (months.size < 3 || list.length > months.size * 1.5) continue;
    const amounts = list.map((t) => -t.amt).sort((a, b) => a - b);
    const median = amounts[Math.floor(amounts.length / 2)];
    const stable = amounts.filter((a) => Math.abs(a - median) <= median * 0.05).length / amounts.length;
    if (stable < 0.8) continue;
    const newest = list.reduce((a, b) => (b.d > a.d ? b : a));
    out.push({ name: newest.text, cat: newest.cat, m: median, y: median * 12 });
  }
  return out.sort((a, b) => b.m - a.m);
}

/**
 * Bar bezahlte Ausgaben stecken schon in einer Abhebung. Pro Monat wird der kleinere Wert aus
 * "noch nicht zugeordnet abgehoben" und "bar ausgegeben" von den Abhebungen abgezogen.
 */
export function cashOffset(tx, month) {
  const inMonth = tx.filter((t) => t.d.startsWith(month));
  const spentCash = -inMonth.filter((t) => t.kind === 'ausgabe' && t.pay === 'bar').reduce((a, t) => a + t.amt, 0);
  const withdrawn = -inMonth.filter((t) => t.amt < 0 && t.cat === CASH && isWithdrawal(t)).reduce((a, t) => a + t.amt, 0);
  return Math.min(spentCash, withdrawn);
}

/**
 * @param tx Buchungen mit Kategorie ({d, amt, text, cat})
 * @param balance aktueller Kontostand
 */
export function analyse(tx, balance = 0) {
  const months = [...new Set(tx.map((t) => t.d.slice(0, 7)))].sort();
  const n = months.length || 1;
  const sum = (f) => tx.filter(f).reduce((a, t) => a + t.amt, 0);
  const isSpend = (t) => t.amt < 0 && t.cat !== SAVING;

  const byCat = {};
  for (const t of tx) if (isSpend(t)) byCat[t.cat] = (byCat[t.cat] || 0) - t.amt / n;

  const offsets = months.map((m) => cashOffset(tx, m));
  const offsetTotal = offsets.reduce((a, b) => a + b, 0);
  if (offsetTotal > 0) {
    byCat[CASH] = (byCat[CASH] || 0) - offsetTotal / n;
    if (byCat[CASH] < 0.005) delete byCat[CASH];
  }

  const inc = sum((t) => t.amt > 0) / n;
  const etf = -sum((t) => t.cat === SAVING) / n;
  const cons = Object.values(byCat).reduce((a, b) => a + b, 0);
  const per = months.map((m, i) => ({
    m,
    inc: sum((t) => t.d.startsWith(m) && t.amt > 0),
    out: -sum((t) => t.d.startsWith(m) && isSpend(t)) - offsets[i],
  }));

  const rec = recurring(tx);
  const recAbos = rec.filter((r) => r.cat === 'Abos & Streaming').map((r) => r.name);
  const abos = recAbos.length ? recAbos : [...new Set(tx.filter((t) => t.cat === 'Abos & Streaming').map((t) => t.text))];

  return { n, months, byCat, inc, etf, cons, save: inc - cons, per, abos, rec, bal: balance };
}
