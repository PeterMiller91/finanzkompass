// Handy-Einträge: per Hand oder per Bon erfasste Ausgaben und Bargeld-Abhebungen.
//
// Eintrag: { id, kind: 'ausgabe'|'abhebung', d, amt (negativ), text, cat,
//            pay: 'karte'|'bar' (nur Ausgabe), src: 'bon'|'manuell', zweck (nur Abhebung), created }
//
// Abgleich mit dem Kontoauszug, damit nichts doppelt zählt:
// - Kartenzahlung: taucht später im Kontoauszug auf. Gleicher Betrag, 1 Tag davor bis 5 Tage danach
//   → der Eintrag entfällt, seine Kategorie und Notiz gehen auf die Buchung über.
// - Bargeld-Abhebung: genauso, aber nur gegen Geldautomaten-Buchungen. Zweck und Kategorie
//   landen auf der Buchung.
// - Barzahlung: steht nie im Kontoauszug und bleibt immer als eigener Eintrag stehen.
//   Damit sie nicht doppelt zählt (Abhebung + Einkauf), zieht analysis.js Bar-Ausgaben von
//   noch nicht zugeordneten Abhebungen desselben Monats ab.

import { categorize } from './categories.js';

export const CASH = 'Bargeld & Sonstiges';

export const isWithdrawal = (t) =>
  t.kind === 'abhebung' || /bargeld|geldautomat|auszahlung|\batm\b|cash/i.test(t.text || '');

const dayDiff = (from, to) => (Date.parse(to) - Date.parse(from)) / 864e5;

const newId = () =>
  (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2));

export function makeEntry({ kind, d, amount, text, cat, pay, src }) {
  const e = { id: newId(), kind, d, amt: -Math.abs(amount), cat, created: Date.now() };
  if (kind === 'abhebung') {
    e.zweck = text;
    e.text = `Bargeld abgehoben · ${text}`;
  } else {
    e.text = text || cat;
    e.pay = pay === 'bar' ? 'bar' : 'karte';
    e.src = src === 'bon' ? 'bon' : 'manuell';
  }
  return e;
}

/**
 * Führt importierte Buchungen und Handy-Einträge zusammen.
 * @returns {{tx: object[], matched: Set<string>}} tx mit Kategorie; matched = IDs abgeglichener Einträge
 */
export function reconcile(imported, entries, learned = {}) {
  const tx = imported.map((t) => ({ ...t, cat: categorize(t, learned) }));
  const used = new Set();
  const matched = new Set();
  const open = [];

  for (const e of [...entries].sort((a, b) => a.d.localeCompare(b.d))) {
    if (e.kind === 'ausgabe' && e.pay === 'bar') { open.push(e); continue; }
    const i = tx.findIndex((t, k) =>
      !used.has(k) && t.amt < 0 && Math.abs(t.amt - e.amt) < 0.005 &&
      dayDiff(e.d, t.d) >= -1 && dayDiff(e.d, t.d) <= 5 &&
      (e.kind !== 'abhebung' || isWithdrawal(t)));
    if (i < 0) { open.push(e); continue; }
    used.add(i);
    matched.add(e.id);
    tx[i] = { ...tx[i], cat: e.cat || tx[i].cat, note: e.zweck || e.text, matched: e.id };
  }

  return { tx: [...tx, ...open.map((e) => ({ ...e, cat: e.cat || categorize(e, learned) }))], matched };
}
