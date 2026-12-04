// Iron Log – interaktive Tour nach der ersten Anmeldung: zeigt mit Hinweisen direkt auf die echten Knöpfe.
// Jeder Schritt: Reiter öffnen, Stelle hervorheben (Rest abgedunkelt), kurze Erklärung, Weiter/Zurück/Überspringen.
// Erneut starten: Mehr → Einstellungen → „Tour ansehen“.

const tKarte = (titel) => [...document.querySelectorAll('#main section.card')].find((s) => (s.querySelector('.card-h h2') || {}).textContent === titel);
const tZeile = (id) => document.querySelector(`#main [data-h=mseite][data-a=${id}]`);
const tSel = (q) => document.querySelector('#main ' + q);
const tAus = (q) => (tSel(q) || {}).closest?.('section') || null;
// Start-Tour (Nic 04.12.2026): führt durch die App. Bei „tippen“-Schritten tippt der Nutzer selbst auf die markierte Stelle,
// danach wird erklärt, was dort passiert. Eingestellt werden muss nichts.
const tNav = (id) => document.querySelector(`#nav [data-tab=${id}]`);
const T_ALLE = [
  { tab: 'heute', ziel: () => null, titel: 'Willkommen bei Iron Log', text: 'Ich zeig dir in einer Minute, wie alles funktioniert. Du musst nichts einstellen, tipp einfach mit, wo ich es dir zeige.' },
  { tab: 'heute', ziel: () => tSel('section.card.key'), titel: 'Als Nächstes', text: 'Ganz oben steht immer, was gerade dran ist: Wiegen, eine Mahlzeit, Training oder Supplements. Ein Tipp und es ist erledigt.' },
  { tab: 'heute', ziel: () => tAus('[data-h=add][data-m=foto]'), titel: 'Essen und Wasser', text: 'Essen per Foto, kurzer Beschreibung oder selbst eintragen. Darunter Wasser mit einem Tipp pro Glas.' },
  { tab: 'heute', ziel: () => tKarte('Tagesplan'), titel: 'Dein Tag', text: 'Alles von heute nach Uhrzeit. Abhaken mit einem Tipp.' },
  { tab: 'heute', ziel: () => tNav('training'), tippen: true, titel: 'Weiter zum Training', text: 'Tipp unten auf „Training“.' },
  { tab: 'training', ziel: () => tKarte('Heute dran') || tAus('[data-t=edit]'), titel: 'Training', text: 'Hier startest du das Training des Tages. Dein Plan läuft als Runde: nach dem letzten Tag geht es von vorn los. Einen Plan kannst du jederzeit anlegen.' },
  { tab: 'training', ziel: () => tKarte('Muskel-Studio'), titel: 'Muskel-Studio', text: 'Ganz unten: dein Körper in 3D. Sobald du trainierst, siehst du, welche Muskeln wie viele Sätze bekommen haben.' },
  { tab: 'training', ziel: () => tNav('essen'), tippen: true, titel: 'Weiter zum Essen', text: 'Tipp unten auf „Essen“.' },
  { tab: 'essen', ziel: () => tKarte('Essen eintragen'), titel: 'Essen eintragen', text: 'Foto vom Teller, kurz beschreiben oder selbst eintragen. Die KI schätzt Menge und Makros, du kannst vor dem Speichern alles ändern.' },
  { tab: 'essen', ziel: () => tKarte('Heute'), titel: 'Kalorien und Makros', text: 'Was du heute gegessen hast gegen dein Ziel, und was noch offen ist.' },
  { tab: 'essen', ziel: () => document.getElementById('ePlanZeile'), titel: 'Essensplan, wenn du willst', text: 'Am Anfang trackst du einfach. Einen Wochenplan mit Rezepten und Einkaufsliste kannst du hier später anlegen.' },
  { tab: 'essen', ziel: () => tNav('mehr'), tippen: true, titel: 'Zum Rest', text: 'Tipp unten auf „Mehr“.' },
  { tab: 'mehr', ziel: () => tZeile('fortschritt'), titel: 'Fortschritt', text: 'Gewicht, Essen der Woche, Kraft und Progress-Fotos.' },
  { tab: 'mehr', ziel: () => tZeile('ziele'), titel: 'Ziele', text: 'Kalorien, Makros und Wasser. Der Rechner macht das für dich, wenn du es brauchst. Jetzt musst du nichts tun.' },
  { tab: 'mehr', ziel: () => tZeile('ki'), titel: 'KI-Coach', text: 'Frag alles zu Training und Essen. Er kennt deine Zahlen und ändert nichts ohne dein Okay.' },
  { tab: 'mehr', ziel: () => document.querySelector('#top .top-med'), titel: 'Dein Rang', text: 'Oben rechts: deine Medaille. Jedes Training bringt dich weiter, Eisen, Stahl, Titan, Carbon.' },
  { tab: 'heute', ziel: () => null, titel: 'Das war’s', text: 'Jeder Bereich erklärt sich beim ersten Öffnen noch mal kurz. Viel Erfolg!', fertig: 'Los geht’s' },
];
const T_ABGEDECKT = ['heute', 'training', 'essen', 'mehr'];   // nach der Start-Tour schon erklärt
// Mini-Touren je Bereich: starten beim ersten Öffnen, Stellen ohne Treffer werden mittig erklärt
const T_BEREICH = {
  heute: [
    { ziel: () => tSel('section.card.key'), titel: 'Heute', text: 'Oben steht immer, was gerade dran ist: Wiegen, Mahlzeit, Training oder Supplements. Ein Tipp und es ist erledigt.' },
    { ziel: () => tKarte('Kalorien'), titel: 'Kalorien und Makros', text: 'Was du heute gegessen hast gegen dein Ziel.' },
    { ziel: () => tAus('[data-h=add][data-m=foto]'), titel: 'Essen eintragen', text: 'Foto, kurz beschreiben oder selbst eintragen. Die KI schätzt, du kannst alles ändern.' },
    { ziel: () => tAus('[data-h=water]'), titel: 'Wasser', text: 'Ein Tipp pro Glas. Der Pfeil nimmt den letzten Eintrag zurück.' },
    { ziel: () => tKarte('Tagesplan'), titel: 'Tagesplan', text: 'Dein ganzer Tag nach Uhrzeit. Abhaken mit einem Tipp.' },
  ],
  training: [
    { ziel: () => tKarte('Heute dran') || tAus('[data-t=edit]'), titel: 'Training', text: 'Hier startest du das Training des Tages. Noch kein Plan? Dann leg ihn mit „Plan erstellen“ an.' },
    { ziel: () => tKarte('Trainingsplan'), titel: 'Dein Plan als Runde', text: 'Alle Tage deines Plans. Nach dem letzten Tag geht es von vorn los. Antippen öffnet einen Tag.' },
    { ziel: () => tSel('[data-t=edit]'), titel: 'Plan bearbeiten', text: 'Tage, Übungen, Sätze, Wiederholungen und Muskeln selbst festlegen. Mehrere Pläne anlegen und wechseln.' },
    { ziel: () => tKarte('Muskel-Studio'), titel: 'Muskel-Studio', text: 'Dein Körper in 3D: wischen zum Drehen. Die Farben zeigen, wie viele Sätze jeder Muskel in den letzten 7 Tagen bekommen hat.' },
  ],
  plan: [
    { ziel: () => tAus('#pname'), titel: 'Plan bearbeiten', text: 'Name ändern und über „Pläne“ wechseln, neu anlegen (leer oder als Kopie) oder löschen.' },
    { ziel: () => tSel('.daytabs'), titel: 'Tage', text: 'Jeder Kasten ist ein Tag. „+ Tag“ hängt einen neuen an, Ruhetage sind möglich.' },
    { ziel: () => tKarte('Übung hinzufügen'), titel: 'Übungen', text: 'Aus der Bibliothek suchen, per Name eintragen oder eine eigene Übung mit Muskeln erstellen. Antippen einer Übung öffnet Sätze, Wiederholungen, Pause und Muskeln.' },
    { ziel: () => tKarte('Sätze pro Muskel'), titel: 'Sätze pro Muskel', text: 'Wie viele Sätze jeder Muskel pro Runde bekommt, direkt und indirekt.' },
  ],
  mehr: [
    { ziel: () => tZeile('fortschritt'), titel: 'Mehr', text: 'Hier liegt alles, was du nicht jeden Tag brauchst. Fortschritt: Gewicht, Essen, Kraft, Fotos.' },
    { ziel: () => tZeile('ziele'), titel: 'Ziele', text: 'Kalorien, Makros und Wasser. Der Rechner hilft beim Einstellen.' },
    { ziel: () => tZeile('supps'), titel: 'Einträge und Extras', text: 'Supplements, Übungsbibliothek, Nachtragen, KI-Coach, Rang und Einstellungen. Jeder Bereich erklärt sich beim ersten Öffnen.' },
  ],
  fortschritt: [
    { ziel: () => tKarte('Gewicht'), titel: 'Fortschritt', text: 'Gewicht mit 7-Tage-Schnitt und Tempo gegen dein Ziel. „Details“ zeigt den Verlauf.' },
    { ziel: () => tKarte('Essen diese Woche'), titel: 'Essen diese Woche', text: 'Die letzten 7 Tage auf einen Blick. Grün heißt: Kalorien im Ziel.' },
    { ziel: () => tSel('#fotoKarte'), titel: 'Progress-Fotos', text: 'Posen selbst benennen, so viele du willst, dann je Pose ein Foto pro Woche. Darunter siehst du die Wochen nebeneinander und kannst vergleichen.' },
  ],
  supps: [
    { ziel: () => tKarte('Heute'), titel: 'Supplements', text: 'Nur was heute dran ist, nach Tageszeit. Antippen hakt ab. Der Stift ändert Menge, Zeit und Rhythmus.' },
    { ziel: () => tSel('[data-h=msneu]'), titel: 'Neues Supplement', text: 'Name, Menge, Tageszeit und wie oft: an bestimmten Wochentagen oder alle X Tage.' },
  ],
  ziele: [
    { ziel: () => tKarte('Grundziel pro Tag'), titel: 'Grundziel', text: 'Gilt, wenn kein Essensplan aktiv ist. Speichern nicht vergessen.' },
    { ziel: () => tKarte('Ziel-Rechner'), titel: 'Rechner', text: 'Gewicht, Größe, Alter, Aktivität und Ziel eingeben. „Werte übernehmen“ trägt alles oben ein.' },
  ],
  nachtragen: [
    { ziel: () => tKarte('Tag wählen'), titel: 'Nachtragen', text: 'Vergessen einzutragen? Tag wählen und Gewicht, Essen, Wasser, Training oder Supplements nachtragen.' },
  ],
  bibliothek: [
    { ziel: () => tAus('#b_q'), titel: 'Übungsbibliothek', text: 'Über 750 Übungen. Suchen, nach Muskel oder Gerät filtern, antippen für die Muskelkarte und „Zum Plan hinzufügen“.' },
    { ziel: () => tSel('[data-h=bneu]'), titel: 'Eigene Übung', text: 'Fehlt eine? Name, Gerät und Muskeln antippen, dann steht sie hier als „Eigene“.' },
  ],
  ki: [
    { ziel: () => tSel('#cChat'), titel: 'KI-Coach', text: 'Frag alles zu Training und Essen. Er kennt deine Zahlen, antwortet kurz und ändert nichts ohne dein „Übernehmen“.' },
  ],
  rang: [
    { ziel: () => null, titel: 'Rang', text: 'Jede Trainingseinheit zählt. Mit genug Einheiten steigst du auf: Eisen, Stahl, Titan.' },
  ],
  einstellungen: [
    { ziel: () => tKarte('Konto'), titel: 'Einstellungen', text: 'Konto, Profil, Zeiten, Darstellung und Einheiten. Unten kannst du alle Touren noch mal ansehen.' },
  ],
  erinnerungen: [
    { ziel: () => tKarte('Mitteilungen'), titel: 'Erinnerungen', text: 'Wiegen, Training, Mahlzeiten, Wasser, Supplements. Antippen schaltet an oder aus, der Text stellt die Zeit ein.' },
  ],
  essen: [   // Nic 04.12.2026: Start ohne Plan, Plan ist freiwillig
    { ziel: () => null, titel: 'Essen', text: 'Am Anfang trackst du nur. Du trägst ein, was du isst, die App zählt Kalorien und Makros gegen dein Ziel. Ein Plan ist nicht nötig.' },
    { ziel: () => tKarte('Essen eintragen'), titel: 'Essen eintragen', text: 'Foto vom Teller, kurz beschreiben oder selbst eintragen. Die KI schätzt Menge und Makros, du kannst vor dem Speichern alles ändern.' },
    { ziel: () => tKarte('Heute'), titel: 'Heute', text: 'Wie viel du heute gegessen hast und was noch offen ist: Kalorien, Protein, Kohlenhydrate, Fett.' },
    { ziel: () => document.getElementById('ePlanZeile'), titel: 'Essensplan, wenn du willst', text: 'Unter „Neuer Plan“ baust du dir einen 7-Tage-Plan mit Rezepten und Einkaufsliste, die KI schlägt passende Gerichte vor. Mahlzeiten hakst du dann mit einem Tipp ab. Über „Ohne Plan“ trackst du wieder frei.' },
  ],
};
let tI = 0, tGo = null, tEnde = null, tEl = null, T_SCHRITTE = T_ALLE, tMerker = 'ironlog_tour';
const tKey = (art) => (art ? `ironlog_tour_${art}` : 'ironlog_tour');
export const tourGesehen = (art) => { try { return !!localStorage.getItem(tKey(art)); } catch (e) { return true; } };
export const tourLaeuft = () => !!tEl;
export const tourBereiche = Object.keys(T_BEREICH);
export function tourZuruecksetzen() { try { [tKey(), ...tourBereiche.map(tKey)].forEach((k) => localStorage.removeItem(k)); } catch (e) { /* kein Speicher */ } }

// art leer = Start-Tour, sonst Bereich (heute, training, essen …)
export function tourStart(go, ende, art) {
  if (tEl || (art && !T_BEREICH[art])) return;
  tGo = go; tEnde = ende; tI = 0; T_SCHRITTE = art ? T_BEREICH[art] : T_ALLE; tMerker = tKey(art); tZeigen();
}

function tSchliessen(ziele) {
  try { localStorage.setItem(tMerker, '1'); if (T_SCHRITTE === T_ALLE) T_ABGEDECKT.forEach((a) => localStorage.setItem(tKey(a), '1')); } catch (e) { /* kein Speicher */ }
  if (tEl) tEl.remove(); tEl = null; window.removeEventListener('resize', tLage);
  const f = tEnde; tEnde = null; if (f) f(ziele);
}

function tZeigen() {
  const s = T_SCHRITTE[tI];
  if (s.tab) tGo(s.tab);
  if (!tEl) {
    tEl = document.createElement('div'); tEl.id = 'tour'; tEl.setAttribute('role', 'dialog'); tEl.setAttribute('aria-modal', 'true');
    tEl.innerHTML = '<div class="tour-loch"></div><div class="tour-blase" aria-live="polite"></div>';
    document.body.appendChild(tEl);
    tEl.addEventListener('click', (ev) => {
      const s2 = T_SCHRITTE[tI];
      if (s2.tippen && !ev.target.closest('.tour-blase')) {   // Tipp in die markierte Stelle: echte Aktion, dann weiter
        const z = s2.ziel(); if (!z) return; const r = z.getBoundingClientRect();
        if (ev.clientX >= r.left - 8 && ev.clientX <= r.right + 8 && ev.clientY >= r.top - 8 && ev.clientY <= r.bottom + 8) { z.click(); tI++; setTimeout(tZeigen, 250); }
        return;
      }
      const a = ev.target.closest('[data-tour]'); if (!a) return;
      if (a.dataset.tour === 'weiter') { if (tI < T_SCHRITTE.length - 1) { tI++; tZeigen(); } else tSchliessen(true); }
      if (a.dataset.tour === 'zurueck' && tI > 0) { tI--; tZeigen(); }
      if (a.dataset.tour === 'ende') tSchliessen(false);
    });
    window.addEventListener('resize', tLage);
  }
  const letzt = tI === T_SCHRITTE.length - 1, start = T_SCHRITTE === T_ALLE;
  tEl.classList.toggle('tippen', !!s.tippen);
  tEl.querySelector('.tour-blase').innerHTML = `<div class="tour-zahl">${tI + 1} / ${T_SCHRITTE.length}</div><b>${s.titel}</b><div>${s.text}</div>
    <div class="tour-knoepfe">${letzt ? (start ? '<button class="btn ghost small" data-tour="ende">Später</button>' : '') : '<button class="btn ghost small" data-tour="ende">Überspringen</button>'}
    <span style="flex:1"></span>${tI && !T_SCHRITTE[tI - 1].tippen ? '<button class="btn small" data-tour="zurueck">Zurück</button>' : ''}${s.tippen ? '<span class="tour-tipp">Tipp auf die markierte Stelle</span>' : `<button class="btn primary small" data-tour="weiter">${letzt ? s.fertig || 'Verstanden' : tI || !start ? 'Weiter' : 'Los geht’s'}</button>`}</div>`;
  const z = s.ziel();
  if (z && z.offsetHeight > window.innerHeight * 0.45) { z.scrollIntoView({ block: 'start' }); document.getElementById('main').scrollBy(0, -12); }   // hohe Karten: nur oberer Teil
  else if (z) z.scrollIntoView({ block: 'center' });
  else document.getElementById("main").scrollTop = 0;
  requestAnimationFrame(tLage);
  setTimeout(() => { const w = tEl && tEl.querySelector('[data-tour=weiter]'); if (w) w.focus(); }, 50);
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
