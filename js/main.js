// Iron Log – Start: Seitenwechsel und Bedienung
import { ICON } from './icons.js';
import { BEISPIEL } from './data/beispiel.js';
import { leer, datenStart, datenMerken, datenLoeschenLokal } from './daten.js';
import { heute, heuteKopf, heuteAktion } from './pages/heute.js';
import { essen, essenKopf, essenAktion } from './pages/essen.js';
import { training, trainingKopf, trainingAktion, trainingAenderung } from './pages/training.js';
import { mehr, mehrKopf, mehrAktion, mehrNach, mehrAenderung, themaSetzen, mehrSeite, mehrAktuell } from './pages/mehr.js';
import { tourStart, tourGesehen, tourLaeuft, tourBereiche } from './pages/tour.js';
import { PUI } from './pages/plan.js';
import { angemeldet, loginView, loginNach, loginAktion } from './pages/login.js';
import { fortschritt, fortschrittKopf, fortschrittAktion, fortschrittNach } from './pages/fortschritt.js';

// Vorschau: Beispieldaten. Echte App: Daten des angemeldeten Kontos (leer bis vom Server geladen)
const D = window.IRONLOG_DEMO ? BEISPIEL : leer();
const echt = () => !window.IRONLOG_DEMO && angemeldet();
let gestartet = false;
const datenLos = () => { if (!echt() || gestartet) return; gestartet = true; datenStart(D, () => render(), () => { localStorage.removeItem('ironlog_key'); datenLoeschenLokal(); gestartet = false; Object.assign(D, leer()); render(); }); };
let tab = 'heute';
const SEITEN = {
  heute: { kopf: heuteKopf, view: heute, aktion: heuteAktion },
  training: { kopf: trainingKopf, view: training, aktion: trainingAktion, aenderung: trainingAenderung },
  essen: { kopf: essenKopf, view: essen, aktion: essenAktion },
  fortschritt: { kopf: fortschrittKopf, view: fortschritt, aktion: fortschrittAktion, nach: fortschrittNach },
  mehr: { kopf: mehrKopf, view: mehr, aktion: mehrAktion, nach: mehrNach, aenderung: mehrAenderung },
};

function render() {
  const top = document.getElementById('top'), nav = document.getElementById('nav'), main = document.getElementById('main');
  if (!angemeldet()) {   // Anmeldung vor allem anderen
    top.hidden = true; nav.hidden = true; main.classList.add('login'); main.innerHTML = loginView(); loginNach(); return;
  }
  top.hidden = false; nav.hidden = false; main.classList.remove('login');
  datenLos();
  const s = SEITEN[tab], k = s.kopf(D);
  document.getElementById('top').innerHTML = `<div><h1>${k.title}</h1><div class="sub">${k.sub || ''}</div></div>${k.right || ''}`;
  document.getElementById('main').innerHTML = s.view(D);
  if (s.nach) s.nach(D, render);
  if (echt()) datenMerken(D);
  bereichTour();
  document.getElementById('nav').innerHTML = [['heute', 'Heute'], ['training', 'Training'], ['essen', 'Essen'], ['mehr', 'Mehr']]
    .map(([id, l]) => `<button class="${tab === id || (id === 'mehr' && tab === 'fortschritt') ? 'on' : ''}" data-tab="${id}" ${tab === id ? 'aria-current="page"' : ''}>${ICON[id]}<span>${l}</span></button>`).join('');
}
const go = (t) => { tab = t; if (t === 'mehr') mehrSeite(null); render(); window.scrollTo(0, 0); };
// Tour (nach erster Anmeldung oder aus den Einstellungen); am Ende auf Wunsch direkt zu „Ziele und Rechner“
const tour = () => tourStart(go, (ziele) => { if (ziele) { go('mehr'); mehrSeite('ziele'); render(); } else go('heute'); });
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
// Installierbar: Offline-Speicher und Installations-Angebot merken (Knopf in Mehr → Einstellungen)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.ironlogInstall = e; if (tab === 'mehr') render(); });
window.addEventListener('appinstalled', () => { window.ironlogInstall = null; });
