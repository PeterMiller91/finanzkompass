// Speicherung im Browser (localStorage). Daten verlassen den Rechner nicht.
// Jeder Zugriff ist abgesichert: im privaten Modus kann localStorage fehlen oder werfen.

const KEY = 'finanzkompass.v1';

export function saveState(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ohne Speicher weiterarbeiten */ }
}

export function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    return s && Array.isArray(s.tx) && s.tx.length ? s : null;
  } catch { return null; }
}

export function clearState() {
  try { localStorage.removeItem(KEY); } catch { /* nichts zu tun */ }
}
