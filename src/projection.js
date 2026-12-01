// Hochrechnung: Endwert bei monatlicher Sparrate mit Zinseszins.

/**
 * @param start Startkapital in €
 * @param monthly Sparrate pro Monat in €
 * @param rate Jahresrendite, z. B. 0.07
 * @param years Laufzeit in Jahren (darf gebrochen sein)
 */
export function futureValue(start, monthly, rate, years) {
  const r = Math.pow(1 + rate, 1 / 12) - 1;
  const n = years * 12;
  if (r === 0) return start + monthly * n;
  const g = Math.pow(1 + r, n);
  return start * g + (monthly * (g - 1)) / r;
}

export const SCENARIOS = [
  { name: 'ETF-Sparplan', rate: null, color: 'var(--pink)', area: true },
  { name: 'Tagesgeld 2,5 %', rate: 0.025, color: 'var(--sky)' },
  { name: 'Girokonto 0 %', rate: 0, color: '#fff', dash: true },
];
