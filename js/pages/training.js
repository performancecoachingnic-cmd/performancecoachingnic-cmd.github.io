// Iron Log – Seite „Training“ (Aufbau von Nic abgenommen, 03.12.2026)
// Übersicht: Heute dran (Starten · Anderer Tag · Fällt aus) · Trainingsplan der Woche · Plan bearbeiten.
// Tag: Übungen aufklappbar, „letztes Mal“ je Satz, Ziel heute (Doppelte Progression), Zusatzsatz, Überspringen,
// Full Stack, Notiz, Satzpause je Übung (nur wenn im Plan festgelegt), Training beenden + Zusammenfassung.
import { heuteIso } from '../daten_training.js';
import { ICON } from '../icons.js';
import { esc, fmt, toast, sheet, closeSheet, eh, zuAnz, vonAnz, nachOben } from '../core.js';
import { muskelStudio, muskelStudioNach } from './fortschritt.js';
import { PUI, plan, planKopf, planAktion, planAenderung, planOeffnen } from './plan.js';

const UI = { day: null, open: null, restEnd: 0, restT: 0 };
// Gewichte in kg gespeichert, Anzeige in kg oder lb (lb auf 0,1 gerundet)
const kgZahl = (w) => { const a = Math.round(zuAnz(w) * (eh() === 'lb' ? 10 : 100)) / (eh() === 'lb' ? 10 : 100); return fmt(a, a % 1 ? (Math.round(a * 100) % 10 ? 2 : 1) : 0); };
const kg = (w) => (+w === 0 ? 'FS' : kgZahl(w));
const kgUnit = (w) => (+w === 0 ? 'FS' : kg(w) + ' ' + eh());
const dShort = (iso) => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }) : '';
const dayOf = (D, no) => D.plan.days.find((d) => d.no === no);
// Läuft noch eine Einheit von gestern (über Mitternacht), ist ihr Tag weiter „heute dran“, bis sie beendet ist
export const offenVonGestern = (D) => !!(D.session && !D.session.finished && D.session.datum && D.session.datum < heuteIso() && Object.values(D.session.sets || {}).some((l) => l.length));
export const heuteTagNr = (D) => (offenVonGestern(D) ? D.session.day : D.plan.override ?? D.plan.today);

// Für die Heute-Seite: was heute im Training dran ist
export function trainingHeute(D) {
  const d = dayOf(D, heuteTagNr(D));
  if (!d || d.rest_day || D.plan.skipped) return null;
  return { time: D.plan.time, day_no: d.no, name: d.name, exercises: d.ex.length, done: !!(D.session && D.session.day === d.no && D.session.finished) };
}
export function trainingOeffnen(D) { UI.day = heuteTagNr(D); UI.open = null; }

// Ziel heute aus dem letzten Mal (Doppelte Progression)
function ziel(e, i) {
  const b = e.last && (e.last[i] || e.last[e.last.length - 1]);
  if (!b) return null;
  const [w, r] = b;
  if (e.fs) return { w, r, up: false, why: 'Full Stack, keine Steigerung' };
  if (!(w > 0)) return { w: 0, r: r + 1, up: false };
  if (r >= e.hi) return { w: Math.round((w + e.inc) * 100) / 100, r: e.lo, up: true };
  return { w, r: r + 1, up: false };
}
const rows = (D, e) => (D.session && D.session.sets[e.name]) || [];
const total = (D, e) => Math.max(e.sets + ((D.session && D.session.extra[e.name]) || 0), rows(D, e).length, 1);

// ---------- Kopf ----------
// Unterzeile: Planname und was heute dran ist (Nic 04.12.2026: „Runde mit 6 Tagen“ war unklar)
function trKopfSub(D) {
  const d = dayOf(D, heuteTagNr(D)), heute = D.plan.skipped ? 'heute frei' : !d ? '' : d.rest_day ? 'heute Ruhetag' : `heute Tag ${d.no}: ${esc(d.name)}`;
  return [D.plan.name ? esc(D.plan.name) : '', heute].filter(Boolean).join(' · ');
}
export function trainingKopf(D) {
  if (PUI.on) return planKopf(D);
  if (UI.day == null) return { title: 'Training', sub: D.plan.days.length ? trKopfSub(D) : 'Noch kein Plan' };
  const d = dayOf(D, UI.day), s = D.session && D.session.day === d.no ? D.session : null;
  const n = s ? Object.values(s.sets).flat().filter((x) => !x.skip).length : 0, all = d.ex.reduce((a, e) => a + e.sets, 0);
  return {
    title: `Tag ${d.no}: ${esc(d.name)}`,
    sub: s && s.finished ? 'Erledigt' : s ? `Läuft · ${n} / ${all} Sätze` : `${d.ex.length} Übungen · ${all} Sätze`,
    right: UI.restEnd ? `<button class="right" data-t="restStop" aria-label="Satzpause beenden"><span id="restV">${restText()}</span><small>Pause</small></button>` : '',
  };
}

// ---------- Übersicht ----------
function uebersicht(D) {
  if (!D.plan.days.length) return `<section class="card key"><div class="empty" style="padding:14px 6px"><b>Noch kein Trainingsplan</b>Leg deinen Plan an: Tage, Übungen, Sätze. Du kannst auch Übungen aus der Bibliothek übernehmen.</div>
    <button class="btn primary block" data-t="edit">Plan erstellen</button></section>`;
  const nr = heuteTagNr(D), d = dayOf(D, nr), s = D.session && D.session.day === nr ? D.session : null;
  let held;
  if (D.plan.skipped) held = `<section class="card key"><div class="card-h"><h2>Heute</h2></div><b>Training fällt aus</b>
      <div class="muted small">Der Plan rutscht einen Tag nach hinten. Morgen ist Tag ${d.no}: ${esc(d.name)}.</div>
      <button class="btn block" data-t="unskip" style="margin-top:12px">Rückgängig</button></section>`;
  else if (d.rest_day) held = `<section class="card key"><div class="card-h"><h2>Heute dran</h2><span class="meta">Tag ${d.no}</span></div><b>Ruhetag</b><div class="muted small">Erholung gehört zum Training.</div>
      <button class="btn block" data-t="other" style="margin-top:12px">Anderer Tag</button></section>`;
  else held = `<section class="card key">
      <div class="card-h"><h2>Heute dran</h2><span class="meta">Tag ${d.no}${D.plan.override != null ? ' · getauscht' : ''}</span></div>
      <b>${esc(d.name)}</b><div class="muted small">${d.ex.length} Übungen · ca. ${D.plan.time}${s ? (s.finished ? ' · erledigt' : ' · läuft') : ''}</div>
      <button class="btn primary block" data-t="open" data-no="${d.no}" style="margin-top:12px">${s ? (s.finished ? 'Ansehen' : 'Weiter') : 'Training starten'}</button>
      ${s ? '' : `<div class="btns" style="margin-top:8px"><button class="btn" data-t="other">Anderer Tag</button><button class="btn" data-t="skip">Fällt aus</button></div>`}
      ${D.plan.override != null && !s ? `<button class="btn ghost small" data-t="unoverride" style="margin-top:6px">Tausch rückgängig</button>` : ''}
    </section>`;

  return `${held}
  <section class="card">
    <div class="card-h"><h2>Trainingsplan</h2><span class="meta">${D.plan.days.length} Tage, dann von vorn</span></div>
    <div class="list">${D.plan.days.map((x) => `
      <div class="li" data-t="open" data-no="${x.no}" style="cursor:pointer"><span class="time">Tag ${x.no}</span>
        <div class="body"><b>${esc(x.name)}</b>${x.no === nr && !D.plan.skipped ? '<span class="badge accent tag">Heute</span>' : ''}
          <div class="muted">${x.rest_day ? 'Ruhetag' : `${x.ex.length} Übungen`}${x.last ? ` · zuletzt ${dShort(x.last)}` : ''}</div></div>
        <span class="chev">${ICON.chev.replace('<svg', '<svg width="20" height="20"')}</span></div>`).join('')}
    </div>
  </section>
  <button class="btn block" data-t="edit">Plan bearbeiten</button>
  ${muskelStudio(D)}`;
}

// ---------- Ein Trainingstag ----------
function uebung(D, e, fertig) {
  const rs = rows(D, e), n = total(D, e), open = UI.open.has(e.name), done = rs.filter((x) => !x.skip).length;
  const zs = Array.from({ length: n }, (_, k) => ziel(e, k)), up = zs.some((z) => z && z.up);
  const lastTxt = e.last ? e.last.map(([w, r]) => `${kg(w)} × ${r}`).join(' · ') : 'noch nie gemacht';
  let sets = '';
  for (let k = 0; k < n; k++) {
    const r = rs[k], z = zs[k], l = e.last && e.last[k];
    const lastLine = `<span></span><span class="last">${l ? `letztes Mal ${kgUnit(l[0])} × ${l[1]}` : 'letztes Mal –'}${!r && z && !fertig ? ` · Ziel <b>${kgUnit(z.w)} × ${z.r}</b>` : ''}</span>`;
    if (r) {
      sets += `<div class="setrow"><span class="n">${k + 1}</span>
        ${r.skip ? `<span class="muted small" style="grid-column:2/4">übersprungen</span>` : `<div class="input done-in">${kgUnit(r.w)}</div><div class="input done-in">${r.r} Wdh</div>`}
        <span class="check on" role="checkbox" aria-checked="true" tabindex="0" aria-label="Satz ${k + 1} löschen" data-t="undoSet" data-ex="${esc(e.name)}" data-k="${k}">${ICON.check}</span>${lastLine}</div>`;
      continue;
    }
    const prev = rs.filter((x) => !x.skip).at(-1), w = z ? z.w : prev ? prev.w : '', rr = z ? z.r : prev ? prev.r : '';
    sets += `<div class="setrow"><span class="n">${k + 1}</span>
      <input class="input" id="w_${e.i}_${k}" value="${w === '' ? '' : w === 0 ? '0' : kg(w)}" placeholder="${eh()}" inputmode="decimal" aria-label="${eh()} Satz ${k + 1}">
      <input class="input" id="r_${e.i}_${k}" value="${rr}" placeholder="Wdh" inputmode="numeric" aria-label="Wiederholungen Satz ${k + 1}">
      <span class="check" role="checkbox" aria-checked="false" tabindex="0" aria-label="Satz ${k + 1} speichern" data-t="save" data-ex="${esc(e.name)}" data-k="${k}">${ICON.check}</span>${lastLine}</div>`;
  }
  const note = D.notes[e.name] || '';
  return `<section class="card ex${open ? ' open' : ''}">
    <button class="ex-h" data-t="toggle" data-ex="${esc(e.name)}" aria-expanded="${open}">
      <span class="ex-n"><b>${esc(e.name)}</b>${e.fs ? '<span class="badge tag">Full Stack</span>' : ''}</span>
      <span class="meta tab">${done} / ${e.sets} · ${e.sets} × ${e.lo}–${e.hi}</span>
    </button>
    ${open ? `<div class="ex-b">
      <div class="muted small">Letztes Mal: ${lastTxt}${e.rest ? ` · Pause ${Math.floor(e.rest / 60)}:${String(e.rest % 60).padStart(2, '0')}` : ''}</div>
      ${up ? `<div class="alert info" style="margin-top:8px;padding:8px 10px"><b>Gewicht erhöhen</b>Obergrenze von ${e.hi} Wdh erreicht: heute +${kg(e.inc)} ${eh()}.</div>` : ''}
      ${e.hint ? `<div class="small" style="margin-top:6px">Hinweis: ${esc(e.hint)}</div>` : ''}
      ${note ? `<div class="small" style="margin-top:6px">Notiz: ${esc(note)}</div>` : ''}
      <div style="margin-top:8px">${sets}</div>
      ${fertig ? '' : `<div class="row" style="flex-wrap:wrap;margin-top:8px">
        <button class="btn small" data-t="skipSet" data-ex="${esc(e.name)}">Satz überspringen</button>
        <button class="btn small" data-t="extra" data-ex="${esc(e.name)}">+ Zusatzsatz</button>
        <button class="chip${e.fs ? ' on' : ''}" data-t="fs" data-ex="${esc(e.name)}" aria-pressed="${!!e.fs}">Full Stack</button>
        <button class="btn ghost small" data-t="note" data-ex="${esc(e.name)}">Notiz</button></div>`}
    </div>` : ''}
  </section>`;
}

function tag(D) {
  const d = dayOf(D, UI.day), s = D.session && D.session.day === d.no ? D.session : null;
  const back = `<div class="between"><button class="btn ghost small" data-t="back" style="padding-left:0">‹ Alle Tage</button><button class="btn ghost small" data-t="edit">Plan bearbeiten</button></div>`;
  if (d.rest_day) return `${back}<section class="card"><div class="empty"><b>Ruhetag</b>Für diesen Tag sind keine Übungen geplant.</div></section>`;
  if (s && s.finished) return back + zusammenfassung(D, d, s);
  d.ex.forEach((e, i) => { e.i = i; });
  if (UI.open === null) { const f = d.ex.find((e) => rows(D, e).length < e.sets); UI.open = new Set(f ? [f.name] : []); }
  return `${back}
    ${s ? '' : `<div class="alert info"><b>Vorschau</b>Das Training startet mit dem ersten gespeicherten Satz.</div>`}
    ${d.ex.map((e) => uebung(D, e, false)).join('')}
    <button class="btn primary block" data-t="finish" ${s ? '' : 'disabled'}>Training beenden</button>`;
}

function zusammenfassung(D, d, s) {
  const vol = (list) => list.reduce((a, x) => a + (x.skip ? 0 : x.w * x.r), 0);
  const all = Object.values(s.sets).flat(), v = vol(all), pv = d.ex.filter((e) => rows(D, e).some((x) => !x.skip)).reduce((a, e) => a + (e.last || []).slice(0, rows(D, e).length).reduce((b, [w, r], i) => b + (rows(D, e)[i].skip ? 0 : w * r), 0), 0);
  const pct = pv ? Math.round((v - pv) / pv * 100) : null, min = Math.max(1, Math.round((s.finished - s.started) / 60000));
  const best = d.ex.filter((e) => { const m = Math.max(0, ...rows(D, e).filter((x) => !x.skip).map((x) => x.w)); return m > 0 && e.last && m > Math.max(...e.last.map((x) => x[0])); });
  const cmp = (x, o) => !o || x.skip ? '' : (x.w > o[0] || (x.w === o[0] && x.r > o[1])) ? '<b style="color:var(--ok)">▲</b>' : (x.w < o[0] || (x.w === o[0] && x.r < o[1])) ? '<b style="color:var(--warn)">▼</b>' : '<span class="muted">=</span>';
  return `<section class="card key"><div class="card-h"><h2>Training erledigt</h2><span class="meta">${min} min</span></div>
    <div class="grid3"><div class="kpi"><span class="lbl">Volumen</span><span class="num">${fmt(zuAnz(v))}<small>${eh()}</small></span></div>
      <div class="kpi"><span class="lbl">Sätze</span><span class="num">${all.filter((x) => !x.skip).length}</span></div>
      <div class="kpi"><span class="lbl">Vergleich</span><span class="num">${pct == null ? '–' : (pct >= 0 ? '+' : '') + pct}<small>%</small></span></div></div>
    <div class="small" style="margin-top:10px">${best.length ? `Neue Bestwerte: <b>${best.map((e) => esc(e.name)).join(', ')}</b>` : '<span class="muted">Keine neuen Bestwerte.</span>'}</div>
  </section>
  ${d.ex.filter((e) => rows(D, e).length).map((e) => `<section class="card"><div class="card-h"><h2>${esc(e.name)}</h2></div>
    ${rows(D, e).map((x, i) => `<div class="between small" style="padding:4px 0"><span><span class="muted">${i + 1}</span>&nbsp; <b>${x.skip ? 'übersprungen' : `${kgUnit(x.w)} × ${x.r}`}</b> ${cmp(x, e.last && e.last[i])}</span><span class="muted">${e.last && e.last[i] ? `zuvor ${kgUnit(e.last[i][0])} × ${e.last[i][1]}` : 'neu'}</span></div>`).join('')}
  </section>`).join('')}
  <button class="btn block" data-t="reopen">Training wieder öffnen</button>`;
}

export function training(D) { return PUI.on ? plan(D) : UI.day == null ? uebersicht(D) : tag(D); }
export function trainingNach(D) { if (!PUI.on && UI.day == null) muskelStudioNach(D); }
export function trainingAenderung(el, D, render) { if (PUI.on) planAenderung(el, D, render); }

// ---------- Satzpause ----------
function restText() { const l = Math.max(0, Math.round((UI.restEnd - Date.now()) / 1000)); return `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`; }
function restStart(sec) {
  UI.restEnd = Date.now() + sec * 1000; clearInterval(UI.restT);
  UI.restT = setInterval(() => {
    const el = document.getElementById('restV'); if (!el) return;
    el.textContent = restText();
    if (Date.now() >= UI.restEnd) { clearInterval(UI.restT); el.closest('.right').classList.add('go'); if (navigator.vibrate) navigator.vibrate(200); }
  }, 500);
}
function restStop() { UI.restEnd = 0; clearInterval(UI.restT); }

// ---------- Bedienung ----------
function trZaehlen(D, s, r) {
  if (r > 0 ? s.gezaehlt : !s.gezaehlt) return;
  const saetze = Object.values(s.sets || {}).reduce((a, l) => a + l.filter((x) => x && !x.skip).length, 0), wo = D.verlauf && D.verlauf.training[D.verlauf.training.length - 1];
  D.einheitenGesamt = (D.einheitenGesamt || 0) + r; if (wo) { wo[0] += r; wo[1] += r * saetze; } s.gezaehlt = r > 0;
}
export function trainingAktion(el, D, render) {
  if (PUI.on) return planAktion(el, D, render);
  const t = el.dataset.t, d = UI.day != null ? dayOf(D, UI.day) : null, e = d && d.ex.find((x) => x.name === el.dataset.ex), top = () => nachOben();
  const sess = () => { if (!D.session || D.session.day !== d.no || (D.session.datum && D.session.datum !== heuteIso() && !offenVonGestern(D))) D.session = { day: d.no, datum: heuteIso(), started: Date.now(), finished: 0, sets: {}, extra: {} }; return D.session; };
  const next = () => { if (rows(D, e).length >= total(D, e)) { UI.open.delete(e.name); const f = d.ex.find((x) => rows(D, x).length < x.sets); if (f) UI.open.add(f.name); } };
  switch (t) {
    case 'open': UI.day = +el.dataset.no; UI.open = null; render(); top(); break;
    case 'back': UI.day = null; render(); top(); break;
    case 'toggle': UI.open.has(e.name) ? UI.open.delete(e.name) : UI.open.add(e.name); render(); break;
    case 'save': {
      const k = +el.dataset.k, wi = document.getElementById(`w_${e.i}_${k}`), ri = document.getElementById(`r_${e.i}_${k}`);
      const w = vonAnz(parseFloat(wi.value.replace(',', '.'))), r = parseInt(ri.value, 10);
      if (isNaN(w) || w < 0 || isNaN(r) || r < 1 || r > 100) { toast(`${eh()} (0 = Full Stack) und Wdh eintragen`); (isNaN(w) ? wi : ri).focus(); return; }
      const s = sess(); (s.sets[e.name] ||= []).push({ w: Math.round(w * 1000) / 1000, r }); next();
      if (e.rest) restStart(e.rest);
      render(); toast(`Satz gespeichert: ${kgUnit(w)} × ${r}`, () => { s.sets[e.name].pop(); UI.open.add(e.name); restStop(); }, render); break;
    }
    case 'undoSet': {
      const k = +el.dataset.k, list = D.session.sets[e.name], [old] = list.splice(k, 1);
      UI.open.add(e.name); render(); toast(`Satz ${k + 1} gelöscht`, () => { list.splice(k, 0, old); }, render); break;
    }
    case 'skipSet': { const s = sess(); (s.sets[e.name] ||= []).push({ skip: true }); next(); render(); toast('Satz übersprungen', () => { s.sets[e.name].pop(); UI.open.add(e.name); }, render); break; }
    case 'extra': { const s = sess(); s.extra[e.name] = (s.extra[e.name] || 0) + 1; render(); toast('Zusatzsatz angehängt', () => { s.extra[e.name]--; }, render); break; }
    case 'fs': e.fs = !e.fs; render(); toast(e.fs ? 'Full Stack: keine Gewichtssteigerung mehr' : 'Full Stack aus', () => { e.fs = !e.fs; }, render); break;
    case 'note':
      sheet(`<h2>Notiz</h2><div class="muted small">${esc(e.name)} · bleibt für jedes Training</div>
        <textarea id="noteIn" class="input" rows="3" style="margin-top:12px;padding:10px;min-height:90px" placeholder="z. B. Sitz Stufe 4, Griffbreite">${esc(D.notes[e.name] || '')}</textarea>
        <div class="btns" style="margin-top:12px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="noteSave">Speichern</button></div>`);
      document.getElementById('noteSave').onclick = () => { const v = document.getElementById('noteIn').value.trim(); v ? D.notes[e.name] = v : delete D.notes[e.name]; closeSheet(); render(); toast('Notiz gespeichert'); };
      break;
    case 'finish': {
      const s = D.session, offen = d.ex.filter((x) => rows(D, x).length < x.sets).map((x) => x.name);
      // zählt für Rang und Wochenstatistik (einmal je Einheit; „Wieder öffnen“ nimmt es zurück)
      const done = () => { s.finished = Date.now(); trZaehlen(D, s, 1); restStop(); closeSheet(); render(); top(); };
      if (!offen.length) return done();
      sheet(`<h2>Training beenden?</h2><div class="muted">Noch offen: ${offen.map(esc).join(', ')}</div>
        <div class="btns" style="margin-top:14px"><button class="btn" data-close>Weiter trainieren</button><button class="btn primary" id="finYes">Beenden</button></div>`);
      document.getElementById('finYes').onclick = done; break;
    }
    case 'reopen': trZaehlen(D, D.session, -1); D.session.finished = 0; UI.open = null; render(); top(); toast('Training wieder offen'); break;
    case 'restStop': restStop(); render(); break;
    case 'skip': D.plan.skipped = true; render(); toast('Training fällt heute aus', () => { D.plan.skipped = false; }, render); break;
    case 'unskip': D.plan.skipped = false; render(); break;
    case 'unoverride': D.plan.override = null; render(); break;
    case 'other':
      sheet(`<h2>Anderer Tag</h2><div class="muted small">Gilt nur heute. Ab morgen läuft der Plan normal weiter.</div>
        <div class="list" style="margin-top:8px">${D.plan.days.filter((x) => !x.rest_day).map((x) => `<button class="li" data-pick="${x.no}" style="border-left:0;border-right:0;border-bottom:0;background:none;text-align:left;cursor:pointer;width:100%">
          <span class="time">Tag ${x.no}</span><span class="body"><b>${esc(x.name)}</b><span class="muted" style="display:block">${x.ex.length} Übungen${x.last ? ' · zuletzt ' + dShort(x.last) : ''}</span></span></button>`).join('')}</div>
        <button class="btn block" data-close style="margin-top:10px">Abbrechen</button>`);
      document.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => { const before = D.plan.override; D.plan.override = +b.dataset.pick; closeSheet(); render(); toast(`Heute: Tag ${b.dataset.pick}`, () => { D.plan.override = before; }, render); }; });
      break;
    case 'edit': planOeffnen(D, UI.day); UI.open = null; render(); top(); break;
  }
}
export function trainingReset() { UI.day = null; }
