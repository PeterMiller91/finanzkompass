// Kategorisierung: Stichwort-Regeln plus gelernte Korrekturen des Nutzers.

export const CATEGORIES = [
  'Wohnen & Energie', 'Lebensmittel', 'Restaurants & Lieferdienste', 'Abos & Streaming',
  'Versicherungen', 'Mobilität', 'Shopping', 'Gesundheit & Drogerie', 'Sparen & Investieren',
  'Bargeld & Sonstiges', 'Gehalt', 'Sonstige Einnahmen',
];

export const SAVING = 'Sparen & Investieren';
export const FIXED_COSTS = ['Wohnen & Energie', 'Versicherungen', 'Abos & Streaming'];

// Reihenfolge zählt: die erste passende Regel gewinnt ("Amazon Prime" ist ein Abo, kein Shopping).
export const RULES = [
  [SAVING, /\b(sparplan|etf|depot|trade republic|scalable|wertpapier|umbuchung|übertrag|tagesgeld|sparkonto)/i],
  ['Abos & Streaming', /\b(netflix|spotify|disney|amazon prime|prime video|icloud|apple\.com|youtube|dazn|mcfit|fitness|sky deutschland)/i],
  ['Wohnen & Energie', /\b(miete|hausverwaltung|nebenkosten|stadtwerke|strom|gas|telekom|vodafone|o2|internet|rundfunk)/i],
  ['Lebensmittel', /\b(rewe|edeka|aldi|lidl|penny|netto|kaufland|bäcker)/i],
  ['Restaurants & Lieferdienste', /\b(lieferando|wolt|restaurant|café|cafe|mcdonald|burger|pizza|bar )/i],
  ['Versicherungen', /\b(versicherung|allianz|huk|haftpflicht|ergo|axa)/i],
  ['Mobilität', /\b(aral|shell|esso|tankstelle|deutschlandticket|db|deutsche bahn|bvg|mvg|uber|parken)/i],
  ['Shopping', /\b(amazon|zalando|otto|ikea|mediamarkt|saturn|h&m)/i],
  ['Gesundheit & Drogerie', /\b(dm|rossmann|apotheke|arzt)/i],
];

/** @param learned Map Buchungstext → Kategorie aus manuellen Korrekturen */
export function categorize(t, learned = {}) {
  if (learned[t.text]) return learned[t.text];
  if (t.amt > 0) return /gehalt|lohn|bezüge|arbeitgeber/i.test(t.text) ? 'Gehalt' : 'Sonstige Einnahmen';
  for (const [cat, re] of RULES) if (re.test(t.text)) return cat;
  return 'Bargeld & Sonstiges';
}
