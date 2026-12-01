// Normalisierung: Beträge, Datumsangaben und Duplikate vereinheitlichen.

/** "1.234,56" / "-25,40 €" / "-59.95" → Zahl. Gibt NaN zurück, wenn nichts erkennbar ist. */
export function parseAmount(raw) {
  let s = String(raw ?? '').replace(/[€\s]|EUR/g, '');
  if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) return parseFloat(s.replace(/\./g, '')); // "2.000" = zweitausend
  s = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  return parseFloat(s);
}

/** "01.11.26" / "01.11.2026" / "2026-11-01" → "2026-11-01", sonst null. */
export function parseDate(raw) {
  const s = String(raw ?? '').trim();
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? '20' + m[3] : m[3];
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : null;
}

/**
 * Führt Buchungen aus mehreren Dateien zusammen. Gleiche Buchungen (Datum, Betrag, Text)
 * aus verschiedenen Dateien werden nur einmal übernommen; innerhalb einer Datei bleiben
 * echte Wiederholungen (zwei gleiche Kaffees am selben Tag) erhalten.
 */
export function mergeFiles(lists) {
  const owner = new Map();
  const out = [];
  lists.forEach((list, fi) => {
    for (const t of list) {
      const key = `${t.d}|${t.amt}|${t.text}`;
      if (owner.has(key) && owner.get(key) !== fi) continue;
      owner.set(key, fi);
      out.push(t);
    }
  });
  return out;
}
