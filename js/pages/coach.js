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
    `Tagesziel: ${S.kcal} kcal, P ${S.p} g, C ${S.c} g, F ${S.f} g, Wasser ${S.water_goal_ml} ml`,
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
    const neu = D.settings.kcal - 150; text += ` Ich würde 150 kcal weniger nehmen, nur aus den Carbs.`;
    vorschlag = { art: 'ziele', titel: `Tagesziel ${fmt(neu)} kcal`, kcal: neu, p: D.settings.p, c: Math.max(0, D.settings.c - 38), f: D.settings.f };
  } else if (/wasser|trinken|hunger/i.test(frage)) {
    text += ' Gegen Hunger zuerst mehr Wasser und Gemüse, nicht mehr Kalorien.';
    vorschlag = { art: 'wasser', titel: `Wasser ${fmt(D.settings.water_goal_ml + 500)} ml am Tag`, ml: D.settings.water_goal_ml + 500 };
  }
  return { text, vorschlag, beispiel: true };
}

const cBlase = (m, i) => m.rolle === 'du'
  ? `<div style="display:flex;justify-content:flex-end;margin:8px 0"><div style="max-width:82%;padding:10px 13px;border-radius:16px 16px 4px 16px;background:var(--accent);color:var(--accent-text);white-space:pre-wrap">${esc(m.text)}</div></div>`
  : `<div style="display:flex;gap:8px;margin:8px 0;align-items:flex-start"><span style="width:30px;height:30px;flex:none;border-radius:50%;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent)">${ic('funke', 16)}</span>
    <div style="max-width:82%"><div style="padding:10px 13px;border-radius:16px 16px 16px 4px;background:var(--bg);white-space:pre-wrap">${esc(m.text)}</div>
    ${m.vorschlag ? `<div class="card" style="margin:6px 0 0;padding:10px 12px;border:1px solid var(--accent)"><div class="small muted">Vorschlag</div><b>${esc(m.vorschlag.titel)}</b>
      <div class="row" style="gap:8px;margin-top:8px">${m.vorschlag.status ? `<span class="small muted">${m.vorschlag.status === 'ja' ? 'Übernommen' : 'Abgelehnt'}</span>` : `<button class="btn primary" data-h="cja" data-i="${i}">Übernehmen</button><button class="btn" data-h="cnein" data-i="${i}">Nein</button>`}</div></div>` : ''}
    ${m.beispiel ? '<div class="small muted" style="margin:4px 2px 0">Beispielantwort: Server noch nicht verbunden.</div>' : ''}</div></div>`;

export function coach(D) {
  const L = cLaden();
  return `<section class="card" id="cChat">
    ${L.length ? L.map(cBlase).join('') : `<div class="empty" style="padding:18px 6px"><b>Frag deinen Coach</b>Er kennt deine Ziele, dein Gewicht, dein Training und dein Essen. Antwortet kurz und direkt. Ändert nichts ohne dein „Übernehmen“.</div>`}
    ${cWartet ? `<div class="small muted" style="margin:8px 38px">Coach schreibt …</div>` : ''}
  </section>
  <section class="card" style="position:sticky;bottom:calc(76px + env(safe-area-inset-bottom));z-index:2">
    <div class="row" style="gap:8px;align-items:flex-end">
      <textarea id="c_text" class="input" rows="2" style="flex:1" placeholder="z. B. Warum geht mein Gewicht nicht runter?" ${cWartet ? 'disabled' : ''}></textarea>
      <button class="btn primary" data-h="csend" ${cWartet ? 'disabled' : ''} aria-label="Senden">${ic('chev', 18)}</button>
    </div>
    ${L.length ? '<button class="btn small" style="margin-top:8px" data-h="cleer">Verlauf löschen</button>' : ''}
  </section>`;
}

export async function coachAktion(el, D, render) {
  const h = el.dataset.h, L = cLaden();
  if (h === 'csend') {
    const f = document.getElementById('c_text'), text = f.value.trim(); if (!text || cWartet) return;
    L.push({ rolle: 'du', text }); cWartet = true; cSichern(); render();
    let a;
    try {
      a = kiBereit()
        ? await ki('coach', { verlauf: L.slice(-12).map((m) => ({ rolle: m.rolle, text: m.text })), kontext: coachKontext(D) })
        : await new Promise((r) => setTimeout(() => r(cBeispiel(D, text)), 500));
    } catch (e) { a = { text: `Gerade keine Antwort möglich: ${e.message}` }; }
    L.push({ rolle: 'coach', text: a.text, vorschlag: a.vorschlag && a.vorschlag.art !== 'keiner' ? a.vorschlag : null, beispiel: !!a.beispiel });
    cWartet = false; cSichern(); render();
    window.scrollTo(0, document.body.scrollHeight);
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
