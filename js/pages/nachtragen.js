// Iron Log – Nachtragen (unter Mehr): vergangene Tage ergänzen. Tag wählen, dann Gewicht, Essen, Training, Wasser, Supplements.
// Gespeichert wird in denselben Verlauf, den Fortschritt liest. Alles mit Rückgängig.
import { esc, fmt, ic, sheet, closeSheet, toast, eh, zuAnz, vonAnz } from '../core.js';

let nVor = 1;                 // gewählter Tag: Tage vor heute (1 = gestern)
let nTr = null;               // Training-Blatt: { day }
const N_MAX = 84;
const nDatum = (vor) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - vor); return d; };
const nIso = (vor) => nDatum(vor).toISOString().slice(0, 10);   // gleiche Form wie der Verlauf
const nTxt = (vor, lang) => nDatum(vor).toLocaleDateString('de-DE', lang ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'numeric' });
const nTag = (D, vor) => ((D.nachtrag ||= {})[nIso(vor)] ||= { essen: [], training: null, wasser: null });
// Tagessumme im Verlauf: echte Daten tragen das Datum (d), Beispieldaten zählen von hinten
const nEssen = (D, vor) => { const L = D.verlauf.essen, i = nIso(vor); return L.some((e) => e.d) ? L.find((e) => e.d === i) : L[L.length - vor]; };
const nGewicht = (D, vor) => D.verlauf.gewicht.find((x) => x.d === nIso(vor));
// Woche im Trainingsverlauf (letzter Eintrag = laufende Woche Mo–So)
const nWoche = (D, vor) => { const heute = new Date(); const mo = (heute.getDay() + 6) % 7; const w = vor <= mo ? 0 : Math.ceil((vor - mo) / 7); const T = D.verlauf.training; return T.length - 1 - w >= 0 ? T[T.length - 1 - w] : null; };

export function nachtragen(D) {
  const T = nTag(D, nVor), g = nGewicht(D, nVor), e = nEssen(D, nVor), S = D.supps || [];
  const chips = Array.from({ length: 7 }, (_, i) => i + 1).map((v) => `<button class="chip${v === nVor ? ' on' : ''}" data-h="nvor" data-v="${v}">${v === 1 ? 'Gestern' : nTxt(v)}</button>`).join('');
  const minD = nIso(N_MAX), maxD = nIso(1);
  const sIdx = (x) => (x.woche || []).length - nVor;   // woche = die Tage vor heute, ältester zuerst
  return `<section class="card">
    <div class="card-h"><h2>Tag wählen</h2><span class="meta">bis ${N_MAX} Tage zurück</span></div>
    <div class="row" style="gap:6px;flex-wrap:wrap">${chips}</div>
    <div class="field" style="margin-top:10px;max-width:60%"><label for="n_datum">Anderes Datum</label><input id="n_datum" class="input" type="date" lang="de" min="${minD}" max="${maxD}" value="${nIso(nVor)}" data-tc="ndatum"></div>
  </section>
  <div class="small muted" style="margin:0 4px 8px"><b style="color:var(--text)">${nTxt(nVor, true)}</b></div>

  <section class="card">
    <div class="card-h"><h2>Gewicht</h2><span class="meta">${g ? `${fmt(zuAnz(g.kg), 1)} ${eh()} eingetragen` : 'nicht eingetragen'}</span></div>
    <div class="row" style="gap:8px"><input id="n_kg" class="input" inputmode="decimal" placeholder="${eh()}" value="${g ? fmt(zuAnz(g.kg), 1) : ''}" style="flex:1"><button class="btn primary" data-h="nkg" style="flex:1">${g ? 'Ändern' : 'Speichern'}</button></div>
  </section>

  <section class="card">
    <div class="card-h"><h2>Essen</h2><span class="meta">${e ? `${fmt(e.kcal)} kcal · ${e.p} g Protein` : 'nichts erfasst'}</span></div>
    ${T.essen.length ? `<div class="list">${T.essen.map((x, i) => `<div class="li"><div class="body"><b>${esc(x.name)}</b><div class="muted">${fmt(x.kcal)} kcal · P ${x.p} · C ${x.c} · F ${x.f}</div></div><button class="btn ghost small" data-h="nessdel" data-i="${i}" aria-label="${esc(x.name)} löschen">${ic('x', 16)}</button></div>`).join('')}</div>` : '<div class="small muted">Noch nichts nachgetragen.</div>'}
    <button class="btn block" data-h="nessneu" style="margin-top:10px">${ic('plus', 16)} Essen nachtragen</button>
  </section>

  <section class="card">
    <div class="card-h"><h2>Training</h2><span class="meta">${T.training ? 'nachgetragen' : ''}</span></div>
    ${T.training ? `<b>${esc(T.training.name)}</b><div class="small muted">${T.training.saetze} Sätze · ${T.training.uebungen.map((u) => esc(u)).join(', ')}</div>
      <button class="btn block" data-h="ntrdel" style="margin-top:10px">Training entfernen</button>`
    : `<div class="small muted">Kein Training eingetragen.</div><button class="btn block" data-h="ntrneu" style="margin-top:10px">${ic('plus', 16)} Training nachtragen</button>`}
  </section>

  <section class="card">
    <div class="card-h"><h2>Wasser</h2><span class="meta">${T.wasser ? `${fmt(T.wasser / 1000, 2)} l` : 'nicht eingetragen'}</span></div>
    <div class="row" style="gap:8px"><input id="n_wasser" class="input" inputmode="decimal" placeholder="Liter" value="${T.wasser ? fmt(T.wasser / 1000, 2) : ''}" style="flex:1"><button class="btn primary" data-h="nwasser" style="flex:1">Speichern</button></div>
  </section>

  ${S.length ? `<section class="card">
    <div class="card-h"><h2>Supplements</h2></div>
    ${S.map((x) => { const i = sIdx(x), an = i >= 0 && !!(x.woche || [])[i]; return i < 0 ? '' : `<div class="li">
      <span class="check${an ? ' on' : ''}" role="checkbox" aria-checked="${an}" tabindex="0" aria-label="${esc(x.name)} genommen" data-h="nsupp" data-id="${x.id}">${ic('check')}</span>
      <div class="body"><b>${esc(x.name)}</b> <span class="muted">${esc(x.menge)}</span></div></div>`; }).join('') || '<div class="small muted">Für diesen Tag gibt es keinen Supplement-Verlauf.</div>'}
  </section>` : ''}`;
}

// Training nachtragen: erst Tag aus dem Plan, dann Sätze (vorgefüllt mit dem letzten Mal)
function nTrSheet(D) {
  const tage = D.plan.days.filter((d) => !d.rest_day);
  if (!nTr.day) return sheet(`<h2>Training nachtragen</h2><div class="muted small">${nTxt(nVor, true)} · welcher Tag aus deinem Plan?</div>
    <div class="list" style="margin-top:10px">${tage.map((d) => `<button class="li pick" data-h="ntrtag" data-no="${d.no}"><div class="body"><b>Tag ${d.no}: ${esc(d.name)}</b><div class="muted">${d.ex.length} Übungen</div></div>${ic('chev', 16)}</button>`).join('')}</div>
    <button class="btn block" style="margin-top:12px" data-close>Abbrechen</button>`);
  const d = tage.find((x) => x.no === nTr.day), w = (v) => (v ? fmt(Math.round(zuAnz(v) * 10) / 10, (Math.round(zuAnz(v) * 10) % 10) ? 1 : 0) : '');
  sheet(`<h2>Tag ${d.no}: ${esc(d.name)}</h2><div class="muted small">${nTxt(nVor, true)} · leere Wdh = Satz nicht gemacht</div>
    ${d.ex.map((e, i) => `<h3>${esc(e.name)}</h3>
      ${Array.from({ length: e.sets }, (_, k) => { const l = e.last && e.last[k]; return `<div class="row" style="gap:6px;margin:4px 0"><span class="muted small" style="width:16px">${k + 1}</span>
        <input class="input" id="nt_w_${i}_${k}" inputmode="decimal" placeholder="${eh()}" value="${l ? w(l[0]) : ''}" style="flex:1"><span class="muted small">×</span>
        <input class="input" id="nt_r_${i}_${k}" inputmode="numeric" placeholder="Wdh" value="${l ? l[1] : ''}" style="flex:1"></div>`; }).join('')}`).join('')}
    <div class="btns" style="margin-top:16px"><button class="btn" data-h="ntrzurueck">Anderer Tag</button><button class="btn primary" data-h="ntrsave">Speichern</button></div>`);
}

export function nachtragenAenderung(el, D, render) {
  if (el.dataset.tc !== 'ndatum' || !el.value) return;
  const h = new Date(); h.setHours(0, 0, 0, 0); const d = new Date(el.value + 'T00:00'), v = Math.round((h - d) / 864e5);
  if (v < 1 || v > N_MAX) { render(); toast(`Nur gestern bis ${N_MAX} Tage zurück`); return; }
  nVor = v; render();
}

export function nachtragenAktion(el, D, render) {
  const h = el.dataset.h, T = nTag(D, nVor);
  if (h === 'nvor') { nVor = +el.dataset.v; render(); }
  if (h === 'nkg') {
    const inp = document.getElementById('n_kg'), a = parseFloat(inp.value.replace(',', '.')), kg = Math.round(vonAnz(a) * 100) / 100;
    if (!(kg > 20 && kg < 400)) { toast(`Bitte ein Gewicht in ${eh()} eintragen`); inp.focus(); return; }
    const L = D.verlauf.gewicht, g = nGewicht(D, nVor), alt = g ? g.kg : null;
    if (g) g.kg = kg; else { L.push({ d: nIso(nVor), kg }); L.sort((x, y) => x.d.localeCompare(y.d)); }
    render(); toast(`${fmt(a, 1)} ${eh()} für ${nTxt(nVor)} gespeichert`, () => { const x = nGewicht(D, nVor); if (alt == null) L.splice(L.indexOf(x), 1); else x.kg = alt; }, render);
  }
  if (h === 'nessneu') sheet(`<h2>Essen nachtragen</h2><div class="muted small">${nTxt(nVor, true)}</div>
    <div class="field" style="margin-top:12px"><label for="ne_n">Was?</label><input id="ne_n" class="input" placeholder="z. B. Pizza Margherita"></div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px">${[['kcal', 'kcal'], ['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fett']].map(([k, l]) => `<div class="field"><label for="ne_${k}">${l}</label><input id="ne_${k}" class="input" inputmode="numeric"></div>`).join('')}</div>
    <div class="btns" style="margin-top:16px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" data-h="nesssave">Speichern</button></div>`);
  if (h === 'nesssave') {
    const n = document.getElementById('ne_n').value.trim(), z = (k) => Math.max(0, Math.round(+document.getElementById('ne_' + k).value.replace(',', '.') || 0));
    const x = { name: n || 'Essen', kcal: z('kcal'), p: z('p'), c: z('c'), f: z('f') };
    if (!x.kcal) { document.getElementById('ne_kcal').focus(); return; }
    const e = nEssen(D, nVor); T.essen.push(x); if (e) { e.kcal += x.kcal; e.p += x.p; }
    closeSheet(); render(); toast(`${x.name} nachgetragen`, () => { T.essen.splice(T.essen.indexOf(x), 1); if (e) { e.kcal -= x.kcal; e.p -= x.p; } }, render);
  }
  if (h === 'nessdel') { const i = +el.dataset.i, x = T.essen[i], e = nEssen(D, nVor); T.essen.splice(i, 1); if (e) { e.kcal -= x.kcal; e.p -= x.p; } render();
    toast(`${x.name} gelöscht`, () => { T.essen.splice(i, 0, x); if (e) { e.kcal += x.kcal; e.p += x.p; } }, render); }
  if (h === 'ntrneu') { nTr = { day: null }; nTrSheet(D); }
  if (h === 'ntrtag') { nTr.day = +el.dataset.no; nTrSheet(D); }
  if (h === 'ntrzurueck') { nTr.day = null; nTrSheet(D); }
  if (h === 'ntrsave') {
    const d = D.plan.days.find((x) => x.no === nTr.day), saetze = []; const uebungen = [];
    d.ex.forEach((e, i) => { let n = 0; for (let k = 0; k < e.sets; k++) { const r = parseInt(document.getElementById(`nt_r_${i}_${k}`).value, 10), w = parseFloat(document.getElementById(`nt_w_${i}_${k}`).value.replace(',', '.')) || 0; if (r > 0) { saetze.push({ ex: e.name, w: Math.round(vonAnz(w) * 1000) / 1000, r }); n++; } } if (n) uebungen.push(e.name); });
    if (!saetze.length) { toast('Mindestens einen Satz mit Wdh eintragen'); return; }
    const wo = nWoche(D, nVor), neu = !T.training; T.training = { id: T.training ? T.training.id : undefined, day: d.no, name: `Tag ${d.no}: ${d.name}`, saetze: saetze.length, uebungen, sets: saetze };
    if (neu) { if (wo) { wo[0] += 1; wo[1] += saetze.length; } D.einheitenGesamt = (D.einheitenGesamt || 0) + 1; }
    closeSheet(); render(); toast(`Training ${nTxt(nVor)} nachgetragen`, neu ? () => { if (T.training.id) (D.sitzWeg ||= []).push(T.training.id); T.training = null; D.einheitenGesamt--; if (wo) { wo[0] -= 1; wo[1] -= saetze.length; } } : null, render);
  }
  if (h === 'ntrdel') { const alt = T.training, wo = nWoche(D, nVor); T.training = null; if (alt.id) (D.sitzWeg ||= []).push(alt.id); D.einheitenGesamt--; if (wo) { wo[0] -= 1; wo[1] -= alt.saetze; } render();
    toast('Training entfernt', () => { T.training = alt; D.sitzWeg = (D.sitzWeg || []).filter((x) => x !== alt.id); D.einheitenGesamt++; if (wo) { wo[0] += 1; wo[1] += alt.saetze; } }, render); }
  if (h === 'nwasser') {
    const inp = document.getElementById('n_wasser'), l = parseFloat(inp.value.replace(',', '.'));
    if (!(l >= 0 && l < 15)) { toast('Bitte Liter eintragen, z. B. 3,5'); inp.focus(); return; }
    const alt = T.wasser; T.wasser = Math.round(l * 1000); render(); toast(`${fmt(l, 2)} l gespeichert`, () => { T.wasser = alt; }, render);
  }
  if (h === 'nsupp') { const x = (D.supps || []).find((y) => String(y.id) === el.dataset.id), i = x.woche.length - nVor; x.woche[i] = x.woche[i] ? 0 : 1; render(); }
}
