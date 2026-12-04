// Iron Log – Start: Seitenwechsel und Bedienung
import { ICON } from './icons.js';
import { BEISPIEL } from './data/beispiel.js';
import { leer, datenStart, datenMerken, datenLoeschenLokal } from './daten.js';
import { heute, heuteKopf, heuteAktion } from './pages/heute.js';
import { essen, essenKopf, essenAktion } from './pages/essen.js';
import { training, trainingKopf, trainingAktion, trainingAenderung, trainingNach } from './pages/training.js';
import { mehr, mehrKopf, mehrAktion, mehrNach, mehrAenderung, themaSetzen, mehrSeite, mehrAktuell, medailleKlein } from './pages/mehr.js';
import { tourStart, tourGesehen, tourLaeuft, tourBereiche } from './pages/tour.js';
import { PUI } from './pages/plan.js';
import { angemeldet, loginView, loginNach, loginAktion } from './pages/login.js';
import { fortschritt, fortschrittKopf, fortschrittAktion, fortschrittNach } from './pages/fortschritt.js';

// Vorschau: Beispieldaten. Echte App: Daten des angemeldeten Kontos (leer bis vom Server geladen)
const D = window.IRONLOG_DEMO ? BEISPIEL : leer();
const echt = () => !window.IRONLOG_DEMO && angemeldet();
let gestartet = false;
const datenLos = () => { if (!echt() || gestartet) return; gestartet = true; datenStart(D, () => { render(); geladen(); }, () => { localStorage.removeItem('ironlog_key'); datenLoeschenLokal(); gestartet = false; Object.assign(D, leer()); render(); }); };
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
const go = (t) => { document.getElementById('top').classList.remove('weg'); kopfY = 0; tab = t; if (t === 'mehr') mehrSeite(null); render(); window.scrollTo(0, 0); };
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
  const l = ev.target.closest('[data-l]'); if (l && !angemeldet()) return loginAktion(l, (neu) => { go('heute'); if (neu || !tourGesehen()) tour(); }, render);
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
try { themaSetzen(localStorage.getItem('ironlog_theme') || 'hell'); } catch (e) { /* kein Speicher */ }
render();
// Ladebildschirm schließen: wenn die Daten da sind, ohne Anmeldung sofort
function geladen() { if (window.ironlogGeladen) window.ironlogGeladen(); }
if (!echt()) geladen();
// Kopfzeile fest oben; beim Runterscrollen weg, beim Hochscrollen wieder da (Nic 04.12.2026: ruhig und gleichmäßig)
// Höhe als CSS-Wert für den Abstand des Inhalts; Nachfedern oben/unten (y außerhalb 0…max) wird ignoriert
const kopfEl = document.getElementById('top');
const kopfHoehe = () => document.documentElement.style.setProperty('--kopf-h', (kopfEl.hidden ? 0 : kopfEl.offsetHeight) + 'px');
if (window.ResizeObserver) new ResizeObserver(kopfHoehe).observe(kopfEl); kopfHoehe();
let kopfY = 0, kopfWeg = 0, kopfTick = false;
function kopfPruefen() {
  kopfTick = false;
  const y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
  if (y < 0 || y > max) return;   // Nachfedern
  const d = y - kopfY; kopfY = y;
  if (y <= kopfEl.offsetHeight) { kopfEl.classList.remove('weg'); kopfWeg = 0; return; }
  if (document.querySelector('.tour-blase')) return;
  kopfWeg = (Math.sign(d) === Math.sign(kopfWeg) ? kopfWeg : 0) + d;   // Strecke in eine Richtung
  if (kopfWeg > 12) kopfEl.classList.add('weg'); else if (kopfWeg < -12) kopfEl.classList.remove('weg');
}
window.addEventListener('scroll', () => { if (!kopfTick) { kopfTick = true; requestAnimationFrame(kopfPruefen); } }, { passive: true });
// Installierbar: Offline-Speicher und Installations-Angebot merken (Knopf in Mehr → Einstellungen)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.ironlogInstall = e; if (tab === 'mehr') render(); });
window.addEventListener('appinstalled', () => { window.ironlogInstall = null; });
