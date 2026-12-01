// Potenziale & Tipps: Regeln mit Vergleichswerten, sortiert nach Euro-Wirkung.
// Keine Anlageberatung – die Werte sind Faustregeln.

import { FIXED_COSTS } from './categories.js';
import { eur } from './format.js';

const TAGESGELD = 0.025;

/** @returns {{t:string, m:number, d:string}[]} Hebel mit Einsparung pro Monat (m) */
export function potentials(a) {
  const p = [];
  const c = (k) => a.byCat[k] || 0;

  if (c('Abos & Streaming') > 20) p.push({
    t: 'Abos ausmisten', m: c('Abos & Streaming') * 0.4,
    d: `${a.abos.length} laufende Abos für ${eur(c('Abos & Streaming'), 2)} im Monat: ${a.abos.join(', ')}. Erfahrungsgemäß wird jedes dritte kaum genutzt.`,
  });
  if (c('Restaurants & Lieferdienste') > 80) p.push({
    t: 'Lieferdienste reduzieren', m: c('Restaurants & Lieferdienste') * 0.35,
    d: `Ø ${eur(c('Restaurants & Lieferdienste'))} pro Monat. Zwei Lieferungen pro Woche durch Vorkochen ersetzen.`,
  });
  if (c('Shopping') > 100) p.push({
    t: '48-Stunden-Regel beim Online-Kauf', m: c('Shopping') * 0.25,
    d: `Ø ${eur(c('Shopping'))} Shopping pro Monat. Warenkorb zwei Tage liegen lassen, etwa ein Viertel fällt dann weg.`,
  });
  if (c('Versicherungen') > 40) p.push({
    t: 'Versicherungen vergleichen', m: c('Versicherungen') * 0.15,
    d: 'Kfz-Tarife unterscheiden sich oft um 15 % und mehr. Wechselstichtag 30. November vormerken.',
  });
  const excess = a.bal - 3 * a.cons;
  if (excess > 1000) p.push({
    t: 'Überschuss vom Girokonto aufs Tagesgeld', m: (excess * TAGESGELD) / 12,
    d: `${eur(excess)} liegen über dem Notgroschen von drei Monatsausgaben. Bei rund 2,5 % Tagesgeldzins sind das ${eur(excess * TAGESGELD)} im Jahr.`,
  });
  return p.sort((x, y) => y.m - x.m);
}

const months = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 1 });

/** @returns {[('ok'|'warn'), string][]} höchstens fünf Tipps */
export function tips(a, pots) {
  const t = [];
  const rate = a.inc ? a.save / a.inc : 0;
  const fix = a.inc ? FIXED_COSTS.reduce((s, k) => s + (a.byCat[k] || 0), 0) / a.inc : 0;
  const cover = a.cons ? a.bal / a.cons : 0;

  t.push(rate < 0.2
    ? ['warn', `Für 20 % Sparquote fehlen ${eur(0.2 * a.inc - a.save)} im Monat. Ein Dauerauftrag am Gehaltstag sorgt dafür, dass zuerst gespart und dann ausgegeben wird.`]
    : ['ok', `Starke Sparquote von ${Math.round(rate * 100)} %. Lenke den Überschuss automatisch in den Sparplan, statt ihn auf dem Konto liegen zu lassen.`]);
  t.push(cover < 3
    ? ['warn', `Dein Notgroschen deckt ${months(cover)} Monatsausgaben. Ziel sind 3 bis 6 Monate, also ${eur(3 * a.cons)} bis ${eur(6 * a.cons)}, auf einem Tagesgeldkonto.`]
    : ['ok', `Notgroschen gedeckt: ${months(cover)} Monatsausgaben auf dem Konto. Alles über ${eur(6 * a.cons)} kann investiert werden.`]);
  t.push([fix > 0.5 ? 'warn' : 'ok',
    `Fixkosten (Wohnen, Versicherungen, Abos) machen ${Math.round(fix * 100)} % deines Einkommens aus. ${fix > 0.5 ? 'Über 50 % wird es eng, hier liegt der größte Hebel.' : 'Unter der 50-%-Grenze, gut so.'}`]);
  t.push(a.etf > 0
    ? ['ok', `Dein ETF-Sparplan läuft mit ${eur(a.etf)} im Monat. Erhöhe ihn jedes Jahr um 3 bis 5 %, dann wächst er mit deinem Gehalt mit.`]
    : ['warn', 'Noch kein Sparplan erkannt. Ein breit gestreuter Welt-ETF ab 25 € im Monat ist für die meisten der einfachste Start.']);
  if (pots.length) t.push(['ok', `Größter Einzelhebel: ${pots[0].t.toLowerCase()} mit ${eur(pots[0].m)} pro Monat. Fang dort an, er braucht nur einmal 15 Minuten.`]);
  return t.slice(0, 5);
}
