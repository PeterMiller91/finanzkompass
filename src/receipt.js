// Bon auslesen: aus dem OCR-Text Geschäft, Gesamtbetrag, Datum und Zahlungsart erkennen.
// Rein textbasiert und damit testbar; die Texterkennung selbst steckt in ocr.js.

const CHAINS = [
  ['REWE', /\brewe\b/i], ['EDEKA', /edeka/i], ['ALDI', /\baldi\b/i], ['LIDL', /\blidl\b/i],
  ['PENNY', /\bpenny\b/i], ['Netto Marken-Discount', /netto marken|netto city|netto-online/i],
  ['Kaufland', /kaufland/i], ['dm Drogerie', /\bdm[\s-]*(drogerie|markt)|dm\.de/i], ['Rossmann', /rossmann/i],
  ['ARAL', /\baral\b/i], ['Shell', /\bshell\b/i], ['IKEA', /\bikea\b/i], ['McDonald’s', /mc\s?donald/i],
  ['Apotheke', /apotheke/i], ['Bäckerei', /b(ä|ae)ckerei/i], ['Tegut', /tegut/i], ['Globus', /\bglobus\b/i],
];

const AMOUNT = /(-?\d{1,4})\s?[,.]\s?(\d{2})(?!\d)/g;
const TOTAL = /(zu\s*zahlen|summe|gesamt|total|endbetrag|zahlbetrag|betrag\s*eur)/i;
const NOT_TOTAL = /(zwischen|netto|mwst|ust\b|steuer|gegeben|r(ü|ue)ckgeld|zur(ü|ue)ck)/i;
const NOT_STORE = /(str\.|stra(ß|ss)e|tel\b|telefon|www|http|\d{5}|uid|steuer|filiale|kasse|bon\b|beleg)/i;

const amountsIn = (line) => [...line.matchAll(AMOUNT)].map((m) => parseFloat(`${m[1]}.${m[2]}`));

function findDate(text) {
  for (const m of text.matchAll(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/g)) {
    const d = +m[1], mo = +m[2];
    if (d < 1 || d > 31 || mo < 1 || mo > 12) continue;
    const y = m[3].length === 2 ? '20' + m[3] : m[3];
    if (+y < 2000 || +y > 2100) continue;
    return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return null;
}

function findStore(text, lines) {
  for (const [name, re] of CHAINS) if (re.test(text)) return name;
  const line = lines.slice(0, 6).find((l) => (l.match(/[a-zäöüß]/gi) || []).length >= 3 && !NOT_STORE.test(l));
  if (!line) return null;
  const clean = line.replace(/[^\wäöüÄÖÜß&' .-]/g, '').trim().slice(0, 32);
  return clean.length >= 3 ? clean : null;
}

/** @returns {{store: string|null, total: number|null, date: string|null, pay: 'bar'|'karte'|null}} */
export function parseReceipt(raw) {
  // Häufige OCR-Verwechslung: "O" statt "0" innerhalb von Zahlen.
  const text = String(raw || '').replace(/(\d)[Oo]/g, '$10').replace(/[Oo](?=\d)/g, '0');
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let total = null;
  for (const l of lines) {
    if (!TOTAL.test(l) || NOT_TOTAL.test(l)) continue;
    const a = amountsIn(l);
    if (a.length) { total = Math.abs(a[a.length - 1]); break; }
  }
  if (total === null) {
    const all = lines.filter((l) => !NOT_TOTAL.test(l) && !/%/.test(l)).flatMap(amountsIn).filter((v) => v > 0 && v < 5000);
    total = all.length ? Math.max(...all) : null;
  }

  let pay = null;
  if (/girocard|ec[\s-]?karte|ec-cash|kartenzahlung|visa|mastercard|maestro|kontaktlos|apple pay|google pay/i.test(text)) pay = 'karte';
  else if (/\bbar\b|gegeben|r(ü|ue)ckgeld/i.test(text)) pay = 'bar';

  return { store: findStore(text, lines), total, date: findDate(text), pay };
}
