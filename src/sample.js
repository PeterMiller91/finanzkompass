// Beispieldaten: sechs Monate eines fiktiven Girokontos, deterministisch erzeugt.

export function sampleTransactions() {
  let s = 7;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const B = (a, b) => a + R() * (b - a);
  const P = (a) => a[Math.floor(R() * a.length)];
  const day = () => 1 + Math.floor(R() * 28);
  const out = [];

  for (let m = 6; m <= 11; m++) {
    const add = (d, text, amt) => out.push({
      d: `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      text,
      amt: Math.round(amt * 100) / 100,
    });
    add(1, 'ARBEITGEBER GMBH Gehalt', 3450);
    add(3, 'Hausverwaltung Müller Miete', -1050);
    add(5, 'Stadtwerke Strom Abschlag', -85);
    add(5, 'Telekom Internet', -44.95);
    add(6, 'Netflix', -17.99);
    add(6, 'Spotify', -11.99);
    add(7, 'Disney Plus', -9.99);
    add(7, 'McFit Fitness', -29.9);
    add(8, 'Amazon Prime', -8.99);
    add(8, 'Apple iCloud', -2.99);
    add(9, 'DAZN', -44.99);
    add(10, 'Allianz Haftpflicht Versicherung', -6.5);
    add(10, 'HUK Coburg KFZ Versicherung', -62);
    add(15, 'Trade Republic Sparplan ETF', -200);
    add(2, 'Deutschlandticket DB', -58);
    for (let i = 0; i < 9; i++) add(day(), P(['REWE', 'EDEKA', 'ALDI SÜD', 'LIDL']), -B(18, 85));
    for (let i = 0, k = 5 + Math.floor(R() * 4); i < k; i++) add(day(), P(['Lieferando', 'Restaurant Bella Italia', 'Café Central', 'Burger King', 'Wolt']), -B(12, 48));
    for (let i = 0; i < 2; i++) add(day(), P(['ARAL Tankstelle', 'Shell']), -B(55, 78));
    for (let i = 0, k = 2 + Math.floor(R() * 3); i < k; i++) add(day(), P(['Amazon Marketplace', 'Zalando', 'IKEA', 'MediaMarkt']), -B(20, 130));
    for (let i = 0; i < 2; i++) add(day(), P(['dm Drogerie', 'Rossmann']), -B(10, 35));
    add(day(), 'Geldautomat Bargeld', -P([50, 100]));
    if (m === 8) add(19, 'Kleinanzeigen Verkauf Fahrrad', 120);
    if (m === 10) add(22, 'Finanzamt Steuererstattung', 640);
  }
  return out;
}
