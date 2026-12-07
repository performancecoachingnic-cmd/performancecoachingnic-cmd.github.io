// Iron Log – Seite „Essen“ (Entwurf 03.12.2026)
// Wünsche Nic: Mahlzeiten abhaken · eigenes Essen tracken (Foto-KI, Beschreibung-KI, selbst eintragen) · mehrere Pläne · Woche · Einkaufsliste.
// Ohne aktiven Plan funktioniert die Seite als reiner Tracker.
import { ICON } from '../icons.js';
import { esc, fmt, ic, toast, sheet, closeSheet, bar, eh, zuAnz, vonAnz } from '../core.js';
import { ki, kiBereit, fotoKlein } from '../api.js';
import { prepAm, prepEnde, prepPlus, prepErsetzt } from '../daten_essen.js';
import { heuteIso } from '../daten_training.js';

const ePlan = (D) => D.mealPlans.list.find((x) => x.id === D.mealPlans.active) || null;
const ePlanMeals = (D) => { if (!ePlan(D)) return []; const weg = prepErsetzt(D, heuteIso()); return D.meals.filter((m) => !weg.has(+m.no) || m.eaten); };   // ersetzte Plan-Mahlzeiten fallen weg (Meal Prep)
export const eMahlzeitenHeute = ePlanMeals;
export const ePrepsHeute = (D) => prepAm(D, heuteIso()).map((p) => ({ ...p, eaten: !!(D.prepEaten || {})[p.id] }));
const E_TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const eHeute = () => (new Date().getDay() + 6) % 7;
const eMenge = (z) => (z.m != null ? `${fmt(z.m)} ${z.e === 'Stk' ? 'Stk' : z.e}` : '');
const eZutTxt = (z) => (z.m != null ? `${eMenge(z)} ${eOhneLaden(z.n)}` : eOhneLaden(z.n));
const eMengenZeile = (m) => m.z.filter((z) => z.m != null).map(eZutTxt).join(' · ');
const eProTag = (pl) => pl.tage[0].meals.length;
// Einkaufsliste: exakte Summe aller Mengen der 7 Tage (gleicher Name + Einheit), keine Packungsgrößen
const E_GRUPPEN = [['Fleisch & Fisch', /hähnchen|pute|rind|hack|lachs|thunfisch|fisch|schwein|garnele/i], ['Milchprodukte & Eier', /skyr|quark|milch|joghurt|käse|ei(er)?$|eier/i],
  ['Obst & Gemüse', /beere|banane|apfel|brokkoli|zucchini|paprika|gurke|tomate|zwiebel|bohne|kartoffel|salat|spinat|karotte|möhre|pilz|zitrone/i]];
// Einkaufsliste nur mit Lebensmitteln, ohne Läden (Nic 04.12.2026): „Reis (Kaufland, roh)“ → „Reis (roh)“
const E_LAEDEN = /\b(kaufland|lidl|aldi( süd| nord)?|rewe|edeka|netto|penny|norma|globus|rossmann|metro|marktkauf|tegut|famila|denn'?s|alnatura|amazon|myprotein|esn|more nutrition)\b/gi;
export const eOhneLaden = (n) => String(n || '').replace(/\(([^)]*)\)/g, (_, inn) => { const r = inn.replace(E_LAEDEN, '').split(',').map((x) => x.trim()).filter(Boolean).join(', '); return r ? `(${r})` : ''; })
  .replace(E_LAEDEN, '').replace(/\s{2,}/g, ' ').replace(/\s+([,)])/g, '$1').trim();
function eEinkauf(pl) {
  const sum = new Map(), vorrat = new Set();
  for (const t of pl.tage) for (const m of t.meals) for (const z of m.z) {
    const n = eOhneLaden(z.n);
    if (z.m == null) { n.split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => vorrat.add(x)); continue; }
    const k = n + '|' + z.e, x = sum.get(k) || { n, e: z.e, m: 0 }; x.m += z.m; sum.set(k, x);
  }
  const gr = [...E_GRUPPEN.map(([g]) => ({ g, items: [] })), { g: 'Sonstiges', items: [] }];
  for (const x of [...sum.values()].sort((a, b) => a.n.localeCompare(b.n, 'de'))) {
    const i = E_GRUPPEN.findIndex(([, re]) => re.test(x.n)); gr[i < 0 ? gr.length - 1 : i].items.push(x);
  }
  return { gruppen: gr.filter((g) => g.items.length), vorrat: [...vorrat], anzahl: sum.size };
}
// Ziele: aus dem aktiven Plan, sonst Grundziel aus den Einstellungen
export const eZiel = (D) => (ePlan(D) || {}).ziel || { kcal: D.settings.kcal, p: D.settings.p, c: D.settings.c, f: D.settings.f };
export const tagesSumme = (D) => [...ePlanMeals(D).filter((m) => m.eaten && !m.skipped), ...ePrepsHeute(D).filter((p) => p.eaten).map((p) => ({ kcal: +p.kcal || 0, p: +p.p || 0, c: +p.c || 0, f: +p.f || 0 })), ...D.food]
  .reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), { kcal: 0, p: 0, c: 0, f: 0 });
// Hinweis Google (Nic 05.12.2026, Datenschutz): kostenlose Gemini-Stufe, Inhalte können bei Google verwendet werden
const E_GOOGLE = (was) => `<div class="small" style="margin-top:10px;padding:8px 10px;border-radius:8px;background:var(--accent-soft);line-height:1.4">${ic(was === 'Foto' ? 'camera' : 'text', 14)} ${was} geht zur Schätzung an Google. ${was === 'Foto' ? 'Nur das Essen fotografieren, <b>keine Personen</b>.' : 'Keine persönlichen Angaben reinschreiben.'} <a href="datenschutz.html" style="color:var(--accent)">Mehr</a></div>`;
const E_SRC = { foto: 'Foto · KI', beschreibung: 'Beschreibung · KI', selbst: 'Selbst eingetragen', alt: 'alte App' };

export function essenKopf(D) {
  const pl = ePlan(D);
  return { title: 'Essen', sub: pl ? `Plan: ${esc(pl.name)} · ${fmt(pl.ziel.kcal)} kcal` : `Ohne Plan · Grundziel ${fmt(D.settings.kcal)} kcal` };
}

export function essen(D) {
  const g = eZiel(D), e = tagesSumme(D), open = Math.round(g.kcal - e.kcal), ms = ePlanMeals(D), mp = ePrepsHeute(D);
  const offen = ms.filter((m) => !m.eaten && !m.skipped).length + mp.filter((p) => !p.eaten).length, alle = ms.length + mp.length;
  const zeilen = [...ms.map((m) => ({ t: m.time, h: `
      <div class="li${m.eaten || m.skipped ? ' done' : ''}"><span class="time">${m.time}</span>
        <div class="body"><b>${esc(m.name)}</b><div class="muted">${m.skipped ? 'Ausgelassen' : `${esc(eOhneLaden(m.title))} · ${m.kcal} kcal${m.changed ? ' · geändert' : ''}`}</div>${m.skipped ? '' : `<div class="small" style="margin-top:2px">${esc(eMengenZeile(m))}</div>`}</div>
        <button class="btn ghost small" data-h="mopt" data-no="${m.no}" aria-label="Mehr zu ${esc(m.name)}">${ic('dots', 20)}</button>
        <span class="check${m.eaten ? ' on' : ''}" role="checkbox" aria-checked="${!!m.eaten}" tabindex="0" aria-label="${esc(m.name)} gegessen" data-h="meal" data-no="${m.no}">${ICON.check}</span>
      </div>` })), ...mp.map((p) => ({ t: p.time, h: ePrepZeile(p) }))].sort((a, b) => String(a.t).localeCompare(String(b.t)));
  const pl = ePlan(D);
  return `
  <button class="e-planzeile" data-h="plaene" id="ePlanZeile" aria-label="Essensplan wechseln oder neu anlegen">
    <span class="muted">Plan</span><b>${pl ? esc(pl.name) : 'Ohne Plan'}</b><span class="e-planzeile-r">Ändern ${ic('chev', 14)}</span></button>

  <section class="card">
    <div class="card-h"><h2>Heute</h2><span class="meta">${open >= 0 ? 'offen' : 'drüber'} <b class="tab">${fmt(Math.abs(open))}</b> kcal</span></div>
    <div style="margin-bottom:6px"><span class="num">${fmt(e.kcal)}<small>/ ${fmt(g.kcal)} kcal</small></span></div>
    ${bar(e.kcal, g.kcal, true)}
    <div class="grid3" style="margin-top:12px">
      ${[['Protein', e.p, g.p], ['Kohlenhydrate', e.c, g.c], ['Fett', e.f, g.f]].map(([l, a, b]) => `<div class="meter"><div class="between small"><span>${l}</span><span><b>${fmt(a)}</b>/${fmt(b)}</span></div>${bar(a, b)}</div>`).join('')}
    </div>
  </section>

  <section class="card key">
    <div class="card-h"><h2>Essen eintragen</h2></div>
    <div class="grid3">
      <button class="btn" data-h="add" data-m="foto" style="flex-direction:column;gap:4px;padding:12px 4px">${ic('camera', 22)}<span class="small">Foto</span></button>
      <button class="btn" data-h="add" data-m="beschreibung" style="flex-direction:column;gap:4px;padding:12px 4px">${ic('text', 22)}<span class="small">Beschreiben</span></button>
      <button class="btn" data-h="add" data-m="selbst" style="flex-direction:column;gap:4px;padding:12px 4px">${ic('pen', 22)}<span class="small">Selbst</span></button>
    </div>
  </section>

  ${alle ? `<section class="card">
    <div class="card-h"><h2>Mahlzeiten</h2><span class="meta">${alle - offen} / ${alle}</span></div>
    <div class="list">${zeilen.map((z) => z.h).join('')}</div>
    ${ms.length ? '<button class="btn block" data-h="pwoche" style="margin-top:10px">Ganze Woche ansehen</button>' : ''}
  </section>` : `<section class="card"><div class="empty"><b>Kein Essensplan aktiv</b>Du trackst frei. Einen Plan kannst du jederzeit oben unter „Neuer Plan“ anlegen, musst du aber nicht.</div></section>`}

  ${ePrepKarte(D)}

  <section class="card">
    <div class="card-h"><h2>Eingetragen</h2><span class="meta">${D.food.length}</span></div>
    ${D.food.length ? `<div class="list">${D.food.map((x) => `
      <div class="li"><span class="time">${x.time}</span>
        <div class="body"><b>${esc(x.name)}</b><div class="muted">${x.kcal} kcal · P ${x.p} · KH ${x.c} · F ${x.f} · ${E_SRC[x.src]}</div></div>
        <button class="btn ghost small" data-h="fdel" data-id="${x.id}" aria-label="${esc(x.name)} löschen">${ic('x', 18)}</button>
      </div>`).join('')}</div>` : '<div class="muted small">Noch nichts außerhalb des Plans eingetragen.</div>'}
  </section>

  ${ePlan(D) ? `<section class="card"><button class="btn block" data-h="einkauf" style="justify-content:space-between">
    <span class="row">${ic('cart', 20)}<span>Einkaufsliste · 7 Tage</span></span><span class="muted small">${eEinkauf(ePlan(D)).anzahl} Positionen ${ic('chev', 16)}</span></button></section>` : ''}`;
}

// Wochenübersicht steht seit 04.12.2026 unter Fortschritt (Nic)
export function essenWocheKarte(D) { const g = eZiel(D); return `<section class="card">
    <div class="card-h"><h2>Essen diese Woche</h2><span class="meta">Ziel ${fmt(g.kcal)} kcal · ${g.p} g P</span></div>
    ${eWoche(D)}
  </section>`; }
function eWoche(D) {
  const g = eZiel(D), today = tagesSumme(D);
  const days = D.week.map((w, i) => i === D.week.length - 1 ? { ...w, kcal: today.kcal, p: today.p, heute: true } : w);
  const max = Math.max(g.kcal * 1.2, ...days.map((d) => d.kcal || 0));
  return `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:120px;position:relative">
    <div style="position:absolute;left:0;right:0;bottom:${g.kcal / max * 100}%;border-top:1px dashed var(--line);pointer-events:none"></div>
    ${days.map((d) => `<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px">
      <span class="small tab muted" style="font-size:10px">${d.kcal ? fmt(d.kcal / 1000, 1) + 'k' : ''}</span>
      <div style="width:70%;height:${(d.kcal || 0) / max * 100}%;min-height:2px;border-radius:4px;background:${d.heute ? 'var(--accent)' : Math.abs((d.kcal || 0) - g.kcal) <= g.kcal * 0.05 ? 'var(--ok, #3c9a5f)' : 'var(--line)'}"></div>
    </div>`).join('')}
  </div>
  <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;margin-top:6px">
    ${days.map((d) => `<div class="small"><b>${d.d}</b><div class="muted tab" style="font-size:11px">${d.p != null ? d.p + ' P' : '–'}</div></div>`).join('')}
  </div>
  <div class="muted small" style="margin-top:8px">Grün = Kalorien im Ziel (±5 %). Schnitt 6 Tage: ${fmt(days.slice(0, 6).reduce((a, d) => a + d.kcal, 0) / 6)} kcal · ${fmt(days.slice(0, 6).reduce((a, d) => a + d.p, 0) / 6)} g Protein</div>`;
}

// Entwurf: grobe Beispielschätzung statt echter KI (die kommt über den Server)
function eSchaetzen(txt) {
  const t = txt.toLowerCase(), r = { name: txt.trim() || 'Mahlzeit', kcal: 450, p: 25, c: 45, f: 18, sicher: 'mittel' };
  if (/döner/.test(t)) Object.assign(r, { kcal: 720, p: 38, c: 70, f: 30 });
  if (/pizza/.test(t)) Object.assign(r, { kcal: 900, p: 36, c: 105, f: 34 });
  if (/burger/.test(t)) Object.assign(r, { kcal: 650, p: 32, c: 48, f: 35 });
  if (/salat/.test(t)) Object.assign(r, { kcal: 320, p: 20, c: 14, f: 20 });
  return { ...r, beispiel: true };
}
// Echte Schätzung über den Server (Gemini), ohne Server: Beispielwerte
async function eKiSchaetzen(text, bild) {
  if (!kiBereit()) return eSchaetzen(text || 'Erkanntes Gericht');
  return ki('schaetzen', { text, bild: bild ? await fotoKlein(bild) : undefined });
}
const eLaedt = (t) => `<div class="row muted" style="margin-top:14px;gap:8px"><span class="spin" aria-hidden="true"></span>${t}</div>`;

function eErgebnis(r, src) {
  return `<div class="card" style="margin:14px 0 0;box-shadow:none">
    <div class="between"><b>KI-Schätzung</b><span class="badge">Sicherheit ${r.sicher}</span></div>
    <div class="field" style="margin-top:10px"><label for="fn">Name</label><input id="fn" class="input" value="${esc(r.name)}"></div>
    ${eMakroFelder(r)}
    ${r.annahmen && r.annahmen.length ? `<div class="muted small" style="margin-top:8px">Annahmen: ${r.annahmen.map(esc).join(' · ')}</div>` : ''}
    <div class="muted small" style="margin-top:6px">Werte prüfen und bei Bedarf ändern.${r.beispiel ? ' <b>Beispielwerte</b>: Server noch nicht verbunden.' : ''}</div>
  </div>
  <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="fSave" data-src="${src}">Eintragen</button></div>`;
}
const eMakroFelder = (r = {}) => `<div class="grid2" style="grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px">
  ${[['kcal', 'kcal'], ['p', 'Protein'], ['c', 'Kohlenhydrate'], ['f', 'Fett']].map(([k, l]) => `<div class="field"><label for="f_${k}">${l}</label><input id="f_${k}" class="input" inputmode="numeric" value="${r[k] ?? ''}"></div>`).join('')}</div>`;

function eSpeichern(D, render, src) {
  const v = (k) => Math.round(parseFloat((document.getElementById('f_' + k).value || '0').replace(',', '.')) || 0);
  const name = document.getElementById('fn').value.trim();
  if (!name || !v('kcal')) { toast('Bitte Name und kcal eintragen'); return; }
  const x = { id: Date.now(), time: new Date().toTimeString().slice(0, 5), name, kcal: v('kcal'), p: v('p'), c: v('c'), f: v('f'), src };
  D.food.push(x); closeSheet(); render();
  toast(`${name} eingetragen`, () => { D.food = D.food.filter((y) => y !== x); }, render);
}

// ---------- Meal Prep (Nic 04.12.2026) ----------
// Gericht einmal kochen, x Tage essen: steht zur Uhrzeit in Mahlzeiten und Tagesplan, zählt erst nach „gegessen“.
const EP_NAMEN = ['Frühstück', 'Mittagessen', 'Snack', 'Abendessen'];
const EP_ZEIT = { 'Frühstück': '07:30', 'Mittagessen': '12:30', 'Snack': '16:00', 'Abendessen': '19:00' };
const epDatum = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
const epTage = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
function epStand(p) {
  const h = heuteIso(), ende = prepEnde(p);
  if (p.start > h) return `ab ${epDatum(p.start)} · ${p.tage} Tage`;
  if (ende < h) return `beendet ${epDatum(ende)}`;
  const rest = epTage(h, ende) + 1;
  return rest === 1 ? 'heute letzter Tag' : `noch ${rest} Tage · bis ${epDatum(ende)}`;
}
function ePrepZeile(p) {
  return `
      <div class="li${p.eaten ? ' done' : ''}"><span class="time">${p.time}</span>
        <div class="body"><b>${esc(p.name)}</b><span class="badge">Meal Prep</span><div class="muted">${esc(p.title)} · ${p.kcal} kcal</div><div class="small" style="margin-top:2px">P ${p.p} · KH ${p.c} · F ${p.f} · ${epStand(p)}</div></div>
        <button class="btn ghost small" data-h="prepopt" data-id="${p.id}" aria-label="Mehr zu ${esc(p.title)}">${ic('dots', 20)}</button>
        <span class="check${p.eaten ? ' on' : ''}" role="checkbox" aria-checked="${p.eaten}" tabindex="0" aria-label="${esc(p.title)} gegessen" data-h="prep" data-id="${p.id}">${ICON.check}</span>
      </div>`;
}
function ePrepKarte(D) {
  const h = heuteIso(), L = D.preps || [];
  const akt = L.filter((p) => prepEnde(p) >= h).sort((a, b) => (a.start + a.time).localeCompare(b.start + b.time));
  const alt = L.filter((p) => prepEnde(p) < h).sort((a, b) => prepEnde(b).localeCompare(prepEnde(a))).slice(0, 6);
  return `<section class="card" id="ePrepKarte">
    <div class="card-h"><h2>Meal Prep</h2><button class="btn small primary" data-h="prepneu">+ Meal Prep</button></div>
    ${akt.length ? `<div class="list">${akt.map((p) => `
      <div class="li"><span class="time">${p.time}</span>
        <div class="body"><b>${esc(p.title)}</b><div class="muted">${esc(p.name)} · ${p.kcal} kcal · P ${p.p}</div><div class="small" style="margin-top:2px">${epStand(p)}${p.ersetzt != null ? ' · ersetzt Plan-Mahlzeit' : ''}</div></div>
        <button class="btn ghost small" data-h="prepopt" data-id="${p.id}" aria-label="Mehr zu ${esc(p.title)}">${ic('dots', 20)}</button>
      </div>`).join('')}</div>` : '<div class="muted small">Einmal kochen, mehrere Tage essen: z. B. Porridge 5 Tage als Frühstück oder Nudelsalat 7 Tage als Mittagessen. Es steht dann zur Uhrzeit im Tagesplan und zählt, sobald du es abhakst.</div>'}
    ${alt.length ? `<details style="margin-top:10px"><summary class="small muted" style="cursor:pointer">Frühere Meal Preps (${alt.length})</summary><div class="list" style="margin-top:6px">${alt.map((p) => `
      <div class="li"><div class="body"><b>${esc(p.title)}</b><div class="muted">${esc(p.name)} · ${p.kcal} kcal · ${epStand(p)}</div></div>
        <button class="btn small" data-h="prepwieder" data-id="${p.id}">Wieder kochen</button></div>`).join('')}</div></details>` : ''}
  </section>`;
}

function ePrepForm(D, render, p, vorlage) {
  const neu = !p, h = heuteIso(), pl = ePlan(D), morgen = prepPlus(h, 1);
  const x = p ? { ...p } : { title: '', name: 'Mittagessen', time: '12:30', kcal: '', p: '', c: '', f: '', tage: 5, ersetzt: null, ...(vorlage || {}), id: 'mp' + Date.now().toString(36), start: h };
  const planM = pl ? [...new Map(pl.tage.flatMap((t) => t.meals || []).map((m) => [m.no, m])).values()].sort((a, b) => a.no - b.no) : [];
  const starts = [[h, 'Heute'], [morgen, 'Morgen'], ...(x.start !== h && x.start !== morgen ? [[x.start, epDatum(x.start)]] : [])];
  sheet(`<h2>${neu ? 'Neues Meal Prep' : 'Meal Prep bearbeiten'}</h2>
    <div class="field" style="margin-top:12px"><label for="pp_t">Gericht</label><input id="pp_t" class="input" placeholder="z. B. Nudelsalat mit Hähnchen" value="${esc(x.title)}"></div>
    <div class="field" style="margin-top:10px"><label>Mahlzeit</label><div class="row" style="flex-wrap:wrap;gap:6px">${EP_NAMEN.map((n) => `<button type="button" class="chip${x.name === n ? ' on' : ''}" data-pn="${n}">${n}</button>`).join('')}</div></div>
    <div class="field" style="margin-top:10px"><label for="pp_z">Uhrzeit</label><input id="pp_z" class="input" type="time" lang="de" value="${x.time}" style="max-width:140px"></div>
    <div class="between" style="margin-top:16px"><b class="small">Makros pro Portion</b><button type="button" class="btn ghost small" id="pp_ki">${ic('text', 16)} Mit KI schätzen</button></div>
    <div id="pp_kibox"></div>
    ${eMakroFelder(x)}
    <div class="field" style="margin-top:14px"><label>Start</label><div class="row" style="gap:6px">${starts.map(([d, l]) => `<button type="button" class="chip${x.start === d ? ' on' : ''}" data-ps="${d}">${l}</button>`).join('')}</div></div>
    <div class="field" style="margin-top:10px"><label for="pp_d">Wie viele Tage?</label><div class="row" style="gap:6px;flex-wrap:wrap">${[3, 5, 7].map((n) => `<button type="button" class="chip${+x.tage === n ? ' on' : ''}" data-pd="${n}">${n} Tage</button>`).join('')}<input id="pp_d" class="input" inputmode="numeric" value="${x.tage}" style="width:72px" aria-label="Anzahl Tage"></div></div>
    ${planM.length ? `<div class="field" style="margin-top:10px"><label for="pp_e">Zum Essensplan</label><select id="pp_e" class="input"><option value="">Zusätzlich essen</option>${planM.map((m) => `<option value="${m.no}"${x.ersetzt != null && +x.ersetzt === +m.no ? ' selected' : ''}>Ersetzt ${esc(m.name)} (${m.time})</option>`).join('')}</select></div>` : ''}
    <div class="muted small" id="pp_info" style="margin-top:10px"></div>
    <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="pp_ok">Speichern</button></div>`);
  const $ = (id) => document.getElementById(id), alle = (a) => [...document.querySelectorAll(`#sheet [${a}]`)];
  const info = () => { const n = Math.max(1, Math.min(60, parseInt($('pp_d').value) || 1)); $('pp_info').textContent = `${n} ${n === 1 ? 'Portion' : 'Portionen'} · ${epDatum(x.start)} bis ${epDatum(prepPlus(x.start, n - 1))}`; };
  alle('data-pn').forEach((b) => (b.onclick = () => { if ($('pp_z').value === EP_ZEIT[x.name]) $('pp_z').value = EP_ZEIT[b.dataset.pn]; x.name = b.dataset.pn; alle('data-pn').forEach((y) => y.classList.toggle('on', y === b)); }));
  alle('data-ps').forEach((b) => (b.onclick = () => { x.start = b.dataset.ps; alle('data-ps').forEach((y) => y.classList.toggle('on', y === b)); info(); }));
  alle('data-pd').forEach((b) => (b.onclick = () => { $('pp_d').value = b.dataset.pd; alle('data-pd').forEach((y) => y.classList.toggle('on', y === b)); info(); }));
  $('pp_d').oninput = () => { alle('data-pd').forEach((y) => y.classList.toggle('on', y.dataset.pd === $('pp_d').value)); info(); };
  if ($('pp_e')) $('pp_e').onchange = () => { const m = planM.find((y) => String(y.no) === $('pp_e').value); if (!m) return; $('pp_z').value = m.time || $('pp_z').value; const n = EP_NAMEN.find((y) => y === m.name); if (n) alle('data-pn').find((y) => y.dataset.pn === n).click(); };
  info();
  $('pp_ki').onclick = () => {
    $('pp_kibox').innerHTML = `<div class="field" style="margin-top:8px"><label for="pp_kt">Was ist in einer Portion?</label><textarea id="pp_kt" class="input" rows="2" placeholder="z. B. 80 g Haferflocken, 250 ml Milch, 30 g Proteinpulver, 100 g Beeren">${esc($('pp_t').value)}</textarea></div>
      <button type="button" class="btn block" id="pp_kgo" style="margin-top:8px">Schätzen</button><div id="pp_kres"></div>`;
    $('pp_kgo').onclick = async () => {
      const t = $('pp_kt').value.trim(); if (!t) { toast('Bitte beschreiben, was in einer Portion ist'); return; }
      $('pp_kres').innerHTML = eLaedt('KI schätzt …');
      try {
        const r = await eKiSchaetzen(`1 Portion: ${t}`);
        ['kcal', 'p', 'c', 'f'].forEach((k) => { $('f_' + k).value = Math.round(+r[k] || 0); });
        if (!$('pp_t').value.trim() && r.name) $('pp_t').value = r.name;
        $('pp_kres').innerHTML = `<div class="muted small" style="margin-top:8px">Werte eingesetzt, bitte prüfen.${r.beispiel ? ' <b>Beispielwerte</b>: Server noch nicht verbunden.' : ''}</div>`;
      } catch (e) { $('pp_kres').innerHTML = `<div class="muted small" style="margin-top:8px;color:var(--warn,#b4561e)">${esc(e.message)}</div>`; }
    };
  };
  $('pp_t').oninput = () => ($('pp_t').style.borderColor = '');
  $('pp_ok').onclick = () => {
    const v = (k) => Math.round(parseFloat(($('f_' + k).value || '0').replace(',', '.')) || 0);
    x.title = $('pp_t').value.trim(); x.time = $('pp_z').value || x.time;
    x.tage = Math.max(1, Math.min(60, parseInt($('pp_d').value) || 0));
    Object.assign(x, { kcal: v('kcal'), p: v('p'), c: v('c'), f: v('f') });
    x.ersetzt = $('pp_e') && $('pp_e').value !== '' ? +$('pp_e').value : null;
    if (!x.title) { const t = $('pp_t'); t.style.borderColor = 'var(--warn,#d9534f)'; t.focus(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); toast('Bitte oben das Gericht eintragen'); return; }
    if (!x.kcal) { toast('Bitte kcal pro Portion eintragen'); return; }
    if (!/^\d\d:\d\d$/.test(x.time)) { toast('Bitte eine Uhrzeit wählen'); return; }
    const L = (D.preps ||= []), i = L.findIndex((y) => y.id === x.id), vorher = i >= 0 ? L[i] : null;
    if (i >= 0) L[i] = x; else L.push(x);
    closeSheet(); render();
    toast(neu ? `${x.title}: ${x.tage} ${x.tage === 1 ? 'Tag' : 'Tage'} eingeplant` : 'Meal Prep gespeichert', () => { const j = L.indexOf(x); if (vorher) L[j] = vorher; else L.splice(j, 1); }, render);
  };
}

function ePrepAktion(el, D, render) {
  const h = el.dataset.h, L = (D.preps ||= []), p = L.find((y) => y.id === el.dataset.id), PE = (D.prepEaten ||= {}), tag = heuteIso();
  if (h === 'prepneu') return ePrepForm(D, render, null);
  if (!p) return;
  if (h === 'prep') {
    const vorher = PE[p.id];
    if (vorher) delete PE[p.id]; else PE[p.id] = true;
    render();
    toast(PE[p.id] ? `${p.title} gegessen` : `${p.title} wieder offen`, () => { if (vorher) PE[p.id] = vorher; else delete PE[p.id]; }, render);
  }
  if (h === 'prepopt') {
    const laeuft = p.start <= tag && prepEnde(p) > tag;
    sheet(`<h2>${esc(p.title)}</h2><div class="muted small">${esc(p.name)} · ${p.time} · ${p.kcal} kcal · P ${p.p} · KH ${p.c} · F ${p.f}</div><div class="small" style="margin-top:4px">${epStand(p)}</div>
      <div class="list" style="margin-top:12px">
        <button class="btn block" data-h="prepedit" data-id="${p.id}">Bearbeiten</button>
        ${laeuft ? `<button class="btn block" data-h="prepende" data-id="${p.id}">Heute ist der letzte Tag</button>` : ''}
        <button class="btn block" data-h="prepdel" data-id="${p.id}" style="color:var(--bad,#c0392b)">Löschen</button>
      </div><div class="btns" style="margin-top:14px"><button class="btn" data-close>Schließen</button></div>`);
  }
  if (h === 'prepedit') ePrepForm(D, render, p);
  if (h === 'prepwieder') { const { id: _i, start: _s, ...rest } = p; ePrepForm(D, render, null, rest); }
  if (h === 'prepende') { const vorher = p.tage; p.tage = epTage(p.start, tag) + 1; closeSheet(); render(); toast(`${p.title} endet heute`, () => { p.tage = vorher; }, render); }
  if (h === 'prepdel') {
    // heute schon gegessen: bleibt als normaler Eintrag stehen (zählt weiter), frühere Tage bleiben ohnehin gespeichert
    const i = L.indexOf(p), sid = PE[p.id], x = sid ? { id: Date.now(), sid: sid === true ? undefined : sid, tag, time: p.time, name: p.title, kcal: p.kcal, p: p.p, c: p.c, f: p.f, src: 'selbst', art: 'frei' } : null;
    L.splice(i, 1); delete PE[p.id]; if (x) D.food.push(x);
    closeSheet(); render();
    toast(`${p.title} gelöscht`, () => { L.splice(i, 0, p); if (x) { D.food = D.food.filter((y) => y !== x); PE[p.id] = x.sid || true; } }, render);
  }
}

export function essenAktion(el, D, render) {
  const h = el.dataset.h, m = D.meals.find((x) => x.no === +el.dataset.no);
  if (/^prep/.test(h)) return ePrepAktion(el, D, render);
  if (h === 'meal') {
    const before = { ...m }; m.eaten = !m.eaten; m.skipped = false; render();
    toast(m.eaten ? `${m.name} gegessen` : `${m.name} wieder offen`, () => Object.assign(m, before), render);
  }
  if (h === 'mopt') {
    sheet(`<h2>${esc(m.name)}</h2><div class="muted small">${esc(eOhneLaden(m.title))} · ${m.kcal} kcal · P ${m.p} · KH ${m.c} · F ${m.f}</div>
      <div class="list" style="margin-top:12px">
        <button class="btn block" data-h="manders" data-no="${m.no}">Anders gegessen (Menge ändern)</button>
        <button class="btn block" data-h="mersetzt" data-no="${m.no}">Ersetzt durch etwas anderes</button>
        <button class="btn block" data-h="mskip" data-no="${m.no}">Ausgelassen</button>
        <button class="btn block" data-h="mrezept" data-no="${m.no}">Rezept ansehen</button>
      </div><div class="btns" style="margin-top:14px"><button class="btn" data-close>Schließen</button></div>`);
  }
  if (h === 'mskip') { const b = { ...m }; m.skipped = true; m.eaten = false; closeSheet(); render(); toast(`${m.name} ausgelassen`, () => Object.assign(m, b), render); }
  if (h === 'manders') {
    sheet(`<h2>${esc(m.name)} anders gegessen</h2><div class="muted small">Trag ein, was du wirklich gegessen hast.</div>${eMakroFelder(m)}
      <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="mSave">Speichern</button></div>`);
    document.getElementById('mSave').onclick = () => {
      const b = { ...m }; for (const k of ['kcal', 'p', 'c', 'f']) m[k] = Math.round(+document.getElementById('f_' + k).value || 0);
      m.eaten = true; m.changed = true; closeSheet(); render(); toast(`${m.name} geändert`, () => Object.assign(m, b), render);
    };
  }
  if (h === 'mersetzt') { const b = { ...m }; m.skipped = true; m.eaten = false; render(); toast(`${m.name} ersetzt`, () => Object.assign(m, b), render); return essenAktion({ dataset: { h: 'add', m: 'beschreibung' } }, D, render); }
  if (h === 'mrezept') {
    sheet(`<h2>${esc(eOhneLaden(m.title))}</h2><div class="muted small">${m.kcal} kcal · P ${m.p} · KH ${m.c} · F ${m.f}</div>
      <h3>Zutaten</h3><div class="list">${m.z.map((z) => `<div class="li"><span class="tab" style="min-width:64px;font-weight:600">${eMenge(z)}</span><div class="body">${esc(eOhneLaden(z.n))}</div></div>`).join('')}</div>
      ${m.steps && m.steps.length ? `<h3>Zubereitung</h3><ol>${m.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      <div class="btns" style="margin-top:18px"><button class="btn" data-close>Schließen</button></div>`);
  }
  if (h === 'add') {
    const mode = el.dataset.m;
    if (mode === 'selbst') {
      sheet(`<h2>Selbst eintragen</h2><div class="field" style="margin-top:12px"><label for="fn">Was?</label><input id="fn" class="input" placeholder="z. B. Proteinriegel"></div>${eMakroFelder()}
        <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="fSave">Eintragen</button></div>`);
      document.getElementById('fSave').onclick = () => eSpeichern(D, render, 'selbst');
    }
    if (mode === 'beschreibung') {
      sheet(`<h2>Beschreiben</h2><div class="muted small">Was und wie viel? Die KI schätzt die Makros.</div>
        <div class="field" style="margin-top:12px"><label for="fd">Beschreibung</label><textarea id="fd" class="input" rows="3" placeholder="z. B. Döner mit Fleisch, Salat, Knoblauchsoße, ohne Zwiebeln"></textarea></div>
        ${E_GOOGLE('Text')}<div id="fRes"></div><div class="btns" style="margin-top:14px" id="fBtns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="fGo">Schätzen</button></div>`);
      document.getElementById('fGo').onclick = async () => {
        const txt = document.getElementById('fd').value.trim(); if (!txt) { toast('Bitte beschreiben, was du gegessen hast'); return; }
        const res = document.getElementById('fRes'), btns = document.getElementById('fBtns'); btns.hidden = true; res.innerHTML = eLaedt('KI schätzt …');
        try { res.innerHTML = eErgebnis(await eKiSchaetzen(txt), 'beschreibung'); btns.remove(); document.getElementById('fSave').onclick = () => eSpeichern(D, render, 'beschreibung'); }
        catch (e) { res.innerHTML = `<div class="muted small" style="margin-top:12px;color:var(--warn,#b4561e)">${esc(e.message)}</div>`; btns.hidden = false; }
      };
    }
    if (mode === 'foto') {
      sheet(`<h2>Foto</h2><div class="muted small">Foto vom Teller machen oder auswählen. Die KI erkennt das Essen und schätzt die Menge.</div>${E_GOOGLE('Foto')}
        <label class="btn primary block" style="margin-top:14px">${ic('camera', 20)} Foto aufnehmen<input id="fp" type="file" accept="image/*" capture="environment" hidden></label>
        <div class="field" style="margin-top:10px"><label for="fd">Hinweis (optional)</label><input id="fd" class="input" placeholder="z. B. große Portion, mit Öl gebraten"></div>
        <div id="fRes"></div>`);
      document.getElementById('fp').onchange = (ev) => {
        const f = ev.target.files[0]; if (!f) return;
        const url = URL.createObjectURL(f), res = document.getElementById('fRes'), bild = `<img src="${url}" alt="Dein Foto" style="width:100%;border-radius:12px;margin-top:12px">`;
        res.innerHTML = bild + eLaedt('KI erkennt das Essen …');
        eKiSchaetzen(document.getElementById('fd').value.trim(), f).then((r) => {
          res.innerHTML = bild + eErgebnis(r, 'foto'); document.getElementById('fSave').onclick = () => eSpeichern(D, render, 'foto');
        }).catch((e) => { res.innerHTML = bild + `<div class="muted small" style="margin-top:12px;color:var(--warn,#b4561e)">${esc(e.message)} Du kannst ein neues Foto aufnehmen.</div>`; });
      };
    }
  }
  if (h === 'fdel') {
    const x = D.food.find((y) => y.id === +el.dataset.id); D.food = D.food.filter((y) => y !== x); render();
    toast(`${x.name} gelöscht`, () => D.food.push(x), render);
  }
  if (h === 'einkauf') {
    const pl = ePlan(D), E = eEinkauf(pl);
    sheet(`<h2>Einkaufsliste</h2><div class="muted small">${esc(pl.name)} · Mo–So · genau die Mengen aus dem Plan</div>
      ${E.gruppen.map((g) => `<h3>${esc(g.g)}</h3><div class="list">${g.items.map((x) => `
        <label class="li" style="cursor:pointer"><input type="checkbox" style="width:20px;height:20px"><div class="body"><b>${esc(x.n)}</b></div><span class="tab" style="font-weight:600">${eMenge(x)}</span></label>`).join('')}</div>`).join('')}
      ${E.vorrat.length ? `<h3>Vorrat</h3><div class="muted small">Ohne Menge im Plan, bitte prüfen ob da: ${esc(E.vorrat.join(', '))}</div>` : ''}
      <div class="btns" style="margin-top:18px"><button class="btn" data-close>Schließen</button></div>`);
  }
  if (h === 'pwoche') eWocheZeigen(D, eHeute());
  if (h === 'plaene') {
    const L = D.mealPlans;
    sheet(`<h2>Essenspläne</h2><div class="muted small">Der aktive Plan bestimmt Mahlzeiten und Einkaufsliste. Ohne Plan trackst du frei.</div>
      <div class="list" style="margin-top:12px">
        ${L.list.map((x) => `<div class="li" style="padding-right:4px"><button data-h="pwahl" data-id="${x.id}" style="flex:1;display:flex;gap:12px;align-items:center;text-align:left;background:none;border:0;padding:0;color:inherit;font:inherit;min-width:0">
          <span class="check${L.active === x.id ? ' on' : ''}">${ICON.check}</span><div class="body"><b>${esc(x.name)}</b><div class="muted">${fmt(x.ziel.kcal)} kcal · P ${x.ziel.p} · KH ${x.ziel.c} · F ${x.ziel.f} · ${eProTag(x)} Mahlzeiten/Tag</div></div></button>
          <button class="btn ghost small" data-h="pweg" data-id="${x.id}" style="color:var(--bad)" aria-label="${esc(x.name)} löschen">Löschen</button></div>`).join('')}
        <button class="li" data-h="pwahl" data-id="" style="width:100%;text-align:left;background:none;border:0">
          <span class="check${!L.active ? ' on' : ''}">${ICON.check}</span><div class="body"><b>Ohne Plan</b><div class="muted">Nur tracken · Grundziel ${fmt(D.settings.kcal)} kcal</div></div></button>
      </div>
      <div class="btns" style="margin-top:14px"><button class="btn" data-close>Schließen</button><button class="btn primary" data-h="pneu">${ic('plus', 18)} Neuer Plan</button></div>`);
  }
  if (h === 'pwahl') {
    const b = D.mealPlans.active, bm = D.meals; D.mealPlans.active = el.dataset.id || null; D.meals = ePlan(D) ? ePlan(D).tage[eHeute()].meals.map((m) => ({ ...m })) : []; closeSheet(); render();
    toast(ePlan(D) ? `Plan: ${ePlan(D).name}` : 'Ohne Plan: nur tracken', () => { D.mealPlans.active = b; D.meals = bm; }, render);
  }
  if (h === 'pweg') {
    const L = D.mealPlans, x = L.list.find((p) => p.id === el.dataset.id); if (!x) return;
    const akt = L.active === x.id;
    sheet(`<h2>${esc(x.name)} löschen?</h2><div class="muted">Der Plan mit allen Mahlzeiten verschwindet. Was du schon eingetragen hast, bleibt.${akt ? ' Danach trackst du frei ohne Plan.' : ''}</div>
      <div class="btns" style="margin-top:14px"><button class="btn" data-h="plaene">Abbrechen</button><button class="btn primary" id="pwegJa" style="background:var(--bad);border-color:var(--bad)">Löschen</button></div>`);
    document.getElementById('pwegJa').onclick = () => {
      const i = L.list.indexOf(x), bm = D.meals;
      L.list.splice(i, 1); if (akt) { L.active = null; D.meals = []; }
      closeSheet(); render();
      toast(`${x.name} gelöscht`, () => { L.list.splice(i, 0, x); if (akt) { L.active = x.id; D.meals = bm; } }, render);
    };
  }
  if (h === 'pneu') planNeu(D, render);
}

// Meal Prep der Woche: welches Gericht, wie viele Portionen, an welchen Tagen
function ePrepHtml(pl) {
  const L = new Map();
  pl.tage.forEach((t, d) => t.meals.filter((m) => m.zub === 'prep').forEach((m) => { const x = L.get(m.title) || { m, tage: [] }; x.tage.push(E_TAGE[d]); L.set(m.title, x); }));
  if (!L.size) return '';
  return `<div class="card" style="margin:10px 0 0;box-shadow:none;padding:10px 12px"><b>Meal Prep diese Woche</b>
    ${[...L.values()].map((x) => `<div class="small" style="margin-top:6px"><b>${esc(eOhneLaden(x.m.title))}</b> · ${x.tage.length} Portionen (${x.tage.length === 7 ? 'Mo–So' : x.tage.join(', ')})<div class="muted">${x.m.z.filter((z) => z.m != null).map((z) => `${fmt(z.m * x.tage.length)} ${z.e} ${esc(eOhneLaden(z.n))}`).join(' · ')} gesamt</div></div>`).join('')}
    <div class="muted small" style="margin-top:6px">Einmal kochen, portionieren, einfrieren.</div></div>`;
}

// ---------- Woche ansehen: alle 7 Tage des aktiven Plans mit Mengen ----------
function eWocheZeigen(D, tag, keep) {
  const pl = ePlan(D), ms = pl.tage[tag].meals, s = ms.reduce((a, m) => a + m.kcal, 0);
  sheet(`<h2>${esc(pl.name)} · Woche</h2>
    <div class="seg" style="margin-top:10px">${E_TAGE.map((t, i) => `<button class="${i === tag ? 'on' : ''}" data-wt="${i}">${t}${i === eHeute() ? '•' : ''}</button>`).join('')}</div>
    ${ePrepHtml(pl)}
    <div class="muted small" style="margin:10px 0">${fmt(s)} kcal · Ziel ${fmt(pl.ziel.kcal)}</div>
    ${ms.map((m) => `<div class="card" style="margin:0 0 10px;box-shadow:none;padding:10px 12px">
      <div class="between"><b>${m.time} · ${esc(m.name)}</b><span class="muted small">${m.zub ? E_ZUB[m.zub] + ' · ' : ''}${m.kcal} kcal</span></div>
      <div style="margin:2px 0 6px">${esc(eOhneLaden(m.title))}</div>
      ${m.z.map((z) => `<div class="row small" style="gap:8px"><span class="tab" style="min-width:58px;font-weight:600">${eMenge(z)}</span><span>${esc(eOhneLaden(z.n))}</span></div>`).join('')}
    </div>`).join('')}
    <div class="btns"><button class="btn" data-close>Schließen</button><button class="btn primary" data-h="einkauf">${ic('cart', 18)} Einkaufsliste</button></div>`, keep);
  document.querySelectorAll('[data-wt]').forEach((b) => (b.onclick = () => eWocheZeigen(D, +b.dataset.wt, true)));
}

// ---------- Neuer Essensplan (immer 7 Tage): selbst zusammenstellen oder KI-Vorschlag (Gemini über den Server) ----------
const ZEITEN = { 3: ['08:00', '13:00', '19:00'], 4: ['07:30', '12:30', '16:00', '19:30'], 5: ['07:30', '10:00', '12:30', '16:00', '19:30'], 6: ['07:00', '09:30', '12:30', '15:30', '18:00', '21:00'] };
const NAMEN = { 3: ['Frühstück', 'Mittagessen', 'Abendessen'], 4: ['Frühstück', 'Mittagessen', 'Snack', 'Abendessen'], 5: ['Frühstück', 'Snack', 'Mittagessen', 'Snack', 'Abendessen'], 6: ['Frühstück', 'Snack', 'Mittagessen', 'Snack', 'Abendessen', 'Spätmahlzeit'] };
const E_ANTEIL = { 'Frühstück': 0.25, 'Mittagessen': 0.3, 'Abendessen': 0.3, 'Snack': 0.12, 'Spätmahlzeit': 0.1 };
// Entwurf: Nährwerte je 100 g/ml (Stk: je Stück). Später liefert Gemini Zutaten, Mengen und Nährwerte.
const E_NW = { 'Skyr': [63, 11, 4, 0.2], 'TK-Beeren': [45, 1, 9, 0.3], 'Haferflocken': [370, 13, 59, 7], 'Proteinpulver': [380, 78, 6, 6], 'Milch 1,5 %': [47, 3.4, 4.9, 1.5],
  'Hähnchenbrust': [105, 23, 0, 1.5], 'Reis': [350, 7, 78, 0.6], 'Brokkoli': [35, 3, 3, 0.4], 'Olivenöl': [820, 0, 0, 92], 'Rinderhack 5 %': [125, 21, 0, 5], 'Kartoffeln': [75, 2, 16, 0.1],
  'Paprika': [30, 1, 5, 0.3], 'Zucchini': [20, 1.5, 2, 0.3], 'Lachs': [200, 20, 0, 13], 'Magerquark': [67, 12, 4, 0.2], 'Apfel': [52, 0.3, 12, 0.2], 'Putenbrust': [105, 24, 0, 1],
  'Vollkornnudeln': [350, 13, 64, 2.5], 'passierte Tomaten': [35, 1.5, 6, 0.2], 'Kidneybohnen': [100, 7, 14, 0.5], 'Hüttenkäse': [100, 12, 3, 4.5], 'Gurke': [15, 0.6, 2, 0.1],
  'Eier': [85, 7.5, 0.5, 6], 'Vollkornbrot': [220, 8, 40, 2], 'Banane': [115, 1.3, 26, 0.4], 'grüne Bohnen': [30, 2, 5, 0.2], 'Zwiebel': [40, 1, 9, 0.1] };
// [Name, Menge, Einheit, fest] – fest = wird nicht skaliert (Gemüse, Stück, Öl, Pulver max. 40 g)
// [Name, Menge, Einheit, fest] – fest = wird nicht skaliert (Gemüse, Stück, Öl, Pulver max. 40 g)
// Eignung: p = Meal Prep (vorkochen, einfrieren), s = schnell (unter 10 Minuten)
const E_GERICHTE = {
  'Frühstück': [
    ['Proteinshake mit Haferflocken', 's', [['Proteinpulver', 40, 'g', 1], ['Haferflocken', 60, 'g'], ['Milch 1,5 %', 300, 'ml'], ['Banane', 1, 'Stk', 1]], ['Milch in den Mixer geben.', 'Pulver, Haferflocken und Banane dazu.', '30 Sekunden mixen.', 'Sofort trinken.']],
    ['Overnight Oats mit Skyr und Beeren', 'sp', [['Haferflocken', 60, 'g'], ['Skyr', 250, 'g'], ['TK-Beeren', 150, 'g'], ['Zimt', null, '']], ['Haferflocken und Skyr verrühren.', 'Beeren darauf geben.', 'Mit Zimt bestreuen.', 'Über Nacht abgedeckt in den Kühlschrank.']],
    ['Rührei mit Vollkornbrot', 's', [['Eier', 3, 'Stk', 1], ['Vollkornbrot', 80, 'g'], ['Gurke', 150, 'g', 1], ['Salz, Pfeffer, Schnittlauch', null, '']], ['Eier verquirlen und würzen.', 'In beschichteter Pfanne bei mittlerer Hitze stocken lassen.', 'Brot toasten.', 'Mit Gurke und Schnittlauch servieren.']]],
  'Mittagessen': [
    ['Hähnchen-Reis-Bowl', 'p', [['Hähnchenbrust', 180, 'g'], ['Reis', 80, 'g'], ['Brokkoli', 300, 'g', 1], ['Olivenöl', 10, 'ml', 1], ['Salz, Pfeffer, Paprikapulver', null, '']], ['Reis nach Packung kochen.', 'Hähnchen würfeln und würzen.', 'In Öl 6–8 Minuten scharf anbraten.', 'Brokkoli 5 Minuten dämpfen.', 'Alles in die Schüssel geben.', 'Mit etwas Zitrone abschmecken.']],
    ['Puten-Nudeln mit Tomatensoße', 'p', [['Putenbrust', 180, 'g'], ['Vollkornnudeln', 90, 'g'], ['Zucchini', 300, 'g', 1], ['passierte Tomaten', 200, 'g', 1], ['Salz, Oregano', null, '']], ['Nudeln nach Packung kochen.', 'Pute würfeln und anbraten.', 'Zucchini dazu, 4 Minuten braten.', 'Tomaten dazu, 5 Minuten köcheln.', 'Würzen.', 'Mit den Nudeln mischen.']],
    ['Rinderhack-Chili mit Reis', 'p', [['Rinderhack 5 %', 180, 'g'], ['Kidneybohnen', 150, 'g'], ['Reis', 60, 'g'], ['Paprika', 200, 'g', 1], ['passierte Tomaten', 300, 'g', 1], ['Chili, Kreuzkümmel, Salz', null, '']], ['Reis nach Packung kochen.', 'Hack krümelig anbraten.', 'Paprika würfeln und mitbraten.', 'Tomaten und Bohnen dazu.', '10 Minuten köcheln, würzen.', 'Mit Reis servieren.']]],
  'Abendessen': [
    ['Lachs mit Kartoffeln und Bohnen', '', [['Lachs', 160, 'g'], ['Kartoffeln', 350, 'g'], ['grüne Bohnen', 300, 'g', 1], ['Zitrone, Salz, Dill', null, '']], ['Kartoffeln 20 Minuten kochen.', 'Bohnen 6 Minuten dämpfen.', 'Lachs auf der Haut 4 Minuten braten.', 'Wenden, 2 Minuten weiter.', 'Mit Zitrone und Dill anrichten.', 'Alles auf den Teller.']],
    ['Rinderhack-Pfanne mit Kartoffeln', 'p', [['Rinderhack 5 %', 180, 'g'], ['Kartoffeln', 350, 'g'], ['Paprika', 150, 'g', 1], ['Zucchini', 150, 'g', 1], ['Zwiebel', 1, 'Stk', 1], ['Kräuter, Salz, Pfeffer', null, '']], ['Kartoffeln würfeln und 15 Minuten kochen.', 'Zwiebel würfeln.', 'Hack mit Zwiebel krümelig anbraten.', 'Gemüse dazu, 5 Minuten braten.', 'Kartoffeln unterheben.', 'Würzen und servieren.']],
    ['Hähnchen-Curry mit Reis', 'p', [['Hähnchenbrust', 180, 'g'], ['Reis', 70, 'g'], ['Brokkoli', 200, 'g', 1], ['Paprika', 150, 'g', 1], ['Currypulver, Salz', null, '']], ['Reis nach Packung kochen.', 'Hähnchen würfeln und anbraten.', 'Gemüse dazu, 5 Minuten braten.', 'Mit Curry und etwas Wasser ablöschen.', '5 Minuten köcheln.', 'Mit Reis servieren.']],
    ['Puten-Steak mit Ofengemüse', '', [['Putenbrust', 200, 'g'], ['Kartoffeln', 300, 'g'], ['Zucchini', 200, 'g', 1], ['Paprika', 150, 'g', 1], ['Olivenöl', 10, 'ml', 1], ['Rosmarin, Salz, Pfeffer', null, '']], ['Ofen auf 220 °C vorheizen.', 'Kartoffeln und Gemüse würfeln, mit Öl und Rosmarin mischen.', '25 Minuten backen.', 'Pute würzen.', 'Je Seite 4 Minuten braten.', 'Mit dem Ofengemüse servieren.']]],
  'Snack': [
    ['Skyr mit Beeren', 's', [['Skyr', 250, 'g'], ['TK-Beeren', 100, 'g']], ['Beeren antauen lassen.', 'Skyr in eine Schale geben.', 'Beeren unterrühren.', 'Direkt essen.']],
    ['Magerquark mit Apfel und Zimt', 's', [['Magerquark', 250, 'g'], ['Apfel', 150, 'g'], ['Zimt', null, '']], ['Apfel würfeln.', 'Quark glatt rühren.', 'Apfel unterheben.', 'Mit Zimt bestreuen.']],
    ['Hüttenkäse mit Gurke und Brot', 's', [['Hüttenkäse', 200, 'g'], ['Vollkornbrot', 40, 'g'], ['Gurke', 200, 'g', 1], ['Salz, Pfeffer', null, '']], ['Gurke in Scheiben schneiden.', 'Brot toasten.', 'Hüttenkäse würzen.', 'Zusammen anrichten.']]],
};
E_GERICHTE['Spätmahlzeit'] = E_GERICHTE['Snack'];
const E_ZUB = { prep: 'Meal Prep', schnell: 'Schnell', frisch: 'Frisch kochen' };
const E_ZUB_TXT = { prep: 'einmal vorkochen, portionieren, einfrieren', schnell: 'morgens in unter 10 Minuten fertig', frisch: 'jeden Tag frisch kochen' };
const E_BU = 'ABCDEFG';
const eLeer = () => ({ title: '', kcal: 0, p: 0, c: 0, f: 0, z: [{ n: '', m: null, e: 'g' }], steps: [] });
// Makros aus den Zutaten (nur wenn jede Zutat mit Menge Nährwerte hat, also bei KI-Zutaten)
const eAuto = (m) => m.z.some((z) => z.m != null) && m.z.every((z) => z.m == null || z.nw);
function eRechne(m) {
  if (!eAuto(m)) return;
  const s = [0, 0, 0, 0];
  for (const z of m.z) if (z.m != null) z.nw.forEach((v, i) => (s[i] += v * (z.e === 'Stk' ? z.m : z.m / 100)));
  [m.kcal, m.p, m.c, m.f] = s.map(Math.round);
}
// Entwurf-KI: wählt passend zur Zubereitung (Meal Prep / schnell) und skaliert die Mengen auf das Kalorienziel
function eKiMahlzeit(name, idx, kcalZiel, zub) {
  const alle = E_GERICHTE[name], fl = zub === 'prep' ? 'p' : zub === 'schnell' ? 's' : '';
  const L = fl ? (alle.filter((g) => g[1].includes(fl)).length ? alle.filter((g) => g[1].includes(fl)) : alle) : alle;
  const [title, , zs, steps] = L[idx % L.length];
  const kc = (n, g, e) => E_NW[n][0] * (e === 'Stk' ? g : g / 100);
  const fest = zs.filter((z) => z[1] != null && z[3]).reduce((a, z) => a + kc(z[0], z[1], z[2]), 0);
  const var_ = zs.filter((z) => z[1] != null && !z[3]).reduce((a, z) => a + kc(z[0], z[1], z[2]), 0);
  const fak = Math.max(0.4, (kcalZiel - fest) / var_);
  const m = { title, z: zs.map(([n, g, e, f]) => (g == null ? { n, m: null, e: '' } : { n, m: f ? g : Math.round(g * fak), e, nw: E_NW[n] })), steps: [...steps] };
  eRechne(m); return m;
}
// Tage gleichmäßig in k zusammenhängende Blöcke teilen (2 → Mo–Mi A, Do–So B)
const eVerteil = (k) => { const r = []; for (let d = 0; d < 7; d++) r.push(Math.min(k - 1, Math.floor(d * k / 7))); return r; };
const eTageVon = (sl, g) => sl.tage.map((x, d) => (x === g ? E_TAGE[d] : null)).filter(Boolean);
const eGerOk = (m) => m.title && m.kcal && m.z.some((z) => z.m != null && z.n);
const eTagKcal = (n, d) => n.slots.reduce((a, sl) => a + sl.gerichte[sl.tage[d]].kcal, 0);
// Ziel je Mahlzeit: Tagesziel × Anteil (Frühstück 25 %, Mittag/Abend je 30 %, Snack 12 %, Spät 10 %, normiert)
function eSlotZiele(n) {
  const nm = NAMEN[n.anzahl], summe = n.slots.reduce((a, _, i) => a + E_ANTEIL[nm[i]], 0);
  return n.slots.map((_, i) => { const a = E_ANTEIL[nm[i]] / summe; return { kcal: Math.round(n.ziel.kcal * a), p: Math.round(n.ziel.p * a), c: Math.round(n.ziel.c * a), f: Math.round(n.ziel.f * a) }; });
}
// Feinabgleich: je eine Protein-, Carb- und Fettquelle des Gerichts so anpassen, dass P, C und F das Ziel treffen
// Fehlt eine Fettquelle und liegt das Fett unter dem Ziel, kommt eine passende dazu (Hauptmahlzeit: Olivenöl, sonst Mandeln).
function eFein(m, t, haupt) {
  eFeinRunden(m, t);
  if (m.f < t.f * 0.9 && !m.z.some((z) => z.n === 'Olivenöl' || z.n === 'Mandeln')) {
    m.z.splice(m.z.findIndex((z) => z.m == null) < 0 ? m.z.length : m.z.findIndex((z) => z.m == null), 0, haupt ? { n: 'Olivenöl', m: 10, e: 'ml', nw: [820, 0, 0, 92] } : { n: 'Mandeln', m: 15, e: 'g', nw: [600, 21, 6, 52] });
    eFeinRunden(m, t);
  }
  // Nährwert-kcal liegen oft etwas über 4/4/9: Überschuss über die Kohlenhydrate ausgleichen (Protein und Fett bleiben)
  const ueber = m.kcal - t.kcal;
  if (Math.abs(ueber) > t.kcal * 0.02) eFeinRunden(m, { ...t, c: Math.max(0, t.c - ueber / 4) });
}
function eFeinRunden(m, t) {
  const L = m.z.filter((z) => z.nw && z.m != null && z.e !== 'Stk' && z.nw[0] > 0);
  const best = (i, f, weg) => L.filter((z) => !weg.includes(z)).map((z) => [z, z.nw[i] * f / z.nw[0]]).sort((a, b) => b[1] - a[1]).find((x) => x[1] > 0.3)?.[0];
  for (let runde = 0; runde < 3; runde++) {
    eRechne(m);
    const P = best(1, 4, []), C = best(2, 4, [P]), F = best(3, 9, [P, C]);
    const hebel = [P, C, F].filter(Boolean), ks = [[1, 'p'], [2, 'c'], [3, 'f']].filter((_, i) => [P, C, F][i]);
    if (!hebel.length) return;
    // Gleichungssystem A·d = Abweichung (d in 100 g), gelöst mit Gauß
    const A = ks.map(([i]) => hebel.map((z) => z.nw[i])), b = ks.map(([, k]) => t[k] - m[k]);
    const d = eLoese(A, b); if (!d) return;
    hebel.forEach((z, j) => { const orig = z.orig ?? (z.orig = z.m); z.m = Math.round(Math.min(orig * 3, Math.max(Math.max(5, orig * 0.3), z.m + d[j] * 100))); });
  }
  m.z.forEach((z) => delete z.orig); eRechne(m);
}
function eLoese(A, b) {
  const n = A.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    const p = M.slice(c).reduce((best, r, i) => (Math.abs(r[c]) > Math.abs(M[best][c]) ? c + i : best), c);
    if (Math.abs(M[p][c]) < 1e-9) return null; [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
async function eGerichteBauen(n) {
  const ziele = eSlotZiele(n);
  if (n.art === 'ki' && kiBereit()) {
    const r = await ki('plan', { ziel: n.ziel, vorlieben: n.vorlieben, slots: n.slots.map((sl, i) => ({ name: sl.name, time: sl.time, k: sl.k, zub: sl.zub, ziel: ziele[i] })) });
    n.slots.forEach((sl, i) => { sl.gerichte = r.slots[i]; sl.gerichte.forEach((m) => eFein(m, ziele[i], /Mittag|Abend/.test(sl.name))); });
    n.beispiel = false; return;
  }
  n.slots.forEach((sl, si) => {
    const alt = sl.gerichte || [];
    sl.gerichte = Array.from({ length: sl.k }, (_, g) => {
      if (n.art !== 'ki') return alt[g] || eLeer();
      const m = eKiMahlzeit(NAMEN[n.anzahl][si], g + si + n.variante, ziele[si].kcal, sl.zub); eFein(m, ziele[si], /Mittag|Abend/.test(sl.name)); return m;
    });
  });
  n.beispiel = n.art === 'ki';
}

// ---------- Ziel-Rechner: Grundumsatz (Mifflin-St Jeor) × Aktivität, Ziel, Makros ----------
// Abnehmen: Tempo wählbar (0,5 / 0,85 / 1 % pro Woche oder eigenes Defizit), keine Obergrenze (Nic 03.12.2026), Hinweis unter dem Grundumsatz.
// Makros (Nic 04.12.2026): Protein 2 g/kg, Fett 0,5–0,9 g/kg (Standard 0,7, im Rechner wählbar), Rest Kohlenhydrate.
const E_FETT = [0.5, 0.6, 0.7, 0.8, 0.9];
export const E_AKT = [[1.2, 'Wenig', 'Bürojob, kaum Bewegung'], [1.375, 'Leicht', '1–3× Training pro Woche'], [1.55, 'Mittel', '3–5× Training oder aktiver Job'], [1.725, 'Viel', '6–7× Training oder körperlicher Job']];
const E_ZIELE = { ab: 'Abnehmen', halten: 'Halten', auf: 'Aufbau' };
// Tempo je Ziel: Abnehmen in % Körpergewicht pro Woche, Aufbau als kcal-Überschuss. „Eigenes“ = kcal frei eingeben.
export const E_TEMPO = {
  ab: [['langsam', 'Langsam', 0.5], ['normal', 'Normal', 0.85], ['schnell', 'Schnell', 1], ['eigen', 'Eigenes', null]],
  auf: [['langsam', 'Langsam', 150], ['normal', 'Normal', 250], ['schnell', 'Schnell', 400], ['eigen', 'Eigenes', null]],
};
export function eRechne_ziel(r) {
  const gu = 10 * r.kg + 6.25 * r.cm - 5 * r.alter + (r.sex === 'm' ? 5 : -161), tdee = gu * r.akt;
  const t = (E_TEMPO[r.ziel] || []).find((x) => x[0] === (r.tempo || 'normal'));
  let kcal = tdee, wunsch = 0, begrenzt = '';
  if (r.ziel === 'ab') {
    wunsch = t && t[2] ? r.kg * t[2] / 100 * 7700 / 7 : Math.max(0, +r.eigen || 0);
    kcal = tdee - wunsch;   // keine Grenzen (Nic 03.12.2026), nur Hinweis unter dem Grundumsatz
    if (kcal < gu) begrenzt = 'Ziel liegt unter dem Grundumsatz';
  }
  if (r.ziel === 'auf') { wunsch = t && t[2] ? t[2] : Math.max(0, +r.eigen || 0); kcal = tdee + wunsch; }
  kcal = Math.round(kcal / 10) * 10;
  const p = Math.round(r.kg * 2), f = Math.round(r.kg * (r.fett || 0.7)), c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
  return { gu: Math.round(gu), tdee: Math.round(tdee), kcal, p, c, f, proWoche: r.ziel === 'ab' ? (tdee - kcal) * 7 / 7700 : 0, diff: kcal - Math.round(tdee / 10) * 10, begrenzt };
}
export function eRechnerHtml(D, n) {
  if (!n.r) return `<button class="btn block" id="rAuf" style="margin-top:8px">${ic('pen', 16)} Ziele ausrechnen lassen</button>`;
  const r = n.r, e = eRechne_ziel(r);
  const fz = (k, l, v, u) => `<div class="field"><label for="r_${k}">${l}</label><div class="row" style="gap:4px"><input id="r_${k}" class="input" inputmode="decimal" value="${String(v).replace('.', ',')}"><span class="muted small">${u}</span></div></div>`;
  return `<div class="card" style="margin:10px 0 0;box-shadow:none;padding:10px 12px">
    <div class="between"><b>Ziel-Rechner</b><button class="btn ghost small" id="rZu" aria-label="Rechner schließen">${ic('x', 16)}</button></div>
    <div class="seg" style="margin-top:8px">${[['m', 'Mann'], ['w', 'Frau']].map(([k, l]) => `<button class="${r.sex === k ? 'on' : ''}" data-rsex="${k}">${l}</button>`).join('')}</div>
    <div class="grid3" style="gap:8px;margin-top:8px">${fz('kg', 'Gewicht', Math.round(zuAnz(r.kg) * 10) / 10, eh())}${fz('cm', 'Größe', r.cm, 'cm')}${fz('alter', 'Alter', r.alter, 'J.')}</div>
    <div class="small" style="margin:10px 0 4px"><b>Aktivität</b></div>
    <div class="seg">${E_AKT.map(([f, l]) => `<button class="${r.akt === f ? 'on' : ''}" data-rakt="${f}">${l}</button>`).join('')}</div>
    <div class="small muted" style="margin-top:4px">${E_AKT.find((a) => a[0] === r.akt)[2]}</div>
    <div class="small" style="margin:10px 0 4px"><b>Ziel</b></div>
    <div class="seg">${Object.entries(E_ZIELE).map(([k, l]) => `<button class="${r.ziel === k ? 'on' : ''}" data-rziel="${k}">${l}</button>`).join('')}</div>
    ${E_TEMPO[r.ziel] ? `<div class="small" style="margin:10px 0 4px"><b>Tempo</b></div>
    <div class="seg">${E_TEMPO[r.ziel].map(([k, l]) => `<button class="${(r.tempo || 'normal') === k ? 'on' : ''}" data-rtempo="${k}">${l}</button>`).join('')}</div>
    <div class="small muted" style="margin-top:4px">${(r.tempo || 'normal') === 'eigen' ? (r.ziel === 'ab' ? 'Defizit selbst festlegen' : 'Überschuss selbst festlegen') : r.ziel === 'ab' ? `${fmt(E_TEMPO.ab.find((x) => x[0] === (r.tempo || 'normal'))[2], 2).replace(/,?0+$/, '')} % Körpergewicht pro Woche${(r.tempo || 'normal') === 'normal' ? ' · empfohlen' : ''}` : `+${E_TEMPO.auf.find((x) => x[0] === (r.tempo || 'normal'))[2]} kcal über dem Verbrauch${(r.tempo || 'normal') === 'normal' ? ' · empfohlen' : ''}`}</div>
    ${(r.tempo || 'normal') === 'eigen' ? `<div class="field" style="margin-top:6px;max-width:60%"><label for="r_eigen">${r.ziel === 'ab' ? 'Defizit pro Tag' : 'Überschuss pro Tag'}</label><div class="row" style="gap:4px"><input id="r_eigen" class="input" inputmode="numeric" value="${r.eigen ?? (r.ziel === 'ab' ? 500 : 250)}"><span class="muted small">kcal</span></div></div>` : ''}` : ''}
    <div class="small" style="margin:10px 0 4px"><b>Fett pro kg Körpergewicht</b></div>
    <div class="seg">${E_FETT.map((x) => `<button class="${(r.fett || 0.7) === x ? 'on' : ''}" data-rfett="${x}">${fmt(x, 1)}</button>`).join('')}</div>
    <div class="small muted" style="margin-top:4px">Protein 2 g pro kg, Fett ${fmt(r.fett || 0.7, 1)} g pro kg${(r.fett || 0.7) === 0.7 ? ' · Standard' : ''}, der Rest sind Kohlenhydrate.</div>
    <div class="card" style="margin:10px 0 0;box-shadow:none;padding:10px 12px;background:var(--track)">
      <div class="between small"><span>Grundumsatz</span><b class="tab">${fmt(e.gu)} kcal</b></div>
      <div class="between small"><span>Verbrauch mit Aktivität</span><b class="tab">${fmt(e.tdee)} kcal</b></div>
      <div class="between" style="margin-top:6px"><span>Dein Ziel</span><b class="tab" style="font-size:18px">${fmt(e.kcal)} kcal</b></div>
      <div class="small tab" style="margin-top:2px">Protein ${e.p} g · Kohlenhydrate ${e.c} g · Fett ${e.f} g</div>
      ${r.ziel === 'ab' ? `<div class="small muted" style="margin-top:4px">Defizit ${fmt(-e.diff)} kcal · ≈ ${fmt(zuAnz(e.proWoche), 2)} ${eh()} pro Woche (${fmt(e.proWoche / r.kg * 100, 1)} %)</div>` : ''}
      ${e.begrenzt ? `<div class="small" style="margin-top:4px;color:var(--warn)">Hinweis: ${e.begrenzt}</div>` : ''}
      ${r.ziel === 'auf' ? `<div class="small muted" style="margin-top:4px">+${fmt(e.diff)} kcal über dem Verbrauch</div>` : ''}
    </div>
    <button class="btn primary block" id="rUeb" style="margin-top:10px">Werte übernehmen</button>
  </div>`;
}
export function eRechnerBinden(D, n, re) {
  const auf = document.getElementById('rAuf');
  if (auf) { auf.onclick = () => { n.r = { kg: D.weight.today || D.weight.last || 80, ...D.profil }; re(); }; return; }
  if (!n.r) return;
  const r = n.r, num = (id) => parseFloat(document.getElementById(id).value.replace(',', '.'));
  const lies = () => { for (const k of ['kg', 'cm', 'alter']) { const v = num('r_' + k); if (v > 0) r[k] = k === 'kg' ? (Math.abs(zuAnz(r.kg) - v) < 0.05 ? r.kg : vonAnz(v)) : v; } const ei = document.getElementById('r_eigen'); if (ei) { const v = num('r_eigen'); r.eigen = v >= 0 ? Math.round(v) : 0; } };
  document.getElementById('rZu').onclick = () => { n.r = null; re(); };
  for (const k of ['kg', 'cm', 'alter', 'eigen']) { const i = document.getElementById('r_' + k); if (i) i.onchange = () => { lies(); re(); }; }
  document.querySelectorAll('[data-rtempo]').forEach((b) => (b.onclick = () => { lies(); r.tempo = b.dataset.rtempo; if (r.tempo === 'eigen' && r.eigen == null) r.eigen = r.ziel === 'ab' ? 500 : 250; re(); }));
  document.querySelectorAll('[data-rfett]').forEach((b) => (b.onclick = () => { lies(); r.fett = +b.dataset.rfett; re(); }));
  document.querySelectorAll('[data-rsex]').forEach((b) => (b.onclick = () => { lies(); r.sex = b.dataset.rsex; re(); }));
  document.querySelectorAll('[data-rakt]').forEach((b) => (b.onclick = () => { lies(); r.akt = +b.dataset.rakt; re(); }));
  document.querySelectorAll('[data-rziel]').forEach((b) => (b.onclick = () => { lies(); if (r.ziel !== b.dataset.rziel) { r.tempo = 'normal'; r.eigen = null; } r.ziel = b.dataset.rziel; re(); }));
  document.getElementById('rUeb').onclick = () => {
    lies(); const e = eRechne_ziel(r);
    for (const k of ['kcal', 'p', 'c', 'f']) document.getElementById('z_' + k).value = e[k];
    Object.assign(D.profil, { sex: r.sex, cm: r.cm, alter: r.alter, akt: r.akt, ziel: r.ziel, tempo: r.tempo || 'normal', eigen: r.eigen ?? null, fett: r.fett || 0.7 });
    n.r = null; re(); toast(`Ziele übernommen: ${fmt(e.kcal)} kcal`);
  };
}

let neu = null;
function planNeu(D, render) {
  neu = { schritt: 1, art: 'ki', name: '', ziel: { kcal: D.settings.kcal, p: D.settings.p, c: D.settings.c, f: D.settings.f }, anzahl: 4, vorlieben: '', slots: [], variante: 0 };
  planNeuZeigen(D, render);
}
const eSlotsNeu = (n) => (n.slots = ZEITEN[n.anzahl].map((time, i) => {
  const name = NAMEN[n.anzahl][i];
  return { time, name, k: name === 'Mittagessen' ? 1 : name === 'Frühstück' ? 2 : name === 'Abendessen' ? 7 : 2, zub: name === 'Mittagessen' ? 'prep' : name === 'Abendessen' ? 'frisch' : 'schnell', tage: null };
}).map((sl) => ({ ...sl, tage: eVerteil(sl.k) })));
const zFeld = (k, l, v) => `<div class="field"><label for="z_${k}">${l}</label><input id="z_${k}" class="input" inputmode="numeric" value="${v}"></div>`;
const eMkHtml = (m, id) => (eAuto(m) ? `<div class="grid2 tab" style="grid-template-columns:repeat(4,1fr);gap:6px;margin-top:2px;font-weight:600"><span>${m.kcal}</span><span>${m.p}</span><span>${m.c}</span><span>${m.f}</span></div><div class="muted small">Aus den Zutaten berechnet, ändert sich mit der Menge.</div>`
  : `<div class="grid2" style="grid-template-columns:repeat(4,1fr);gap:6px;margin-top:2px">${[['kcal', 'kcal'], ['p', 'P'], ['c', 'KH'], ['f', 'F']].map(([k, l]) => `<input class="input" data-g="${id}" data-k="${k}" inputmode="numeric" value="${m[k] || ''}" placeholder="${l}" aria-label="${l}">`).join('')}</div>`);
const eWochenStreifen = (n) => `<div class="small muted" style="margin-bottom:4px">kcal pro Tag · Ziel ${fmt(n.ziel.kcal)}</div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center">${E_TAGE.map((t, d) => {
  const k = eTagKcal(n, d), ok = Math.abs(k - n.ziel.kcal) <= n.ziel.kcal * 0.05;
  return `<button class="small" data-wtag="${d}" style="background:none;border:0;padding:2px 0;cursor:pointer;color:inherit" aria-label="${t} ansehen"><b>${t}</b><div class="tab" style="font-size:11px;color:${k ? (ok ? 'var(--ok,#3c9a5f)' : 'var(--warn,#b4561e)') : 'var(--muted)'}">${k ? fmt(k) : '–'}</div></button>`; }).join('')}</div>`;
// Schritt 3, Ansicht „Tage“: ein Tag komplett, so wie er später in der App steht
function eTagSicht(n) {
  const d = n.tagSicht || 0, ms = n.slots.map((sl, si) => ({ sl, si, gi: sl.tage[d], m: sl.gerichte[sl.tage[d]] }));
  const s = ms.reduce((a, { m }) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), { kcal: 0, p: 0, c: 0, f: 0 });
  return `<div class="seg" style="margin:6px 0 10px">${E_TAGE.map((t, i) => `<button class="${i === d ? 'on' : ''}" data-sicht="${i}">${t}</button>`).join('')}</div>
    <div class="card" style="margin:0 0 10px;box-shadow:none;padding:10px 12px">
      <div class="between small"><span>${['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'][d]}</span><span><b>${fmt(s.kcal)}</b> / ${fmt(n.ziel.kcal)} kcal</span></div>${bar(s.kcal, n.ziel.kcal)}
      <div class="muted small tab" style="margin-top:6px">P ${s.p}/${n.ziel.p} · KH ${s.c}/${n.ziel.c} · F ${s.f}/${n.ziel.f}</div></div>
    ${ms.map(({ sl, si, gi, m }) => `<div class="card" style="margin:0 0 10px;box-shadow:none;padding:10px 12px">
      <div class="between"><b>${sl.time} · ${esc(sl.name)}</b><span class="muted small">${E_ZUB[sl.zub]} · ${m.kcal} kcal</span></div>
      <div style="margin:2px 0 6px">${esc(eOhneLaden(m.title)) || '<span class="muted">noch leer</span>'}${sl.k > 1 ? ` <span class="badge">Gericht ${E_BU[gi]}</span>` : ''}</div>
      ${m.z.filter((z) => z.n).map((z) => `<div class="row small" style="gap:8px"><span class="tab" style="min-width:58px;font-weight:600">${eMenge(z)}</span><span>${esc(eOhneLaden(z.n))}</span></div>`).join('')}
      <div class="between" style="margin-top:6px"><span class="muted small tab">P ${m.p} · KH ${m.c} · F ${m.f}</span><button class="btn ghost small" data-edit="${si}.${gi}">${ic('pen', 14)} Bearbeiten</button></div>
    </div>`).join('')}`;
}

function planNeuZeigen(D, render, keep) {
  const n = neu, oben = () => { document.querySelector('.sheet').scrollTop = 0; };
  // ---- Schritt 1: Name, Ziele, Art ----
  if (n.schritt === 1) {
    sheet(`<h2>Neuer Essensplan</h2><div class="muted small">Schritt 1 von 3 · Name und Ziele · ein Plan gilt immer für eine Woche (Mo–So)</div>
      <div class="field" style="margin-top:12px"><label for="pn">Name</label><input id="pn" class="input" placeholder="z. B. Diät, Aufbau, Urlaub" value="${esc(n.name)}"></div>
      <h3>Ziele pro Tag</h3><div class="muted small">Vorgefüllt mit deinem Grundziel. Gelten nur, wenn dieser Plan aktiv ist.</div>
      <div class="grid2" style="grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px">${zFeld('kcal', 'kcal', n.ziel.kcal)}${zFeld('p', 'Protein', n.ziel.p)}${zFeld('c', 'Kohlenhydrate', n.ziel.c)}${zFeld('f', 'Fett', n.ziel.f)}</div>
      <div class="muted small" id="zCheck" style="margin-top:6px"></div>
      ${eRechnerHtml(D, n)}
      <h3>Wie erstellen?</h3>
      <div class="list">
        ${[['ki', 'KI erstellt Vorschlag', 'Gemini baut die Gerichte mit genauen Mengen nach deinen Antworten, du änderst danach.'], ['selbst', 'Selbst zusammenstellen', 'Du trägst jedes Gericht mit Zutaten und Mengen ein.']].map(([k, t, d]) => `
        <button class="li" data-art="${k}" style="width:100%;text-align:left;background:none;border:0"><span class="check${n.art === k ? ' on' : ''}">${ICON.check}</span><div class="body"><b>${t}</b><div class="muted">${d}</div></div></button>`).join('')}
      </div>
      <div class="field" style="margin-top:10px;${n.art === 'ki' ? '' : 'display:none'}"><label for="pv">Vorlieben und No-Gos (optional)</label><textarea id="pv" class="input" rows="2" placeholder="z. B. kein Fisch, mag scharf, Budget">${esc(n.vorlieben)}</textarea></div>
      <div class="btns" style="margin-top:16px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="pWeiter">Weiter</button></div>`, keep);
    const lese = () => { n.name = document.getElementById('pn').value.trim(); for (const k of ['kcal', 'p', 'c', 'f']) n.ziel[k] = Math.round(+document.getElementById('z_' + k).value || 0); n.vorlieben = document.getElementById('pv').value; };
    const pruef = () => { lese(); const k = n.ziel.p * 4 + n.ziel.c * 4 + n.ziel.f * 9, d = k - n.ziel.kcal;
      document.getElementById('zCheck').innerHTML = Math.abs(d) <= n.ziel.kcal * 0.03 ? `Makros ergeben ${fmt(k)} kcal, passt.` : `<span style="color:var(--warn,#b4561e)">Makros ergeben ${fmt(k)} kcal (${d > 0 ? '+' : ''}${fmt(d)} zum Ziel).</span>`; };
    document.querySelectorAll('[id^=z_]').forEach((i) => (i.oninput = pruef)); pruef();
    document.querySelectorAll('[data-art]').forEach((b) => (b.onclick = () => { lese(); n.art = b.dataset.art; planNeuZeigen(D, render, true); }));
    eRechnerBinden(D, n, () => { lese(); planNeuZeigen(D, render, true); });
    document.getElementById('pWeiter').onclick = () => { lese(); if (!n.name) { toast('Bitte einen Namen eingeben'); return; } if (!n.slots.length) eSlotsNeu(n); n.schritt = 2; planNeuZeigen(D, render, true); oben(); };
    return;
  }
  // ---- Schritt 2: Abfrage je Mahlzeit: Abwechslung, Tage, Zubereitung ----
  if (n.schritt === 2) {
    sheet(`<h2>${esc(n.name)}</h2><div class="muted small">Schritt 2 von 3 · Wie oft was, und wie zubereitet?</div>
      <h3>Mahlzeiten pro Tag</h3><div class="seg">${[3, 4, 5, 6].map((a) => `<button class="${n.anzahl === a ? 'on' : ''}" data-anz="${a}">${a}</button>`).join('')}</div>
      ${n.slots.map((sl, si) => `<div class="card" style="margin:12px 0 0;box-shadow:none;padding:10px 12px">
        <div class="row" style="gap:8px"><input class="input" data-s="${si}" data-k="time" inputmode="numeric" maxlength="5" value="${sl.time}" style="width:72px" aria-label="Uhrzeit"><input class="input" data-s="${si}" data-k="name" value="${esc(sl.name)}" style="flex:1" aria-label="Mahlzeit"></div>
        <div class="small" style="margin:10px 0 4px"><b>Wie viele verschiedene Gerichte pro Woche?</b></div>
        <div class="seg">${[1, 2, 3, 4, 7].map((k) => `<button class="${sl.k === k ? 'on' : ''}" data-sk="${si}.${k}">${k === 1 ? '1 · immer gleich' : k === 7 ? '7 · jeden Tag anders' : k}</button>`).join('')}</div>
        ${sl.k > 1 && sl.k < 7 ? `<div class="small muted" style="margin:8px 0 4px">Welcher Tag welches Gericht? Antippen zum Wechseln.</div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${E_TAGE.map((t, d) => `<button class="chip" data-st="${si}.${d}" style="flex-direction:column;justify-content:center;min-height:44px;padding:0;gap:2px"><span class="small muted">${t}</span><b>${E_BU[sl.tage[d]]}</b></button>`).join('')}</div>
        <div class="small muted" style="margin-top:4px">${Array.from({ length: sl.k }, (_, g) => `${E_BU[g]} = ${eTageVon(sl, g).length}×`).join(' · ')}</div>` : ''}
        <div class="small" style="margin:10px 0 4px"><b>Zubereitung</b></div>
        <div class="seg">${Object.entries(E_ZUB).map(([k, l]) => `<button class="${sl.zub === k ? 'on' : ''}" data-sz="${si}.${k}">${l}</button>`).join('')}</div>
        <div class="small muted" style="margin-top:4px">${E_ZUB_TXT[sl.zub]}</div>
      </div>`).join('')}
      <div class="btns" style="margin-top:16px"><button class="btn" id="pZur">Zurück</button><button class="btn primary" id="pWeiter">${n.art === 'ki' ? 'Plan vorschlagen' : 'Weiter'}</button></div>`, keep);
    const re = () => planNeuZeigen(D, render, true);
    document.querySelectorAll('[data-s]').forEach((i) => (i.onchange = () => { n.slots[+i.dataset.s][i.dataset.k] = i.value; }));
    document.querySelectorAll('[data-anz]').forEach((b) => (b.onclick = () => { n.anzahl = +b.dataset.anz; eSlotsNeu(n); re(); }));
    document.querySelectorAll('[data-sk]').forEach((b) => (b.onclick = () => { const [si, k] = b.dataset.sk.split('.').map(Number); const sl = n.slots[si]; sl.k = k; sl.tage = eVerteil(k); sl.gerichte = null; re(); }));
    document.querySelectorAll('[data-st]').forEach((b) => (b.onclick = () => {
      const [si, d] = b.dataset.st.split('.').map(Number), sl = n.slots[si]; sl.tage[d] = (sl.tage[d] + 1) % sl.k;
      if (Array.from({ length: sl.k }, (_, g) => sl.tage.includes(g)).some((x) => !x)) toast(`Hinweis: nicht jedes Gericht hat einen Tag`);
      re();
    }));
    document.querySelectorAll('[data-sz]').forEach((b) => (b.onclick = () => { const [si, z] = b.dataset.sz.split('.'); n.slots[+si].zub = z; n.slots[+si].gerichte = null; re(); }));
    document.getElementById('pZur').onclick = () => { n.schritt = 1; re(); oben(); };
    document.getElementById('pWeiter').onclick = async (ev) => {
      n.slots.forEach((sl) => { const benutzt = [...new Set(sl.tage)].sort(); sl.tage = sl.tage.map((x) => benutzt.indexOf(x)); sl.k = benutzt.length; });
      const b = ev.currentTarget; b.disabled = true; if (n.art === 'ki') b.innerHTML = '<span class="spin" aria-hidden="true"></span> KI plant die Woche …';
      try { await eGerichteBauen(n); } catch (e) { b.disabled = false; b.textContent = 'Plan vorschlagen'; toast(e.message); return; }
      n.schritt = 3; re(); oben();
    };
    return;
  }
  // ---- Schritt 3: Gerichte (jedes Gericht einmal, gilt für seine Tage) ----
  sheet(`<h2>${esc(n.name)}</h2><div class="muted small">Schritt 3 von 3 · ${n.art === 'ki' ? 'Vorschlag prüfen und anpassen' : 'Gerichte mit Zutaten und Mengen eintragen'} · jedes Gericht nur einmal</div>
    <div class="card" id="pSum" style="margin:10px 0;box-shadow:none;padding:10px 12px">${eWochenStreifen(n)}</div>
    <div class="seg" style="margin-bottom:6px">${[['gericht', 'Gerichte bearbeiten'], ['tag', 'Tage ansehen']].map(([k, l]) => `<button class="${(n.ansicht || 'gericht') === k ? 'on' : ''}" data-ans="${k}">${l}</button>`).join('')}</div>
    ${n.ansicht === 'tag' ? eTagSicht(n) : n.slots.map((sl, si) => `<h3>${sl.time} · ${esc(sl.name)} <span class="badge">${E_ZUB[sl.zub]}</span></h3>
      ${sl.gerichte.map((m, gi) => { const id = `${si}.${gi}`, tg = eTageVon(sl, gi); return `<div class="card" style="margin:0 0 10px;box-shadow:none;padding:10px 12px">
        <div class="between small"><b>${sl.k > 1 ? `Gericht ${E_BU[gi]}` : 'Jeden Tag'}</b><span class="muted">${tg.length === 7 ? 'Mo–So' : tg.join(', ')}${sl.zub === 'prep' ? ` · ${tg.length} Portionen vorkochen` : ''}</span></div>
        <input class="input" data-g="${id}" data-k="title" value="${esc(m.title)}" placeholder="Was gibt es? z. B. Skyr mit Beeren" style="margin-top:8px" aria-label="Gericht">
        <div class="small muted" style="margin:10px 0 4px">Zutaten · Menge pro Portion</div>
        ${m.z.map((z, j) => `<div class="row" style="gap:6px;margin-bottom:6px">
          <input class="input" data-g="${id}" data-zi="${j}" data-k="m" inputmode="numeric" value="${z.m ?? ''}" placeholder="Menge" style="width:64px" aria-label="Menge">
          <select class="input" data-g="${id}" data-zi="${j}" data-k="e" style="width:64px;padding:0 4px" aria-label="Einheit">${['g', 'ml', 'Stk'].map((u) => `<option${(z.e || 'g') === u ? ' selected' : ''}>${u}</option>`).join('')}</select>
          <input class="input" data-g="${id}" data-zi="${j}" data-k="n" value="${esc(z.n)}" placeholder="z. B. Skyr" style="flex:1;min-width:0" aria-label="Zutat">
          <button class="btn ghost small" data-zdel="${id}.${j}" aria-label="Zutat entfernen">${ic('x', 16)}</button></div>`).join('')}
        <button class="btn ghost small" data-zadd="${id}">${ic('plus', 16)} Zutat</button>
        <div class="grid2 small muted" style="grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px"><span>kcal</span><span>Protein</span><span>Kohlenhydrate</span><span>Fett</span></div>
        <div id="pMk${si}_${gi}" data-auto="${eAuto(m) ? 1 : 0}">${eMkHtml(m, id)}</div>
      </div>`; }).join('')}`).join('')}
    <div class="muted small">Zutat ohne Menge = Vorrat (z. B. Salz, Gewürze), kommt nicht auf die Einkaufsliste.${n.beispiel ? ' <b>Beispiel-Gerichte</b>: Server noch nicht verbunden, mit Server schlägt Gemini echte Gerichte nach deinen Vorlieben vor.' : ''}</div>
    <div class="btns" style="margin-top:14px"><button class="btn" id="pZur">Zurück</button>${n.art === 'ki' ? '<button class="btn" id="pNeuKI">Neu vorschlagen</button>' : ''}<button class="btn primary" id="pSave">Plan speichern</button></div>`, keep);
  const re = () => planNeuZeigen(D, render, true);
  const ger = (id) => { const [si, gi] = id.split('.').map(Number); return [n.slots[si].gerichte[gi], si, gi]; };
  const tagKlick = () => document.querySelectorAll('[data-wtag]').forEach((b) => (b.onclick = () => { n.ansicht = 'tag'; n.tagSicht = +b.dataset.wtag; re(); }));
  tagKlick();
  document.querySelectorAll('[data-ans]').forEach((b) => (b.onclick = () => { n.ansicht = b.dataset.ans; re(); }));
  document.querySelectorAll('[data-sicht]').forEach((b) => (b.onclick = () => { n.tagSicht = +b.dataset.sicht; re(); }));
  document.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => {
    n.ansicht = 'gericht'; re(); const [si, gi] = b.dataset.edit.split('.'); document.getElementById(`pMk${si}_${gi}`).parentElement.scrollIntoView({ block: 'start' });
  }));
  // Eingaben: nur Wochenstreifen und Makros auffrischen (kein Neuzeichnen, sonst springt der Fokus)
  const teil = (id) => {
    const [m, si, gi] = ger(id), box = document.getElementById(`pMk${si}_${gi}`), auto = eAuto(m) ? '1' : '0';
    if (box.dataset.auto !== auto || auto === '1') { box.dataset.auto = auto; box.innerHTML = eMkHtml(m, id); box.querySelectorAll('[data-g]').forEach(bind); }
    document.getElementById('pSum').innerHTML = eWochenStreifen(n); tagKlick();
  };
  const bind = (inp) => (inp.onchange = () => {
    const [m] = ger(inp.dataset.g), k = inp.dataset.k;
    if (inp.dataset.zi != null) {
      const z = m.z[+inp.dataset.zi];
      if (k === 'm') { const v = parseFloat(inp.value.replace(',', '.')); z.m = v > 0 ? Math.round(v) : null; }
      if (k === 'e') { z.e = inp.value; delete z.nw; }
      if (k === 'n') { z.n = inp.value.trim(); delete z.nw; }
      eRechne(m);
    } else m[k] = ['kcal', 'p', 'c', 'f'].includes(k) ? Math.round(+inp.value || 0) : inp.value;
    teil(inp.dataset.g);
  });
  document.querySelectorAll('[data-g]').forEach(bind);
  document.querySelectorAll('[data-zadd]').forEach((b) => (b.onclick = () => { ger(b.dataset.zadd)[0].z.push({ n: '', m: null, e: 'g' }); re(); }));
  document.querySelectorAll('[data-zdel]').forEach((b) => (b.onclick = () => { const p = b.dataset.zdel.split('.'); const [m] = ger(p[0] + '.' + p[1]); m.z.splice(+p[2], 1); if (!m.z.length) m.z.push({ n: '', m: null, e: 'g' }); eRechne(m); re(); }));
  document.getElementById('pZur').onclick = () => { n.schritt = 2; re(); oben(); };
  const kiB = document.getElementById('pNeuKI');
  if (kiB) kiB.onclick = async () => {
    kiB.disabled = true; kiB.innerHTML = '<span class="spin" aria-hidden="true"></span> …'; n.variante++;
    try { await eGerichteBauen(n); re(); toast('Neuer Vorschlag'); } catch (e) { kiB.disabled = false; kiB.textContent = 'Neu vorschlagen'; toast(e.message); }
  };
  document.getElementById('pSave').onclick = () => {
    for (const [si, sl] of n.slots.entries()) for (const [gi, m] of sl.gerichte.entries()) if (!eGerOk(m)) {
      toast(`${sl.name}${sl.k > 1 ? ` Gericht ${E_BU[gi]}` : ''}: Gericht, kcal und mindestens eine Zutat mit Menge fehlen`);
      document.getElementById(`pMk${si}_${gi}`).scrollIntoView({ block: 'center' }); return;
    }
    n.slots.forEach((sl) => sl.gerichte.forEach((m) => (m.z = m.z.filter((z) => z.n))));
    const tage = E_TAGE.map((_, d) => ({ meals: n.slots.map((sl, i) => ({ no: i + 1, time: sl.time, name: sl.name, zub: sl.zub, ...structuredClone(sl.gerichte[sl.tage[d]]) })) }));
    const pl = { id: 'p' + Date.now(), name: n.name, ziel: { ...n.ziel }, slots: structuredClone(n.slots), tage };
    D.mealPlans.list.push(pl); D.mealPlans.active = pl.id; D.meals = pl.tage[eHeute()].meals.map((m) => ({ ...m })); closeSheet(); render();
    toast(`Plan „${pl.name}“ gespeichert und aktiv`);
  };
}
