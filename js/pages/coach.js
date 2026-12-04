// Iron Log – KI-Coach (unter Mehr): freier Chat, kurz und direkt. Kennt Ziele, Gewicht, Training und Essen.
// Ändert nie etwas allein: Vorschläge erscheinen als Karte mit „Übernehmen“ (Nic 03.12.2026).
// Läuft über den Server (Gemini, Aufgabe „coach“). Ohne Server: Beispielantwort aus den eigenen Zahlen.
import { esc, fmt, ic, toast, eh, zuAnz } from '../core.js';
import { ki, kiBereit } from '../api.js';

const C_SPEICHER = 'ironlog_coach', C_MAX = 40;
let cVerlauf = null, cWartet = false;
const cLaden = () => cVerlauf || (cVerlauf = (() => { try { return JSON.parse(localStorage.getItem(C_SPEICHER)) || []; } catch (e) { return []; } })());
const cSichern = () => { try { localStorage.setItem(C_SPEICHER, JSON.stringify(cVerlauf.slice(-C_MAX))); } catch (e) { /* kein Speicher */ } };

const cSchnitt = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
// Zahlen für den Coach: knapp, nur was er braucht (bleibt in der Anfrage, wird nicht gespeichert)
export function coachKontext(D) {
  const V = D.verlauf, G = V.gewicht.map((g) => g.kg), S = D.settings, P = D.profil;
  const jetzt = cSchnitt(G.slice(-7)), vor4 = cSchnitt(G.slice(-35, -28)), E = V.essen.slice(-7);
  const tage = D.plan.days.filter((d) => !d.rest_day).map((d) => `Tag ${d.no} ${d.name}: ${d.ex.map((x) => `${x.name}${x.last ? ` (zuletzt ${x.last.map((s) => `${s[0]}×${s[1]}`).join(', ')})` : ''}`).join('; ')}`);
  const kraft = Object.entries(V.kraft).slice(0, 8).map(([n, r]) => `${n} ${r[0]}→${r[r.length - 1]}`).join(', ');
  return [
    `Profil: ${P.sex === 'w' ? 'Frau' : 'Mann'}, ${P.alter} J., ${P.cm} cm, Ziel ${P.ziel === 'auf' ? 'Aufbau' : P.ziel === 'halten' ? 'Halten' : 'Fett verlieren'}, Tempo ${P.tempo}`,
    `Tagesziel: ${S.kcal} kcal, P ${S.p} g, KH ${S.c} g, F ${S.f} g, Wasser ${S.water_goal_ml} ml`,
    `Gewicht (kg): Schnitt 7 Tage ${jetzt.toFixed(1)}, vor 4 Wochen ${vor4.toFixed(1)}, ${V.start ? `Start ${V.start.kg} am ${V.start.datum}` : 'noch keine Startwerte'}`,
    `Essen Schnitt 7 Tage: ${Math.round(cSchnitt(E.map((x) => x.kcal)))} kcal, Protein ${Math.round(cSchnitt(E.map((x) => x.p)))} g`,
    `Training je Woche (Einheiten, Sätze), letzte 4: ${V.training.slice(-4).map((t) => `${t[0]}/${t[1]}`).join(', ')}; insgesamt ${D.einheitenGesamt || 0} Einheiten`,
    `Plan „${D.plan.name}“: ${tage.join(' | ')}`,
    `Kraft (geschätztes 1RM, 12 Wochen): ${kraft}`,
    `Heute: Wasser ${(D.water || []).reduce((a, b) => a + b, 0)} ml, Anzeige-Einheit ${eh()}`,
  ].join('\n').slice(0, 5000);
}

// Ohne Server: ehrliche Beispielantwort aus den eigenen Zahlen
function cBeispiel(D, frage) {
  const G = D.verlauf.gewicht.map((g) => g.kg), jetzt = cSchnitt(G.slice(-7)), vor4 = cSchnitt(G.slice(-35, -28)), proWo = (vor4 - jetzt) / 4;
  const proz = proWo / jetzt * 100, E = cSchnitt(D.verlauf.essen.slice(-7).map((x) => x.kcal));
  let text = `Du verlierst gerade ${fmt(zuAnz(proWo), 1)} ${eh()} pro Woche (${fmt(proz, 1)} %). ${proz < 0.5 ? 'Das ist zu langsam.' : proz > 1 ? 'Das ist schnell, achte auf Kraft und Hunger.' : 'Das passt.'} Im Schnitt isst du ${fmt(E)} kcal bei ${fmt(D.settings.kcal)} kcal Ziel.`;
  let vorschlag = null;
  if (/kalorie|kcal|stagn|abnehm|langsam|plateau/i.test(frage) && proz < 0.7) {
    const neu = D.settings.kcal - 150; text += ` Ich würde 150 kcal weniger nehmen, nur aus den Kohlenhydraten.`;
    vorschlag = { art: 'ziele', titel: `Tagesziel ${fmt(neu)} kcal`, kcal: neu, p: D.settings.p, c: Math.max(0, D.settings.c - 38), f: D.settings.f };
  } else if (/wasser|trinken|hunger/i.test(frage)) {
    text += ' Gegen Hunger zuerst mehr Wasser und Gemüse, nicht mehr Kalorien.';
    vorschlag = { art: 'wasser', titel: `Wasser ${fmt(D.settings.water_goal_ml + 500)} ml am Tag`, ml: D.settings.water_goal_ml + 500 };
  }
  return { text, vorschlag, beispiel: true };
}

// Aussehen wie ein Messenger (Nic 04.12.2026): oben der Kontakt, darunter der Verlauf, unten die Eingabe
const cBlase = (m, i) => m.rolle === 'du'
  ? `<div class="c-zeile du"><div class="c-blase du">${esc(m.text)}</div></div>`
  : `<div class="c-zeile"><div style="max-width:84%"><div class="c-blase">${esc(m.text)}</div>
    ${m.vorschlag ? `<div class="c-vorschlag"><div class="small muted">Vorschlag</div><b>${esc(m.vorschlag.titel)}</b>
      <div class="row" style="gap:8px;margin-top:8px">${m.vorschlag.status ? `<span class="small muted">${m.vorschlag.status === 'ja' ? 'Übernommen' : 'Abgelehnt'}</span>` : `<button class="btn primary small" data-h="cja" data-i="${i}">Übernehmen</button><button class="btn small" data-h="cnein" data-i="${i}">Nein</button>`}</div></div>` : ''}
    ${m.beispiel ? '<div class="small muted" style="margin:4px 4px 0">Beispielantwort: Server noch nicht verbunden.</div>' : ''}</div></div>`;
const C_FRAGEN = ['Warum geht mein Gewicht nicht runter?', 'Wie viel Protein fehlt mir heute noch?', 'Was esse ich heute Abend?', 'Soll ich beim Training steigern?'];

export function coachKopf() {
  return { html: `<div class="c-kopf"><button class="c-zurueck" data-h="mzurueck" aria-label="Zurück zu Mehr">‹</button>
    <span class="c-bild">${ic('chat', 20)}</span><div><b>KI-Coach</b><small>${cWartet ? 'schreibt …' : 'kennt deine Zahlen'}</small></div></div>` };
}

export function coach(D) {
  const L = cLaden();
  return `<div class="c-chat" id="cChat">
    ${L.length ? '<button class="c-leer" data-h="cleer">Verlauf löschen</button>' : ''}
    <div class="c-zeile"><div class="c-blase">Frag mich alles zu Training und Essen. Ich kenne deine Zahlen und ändere nichts ohne dein Okay.</div></div>
    ${L.length ? '' : `<div class="c-fragen">${C_FRAGEN.map((f) => `<button class="chip" data-h="cfrage" data-t="${esc(f)}">${esc(f)}</button>`).join('')}</div>`}
    ${L.map(cBlase).join('')}
    ${cWartet ? '<div class="c-zeile"><div class="c-blase c-tippt"><i></i><i></i><i></i></div></div>' : ''}
  </div>
  <div class="c-eingabe" id="cEingabe">
    <textarea id="c_text" class="input" rows="1" placeholder="Nachricht" ${cWartet ? 'disabled' : ''}></textarea>
    <button class="c-senden" data-h="csend" ${cWartet ? 'disabled' : ''} aria-label="Senden"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3 20.5 21 12 3 3.5l.01 6.6L15 12 3.01 13.9z"/></svg></button>
  </div>`;
}
// Eingabe über der Leiste halten, Textfeld wächst mit, Verlauf nach unten scrollen
export function coachNach() {
  const e = document.getElementById('cEingabe'), nav = document.getElementById('nav'), t = document.getElementById('c_text'); if (!e) return;
  const app = document.querySelector('.app'), unten = app ? window.innerHeight - app.getBoundingClientRect().bottom : 0;
  e.style.bottom = ((nav ? nav.offsetHeight : 56) + unten) + 'px';
  document.getElementById('main').style.paddingBottom = ((nav ? nav.offsetHeight : 56) + e.offsetHeight + 16) + 'px';
  t.oninput = () => { t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; };
  t.onkeydown = (ev) => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); document.querySelector('[data-h=csend]').click(); } };
  requestAnimationFrame(() => { const m = document.getElementById('main'); m.scrollTop = m.scrollHeight; });
}

export async function coachAktion(el, D, render) {
  const h = el.dataset.h, L = cLaden();
  if (h === 'csend' || h === 'cfrage') {
    const f = document.getElementById('c_text'), text = h === 'cfrage' ? el.dataset.t : f.value.trim(); if (!text || cWartet) return;
    L.push({ rolle: 'du', text }); cWartet = true; cSichern(); render();
    let a;
    try {
      a = kiBereit()
        ? await ki('coach', { verlauf: L.slice(-12).map((m) => ({ rolle: m.rolle, text: m.text })), kontext: coachKontext(D) })
        : await new Promise((r) => setTimeout(() => r(cBeispiel(D, text)), 500));
    } catch (e) { a = { text: `Gerade keine Antwort möglich: ${e.message}` }; }
    L.push({ rolle: 'coach', text: a.text, vorschlag: a.vorschlag && a.vorschlag.art !== 'keiner' ? a.vorschlag : null, beispiel: !!a.beispiel });
    cWartet = false; cSichern(); render();
  }
  if (h === 'cja' || h === 'cnein') {
    const v = L[+el.dataset.i].vorschlag; if (!v || v.status) return;
    if (h === 'cnein') { v.status = 'nein'; cSichern(); render(); return; }
    const S = D.settings, alt = { ...S }, altN = { ...(D.notes || {}) };
    if (v.art === 'ziele') Object.assign(S, { kcal: v.kcal, p: v.p, c: v.c, f: v.f });
    if (v.art === 'wasser') S.water_goal_ml = v.ml;
    if (v.art === 'notiz') { D.notes = D.notes || {}; D.notes[v.uebung] = v.text; }
    v.status = 'ja'; cSichern(); render();
    toast(v.titel, () => { Object.assign(S, alt); D.notes = altN; v.status = null; cSichern(); }, render);
  }
  if (h === 'cleer') { const alt = L.splice(0); cSichern(); render(); toast('Verlauf gelöscht', () => { L.push(...alt); cSichern(); }, render); }
}
