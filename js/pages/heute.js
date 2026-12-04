// Iron Log – Seite „Heute“ (Aufbau von Nic abgenommen, 03.12.2026)
// 1 Kopf · 2 Als Nächstes · 3 Kalorien + Makros · 4 Wasser (eine Zeile) · 5 Tagesplan. Kein Trainingsblock.
import { ICON } from '../icons.js';
import { esc, fmt, ic, toast, sheet, closeSheet, bar, eh, zuAnz, vonAnz } from '../core.js';
import { trainingHeute, trainingOeffnen } from './training.js';
import { tagesSumme, eZiel, essenAktion, eOhneLaden } from './essen.js';
import { FO_POSEN, foDieseWoche, foTagHeute } from '../fotos.js';
import { wcSichtbar, wcDieseWoche, wcTagHeute } from '../wochencheck.js';
import { suppTermine, mehrSeite } from './mehr.js';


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
    { t: D.settings.weigh_time, kind: 'weigh', name: 'Wiegen', info: D.weight.today ? `${fmt(zuAnz(D.weight.today), 1)} ${eh()}` : 'Morgengewicht eintragen', done: !!D.weight.today },
    ...D.meals.map((m) => ({ t: m.time, kind: 'meal', no: m.no, name: m.name, info: `${esc(eOhneLaden(m.title))} · ${m.kcal} kcal`, done: m.eaten })),
  ];
  const tr = trainingHeute(D);
  if (tr) list.push({ t: tr.time, kind: 'training', name: `Training · Tag ${tr.day_no}`, info: `${esc(tr.name)} · ${tr.exercises} Übungen`, done: tr.done });
  for (const g of suppTermine(D)) list.push({ t: g.t, kind: 'supp', z: g.zeit, name: `Supplements ${g.zeit}`, info: g.X.map((x) => `${esc(x.name)}${x.menge ? ` ${esc(x.menge)}` : ''}`).join(' · '), done: g.X.every((x) => x.heute) });
  if (foTagHeute(D)) { const n = foDieseWoche(D).length; list.push({ t: D.settings.photo_time || '10:15', kind: 'fotos', name: 'Progress-Fotos', info: `${n} von ${FO_POSEN.length} Posen`, done: n >= FO_POSEN.length }); }
  if (wcSichtbar(D) && wcTagHeute(D)) list.push({ t: D.settings.checkin_time || '12:30', kind: 'wcheck', name: 'Wochen-Check-in', info: wcDieseWoche(D) ? 'erledigt' : 'Zahlen ansehen, Note, Wunsch', done: !!wcDieseWoche(D) });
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
  if (x.kind === 'wcheck') return `<section class="card key">${kopf}
    <b>Wochen-Check-in</b><div class="muted small">${x.info}</div>
    <button class="btn primary block" data-h="wcheck" style="margin-top:12px">Check-in öffnen</button></section>`;
  if (x.kind === 'supp') return `<section class="card key">${kopf}
    <b>${x.name[0].toUpperCase() + x.name.slice(1)}</b><div class="muted small">${x.info}</div>
    <button class="btn primary block" data-h="supp" data-z="${esc(x.z)}" style="margin-top:12px">Genommen</button></section>`;
  const nm = D.meals.find((m) => m.no === x.no);
  return `<section class="card key">${kopf}
    <b>${esc(nm.name)}</b><div class="muted small">${esc(eOhneLaden(nm.title))}</div>
    <div class="grid3" style="grid-template-columns:repeat(4,1fr);margin:12px 0">
      <div class="kpi"><span class="lbl">kcal</span><span class="num">${nm.kcal}</span></div>
      <div class="kpi"><span class="lbl">Protein</span><span class="num">${nm.p}<small>g</small></span></div>
      <div class="kpi"><span class="lbl">Carbs</span><span class="num">${nm.c}<small>g</small></span></div>
      <div class="kpi"><span class="lbl">Fett</span><span class="num">${nm.f}<small>g</small></span></div>
    </div>
    <div class="btns"><button class="btn primary" data-h="eat" data-no="${nm.no}">Gegessen</button><button class="btn" data-h="recipe" data-no="${nm.no}">Rezept</button></div>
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
      ${[['Protein', e.p, g.p], ['Carbs', e.c, g.c], ['Fett', e.f, g.f]].map(([l, a, b]) => `<div class="meter"><div class="between small"><span>${l}</span><span><b>${fmt(a)}</b> / ${fmt(b)} g</span></div>${bar(a, b)}</div>`).join('')}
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
        <div class="body"><b>${x.name}</b><div class="muted">${x.info}</div></div>
        ${['training', 'fotos', 'wcheck'].includes(x.kind)
          ? `<button class="btn ghost small" data-h="${x.kind}" aria-label="${{ fotos: 'Zu den Fotos', wcheck: 'Zum Check-in', training: 'Zum Training' }[x.kind]}">${ic('chev', 20)}</button>`
          : `<span class="check${x.done ? ' on' : ''}" role="checkbox" aria-checked="${x.done}" tabindex="0" aria-label="${x.name} erledigt" data-h="${x.kind}" ${x.no ? `data-no="${x.no}"` : ''} ${x.z ? `data-z="${esc(x.z)}"` : ''}>${ICON.check}</span>`}
      </div>`).join('')}
    </div>
  </section>`;
}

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
  if (h === 'wcheck') { go('mehr'); mehrSeite('wochencheck'); render(); return; }
  if (h === 'fotos') { go('fortschritt'); setTimeout(() => { const k = document.getElementById('fotoKarte'); if (k) k.scrollIntoView({ block: 'start' }); }, 50); }
  if (h === 'supp') {
    const X = (D.supps || []).filter((x) => x.zeit === el.dataset.z), vorher = X.map((x) => x.heute), an = !X.every((x) => x.heute);
    X.forEach((x) => { x.heute = an; }); render();
    toast(an ? `Supplements ${el.dataset.z} genommen` : `Supplements ${el.dataset.z} wieder offen`, () => X.forEach((x, i) => { x.heute = vorher[i]; }), render);
  }
  if (h === 'add') essenAktion(el, D, render);
}
