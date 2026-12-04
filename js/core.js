// Iron Log – Kleine Helfer für alle Seiten
import { ICON } from './icons.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (n, d = 0) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const ic = (name, size = 18) => ICON[name].replace('<svg', `<svg width="${size}" height="${size}"`);
// Gewichtseinheit: gespeichert wird immer kg, Anzeige und Eingabe in kg oder lb (Einstellungen)
export const EINHEIT = { lb: false };
try { EINHEIT.lb = localStorage.getItem('ironlog_einheit') === 'lb'; } catch (e) { /* kein Speicher */ }
const LB = 2.20462;
export const eh = () => (EINHEIT.lb ? 'lb' : 'kg');
export const zuAnz = (kg) => (EINHEIT.lb ? kg * LB : kg);
export const vonAnz = (v) => (EINHEIT.lb ? v / LB : v);
export const nowHM = () => new Date().toTimeString().slice(0, 5);

// Hinweis unten mit „Rückgängig“
let undoFn = null, toastT = 0;
export function toast(msg, undo, after) {
  undoFn = undo ? () => { undo(); after && after(); } : null;
  const t = document.getElementById('toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Rückgängig</button>' : ''}`;
  t.hidden = false;
  if (undo) t.querySelector('button').onclick = () => { const f = undoFn; undoFn = null; t.hidden = true; f && f(); };
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; undoFn = null; }, 4000);
}

// Blatt von unten (Dialog)
// keep: beim Neuzeichnen desselben Fensters Scrollstelle halten und nicht neu fokussieren
export function sheet(html, keep) {
  const bg = document.getElementById('sheet'), alt = keep && bg.querySelector('.sheet') ? bg.querySelector('.sheet').scrollTop : 0;
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  bg.hidden = false;
  bg.onclick = (e) => { if (e.target === bg || e.target.closest('[data-close]')) closeSheet(); };
  if (keep) { bg.querySelector('.sheet').scrollTop = alt; return; }
  const f = bg.querySelector('input'); if (f) setTimeout(() => f.focus(), 50);
}
export function closeSheet() { document.getElementById('sheet').hidden = true; }

export const bar = (a, b, thick) => `<div class="bar${thick ? ' thick' : ''}${a > b * 1.02 ? ' over' : ''}"><i style="width:${b ? Math.min(100, a / b * 100) : 0}%"></i></div>`;
