// Handy-Ansicht: Monatsbudget im Blick, Bons scannen, Ausgaben und Bargeld-Abhebungen erfassen.

import { CATEGORIES, categorize } from './categories.js';
import { analyse } from './analysis.js';
import { reconcile, isWithdrawal, makeEntry, CASH } from './entries.js';
import { parseReceipt } from './receipt.js';
import { recognize } from './ocr.js';
import { parseAmount } from './normalize.js';
import { loadState, loadEntries, saveEntries, loadSettings, saveSettings } from './storage.js';
import { eur, esc } from './format.js';

const $ = (id) => document.getElementById(id);
const PICK = CATEGORIES.filter((c) => !['Gehalt', 'Sonstige Einnahmen', 'Sparen & Investieren'].includes(c));
const LIST_LIMIT = 15;

let entries = loadEntries();
let settings = loadSettings();
let imported = loadState();
let learned = imported?.learned || {};
let mode = 'ausgabe';
let fromScan = false;
let catTouched = false;
let lastDeleted = null;
let toastTimer = null;

const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const shortDate = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const combined = () => reconcile(imported ? imported.tx : [], entries, learned);

/** Gespeichertes Budget, sonst Ø Ausgaben aus importierten Kontoauszügen, sonst keins. */
function budget() {
  if (settings.budget > 0) return settings.budget;
  if (!imported) return null;
  const a = analyse(reconcile(imported.tx, [], learned).tx, 0);
  return a.cons > 0 ? Math.round(a.cons / 10) * 10 : null;
}

function render() {
  const t0 = today();
  const month = t0.slice(0, 7);
  const { tx, matched } = combined();
  const mtx = tx.filter((t) => t.d.startsWith(month));
  const a = analyse(mtx, 0);
  const spent = a.cons;
  const b = budget();
  const daysInMonth = new Date(+month.slice(0, 4), +month.slice(5, 7), 0).getDate();
  const day = +t0.slice(8, 10);

  $('month').textContent = new Date(month + '-01T00:00').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

  // Budget
  $('budgetView').hidden = !b;
  if (!b) {
    $('budgetForm').hidden = false;
    $('budgetHint').textContent = 'Wie viel willst du pro Monat ausgeben, ohne Sparplan? Wenn du am PC Kontoauszüge importierst, schlägt die App einen Wert vor.';
  } else {
    const left = b - spent;
    const daysLeft = daysInMonth - day + 1;
    const plan = (b * day) / daysInMonth;
    $('left').textContent = left >= 0 ? eur(left) : '−' + eur(-left);
    $('left').classList.toggle('over', left < 0);
    $('leftLabel').textContent = left >= 0 ? 'noch frei diesen Monat' : 'über dem Monatsbudget';
    $('fill').style.width = Math.min(spent / b, 1) * 100 + '%';
    $('fill').classList.toggle('over', spent > b);
    $('today').style.left = `calc(${(day / daysInMonth) * 100}% - 1px)`;
    $('pace').textContent = `${eur(spent)} von ${eur(b)} ausgegeben · ${left > 0 ? `${eur(left / daysLeft)} pro Tag bis Monatsende` : 'Budget aufgebraucht'}`;
    $('plan').textContent = spent <= plan ? `${eur(plan - spent)} unter Plan für heute` : `${eur(spent - plan)} über Plan für heute`;
    $('plan').classList.toggle('over', spent > plan);
    $('budgetIn').value = b.toLocaleString('de-DE');
  }

  // Portemonnaie: noch nicht zugeordnete Abhebungen minus bar bezahlte Ausgaben
  const withdrawn = -mtx.filter((t) => t.amt < 0 && t.cat === CASH && isWithdrawal(t)).reduce((s, t) => s + t.amt, 0);
  const paidCash = -mtx.filter((t) => t.kind === 'ausgabe' && t.pay === 'bar').reduce((s, t) => s + t.amt, 0);
  $('wallet').hidden = withdrawn <= 0;
  if (withdrawn > 0) {
    $('wallet').innerHTML = `Im Portemonnaie etwa <b>${esc(eur(Math.max(withdrawn - paidCash, 0), 2))}</b>. ${esc(eur(withdrawn, 2))} ohne festen Zweck abgehoben, ${esc(eur(paidCash, 2))} davon bar ausgegeben.`;
  }

  // Kategorien
  const cats = Object.entries(a.byCat).sort((x, y) => y[1] - x[1]).slice(0, 6);
  const max = cats[0] ? cats[0][1] : 1;
  $('cats').innerHTML = cats.length
    ? cats.map(([c, v]) => `<div class="cat"><span>${esc(c)}</span><div class="b" style="width:${(v / max) * 100}%"></div><span>${esc(eur(v))}</span></div>`).join('')
    : '<p class="empty">Diesen Monat noch nichts erfasst. Scanne deinen ersten Bon.</p>';

  // Liste
  const recent = [...entries].sort((x, y) => y.d.localeCompare(x.d) || y.created - x.created).slice(0, LIST_LIMIT);
  $('list').innerHTML = recent.length
    ? recent.map((e) => {
      const kind = e.kind === 'abhebung' ? 'Abhebung' : e.src === 'bon' ? `Bon · ${e.pay === 'bar' ? 'bar' : 'Karte'}` : e.pay === 'bar' ? 'bar' : 'Karte';
      return `<li><div><strong>${esc(e.kind === 'abhebung' ? e.zweck : e.text)}</strong><span>${esc(e.cat)} · ${esc(shortDate(e.d))} · ${esc(kind)}${matched.has(e.id) ? ' · <span class="tag">im Kontoauszug gefunden</span>' : ''}</span></div><b>${esc(eur(-e.amt, 2))}</b><button type="button" data-del="${esc(e.id)}" aria-label="Eintrag löschen">Löschen</button></li>`;
    }).join('')
    : '<li><p class="empty">Noch keine Einträge. Bons, Barausgaben und Abhebungen landen hier und im Dashboard.</p></li>';
}

// ---------- Erfassen ----------

function chips(selected) {
  $('chips').innerHTML = PICK.map((c) =>
    `<label><input type="radio" name="cat" value="${esc(c)}"${c === selected ? ' checked' : ''}>${esc(mode === 'abhebung' && c === CASH ? 'Noch offen' : c)}</label>`).join('');
}

function setMode(m) {
  mode = m;
  $('m-ausgabe').setAttribute('aria-selected', m === 'ausgabe');
  $('m-abhebung').setAttribute('aria-selected', m === 'abhebung');
  $('payField').hidden = m === 'abhebung';
  $('textLabel').textContent = m === 'abhebung' ? 'Zweck' : 'Geschäft oder Notiz';
  $('f-text').placeholder = m === 'abhebung' ? 'z. B. Wochenmarkt, Friseur, Flohmarkt' : 'z. B. Bäckerei';
  $('catLegend').textContent = m === 'abhebung' ? 'Wofür? Kategorie, falls schon klar' : 'Kategorie';
  catTouched = false;
  chips(m === 'abhebung' ? CASH : null);
}

function openSheet(m) {
  fromScan = false;
  $('sheet').reset();
  $('scanBox').hidden = true;
  $('formErr').hidden = true;
  $('f-date').value = today();
  setMode(m);
  $('scrim').hidden = false;
  $('sheet').hidden = false;
  $('sheet').scrollTop = 0;
}

function closeSheet() {
  $('sheet').hidden = true;
  $('scrim').hidden = true;
  const src = $('preview').src;
  if (src.startsWith('blob:')) URL.revokeObjectURL(src);
  $('preview').removeAttribute('src');
}

function formError(msg) { $('formErr').textContent = msg; $('formErr').hidden = false; }

function setScan(msg, progress) {
  $('scanStatus').textContent = msg;
  $('scanFill').style.width = progress == null ? '0' : Math.round(progress * 100) + '%';
}

async function scan(file) {
  openSheet('ausgabe');
  fromScan = true;
  $('scanBox').hidden = false;
  $('preview').src = URL.createObjectURL(file);
  $('ocrText').textContent = '';
  setScan('Bon wird gelesen …', 0);
  try {
    const text = await recognize(file, (p) => setScan(`Bon wird gelesen … ${Math.round(p * 100)} %`, p));
    if ($('sheet').hidden) return;
    $('ocrText').textContent = text;
    const r = parseReceipt(text);
    if (r.total) $('f-amt').value = r.total.toLocaleString('de-DE', { minimumFractionDigits: 2 });
    if (r.store) $('f-text').value = r.store;
    if (r.date) $('f-date').value = r.date;
    if (r.pay) $('sheet').querySelector(`input[name=pay][value=${r.pay}]`).checked = true;
    if (r.store) chips(categorize({ text: r.store, amt: -1 }, learned));
    setScan(r.total
      ? `Erkannt: ${r.store || 'Bon'} über ${eur(r.total, 2)}. Bitte kurz prüfen.`
      : 'Betrag nicht sicher erkannt. Bitte selbst eintragen.', 1);
  } catch {
    setScan('Bon konnte nicht gelesen werden. Beim ersten Scan braucht die App Internet. Trag den Betrag sonst bitte selbst ein.', null);
  }
}

function save(e) {
  e.preventDefault();
  const amount = parseAmount($('f-amt').value);
  const text = $('f-text').value.trim();
  if (!(amount > 0)) return formError('Bitte einen Betrag eintragen.');
  if (mode === 'abhebung' && !text) return formError('Wofür hast du das Geld abgehoben?');
  const picked = $('sheet').querySelector('input[name=cat]:checked')?.value;
  const cat = picked || categorize({ text, amt: -amount }, learned);
  const pay = $('sheet').querySelector('input[name=pay]:checked')?.value;
  const entry = makeEntry({ kind: mode, d: $('f-date').value || today(), amount, text, cat, pay, src: fromScan ? 'bon' : 'manuell' });
  entries.push(entry);
  if (!saveEntries(entries)) {
    entries.pop();
    return formError('Speichern nicht möglich. Ist der private Modus aktiv?');
  }
  closeSheet();
  render();
  toast(mode === 'abhebung' ? 'Abhebung gespeichert' : 'Ausgabe gespeichert');
}

function toast(msg, undo = false) {
  $('toastMsg').textContent = msg;
  $('undo').hidden = !undo;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; lastDeleted = null; }, undo ? 6000 : 2500);
}

// ---------- Ereignisse ----------

$('addSpend').addEventListener('click', () => openSheet('ausgabe'));
$('addCash').addEventListener('click', () => openSheet('abhebung'));
$('m-ausgabe').addEventListener('click', () => setMode('ausgabe'));
$('m-abhebung').addEventListener('click', () => setMode('abhebung'));
$('cancel').addEventListener('click', closeSheet);
$('scrim').addEventListener('click', closeSheet);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
$('sheet').addEventListener('submit', save);
$('chips').addEventListener('change', () => { catTouched = true; });
$('f-text').addEventListener('input', () => {
  if (catTouched || mode !== 'ausgabe') return;
  const guess = categorize({ text: $('f-text').value, amt: -1 }, learned);
  chips(guess === CASH ? null : guess);
});
for (const id of ['cam', 'gallery']) {
  $(id).addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) scan(f);
  });
}

$('list').addEventListener('click', (e) => {
  const id = e.target.dataset?.del;
  if (!id) return;
  const i = entries.findIndex((x) => x.id === id);
  if (i < 0) return;
  lastDeleted = { entry: entries[i], index: i };
  entries.splice(i, 1);
  saveEntries(entries);
  render();
  toast('Eintrag gelöscht', true);
});
$('undo').addEventListener('click', () => {
  if (!lastDeleted) return;
  entries.splice(lastDeleted.index, 0, lastDeleted.entry);
  saveEntries(entries);
  lastDeleted = null;
  $('toast').hidden = true;
  render();
});

$('editBudget').addEventListener('click', () => { $('budgetForm').hidden = !$('budgetForm').hidden; });
$('budgetForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = parseAmount($('budgetIn').value);
  if (!(v > 0)) return;
  settings = { ...settings, budget: Math.round(v) };
  saveSettings(settings);
  $('budgetForm').hidden = true;
  render();
});

// Änderungen aus dem Dashboard in einem anderen Tab übernehmen
window.addEventListener('storage', () => {
  entries = loadEntries();
  settings = loadSettings();
  imported = loadState();
  learned = imported?.learned || {};
  render();
});

// ---------- Installieren ----------

const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  $('install').innerHTML = '<button class="btn ghost" type="button" id="installBtn">Als App installieren</button>';
  $('install').hidden = false;
  $('installBtn').addEventListener('click', async () => { await installEvent.prompt(); $('install').hidden = true; });
});
if (!standalone && /iphone|ipad|ipod/i.test(navigator.userAgent)) {
  $('install').textContent = 'Als App nutzen: in Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.';
  $('install').hidden = false;
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

render();
