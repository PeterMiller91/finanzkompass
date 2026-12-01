// Import: CSV-Kontoauszüge deutscher Banken einlesen.
// Formate mit Testdatei in tests/fixtures: Sparkasse (CSV-CAMT), ING, DKB, N26, Volksbank (Soll/Haben).

import { parseAmount, parseDate } from './normalize.js';

const TEXT_COL = /zweck|beschreibung|empf|auftraggeber|beg(ue|ü)nstigt|zahlungspflicht|partner name|payment reference|payee|description|^name/;
const NOT_TEXT = /iban|bic|account|konto/;
const PURPOSE = /zweck|reference|beschreibung|description/;

function splitter(delim) {
  return (line) => {
    const out = [];
    let cur = '';
    let quoted = false;
    for (const ch of line) {
      if (ch === '"') { quoted = !quoted; continue; }
      if (ch === delim && !quoted) { out.push(cur); cur = ''; continue; }
      cur += ch;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  };
}

/**
 * Liest einen Kontoauszug als Text.
 * @returns {{list: {d:string, amt:number, text:string}[], saldo: number|null}}
 */
export function parseCSV(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const hi = lines.findIndex((l) => /betrag|amount|\bumsatz\b/i.test(l) && /buchung|datum|date|valuta/i.test(l));
  if (hi < 0) throw new Error('Keine Kopfzeile mit Datum und Betrag gefunden. Ist das ein Kontoauszug im CSV-Format?');

  const delim = [';', ',', '\t']
    .map((d) => [d, lines[hi].split(d).length])
    .sort((a, b) => b[1] - a[1])[0][0];
  const split = splitter(delim);
  const head = split(lines[hi]).map((x) => x.toLowerCase());
  const col = (re) => head.findIndex((x) => re.test(x));
  const first = (...idx) => idx.find((i) => i >= 0) ?? -1;

  const dateCol = first(col(/^(buchung|buchungstag|buchungsdatum|booking date|datum|date)\b/), col(/tag$|datum|date|valuta/));
  const amtCol = first(col(/^(betrag|amount|umsatz)\b/), col(/betrag|amount/)); // \b: "Umsatztyp" (DKB) ist kein Betrag
  const saldoCol = col(/^(saldo|kontostand)/);
  const sollHabenCol = col(/soll\/haben|^s\/h$/);
  // Empfänger zuerst, Verwendungszweck danach: so bleibt der Anfang des Texts über Monate stabil.
  const textCols = head
    .map((x, i) => (TEXT_COL.test(x) && !NOT_TEXT.test(x) ? i : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => (PURPOSE.test(head[a]) ? 1 : 0) - (PURPOSE.test(head[b]) ? 1 : 0));
  if (dateCol < 0 || amtCol < 0) throw new Error('Datum oder Betrag nicht erkannt.');

  const list = [];
  let saldo = null;
  let saldoDate = '';
  for (const line of lines.slice(hi + 1)) {
    const c = split(line);
    const d = parseDate(c[dateCol]);
    let amt = parseAmount(c[amtCol]);
    if (!d || Number.isNaN(amt)) continue;
    if (sollHabenCol >= 0 && /^s/i.test(c[sollHabenCol] || '')) amt = -Math.abs(amt);
    if (saldoCol >= 0 && !Number.isNaN(parseAmount(c[saldoCol])) && d >= saldoDate) {
      saldo = parseAmount(c[saldoCol]);
      saldoDate = d;
    }
    list.push({ d, amt, text: textCols.map((i) => c[i]).filter(Boolean).join(' · ') || 'Ohne Text' });
  }

  // DKB & Co. schreiben den Kontostand in die Kopfzeilen vor der Tabelle.
  if (saldo === null) {
    for (const line of lines.slice(0, hi)) {
      if (!/kontostand|saldo/i.test(line)) continue;
      const m = line.match(/-?[\d.]+,\d{2}/);
      if (m) saldo = parseAmount(m[0]);
    }
  }
  if (!list.length) throw new Error('Keine gültigen Buchungen gefunden.');
  return { list, saldo };
}
