// Iron Log – Mehr: Übersicht als Liste mit Gruppen. Jede Zeile öffnet eine eigene Unterseite (Entwürfe folgen einzeln).
import { esc, fmt, ic, sheet, closeSheet, toast, eh, zuAnz, EINHEIT, nachOben, bar } from '../core.js';
import { trainingHeute } from './training.js';
import { eRechnerHtml, eRechnerBinden } from './essen.js';
import { UEB } from '../data/uebungen.js';
import { MEDAILLE } from '../data/medaillen.js';
import { bibliothek, bibliothekNach, bibliothekAktion } from './bibliothek.js';
import { coach, coachAktion, coachKopf, coachNach } from './coach.js';
import { startFragebogen } from './start.js';
import { dsFaellig, injTeile, injMenge } from '../daten_supps.js';
import { abmelden, kontoLoeschen } from './login.js';
import { tourZuruecksetzen } from './tour.js';
import { nachtragen, nachtragenAktion, nachtragenAenderung } from './nachtragen.js';
import { miStandJetzt, miPruefen, miEinschalten, miAusschalten, miTest } from '../mitteilungen.js';

let mSeite = null;   // offene Unterseite
export const mehrSeite = (id) => { mSeite = id; mZ = null; };
export const mehrAktuell = () => mSeite;

// Rang nach Einheiten gesamt
const M_RAENGE = [[0, 'Eisen'], [50, 'Stahl'], [150, 'Titan'], [300, 'Carbon']];
// Medaillen: echte 3D-Renders (bau/medaillen.py → bau_medaillen.py), Glanzfarbe je Rang für den Schein dahinter
const M_GLANZ = { Eisen: '214,120,60', Stahl: '150,180,230', Titan: '255,190,60', Carbon: '140,100,255' };
const mMedaille = (name, gr, aus) => `<img src="${MEDAILLE[name.toLowerCase()]}" alt="Medaille ${name}" style="height:${Math.round(gr * 1.25)}px;width:auto;flex:none;${aus ? 'opacity:.45;filter:saturate(.6)' : `filter:drop-shadow(0 ${Math.max(1, Math.round(gr / 30))}px ${Math.round(gr / 12)}px rgba(0,0,0,.3))`}">`;
function mRangSeite(D) {
  const n = D.einheitenGesamt || 0, rg = mRang(n), T = D.verlauf.training, fertig = T.slice(0, -1);
  let serie = 0; for (let i = fertig.length - 1; i >= 0 && fertig[i][0] > 0; i--) serie++;
  const saetze = T.reduce((a, x) => a + x[1], 0), ab = M_RAENGE.find((r) => r[1] === rg.name)[0];
  const proz = rg.naechster ? (n - ab) / (rg.naechster[0] - ab) * 100 : 100;
  return `<section class="card key" style="text-align:center">
    <div style="display:flex;justify-content:center;margin:2px 0 10px;background:radial-gradient(closest-side, rgba(${M_GLANZ[rg.name]},.45), transparent)">${mMedaille(rg.name, 128)}</div>
    <div style="font:800 28px/1 var(--font-head);text-transform:uppercase;letter-spacing:.04em">${rg.name}</div>
    <div class="muted small" style="margin-top:4px">${n} Einheiten insgesamt</div>
    ${rg.naechster ? `<div class="bar thick" style="margin:14px 0 6px"><i style="width:${proz}%"></i></div><div class="small">Noch <b>${rg.naechster[0] - n}</b> Einheiten bis <b>${rg.naechster[1]}</b></div>` : '<div class="small" style="margin-top:10px"><b>Höchster Rang erreicht</b></div>'}
  </section>
  <section class="card">
    <div class="card-h"><h2>Alle Ränge</h2></div>
    <div class="list">${M_RAENGE.map(([ab, name]) => { const hat = n >= ab; return `<div class="li">${mMedaille(name, 36, !hat)}
      <div class="body"><b>${name}</b><div class="muted">ab ${ab} Einheiten</div></div>
      <span class="small ${hat ? '' : 'muted'}">${name === rg.name ? '<b style="color:var(--accent)">Jetzt</b>' : hat ? 'erreicht' : `noch ${ab - n}`}</span></div>`; }).join('')}</div>
  </section>
  <section class="card">
    <div class="card-h"><h2>Deine Zahlen</h2></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center">
      <div><div class="num" style="font-size:22px">${n}</div><div class="small muted">Einheiten</div></div>
      <div><div class="num" style="font-size:22px">${fmt(saetze)}</div><div class="small muted">Sätze (12 Wo.)</div></div>
      <div><div class="num" style="font-size:22px">${serie}</div><div class="small muted">Wochen am Stück</div></div>
    </div>
  </section>
  <div class="small muted" style="margin:0 4px">Jede beendete Trainingseinheit zählt. Nachgetragene Einheiten zählen mit.</div>`;
}
// Kleine Medaille oben in der Kopfzeile (Nic 04.12.2026), Tipp öffnet den Rang
export const medailleKlein = (D) => { const rg = mRang(D.einheitenGesamt || 0); return `<button class="top-med" data-rang aria-label="Rang ${rg.name}, öffnen"><img src="${MEDAILLE[rg.name.toLowerCase()]}" alt=""></button>`; };
const mRang = (n) => { let r = M_RAENGE[0], nx = null; for (const [ab, name] of M_RAENGE) { if (n >= ab) r = [ab, name]; else if (!nx) nx = [ab, name]; } return { name: r[1], naechster: nx }; };

const M_GRUPPEN = (D) => {
  const s = D.settings, supps = mSuppL(D), inj = mInjL(D), injN = inj.map((x) => [x, mNaechster(x)]).filter((v) => v[1] != null).sort((a, b) => a[1] - b[1])[0], an = Object.values(D.erinnerungen || {}).filter((e) => e.an).length, rg = mRang(D.einheitenGesamt || 0);
  const ziel = { ab: 'Abnehmen', auf: 'Aufbauen', halten: 'Halten' }[D.profil.ziel] || '';
  const G = D.verlauf.gewicht.slice(-7), kg = G.reduce((a, x) => a + x.kg, 0) / G.length;
  return [
    ['Fortschritt', [['fortschritt', 'fortschritt', 'Fortschritt', G.length ? `${fmt(zuAnz(kg), 1)} ${eh()} im Schnitt` : 'Gewicht, Essen, Kraft, Fotos']]],
    ['Ziele', [['ziele', 'ziel', 'Ziele und Rechner', `${fmt(s.kcal)} kcal · P ${s.p} g · ${ziel}`]]],
    ['Einträge', [['supps', 'pille', 'Supplements', supps.length ? `${supps.filter((x) => x.heute && x.faellig !== false).length} von ${supps.filter((x) => x.faellig !== false).length} heute genommen` : 'Noch keine eingetragen'],
      ['inj', 'spritze', 'Injektionen', injN ? `Nächste: ${injN[0].name} · ${mTagTxt(injN[1])}${injN[0].uhr ? ` ${injN[0].uhr.slice(0, 5)}` : ''}` : inj.length ? 'Nichts geplant' : 'Kalender für Injektionen']]],
    ['Extras', [
      ['bibliothek', 'buch', 'Übungsbibliothek', `${UEB.length} Übungen`],
      ['nachtragen', 'uhr', 'Nachtragen', 'Vergangene Tage ergänzen'],
      // KI-Coach entfernt (Nic 04.12.2026: „entferne den KI-Coach einfach“), Code bleibt in coach.js
      ['rang', 'medaille', 'Rang', `${rg.name} · ${D.einheitenGesamt || 0} Einheiten${rg.naechster ? ` · ${rg.naechster[0] - (D.einheitenGesamt || 0)} bis ${rg.naechster[1]}` : ''}`],
    ]],
    ['Einstellungen', [
      ['erinnerungen', 'glocke', 'Erinnerungen', `${an} aktiv`],
      ['einstellungen', 'zahnrad', 'Einstellungen', `Profil, Zeiten, Darstellung · Wiegen ${D.settings.weigh_time}`],
    ]],
  ];
};

export function mehrKopf(D) {
  if (mSeite === 'ki') return coachKopf();
  if (mSeite) { const z = M_GRUPPEN(D).flatMap((g) => g[1]).find((x) => x[0] === mSeite); return { title: z ? z[2] : 'Mehr', sub: 'Mehr', right: `<button class="right" data-h="mzurueck" aria-label="Zurück zu Mehr">‹ Mehr</button>` }; }
  return { title: 'Mehr', sub: '' };
}

// ---------- Supplements ----------
const M_ZEITEN = ['morgens', 'mittags', 'abends', 'vor dem Training', 'nach dem Training'];
// Uhrzeit je Einnahmezeit für den Tagesplan (Heute). Vor/nach dem Training nur an Trainingstagen.
const mPlus = (hm, min) => { const [h, m] = hm.split(':').map(Number), t = Math.max(0, Math.min(1439, h * 60 + m + min)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
export function suppTermine(D) {
  const tr = trainingHeute(D), L = (D.supps || []).filter((x) => !x.inj);
  const uhr = { morgens: mPlus(D.settings.weigh_time, 15), mittags: '12:30', abends: '20:00', 'vor dem Training': tr && mPlus(tr.time, -30), 'nach dem Training': tr && mPlus(tr.time, 90) };
  return M_ZEITEN.map((z) => ({ zeit: z, t: uhr[z], X: L.filter((x) => x.zeit === z && x.faellig !== false) })).filter((g) => g.t && g.X.length);
}
const M_WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
// Supplements übersichtlich (Nic 14.12.2026): oben Fortschritt, je Einnahmezeit eine Karte mit „Alle abhaken“, Verlauf eingeklappt
const mSuppL = (D) => (D.supps || []).filter((x) => !x.inj);
const mGross = (z) => z[0].toUpperCase() + z.slice(1);
function mSupps(D) {
  const L = mSuppL(D), wt = (vor) => { const d = new Date(); d.setDate(d.getDate() - vor); return M_WT[d.getDay()]; };
  if (!L.length) return `<section class="card"><div class="empty"><b>Noch keine Supplements</b>Trag ein, was du regelmäßig nimmst, und hak es jeden Tag ab. Injektionen haben einen eigenen Bereich unter Mehr.<br><button class="btn primary" data-h="msneu">${ic('plus', 16)} Supplement</button></div></section>`;
  const F = L.filter((x) => x.faellig !== false), nicht = L.filter((x) => x.faellig === false), n = F.filter((x) => x.heute).length;
  const uhr = Object.fromEntries(suppTermine(D).map((g) => [g.zeit, g.t]));
  const gruppen = M_ZEITEN.map((z) => [z, F.filter((x) => x.zeit === z)]).filter((g) => g[1].length);
  const zeile = (x, hak) => `<div class="li${x.heute && hak ? ' done' : ''}">
      ${hak ? `<span class="check${x.heute ? ' on' : ''}" role="checkbox" aria-checked="${x.heute}" tabindex="0" aria-label="${esc(x.name)} genommen" data-h="mshak" data-id="${x.id}">${ic('check')}</span>` : ''}
      <div class="body"><b>${esc(x.name)}</b><div class="muted">${[esc(x.menge), mRhythmusTxt(x)].filter(Boolean).join(' · ') || 'täglich'}</div></div>
      <button class="btn ghost small" data-h="msedit" data-id="${x.id}" aria-label="${esc(x.name)} bearbeiten">${ic('pen', 16)}</button></div>`;
  return `<section class="card key">
    <div class="card-h"><h2>Heute</h2><span class="meta">${F.length ? (n === F.length ? 'alles genommen' : `${F.length - n} offen`) : 'nichts fällig'}</span></div>
    <div class="between"><b style="font-size:22px">${n} <span class="muted" style="font-size:15px;font-weight:500">von ${F.length} genommen</span></b></div>
    <div style="margin-top:8px">${bar(n, F.length || 1, true)}</div>
  </section>
  ${gruppen.map(([z, X]) => { const alle = X.every((x) => x.heute); return `<section class="card">
    <div class="card-h"><h2>${mGross(z)}</h2><span class="meta tab">${uhr[z] || ''}</span></div>
    <div class="list">${X.map((x) => zeile(x, true)).join('')}</div>
    <button class="btn ${alle ? '' : 'primary'} block" data-h="msalle" data-z="${esc(z)}" style="margin-top:10px">${alle ? 'Wieder offen' : `Alle ${X.length} abhaken`}</button>
  </section>`; }).join('')}
  ${nicht.length ? `<section class="card"><details><summary class="card-h" style="cursor:pointer;list-style:none"><h2>Heute nicht dran</h2><span class="meta">${nicht.length} ${ic('chev', 14)}</span></summary><div class="list">${nicht.map((x) => zeile(x, false)).join('')}</div></details></section>` : ''}
  <section class="card"><details><summary class="card-h" style="cursor:pointer;list-style:none"><h2>Verlauf 7 Tage</h2><span class="meta">${ic('chev', 14)}</span></summary>
    <div style="display:grid;grid-template-columns:1fr repeat(7,22px) 44px;gap:6px;align-items:center;margin-top:6px">
      <span></span>${[6, 5, 4, 3, 2, 1, 0].map((v) => `<span class="small ${v ? 'muted' : ''}" style="text-align:center;font-size:11px;${v ? '' : 'font-weight:700;color:var(--accent)'}">${wt(v)}</span>`).join('')}<span></span>
      ${L.map((x) => { const t = [...(x.woche || []).slice(-6), x.faellig === false ? null : x.heute ? 1 : 0]; while (t.length < 7) t.unshift(0); const k = t.filter(Boolean).length, soll = t.filter((g) => g !== null).length; return `
      <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.name)}</span>
      ${t.map((g, i) => (g === null ? '<span class="muted" style="text-align:center">–</span>' : `<span style="width:16px;height:16px;margin:auto;border-radius:50%;${g ? 'background:var(--accent)' : 'border:1.5px solid var(--line)'}${i === 6 && !g ? ';border-style:dashed' : ''}"></span>`)).join('')}
      <b class="tab small" style="text-align:right">${k}/${soll}</b>`; }).join('')}
    </div></details>
  </section>
  <button class="btn block" data-h="msneu">${ic('plus', 16)} Supplement hinzufügen</button>`;
}

// ---------- Injektionen (Nic 14.12.2026: eigener Bereich, getrennt von Supplements) ----------
const mInjL = (D) => (D.supps || []).filter((x) => x.inj).sort((a, b) => (a.uhr || '').localeCompare(b.uhr || '') || a.name.localeCompare(b.name));
const mIso = (plus) => { const d = new Date(); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const mTagTxt = (plus) => (plus === 0 ? 'Heute' : plus === 1 ? 'Morgen' : new Date(mIso(plus) + 'T00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }));
const mDatum = (iso) => (iso ? new Date(iso + 'T00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit' }) : '');
const mZahl = (t) => parseFloat(String(t || '').replace(',', '.')) || 0;
// nächster Termin je Injektion (heute nur, wenn noch offen)
const mNaechster = (x) => { for (let i = 0; i < 120; i++) { if (dsFaellig(x, mIso(i)) && !(i === 0 && x.heute)) return i; } return null; };
export const injHeute = (D) => mInjL(D).filter((x) => x.faellig !== false && dsFaellig(x, mIso(0)));
function mInj(D) {
  const L = mInjL(D);
  if (!L.length) return `<section class="card"><div class="empty"><b>Noch keine Injektionen</b>Trag ein, was du spritzt: Menge in ml und mg, Rhythmus, Uhrzeit und Zeitraum. Fällige Injektionen stehen dann auf Heute.<br><button class="btn primary" data-h="mineu">${ic('plus', 16)} Injektion</button></div></section>`;
  const H = injHeute(D), nx = L.map((x) => [x, mNaechster(x)]).filter((v) => v[1] != null).sort((a, b) => a[1] - b[1] || (a[0].uhr || '').localeCompare(b[0].uhr || ''));
  const [n0, i0] = nx[0] || [];
  const kal = Array.from({ length: 7 }, (_, i) => [i, L.filter((x) => dsFaellig(x, mIso(i)))]);
  const wochenMg = (x) => { const mg = mZahl(injTeile(x.menge).mg); if (!mg) return ''; let k = 0; for (let i = 0; i < 7; i++) if (dsFaellig(x, mIso(i))) k++; return k ? `${fmt(mg * k)} mg/Woche` : ''; };
  return `${n0 ? `<section class="card key">
    <div class="card-h"><h2>Nächste Injektion</h2><span class="meta tab">${mTagTxt(i0)}${n0.uhr ? ` · ${n0.uhr.slice(0, 5)}` : ''}</span></div>
    <b style="font-size:22px">${esc(n0.name)}</b><div class="muted">${esc(n0.menge || '')}</div>
    ${i0 === 0 ? `<button class="btn primary block" data-h="mihak" data-id="${n0.id}" style="margin-top:12px">Erledigt</button>` : ''}
  </section>` : ''}
  ${H.length ? `<section class="card"><div class="card-h"><h2>Heute</h2><span class="meta">${H.filter((x) => x.heute).length} von ${H.length}</span></div>
    <div class="list">${H.map((x) => `<div class="li${x.heute ? ' done' : ''}">
      <span class="check${x.heute ? ' on' : ''}" role="checkbox" aria-checked="${!!x.heute}" tabindex="0" aria-label="${esc(x.name)} erledigt" data-h="mihak" data-id="${x.id}">${ic('check')}</span>
      <div class="body"><b>${esc(x.name)}</b><div class="muted">${[x.uhr && x.uhr.slice(0, 5), esc(x.menge || '')].filter(Boolean).join(' · ')}</div></div></div>`).join('')}</div></section>` : ''}
  <section class="card"><div class="card-h"><h2>Nächste 7 Tage</h2></div>
    <div class="list">${kal.map(([i, X]) => `<div class="li" style="align-items:flex-start">
      <div style="width:78px;flex:none;font-weight:${i ? 500 : 700};${i ? '' : 'color:var(--accent)'}">${mTagTxt(i)}</div>
      <div class="body">${X.length ? X.map((x) => `<div class="small"><b>${esc(x.name)}</b> <span class="muted">${esc(x.menge || '')}${x.uhr ? ` · ${x.uhr.slice(0, 5)}` : ''}</span>${i === 0 && x.heute ? ` <span style="color:var(--good,#2f9e5b)">✓</span>` : ''}</div>`).join('') : '<span class="muted small">frei</span>'}</div></div>`).join('')}</div>
  </section>
  <section class="card"><div class="card-h"><h2>Alle Injektionen</h2><span class="meta">${L.length}</span></div>
    <div class="list">${L.map((x) => `<div class="li"><div class="body"><b>${esc(x.name)}</b>
      <div class="muted">${[esc(x.menge || ''), mRhythmusTxt(x) || 'täglich', x.uhr && x.uhr.slice(0, 5)].filter(Boolean).join(' · ')}</div>
      <div class="muted small">${[x.ab || x.bis ? `${x.ab ? `ab ${mDatum(x.ab)}` : ''}${x.bis ? ` bis ${mDatum(x.bis)}` : ''}`.trim() : '', wochenMg(x)].filter(Boolean).join(' · ')}</div></div>
      <button class="btn ghost small" data-h="miedit" data-id="${x.id}" aria-label="${esc(x.name)} bearbeiten">${ic('pen', 16)}</button></div>`).join('')}</div>
  </section>
  <button class="btn block" data-h="mineu">${ic('plus', 16)} Injektion hinzufügen</button>`;
}
function mInjSheet(D, x, loeschen) {
  const neu = !x; x = x || { name: '', menge: '', uhr: '20:00', ab: null, bis: null };
  if (loeschen) return sheet(`<h2>${esc(x.name)} löschen?</h2><div class="muted small">Der Eintrag verschwindet aus dem Kalender. Was du bisher abgehakt hast, bleibt gespeichert.</div>
    <div class="btns" style="margin-top:14px"><button class="btn" data-h="miedit" data-id="${x.id}">Abbrechen</button><button class="btn primary" data-h="msdelja" data-id="${x.id}" style="background:var(--bad);border-color:var(--bad)">Löschen</button></div>`);
  MS = { art: x.alle > 1 ? 'alle' : 'wt', tage: [...(x.tage || [1, 2, 3, 4, 5, 6, 7])], alle: x.alle > 1 ? x.alle : 3, anker: x.anker || mHeute() };
  const t = injTeile(x.menge), f = (id, l, v, ph) => `<div class="field"><label for="${id}">${l}</label><input id="${id}" class="input" inputmode="decimal" value="${esc(v)}" placeholder="${ph}"></div>`;
  sheet(`<h2>${neu ? 'Injektion hinzufügen' : 'Injektion ändern'}</h2>
    <div class="field" style="margin-top:12px"><label for="mi_n">Name</label><input id="mi_n" class="input" value="${esc(x.name)}" placeholder="z. B. Testosteron Enantat"></div>
    <div class="field" style="margin-top:10px"><label>Menge pro Injektion</label><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${f('mi_ml', 'ml', t.ml, '1')}${f('mi_mg', 'mg', t.mg, '250')}${f('mi_ie', 'IE', t.ie, '')}</div></div>
    <div class="field" style="margin-top:10px"><label for="mi_u">Uhrzeit</label><input id="mi_u" class="input" type="time" lang="de" value="${(x.uhr || '20:00').slice(0, 5)}" style="max-width:140px"></div>
    <div class="field" style="margin-top:12px"><label>Wie oft</label><div id="msRh">${mRhythmus()}</div></div>
    <div class="field" style="margin-top:12px"><label>Zeitraum (optional)</label><div class="row" style="gap:8px;align-items:center"><input id="mi_ab" class="input" type="date" value="${x.ab || ''}" aria-label="Start" style="flex:1;min-width:0"><span class="muted">bis</span><input id="mi_bis" class="input" type="date" value="${x.bis || ''}" aria-label="Ende" style="flex:1;min-width:0"></div>
      <div class="small muted" style="margin-top:6px">Leer lassen, wenn es ohne Ende läuft. Nach dem Ende ist die Injektion nicht mehr fällig.</div></div>
    <div class="btns" style="margin-top:16px">${neu ? '<button class="btn" data-close>Abbrechen</button>' : `<button class="btn" data-h="midel" data-id="${x.id}" style="color:var(--bad)">Löschen</button>`}<button class="btn primary" data-h="misave" data-id="${x.id || ''}">Speichern</button></div>`);
}
// Rhythmus als Text: „Mo, Mi, Fr“, „alle 3 Tage“ oder leer (täglich)
const mRhythmusTxt = (x) => (x.alle > 1 ? `alle ${x.alle} Tage` : x.tage && x.tage.length < 7 ? x.tage.map((w) => M_WT[w % 7]).join(', ') : '');
const mHeute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let MS = null;   // Entwurf Rhythmus im offenen Blatt
const mRhLesen = () => { const a = document.getElementById('ms_alle'), k = document.getElementById('ms_anker'); if (a) MS.alle = +a.value || 2; if (k && k.value) MS.anker = k.value; };
function mRhythmus() {
  const an = (on) => (on ? 'background:var(--accent);color:var(--accent-text);border-color:var(--accent)' : '');
  return `<div class="seg" style="margin-top:4px">${[['wt', 'Wochentage'], ['alle', 'Alle X Tage']].map(([k, l]) => `<button class="${MS.art === k ? 'on' : ''}" data-h="msrart" data-k="${k}">${l}</button>`).join('')}</div>
    ${MS.art === 'wt' ? `<div class="row" style="gap:5px;margin-top:10px;flex-wrap:wrap">${[1, 2, 3, 4, 5, 6, 7].map((w) => `<button class="chip${MS.tage.includes(w) ? ' on' : ''}" data-h="mswt" data-w="${w}" aria-pressed="${MS.tage.includes(w)}" style="min-width:40px;justify-content:center;${an(MS.tage.includes(w))}">${M_WT[w % 7]}</button>`).join('')}</div>
      <div class="small muted" style="margin-top:6px">${MS.tage.length === 7 ? 'Jeden Tag' : MS.tage.length ? `${MS.tage.length}× pro Woche` : 'Mindestens einen Tag wählen'}</div>`
    : `<div class="row" style="gap:8px;margin-top:10px;align-items:center"><span>Alle</span><input id="ms_alle" class="input" type="number" inputmode="numeric" min="2" max="60" value="${MS.alle}" style="width:76px" aria-label="Abstand in Tagen"><span>Tage, ab</span>
      <input id="ms_anker" class="input" type="date" value="${MS.anker}" style="flex:1;min-width:0" aria-label="Starttag"></div>
      <div class="small muted" style="margin-top:6px">Am Starttag zum ersten Mal, dann immer nach dieser Anzahl Tage.</div>`}`;
}
function mSuppSheet(D, x, loeschen) {
  const neu = !x; x = x || { name: '', menge: '', zeit: 'morgens' };
  if (!loeschen) MS = { art: x.alle > 1 ? 'alle' : 'wt', tage: [...(x.tage || [1, 2, 3, 4, 5, 6, 7])], alle: x.alle > 1 ? x.alle : 2, anker: x.anker || mHeute() };
  if (loeschen) return sheet(`<h2>${esc(x.name)} löschen?</h2><div class="muted small">Der Eintrag verschwindet aus der Liste. Was du bisher genommen hast, bleibt gespeichert.</div>
    <div class="btns" style="margin-top:14px"><button class="btn" data-h="msedit" data-id="${x.id}">Abbrechen</button><button class="btn primary" data-h="msdelja" data-id="${x.id}" style="background:var(--bad);border-color:var(--bad)">Löschen</button></div>`);
  sheet(`<h2>${neu ? 'Supplement hinzufügen' : 'Supplement ändern'}</h2>
    <div class="field" style="margin-top:12px"><label for="ms_n">Name</label><input id="ms_n" class="input" value="${esc(x.name)}" placeholder="z. B. Kreatin"></div>
    <div class="field" style="margin-top:10px"><label for="ms_m">Menge</label><input id="ms_m" class="input" value="${esc(x.menge)}" placeholder="z. B. 5 g oder 2 Kapseln"></div>
    <div class="field" style="margin-top:10px"><label>Wann</label><div class="row" style="gap:6px;flex-wrap:wrap">${M_ZEITEN.map((z) => `<button class="chip${z === x.zeit ? ' on' : ''}" data-h="mszeit" data-z="${z}" style="${z === x.zeit ? 'background:var(--accent);color:var(--accent-text);border-color:var(--accent)' : ''}">${z}</button>`).join('')}</div></div>
    <div class="field" style="margin-top:12px"><label>Wie oft</label><div id="msRh">${mRhythmus()}</div></div>
    <div class="btns" style="margin-top:16px">${neu ? '<button class="btn" data-close>Abbrechen</button>' : `<button class="btn" data-h="msdel" data-id="${x.id}" style="color:var(--bad)">Löschen</button>`}<button class="btn primary" data-h="mssave" data-id="${x.id || ''}">Speichern</button></div>`);
}

// ---------- Ziele und Rechner ----------
// Grundziel = gilt, wenn kein Essensplan aktiv ist (ein Plan hat eigene Ziele). Rechner füllt die Felder, gespeichert wird erst mit „Speichern“.
let mZ = null;
const M_ZF = [['kcal', 'kcal', ''], ['p', 'Protein', 'g'], ['c', 'Kohlenhydrate', 'g'], ['f', 'Fett', 'g']];
function mZiele(D) {
  const s = D.settings, z = mZ.ziel, pl = (D.mealPlans.list || []).find((x) => x.id === D.mealPlans.active);
  const feld = (k, l, v) => `<div class="field"><label for="z_${k}">${l}</label><input id="z_${k}" class="input" inputmode="numeric" value="${v}"></div>`;
  const geaendert = M_ZF.some(([k]) => z[k] !== s[k]) || z.water_goal_ml !== s.water_goal_ml;
  return `<section class="card">
    <div class="card-h"><h2>Grundziel pro Tag</h2></div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${M_ZF.map(([k, l]) => feld(k, l, z[k])).join('')}</div>
    <div class="small muted" id="zCheck" style="margin-top:6px"></div>
    <div class="field" style="margin-top:10px;max-width:50%"><label for="z_w">Wasser</label><div class="row" style="gap:4px"><input id="z_w" class="input" inputmode="decimal" value="${String(z.water_goal_ml / 1000).replace('.', ',')}"><span class="muted small">Liter</span></div></div>
    ${pl ? `<div class="small" style="margin-top:12px;padding:8px 10px;border-radius:8px;background:var(--accent-soft)">Aktiver Essensplan „${esc(pl.name)}“ hat eigene Ziele (${fmt(pl.ziel.kcal)} kcal). Das Grundziel gilt, wenn du ohne Plan trackst.</div>` : ''}
    <div class="btns" style="margin-top:12px"><button class="btn" data-h="mzreset" ${geaendert ? '' : 'disabled'}>Zurücksetzen</button><button class="btn primary" data-h="mzsave" ${geaendert ? '' : 'disabled'}>Speichern</button></div>
  </section>
  <section class="card">
    <div class="card-h"><h2>Ziel-Rechner</h2></div>
    <div class="small muted">Rechnet aus Gewicht, Größe, Alter und Aktivität deinen Bedarf. „Werte übernehmen“ trägt sie oben ein.</div>
    <div id="mRechner">${eRechnerHtml(D, mZ)}</div>
  </section>`;
}
function mZieleBinden(D, render) {
  const z = mZ.ziel, lese = () => { for (const [k] of M_ZF) { const v = Math.round(+document.getElementById('z_' + k).value || 0); if (v > 0) z[k] = v; } const w = parseFloat(document.getElementById('z_w').value.replace(',', '.')); if (w > 0) z.water_goal_ml = Math.round(w * 1000); };
  const pruef = () => { lese(); const k = z.p * 4 + z.c * 4 + z.f * 9, d = k - z.kcal;
    document.getElementById('zCheck').innerHTML = Math.abs(d) <= z.kcal * 0.03 ? `Makros ergeben ${fmt(k)} kcal, passt.` : `<span style="color:var(--warn)">Makros ergeben ${fmt(k)} kcal (${d > 0 ? '+' : ''}${fmt(d)} zum Ziel).</span>`;
    const s = D.settings, g = M_ZF.some(([q]) => z[q] !== s[q]) || z.water_goal_ml !== s.water_goal_ml;
    document.querySelectorAll('[data-h=mzsave],[data-h=mzreset]').forEach((b) => { b.disabled = !g; }); };
  document.querySelectorAll('[id^=z_]').forEach((i) => (i.oninput = pruef)); pruef();
  // Rechner trägt in die Felder ein (z_kcal …), danach neu zeichnen mit den Feldwerten
  eRechnerBinden(D, mZ, () => { lese(); const m = document.getElementById('main'), y = m.scrollTop; render(); m.scrollTop = y; });
}

// ---------- Einstellungen ----------
// Änderungen gelten sofort, mit Rückgängig. Darstellung bleibt im Gerät gespeichert.
export function themaSetzen(t) {
  const dunkel = t === 'dunkel' || (t === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  if (dunkel) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
}
const mThema = () => { try { return localStorage.getItem('ironlog_theme') || 'hell'; } catch (e) { return 'hell'; } };
function mEinst(D) {
  const P = D.profil, S = D.settings, seg = (h, wert, opts) => `<div class="seg">${opts.map(([k, l]) => `<button class="${wert === k ? 'on' : ''}" data-h="${h}" data-k="${k}">${l}</button>`).join('')}</div>`;
  const zeile = (l, inner, sub) => `<div class="li" style="gap:10px"><div class="body"><b>${l}</b>${sub ? `<div class="muted">${sub}</div>` : ''}</div>${inner}</div>`;
  const inp = (id, v, w, attr = 'inputmode="numeric"') => `<input class="input" style="width:${w}px;text-align:right" data-tc="${id}" value="${esc(v)}" ${attr}>`;
  let mail = ''; try { mail = localStorage.getItem('ironlog_email') || ''; } catch (e) { /* kein Speicher */ }
  return `<section class="card">
    <div class="card-h"><h2>Konto</h2></div>
    <div class="li" style="gap:10px"><div class="body"><b>${esc(mail || 'Angemeldet')}</b><div class="muted">Anmeldung per E-Mail-Code</div></div><button class="btn small" data-h="meabmelden">Abmelden</button></div>
    <div class="li" style="gap:10px"><div class="body"><b>Tour</b><div class="muted">Die App noch mal erklärt bekommen</div></div><button class="btn small" data-h="metour">Tour ansehen</button></div>
    <div class="li" style="gap:10px"><div class="body"><b>Start-Fragebogen</b><div class="muted">Ziel, Training, Wiegen, Wasser, Erinnerungen neu einstellen</div></div><button class="btn small" data-h="mestart">Ausfüllen</button></div>
    <div class="li" style="gap:10px"><div class="body"><b>Erklärungen je Bereich</b><div class="muted">Beim nächsten Öffnen erklärt sich jeder Bereich wieder</div></div><button class="btn small" data-h="metourreset">Wieder zeigen</button></div>
    <div class="li" style="gap:10px"><div class="body"><b>Konto löschen</b><div class="muted">Alle deine Daten endgültig löschen</div></div><button class="btn small" data-h="meloeschen" style="color:var(--bad);border-color:var(--bad)">Löschen</button></div>
  </section>
  <section class="card">
    <div class="card-h"><h2>Rechtliches</h2></div>
    <a class="li" href="datenschutz.html" style="gap:10px;color:inherit;text-decoration:none"><div class="body"><b>Datenschutz</b><div class="muted">Welche Daten wohin gehen</div></div><span class="muted">›</span></a>
    <a class="li" href="impressum.html" style="gap:10px;color:inherit;text-decoration:none"><div class="body"><b>Impressum</b></div><span class="muted">›</span></a>
  </section>
  <section class="card">
    <div class="card-h"><h2>Profil</h2><span class="meta">für den Rechner</span></div>
    ${seg('mesex', P.sex, [['m', 'Mann'], ['w', 'Frau']])}
    <div class="list" style="margin-top:6px">
      ${zeile('Größe', `<div class="row" style="gap:4px">${inp('cm', P.cm, 76)}<span class="muted small" style="width:22px">cm</span></div>`)}
      ${zeile('Alter', `<div class="row" style="gap:4px">${inp('alter', P.alter, 76)}<span class="muted small" style="width:22px">J.</span></div>`)}
    </div>
  </section>
  <section class="card">
    <div class="card-h"><h2>Zeiten</h2></div>
    <div class="list">
      ${zeile('Wiegen', inp('weigh_time', S.weigh_time, 104, 'type="time" lang="de"'), 'Morgens nüchtern · steht im Tagesplan')}
      <div class="li" style="gap:10px;flex-wrap:wrap"><div class="body"><b>Wiege-Tage</b><div class="muted">Nur an diesen Tagen im Tagesplan und als Erinnerung</div></div>
        <div class="row" style="gap:4px;flex-wrap:wrap">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t, k) => { const w = D.start && D.start.wiegetage, an = !Array.isArray(w) || w.includes(k); return `<button class="chip${an ? ' on' : ''}" data-h="mewtag" data-k="${k}" aria-pressed="${an}">${t}</button>`; }).join('')}</div></div>
      ${zeile('Training', inp('train_time', D.plan.time, 104, 'type="time" lang="de"'), 'Uhrzeit im Tagesplan an Trainingstagen')}
    </div>
  </section>
  <section class="card">
    <div class="card-h"><h2>Darstellung</h2></div>
    ${seg('methema', mThema(), [['hell', 'Hell'], ['dunkel', 'Dunkel'], ['system', 'Wie Gerät']])}
  </section>
  <section class="card">
    <div class="card-h"><h2>Einheiten</h2></div>
    ${zeile('Gewicht', `<div style="width:150px">${seg('meeinheit', eh(), [['kg', 'kg'], ['lb', 'lb']])}</div>`, 'Körpergewicht, Training, Kraft')}
    <div class="list">${zeile('Energie', '<span class="muted">kcal</span>')}${zeile('Woche', '<span class="muted">Mo–So</span>')}</div>
  </section>
  ${mInstallKarte()}`;
}
// App auf den Startbildschirm: Android/Chrome direkt per Knopf, iPhone mit kurzer Anleitung
const mInstalliert = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const mIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
function mInstallKarte() {
  const inhalt = mInstalliert() ? '<div class="muted">Iron Log ist installiert und startet vom Startbildschirm.</div>'
    : window.ironlogInstall ? '<div class="muted" style="margin-bottom:10px">Als eigene App auf den Startbildschirm, ohne Browserleiste, startet auch offline.</div><button class="btn primary block" data-h="meinstall">App installieren</button>'
    : mIos() ? '<div class="muted">In Safari unten auf <b>Teilen</b> (Quadrat mit Pfeil) tippen, dann <b>„Zum Home-Bildschirm“</b>.</div>'
    : '<div class="muted">Im Browser-Menü (⋮) auf <b>„App installieren“</b> oder <b>„Zum Startbildschirm hinzufügen“</b> tippen.</div>';
  return `<section class="card"><div class="card-h"><h2>App installieren</h2></div>${inhalt}</section>`;
}

// ---------- Erinnerungen ----------
const M_ER = [['wiegen', 'Wiegen'], ['training', 'Training'], ['mahlzeiten', 'Mahlzeiten'], ['wasser', 'Wasser'], ['supps', 'Supplements']];
function mErWann(D, k) {
  const E = D.erinnerungen[k];
  if (k === 'wiegen') return `${D.settings.weigh_time} · zur Wiegezeit`;
  if (k === 'training') return `${E.vorher ? `${mPlus(D.plan.time, -E.vorher)} · ${E.vorher} Min. vorher` : `${D.plan.time} · zum Start`} · nur an Trainingstagen`;
  if (k === 'mahlzeiten') return 'Zu jeder Mahlzeit im Essensplan';
  if (k === 'wasser') return `Alle ${E.alle} Std. von ${E.von} bis ${E.bis}`;
  const t = suppTermine(D).map((g) => g.t); return t.length ? `${t.join(' · ')} · zu den Einnahmezeiten` : 'Keine Supplements eingetragen';
}
// Karte „Auf diesem Handy“: Mitteilungen erlauben, Test senden (Nic 04.12.2026)
const M_MI = {
  vorschau: ['In der Vorschau gibt es keine Mitteilungen.', ''],
  installieren: ['Auf dem iPhone gehen Mitteilungen nur in der installierten App: in Safari auf <b>Teilen</b>, dann <b>„Zum Home-Bildschirm“</b>, und die App von dort öffnen.', ''],
  nein: ['Dieser Browser kann keine Mitteilungen. Nimm die installierte App oder Chrome/Safari.', ''],
  blockiert: ['Mitteilungen sind blockiert. In den Handy-Einstellungen bei Iron Log (Mitteilungen) erlauben, dann die App neu öffnen.', ''],
  aus: ['Noch aus. Einmal erlauben, dann kommen die Erinnerungen unten aufs Handy, auch wenn die App zu ist.', '<button class="btn primary block" data-h="mian">Mitteilungen erlauben</button>'],
  an: ['Eingeschaltet. Die Erinnerungen kommen zur Uhrzeit, aber nur, wenn es noch nicht erledigt ist.', '<div class="row" style="gap:8px"><button class="btn block" data-h="mitest" style="flex:1">Test senden</button><button class="btn ghost" data-h="miaus">Ausschalten</button></div>'],
};
function mMiKarte() {
  const [text, knopf] = M_MI[miStandJetzt()] || M_MI.aus;
  return `<section class="card"><div class="card-h"><h2>Auf diesem Handy</h2><span class="meta">${miStandJetzt() === 'an' ? 'an' : 'aus'}</span></div>
    <div class="muted"${knopf ? ' style="margin-bottom:12px"' : ''}>${text}</div>${knopf}</section>`;
}
function mErinnerungen(D) {
  const E = D.erinnerungen;
  return `${mMiKarte()}<section class="card">
    <div class="card-h"><h2>Mitteilungen</h2><span class="meta">${Object.values(E).filter((x) => x.an).length} aktiv</span></div>
    <div class="list">${M_ER.map(([k, l]) => `<div class="li">
      <span class="check${E[k].an ? ' on' : ''}" role="checkbox" aria-checked="${E[k].an}" tabindex="0" aria-label="Erinnerung ${l}" data-h="meran" data-k="${k}">${ic('check')}</span>
      <div class="body"${E[k].an ? '' : ' style="opacity:.55"'}><b>${l}</b><div class="muted">${mErWann(D, k)}</div></div>
      ${k === 'training' || k === 'wasser' ? `<button class="btn ghost small" data-h="meredit" data-k="${k}" aria-label="${l} einstellen">${ic('pen', 16)}</button>` : ''}</div>`).join('')}</div>
  </section>
  <div class="small muted" style="margin:0 4px">Uhrzeiten änderst du bei Einstellungen, im Essensplan und bei Supplements. Mahlzeiten-Erinnerungen kommen nur mit aktivem Essensplan.</div>`;
}
function mErSheet(D, k) {
  const E = D.erinnerungen[k], chips = (h, wert, opts) => `<div class="row" style="gap:6px;flex-wrap:wrap">${opts.map(([v, l]) => `<button class="chip${v === wert ? ' on' : ''}" data-h="${h}" data-v="${v}">${l}</button>`).join('')}</div>`;
  if (k === 'training') return sheet(`<h2>Training</h2><div class="muted small">Wann erinnern?</div><div style="margin-top:12px">${chips('mervor', E.vorher, [[0, 'Zum Start'], [15, '15 Min. vorher'], [30, '30 Min. vorher'], [60, '1 Std. vorher']])}</div>
    <button class="btn primary block" style="margin-top:16px" data-close>Fertig</button>`, true);
  sheet(`<h2>Wasser</h2><div class="muted small">Wie oft erinnern?</div><div style="margin-top:12px">${chips('meralle', E.alle, [[1, 'Jede Std.'], [2, 'Alle 2 Std.'], [3, 'Alle 3 Std.']])}</div>
    <div class="grid2" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">
      <div class="field"><label for="mer_von">Von</label><input id="mer_von" class="input" type="time" lang="de" value="${E.von}"></div>
      <div class="field"><label for="mer_bis">Bis</label><input id="mer_bis" class="input" type="time" lang="de" value="${E.bis}"></div></div>
    <button class="btn primary block" style="margin-top:16px" data-h="merwfertig">Fertig</button>`, true);
}

export function mehrAenderung(el, D, render) {
  if (mSeite === 'nachtragen') return nachtragenAenderung(el, D, render);
  const k = el.dataset.tc, v = el.value.trim(), P = D.profil, S = D.settings;
  const setze = (obj, key, neu, text) => { const alt = obj[key]; if (alt === neu) return; obj[key] = neu; render(); toast(text, () => { obj[key] = alt; }, render); };
  if (k === 'cm' || k === 'alter') { const n = Math.round(+v.replace(',', '.')); if (!(n > 0 && n < (k === 'cm' ? 250 : 110))) { render(); toast('Bitte eine gültige Zahl'); return; } setze(P, k, n, k === 'cm' ? `Größe ${n} cm` : `Alter ${n} Jahre`); }
  if (k === 'weigh_time' && /^\d\d:\d\d$/.test(v)) setze(S, 'weigh_time', v, `Wiegen um ${v}`);
  if (k === 'train_time' && /^\d\d:\d\d$/.test(v)) setze(D.plan, 'time', v, `Training um ${v}`);
}

export function mehrNach(D, render) { if (mSeite === 'ziele' && mZ) mZieleBinden(D, render); if (mSeite === 'bibliothek') bibliothekNach(); if (mSeite === 'ki') coachNach(); if (mSeite === 'erinnerungen') { const vor = miStandJetzt(); miPruefen().then((n) => { if (n !== vor && mSeite === 'erinnerungen') render(); }).catch(() => {}); } }

export function mehr(D) {
  if (mSeite === 'ziele') { if (!mZ) mZ = { ziel: { ...D.settings }, r: { kg: D.weight.today || D.weight.last || 80, ...D.profil } }; return mZiele(D); }
  if (mSeite === 'supps') return mSupps(D);
  if (mSeite === 'inj') return mInj(D);
  if (mSeite === 'einstellungen') return mEinst(D);
  if (mSeite === 'erinnerungen') return mErinnerungen(D);
  if (mSeite === 'nachtragen') return nachtragen(D);
  if (mSeite === 'bibliothek') return bibliothek(D);
  if (mSeite === 'rang') return mRangSeite(D);
  if (mSeite === 'ki') return coach(D);
  if (mSeite) return `<section class="card"><div class="empty"><b>Entwurf folgt</b>Diese Seite baue ich als Nächstes einzeln und zeige sie dir.</div></section>`;
  // Zwei ruhige Listen statt einer Karte je Gruppe (Nic 04.12.2026: weniger „KI-Look“)
  const G = M_GRUPPEN(D), haupt = G.filter((g) => g[0] !== 'Einstellungen').flatMap((g) => g[1]), einst = (G.find((g) => g[0] === 'Einstellungen') || [0, []])[1];
  const liste = (Z) => `<section class="card m-liste"><div class="list">${Z.map(([id, icon, name, sub]) => `
      <button class="li pick" data-h="mseite" data-a="${id}">
        <span class="m-ic">${ic(icon, 22)}</span>
        <div class="body"><b>${name}</b><div class="muted">${esc(sub)}</div></div>
        <span class="muted">${ic('chev', 16)}</span></button>`).join('')}</div></section>`;
  return liste(haupt) + liste(einst);
}

export function mehrAktion(el, D, render, go) {
  const h = el.dataset.h;
  if (mSeite === 'nachtragen' && /^n/.test(h)) return nachtragenAktion(el, D, render);
  if (mSeite === 'bibliothek' && /^b/.test(h)) return bibliothekAktion(el, D, render);
  if (mSeite === 'ki' && /^c/.test(h)) return coachAktion(el, D, render);
  if (h === 'mestart') return startFragebogen(D, render, (ok) => { if (ok) toast('App ist eingestellt'); });
  if (h === 'mewtag') {   // Wiege-Tage (Mo = 0), alle 7 = täglich
    const A = (D.start ||= {}), w = Array.isArray(A.wiegetage) ? [...A.wiegetage] : [0, 1, 2, 3, 4, 5, 6], k = +el.dataset.k, i = w.indexOf(k);
    if (i >= 0) { if (w.length === 1) return toast('Mindestens ein Wiege-Tag'); w.splice(i, 1); } else w.push(k);
    A.wiegetage = w.length === 7 ? null : w.sort(); render(); return;
  }
  if (h === 'mseite' && el.dataset.a === 'fortschritt') { go('fortschritt'); nachOben(); return; }
  if (h === 'mseite') { mZ = null; mSeite = el.dataset.a; render(); nachOben(); }
  const L = D.supps = D.supps || [], finde = () => L.find((x) => String(x.id) === el.dataset.id);
  if (h === 'mshak') { const x = finde(); x.heute = !x.heute; render(); }
  if (h === 'msneu') mSuppSheet(D, null);
  if (h === 'msedit') mSuppSheet(D, finde());
  if (h === 'mszeit') el.parentNode.querySelectorAll('.chip').forEach((c) => { const on = c === el; c.classList.toggle('on', on); c.style.cssText = on ? 'background:var(--accent);color:var(--accent-text);border-color:var(--accent)' : ''; });
  if (h === 'mssave') {
    const n = document.getElementById('ms_n').value.trim(), m = document.getElementById('ms_m').value.trim(), z = (document.querySelector('.sheet [data-h=mszeit].on') || {}).dataset?.z || 'morgens';
    if (!n) { document.getElementById('ms_n').focus(); return; }
    mRhLesen();
    if (MS.art === 'wt' && !MS.tage.length) { toast('Mindestens einen Wochentag wählen'); return; }
    const rh = MS.art === 'alle' ? { tage: [1, 2, 3, 4, 5, 6, 7], alle: Math.max(2, Math.min(60, MS.alle || 2)), anker: MS.anker || mHeute() } : { tage: [...MS.tage].sort(), alle: null, anker: null };
    const x = finde(), ziel = x || { id: Date.now(), heute: false, woche: [] };
    Object.assign(ziel, { name: n, menge: m, zeit: z }, rh);
    ziel.faellig = dsFaellig(ziel, mHeute());
    ziel.woche = [6, 5, 4, 3, 2, 1].map((v, i) => { const d = new Date(); d.setDate(d.getDate() - v); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return dsFaellig(ziel, iso) ? ((ziel.woche || [])[i] || 0) : null; });
    if (!x) L.push(ziel);
    closeSheet(); render(); toast(x ? 'Gespeichert' : `${n} hinzugefügt`);
  }
  if (h === 'msrart' || h === 'mswt') {
    mRhLesen();
    if (h === 'msrart') MS.art = el.dataset.k;
    else { const w = +el.dataset.w; MS.tage = MS.tage.includes(w) ? MS.tage.filter((t) => t !== w) : [...MS.tage, w]; }
    document.getElementById('msRh').innerHTML = mRhythmus();
  }
  if (h === 'msdel') mSuppSheet(D, finde(), true);
  if (h === 'msalle') { const X = mSuppL(D).filter((x) => x.zeit === el.dataset.z && x.faellig !== false), vorher = X.map((x) => x.heute), an = !X.every((x) => x.heute);
    X.forEach((x) => { x.heute = an; }); render(); toast(an ? `${mGross(el.dataset.z)}: alle genommen` : 'Wieder offen', () => X.forEach((x, i) => { x.heute = vorher[i]; }), render); }
  if (h === 'mihak') { const x = finde(); if (x) { x.heute = !x.heute; render(); if (x.heute) toast(`${x.name} erledigt`, () => { x.heute = false; }, render); } }
  if (h === 'mineu') mInjSheet(D, null);
  if (h === 'miedit') mInjSheet(D, finde());
  if (h === 'midel') mInjSheet(D, finde(), true);
  if (h === 'misave') {
    const g = (id) => document.getElementById(id).value.trim(), n = g('mi_n');
    if (!n) { document.getElementById('mi_n').focus(); toast('Bitte einen Namen eintragen'); return; }
    const menge = injMenge(g('mi_ml'), g('mi_mg'), g('mi_ie')), uhr = g('mi_u'), ab = g('mi_ab') || null, bis = g('mi_bis') || null;
    if (!menge) { document.getElementById('mi_ml').focus(); toast('Bitte die Menge eintragen (ml, mg oder IE)'); return; }
    if (!/^\d\d:\d\d$/.test(uhr)) { toast('Bitte eine Uhrzeit wählen'); return; }
    if (ab && bis && bis < ab) { toast('Das Ende liegt vor dem Start'); return; }
    mRhLesen();
    if (MS.art === 'wt' && !MS.tage.length) { toast('Mindestens einen Wochentag wählen'); return; }
    const rh = MS.art === 'alle' ? { tage: [1, 2, 3, 4, 5, 6, 7], alle: Math.max(2, Math.min(60, MS.alle || 2)), anker: MS.anker || mHeute() } : { tage: [...MS.tage].sort(), alle: null, anker: null };
    const x = finde(), ziel = x || { id: Date.now(), heute: false, woche: [], art: 'injektion', inj: true, zeit: 'abends' };
    if (x && (ab !== x.ab || bis !== x.bis)) ziel.zyk = null;   // eigener Zeitraum statt Zyklus der alten App
    Object.assign(ziel, { name: n, menge, uhr, ab, bis }, rh);
    ziel.faellig = dsFaellig(ziel, mHeute());
    if (!x) L.push(ziel);
    closeSheet(); render(); toast(x ? 'Gespeichert' : `${n} eingetragen`);
  }
  if (h === 'msdelja') { const i = L.findIndex((x) => String(x.id) === el.dataset.id), alt = L[i]; L.splice(i, 1); closeSheet(); render(); toast(`${alt.name} gelöscht`, () => L.splice(i, 0, alt), render); }
  if (h === 'mzsave') {
    const alt = { ...D.settings }; Object.assign(D.settings, { kcal: mZ.ziel.kcal, p: mZ.ziel.p, c: mZ.ziel.c, f: mZ.ziel.f, water_goal_ml: mZ.ziel.water_goal_ml }); render();
    toast(`Grundziel gespeichert: ${fmt(D.settings.kcal)} kcal`, () => { Object.assign(D.settings, alt); mZ.ziel = { ...alt }; }, render);
  }
  if (h === 'mzreset') { mZ.ziel = { ...D.settings }; render(); }
  if (h === 'mesex') { const alt = D.profil.sex; D.profil.sex = el.dataset.k; render(); if (alt !== D.profil.sex) toast(D.profil.sex === 'm' ? 'Mann' : 'Frau', () => { D.profil.sex = alt; }, render); }
  if (h === 'mian') { el.disabled = true; miEinschalten().then(() => { render(); toast('Mitteilungen an'); }, (e) => { render(); toast(e.message || 'Hat nicht geklappt'); }); return; }
  if (h === 'miaus') { miAusschalten().then(() => { render(); toast('Mitteilungen aus'); }, () => { render(); toast('Hat nicht geklappt'); }); return; }
  if (h === 'mitest') { el.disabled = true; miTest().then(() => { el.disabled = false; toast('Test gesendet, kommt gleich'); }, (e) => { el.disabled = false; toast(e.message); }); return; }
  if (h === 'meran') { const E = D.erinnerungen[el.dataset.k]; E.an = !E.an; render(); toast(`Erinnerung ${M_ER.find((x) => x[0] === el.dataset.k)[1]} ${E.an ? 'an' : 'aus'}`, () => { E.an = !E.an; }, render); }
  if (h === 'meredit') mErSheet(D, el.dataset.k);
  if (h === 'mervor') { D.erinnerungen.training.vorher = +el.dataset.v; mErSheet(D, 'training'); render(); }
  if (h === 'meralle') { D.erinnerungen.wasser.alle = +el.dataset.v; mErSheet(D, 'wasser'); render(); }
  if (h === 'merwfertig') { const E = D.erinnerungen.wasser, v = document.getElementById('mer_von').value, b = document.getElementById('mer_bis').value; if (v && b && v < b) { E.von = v; E.bis = b; closeSheet(); render(); } else toast('„Von“ muss vor „Bis“ liegen'); }
  if (h === 'meeinheit') { const alt = eh(); EINHEIT.lb = el.dataset.k === 'lb'; try { localStorage.setItem('ironlog_einheit', eh()); } catch (e) { /* kein Speicher */ } render(); if (alt !== eh()) toast(`Gewichte in ${eh()}`); }
  if (h === 'methema') { try { localStorage.setItem('ironlog_theme', el.dataset.k); } catch (e) { /* kein Speicher */ } themaSetzen(el.dataset.k); render(); }
  if (h === 'meinstall' && window.ironlogInstall) { const e = window.ironlogInstall; e.prompt(); e.userChoice.then((r) => { if (r.outcome === 'accepted') { window.ironlogInstall = null; render(); toast('Iron Log installiert'); } }); }
  if (h === 'metour' && window.ironlogTour) window.ironlogTour();
  if (h === 'metourreset') { tourZuruecksetzen(); try { localStorage.setItem('ironlog_tour', '1'); } catch (e) { /* kein Speicher */ } toast('Jeder Bereich erklärt sich beim nächsten Öffnen wieder'); }
  if (h === 'meabmelden') sheet(`<h2>Abmelden?</h2><div class="muted">Auf diesem Gerät wirst du abgemeldet. Deine Daten bleiben im Konto, mit deiner E-Mail kommst du jederzeit wieder rein.</div>
    <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" data-h="meabmeldenja">Abmelden</button></div>`);
  if (h === 'meabmeldenja') { closeSheet(); abmelden(); location.reload(); }
  // Konto löschen: zwei Bestätigungen (Nic 05.12.2026)
  if (h === 'meloeschen') sheet(`<h2>Konto löschen?</h2><div class="muted">Gelöscht werden <b>alle</b> deine Daten: Gewicht, Essen, Wasser, Training, Pläne, Fortschrittsfotos, Einstellungen und deine Anmeldung. Das lässt sich <b>nicht rückgängig</b> machen. Damit widerrufst du auch deine Einwilligung.</div>
    <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn" data-h="meloeschen2" style="color:var(--bad);border-color:var(--bad)">Weiter</button></div>`);
  if (h === 'meloeschen2') { closeSheet(); sheet(`<h2>Wirklich endgültig?</h2><div class="muted">Tippe zur Bestätigung <b>LÖSCHEN</b> ein.</div>
    <input class="input" id="me_loe" autocomplete="off" autocapitalize="characters" placeholder="LÖSCHEN" style="margin-top:10px;min-height:48px;font-size:17px;text-align:center">
    <div id="me_loe_f" role="alert" style="color:var(--bad);font-size:var(--fs-small);margin-top:6px"></div>
    <div class="btns" style="margin-top:12px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" data-h="meloeschenja" style="background:var(--bad);border-color:var(--bad)">Endgültig löschen</button></div>`); }
  if (h === 'meloeschenja') {
    const f = document.getElementById('me_loe_f'), w = (document.getElementById('me_loe') || {}).value || '';
    if (w.trim().toUpperCase().replace('OE', 'Ö') !== 'LÖSCHEN') { f.textContent = 'Bitte genau LÖSCHEN eintippen.'; return; }
    el.disabled = true; el.textContent = 'Wird gelöscht …';
    kontoLoeschen().then(() => { closeSheet(); location.reload(); }).catch((e) => { f.textContent = e.message; el.disabled = false; el.textContent = 'Endgültig löschen'; });
  }
  if (h === 'mzurueck') { mSeite = null; render(); nachOben(); }
}
