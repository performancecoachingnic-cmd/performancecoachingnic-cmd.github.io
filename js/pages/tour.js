// Iron Log – interaktive Tour nach der ersten Anmeldung: zeigt mit Hinweisen direkt auf die echten Knöpfe.
// Jeder Schritt: Reiter öffnen, Stelle hervorheben (Rest abgedunkelt), kurze Erklärung, Weiter/Zurück/Überspringen.
// Erneut starten: Mehr → Einstellungen → „Tour ansehen“.

const tKarte = (titel) => [...document.querySelectorAll('#main section.card')].find((s) => (s.querySelector('.card-h h2') || {}).textContent === titel);
const tZeile = (id) => document.querySelector(`#main [data-h=mseite][data-a=${id}]`);
const T_SCHRITTE = [
  { tab: 'heute', ziel: () => null, titel: 'Willkommen bei Iron Log', text: 'Kurze Tour, dauert eine Minute. Ich zeige dir, wo was ist. Du kannst jederzeit überspringen.' },
  { tab: 'heute', ziel: () => document.querySelector('#main section.card.key'), titel: 'Als Nächstes', text: 'Hier steht immer, was gerade dran ist: Wiegen, Mahlzeit, Training oder Supplements. Ein Tipp und es ist erledigt.' },
  { tab: 'heute', ziel: () => tKarte('Kalorien'), titel: 'Kalorien und Makros', text: 'Was du heute gegessen hast gegen dein Ziel. Grün heißt im Rahmen.' },
  { tab: 'heute', ziel: () => (document.querySelector('#main [data-h=add][data-m=foto]') || {}).closest?.('section'), titel: 'Essen eintragen', text: 'Foto machen, kurz beschreiben oder selbst eintragen. Die KI schätzt Kalorien und Makros, du kannst alles ändern.' },
  { tab: 'heute', ziel: () => (document.querySelector('#main [data-h=water]') || {}).closest?.('section'), titel: 'Wasser', text: 'Ein Tipp pro Glas. Der Pfeil nimmt den letzten Eintrag zurück.' },
  { tab: 'heute', ziel: () => tKarte('Tagesplan'), titel: 'Tagesplan', text: 'Dein ganzer Tag in Reihenfolge: Wiegen, Mahlzeiten, Supplements, Training. Abhaken mit einem Tipp.' },
  { tab: 'training', ziel: () => document.querySelector('#main [data-t=open]'), titel: 'Training', text: 'Hier startest du das Training des Tages. Sätze eintragen, Pause läuft automatisch, die App sagt dir, wann du steigern kannst.' },
  { tab: 'training', ziel: () => tKarte('Trainingsplan'), titel: 'Dein Trainingsplan', text: 'Alle Tage deines Plans. Übungen tauschen, hinzufügen oder einen anderen Tag trainieren.' },
  { tab: 'essen', ziel: () => tKarte('Essensplan'), titel: 'Essensplan', text: 'Eigene Pläne mit Rezepten und Einkaufsliste. Die KI schlägt Gerichte passend zu deinen Zielen vor.' },
  { tab: 'mehr', ziel: () => tZeile('fortschritt'), titel: 'Fortschritt', text: 'Gewicht mit 7-Tage-Schnitt, Kraft je Übung, Training und Essen über die Wochen.' },
  { tab: 'mehr', ziel: () => tZeile('ki'), titel: 'KI-Coach', text: 'Frag deinen Coach alles. Er kennt deine Zahlen und antwortet kurz. Er ändert nichts ohne dein „Übernehmen“.' },
  { tab: 'mehr', ziel: () => tZeile('ziele'), titel: 'Jetzt einstellen', text: 'Als Erstes deine Ziele: Gewicht, Größe, Alter eingeben, der Rechner macht den Rest.', fertig: 'Ziele einstellen' },
];

let tI = 0, tGo = null, tEnde = null, tEl = null;
export const tourGesehen = () => { try { return !!localStorage.getItem('ironlog_tour'); } catch (e) { return true; } };

export function tourStart(go, ende) { tGo = go; tEnde = ende; tI = 0; tZeigen(); }

function tSchliessen(ziele) {
  try { localStorage.setItem('ironlog_tour', '1'); } catch (e) { /* kein Speicher */ }
  if (tEl) tEl.remove(); tEl = null; window.removeEventListener('resize', tLage);
  if (tEnde) tEnde(ziele);
}

function tZeigen() {
  const s = T_SCHRITTE[tI];
  tGo(s.tab);
  if (!tEl) {
    tEl = document.createElement('div'); tEl.id = 'tour'; tEl.setAttribute('role', 'dialog'); tEl.setAttribute('aria-modal', 'true');
    tEl.innerHTML = '<div class="tour-loch"></div><div class="tour-blase" aria-live="polite"></div>';
    document.body.appendChild(tEl);
    tEl.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-tour]'); if (!a) return;
      if (a.dataset.tour === 'weiter') { if (tI < T_SCHRITTE.length - 1) { tI++; tZeigen(); } else tSchliessen(true); }
      if (a.dataset.tour === 'zurueck' && tI > 0) { tI--; tZeigen(); }
      if (a.dataset.tour === 'ende') tSchliessen(false);
    });
    window.addEventListener('resize', tLage);
  }
  const letzt = tI === T_SCHRITTE.length - 1;
  tEl.querySelector('.tour-blase').innerHTML = `<div class="tour-zahl">${tI + 1} / ${T_SCHRITTE.length}</div><b>${s.titel}</b><div>${s.text}</div>
    <div class="tour-knoepfe">${letzt ? '<button class="btn ghost small" data-tour="ende">Später</button>' : '<button class="btn ghost small" data-tour="ende">Überspringen</button>'}
    <span style="flex:1"></span>${tI ? '<button class="btn small" data-tour="zurueck">Zurück</button>' : ''}<button class="btn primary small" data-tour="weiter">${letzt ? s.fertig : tI ? 'Weiter' : 'Los geht’s'}</button></div>`;
  const z = s.ziel();
  if (z && z.offsetHeight > window.innerHeight * 0.45) { z.scrollIntoView({ block: 'start' }); window.scrollBy(0, -84); }   // hohe Karten: nur oberer Teil
  else if (z) z.scrollIntoView({ block: 'center' });
  else window.scrollTo(0, 0);
  requestAnimationFrame(tLage);
  setTimeout(() => (tEl && tEl.querySelector('[data-tour=weiter]').focus()), 50);
}

// Loch über der Stelle, Blase darunter oder darüber (je nachdem, wo mehr Platz ist)
function tLage() {
  if (!tEl) return;
  const z = T_SCHRITTE[tI].ziel(), loch = tEl.querySelector('.tour-loch'), b = tEl.querySelector('.tour-blase');
  const vh = window.innerHeight, vw = document.documentElement.clientWidth, rand = 6;
  if (!z) { loch.style.cssText = `left:50%;top:40%;width:0;height:0`; b.style.cssText = `left:16px;right:16px;top:${Math.round(vh * 0.3)}px`; return; }
  const r0 = z.getBoundingClientRect(), r = { left: r0.left, width: r0.width, top: r0.top, height: Math.min(r0.height, vh * 0.42) }; r.bottom = r.top + r.height;
  loch.style.cssText = `left:${r.left - rand}px;top:${r.top - rand}px;width:${r.width + rand * 2}px;height:${r.height + rand * 2}px`;
  const bh = b.offsetHeight || 160, unten = vh - r.bottom, breit = Math.min(vw - 24, 420), links = Math.max(12, (vw - breit) / 2);
  b.style.cssText = `left:${links}px;width:${breit}px;` + (unten > bh + 90 ? `top:${r.bottom + 14}px` : r.top > bh + 20 ? `top:${r.top - bh - 14}px` : `bottom:${90}px`);
}
