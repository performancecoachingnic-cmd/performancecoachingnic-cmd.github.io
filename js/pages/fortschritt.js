// Iron Log – Seite „Fortschritt“ (Entwurf 03.12.2026): Gewicht, Kraft, Training, Ernährung.
// Nic 03.12.2026: keine Vorschläge/Tipps anzeigen (nur auf Befehl); Felder 'tipp' bleiben dafür vorbereitet.
// Ein Diagramm = eine Reihe in der Akzentfarbe, Rohwerte grau, Ziel gestrichelt. Antippen zeigt den Wert.
import { esc, fmt, ic, sheet, closeSheet, eh, zuAnz } from '../core.js';
import { koerper3d } from '../koerper3d.js';
import { k3Teilname } from '../data/muskelnamen.js';
import { musAus, heuteIso } from '../daten_training.js';
import { fotoKarte, fotoNach, fotoAktion } from '../fotos.js';
import { essenWocheKarte } from './essen.js';

const FS_MUSKEL = { chest: 'Brust', 'upper-back': 'Rücken', 'lower-back': 'Unterer Rücken', trapezius: 'Nacken', deltoids: 'Schultern', biceps: 'Bizeps', triceps: 'Trizeps', forearm: 'Unterarme', quadriceps: 'Beine vorn', hamstring: 'Beine hinten', gluteal: 'Gesäß', adductors: 'Adduktoren', calves: 'Waden', abs: 'Bauch', obliques: 'Seitlicher Bauch', neck: 'Hals', tibialis: 'Schienbein' };
let fsBereich = 28, fsDetail = null, fsUebung = null;   // Zeitraum in Tagen (28 / 84 / 0 = alles), offene Detailseite
const fsDatum = (d) => new Date(d + 'T00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
// gleitender 7-Tage-Schnitt
// Verlauf in der Anzeigeeinheit (kg oder lb); Wiederholungen bleiben
const fsV = (D) => { const V = D.verlauf, W = V.kraftWdh || [];
  return { ...V, gewicht: V.gewicht.map((x) => ({ ...x, kg: zuAnz(x.kg) })), kraft: Object.fromEntries(Object.entries(V.kraft).map(([n, q]) => [n, W.includes(n) ? q : q.map(zuAnz)])) }; };
const fsSchnitt = (L) => L.map((x, i) => { const w = L.slice(Math.max(0, i - 6), i + 1); return { ...x, s: w.reduce((a, y) => a + y.kg, 0) / w.length }; });
// Schnitt einer Kalenderwoche Mo–So (vor = 0 aktuelle, 1 Vorwoche)
const fsIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fsKwSchnitt = (L, vor) => { const mo = new Date(); mo.setDate(mo.getDate() - (mo.getDay() + 6) % 7 - vor * 7); const so = new Date(mo); so.setDate(mo.getDate() + 6);
  const a = fsIso(mo), b = fsIso(so), w = L.filter((x) => x.d >= a && x.d <= b); return { s: w.length ? w.reduce((t, x) => t + x.kg, 0) / w.length : null, n: w.length }; };
// Ziel-Tempo in kg pro Woche aus Profil (Ziel + Tempo aus dem Rechner)
const FS_TEMPO = { ab: { langsam: 0.5, normal: 0.85, schnell: 1 }, auf: { langsam: 150, normal: 250, schnell: 400 } };
const fsZielTempo = (D, kg) => { const z = D.profil.ziel, t = D.profil.tempo || 'normal';
  if (z === 'ab') return t === 'eigen' ? -zuAnz((D.profil.eigen || 0) * 7 / 7700) : -kg * FS_TEMPO.ab[t] / 100;
  if (z === 'auf') return zuAnz((t === 'eigen' ? D.profil.eigen || 0 : FS_TEMPO.auf[t]) * 7 / 7700);
  return 0; };
const fsTempo = (G, tage) => { const a = G[G.length - 1 - tage], b = G[G.length - 1]; return a ? (b.s - a.s) / tage * 7 : 0; };

// Linien-Diagramm (SVG). pts: [{x: Index, y, label}], roh: graue Punkte, ziel: gestrichelte Linie [y0, y1]
function fsLinie({ pts, roh = [], ziel, n, einheit, id, h = 170 }) {
  const W = 340, P = { l: 34, r: 8, t: 10, b: 22 }, ys = [...pts, ...roh].map((p) => p.y).concat(ziel || []);
  let lo = Math.min(...ys), hi = Math.max(...ys); const pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad;
  const X = (i) => P.l + (W - P.l - P.r) * i / Math.max(1, n - 1), Y = (v) => P.t + (h - P.t - P.b) * (1 - (v - lo) / (hi - lo));
  const rund = (v) => (hi > 1000 ? Math.round(v / 50) * 50 : hi > 100 ? Math.round(v) : Math.round(v * 2) / 2), ticks = [lo + pad, (lo + hi) / 2, hi - pad].map(rund);
  const pfad = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  return `<div class="fs-chart" data-fs="${id}" style="position:relative">
    <svg viewBox="0 0 ${W} ${h}" width="100%" role="img" aria-label="Verlauf ${einheit}" style="display:block;touch-action:pan-y">
      ${ticks.map((v) => `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line-soft,#e6e9ec)"/><text x="${P.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="10" fill="var(--muted)">${fmt(v, v < 20 && v % 1 ? 1 : 0)}</text>`).join('')}
      ${ziel ? `<line x1="${X(0)}" x2="${X(n - 1)}" y1="${Y(ziel[0])}" y2="${Y(ziel[1])}" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="4 4"/>` : ''}
      ${roh.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="2.2" fill="var(--muted)" opacity=".45"/>`).join('')}
      <path d="${pfad}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${X(pts[pts.length - 1].x)}" cy="${Y(pts[pts.length - 1].y)}" r="4" fill="var(--accent)" stroke="var(--card)" stroke-width="2"/>
      <text x="${P.l}" y="${h - 6}" font-size="10" fill="var(--muted)">${esc(pts[0].label)}</text><text x="${W - P.r}" y="${h - 6}" font-size="10" fill="var(--muted)" text-anchor="end">${esc(pts[pts.length - 1].label)}</text>
      <line class="fs-hair" x1="0" x2="0" y1="${P.t}" y2="${h - P.b}" stroke="var(--text)" stroke-width="1" opacity="0"/>
      <circle class="fs-dot" r="5" fill="var(--accent)" stroke="var(--card)" stroke-width="2" opacity="0"/>
    </svg>
    <div class="fs-tip" hidden></div>
  </div>`.replace('class="fs-chart"', `class="fs-chart" data-c="${esc(JSON.stringify({ W, h, P, n, lo, hi, einheit, pts: pts.map((p) => [p.x, p.y, p.label]) }))}"`);
}
// Antippen/Überfahren: nächster Punkt mit Wert (wird nach jedem Zeichnen angebunden)
export function fortschrittNach(D, render) {
  if (D && render && !fsDetail) fotoNach(D, render);
  document.querySelectorAll('.fs-chart').forEach((el) => {
    const c = JSON.parse(el.dataset.c), svg = el.querySelector('svg'), tip = el.querySelector('.fs-tip');
    const X = (i) => c.P.l + (c.W - c.P.l - c.P.r) * i / Math.max(1, c.n - 1), Y = (v) => c.P.t + (c.h - c.P.t - c.P.b) * (1 - (v - c.lo) / (c.hi - c.lo));
    const zeig = (ev) => {
      const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * c.W;
      const p = c.pts.reduce((a, q) => (Math.abs(X(q[0]) - x) < Math.abs(X(a[0]) - x) ? q : a));
      svg.querySelector('.fs-hair').setAttribute('x1', X(p[0])); svg.querySelector('.fs-hair').setAttribute('x2', X(p[0])); svg.querySelector('.fs-hair').setAttribute('opacity', '.25');
      Object.assign(svg.querySelector('.fs-dot'), {}).setAttribute('cx', X(p[0])); svg.querySelector('.fs-dot').setAttribute('cy', Y(p[1])); svg.querySelector('.fs-dot').setAttribute('opacity', '1');
      tip.hidden = false; tip.innerHTML = `<b>${fmt(p[1], c.einheit === 'kg' || c.einheit === 'lb' ? 1 : 0)} ${c.einheit}</b> · ${esc(p[2])}`;
      tip.style.left = Math.min(r.width - tip.offsetWidth, Math.max(0, X(p[0]) / c.W * r.width - tip.offsetWidth / 2)) + 'px';
    };
    svg.onpointermove = zeig; svg.onpointerdown = zeig;
    svg.onpointerleave = () => { tip.hidden = true; svg.querySelector('.fs-hair').setAttribute('opacity', '0'); svg.querySelector('.fs-dot').setAttribute('opacity', '0'); };
  });
}

// kleine Verlaufslinie für Listen
function fsMini(v) {
  const lo = Math.min(...v), hi = Math.max(...v), X = (i) => 2 + 76 * i / (v.length - 1), Y = (y) => 22 - 20 * (y - lo) / ((hi - lo) || 1);
  return `<svg viewBox="0 0 80 24" width="100%" height="28" preserveAspectRatio="none" aria-hidden="true"><path d="${v.map((y, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join('')}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const fsKachel = (l, w, u) => `<div><div class="small muted">${l}</div><div class="num" style="font-size:20px">${w}</div>${u ? `<div class="small muted">${u}</div>` : ''}</div>`;
const fsWoche = (vor) => `KW ${(() => { const d = new Date(); d.setDate(d.getDate() - vor * 7); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); })()}`;


// ---------- Kennzahlen je Bereich (eine Quelle für Übersicht und Detail) ----------
// Kraft: welche Übungen angezeigt werden (gespeichert im Gerät). Standard = Grundübungen mit Daten.
const FS_GRUND = ['Kniebeuge', 'Bankdrücken', 'Kreuzheben', 'Rumänisches Kreuzheben', 'Rudern LH', 'Schulterdrücken', 'Schulterdrücken Maschine', 'Military Press', 'Klimmzüge'];
// Körpergewicht-Übungen: Verlauf = beste Wiederholungen statt 1RM
const fsWdh = (D, n) => (D.verlauf.kraftWdh || []).includes(n);
const fsKw = (D, n, x, vz) => fsWdh(D, n) ? `${vz && x > 0 ? '+' : ''}${fmt(x, 0)}` : `${vz && x > 0 ? '+' : ''}${fmt(x, 1)}`;
const fsPlanUeb = (D) => [...new Set(D.plan.days.flatMap((d) => d.ex.map((e) => e.name)))];
const fsWahl = (D) => {
  const K = fsV(D).kraft; let w = null;
  try { w = JSON.parse(localStorage.getItem('ironlog_kraft') || 'null'); } catch (e) { /* kein Speicher */ }
  w = (w || []).filter((n) => K[n]);
  if (w.length) return w;
  const g = FS_GRUND.filter((n) => K[n] && fsPlanUeb(D).includes(n));
  return g.length ? g : Object.keys(K).slice(0, 5);
};
const fsWahlSpeichern = (w) => { try { localStorage.setItem('ironlog_kraft', JSON.stringify(w)); } catch (e) { /* kein Speicher */ } };
function fsWahlSheet(D) {
  const K = fsV(D).kraft, w = fsWahl(D), plan = fsPlanUeb(D), frueher = Object.keys(K).filter((n) => !plan.includes(n));
  const zeile = (n) => { const da = !!K[n], an = w.includes(n); return `<div class="li"${da ? '' : ' style="opacity:.45"'}>
    ${da ? `<span class="check${an ? ' on' : ''}" role="checkbox" aria-checked="${an}" tabindex="0" aria-label="${esc(n)} anzeigen" data-h="fwahl" data-n="${esc(n)}">${ic('check')}</span>` : '<span style="width:26px;flex:none"></span>'}
    <div class="body"><b>${esc(n)}</b>${FS_GRUND.includes(n) ? ' <span class="small muted">· Grundübung</span>' : ''}</div>
    <span class="small muted tab">${da ? fsKw(D, n, K[n][K[n].length - 1]) + (fsWdh(D, n) ? ' Wdh' : ' ' + eh()) : 'noch keine Daten'}</span></div>`; };
  sheet(`<h2>Übungen wählen</h2><div class="muted small">Angehakte Übungen stehen in der Kraft-Karte.</div>
    <div class="row" style="gap:6px;margin-top:10px"><button class="chip" data-h="fwahlgrund">Nur Grundübungen</button><button class="chip" data-h="fwahlplan">Ganzer Plan</button></div>
    <h3>Aktueller Plan · ${esc(D.plan.name)}</h3><div class="list">${plan.map(zeile).join('')}</div>
    ${frueher.length ? `<h3>Aus früheren Plänen</h3><div class="list">${frueher.map(zeile).join('')}</div>` : ''}
    <button class="btn block" style="margin-top:14px" data-h="fwahlfertig">Fertig</button>`, true);
}
const FS_TITEL = { gewicht: 'Gewicht', kraft: 'Kraft', training: 'Training', essen: 'Ernährung' };
const fsTageZuWochen = (t, max) => (t ? Math.min(max, Math.round(t / 7)) : max);
const fsTag = (vor) => { const d = new Date(); d.setDate(d.getDate() - vor); return d.toISOString().slice(0, 10); };
const fsStatus = (ok, text) => `<span class="row small" style="gap:6px;color:${ok ? 'var(--ok)' : 'var(--warn)'};font-weight:600"><span style="width:8px;height:8px;border-radius:50%;background:currentColor;flex:none"></span>${text}</span>`;

function fsBereichDaten(D, art, tage) {
  const V = fsV(D);
  if (art === 'gewicht') {
    const alle = fsSchnitt(V.gewicht), G = tage ? alle.slice(-tage) : alle, jetzt = alle[alle.length - 1].s, t2 = fsTempo(alle, 14), proz = t2 / jetzt * 100;
    const zr = fsZielTempo(D, jetzt);
    const ok = D.profil.ziel === 'ab' ? proz <= -0.7 && proz >= -1 : D.profil.ziel === 'auf' ? proz > 0 && proz <= 0.5 : Math.abs(proz) < 0.2;
    return {
      gross: fmt(jetzt, 1), einheit: eh(), aenderung: `${t2 > 0 ? '+' : ''}${fmt(t2, 2)} ${eh()} pro Woche`,
      status: fsStatus(ok, ok ? 'im Ziel' : D.profil.ziel === 'ab' && proz > -0.7 ? 'zu langsam' : 'zu schnell'), mini: alle.slice(-28).map((x) => x.s),
      ok, satz: `${t2 <= 0 ? 'Du nimmst' : 'Du nimmst'} ${fmt(Math.abs(t2), 2)} ${eh()} pro Woche ${t2 <= 0 ? 'ab' : 'zu'}`,
      tipp: ok ? 'Weiter so.' : D.profil.ziel === 'ab' && proz > -0.7 ? `Etwa ${fmt(Math.round((Math.abs(zr) - Math.abs(Math.min(0, t2))) * 1100 / 50) * 50)} kcal pro Tag weniger essen.` : 'Etwas mehr essen, damit du nicht zu schnell abnimmst.',
      kacheln: [['Jetzt', `${t2 > 0 ? '+' : ''}${fmt(t2, 2)}`, `${eh()} pro Woche`], ['Ziel', `${zr > 0 ? '+' : ''}${fmt(zr, 2)}`, `${eh()} pro Woche`]],
      diagramm: { n: G.length, einheit: eh(), pts: G.map((x, i) => ({ x: i, y: x.s, label: fsDatum(x.d) })), roh: G.map((x, i) => ({ x: i, y: x.kg })), ziel: zr ? [G[0].s, G[0].s + zr * (G.length - 1) / 7] : null },
      legende: `Linie = 7-Tage-Schnitt · Punkte = Morgengewicht · gestrichelt = Zieltempo ${zr > 0 ? '+' : zr < 0 ? '−' : ''}${fmt(Math.abs(zr / jetzt * 100), 2)} % pro Woche`,
      werte: G.slice().reverse().map((x) => [fsDatum(x.d), `${fmt(x.kg, 1)} ${eh()}`, `Schnitt ${fmt(x.s, 1)}`]),
    };
  }
  if (art === 'kraft') {
    const namen = fsWahl(D), un = fsUebung && V.kraft[fsUebung] ? fsUebung : namen[0];
    const proz = namen.map((n) => { const v = V.kraft[n]; return (v[v.length - 1] / v[v.length - 5] - 1) * 100; }), avg = proz.reduce((a, x) => a + x, 0) / proz.length;
    const index = V.kraft[namen[0]].map((_, i) => namen.reduce((a, n) => a + V.kraft[n][i] / V.kraft[n][0], 0) / namen.length);
    const w = fsTageZuWochen(tage, V.kraft[un].length), v = V.kraft[un].slice(-w), lab = (i) => fsWoche(v.length - 1 - i), kw = fsWdh(D, un), einh = kw ? 'Wdh' : eh();
    const steigen = namen.filter((n) => { const q = V.kraft[n]; return q[q.length - 1] > q[q.length - 5]; }).length;
    const stagn = namen.filter((n) => { const q = V.kraft[n]; return q[q.length - 1] <= q[q.length - 4]; });
    return {
      gross: `${avg > 0 ? '+' : ''}${fmt(avg, 1)}`, einheit: '%', aenderung: `Ø ${namen.length} Übungen · 4 Wochen`,
      status: fsStatus(avg > 0.5, avg > 0.5 ? 'steigt' : 'stagniert'), mini: index,
      auswahl: namen, uebung: un,
      ok: !stagn.length, satz: `${steigen} von ${namen.length} Übungen werden stärker`,
      tipp: stagn.length ? `${stagn.join(', ')} ${stagn.length > 1 ? 'stagnieren' : 'stagniert'} seit 3 Wochen: Wiederholungsbereich oder Übung wechseln.` : 'Weiter so.',
      kacheln: [[kw ? 'Bester Satz' : 'Jetzt (1RM)', fsKw(D, un, v[v.length - 1]), kw ? 'Wdh mit Körpergewicht' : eh()], ['Letzte 4 Wochen', (() => { const q = V.kraft[un]; return fsKw(D, un, q[q.length - 1] - q[q.length - 5], true); })(), einh]],
      diagramm: { n: v.length, einheit: einh, pts: v.map((y, i) => ({ x: i, y, label: lab(i) })) },
      legende: kw ? 'Meiste Wiederholungen in einem Satz pro Woche (Körpergewicht)' : 'Geschätztes 1RM aus dem besten Satz der Woche: Gewicht × (1 + Wdh/30)',
      werte: v.map((y, i) => [lab(i), `${fsKw(D, un, y)} ${einh}`, i ? (y - v[i - 1] === 0 ? '±0' : fsKw(D, un, y - v[i - 1], true)) : '']).reverse(),
    };
  }
  if (art === 'training') {
    const T = V.training, ziel = D.plan.days.filter((d) => !d.rest_day).length, fertig = T.slice(0, -1), w = fsTageZuWochen(tage, fertig.length), Z = fertig.slice(-w);
    const avg4 = fertig.slice(-4).reduce((a, x) => a + x[0], 0) / 4, ok = avg4 >= ziel - 0.5;
    return {
      gross: fmt(avg4, 1), einheit: '/Wo', aenderung: `Ziel ${ziel} Einheiten · Ø 4 Wochen`, status: fsStatus(ok, ok ? 'im Ziel' : 'zu wenig'), mini: fertig.map((x) => x[0]),
      ok, satz: `${fmt(avg4, 1)} von ${ziel} Einheiten pro Woche`,
      tipp: ok ? 'Weiter so.' : `Plane ${Math.ceil(ziel - avg4)} Einheit pro Woche mehr ein, oder einen Plan mit weniger Tagen.`,
      kacheln: [['Diese Woche', `${T[T.length - 1][0]}`, `von ${ziel} Einheiten`], ['Ø im Zeitraum', fmt(Z.reduce((a, x) => a + x[0], 0) / Z.length, 1), 'pro Woche']],
      diagramm: { n: Z.length, einheit: 'Einheiten', pts: Z.map((x, i) => ({ x: i, y: x[0], label: fsWoche(Z.length - i) })), ziel: [ziel, ziel] },
      legende: 'Linie = Einheiten pro abgeschlossener Woche · gestrichelt = Ziel laut Plan',
      werte: Z.map((x, i) => [fsWoche(Z.length - i), `${x[0]} Einheiten`, `${x[1]} Sätze`]).reverse(),
      extra: fsMuskelSaetze(D),
    };
  }
  const E = V.essen, zk = D.settings.kcal, n = tage || E.length, Z = E.slice(-n), imZ = (x) => Math.abs(x.kcal - zk) <= zk * 0.05;
  const avg = Z.reduce((a, x) => a + x.kcal, 0) / Z.length, a28 = E.slice(-28), avg28 = a28.reduce((a, x) => a + x.kcal, 0) / 28, ok = Math.abs(avg28 - zk) <= zk * 0.05, pT = a28.filter((x) => x.p >= D.settings.p * 0.95).length;
  const sch = Z.map((x, i) => { const w = Z.slice(Math.max(0, i - 6), i + 1); return w.reduce((a, y) => a + y.kcal, 0) / w.length; });
  return {
    gross: `${a28.filter(imZ).length}`, einheit: '/28', aenderung: `Tage im kcal-Ziel · Ø ${fmt(avg28)} kcal`, status: fsStatus(ok, ok ? 'im Ziel' : avg28 > zk ? 'zu viel' : 'zu wenig'),
    mini: E.slice(-28).map((_, i, A) => { const w = A.slice(Math.max(0, i - 6), i + 1); return w.reduce((a, y) => a + y.kcal, 0) / w.length; }),
    ok: ok && pT >= 20, satz: `Ø ${fmt(avg28)} kcal am Tag, Ziel ${fmt(zk)}`,
    tipp: !ok ? (avg28 > zk ? `Im Schnitt ${fmt(avg28 - zk)} kcal zu viel.` : `Im Schnitt ${fmt(zk - avg28)} kcal zu wenig.`) : pT < 20 ? `Protein nur an ${pT} von 28 Tagen erreicht: bei jeder Mahlzeit eine Proteinquelle.` : 'Weiter so.',
    kacheln: [['Ø kcal', fmt(avg), `Ziel ${fmt(zk)}`], ['Protein erreicht', `${Z.filter((x) => x.p >= D.settings.p * 0.95).length}`, `von ${Z.length} Tagen`]],
    diagramm: { n: Z.length, einheit: 'kcal', pts: sch.map((y, i) => ({ x: i, y, label: fsDatum(fsTag(Z.length - i)) })), roh: Z.map((x, i) => ({ x: i, y: x.kcal })), ziel: [zk, zk] },
    legende: 'Linie = 7-Tage-Schnitt · Punkte = einzelne Tage · gestrichelt = Ziel · im Ziel = ±5 %',
    werte: Z.map((x, i) => [fsDatum(fsTag(Z.length - i)), `${fmt(x.kcal)} kcal`, `${x.p} g Protein`]).reverse(),
  };
}
function fsMuskelSaetze(D) {
  const montag = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })(), S = {};
  D.plan.days.filter((d) => d.last && d.last >= montag).forEach((d) => d.ex.forEach((e) => Object.entries(e.mus).forEach(([m, a]) => { if (a >= 0.5) S[m] = (S[m] || 0) + e.sets * a; })));
  const L = Object.entries(S).sort((a, b) => b[1] - a[1]), max = Math.max(...L.map((x) => x[1]), 1);
  return `<h3>Sätze diese Woche je Muskel</h3>${L.length ? L.map(([m, n]) => `<div class="row small" style="gap:8px;margin:4px 0"><span style="width:96px;flex:none">${FS_MUSKEL[m] || m}</span><div class="bar" style="flex:1"><i style="width:${n / max * 100}%"></i></div><b class="tab" style="width:28px;text-align:right">${fmt(n, n % 1 ? 1 : 0)}</b></div>`).join('') : '<div class="muted small">Diese Woche noch kein Training.</div>'}
    <div class="small muted" style="margin-top:4px">Muskeln mit mindestens 50 % Anteil, halber Anteil = halber Satz.</div>`;
}

// ---------- 3D-Muskel-Studio (Vorlage „IronLog Muskel-Studio“, Nic 04.12.2026) ----------
// Gezählt wie in der Vorlage: direkter Satz = 1, starke Mithilfe = 0,5, geringe Mithilfe = 0,25.
const K3_PAL = { Blutrot: ['#ffb096', '#e5342a', '#6e070c'], Ozean: ['#a8e0ff', '#1e84e6', '#0a2870'], Gift: ['#d9ff9a', '#4cc417', '#0d480d'], Violett: ['#e5c8ff', '#8f3ffc', '#31096e'],
  Feuer: ['#fff09a', '#ff7a00', '#9a1500'], Gold: ['#fff4c2', '#e0a820', '#6b4400'], Neon: ['#00ffd5', '#7a5cff', '#ff00aa'], Ampel: ['#35c759', '#ffcc00', '#ff3b30'] };
const K3_TAGNAME = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
let fsK3 = { E: [], tage: [] }, fsK3Tag = '', fsK3Sel = null, fsK3Teil = null, fsK3Tab = 'm';
let fsK3Pal = (() => { try { return localStorage.getItem('ironlog_k3pal') || 'Blutrot'; } catch (e) { return 'Blutrot'; } })();
const k3Fak = (e, m) => { const a = (e.mus || {})[m] || 0; return a >= 1 ? 1 : a >= 0.5 ? 0.5 : a > 0 ? 0.25 : 0; };
const k3Iso = (vor) => { const d = new Date(); d.setDate(d.getDate() - vor); return fsIso(d); };
// Einträge der letzten 7 Tage: { tag, name, mus, s (Sätze) }
function fsStudioDaten(D) {
  const mus = {}, E = [], tagName = {};
  for (const e of [D.plan, ...(D.plan.others || [])].flatMap((p) => p.days).flatMap((d) => d.ex)) if (e.mus && Object.keys(e.mus).length) mus[e.name] ||= e.mus;
  const zu = (tag, name, s) => { if (!s) return; const x = E.find((y) => y.tag === tag && y.name === name); if (x) x.s += s; else E.push({ tag, name, mus: mus[name] ||= musAus(name), s }); };
  const ab = k3Iso(6);
  for (const [iso, t] of Object.entries(D.nachtrag || {})) if (iso >= ab && t && t.training) {
    tagName[iso] = t.training.name; const n = {}; (t.training.sets || []).forEach((x) => { if (x.r > 0) n[x.ex] = (n[x.ex] || 0) + 1; }); for (const [k, v] of Object.entries(n)) zu(iso, k, v); }
  const h = heuteIso();
  if (D.session && (!D.session.datum || D.session.datum === h)) for (const [k, l] of Object.entries(D.session.sets || {})) zu(h, k, l.filter((x) => x && !x.skip).length);
  if (!E.length) D.plan.days.filter((d) => d.last && d.last >= ab).forEach((d) => { tagName[d.last] = `Tag ${d.no}: ${d.name}`; d.ex.forEach((e) => zu(d.last, e.name, e.sets)); });   // Beispieldaten
  const tage = [...new Set(E.map((e) => e.tag))].sort();
  return { E, tage, tagName };
}
const k3Liste = () => fsK3.E.filter((e) => !fsK3Tag || e.tag === fsK3Tag);
const k3Ex = (m) => k3Liste().filter((e) => k3Fak(e, m));
const k3Dir = (m) => k3Ex(m).filter((e) => k3Fak(e, m) === 1).reduce((a, e) => a + e.s, 0);
const k3Ind = (m) => k3Ex(m).filter((e) => k3Fak(e, m) < 1).reduce((a, e) => a + e.s * k3Fak(e, m), 0);
const k3Saetze = (m) => k3Dir(m) + k3Ind(m);
const k3Top = () => Math.max(1, ...Object.keys(FS_MUSKEL).map(k3Saetze));
const k3Rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
const k3Mix = (a, b, t) => '#' + k3Rgb(a).map((v, i) => Math.round(v + (k3Rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const k3Farbe = (m) => { const v = k3Saetze(m); if (!v) return null; const [lo, mi, hi] = K3_PAL[fsK3Pal] || K3_PAL.Blutrot, t = v / k3Top();
  return t < 0.5 ? k3Mix(lo, mi, t * 2) : k3Mix(mi, hi, (t - 0.5) * 2); };
const k3F = (m) => k3Farbe(m) || '#6d7686';
const k3Nf = (x) => x.toLocaleString('de-DE', { maximumFractionDigits: 2 });
const k3Tiles = (a) => `<div class="k3-tiles">${a.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
const k3St = (v) => v === 0 ? ['Nicht trainiert', 'var(--muted)'] : v < 10 ? ['Wenig', 'var(--warn)'] : v <= 20 ? ['Passend', 'var(--ok)'] : ['Sehr viel', 'var(--bad)'];
const k3TagKurz = (iso) => { const d = new Date(iso + 'T00:00'); return `${K3_TAGNAME[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`; };
const k3Chips = (L) => L.length ? L.sort((x, y) => k3Saetze(y) - k3Saetze(x)).map((m) => `<button class="k3-chip" data-k3m="${m}">${FS_MUSKEL[m]} <b>${k3Nf(k3Saetze(m))}</b></button>`).join('') : '<span class="k3-sub">–</span>';

function k3InfoHtml() {
  const mus = Object.keys(FS_MUSKEL);
  if (!fsK3Sel) {
    const L = k3Liste(), n = L.reduce((a, e) => a + e.s, 0);
    if (!fsK3.E.length) return '<h3>Deine Woche</h3><div class="k3-sub">Noch kein Training in den letzten 7 Tagen. Sobald du Sätze einträgst, färben sich die Muskeln.</div>';
    return `<h3>${fsK3Tag ? k3TagKurz(fsK3Tag) : 'Deine Woche'}</h3><div class="k3-sub">${fsK3Tag ? esc(fsK3.tagName[fsK3Tag] || 'Training') : 'Letzte 7 Tage'}</div>`
      + k3Tiles([[n, 'Sätze'], [new Set(L.map((e) => e.name)).size, 'Übungen'], fsK3Tag ? [mus.filter(k3Saetze).length, 'Muskeln'] : [fsK3.tage.length, 'Trainingstage']])
      + `<div class="k3-day">${fsK3Tag ? 'BELASTET' : 'MUSKELN NACH SÄTZEN'}</div><div class="k3-chips">${k3Chips(mus.filter(k3Saetze))}</div><div class="k3-sub" style="margin-top:12px">Muskel antippen für Details.</div>`;
  }
  const m = fsK3Sel, l = k3Ex(m), tage = [...new Set(l.map((e) => e.tag))].sort(), v = k3Saetze(m), [stT, stC] = k3St(v);
  const karte = (e) => { const f = k3Fak(e, m), dr = f === 1; return `<div class="k3-ex" style="--c:${dr ? k3F(m) : '#5b6478'}"><span>${esc(e.name)}<small>${dr ? 'Hauptübung' : 'hilft mit · ' + f * 100 + ' %'} · ${e.s} ${e.s === 1 ? 'Satz' : 'Sätze'}</small></span><em>+${k3Nf(e.s * f)}</em></div>`; };
  const woche = () => { const T = [6, 5, 4, 3, 2, 1, 0].map(k3Iso), w = T.map((t) => { const x = fsK3.E.filter((e) => e.tag === t && k3Fak(e, m)); return [x.filter((e) => k3Fak(e, m) === 1).reduce((a, e) => a + e.s, 0), x.filter((e) => k3Fak(e, m) < 1).reduce((a, e) => a + e.s * k3Fak(e, m), 0)]; }), mx = Math.max(1, ...w.map((x) => x[0] + x[1]));
    return `<div class="k3-wk">${w.map(([a, b], i) => `<div><em>${a + b ? k3Nf(a + b) : '–'}</em><span><i style="height:${b / mx * 100}%;background:${k3F(m)};opacity:.4"></i><i style="height:${a / mx * 100}%;background:${k3F(m)}"></i></span><small>${K3_TAGNAME[new Date(T[i] + 'T00:00').getDay()]}</small></div>`).join('')}</div>`; };
  return `<button class="k3-chip" data-k3m="">‹ Zurück</button><h3 style="margin-top:10px">${FS_MUSKEL[m] || 'Körper'} <span class="k3-pill" style="color:${stC};border-color:${stC}">${stT}</span></h3><div class="k3-sub">${fsK3Teil ? esc(k3Teilname(fsK3Teil)) : 'ganze Muskelgruppe'}</div>`
    + k3Tiles([[k3Nf(k3Dir(m)), 'direkt'], [k3Nf(k3Ind(m)), 'indirekt'], [k3Nf(v), 'gesamt']])
    + (fsK3Tag ? '' : k3Tiles([[tage.length + '×', 'in 7 Tagen'], [l.length, 'Übungseinträge'], [k3Nf(v), 'Sätze']]) + '<div class="k3-day">VERTEILUNG ÜBER DIE LETZTEN 7 TAGE</div>' + woche())
    + (tage.map((t) => `<div class="k3-day">${k3TagKurz(t).toUpperCase()} · ${esc(fsK3.tagName[t] || '')}</div>` + l.filter((e) => e.tag === t).sort((a, b) => k3Fak(b, m) - k3Fak(a, m)).map(karte).join('')).join('') || '<div class="k3-sub">Dafür war in den letzten 7 Tagen keine Übung dabei.</div>');
}
function k3ListeHtml() {
  const mx = k3Top();
  if (fsK3Tab === 'm') return '<div class="k3-sub" style="margin-top:8px">Balken: voll = direkt, blass = indirekt</div>' + Object.keys(FS_MUSKEL).sort((a, b) => k3Saetze(b) - k3Saetze(a)).map((m) => `<div class="k3-m" data-k3m="${m}"><span>${FS_MUSKEL[m]}<small>${k3Nf(k3Dir(m))} + ${k3Nf(k3Ind(m))}</small></span><span class="k3-bar"><i style="width:${k3Dir(m) / mx * 100}%;background:${k3F(m)}"></i><i style="width:${k3Ind(m) / mx * 100}%;background:${k3F(m)};opacity:.4"></i></span><b>${k3Nf(k3Saetze(m))}</b></div>`).join('');
  const tage = fsK3Tag ? [fsK3Tag] : fsK3.tage;
  return tage.map((t) => { const l = fsK3.E.filter((e) => e.tag === t); return `<details class="k3-dd" ${fsK3Tag ? 'open' : ''}><summary>${k3TagKurz(t)} · ${esc(fsK3.tagName[t] || 'Training')}<small>${l.length} Übungen · ${l.reduce((a, e) => a + e.s, 0)} Sätze</small></summary>${l.map((e) => `<div class="k3-ec"><div class="k3-er"><span>${esc(e.name)}</span><b>${e.s} ${e.s === 1 ? 'Satz' : 'Sätze'}</b></div><div class="k3-chips">${Object.keys(FS_MUSKEL).filter((m) => k3Fak(e, m)).sort((a, b) => k3Fak(e, b) - k3Fak(e, a)).map((m) => `<button class="k3-chip ${k3Fak(e, m) === 1 ? 'main' : ''}" data-k3m="${m}">${FS_MUSKEL[m]} ${k3Fak(e, m) * 100} %</button>`).join('')}</div></div>`).join('')}</details>`; }).join('') || '<div class="k3-sub" style="margin-top:8px">Noch keine Übungen in den letzten 7 Tagen.</div>';
}
// Muskel-Studio steht seit 04.12.2026 unter Training ganz unten (Nic)
export function muskelStudio(D) {
  fsK3 = fsStudioDaten(D); if (fsK3Tag && !fsK3.tage.includes(fsK3Tag)) fsK3Tag = '';
  return `<section class="card k3-karte" id="k3karte">
    <div class="card-h"><h2>Muskel-Studio</h2><span class="meta">letzte 7 Tage</span></div>
    <div class="k3-tage" id="k3tage"></div>
    <div id="k3platz" class="k3-buehne">
      <div class="k3-hint" id="k3hint">Figur wird geladen …</div>
      <div class="k3-knoepfe"><button id="k3fr" class="on">Vorne</button><button id="k3bk">Hinten</button><button id="k3dr">Drehen</button><button id="k3zm">Zoom</button></div>
    </div>
    <div class="k3-info" id="k3info"></div>
    <div class="k3-tabs" id="k3tabs"><button data-k3t="m">Muskeln</button><button data-k3t="u">Übungen</button></div>
    <div id="k3liste"></div>
    <details class="k3-dd"><summary>So wird gezählt</summary><div class="k3-sub" style="padding:4px 2px 8px">Direkter Satz = 1. Starke Mithilfe = 0,5. Geringe Mithilfe = 0,25. Ein Satz Bankdrücken zählt also 1 für die Brust und je 0,5 für Trizeps und Schulter (nach Pelland et al. 2024: indirekte Sätze wirken etwa halb so stark). Gezählt werden echte Sätze der letzten 7 Tage, übersprungene nicht. Die Farbe richtet sich nach den Gesamtsätzen im Vergleich zum meisttrainierten Muskel; grau = nicht trainiert.</div></details>
    <details class="k3-dd"><summary>Farben</summary><div class="k3-chips" id="k3pal" style="padding:6px 0 8px"></div></details>
    <div class="k3-sub" style="font-size:10px;margin-top:8px;text-align:center">3D-Modell: basiert auf Z-Anatomy (LluisV) / BodyParts3D (DBCLS), CC BY-SA 4.0, verändert.</div>
  </section>`;
}
export function muskelStudioNach(D) { if (D && document.getElementById('k3platz')) { k3Anbinden(); k3Ui(); } }
// Teile der Karte neu füllen (ohne die 3D-Bühne neu zu bauen)
function k3Ui() {
  const q = (id) => document.getElementById(id); if (!q('k3karte')) return;
  q('k3tage').innerHTML = ['', ...fsK3.tage].map((t) => `<button data-k3d="${t}" class="${t === fsK3Tag ? 'on' : ''}">${t ? k3TagKurz(t) : 'Woche'}</button>`).join('');
  q('k3info').innerHTML = k3InfoHtml(); q('k3liste').innerHTML = k3ListeHtml();
  q('k3tabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k3t === fsK3Tab));
  q('k3pal').innerHTML = Object.entries(K3_PAL).map(([n, c]) => `<button class="k3-chip ${n === fsK3Pal ? 'main' : ''}" data-k3p="${n}"><span class="k3-sw" style="background:linear-gradient(90deg,${c})"></span>${n}</button>`).join('');
  koerper3d(q('k3platz'), { farbe: k3Farbe, sel: fsK3Sel, teil: fsK3Teil, mitte: (K3_PAL[fsK3Pal] || K3_PAL.Blutrot)[1], glow: 12,
    tipp: (g, t) => { fsK3Sel = g && FS_MUSKEL[g] ? g : null; fsK3Teil = fsK3Sel ? t : null; k3Ui(); } });
}
function k3Anbinden() {
  const k = document.getElementById('k3karte'); if (!k || k.dataset.an) return; k.dataset.an = '1';
  k.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-k3m],[data-k3d],[data-k3t],[data-k3p]'); if (!b) return;
    if (b.dataset.k3d !== undefined) { fsK3Tag = b.dataset.k3d; }
    else if (b.dataset.k3t) { fsK3Tab = b.dataset.k3t; }
    else if (b.dataset.k3p) { fsK3Pal = b.dataset.k3p; try { localStorage.setItem('ironlog_k3pal', fsK3Pal); } catch (e) {} }
    else { fsK3Sel = b.dataset.k3m || null; fsK3Teil = null; if (b.closest('#k3liste') || b.closest('#k3info')) document.getElementById('k3info').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    k3Ui();
  });
}

export function fortschrittKopf(D) {
  if (fsDetail) return { title: FS_TITEL[fsDetail], sub: 'Fortschritt', right: `<button class="right" data-h="fzurueck" aria-label="Zurück zur Übersicht">‹ Übersicht</button>` };
  const G = fsSchnitt(fsV(D).gewicht);
  return { title: 'Fortschritt', sub: G.length >= 3 ? `${fmt(G[G.length - 1].s, 1)} ${eh()} Schnitt · ${fmt(fsTempo(G, 14), 2)} ${eh()} pro Woche` : 'Gewicht, Training, Essen, Kraft', right: `<button class="right" data-h="fmehr" aria-label="Zurück zu Mehr">‹ Mehr</button>` };
}

let fsWerte = false;
const FS_ORDNUNG = ['gewicht', 'training', 'essen', 'kraft'];
export function fortschritt(D) {
  if (fsDetail) return fsDetailSeite(D);
  const V = fsV(D), hatG = V.gewicht.length >= 3, hatE = V.essen.length > 0, hatT = V.training.length > 0, hatK = fsWahl(D).some((n) => (V.kraft[n] || []).length >= 2);
  const leerK = (titel, text) => `<section class="card"><div class="card-h"><h2>${titel}</h2></div><div class="empty" style="padding:10px 4px">${text}</div></section>`;
  const g = hatG ? fsBereichDaten(D, 'gewicht', 28) : null, E = V.essen.slice(-28), S = D.settings;
  const kcal = E.reduce((a, x) => a + x.kcal, 0) / (E.length || 1), prot = E.reduce((a, x) => a + x.p, 0) / (E.length || 1);
  const kTage = E.filter((x) => Math.abs(x.kcal - S.kcal) <= S.kcal * 0.05).length, pTage = E.filter((x) => x.p >= S.p * 0.95).length;
  const zeile = (l, wert, ziel, ok, tage) => `<div style="margin-top:10px"><div class="between"><span>${l}</span><span><b class="tab">${wert}</b> <span class="muted small">/ ${ziel}</span></span></div>
    <div class="bar" style="margin:4px 0"><i style="width:${Math.min(100, tage / 28 * 100)}%"></i></div><div class="small muted">${tage} von 28 Tagen im Ziel</div></div>`;
  const punkt = (ok) => `<span style="width:10px;height:10px;border-radius:50%;flex:none;background:${ok ? 'var(--ok)' : 'var(--warn)'}"></span>`;
  const tr = hatT ? fsBereichDaten(D, 'training', 28) : null, T = V.training, zielT = D.plan.days.filter((d) => !d.rest_day).length, tMax = Math.max(...T.map((x) => x[0]), zielT);
  const kw = hatG ? fsKwSchnitt(V.gewicht, 0) : null, kv = hatG ? fsKwSchnitt(V.gewicht, 1) : null;
  return `${hatG ? `<section class="card">
    <div class="card-h"><h2>Gewicht</h2><button class="btn ghost small" data-h="fdetail" data-a="gewicht">4 Wochen · Details ${ic('chev', 14)}</button></div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:8px">
      ${fsKachel('Schnitt 7 Tage', g.gross + `<small> ${eh()}</small>`, 'letzte 7 Tage')}
      ${fsKachel('Diese Woche', kw.s === null ? '–' : fmt(kw.s, 1) + `<small> ${eh()}</small>`, `Mo–So · ${kw.n} ${kw.n === 1 ? 'Tag' : 'Tage'}${kv.s === null ? '' : `<br>Vorwoche ${fmt(kv.s, 1)}`}`)}
      ${fsKachel('Tempo', `${g.kacheln[0][1]}<small> ${eh()}/Wo</small>`, `<span class="row" style="gap:6px">${punkt(g.ok)}Ziel ${g.kacheln[1][1]}</span>`)}
    </div>
    ${fsLinie({ id: 'gew', ...g.diagramm, h: 150 })}
  </section>` : leerK('Gewicht', '<b>Noch zu wenig Einträge</b>Ab 3 Tagen mit Gewicht siehst du hier Schnitt, Tempo und Verlauf.')}
  ${hatE ? `<section class="card">
    <div class="card-h"><h2>Kalorien und Protein</h2><button class="btn ghost small" data-h="fdetail" data-a="essen">Ø 4 Wochen · Details ${ic('chev', 14)}</button></div>
    ${zeile('Kalorien', fmt(kcal) + ' kcal', fmt(S.kcal), Math.abs(kcal - S.kcal) <= S.kcal * 0.05, kTage)}
    ${zeile('Protein', fmt(prot) + ' g', S.p + ' g', prot >= S.p * 0.95, pTage)}
  </section>` : leerK('Kalorien und Protein', '<b>Noch nichts gegessen eingetragen</b>Sobald du Essen trackst, siehst du hier deinen Schnitt.')}
  ${essenWocheKarte(D)}
  ${hatT ? `<section class="card">
    <div class="card-h"><h2>Training</h2><button class="btn ghost small" data-h="fdetail" data-a="training">8 Wochen · Details ${ic('chev', 14)}</button></div>
    <div class="grid2" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
      ${fsKachel('Diese Woche', `${T[T.length - 1][0]}<small> von ${zielT}</small>`, 'Einheiten')}
      ${fsKachel('Ø 4 Wochen', `${tr.gross}<small> /Wo</small>`, `<span class="row" style="gap:6px">${punkt(tr.ok)}Ziel ${zielT}</span>`)}
    </div>
    <div style="display:grid;grid-template-columns:repeat(${T.slice(-8).length},1fr);gap:6px;align-items:end;height:64px">
      ${T.slice(-8).map((x, i, A) => `<div title="${fsWoche(A.length - 1 - i)}: ${x[0]} Einheiten" style="height:${x[0] / tMax * 100}%;border-radius:4px 4px 0 0;background:var(--accent);opacity:${i === A.length - 1 ? '.35' : '1'}"></div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(8,1fr);gap:6px;text-align:center;margin-top:4px">${T.slice(-8).map((x, i, A) => `<span class="small muted tab" style="font-size:10px">${fsWoche(A.length - 1 - i).replace('KW ', '')}</span>`).join('')}</div>
  </section>` : leerK('Training', '<b>Noch kein Training</b>Nach deiner ersten Einheit erscheint hier deine Woche.')}
  ${fotoKarte(D)}
  ${hatK ? `<section class="card">
    <div class="card-h"><h2>Kraft</h2><button class="btn ghost small" data-h="fdetail" data-a="kraft">1RM · Details ${ic('chev', 14)}</button></div>
    <div class="list">${fsWahl(D).map((n) => [n, V.kraft[n]]).map(([n, v]) => { const d = v[v.length - 1] - v[v.length - 5]; return `
      <button class="li" data-h="fdetail" data-a="kraft" data-n="${esc(n)}" style="width:100%;text-align:left;background:none;border-left:0;border-right:0;border-bottom:0;cursor:pointer;padding:9px 0">
        <div class="body"><b>${esc(n)}</b></div>
        <span style="width:64px;flex:none">${fsMini(v.slice(-8))}</span>
        <b class="tab" style="width:62px;text-align:right">${fsKw(D, n, v[v.length - 1])}${fsWdh(D, n) ? '<small class="muted"> Wdh</small>' : ''}</b>
        <span class="tab small" style="width:44px;text-align:right;color:${d > 0 ? 'var(--ok)' : 'var(--muted)'}">${fsKw(D, n, d, true)}</span></button>`; }).join('')}</div>
    <div class="between" style="margin-top:6px"><span class="small muted">${eh()} geschätztes 1RM · Körpergewicht in Wdh · Veränderung 4 Wochen</span><button class="btn ghost small" data-h="fwahlauf">Übungen wählen</button></div>
  </section>` : leerK('Kraft', '<b>Noch keine Kraftwerte</b>Nach zwei Trainings je Übung siehst du hier deinen Fortschritt.')}`;
}

function fsDetailSeite(D) {
  const x = fsBereichDaten(D, fsDetail, fsBereich);
  return `<section class="card">
    <div class="row" style="gap:8px"><span style="width:10px;height:10px;border-radius:50%;flex:none;background:${x.ok ? 'var(--ok)' : 'var(--warn)'}"></span><b style="font-size:17px">${x.satz}</b></div>
  </section>
  <section class="card">
    ${x.auswahl ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${x.auswahl.map((n) => `<button class="chip" data-h="fuebung" data-n="${esc(n)}" style="${n === x.uebung ? 'background:var(--accent);color:var(--accent-text);border-color:var(--accent)' : ''}">${esc(n)}</button>`).join('')}<button class="chip" data-h="fwahlauf">+ Übungen</button></div>` : ''}
    <div class="grid2" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">${x.kacheln.map(([l, w, u]) => fsKachel(l, w, u)).join('')}</div>
    ${fsLinie({ id: fsDetail, ...x.diagramm })}
    <div class="seg" style="margin-top:10px">${[[28, '4 Wochen'], [84, '12 Wochen'], [0, 'Alles']].map(([k, l]) => `<button class="${fsBereich === k ? 'on' : ''}" data-h="fbereich" data-k="${k}">${l}</button>`).join('')}</div>
  </section>
  <button class="btn block" data-h="fwerte">${fsWerte ? 'Details ausblenden' : 'Alle Werte anzeigen'}</button>
  ${fsWerte ? `<div class="small muted" style="margin:10px 2px 0">${x.legende}</div>
  ${x.extra ? `<section class="card" style="margin-top:10px">${x.extra}</section>` : ''}
  <section class="card" style="margin-top:10px"><div class="list">${x.werte.slice(0, 40).map(([a, b, c]) => `<div class="li small"><div class="body">${a}</div><span class="muted tab">${c}</span><b class="tab" style="width:96px;text-align:right">${b}</b></div>`).join('')}</div></section>` : ''}`;
}

export function fortschrittAktion(el, D, render, go) {
  const h = el.dataset.h;
  if (h === 'fmehr') { go('mehr'); return; }
  if (h === 'fdetail') { fsDetail = el.dataset.a; if (el.dataset.n) fsUebung = el.dataset.n; fsWerte = false; render(); window.scrollTo(0, 0); }
  if (h === 'fzurueck') { fsDetail = null; render(); window.scrollTo(0, 0); }
  if (h === 'fbereich') { fsBereich = +el.dataset.k; render(); }
  if (h === 'fuebung') { fsUebung = el.dataset.n; render(); }
  if (h === 'fwerte') { fsWerte = !fsWerte; render(); }
  if (h === 'fwahlauf') fsWahlSheet(D);
  if (h === 'fwahl') { const w = fsWahl(D), n = el.dataset.n, neu = w.includes(n) ? w.filter((x) => x !== n) : [...w, n]; if (!neu.length) return; fsWahlSpeichern(neu); fsWahlSheet(D); render(); }
  if (h === 'fwahlgrund') { fsWahlSpeichern(FS_GRUND.filter((n) => D.verlauf.kraft[n])); fsWahlSheet(D); render(); }
  if (h === 'fwahlplan') { fsWahlSpeichern(fsPlanUeb(D).filter((n) => D.verlauf.kraft[n])); fsWahlSheet(D); render(); }
  if (h === 'fwahlfertig') closeSheet();
  if (h.startsWith('fo')) fotoAktion(el, D, render);
}
