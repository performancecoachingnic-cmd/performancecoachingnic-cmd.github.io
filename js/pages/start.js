// Iron Log – Start-Fragebogen (Nic 05.12.2026). Eine Frage pro Bildschirm, jede überspringbar.
// Neue Konten sehen ihn nach der ersten Anmeldung, alle anderen unter Mehr → Einstellungen.
// Am Ende wird die App voreingestellt: Profil, Kalorien/Makros, Trainingsplan (Vorlage), Wiegen, Wasser, Fotos, Erinnerungen.
// Alle Namen beginnen mit st/ST (die Vorschau bündelt alle Module in einen Bereich).
import { esc, fmt, toast } from '../core.js';
import { eRechne_ziel, E_AKT, E_TEMPO } from './essen.js';
import { vorlagePlan } from '../data/vorlagen.js';
import { musAus, planHeute, heuteIso } from '../daten_training.js';
import { miEinschalten, miPruefen, miStandJetzt } from '../mitteilungen.js';

const ST_WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const ST_NUTZ = [['training', 'Training', 'Plan, Sätze, Fortschritt'], ['essen', 'Essen tracken', 'Kalorien und Makros, Foto oder Beschreibung'], ['plan', 'Essensplan & Meal Prep', 'Mahlzeiten mit Uhrzeit, Einkaufsliste'],
  ['supps', 'Supplements', 'Einnahme abhaken, Erinnerung'], ['fotos', 'Progress-Fotos', 'einmal pro Woche, gleiche Posen']];
const ST_STUFE = [['anfaenger', 'Anfänger', 'Weniger als 1 Jahr regelmäßig trainiert'], ['fortgeschritten', 'Fortgeschritten', '1–3 Jahre, kenne die Grundübungen'], ['profi', 'Profi', 'Über 3 Jahre, trainiere strukturiert']];
const ST_PLAN = [['vorschlag', 'Plan vorschlagen', 'Passend zu Tagen, Ort und Erfahrung, danach frei änderbar'], ['eigen', 'Ich habe schon einen', 'Du trägst ihn danach unter Training ein'], ['spaeter', 'Später', 'Erstmal ohne Plan starten']];
const ST_WIEG = [['7', 'Täglich', 'Empfohlen: der Wochenschnitt ist am genauesten', [0, 1, 2, 3, 4, 5, 6]], ['3', '3× pro Woche', 'z. B. Mo, Mi, Fr', [0, 2, 4]], ['1', '1× pro Woche', 'immer am selben Tag', [0]]];

let stEl = null, stI = 0, stS = null, stD = null, stFertig = null, stRender = null;

const stMontag = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const stKg = () => +stS.kg || 0;
const stRech = () => (stKg() && +stS.cm && +stS.alter ? eRechne_ziel({ kg: stKg(), cm: +stS.cm, alter: +stS.alter, sex: stS.sex, akt: +stS.akt, ziel: stS.ziel, tempo: stS.tempo, fett: (stD.profil || {}).fett || 0.7 }) : null);
const stHat = (k) => stS.nutzung.includes(k);

// Schritte: id, Bedingung, Inhalt
const ST_SCHRITTE = [
  ['name', () => true],
  ['koerper', () => true],
  ['ziel', () => true],
  ['tempo', () => stS.ziel !== 'halten'],
  ['alltag', () => true],
  ['kalorien', () => !!stRech()],
  ['nutzung', () => true],
  ['erfahrung', () => stHat('training')],
  ['plan', () => stHat('training')],
  ['vorschlag', () => stHat('training') && stS.planArt === 'vorschlag'],
  ['zeit', () => stHat('training') && stS.planArt !== 'spaeter'],
  ['wiegen', () => true],
  ['wasser', () => true],
  ['fotos', () => stHat('fotos')],
  ['erinnerungen', () => true],
  ['fertig', () => true],
];
const stAktiv = () => ST_SCHRITTE.filter((s) => s[1]());

const stKachel = (gruppe, wert, titel, text, an) => `<button type="button" class="st-kachel${an ? ' on' : ''}" data-st="${gruppe}" data-v="${esc(wert)}" aria-pressed="${!!an}"><b>${titel}</b>${text ? `<span>${text}</span>` : ''}</button>`;
const stFeld = (id, label, wert, extra = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" class="input" value="${esc(wert ?? '')}" ${extra}></div>`;
const stTage = (gruppe, liste) => `<div class="st-tage">${ST_WT.map((t, k) => `<button type="button" class="chip${liste.includes(k) ? ' on' : ''}" data-st="${gruppe}" data-v="${k}" aria-pressed="${liste.includes(k)}">${t}</button>`).join('')}</div>`;

function stInhalt(id) {
  const r = stRech();
  switch (id) {
    case 'name': return `<h1>Willkommen bei Iron Log</h1><p>Ein paar kurze Fragen, dann ist die App für dich eingestellt. Jede Frage kannst du überspringen und alles später ändern.</p>
      ${stFeld('st_name', 'Wie heißt du?', stS.name, 'autocomplete="given-name" placeholder="Vorname"')}`;
    case 'koerper': return `<h1>Deine Körperdaten</h1><p>Damit rechnet die App deinen Kalorienbedarf.</p>
      <div class="st-reihe">${stKachel('sex', 'm', 'Mann', '', stS.sex === 'm')}${stKachel('sex', 'w', 'Frau', '', stS.sex === 'w')}</div>
      <div class="grid2" style="gap:10px;margin-top:12px">${stFeld('st_alter', 'Alter', stS.alter, 'inputmode="numeric" placeholder="Jahre"')}${stFeld('st_cm', 'Größe (cm)', stS.cm, 'inputmode="numeric" placeholder="z. B. 180"')}
      ${stFeld('st_kg', 'Gewicht (kg)', stS.kg ? fmt(stS.kg, 1) : '', 'inputmode="decimal" placeholder="z. B. 85"')}${stFeld('st_zielkg', 'Zielgewicht (optional)', stS.zielkg ? fmt(stS.zielkg, 1) : '', 'inputmode="decimal" placeholder="kg"')}</div>`;
    case 'ziel': return `<h1>Was ist dein Ziel?</h1><div class="st-liste">${stKachel('ziel', 'ab', 'Abnehmen', 'Fett verlieren, Muskeln halten', stS.ziel === 'ab')}${stKachel('ziel', 'halten', 'Gewicht halten', 'Fitter werden, Form verbessern', stS.ziel === 'halten')}${stKachel('ziel', 'auf', 'Muskeln aufbauen', 'Mit leichtem Überschuss', stS.ziel === 'auf')}</div>`;
    case 'tempo': return `<h1>Wie schnell?</h1><div class="st-liste">${E_TEMPO[stS.ziel].filter((t) => t[2]).map(([k, l, v]) => stKachel('tempo', k, l + (k === 'normal' ? ' (empfohlen)' : ''), stS.ziel === 'ab' ? `${fmt(v, 2)} % deines Gewichts pro Woche${stKg() ? ` · ca. ${fmt(stKg() * v / 100, 2)} kg` : ''}` : `+${v} kcal über deinem Bedarf`, stS.tempo === k)).join('')}</div>`;
    case 'alltag': return `<h1>Wie aktiv ist dein Alltag?</h1><p>Training mitgerechnet.</p><div class="st-liste">${E_AKT.map(([f, l, t]) => stKachel('akt', String(f), l, t, +stS.akt === f)).join('')}</div>`;
    case 'kalorien': return `<h1>Dein Tagesziel</h1><div class="card st-ergebnis"><div class="between"><span>Grundumsatz</span><b class="tab">${fmt(r.gu)} kcal</b></div><div class="between"><span>Bedarf mit Alltag</span><b class="tab">${fmt(r.tdee)} kcal</b></div>
      <div class="between" style="margin-top:8px"><span>Dein Ziel</span><b class="tab" style="font-size:24px">${fmt(r.kcal)} kcal</b></div>
      <div class="grid3 tab" style="margin-top:10px;text-align:center"><div><b>${r.p} g</b><div class="small muted">Protein</div></div><div><b>${r.c} g</b><div class="small muted">Kohlenhydrate</div></div><div><b>${r.f} g</b><div class="small muted">Fett</div></div></div>
      ${r.begrenzt ? `<div class="small" style="margin-top:8px;color:var(--bad,#c0392b)">${r.begrenzt}. Wähl lieber ein langsameres Tempo.</div>` : ''}</div>
      <p class="small">Änderbar unter Mehr → Ziele und Rechner.</p>`;
    case 'nutzung': return `<h1>Wofür nutzt du die App?</h1><p>Mehrere möglich. Das Gewählte bekommt Erinnerungen, der Rest bleibt trotzdem erreichbar.</p><div class="st-liste">${ST_NUTZ.map(([k, l, t]) => stKachel('nutzung', k, l, t, stHat(k))).join('')}</div>`;
    case 'erfahrung': return `<h1>Wie viel Trainingserfahrung hast du?</h1><div class="st-liste">${ST_STUFE.map(([k, l, t]) => stKachel('stufe', k, l, t, stS.stufe === k)).join('')}</div>`;
    case 'plan': return `<h1>Trainingsplan</h1><div class="st-liste">${ST_PLAN.map(([k, l, t]) => stKachel('planArt', k, l, t, stS.planArt === k)).join('')}${stD.plan.days.length ? stKachel('planArt', 'behalten', `„${esc(stD.plan.name || 'Mein Plan')}“ behalten`, 'Dein jetziger Plan bleibt aktiv', stS.planArt === 'behalten') : ''}</div>`;
    case 'vorschlag': {
      const v = vorlagePlan(stS.tage, stS.ort, stS.stufe);
      return `<h1>Dein Plan-Vorschlag</h1><div class="st-reihe">${stKachel('ort', 'studio', 'Fitnessstudio', '', stS.ort === 'studio')}${stKachel('ort', 'zuhause', 'Zuhause', 'Kurzhanteln', stS.ort === 'zuhause')}</div>
        <div class="field" style="margin-top:12px"><label>Wie oft pro Woche?</label><div class="st-tage">${[2, 3, 4, 5, 6].map((n) => `<button type="button" class="chip${+stS.tage === n ? ' on' : ''}" data-st="tage" data-v="${n}">${n}×</button>`).join('')}</div></div>
        <div class="card st-ergebnis" style="margin-top:12px"><b>${esc(v.name)}</b>${v.days.map((d, k) => `<div class="between small" style="margin-top:4px"><span>${ST_WT[k]}</span><span class="${d.rest_day ? 'muted' : ''}">${d.rest_day ? 'Ruhetag' : `${esc(d.name)} · ${d.ex.length} Übungen`}</span></div>`).join('')}</div>
        <p class="small">Übungen, Sätze und Tage kannst du danach unter Training → Plan bearbeiten ändern.</p>`;
    }
    case 'zeit': return `<h1>Wann trainierst du meistens?</h1><p>Steht im Tagesplan, die Erinnerung kommt vorher.</p>${stFeld('st_tzeit', 'Uhrzeit', stS.tzeit, 'type="time" lang="de" style="max-width:160px"')}`;
    case 'wiegen': return `<h1>Wie oft willst du dich wiegen?</h1><div class="st-liste">${ST_WIEG.map(([k, l, t]) => stKachel('wieg', k, l, t, stS.wieg === k)).join('')}</div>
      <div class="field" style="margin-top:12px"><label>An diesen Tagen</label>${stTage('wtag', stS.wtage)}</div>
      <div style="margin-top:10px">${stFeld('st_wzeit', 'Uhrzeit (morgens nüchtern)', stS.wzeit, 'type="time" lang="de" style="max-width:160px"')}</div>`;
    case 'wasser': return `<h1>Wie viel Wasser am Tag?</h1><p>${stKg() ? `Vorschlag für ${fmt(stKg(), 1)} kg: rund 35 ml pro kg.` : 'Rund 35 ml pro kg Körpergewicht.'}</p>
      <div class="st-wasser"><button type="button" class="btn" data-st="wasser" data-v="-250" aria-label="250 ml weniger">−</button><b class="tab">${fmt(stS.wasser / 1000, 2)} l</b><button type="button" class="btn" data-st="wasser" data-v="250" aria-label="250 ml mehr">+</button></div>`;
    case 'fotos': return `<h1>Progress-Fotos</h1><p>Einmal pro Woche, gleicher Tag, gleiches Licht, nüchtern nach dem Wiegen.</p>
      <div class="field"><label>Wochentag</label>${stTage('ftag', [stS.ftag])}</div><div style="margin-top:10px">${stFeld('st_fzeit', 'Uhrzeit', stS.fzeit, 'type="time" lang="de" style="max-width:160px"')}</div>`;
    case 'erinnerungen': {
      const mi = miStandJetzt(), L = [['wiegen', 'Wiegen'], ...(stHat('training') ? [['training', 'Training']] : []), ...(stHat('plan') ? [['mahlzeiten', 'Mahlzeiten']] : []), ['wasser', 'Wasser trinken'], ...(stHat('supps') ? [['supps', 'Supplements']] : [])];
      return `<h1>Erinnerungen</h1><p>Woran soll dich die App erinnern?</p><div class="st-liste">${L.map(([k, l]) => stKachel('erin', k, l, '', stS.erin.includes(k))).join('')}</div>
        <div class="card st-ergebnis" style="margin-top:12px">${mi === 'an' ? '<b>✓ Mitteilungen sind eingeschaltet</b>'
          : mi === 'installieren' ? '<b>Mitteilungen</b><div class="small muted">Auf dem iPhone gehen Mitteilungen nur, wenn Iron Log auf dem Home-Bildschirm liegt (Safari → Teilen → Zum Home-Bildschirm).</div>'
          : mi === 'blockiert' ? '<b>Mitteilungen blockiert</b><div class="small muted">In den Handy-Einstellungen bei Iron Log erlauben.</div>'
          : mi === 'nein' || mi === 'vorschau' ? '<b>Mitteilungen</b><div class="small muted">Gehen in dieser Ansicht nicht. Später unter Mehr → Erinnerungen.</div>'
          : '<b>Mitteilungen aufs Handy</b><div class="small muted">Damit die Erinnerungen auch ankommen, wenn die App zu ist.</div><button type="button" class="btn primary block" data-st="mian" style="margin-top:10px">Mitteilungen einschalten</button>'}</div>`;
    }
    case 'fertig': {
      const v = stS.planArt === 'vorschlag' && stHat('training') ? vorlagePlan(stS.tage, stS.ort, stS.stufe) : null;
      return `<h1>${stS.name ? `Alles klar, ${esc(stS.name)}!` : 'Alles klar!'}</h1><p>So wird die App eingestellt:</p><div class="card st-ergebnis">
        ${r ? `<div class="between"><span>Tagesziel</span><b>${fmt(r.kcal)} kcal · P ${r.p} g</b></div>` : ''}
        ${v ? `<div class="between"><span>Trainingsplan</span><b>${esc(v.name)}</b></div>` : ''}
        ${stHat('training') && stS.planArt !== 'spaeter' ? `<div class="between"><span>Training</span><b>${stS.tzeit} Uhr</b></div>` : ''}
        <div class="between"><span>Wiegen</span><b>${stS.wtage.length === 7 ? 'täglich' : stS.wtage.map((k) => ST_WT[k]).join(', ')} · ${stS.wzeit}</b></div>
        <div class="between"><span>Wasser</span><b>${fmt(stS.wasser / 1000, 2)} l</b></div>
        ${stHat('fotos') ? `<div class="between"><span>Fotos</span><b>${ST_WT[stS.ftag]} · ${stS.fzeit}</b></div>` : ''}
        <div class="between"><span>Erinnerungen</span><b>${stS.erin.length ? stS.erin.length + ' an' : 'aus'}</b></div></div>`;
    }
  }
  return '';
}

// Eingaben des aktuellen Schritts übernehmen; false = noch nicht gültig
function stLesen(id) {
  const v = (x) => { const e = document.getElementById(x); return e ? e.value.trim() : ''; }, z = (x) => parseFloat(v(x).replace(',', '.'));
  if (id === 'name') stS.name = v('st_name').slice(0, 40);
  if (id === 'koerper') {
    const a = parseInt(v('st_alter')), c = parseInt(v('st_cm')), k = z('st_kg'), zk = z('st_zielkg');
    if (v('st_alter') && !(a >= 14 && a <= 99)) return 'Bitte ein Alter zwischen 14 und 99 eintragen';
    if (v('st_cm') && !(c >= 120 && c <= 230)) return 'Bitte die Größe in cm eintragen';
    if (v('st_kg') && !(k >= 35 && k <= 300)) return 'Bitte das Gewicht in kg eintragen';
    stS.alter = a || null; stS.cm = c || null; stS.kg = k || null; stS.zielkg = zk >= 35 && zk <= 300 ? zk : null;
    if (k && !stS.wasserSelbst) stS.wasser = Math.round(k * 35 / 250) * 250;
  }
  if (id === 'zeit' && /^\d\d:\d\d$/.test(v('st_tzeit'))) stS.tzeit = v('st_tzeit');
  if (id === 'wiegen') { if (/^\d\d:\d\d$/.test(v('st_wzeit'))) stS.wzeit = v('st_wzeit'); if (!stS.wtage.length) return 'Bitte mindestens einen Tag wählen'; }
  if (id === 'fotos' && /^\d\d:\d\d$/.test(v('st_fzeit'))) stS.fzeit = v('st_fzeit');
  return null;
}

function stZeigen() {
  const A = stAktiv(); stI = Math.max(0, Math.min(stI, A.length - 1));
  const id = A[stI][0], letzt = stI === A.length - 1;
  stEl.innerHTML = `<div class="st-kopf"><button type="button" class="btn ghost small" data-st="zurueck" ${stI ? '' : 'style="visibility:hidden"'} aria-label="Zurück">‹ Zurück</button>
      <div class="st-balken" role="progressbar" aria-valuenow="${stI + 1}" aria-valuemax="${A.length}"><i style="width:${Math.round((stI + 1) / A.length * 100)}%"></i></div>
      <button type="button" class="btn ghost small" data-st="ueberspringen" ${letzt ? 'style="visibility:hidden"' : ''}>Überspringen</button></div>
    <div class="st-inhalt">${stInhalt(id)}</div>
    <div class="st-fuss"><button type="button" class="btn primary block" data-st="weiter">${letzt ? 'Los geht’s' : 'Weiter'}</button></div>`;
  stEl.querySelector('.st-inhalt').scrollTop = 0;
}

function stKlick(ev) {
  const b = ev.target.closest('[data-st]'); if (!b) return;
  const g = b.dataset.st, val = b.dataset.v, A = stAktiv(), id = A[stI][0];
  if (g === 'weiter') { const f = stLesen(id); if (f) return toast(f); if (stI === A.length - 1) return stAnwenden(); stI++; return stZeigen(); }
  if (g === 'ueberspringen') { stI++; return stZeigen(); }
  if (g === 'zurueck') { stLesen(id); stI--; return stZeigen(); }
  if (g === 'mian') { miEinschalten().then(() => stZeigen()).catch((e) => { toast(e.message); stZeigen(); }); return; }
  stLesen(id);   // Felder nicht verlieren, wenn neu gezeichnet wird
  if (['sex', 'ziel', 'tempo', 'stufe', 'planArt', 'ort'].includes(g)) stS[g] = val;
  if (g === 'akt') stS.akt = +val;
  if (g === 'tage') stS.tage = +val;
  if (g === 'nutzung' || g === 'erin') { const L = g === 'nutzung' ? stS.nutzung : stS.erin, i = L.indexOf(val); if (i >= 0) L.splice(i, 1); else L.push(val); }
  if (g === 'wieg') { stS.wieg = val; stS.wtage = [...ST_WIEG.find((x) => x[0] === val)[3]]; }
  if (g === 'wtag') { const k = +val, i = stS.wtage.indexOf(k); if (i >= 0) stS.wtage.splice(i, 1); else stS.wtage.push(k); stS.wtage.sort(); stS.wieg = String(stS.wtage.length); }
  if (g === 'ftag') stS.ftag = +val;
  if (g === 'wasser') { stS.wasser = Math.max(1000, Math.min(8000, stS.wasser + +val)); stS.wasserSelbst = true; }
  if (g === 'ziel' && stS.ziel === 'halten') stS.tempo = 'normal';
  if (g === 'nutzung') {   // Erinnerungen folgen der Auswahl
    const zu = { training: 'training', mahlzeiten: 'plan', supps: 'supps' };
    stS.erin = stS.erin.filter((k) => !zu[k] || stHat(zu[k]));
    for (const [k, n] of Object.entries(zu)) if (n === val && stHat(n) && !stS.erin.includes(k)) stS.erin.push(k);
  }
  // Auswahl-Fragen mit genau einer Antwort gehen gleich weiter
  if (['ziel', 'tempo', 'akt', 'stufe', 'planArt'].includes(g)) { stI++; return stZeigen(); }
  stZeigen();
}

// Alles in die App übernehmen
function stAnwenden() {
  const D = stD, r = stRech(), P = D.profil || (D.profil = {});
  Object.assign(P, { ...(stS.sex ? { sex: stS.sex } : {}), ...(stS.alter ? { alter: stS.alter } : {}), ...(stS.cm ? { cm: stS.cm } : {}), akt: stS.akt, ziel: stS.ziel, tempo: stS.tempo });
  if (r) Object.assign(D.settings, { kcal: r.kcal, p: r.p, c: r.c, f: r.f });
  if (stS.kg && Math.abs(stS.kg - (D.weight.today || D.weight.last || 0)) > 0.05) D.weight.today = Math.round(stS.kg * 100) / 100;   // aktuelles Gewicht = heute gewogen
  // Trainingsplan aus Vorlage: der bisherige Plan bleibt unter „Alle Pläne“
  if (stHat('training') && stS.planArt === 'vorschlag') {
    const v = vorlagePlan(stS.tage, stS.ort, stS.stufe), set = 'p' + Math.random().toString(36).slice(2, 7), Pl = D.plan;
    if (Pl.days.length) (Pl.others ||= []).unshift({ set: Pl.set, name: Pl.name, days: Pl.days });
    Pl.set = set; Pl.name = v.name;
    Pl.days = v.days.map((d) => ({ no: d.no, name: d.name, rest_day: d.rest_day, last: null, ex: d.ex.map((e) => ({ name: e.name, mus: musAus(e.name), sets: e.sets, lo: e.lo, hi: e.hi, inc: 2.5, rest: e.rest, last: null })) }));
    Pl.rot = { set, anchor_date: stMontag(), anchor_day: 1, skip: [], jumps: [], tausch: null }; Pl.override = null;   // Tag 1 = Montag
    planHeute(D);
  }
  if (stHat('training') && stS.planArt !== 'spaeter') D.plan.time = stS.tzeit;
  D.settings.weigh_time = stS.wzeit; D.settings.water_goal_ml = stS.wasser;
  if (stHat('fotos')) { D.settings.photo_day = stS.ftag + 1; D.settings.photo_time = stS.fzeit; }
  const E = D.erinnerungen || (D.erinnerungen = {});
  for (const k of ['wiegen', 'training', 'mahlzeiten', 'wasser', 'supps']) E[k] = { ...(E[k] || {}), an: stS.erin.includes(k) };
  D.start = { datum: heuteIso(), name: stS.name || '', zielkg: stS.zielkg, nutzung: [...stS.nutzung], wiegetage: stS.wtage.length === 7 ? null : [...stS.wtage], fotos: stHat('fotos'), stufe: stS.stufe, ort: stS.ort };
  D.startZeigen = false;
  stSchliessen(true);
}

function stSchliessen(fertig) {
  if (stEl) stEl.remove(); stEl = null;
  if (stRender) stRender();
  const f = stFertig; stFertig = null; if (f) f(fertig);
}

export const startOffen = () => !!stEl;
export function startFragebogen(D, render, fertig) {
  if (stEl) return;
  stD = D; stRender = render; stFertig = fertig; stI = 0;
  const A = D.start || {}, P = D.profil || {}, E = D.erinnerungen || {}, kg = D.weight.today || D.weight.last || null;
  const nutz = A.nutzung || ['training', 'essen', ...(D.mealPlans && D.mealPlans.active ? ['plan'] : []), ...((D.supps || []).length ? ['supps'] : []), ...(A.fotos ? ['fotos'] : [])];
  stS = { name: A.name || '', sex: P.sex || 'm', alter: P.alter || null, cm: P.cm || null, kg, zielkg: A.zielkg || null, ziel: P.ziel || 'ab', tempo: P.tempo && P.tempo !== 'eigen' ? P.tempo : 'normal', akt: P.akt || 1.55,
    nutzung: nutz, stufe: A.stufe || 'fortgeschritten', planArt: D.plan.days.length ? 'behalten' : 'vorschlag', ort: A.ort || 'studio', tage: Math.max(2, Math.min(6, D.plan.days.filter((d) => !d.rest_day).length || 3)), tzeit: D.plan.time || '17:30',
    wtage: A.wiegetage ? [...A.wiegetage] : [0, 1, 2, 3, 4, 5, 6], wzeit: D.settings.weigh_time || '07:00', wasser: D.settings.water_goal_ml || (kg ? Math.round(kg * 35 / 250) * 250 : 3000),
    ftag: ((D.settings.photo_day || 7) - 1), fzeit: D.settings.photo_time || '10:15', erin: Object.keys(E).filter((k) => E[k] && E[k].an) };
  if (!stS.erin.length) stS.erin = ['wiegen', 'training', 'wasser'];
  stS.wieg = String(stS.wtage.length);
  if (!A.datum && kg) stS.wasser = Math.round(kg * 35 / 250) * 250;
  stEl = document.createElement('div'); stEl.id = 'start'; stEl.setAttribute('role', 'dialog'); stEl.setAttribute('aria-modal', 'true'); stEl.setAttribute('aria-label', 'Start-Fragebogen');
  stEl.addEventListener('click', stKlick);
  document.body.appendChild(stEl);
  miPruefen().then(stZeigen, stZeigen);
}
