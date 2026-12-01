// Oberfläche: verbindet die Module mit der Seite.

import { CATEGORIES } from './categories.js';
import { analyse } from './analysis.js';
import { potentials, tips } from './insights.js';
import { futureValue, SCENARIOS } from './projection.js';
import { parseCSV } from './importer.js';
import { mergeFiles } from './normalize.js';
import { sampleTransactions } from './sample.js';
import { saveState, loadState, clearState, loadEntries, saveEntries } from './storage.js';
import { reconcile } from './entries.js';
import { eur, big, esc } from './format.js';

const $ = (id) => document.getElementById(id);
const DEFAULT_BALANCE = 6800;
const TABLE_LIMIT = 25;

let tx = [];
let imported = []; // Buchungen aus Kontoauszügen, ohne Handy-Einträge
let learned = {};
let real = false; // nur echte Importe werden gespeichert, nie Beispieldaten
let A = null;

const monthName = (m, style) => new Date(m + '-01T00:00').toLocaleDateString('de-DE', { month: style });
const balance = () => +$('bal').value || 0;

function info(msg) { $('info').textContent = msg; $('info').hidden = !msg; }
function showError(msg) { $('err').textContent = msg; $('err').hidden = !msg; }

function persist() {
  if (!real) return;
  saveState({ tx: imported, learned, bal: $('bal').value, src: $('src').textContent });
}

function load(list, label, isReal) {
  real = !!isReal;
  imported = list.map(({ d, amt, text }) => ({ d, amt, text }));
  $('src').textContent = label;
  $('rate').dataset.init = '';
  rebuild();
  persist();
}

/** Kontoauszug + Handy-Einträge (Bons, Barausgaben, Abhebungen) zusammenführen und neu zeichnen. */
function rebuild() {
  tx = reconcile(imported, loadEntries(), learned).tx.sort((a, b) => b.d.localeCompare(a.d));
  render();
}

const kindLabel = (t) => (t.kind === 'abhebung' ? 'Abhebung (Handy)' : t.kind ? (t.src === 'bon' ? 'Bon' : 'Handy') + (t.pay === 'bar' ? ', bar' : '') : '');

function render() {
  const a = (A = analyse(tx, balance()));
  const pots = potentials(a);
  const potSum = pots.reduce((s, p) => s + p.m, 0);
  A.potSum = potSum;
  const rate = a.inc ? a.save / a.inc : 0;
  const rate2 = a.inc ? (a.save + potSum) / a.inc : 0;

  $('finding').innerHTML = `Du legst <b>${Math.round(rate * 100)} %</b> deines Einkommens zurück. Mit ${pots.length} Hebeln wären es <b>${Math.round(rate2 * 100)} %</b>, das sind ${esc(eur(potSum))} mehr im Monat.`;
  $('kpis').innerHTML = [
    ['Ø Einnahmen', eur(a.inc), `${a.n} Monate ausgewertet`],
    ['Ø Ausgaben', eur(a.cons), 'ohne Sparplan'],
    ['Ø Sparleistung', eur(a.save), `davon ${eur(a.etf)} ETF-Sparplan`],
    ['Sparquote', Math.round(rate * 100) + ' %', 'Richtwert 20 %'],
    ['Potenzial', eur(potSum), 'pro Monat zusätzlich'],
  ].map((k) => `<div class="kpi"><span>${k[0]}</span><strong>${esc(k[1])}</strong><em>${esc(k[2])}</em></div>`).join('');

  if (!$('rate').dataset.init) {
    $('rate').value = Math.max(0, Math.round(a.save / 25) * 25);
    $('rate').dataset.init = '1';
  }

  // Ausgaben nach Kategorie
  const cats = Object.entries(a.byCat).sort((x, y) => y[1] - x[1]);
  const max = cats[0] ? cats[0][1] : 1;
  $('cats').innerHTML = cats.map(([c, v], i) =>
    `<div class="cat"><span>${esc(c)}</span><div class="bar${i === 0 ? ' hi' : ''}" style="width:${(v / max) * 100}%"></div><span>${esc(eur(v))}</span></div>`).join('');

  // Monatsverlauf
  const pm = Math.max(...a.per.map((p) => Math.max(p.inc, p.out)), 1);
  $('months').innerHTML = a.per.map((p) =>
    `<div class="mon" title="${esc(p.m)}"><div style="height:${(p.inc / pm) * 100}%;background:var(--sky)"></div><div style="height:${(p.out / pm) * 100}%;background:var(--pink)"></div></div>`).join('');
  $('mlab').innerHTML = a.per.map((p) => `<span>${esc(monthName(p.m, 'short'))}</span>`).join('');
  const best = a.per.reduce((b, p) => (p.inc - p.out > b.inc - b.out ? p : b), a.per[0]);
  $('monTitle').textContent = best ? `Bester Monat: ${monthName(best.m, 'long')} mit ${eur(best.inc - best.out)} Überschuss` : 'Monat für Monat';

  // Potenziale & Tipps
  const in20 = (m) => futureValue(0, m, 0.07, 20);
  $('pots').innerHTML = pots.length
    ? pots.map((p) => `<div class="pot"><h3>${esc(p.t)}</h3><div class="val"><strong>+${esc(eur(p.m))}</strong><span>pro Monat · ${esc(big(in20(p.m)))} in 20 J.</span></div><p>${esc(p.d)}</p></div>`).join('')
      + `<div class="total"><span>Alle Hebel zusammen</span><strong>${esc(eur(potSum))} / Monat · ${esc(big(in20(potSum)))} in 20 J.</strong></div>`
    : '<p class="sub">Keine offensichtlichen Potenziale gefunden.</p>';
  $('tips').innerHTML = tips(a, pots).map((t) => `<li class="${t[0]}">${esc(t[1])}</li>`).join('');
  $('potAdd').textContent = `+${eur(potSum)}`;

  // Laufende Verträge
  const perYear = a.rec.reduce((s, r) => s + r.y, 0);
  $('recTitle').textContent = a.rec.length ? `${a.rec.length} laufende Verträge binden ${eur(perYear)} im Jahr` : 'Laufende Verträge';
  $('rec').innerHTML = a.rec.length
    ? a.rec.map((r) => `<tr><td data-l="Empfänger">${esc(r.name)}</td><td data-l="Kategorie">${esc(r.cat)}</td><td data-l="pro Monat" class="num">${esc(eur(r.m, 2))}</td><td data-l="pro Jahr" class="num">${esc(eur(r.y))}</td></tr>`).join('')
    : '<tr><td colspan="4">Für die Vertragserkennung braucht das Tool Umsätze aus mindestens drei Monaten.</td></tr>';

  const fc = $('fcat');
  const cur = fc.value;
  fc.innerHTML = '<option value="">Alle Kategorien</option>' + CATEGORIES.map((c) => `<option${c === cur ? ' selected' : ''}>${esc(c)}</option>`).join('');
  renderTable();
  renderProjection();
}

function renderTable() {
  const q = $('q').value.toLowerCase();
  const fc = $('fcat').value;
  const list = tx.filter((t) => (!fc || t.cat === fc) && (!q || t.text.toLowerCase().includes(q)));
  $('rows').innerHTML = list.slice(0, TABLE_LIMIT).map((t) =>
    `<tr><td data-l="Datum" class="num" style="text-align:left">${esc(t.d.split('-').reverse().join('.'))}</td><td data-l="Beschreibung">${esc(t.text)}${t.note ? ` <span class="note">· ${esc(t.note)}</span>` : ''}${t.kind ? ` <span class="note">· ${esc(kindLabel(t))}</span>` : ''}</td><td data-l="Kategorie"><select data-i="${tx.indexOf(t)}" aria-label="Kategorie">${CATEGORIES.map((c) => `<option${c === t.cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></td><td data-l="Betrag" class="num${t.amt > 0 ? ' pos' : ''}">${esc(eur(t.amt, 2))}</td></tr>`).join('');
  $('count').textContent = `${list.length} Buchungen${list.length > TABLE_LIMIT ? `, die neuesten ${TABLE_LIMIT} angezeigt (Suche oder Filter für mehr)` : ''}.`;
}

function renderProjection() {
  if (!A) return;
  const bal = balance();
  const s = +$('rate').value + ($('usePot').checked ? A.potSum : 0);
  const p = +$('ret').value / 100;
  const y = +$('yrs').value;
  $('balV').textContent = eur(bal);
  $('rateV').textContent = eur(s);
  $('retV').textContent = p.toLocaleString('de-DE', { style: 'percent', maximumFractionDigits: 1 });
  $('yrsV').textContent = y + ' Jahre';

  const S = SCENARIOS.map((x) => ({ ...x, rate: x.rate ?? p }));
  $('results').innerHTML = S.map((x) => `<div class="res"><span><i style="background:${x.color}"></i>${esc(x.name)}</span><strong>${esc(big(futureValue(bal, s, x.rate, y)))}</strong></div>`).join('')
    + `<div class="res" style="color:var(--mute)"><span>davon eingezahlt</span><strong>${esc(big(bal + s * 12 * y))}</strong></div>`;
  const top = futureValue(bal, s, p, y);
  $('projTitle').textContent = `In ${y} Jahren: ${big(top)} mit ETF-Sparplan, ${big(top - futureValue(bal, s, 0, y))} davon Zinseszins`;

  const svg = $('chart');
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W) return;
  const L = W < 520 ? 52 : 68, R = W < 520 ? 12 : 20, T = 16, B = 30;
  const iw = W - L - R, ih = H - T - B;
  const mag = Math.pow(10, Math.floor(Math.log10(top / 4 || 1)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => top / k <= 5) || mag * 10;
  const ymax = Math.ceil(top / step) * step || 1;
  const X = (t) => L + (t / y) * iw;
  const Y = (v) => T + ih - (v / ymax) * ih;
  const fmt = (v) => (v >= 1e6 ? (v / 1e6).toLocaleString('de-DE') + ' Mio.' : v >= 1000 ? (v / 1000).toLocaleString('de-DE') + ' Tsd.' : String(v));

  let g = '';
  for (let v = 0; v <= ymax + 1; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  const xs = y <= 10 ? 1 : y <= 20 ? (W < 520 ? 5 : 2) : 5;
  for (let t = 0; t <= y; t += xs) g += `<text x="${X(t)}" y="${H - 8}" text-anchor="middle">${t === 0 ? 'heute' : '+' + t + ' J.'}</text>`;
  for (const x of S.slice().reverse()) {
    const pts = [];
    for (let i = 0; i <= y * 4; i++) pts.push([X(i / 4), Y(futureValue(bal, s, x.rate, i / 4))]);
    const d = pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
    if (x.area) g += `<path d="${d}L${X(y)} ${Y(0)}L${L} ${Y(0)}Z" fill="var(--pink)" opacity=".18"/>`;
    g += `<path d="${d}" fill="none" stroke="${x.color}" stroke-width="${x.area ? 3 : 2}"${x.dash ? ' stroke-dasharray="5 5"' : ''}/>`;
  }
  g += `<circle cx="${X(y)}" cy="${Y(top)}" r="5" fill="var(--pink)"/><text x="${X(y) - 10}" y="${Y(top) + 22}" text-anchor="end" style="fill:#fff;font-size:15px;font-weight:600">${esc(big(top))}</text>`;
  svg.innerHTML = g;
}

// Dateien lesen: zuerst UTF-8, bei kaputten Umlauten erneut als Windows-1252 (ältere Sparkassen-Exporte).
const readText = (f) => new Promise((resolve) => {
  const r = new FileReader();
  r.onload = () => {
    const t = String(r.result);
    if (!t.includes('\uFFFD')) return resolve(t);
    const r2 = new FileReader();
    r2.onload = () => resolve(String(r2.result));
    r2.readAsText(f, 'windows-1252');
  };
  r.readAsText(f, 'utf-8');
});

async function readFiles(files) {
  try {
    const lists = [];
    let saldo = null;
    for (const f of files) {
      const parsed = parseCSV(await readText(f));
      lists.push(parsed.list);
      if (parsed.saldo !== null) saldo = (saldo || 0) + parsed.saldo;
    }
    const all = mergeFiles(lists);
    if (saldo !== null) $('bal').value = Math.round(saldo);
    load(all, files.length > 1 ? `${files.length} Dateien` : files[0].name, true);
    showError('');
    info(`${all.length} ${all.length === 1 ? 'Buchung' : 'Buchungen'} importiert${saldo !== null ? ', Kontostand aus der Datei übernommen' : ''}.`);
  } catch (e) {
    showError(e.message);
  }
}

// Ereignisse
const ro = new ResizeObserver(renderProjection);
ro.observe($('fig'));
['rate', 'ret', 'yrs', 'usePot'].forEach((id) => $(id).addEventListener('input', renderProjection));
$('bal').addEventListener('input', () => { render(); persist(); });
// Einträge vom Handy-Tab übernehmen
window.addEventListener('storage', rebuild);
$('q').addEventListener('input', renderTable);
$('fcat').addEventListener('change', renderTable);
$('rows').addEventListener('change', (e) => {
  const i = e.target.dataset.i;
  if (i == null) return;
  const t = tx[+i];
  const cat = e.target.value;
  const entryId = t.kind ? t.id : t.matched;
  if (entryId) {
    const list = loadEntries();
    const entry = list.find((x) => x.id === entryId);
    if (entry) { entry.cat = cat; saveEntries(list); }
  }
  if (!t.kind) learned[t.text] = cat;
  rebuild();
  persist();
});
$('file').addEventListener('change', (e) => {
  if (e.target.files.length) readFiles([...e.target.files]);
  e.target.value = '';
});
$('demo').addEventListener('click', () => { learned = {}; load(sampleTransactions(), 'Beispieldaten'); info(''); });
$('clear').addEventListener('click', (e) => {
  const b = e.currentTarget;
  if (!b.dataset.arm) {
    b.dataset.arm = '1';
    b.textContent = 'Wirklich löschen?';
    setTimeout(() => { b.dataset.arm = ''; b.textContent = 'Gespeicherte Daten löschen'; }, 4000);
    return;
  }
  b.dataset.arm = '';
  b.textContent = 'Gespeicherte Daten löschen';
  clearState();
  learned = {};
  $('bal').value = DEFAULT_BALANCE;
  load(sampleTransactions(), 'Beispieldaten');
  info('Gespeicherte Daten gelöscht.');
});
const dz = $('drop');
document.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) dz.classList.remove('over'); });
document.addEventListener('drop', (e) => {
  e.preventDefault();
  dz.classList.remove('over');
  if (e.dataTransfer.files.length) readFiles([...e.dataTransfer.files]);
});

// Start: gespeicherte Daten oder Beispieldaten
const saved = loadState();
if (saved) {
  learned = saved.learned || {};
  $('bal').value = saved.bal;
  load(saved.tx, saved.src, true);
  info('Deine zuletzt importierten Daten wurden aus diesem Browser geladen.');
} else {
  load(sampleTransactions(), 'Beispieldaten');
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
