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

// Aufbau (Nic 04.12.2026, „komplett unübersichtlich“): Tag wählen, dann eine kurze Liste. Jede Zeile öffnet ein Blatt.
const nWert = (l, w, h, offen) => `<button class="li pick" data-h="${h}" style="width:100%;text-align:left;background:none;border-left:0;border-right:0;border-bottom:0;cursor:pointer">
  <div class="body"><b>${l}</b></div><span class="${offen ? 'muted' : ''}" style="font-variant-numeric:tabular-nums">${w}</span>${ic('chev', 16)}</button>`;
function nSuppsHeute(D) { const S = (D.supps || []).filter((x) => (x.woche || []).length - nVor >= 0); return { S, an: S.filter((x) => !!x.woche[x.woche.length - nVor]).length }; }
export function nachtragen(D) {
  const T = nTag(D, nVor), g = nGewicht(D, nVor), e = nEssen(D, nVor), sp = nSuppsHeute(D);
  const chips = Array.from({ length: 7 }, (_, i) => i + 1).map((v) => `<button class="chip${v === nVor ? ' on' : ''}" data-h="nvor" data-v="${v}" style="flex:none">${v === 1 ? 'Gestern' : nTxt(v)}</button>`).join('');
  return `<section class="card">
    <div class="card-h"><h2>Welcher Tag?</h2><label class="btn ghost small" style="position:relative;overflow:hidden">${ic('pen', 14)} Datum<input type="date" lang="de" min="${nIso(N_MAX)}" max="${nIso(1)}" value="${nIso(nVor)}" data-tc="ndatum" aria-label="Anderes Datum" style="position:absolute;inset:0;opacity:0"></label></div>
    <div class="row" style="gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px">${chips}</div>
  </section>
  <section class="card">
    <div class="card-h"><h2>${nTxt(nVor, true)}</h2></div>
    <div class="small muted" style="margin:-4px 0 6px">Antippen, was du ergänzen oder ändern willst.</div>
    <div class="list">
      ${nWert('Gewicht', g ? `${fmt(zuAnz(g.kg), 1)} ${eh()}` : '–', 'nkgblatt', !g)}
      ${nWert('Essen', e && e.kcal ? `${fmt(e.kcal)} kcal` : '–', 'nessblatt', !(e && e.kcal))}
      ${nWert('Training', T.training ? esc(T.training.name.replace(/^Tag \d+: /, '')) : '–', T.training ? 'ntrblatt' : 'ntrneu', !T.training)}
      ${nWert('Wasser', T.wasser ? `${fmt(T.wasser / 1000, T.wasser % 100 ? 2 : 1)} l` : '–', 'nwasserblatt', !T.wasser)}
      ${sp.S.length ? nWert('Supplements', `${sp.an} von ${sp.S.length}`, 'nsuppblatt', !sp.an) : ''}
    </div>
  </section>`;
}
const nBlattKg = (D) => { const g = nGewicht(D, nVor); sheet(`<h2>Gewicht</h2><div class="muted small">${nTxt(nVor, true)}</div>
  <div class="row" style="gap:8px;margin-top:12px"><input id="n_kg" class="input" inputmode="decimal" placeholder="${eh()}" value="${g ? fmt(zuAnz(g.kg), 1) : ''}" style="flex:1"><button class="btn primary" data-h="nkg" style="flex:1">Speichern</button></div>`); };
const nBlattWasser = (D) => { const T = nTag(D, nVor); sheet(`<h2>Wasser</h2><div class="muted small">${nTxt(nVor, true)}</div>
  <div class="row" style="gap:8px;margin-top:12px"><input id="n_wasser" class="input" inputmode="decimal" placeholder="Liter" value="${T.wasser ? fmt(T.wasser / 1000, 2) : ''}" style="flex:1"><button class="btn primary" data-h="nwasser" style="flex:1">Speichern</button></div>`); };
const nBlattEssen = (D) => { const T = nTag(D, nVor), e = nEssen(D, nVor); sheet(`<h2>Essen</h2><div class="muted small">${nTxt(nVor, true)}${e && e.kcal ? ` · ${fmt(e.kcal)} kcal · ${e.p} g Protein` : ''}</div>
  ${T.essen.length ? `<div class="list" style="margin-top:8px">${T.essen.map((x, i) => `<div class="li"><div class="body"><b>${esc(x.name)}</b><div class="muted">${fmt(x.kcal)} kcal · P ${x.p} · C ${x.c} · F ${x.f}</div></div><button class="btn ghost small" data-h="nessdel" data-i="${i}" aria-label="${esc(x.name)} löschen">${ic('x', 16)}</button></div>`).join('')}</div>` : ''}
  <div class="field" style="margin-top:12px"><label for="ne_n">Was?</label><input id="ne_n" class="input" placeholder="z. B. Pizza Margherita"></div>
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px">${[['kcal', 'kcal'], ['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fett']].map(([k, l]) => `<div class="field"><label for="ne_${k}">${l}</label><input id="ne_${k}" class="input" inputmode="numeric"></div>`).join('')}</div>
  <div class="btns" style="margin-top:16px"><button class="btn" data-close>Fertig</button><button class="btn primary" data-h="nesssave">Hinzufügen</button></div>`); };
const nBlattTraining = (D) => { const T = nTag(D, nVor); sheet(`<h2>${esc(T.training.name)}</h2><div class="muted small">${nTxt(nVor, true)} · ${T.training.saetze} Sätze</div>
  <div class="small" style="margin-top:8px">${T.training.uebungen.map((u) => esc(u)).join(' · ')}</div>
  <div class="btns" style="margin-top:16px"><button class="btn" data-close>Schließen</button><button class="btn" data-h="ntrdel" style="color:var(--bad)">Entfernen</button></div>`); };
const nBlattSupps = (D) => { const { S } = nSuppsHeute(D); sheet(`<h2>Supplements</h2><div class="muted small">${nTxt(nVor, true)} · antippen = genommen</div>
  <div class="list" style="margin-top:8px">${S.map((x) => { const an = !!x.woche[x.woche.length - nVor]; return `<div class="li" data-h="nsupp" data-id="${x.id}" style="cursor:pointer">
    <span class="check${an ? ' on' : ''}" role="checkbox" aria-checked="${an}" tabindex="0" aria-label="${esc(x.name)} genommen">${ic('check')}</span>
    <div class="body"><b>${esc(x.name)}</b> <span class="muted">${esc(x.menge || '')}</span></div></div>`; }).join('')}</div>
  <button class="btn block" data-close style="margin-top:14px">Fertig</button>`); };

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
  if (h === 'nkgblatt') nBlattKg(D);
  if (h === 'nwasserblatt') nBlattWasser(D);
  if (h === 'nessblatt' || h === 'nessneu') nBlattEssen(D);
  if (h === 'ntrblatt') nBlattTraining(D);
  if (h === 'nsuppblatt') nBlattSupps(D);
  if (h === 'nkg') {
    const inp = document.getElementById('n_kg'), a = parseFloat(inp.value.replace(',', '.')), kg = Math.round(vonAnz(a) * 100) / 100;
    if (!(kg > 20 && kg < 400)) { toast(`Bitte ein Gewicht in ${eh()} eintragen`); inp.focus(); return; }
    const L = D.verlauf.gewicht, g = nGewicht(D, nVor), alt = g ? g.kg : null;
    if (g) g.kg = kg; else { L.push({ d: nIso(nVor), kg }); L.sort((x, y) => x.d.localeCompare(y.d)); }
    closeSheet(); render(); toast(`${fmt(a, 1)} ${eh()} für ${nTxt(nVor)} gespeichert`, () => { const x = nGewicht(D, nVor); if (alt == null) L.splice(L.indexOf(x), 1); else x.kg = alt; }, render);
  }
  if (h === 'nesssave') {
    const n = document.getElementById('ne_n').value.trim(), z = (k) => Math.max(0, Math.round(+document.getElementById('ne_' + k).value.replace(',', '.') || 0));
    const x = { name: n || 'Essen', kcal: z('kcal'), p: z('p'), c: z('c'), f: z('f') };
    if (!x.kcal) { document.getElementById('ne_kcal').focus(); return; }
    const e = nEssen(D, nVor); T.essen.push(x); if (e) { e.kcal += x.kcal; e.p += x.p; }
    render(); nBlattEssen(D); toast(`${x.name} nachgetragen`, () => { T.essen.splice(T.essen.indexOf(x), 1); if (e) { e.kcal -= x.kcal; e.p -= x.p; } }, render);
  }
  if (h === 'nessdel') { const i = +el.dataset.i, x = T.essen[i], e = nEssen(D, nVor); T.essen.splice(i, 1); if (e) { e.kcal -= x.kcal; e.p -= x.p; } render(); nBlattEssen(D);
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
  if (h === 'ntrdel') { const alt = T.training, wo = nWoche(D, nVor); T.training = null; if (alt.id) (D.sitzWeg ||= []).push(alt.id); D.einheitenGesamt--; if (wo) { wo[0] -= 1; wo[1] -= alt.saetze; } closeSheet(); render();
    toast('Training entfernt', () => { T.training = alt; D.sitzWeg = (D.sitzWeg || []).filter((x) => x !== alt.id); D.einheitenGesamt++; if (wo) { wo[0] += 1; wo[1] += alt.saetze; } }, render); }
  if (h === 'nwasser') {
    const inp = document.getElementById('n_wasser'), l = parseFloat(inp.value.replace(',', '.'));
    if (!(l >= 0 && l < 15)) { toast('Bitte Liter eintragen, z. B. 3,5'); inp.focus(); return; }
    const alt = T.wasser; T.wasser = Math.round(l * 1000); closeSheet(); render(); toast(`${fmt(l, 2)} l gespeichert`, () => { T.wasser = alt; }, render);
  }
  if (h === 'nsupp') { const x = (D.supps || []).find((y) => String(y.id) === el.dataset.id), i = x.woche.length - nVor; x.woche[i] = x.woche[i] ? 0 : 1; render(); nBlattSupps(D); }
}
