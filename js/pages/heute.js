// Iron Log – Seite „Heute“ (Aufbau von Nic abgenommen, 03.12.2026)
// 1 Kopf · 2 Als Nächstes · 3 Kalorien + Makros · 4 Wasser (eine Zeile) · 5 Tagesplan. Kein Trainingsblock.
import { ICON } from '../icons.js';
import { esc, fmt, ic, toast, sheet, closeSheet, bar, eh, zuAnz, vonAnz } from '../core.js';
import { trainingHeute, trainingOeffnen } from './training.js';
import { tagesSumme, eZiel, essenAktion, eOhneLaden, eMahlzeitenHeute, ePrepsHeute } from './essen.js';
import { foPosen, foDieseWoche, foTagHeute } from '../fotos.js';
import { suppTermine, injHeute } from './mehr.js';


// Wiege-Tage aus dem Start-Fragebogen (Mo = 0); ohne Angabe täglich
export const wiegTag = (D, iso) => { const w = D.start && D.start.wiegetage; if (!Array.isArray(w)) return true; const d = iso ? new Date(iso + 'T12:00:00') : new Date(); return w.includes((d.getDay() + 6) % 7); };
const waterMl = (D) => D.water.reduce((a, b) => a + b, 0);

export function heuteKopf(D) {
  const d = new Date();
  const w = D.weight.today;
  return {
    title: d.toLocaleDateString('de-DE', { weekday: 'long' }),
    sub: d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + (trainingHeute(D) ? ` · Tag ${trainingHeute(D).day_no}: ${esc(trainingHeute(D).name)}` : D.plan.skipped ? ' · Training fällt aus' : ' · Ruhetag'),
    right: `<button class="right" data-h="weigh" aria-label="Gewicht eintragen">${w ? `${fmt(zuAnz(w), 1)}<small>${eh()}</small>` : `Wiegen<small>offen</small>`}</button>`,
  };
}

// Alle Einträge des Tages, nach Uhrzeit. Supplements stehen je Einnahmezeit drin (Nic 03.12.2026), Pflege unter Mehr.
function eintraege(D) {
  const list = [
    ...(wiegTag(D) || D.weight.today ? [{ t: D.settings.weigh_time, kind: 'weigh', name: 'Wiegen', info: D.weight.today ? `${fmt(zuAnz(D.weight.today), 1)} ${eh()}` : 'Morgengewicht eintragen', done: !!D.weight.today }] : []),
    ...eMahlzeitenHeute(D).map((m) => ({ t: m.time, kind: 'meal', no: m.no, name: m.name, info: `${esc(eOhneLaden(m.title))} · ${m.kcal} kcal`, done: m.eaten })),
    ...ePrepsHeute(D).map((p) => ({ t: p.time, kind: 'prep', id: p.id, name: esc(p.name), info: `Meal Prep · ${esc(p.title)} · ${p.kcal} kcal`, done: p.eaten })),   // Meal Prep (Nic 04.12.2026)
  ];
  const tr = trainingHeute(D);
  if (tr) list.push({ t: tr.time, kind: 'training', name: `Training · Tag ${tr.day_no}`, info: `${esc(tr.name)} · ${tr.exercises} Übungen`, done: tr.done });
  for (const g of suppTermine(D)) list.push({ t: g.t, kind: 'supp', z: g.zeit, name: `Supplements ${g.zeit}`, info: `${g.X.filter((x) => x.heute).length} von ${g.X.length} genommen`, done: g.X.every((x) => x.heute) });
  for (const x of injHeute(D)) list.push({ t: (x.uhr || '20:00').slice(0, 5), kind: 'inj', id: x.id, name: `Injektion · ${esc(x.name)}`, info: esc(x.menge || ''), done: !!x.heute });   // Nic 14.12.2026
  if (foTagHeute(D)) { const P = foPosen(D), w = foDieseWoche(D), n = P.filter((k) => w.some((x) => x.pose === k)).length; list.push({ t: D.settings.photo_time || '10:15', kind: 'fotos', name: 'Progress-Fotos', info: P.length ? `${n} von ${P.length} Posen` : 'Posen selbst festlegen', done: P.length > 0 && n >= P.length }); }
  return list.sort((a, b) => a.t.localeCompare(b.t));
}

// Karte „Als Nächstes“: der erste offene Eintrag, Knöpfe je nach Art
function alsNaechstes(D, x) {
  if (!x) return `<section class="card key"><div class="empty" style="padding:10px"><b>Alles erledigt</b>Für heute steht nichts mehr an.</div></section>`;
  const kopf = `<div class="card-h"><h2>Als Nächstes</h2><span class="meta tab">${x.t}</span></div>`;
  if (x.kind === 'weigh') return `<section class="card key">${kopf}
    <b>Wiegen</b><div class="muted small">Morgens nüchtern, nach der Toilette · ${D.weight.last ? `zuletzt ${fmt(zuAnz(D.weight.last), 1)} ${eh()}` : 'erster Eintrag'}</div>
    <div class="row" style="margin-top:12px"><input id="kgInline" class="input" inputmode="decimal" placeholder="${eh()}" aria-label="Gewicht in ${eh()}" style="flex:1">
    <button class="btn primary" data-h="weighSave" style="flex:1">Speichern</button></div></section>`;
  if (x.kind === 'training') return `<section class="card key">${kopf}
    <b>${x.name}</b><div class="muted small">${x.info}</div>
    <button class="btn primary block" data-h="training" style="margin-top:12px">Training starten</button></section>`;
  if (x.kind === 'fotos') return `<section class="card key">${kopf}
    <b>Progress-Fotos</b><div class="muted small">${x.info} · nüchtern, nach dem Wiegen</div>
    <button class="btn primary block" data-h="fotos" style="margin-top:12px">Zu den Fotos</button></section>`;
  if (x.kind === 'supp') return `<section class="card key">${kopf}
    <div class="between"><div><b>${x.name[0].toUpperCase() + x.name.slice(1)}</b><div class="muted small">${x.info}</div></div>${hSuppKnopf(x.z)}</div>
    ${hSuppAuf.has(x.z) ? hSuppListe(D, x.z) : ''}
    <button class="btn primary block" data-h="supp" data-z="${esc(x.z)}" style="margin-top:12px">Alle genommen</button></section>`;
  if (x.kind === 'inj') return `<section class="card key">${kopf}
    <b>${x.name}</b><div class="muted small">${x.info}</div>
    <button class="btn primary block" data-h="inj" data-id="${x.id}" style="margin-top:12px">Erledigt</button></section>`;
  const mp = x.kind === 'prep' && ePrepsHeute(D).find((p) => p.id === x.id);
  const nm = mp ? { ...mp, title: `Meal Prep · ${mp.title}` } : D.meals.find((m) => m.no === x.no);
  return `<section class="card key">${kopf}
    <b>${esc(nm.name)}</b><div class="muted small">${esc(eOhneLaden(nm.title))}</div>
    <div class="grid3" style="grid-template-columns:repeat(4,1fr);margin:12px 0">
      <div class="kpi"><span class="lbl">kcal</span><span class="num">${nm.kcal}</span></div>
      <div class="kpi"><span class="lbl">Protein</span><span class="num">${nm.p}<small>g</small></span></div>
      <div class="kpi"><span class="lbl">Kohlenhydrate</span><span class="num">${nm.c}<small>g</small></span></div>
      <div class="kpi"><span class="lbl">Fett</span><span class="num">${nm.f}<small>g</small></span></div>
    </div>
    ${mp ? `<button class="btn primary block" data-h="prep" data-id="${mp.id}">Gegessen</button>` : `<div class="btns"><button class="btn primary" data-h="eat" data-no="${nm.no}">Gegessen</button><button class="btn" data-h="recipe" data-no="${nm.no}">Rezept</button></div>`}
  </section>`;
}

export function heute(D) {
  const g = { ...D.settings, ...eZiel(D) }, e = tagesSumme(D), open = Math.round(g.kcal - e.kcal), wml = waterMl(D);
  const items = eintraege(D), doneN = items.filter((x) => x.done).length;

  return `
  ${alsNaechstes(D, items.find((x) => !x.done))}

  <section class="card">
    <div class="card-h"><h2>Kalorien</h2><span class="meta">${open >= 0 ? 'offen' : 'drüber'} <b class="tab">${fmt(Math.abs(open))}</b></span></div>
    <div style="margin-bottom:6px"><span class="num">${fmt(e.kcal)}<small>/ ${fmt(g.kcal)} kcal</small></span></div>
    ${bar(e.kcal, g.kcal, true)}
    <div style="display:grid;gap:10px;margin-top:14px">
      ${[['Protein', e.p, g.p], ['Kohlenhydrate', e.c, g.c], ['Fett', e.f, g.f]].map(([l, a, b]) => `<div class="meter"><div class="between small"><span>${l}</span><span><b>${fmt(a)}</b> / ${fmt(b)} g</span></div>${bar(a, b)}</div>`).join('')}
    </div>
  </section>

  <section class="card" style="padding:10px 12px">
    <div class="row" style="flex-wrap:wrap;row-gap:6px">
      <span style="color:var(--accent);display:flex">${ic('essen')}</span>
      <span style="font-weight:600;white-space:nowrap">Essen</span>
      <span style="flex:1"></span>
      <button class="chip" data-h="add" data-m="foto">${ic('camera', 16)} Foto</button><button class="chip" data-h="add" data-m="beschreibung">${ic('text', 16)} Schätzen</button><button class="chip" data-h="add" data-m="selbst">${ic('pen', 16)} Selbst</button>
    </div>
  </section>

  <section class="card" style="padding:10px 12px">
    <div class="row" style="flex-wrap:wrap;row-gap:6px">
      <span style="color:var(--accent);display:flex">${ic('water')}</span>
      <span class="num" style="font-size:16px;white-space:nowrap">${fmt(wml / 1000, 2)}<small>/ ${fmt(g.water_goal_ml / 1000)} l</small></span>
      <span style="flex:1"></span>
      <button class="chip" data-h="water" data-ml="250">+250</button><button class="chip" data-h="water" data-ml="500">+500</button><button class="chip" data-h="water" data-ml="1000">+1000</button>
      <button class="btn ghost small" data-h="wundo" aria-label="Letzten Eintrag zurücknehmen" ${D.water.length ? '' : 'disabled'}>${ic('undo')}</button>
    </div>
  </section>

  <section class="card">
    <div class="card-h"><h2>Tagesplan</h2><span class="meta">${doneN} / ${items.length}</span></div>
    <div class="list">${items.map((x) => `
      <div class="li${x.done ? ' done' : ''}"><span class="time">${x.t}</span>
        <div class="body"><b>${x.name}</b><div class="muted">${x.info}</div></div>${x.kind === 'supp' ? hSuppKnopf(x.z) : ''}
        ${['training', 'fotos'].includes(x.kind)
          ? `<button class="btn ghost small" data-h="${x.kind}" aria-label="${{ fotos: 'Zu den Fotos', training: 'Zum Training' }[x.kind]}">${ic('chev', 20)}</button>`
          : `<span class="check${x.done ? ' on' : ''}" role="checkbox" aria-checked="${x.done}" tabindex="0" aria-label="${x.name} erledigt" data-h="${x.kind}" ${x.no ? `data-no="${x.no}"` : ''} ${x.id ? `data-id="${x.id}"` : ''} ${x.z ? `data-z="${esc(x.z)}"` : ''}>${ICON.check}</span>`}
      </div>${x.kind === 'supp' && hSuppAuf.has(x.z) ? `<div class="h-supp-unter">${hSuppListe(D, x.z)}</div>` : ''}`).join('')}
    </div>
  </section>`;
}

// Supplements je Tageszeit nur als Zeile, Details zum Aufklappen (Nic 04.12.2026)
const hSuppAuf = new Set();
const hSuppX = (D, z) => (D.supps || []).filter((x) => !x.inj && x.zeit === z && x.faellig !== false);
const hSuppKnopf = (z) => `<button class="btn ghost small h-supp-auf${hSuppAuf.has(z) ? ' offen' : ''}" data-h="suppauf" data-z="${esc(z)}" aria-expanded="${hSuppAuf.has(z)}">Details ${ic('chev', 14)}</button>`;
const hSuppListe = (D, z) => `<div class="h-supp-liste">${hSuppX(D, z).map((x) => `<div class="h-supp-x">
  <div class="body"><b>${esc(x.name)}</b>${x.menge ? ` <span class="muted">${esc(x.menge)}</span>` : ''}</div>
  <span class="check${x.heute ? ' on' : ''}" role="checkbox" aria-checked="${!!x.heute}" tabindex="0" aria-label="${esc(x.name)} genommen" data-h="supp1" data-id="${x.id}">${ICON.check}</span></div>`).join('')}</div>`;

// Bedienung. go(tab) wechselt die Seite, render() zeichnet neu.
export function heuteAktion(el, D, render, go) {
  const h = el.dataset.h, meal = D.meals.find((m) => m.no === +el.dataset.no);
  if (h === 'eat' || h === 'meal') {
    meal.eaten = !meal.eaten; render();
    toast(meal.eaten ? `${meal.name} gegessen` : `${meal.name} wieder offen`, () => { meal.eaten = !meal.eaten; }, render);
  }
  if (h === 'recipe') essenAktion({ dataset: { h: 'mrezept', no: el.dataset.no } }, D, render);
  if (h === 'water') {
    const ml = +el.dataset.ml; D.water.push(ml); render();
    toast(`+${ml} ml Wasser`, () => { D.water.pop(); }, render);
  }
  if (h === 'wundo') {
    const ml = D.water.pop(); render();
    if (ml) toast(`${ml} ml zurückgenommen`, () => { D.water.push(ml); }, render);
  }
  if (h === 'weigh' || h === 'weighSave') {
    const save = (inp) => {
      const a = parseFloat(inp.value.replace(',', '.')), v = Math.round(vonAnz(a) * 100) / 100;
      if (!(v > 20 && v < 400)) { toast(`Bitte ein Gewicht in ${eh()} eintragen`); inp.focus(); return; }
      const before = D.weight.today; D.weight.today = v; closeSheet(); render();
      toast(`${fmt(a, 1)} ${eh()} gespeichert`, () => { D.weight.today = before; }, render);
    };
    if (h === 'weighSave') return save(document.getElementById('kgInline'));
    sheet(`<h2>Gewicht heute</h2><div class="muted small">${D.weight.last ? `Zuletzt ${fmt(zuAnz(D.weight.last), 1)} ${eh()}` : 'Erster Eintrag'}</div>
      <div class="field" style="margin-top:14px"><label for="kg">${eh()}</label><input id="kg" class="input" inputmode="decimal" placeholder="${D.weight.last ? fmt(zuAnz(D.weight.last), 1) : eh()}" value="${D.weight.today ? fmt(zuAnz(D.weight.today), 1) : ''}"></div>
      <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="kgSave">Speichern</button></div>`);
    const inp = document.getElementById('kg');
    document.getElementById('kgSave').onclick = () => save(inp);
    inp.onkeydown = (ev) => { if (ev.key === 'Enter') save(inp); };
  }
  if (h === 'training') { trainingOeffnen(D); go('training'); }
  if (h === 'fotos') { go('fortschritt'); setTimeout(() => { const k = document.getElementById('fotoKarte'); if (k) k.scrollIntoView({ block: 'start' }); }, 50); }
  if (h === 'supp') {
    const X = hSuppX(D, el.dataset.z), vorher = X.map((x) => x.heute), an = !X.every((x) => x.heute);
    X.forEach((x) => { x.heute = an; }); render();
    toast(an ? `Supplements ${el.dataset.z} genommen` : `Supplements ${el.dataset.z} wieder offen`, () => X.forEach((x, i) => { x.heute = vorher[i]; }), render);
  }
  if (h === 'suppauf') { const z = el.dataset.z; if (hSuppAuf.has(z)) hSuppAuf.delete(z); else hSuppAuf.add(z); render(); }
  if (h === 'inj') { const x = (D.supps || []).find((y) => String(y.id) === el.dataset.id); if (x) { x.heute = !x.heute; render(); if (x.heute) toast(`${x.name} erledigt`, () => { x.heute = false; }, render); } }
  if (h === 'supp1') { const x = (D.supps || []).find((y) => String(y.id) === el.dataset.id); if (x) { x.heute = !x.heute; render(); } }
  if (h === 'add' || h === 'prep') essenAktion(el, D, render);
}
