// Iron Log – „Plan bearbeiten“ (Entwurf, Nic 03.12.2026)
// Tage wählen, hinzufügen, kopieren, verschieben, umbenennen, Ruhetag, tauschen, alle Übungen löschen · auch nicht aktive Pläne (Nic 04.12.2026)
// Tage wählen, umbenennen, Ruhetag, zwei Tage komplett tauschen · Übungen: Sätze, Wdh, Steigerung, Satzpause,
// Muskeln mit Anteil (direkt 1 · stark 0,5 · leicht 0,25), hoch/runter, anderer Tag, kopieren, ersetzen, löschen, neu · Pläne wechseln.
// Speichern: sofort, mit Rückgängig. Löschen, Tauschen und Planwechsel fragen vorher nach.
// Tauschen ändert nur die Tagesnummern: Verlauf und Sätze hängen am Tag selbst und bleiben heil.
import { esc, fmt, toast, sheet, closeSheet, eh, zuAnz, vonAnz, nachOben } from '../core.js';
import { euSheet, euFinde } from '../eigene.js';
import { bibTreffer } from './bibliothek.js';

export const MUSKELN = { chest: 'Brust', 'upper-back': 'Oberer Rücken', 'lower-back': 'Unterer Rücken', deltoids: 'Schultern', biceps: 'Bizeps', triceps: 'Trizeps', forearm: 'Unterarme', trapezius: 'Trapez', neck: 'Nacken', abs: 'Bauch', obliques: 'Seitl. Bauch', quadriceps: 'Beine vorn', hamstring: 'Beine hinten', adductors: 'Adduktoren', gluteal: 'Gesäß', calves: 'Waden', tibialis: 'Schienbein' };
const ANTEIL = [[1, 'direkt'], [0.5, 'stark'], [0.25, 'leicht']];
// Bibliothek kennt auch Zwischenwerte (z. B. 0,3): dann den nächsten Namen zeigen
const anteilWert = (a) => (ANTEIL.find((x) => x[1] === anteilTxt(a)) || ANTEIL[0])[0];
const anteilTxt = (a) => (ANTEIL.find((x) => x[0] === a) || [0, a >= 0.75 ? 'direkt' : a >= 0.375 ? 'stark' : 'leicht'])[1];
const PAUSEN = [0, 60, 90, 120, 150, 180, 240, 300];
const STEIG = [0.5, 1, 1.25, 2, 2.5, 5, 7.5, 10];
const STEIG_LB = [1, 2.5, 5, 10, 15, 20, 25];   // bei lb: Schritte in lb, gespeichert in kg
const incTxt = (inc) => `${num(Math.round(zuAnz(inc) * (eh() === "lb" ? 10 : 100)) / (eh() === "lb" ? 10 : 100))} ${eh()}`;
export const PUI = { on: false, day: 1, open: -1, edit: null };
// Welcher Plan wird bearbeitet: der aktive oder ein anderer aus der Liste (Nic 04.12.2026: alles am Plan änderbar)
const PL = (D) => (PUI.edit != null && D.plan.others[PUI.edit]) || D.plan;
const pz = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'aus');
const num = (n) => fmt(n, n % 1 ? (n * 100 % 10 ? 2 : 1) : 0);
const tagDaten = (D) => PL(D).days.find((d) => d.no === PUI.day) || PL(D).days[0];
const saetze = (d) => d.ex.reduce((a, e) => a + e.sets, 0);

export function planOeffnen(D, dayNo) { PUI.on = true; PUI.edit = null; PUI.day = dayNo || D.plan.today; PUI.open = -1; }
export function planKopf(D) { return { title: 'Plan bearbeiten', sub: esc(PL(D).name) + (PL(D) === D.plan ? '' : ' · nicht aktiv') }; }

// Wochen-Übersicht: Sätze je Muskel, direkt und indirekt getrennt
function muskelRunde(D) {
  const m = {};
  PL(D).days.forEach((d) => d.ex.forEach((e) => Object.entries(e.mus || {}).forEach(([k, a]) => {
    const o = (m[k] ||= { dir: 0, ind: 0, days: new Set() });
    a === 1 ? (o.dir += e.sets) : (o.ind += e.sets * a); o.days.add(d.no);
  })));
  return Object.entries(m).sort((a, b) => b[1].dir + b[1].ind - (a[1].dir + a[1].ind));
}

const stepper = (f, label, txt, i) => `<div class="step"><span class="lbl">${label}</span>
  <div class="step-c"><button class="btn small" data-t="bump" data-f="${f}" data-d="-1" data-i="${i}" aria-label="${label} weniger">−</button><b class="tab">${txt}</b><button class="btn small" data-t="bump" data-f="${f}" data-d="1" data-i="${i}" aria-label="${label} mehr">+</button></div></div>`;

function uebungEdit(D, d, e, i) {
  const open = PUI.open === i;
  const mus = Object.entries(e.mus || {}).sort((a, b) => b[1] - a[1]).map(([k, a]) => `${MUSKELN[k] || k}${a < 1 ? ' (' + anteilTxt(a) + ')' : ''}`).join(', ');
  return `<section class="card ex${open ? ' open' : ''}">
    <button class="ex-h" data-t="pOpen" data-i="${i}" aria-expanded="${open}">
      <span class="ex-n"><b>${i + 1}. ${esc(e.name)}</b><span class="muted small" style="display:block">${mus || 'Muskeln fehlen'}</span></span>
      <span class="meta tab">${e.sets} × ${e.lo}–${e.hi} · ${pz(e.rest)}</span>
    </button>
    ${open ? `<div class="ex-b" style="display:grid;gap:12px">
      <div class="field"><label for="pn${i}">Name</label><input id="pn${i}" class="input" value="${esc(e.name)}" data-tc="name" data-i="${i}"></div>
      <div class="grid3">${stepper('sets', 'Sätze', e.sets, i)}${stepper('lo', 'Wdh von', e.lo, i)}${stepper('hi', 'Wdh bis', e.hi, i)}</div>
      <div class="grid2">${stepper('inc', 'Steigerung', incTxt(e.inc), i)}${stepper('rest', 'Satzpause', pz(e.rest), i)}</div>
      <div><div class="between small"><span class="muted">Muskeln (antippen: direkt → stark → leicht → aus)</span></div>
        <div class="chips" style="margin-top:6px">${Object.entries(MUSKELN).map(([k, l]) => { const a = (e.mus || {})[k]; const n = a ? anteilTxt(a) : '';
          return `<button class="chip${a ? ' on' : ''}${a && a < 1 ? ' part' : ''}" data-t="mus" data-k="${k}" data-i="${i}" aria-pressed="${!!a}">${l}${a ? ` · ${n}` : ''}</button>`; }).join('')}</div></div>
      <div class="field"><label for="ph${i}">Hinweis (optional)</label><input id="ph${i}" class="input" value="${esc(e.hint || '')}" placeholder="z. B. langsam absenken" data-tc="hint" data-i="${i}"></div>
      <div class="row" style="flex-wrap:wrap">
        <button class="btn small" data-t="up" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑ Hoch</button>
        <button class="btn small" data-t="down" data-i="${i}" ${i === d.ex.length - 1 ? 'disabled' : ''}>↓ Runter</button>
        <button class="btn small" data-t="moveDay" data-i="${i}">Anderer Tag</button>
        <button class="btn small" data-t="copyDay" data-i="${i}">Kopieren</button>
        <button class="btn small" data-t="ersetzen" data-i="${i}">Ersetzen</button>
        <span style="flex:1"></span><button class="btn ghost small" data-t="del" data-i="${i}" style="color:var(--bad)">Löschen</button>
      </div>
    </div>` : ''}
  </section>`;
}

export function plan(D) {
  const d = tagDaten(D);
  if (!d) return `<button class="btn ghost small" data-t="pBack" style="align-self:flex-start;padding-left:0">‹ Training</button>
  <section class="card key"><div class="empty" style="padding:14px 6px"><b>Neuer Trainingsplan</b>Leg Tag für Tag an: Name, Übungen, Sätze. Der Plan läuft als Runde, nach dem letzten Tag geht es von vorn los.</div>
    <button class="btn primary block" data-t="addDay">Ersten Tag anlegen</button></section>`;
  return `<button class="btn ghost small" data-t="pBack" style="align-self:flex-start;padding-left:0">‹ Training</button>
  <section class="card">
    ${PL(D) === D.plan ? '' : `<div class="muted small" style="margin-bottom:8px">Du bearbeitest einen Plan, der gerade <b>nicht aktiv</b> ist. Änderungen werden trotzdem gespeichert.</div>`}
    <div class="field"><label for="pname">${PL(D) === D.plan ? 'Aktiver Plan' : 'Plan'} · Name</label><input id="pname" class="input" value="${esc(PL(D).name)}" data-tc="planName"></div>
    <div class="row" style="margin-top:10px;gap:8px"><button class="btn small" data-t="plans" style="flex:1">Alle Pläne (${1 + D.plan.others.length}) · bearbeiten, wechseln, neu</button></div>
    ${PL(D) === D.plan ? '' : '<button class="btn small block" data-t="editAktiv" style="margin-top:8px">‹ Zurück zum aktiven Plan</button>'}
  </section>
  <div class="daytabs" role="tablist">${PL(D).days.map((x) => `<button class="${x.no === d.no ? 'on' : ''}" role="tab" aria-selected="${x.no === d.no}" data-t="pDay" data-no="${x.no}"><b>Tag ${x.no}</b><span>${esc(x.name)}</span><span>${x.rest_day ? '–' : saetze(x) + ' Sätze'}</span></button>`).join('')}<button data-t="addDay" aria-label="Tag hinzufügen" style="min-width:74px;border-style:dashed"><b style="color:var(--accent)">+ Tag</b><span>hinzufügen</span></button></div>
  <section class="card" style="display:grid;gap:10px">
    <div class="field"><label for="dn">Name von Tag ${d.no}</label><input id="dn" class="input" value="${esc(d.name)}" data-tc="dayName"></div>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button class="chip${d.rest_day ? ' on' : ''}" data-t="rest" aria-pressed="${!!d.rest_day}">Ruhetag</button><span style="flex:1"></span>
      <button class="btn small" data-t="dayMove" data-d="-1" ${d.no === 1 ? 'disabled' : ''} aria-label="Tag ${d.no} nach vorn">←</button><button class="btn small" data-t="dayMove" data-d="1" ${d.no === PL(D).days.length ? 'disabled' : ''} aria-label="Tag ${d.no} nach hinten">→</button>
      <button class="btn small" data-t="swap">Tauschen</button><button class="btn small" data-t="dupDay">Kopieren</button></div>
    <div class="row"><button class="btn ghost small" data-t="delDay" style="color:var(--bad);padding-left:0">Tag ${d.no} löschen</button><span style="flex:1"></span>${d.ex.length ? `<button class="btn ghost small" data-t="delAlle" style="color:var(--bad)">Alle Übungen löschen</button>` : ''}</div>
  </section>
  ${d.rest_day ? `<section class="card"><div class="empty" style="padding:12px"><b>Ruhetag</b>${d.ex.length ? `${d.ex.length} Übungen bleiben gespeichert, werden aber nicht trainiert.` : 'Keine Übungen nötig.'}</div></section>`
    : d.ex.map((e, i) => uebungEdit(D, d, e, i)).join('') + `<section class="card"><div class="card-h"><h2>Übung hinzufügen</h2></div>
      <div class="row"><input id="newEx" class="input" placeholder="Name der Übung" style="flex:1"><button class="btn primary" data-t="add">Hinzufügen</button></div>
      <div class="row" style="gap:8px;margin-top:8px"><button class="btn" data-t="wahl" style="flex:1">Aus der Bibliothek</button><button class="btn" data-t="eigen" style="flex:1">+ Eigene Übung</button></div>
      <div class="muted small" style="margin-top:6px">Startet mit 3 × 8–12, ${eh() === 'lb' ? '5 lb' : '2,5 kg'} Steigerung, 2:00 Pause. Danach hier anpassen.</div></section>`}
  <section class="card"><div class="card-h"><h2>Sätze pro Muskel</h2><span class="meta">je Runde (${PL(D).days.length} Tage)</span></div>
    <div class="list">${muskelRunde(D).map(([k, o]) => `<div class="li" style="padding:8px 0"><div class="body"><b>${MUSKELN[k] || k}</b><div class="muted">Tag ${[...o.days].sort((a, b) => a - b).join(', ')}</div></div>
      <span class="small tab" style="text-align:right"><b>${o.dir}</b> direkt<br><span class="muted">${num(o.ind)} indirekt</span></span></div>`).join('')}</div>
  </section>`;
}

// Jede Änderung: Stand merken, ändern, Rückgängig anbieten
function aendern(D, render, label, fn) {
  const vorher = structuredClone(D.plan);
  fn(); render();
  toast(label, () => { D.plan = vorher; }, render);
}

export function planAktion(el, D, render) {
  const t = el.dataset.t, d = tagDaten(D), i = +el.dataset.i, e = d && d.ex[i], top = () => nachOben();
  switch (t) {
    case 'pBack': PUI.on = false; render(); top(); break;
    case 'pDay': PUI.day = +el.dataset.no; PUI.open = -1; render(); break;
    case 'pOpen': PUI.open = PUI.open === i ? -1 : i; render(); break;
    case 'bump': {
      const f = el.dataset.f, dir = +el.dataset.d;
      let v;
      if (f === 'rest') { const k = PAUSEN.indexOf(e.rest || 0); v = PAUSEN[Math.max(0, Math.min(PAUSEN.length - 1, (k < 0 ? 0 : k) + dir))] || null; }
      else if (f === 'inc') { const L = eh() === 'lb' ? STEIG_LB : STEIG, cur = Math.round(zuAnz(e.inc) * 100) / 100, k = L.indexOf(cur), j = k < 0 ? Math.max(0, L.findIndex((x) => x >= cur)) : k + dir; v = Math.round(vonAnz(L[Math.max(0, Math.min(L.length - 1, j))]) * 1000) / 1000; }
      else v = Math.max(1, Math.min(f === 'sets' ? 10 : 50, e[f] + dir));
      if (f === 'lo' && v > e.hi) return toast('„Wdh von“ darf nicht über „Wdh bis“ liegen');
      if (f === 'hi' && v < e.lo) return toast('„Wdh bis“ darf nicht unter „Wdh von“ liegen');
      if (v === e[f] || (f === 'rest' && v === (e.rest || null))) return;
      aendern(D, render, `${e.name}: ${{ sets: 'Sätze', lo: 'Wdh von', hi: 'Wdh bis', inc: 'Steigerung', rest: 'Satzpause' }[f]} ${f === 'rest' ? pz(v) : f === 'inc' ? incTxt(v) : v}`, () => { e[f] = v; });
      break;
    }
    case 'mus': {
      const k = el.dataset.k, cur = (e.mus || {})[k], idx = cur == null ? -1 : Math.max(0, ANTEIL.findIndex((x) => x[0] === anteilWert(cur))), nx = cur == null ? 1 : idx < 2 ? ANTEIL[idx + 1][0] : null;
      aendern(D, render, `${MUSKELN[k]}: ${nx == null ? 'entfernt' : ANTEIL.find((x) => x[0] === nx)[1]}`, () => { e.mus ||= {}; nx == null ? delete e.mus[k] : (e.mus[k] = nx); });
      break;
    }
    case 'up': case 'down': {
      const j = t === 'up' ? i - 1 : i + 1;
      aendern(D, render, `${e.name} ${t === 'up' ? 'nach oben' : 'nach unten'}`, () => { [d.ex[i], d.ex[j]] = [d.ex[j], d.ex[i]]; PUI.open = j; });
      break;
    }
    case 'rest': aendern(D, render, d.rest_day ? `Tag ${d.no} ist wieder Trainingstag` : `Tag ${d.no} ist jetzt Ruhetag`, () => { d.rest_day = !d.rest_day; }); break;
    case 'add': {
      const n = document.getElementById('newEx').value.trim();
      if (!n) { toast('Bitte einen Namen eintragen'); document.getElementById('newEx').focus(); return; }
      const eig = euFinde(D, n);
      aendern(D, render, `${n} hinzugefügt`, () => { d.ex.push({ name: eig ? eig.name : n, mus: eig ? { ...eig.mus } : {}, sets: 3, lo: 8, hi: 12, inc: eh() === 'lb' ? Math.round(vonAnz(5) * 1000) / 1000 : 2.5, rest: 120, last: null }); PUI.open = d.ex.length - 1; });
      break;
    }
    case 'eigen': {
      const inp = document.getElementById('newEx');
      euSheet(D, render, { name: inp ? inp.value.trim() : '', zumTag: true, fertig: (u) => aendern(D, render, `${u.name} → Tag ${d.no}`, () => {
        d.ex.push({ name: u.name, mus: { ...u.mus }, sets: 3, lo: 8, hi: 12, inc: eh() === 'lb' ? Math.round(vonAnz(5) * 1000) / 1000 : 2.5, rest: 120, last: null }); PUI.open = d.ex.length - 1; }) });
      break;
    }
    case 'del':
      sheet(`<h2>Übung löschen?</h2><div class="muted"><b>${esc(e.name)}</b> verschwindet aus Tag ${d.no}. Deine alten Sätze bleiben im Verlauf.</div>
        <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="yes" style="background:var(--bad);border-color:var(--bad)">Löschen</button></div>`);
      document.getElementById('yes').onclick = () => { closeSheet(); aendern(D, render, `${e.name} gelöscht`, () => { d.ex.splice(i, 1); PUI.open = -1; }); };
      break;
    case 'moveDay':
      sheet(`<h2>Auf anderen Tag</h2><div class="muted small">${esc(e.name)} kommt ans Ende des gewählten Tags.</div>
        <div class="list" style="margin-top:8px">${PL(D).days.filter((x) => x.no !== d.no).map((x) => `<button class="li pick" data-pick="${x.no}"><span class="time">Tag ${x.no}</span><span class="body"><b>${esc(x.name)}</b><span class="muted" style="display:block">${x.rest_day ? 'Ruhetag' : x.ex.length + ' Übungen'}</span></span></button>`).join('')}</div>
        <button class="btn block" data-close style="margin-top:10px">Abbrechen</button>`);
      document.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => { const z = PL(D).days.find((x) => x.no === +b.dataset.pick); closeSheet();
        aendern(D, render, `${e.name} → Tag ${z.no}`, () => { z.ex.push(d.ex.splice(i, 1)[0]); PUI.open = -1; }); }; });
      break;
    case 'swap':
      sheet(`<h2>Tag ${d.no} tauschen mit …</h2><div class="muted small">Beide Tage tauschen komplett: Name, Übungen und Verlauf. Nur die Reihenfolge ändert sich.</div>
        <div class="list" style="margin-top:8px">${PL(D).days.filter((x) => x.no !== d.no).map((x) => `<button class="li pick" data-pick="${x.no}"><span class="time">Tag ${x.no}</span><span class="body"><b>${esc(x.name)}</b><span class="muted" style="display:block">${x.rest_day ? 'Ruhetag' : x.ex.length + ' Übungen'}</span></span></button>`).join('')}</div>
        <button class="btn block" data-close style="margin-top:10px">Abbrechen</button>`);
      document.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => { const z = PL(D).days.find((x) => x.no === +b.dataset.pick), a = d.no; closeSheet();
        aendern(D, render, `Tag ${a} und Tag ${z.no} getauscht`, () => { d.no = z.no; z.no = a; PL(D).days.sort((p, q) => p.no - q.no); PUI.day = d.no; }); }; });
      break;
    case 'addDay': {
      const no = PL(D).days.length + 1;
      aendern(D, render, `Tag ${no} angelegt`, () => { if (!PL(D).name) PL(D).name = 'Mein Plan'; PL(D).days.push({ no, name: `Tag ${no}`, last: null, ex: [] }); PUI.day = no; PUI.open = -1; });
      break;
    }
    case 'delDay':
      sheet(`<h2>Tag ${d.no} löschen?</h2><div class="muted">${esc(d.name)} mit ${d.ex.length} Übungen. Deine bisherigen Trainings bleiben im Verlauf.</div>
        <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="delDayJa" style="background:var(--bad)">Löschen</button></div>`);
      document.getElementById('delDayJa').onclick = () => { closeSheet();
        aendern(D, render, `Tag ${d.no} gelöscht`, () => { PL(D).days = PL(D).days.filter((x) => x !== d); PL(D).days.forEach((x, k) => { x.no = k + 1; }); PUI.day = Math.max(1, Math.min(d.no, PL(D).days.length)); PUI.open = -1; }); };
      break;
    case 'plans': planListe(D, render); break;
    case 'editAktiv': PUI.edit = null; PUI.day = D.plan.today || 1; PUI.open = -1; render(); top(); break;
    case 'dayMove': {
      const z = PL(D).days.find((x) => x.no === d.no + +el.dataset.d); if (!z) return;
      const a = d.no; aendern(D, render, `${d.name} ist jetzt Tag ${z.no}`, () => { d.no = z.no; z.no = a; PL(D).days.sort((p, q) => p.no - q.no); PUI.day = d.no; PUI.open = -1; });
      break;
    }
    case 'dupDay':
      aendern(D, render, `${d.name} kopiert → Tag ${d.no + 1}`, () => {
        PL(D).days.forEach((x) => { if (x.no > d.no) x.no++; });
        PL(D).days.push({ ...planKopie([d])[0], no: d.no + 1, name: `${d.name} (Kopie)` });
        PL(D).days.sort((p, q) => p.no - q.no); PUI.day = d.no + 1; PUI.open = -1;
      });
      break;
    case 'delAlle':
      sheet(`<h2>Alle Übungen löschen?</h2><div class="muted">Alle ${d.ex.length} Übungen von Tag ${d.no} (${esc(d.name)}) verschwinden. Der Tag bleibt, deine alten Sätze bleiben im Verlauf.</div>
        <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="delAlleJa" style="background:var(--bad);border-color:var(--bad)">Alle löschen</button></div>`);
      document.getElementById('delAlleJa').onclick = () => { closeSheet(); aendern(D, render, `Tag ${d.no}: alle Übungen gelöscht`, () => { d.ex.splice(0); PUI.open = -1; }); };
      break;
    case 'copyDay':
      sheet(`<h2>Kopieren auf …</h2><div class="muted small">${esc(e.name)} kommt mit allen Einstellungen ans Ende des gewählten Tags. Hier bleibt sie auch.</div>
        <div class="list" style="margin-top:8px">${PL(D).days.filter((x) => x.no !== d.no).map((x) => `<button class="li pick" data-pick="${x.no}"><span class="time">Tag ${x.no}</span><span class="body"><b>${esc(x.name)}</b></span></button>`).join('')}</div>
        <button class="btn block" data-close style="margin-top:10px">Abbrechen</button>`);
      document.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => { const z = PL(D).days.find((x) => x.no === +b.dataset.pick); closeSheet();
        aendern(D, render, `${e.name} kopiert → Tag ${z.no}`, () => { const x = structuredClone(e); delete x.id; x.last = null; z.ex.push(x); }); }; });
      break;
    case 'ersetzen': uebWahl(D, render, d, '', i); break;
    case 'wahl': uebWahl(D, render, d, document.getElementById('newEx') ? document.getElementById('newEx').value.trim() : ''); break;
  }
}

const neuUeb = (u) => ({ name: u.name, mus: { ...(u.mus || {}) }, sets: 3, lo: 8, hi: 12, inc: eh() === 'lb' ? Math.round(vonAnz(5) * 1000) / 1000 : 2.5, rest: 120, last: null });
const tageTxt = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
const neuerSet = () => 'p' + Math.random().toString(36).slice(2, 7);
// Kopie eines Plans: neue Tage und Übungen (ohne Server-Nummern), Verlauf bleibt am Original
const planKopie = (days) => days.map((t) => ({ no: t.no, name: t.name, rest_day: !!t.rest_day, quad: !!t.quad, last: null, ex: t.ex.map((e) => { const x = structuredClone(e); delete x.id; x.last = null; return x; }) }));

// Pläne: wechseln, neu (leer oder Kopie), löschen (Nic 04.12.2026: mehrere Pläne, komplett selbst bauen)
function planListe(D, render) {
  sheet(`<h2>Trainingspläne</h2><div class="muted small">Der gewählte Plan startet heute mit Tag 1. Gewichte und Verlauf bleiben je Übung erhalten.</div>
    <div class="list" style="margin-top:8px"><div class="li"><span class="body"><b>${esc(D.plan.name)}</b><span class="muted" style="display:block">${tageTxt(D.plan.days.length)}</span></span><span class="badge accent">aktiv</span>${D.plan.others.length ? '<button class="btn ghost small" data-plweg="aktiv" style="color:var(--bad)" aria-label="Aktiven Plan löschen">Löschen</button>' : ''}</div>
    ${D.plan.others.map((p, k) => `<div class="li"><span class="body"><b>${esc(p.name)}</b><span class="muted" style="display:block">${tageTxt(p.days.length)}</span></span>
      <button class="btn ghost small" data-plweg="${k}" style="color:var(--bad)" aria-label="${esc(p.name)} löschen">Löschen</button><button class="btn small" data-pledit="${k}">Bearbeiten</button><button class="btn small" data-pick="${k}">Nutzen</button></div>`).join('')}</div>
    <h3>Neuer Plan</h3>
    <div class="field"><label for="plNeu">Name</label><input id="plNeu" class="input" placeholder="z. B. Oberkörper/Unterkörper"></div>
    <div class="row" style="gap:8px;margin-top:8px"><button class="btn primary" id="plLeer" style="flex:1">Leer anlegen</button><button class="btn" id="plKopie" style="flex:1">Aktuellen kopieren</button></div>
    <button class="btn block" data-close style="margin-top:12px">Schließen</button>`);
  const tausch = (P) => { PUI.edit = null; D.plan.others.unshift({ set: D.plan.set, name: D.plan.name, days: D.plan.days }); D.plan.set = P.set; D.plan.name = P.name; D.plan.days = P.days; D.plan.today = 1; D.plan.override = null; PUI.day = 1; PUI.open = -1; };
  document.querySelectorAll('[data-pledit]').forEach((b) => { b.onclick = () => { PUI.edit = +b.dataset.pledit; PUI.day = 1; PUI.open = -1; closeSheet(); render(); nachOben(); }; });
  document.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => { const k = +b.dataset.pick; closeSheet();
    aendern(D, render, `Plan: ${D.plan.others[k].name}`, () => { tausch(D.plan.others.splice(k, 1)[0]); }); }; });
  document.querySelectorAll('[data-plweg]').forEach((b) => { b.onclick = () => { const akt = b.dataset.plweg === 'aktiv', k = +b.dataset.plweg, p = akt ? D.plan : D.plan.others[k];
    sheet(`<h2>${esc(p.name)} löschen?</h2><div class="muted">${p.days.length} Tage mit ihren Übungen verschwinden. Deine bisherigen Trainings bleiben im Verlauf.${akt ? ` Danach ist „${esc(D.plan.others[0].name)}“ aktiv und startet heute mit Tag 1.` : ''}</div>
      <div class="btns" style="margin-top:14px"><button class="btn" id="plNein">Abbrechen</button><button class="btn primary" id="plJa" style="background:var(--bad);border-color:var(--bad)">Löschen</button></div>`);
    document.getElementById('plNein').onclick = () => planListe(D, render);
    document.getElementById('plJa').onclick = () => { closeSheet(); PUI.edit = null; aendern(D, render, `${p.name} gelöscht`, () => {
      if (!akt) { D.plan.others.splice(k, 1); return; }
      const N = D.plan.others.shift(); D.plan.set = N.set; D.plan.name = N.name; D.plan.days = N.days; D.plan.today = 1; D.plan.override = null; PUI.day = 1; PUI.open = -1;
    }); }; }; });
  const anlegen = (kopie) => {
    const n = document.getElementById('plNeu').value.trim() || (kopie ? `${D.plan.name} (Kopie)` : `Plan ${D.plan.others.length + 2}`);
    closeSheet();
    aendern(D, render, `${n} angelegt`, () => { tausch({ set: neuerSet(), name: n, days: kopie ? planKopie(D.plan.days) : [{ no: 1, name: 'Tag 1', last: null, ex: [] }] }); });
  };
  document.getElementById('plLeer').onclick = () => anlegen(false);
  document.getElementById('plKopie').onclick = () => anlegen(true);
}

// Übung aus der Bibliothek (inkl. eigener) wählen und zum Tag hinzufügen
function uebWahl(D, render, d, q, ersetze) {
  const liste = (txt) => { const T = bibTreffer(D, txt, 30); return T.length ? T.map((u, k) => `<button class="li pick" data-uw="${k}"><div class="body"><b>${esc(u.name)}</b>${u.eigen ? ' <span class="tag small" style="color:var(--accent)">Eigene</span>' : ''}<div class="muted">${esc(u.geraet)} · ${u.txt}</div></div><span class="btn small">+</span></button>`).join('')
    : '<div class="empty"><b>Nichts gefunden</b>Anderes Wort oder eigene Übung erstellen.</div>'; };
  const alt = ersetze != null ? d.ex[ersetze] : null;
  sheet(`<h2>${alt ? 'Ersetzen durch …' : 'Übung wählen'}</h2><div class="muted small">${alt ? `${esc(alt.name)}: Sätze, Wdh, Pause und Steigerung bleiben` : `Tag ${d.no}: ${esc(d.name)} · startet mit 3 × 8–12`}</div>
    <input id="uwQ" class="input" type="search" placeholder="Suchen: z. B. Rudern, Bizeps, Kabel …" value="${esc(q)}" autocomplete="off" style="margin-top:10px">
    <div class="list" id="uwL" style="margin-top:6px">${liste(q)}</div>
    <button class="btn block" data-close style="margin-top:12px">Fertig</button>`);
  const bind = () => document.querySelectorAll('[data-uw]').forEach((b) => { b.onclick = () => {
    const u = bibTreffer(D, document.getElementById('uwQ').value, 30)[+b.dataset.uw];
    if (alt) { closeSheet(); aendern(D, render, `${alt.name} → ${u.name}`, () => { alt.name = u.name; alt.mus = { ...(u.mus || {}) }; alt.last = null; alt.hint = ''; }); return; }
    if (d.ex.some((x) => x.name === u.name)) return toast(`${u.name} ist schon in Tag ${d.no}`);
    d.ex.push(neuUeb(u)); render(); toast(`${u.name} → Tag ${d.no}`, () => { d.ex.splice(d.ex.findIndex((x) => x.name === u.name), 1); }, render);
    b.disabled = true; b.style.opacity = '.5';
  }; });
  const inp = document.getElementById('uwQ'); inp.oninput = () => { document.getElementById('uwL').innerHTML = liste(inp.value); bind(); };
  bind();
}

// Texteingaben (beim Verlassen des Feldes)
export function planAenderung(el, D, render) {
  const d = tagDaten(D), v = el.value.trim(), i = +el.dataset.i, f = el.dataset.tc;
  if (f === 'planName') { const P = PL(D); if (!v || v === P.name) return render(); aendern(D, render, `Plan heißt jetzt ${v}`, () => { P.name = v; }); }
  if (f === 'dayName') { if (!v || v === d.name) return render(); aendern(D, render, `Tag ${d.no} heißt jetzt ${v}`, () => { d.name = v; }); }
  if (f === 'name') { const e = d.ex[i]; if (!v || v === e.name) return render(); const alt = e.name; aendern(D, render, `${alt} heißt jetzt ${v}`, () => { e.name = v; if (D.notes[alt]) { D.notes[v] = D.notes[alt]; delete D.notes[alt]; } }); }
  if (f === 'hint') { const e = d.ex[i]; if (v === (e.hint || '')) return; aendern(D, render, 'Hinweis gespeichert', () => { e.hint = v; }); }
}
