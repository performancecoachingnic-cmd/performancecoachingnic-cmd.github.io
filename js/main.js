// Iron Log – Start: Seitenwechsel und Bedienung
import { ICON } from './icons.js';
import { nachOben, closeSheet } from './core.js';
import { BEISPIEL } from './data/beispiel.js';
import { leer, datenStart, datenMerken, datenLoeschenLokal, tagVorbei, datenStatus } from './daten.js';
import { heute, heuteKopf, heuteAktion } from './pages/heute.js';
import { essen, essenKopf, essenAktion } from './pages/essen.js';
import { training, trainingKopf, trainingAktion, trainingAenderung, trainingNach } from './pages/training.js';
import { mehr, mehrKopf, mehrAktion, mehrNach, mehrAenderung, themaSetzen, mehrSeite, mehrAktuell, medailleKlein } from './pages/mehr.js';
import { tourStart, tourGesehen, tourLaeuft, tourBereiche } from './pages/tour.js';
import { PUI } from './pages/plan.js';
import { startFragebogen, startOffen } from './pages/start.js';
import { angemeldet, loginView, loginNach, loginAktion, einwPruefen, abmelden } from './pages/login.js';
import { fortschritt, fortschrittKopf, fortschrittAktion, fortschrittNach } from './pages/fortschritt.js';

// Vorschau: Beispieldaten. Echte App: Daten des angemeldeten Kontos (leer bis vom Server geladen)
const D = window.IRONLOG_DEMO ? BEISPIEL : leer();
const echt = () => !window.IRONLOG_DEMO && angemeldet();
let gestartet = false;
const datenLos = () => { if (!echt() || gestartet) return; gestartet = true; datenStart(D, () => { render(); geladen(); if (!datenStatus.fehler) einwPruefen(D, render, () => { if (D.startZeigen && !startOffen()) startFragebogen(D, render, () => {}); }, () => { abmelden(); location.reload(); }); },   // Fragebogen vom Coach angestoßen (settings.app.start_zeigen)
 () => { localStorage.removeItem('ironlog_key'); datenLoeschenLokal(); gestartet = false; Object.assign(D, leer()); render(); }); };
let tab = 'heute';
const SEITEN = {
  heute: { kopf: heuteKopf, view: heute, aktion: heuteAktion },
  training: { kopf: trainingKopf, view: training, aktion: trainingAktion, aenderung: trainingAenderung, nach: trainingNach },
  essen: { kopf: essenKopf, view: essen, aktion: essenAktion },
  fortschritt: { kopf: fortschrittKopf, view: fortschritt, aktion: fortschrittAktion, nach: fortschrittNach },
  mehr: { kopf: mehrKopf, view: mehr, aktion: mehrAktion, nach: mehrNach, aenderung: mehrAenderung },
};

let bAlt = '', reinT = 0;
function render() {
  const top = document.getElementById('top'), nav = document.getElementById('nav'), main = document.getElementById('main');
  if (!angemeldet()) {   // Anmeldung vor allem anderen
    top.hidden = true; nav.hidden = true; main.classList.add('login'); main.innerHTML = loginView(); loginNach(); return;
  }
  top.hidden = false; nav.hidden = false; main.classList.remove('login');
  datenLos();
  const s = SEITEN[tab], k = s.kopf(D);
  top.innerHTML = `${k.html || `<div class="top-l"><h1>${k.title}</h1><div class="sub">${k.sub || ''}</div></div>`}<div class="top-r">${k.right || ''}${medailleKlein(D)}</div>`;
  main.style.paddingBottom = '';
  main.innerHTML = s.view(D);
  // weicher Übergang nur beim Wechsel des Bereichs, nicht bei jedem Neuzeichnen
  const bNeu = bereichJetzt() + (tab === 'training' ? ':' + (document.querySelector('[data-t=open]') ? 'liste' : 'tag') : '');
  if (bNeu !== bAlt) { bAlt = bNeu; main.classList.remove('rein'); void main.offsetWidth; main.classList.add('rein'); clearTimeout(reinT); reinT = setTimeout(() => main.classList.remove('rein'), 260); }
  if (s.nach) s.nach(D, render);
  if (echt()) datenMerken(D);
  bereichTour();
  document.getElementById('nav').innerHTML = [['heute', 'Heute'], ['training', 'Training'], ['essen', 'Essen'], ['mehr', 'Mehr']]
    .map(([id, l]) => `<button class="${tab === id || (id === 'mehr' && tab === 'fortschritt') ? 'on' : ''}" data-tab="${id}" ${tab === id ? 'aria-current="page"' : ''}>${ICON[id]}<span>${l}</span></button>`).join('');
}
const go = (t) => { tab = t; if (t === 'mehr') mehrSeite(null); render(); nachOben(); };
// Tour (nach erster Anmeldung oder aus den Einstellungen); führt durch alle Reiter, am Ende zurück zu Heute
const tour = () => tourStart(go, () => go('heute'));
window.ironlogTour = tour;
// Mini-Tour je Bereich beim ersten Öffnen (Nic 04.12.2026), erst nach der Start-Tour
const bereichJetzt = () => (tab === 'mehr' ? (mehrAktuell() || 'mehr') : tab === 'training' && PUI.on ? 'plan' : tab);
let tourT = null;
function bereichTour() {
  if (!angemeldet() || tourLaeuft() || !tourGesehen()) return;
  const b = bereichJetzt();
  if (!tourBereiche.includes(b) || tourGesehen(b)) return;
  clearTimeout(tourT);   // nur der zuletzt geöffnete Bereich zählt
  tourT = setTimeout(() => { if (bereichJetzt() === b && !tourLaeuft() && !tourGesehen(b)) tourStart(go, () => {}, b); }, 350);
}

document.addEventListener('click', (ev) => {
  const l = ev.target.closest('[data-l]'); if (l && !angemeldet()) return loginAktion(l, (neu) => { go('heute'); if (neu && !D.start) startFragebogen(D, render, () => tour()); else if (!tourGesehen()) tour(); }, render);   // neues Konto: erst Fragebogen, dann Tour
  const t = ev.target.closest('[data-tab]'); if (t) return go(t.dataset.tab);
  if (ev.target.closest('[data-rang]')) { go('mehr'); mehrSeite('rang'); render(); return; }
  const a = ev.target.closest(tab === 'training' ? '[data-t]' : '[data-h]'); if (a && SEITEN[tab].aktion) SEITEN[tab].aktion(a, D, render, go);
});
document.addEventListener('change', (ev) => { if (ev.target.dataset.tc && SEITEN[tab].aenderung) SEITEN[tab].aenderung(ev.target, D, render); });
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.dataset.tc) ev.target.blur();
  if (ev.key === 'Enter' && ev.target.id === 'newEx') document.querySelector('[data-t=add]').click();
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('.check[data-h],.check[data-t]')) { ev.preventDefault(); ev.target.click(); }
  if (ev.key === 'Enter' && /^r_\d+_\d+$/.test(ev.target.id)) { const [, i, k] = ev.target.id.split('_'); const c = ev.target.closest('.setrow').querySelector('[data-t=save]'); if (c) c.click(); }
  if (ev.key === 'Enter' && ev.target.id === 'kgInline') document.querySelector('[data-h=weighSave]').click();
  if (ev.key === 'Escape') document.getElementById('sheet').hidden = true;
});
// Wischen vom linken Rand nach rechts = zurück, wie in iOS-Apps (Nic 04.12.2026).
// Offenes Fenster (Sheet) wird geschlossen, sonst wird der Zurück-Knopf der Seite gedrückt (Alle Tage, Training, Mehr, Übersicht …).
const ZURUECK = '[data-t=back],[data-t=pBack],[data-h=mzurueck],[data-h=fzurueck],[data-k3m=""]';
let wz = null;
document.addEventListener('touchstart', (e) => {
  wz = null;
  if (startOffen()) return;   // im Fragebogen kein Zurück-Wischen
  const t = e.touches[0]; if (e.touches.length !== 1 || t.clientX > 30) return;
  const bg = document.getElementById('sheet'), sh = !bg.hidden && !bg.classList.contains('zu') && bg.querySelector('.sheet');
  const knopf = sh ? null : document.querySelector(ZURUECK) || (tab === 'fortschritt' ? { click: () => go('mehr') } : null), el = sh || document.getElementById('main');
  if (sh || knopf) wz = { x: t.clientX, y: t.clientY, t: Date.now(), knopf, el, sh: !!sh, an: false, dx: 0 };
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!wz) return;
  const t = e.touches[0], dx = t.clientX - wz.x, dy = t.clientY - wz.y;
  if (!wz.an) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { wz = null; return; } if (dx < 8) return; wz.an = true; }
  e.preventDefault();
  wz.dx = Math.max(0, dx); wz.el.style.transition = 'none'; wz.el.style.transform = `translateX(${wz.dx}px)`;
}, { passive: false });
document.addEventListener('touchend', () => {
  if (!wz || !wz.an) { wz = null; return; }
  const { el, knopf, sh, dx, t } = wz, schnell = dx > 40 && dx / Math.max(1, Date.now() - t) > 0.5; wz = null;
  el.style.transition = 'transform .18s ease-out';
  if (dx < 90 && !schnell) { el.style.transform = ''; return; }
  el.style.transform = `translateX(${window.innerWidth}px)`;
  setTimeout(() => {
    if (sh) closeSheet(); else knopf.click();
    if (!sh) { el.style.transition = 'none'; el.style.transform = 'translateX(-30px)'; }   // Sheet wird ersetzt, behält seine Lage beim Schließen
    if (!sh) requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = 'transform .2s ease-out'; el.style.transform = ''; }));
  }, 170);
});
document.addEventListener('touchcancel', () => { if (wz && wz.an) { wz.el.style.transition = 'transform .18s ease-out'; wz.el.style.transform = ''; } wz = null; });

// Neuer Tag, während die App offen oder im Hintergrund war: frisch laden (Nic 05.12.2026)
const tagPruefen = () => { if (echt() && tagVorbei(D)) location.reload(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) tagPruefen(); });
window.addEventListener('pageshow', tagPruefen);
setInterval(tagPruefen, 60000);

try { themaSetzen(localStorage.getItem('ironlog_theme') || 'hell'); } catch (e) { /* kein Speicher */ }
render();
// Ladebildschirm schließen: wenn die Daten da sind, ohne Anmeldung sofort
function geladen() { if (window.ironlogGeladen) window.ironlogGeladen(); }
if (!echt()) geladen();
// Kopfzeile steht fest; gescrollt wird nur #main (siehe ui.css)
// Installierbar: Offline-Speicher und Installations-Angebot merken (Knopf in Mehr → Einstellungen)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.ironlogInstall = e; if (tab === 'mehr') render(); });
window.addEventListener('appinstalled', () => { window.ironlogInstall = null; });
