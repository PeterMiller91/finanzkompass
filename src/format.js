// Formatierung für Anzeige: Euro-Beträge und HTML-Escaping.

export const eur = (v, digits = 0) =>
  v.toLocaleString('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });

/** Große Beträge: auf 100 € gerundet, ab 1 Mio. in "Mio. €". */
export const big = (v) =>
  Math.abs(v) >= 1e6
    ? (v / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' Mio. €'
    : eur(Math.round(v / 100) * 100);

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
