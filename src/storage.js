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

// Handy-Einträge (Bons, Barausgaben, Abhebungen) und Einstellungen liegen getrennt vom Import,
// damit ein neuer Kontoauszug sie nicht überschreibt.
const ENTRIES = 'finanzkompass.eintraege.v1';
const SETTINGS = 'finanzkompass.einstellungen.v1';

const readJSON = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
};
const writeJSON = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
};

export const loadEntries = () => { const v = readJSON(ENTRIES, []); return Array.isArray(v) ? v : []; };
export const saveEntries = (list) => writeJSON(ENTRIES, list);
export const loadSettings = () => readJSON(SETTINGS, {});
export const saveSettings = (s) => writeJSON(SETTINGS, s);
