// Iron Log – Übungsbibliothek (unter Mehr): 753 Übungen durchsuchen, filtern nach Muskel und Gerät,
// Details mit Muskelkarte (eigener 3D-Körper, vorne + hinten) und „Zum Plan hinzufügen“. Keine Übungsbilder (Nic 03.12.2026).
import { esc, ic, sheet, closeSheet, toast, eh, vonAnz } from '../core.js';
import { MUSKELN } from './plan.js';
import { UEB, MUSKELWORT } from '../data/uebungen.js';
import { KARTE } from '../data/karte.js';
import { euListe, euSheet } from '../eigene.js';

const B_PROZ = { 4: 100, 3: 75, 2: 50, 1: 25 }, B_WERT = { 4: 1, 3: 0.75, 2: 0.5, 1: 0.25 };
const B_TON = { 4: [184, 40, 32], 3: [214, 84, 72], 2: [234, 138, 126], 1: [245, 196, 189] };
const bNorm = (t) => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '');
const bWorte = (t) => ' ' + t.split(/[^A-Za-zÄÖÜäöüß0-9]+/).map(bNorm).join(' ') + ' ';
let bListe = null, bEigen = [], bSig = '';   // aufbereitet beim ersten Öffnen; eigene Übungen (Nic 04.12.2026) hängen hinten dran
const B_STUFE = { 1: 4, 0.75: 3, 0.5: 2, 0.25: 1 };
const bEintrag = ([name, en, geraet, art, typ, std, mus, such], i, eigen) => {
  const alle = [name, en, geraet, ...such.split('|')];
  return { i, name, en, geraet, art, typ, std, eigen, mus: Object.fromEntries(mus.split(',').filter(Boolean).map((x) => { const [k, a] = x.split(':'); return [k, +a]; })),
    t: alle.map(bNorm).join('|'), w: bWorte(alle.join(' ')), nw: bWorte(name + ' ' + en), n: bNorm(name), e: bNorm(en) };
};
const bDaten = () => {
  const sig = JSON.stringify(bEigen);
  if (bListe && sig === bSig) return bListe;
  bSig = sig;
  bListe = [...UEB.map((u, i) => bEintrag(u, i, false)), ...bEigen.map((u, k) => bEintrag([u.name, '', u.geraet || 'Sonstiges', 'Kraft', '', 1,
    Object.entries(u.mus || {}).map(([m, a]) => `${m}:${B_STUFE[a] || 1}`).join(','), 'eigene|eigen'], 100000 + k, true))];
  return bListe;
};
const bNr = (i) => bDaten().find((e) => e.i === +i);
// Suche wie in der geprüften Liste: kurze Wörter ganz, sonst Wortanfang; Mehrzahl; lange Wörter auch mittendrin
const bWort = (txt, w) => (w.length <= 3 ? txt.includes(' ' + w + ' ') : txt.includes(' ' + w));
const bVar = (w) => (w.length > 4 && w.endsWith('s') ? [w, w.slice(0, -1)] : [w]);
const bTrifft = (e, w) => bVar(w).some((v) => bWort(e.w, v) || (v.length >= 6 && e.t.includes(v)));
const bRang = (e, q) => { const g = q.join(''); if (g.length > 3 && (e.n.startsWith(g) || e.e.startsWith(g))) return 0; return q.every((w) => bVar(w).some((v) => bWort(e.nw, v))) ? 1 : 2; };

const BZ = { q: '', mu: '', ge: '', n: 40 };
function bSuche() {
  const q = BZ.q.toLowerCase().split(/\s+/).map(bNorm).filter(Boolean);
  const x = bDaten().filter((e) => q.every((w) => bTrifft(e, w)) && (!BZ.mu || e.mus[BZ.mu]) && (!BZ.ge || e.geraet === BZ.ge));
  if (q.length) {
    const mw = Object.entries(MUSKELWORT).filter(([, ws]) => q.some((w) => ws.some((v) => bNorm(v) === w))).map(([k]) => k);
    const ant = (e) => Math.max(0, ...mw.map((k) => e.mus[k] || 0)), kraft = (e) => (/Kraft|Powerlifting/.test(e.art) ? 0 : 1);
    x.sort((a, b) => (b.std - a.std) || bRang(a, q) - bRang(b, q) || ant(b) - ant(a) || kraft(a) - kraft(b) || a.name.length - b.name.length);
  } else x.sort((a, b) => (b.std - a.std) || (BZ.mu ? b.mus[BZ.mu] - a.mus[BZ.mu] : 0) || a.name.localeCompare(b.name, 'de'));
  return x;
}
// Treffer für die Auswahl im Plan (Nic 04.12.2026: Plan komplett selbst bauen)
export function bibTreffer(D, q, n = 30) {
  if (D) bEigen = euListe(D);
  const alt = { ...BZ }; Object.assign(BZ, { q, mu: '', ge: '' }); const x = bSuche(); Object.assign(BZ, alt);
  return x.slice(0, n).map((e) => ({ name: e.name, geraet: e.geraet, eigen: e.eigen, mus: Object.fromEntries(Object.entries(e.mus).map(([k, a]) => [k, B_WERT[a]])), txt: bMusTxt(e) }));
}
const bMusTxt = (e) => Object.entries(e.mus).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, a]) => `${MUSKELN[k] || k}${a < 4 ? ` ${B_PROZ[a]} %` : ''}`).join(' · ');
function bListeHtml() {
  const x = bSuche();
  return `<div class="small muted" style="margin:0 2px 6px">${x.length} von ${bDaten().length} Übungen${BZ.q || BZ.mu || BZ.ge ? '' : ' · Standardübungen zuerst'}</div>
  <section class="card" style="padding-top:6px;padding-bottom:6px">${x.length ? `<div class="list">${x.slice(0, BZ.n).map((e) => `
    <button class="li pick" data-h="bueb" data-i="${e.i}"><div class="body"><b>${esc(e.name)}</b>${e.eigen ? ' <span class="tag small" style="color:var(--accent)">Eigene</span>' : e.std ? ' <span class="tag small muted">Standard</span>' : ''}<div class="muted">${esc(e.geraet)} · ${bMusTxt(e)}</div></div><span class="muted">${ic('chev', 16)}</span></button>`).join('')}</div>`
    : '<div class="empty"><b>Nichts gefunden</b>Anderes Wort oder Filter zurücksetzen.</div>'}</section>
  ${x.length > BZ.n ? `<button class="btn block" data-h="bmehr">Weitere ${Math.min(40, x.length - BZ.n)} anzeigen</button>` : ''}`;
}

export function bibliothek(D) {
  if (D) bEigen = euListe(D);
  const ger = [...new Set(bDaten().map((e) => e.geraet))].sort((a, b) => a.localeCompare(b, 'de'));
  const sel = (id, leer, opts, wert) => `<select id="${id}" class="input" style="flex:1">${[['', leer], ...opts].map(([k, l]) => `<option value="${esc(k)}"${k === wert ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<button class="btn block" data-h="bneu" style="margin-bottom:10px">+ Eigene Übung erstellen</button>
  <section class="card">
    <input id="b_q" class="input" type="search" placeholder="Suchen: z. B. Bankdrücken, RDL, Bizeps, Kabel …" value="${esc(BZ.q)}" autocomplete="off">
    <div class="row" style="gap:8px;margin-top:8px">${sel('b_mu', 'Alle Muskeln', Object.entries(MUSKELN), BZ.mu)}${sel('b_ge', 'Alle Geräte', ger.map((g) => [g, g]), BZ.ge)}</div>
  </section>
  <div id="bErg">${bListeHtml()}</div>`;
}
export function bibliothekNach() {
  const neu = () => { BZ.n = 40; document.getElementById('bErg').innerHTML = bListeHtml(); };
  const q = document.getElementById('b_q'); if (!q) return;
  q.oninput = () => { BZ.q = q.value; neu(); };
  document.getElementById('b_mu').onchange = (ev) => { BZ.mu = ev.target.value; neu(); };
  document.getElementById('b_ge').onchange = (ev) => { BZ.ge = ev.target.value; neu(); };
}

// Muskelkarte: Schattenbild + Kennung je Pixel (Lauflängen) → gefärbt nach Anteil
const bKennung = {};
const bDekod = (v) => bKennung[v] || (bKennung[v] = (() => { const a = new Uint8Array(KARTE.w * KARTE.h); let p = 0; for (const r of KARTE[v].rle.split(';')) { const [g, n] = r.split(',').map(Number); a.fill(g, p, p + n); p += n; } return a; })());
function bKarteMalen(cv, mus) {
  const { w, h, namen } = KARTE, ctx = cv.getContext('2d'); let fertig = 0;
  ['vorn', 'hinten'].forEach((v, s) => {
    const img = new Image();
    img.onload = () => {
      const t = document.createElement('canvas'); t.width = w; t.height = h; const c = t.getContext('2d'); c.drawImage(img, 0, 0);
      const d = c.getImageData(0, 0, w, h), px = d.data, id = bDekod(v);
      // Anteil je Pixel (0 = nicht gefärbt), dann weiche Kanten: Mittel über 3×3 Nachbarn
      const st = new Uint8Array(w * h); for (let i = 0; i < id.length; i++) { const g = id[i]; if (g) st[i] = mus[namen[g - 1]] || 0; }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (!px[i * 4 + 3]) continue;
        let n = 0, r = 0, gg = 0, bb = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= h || xx >= w) continue; const a = st[yy * w + xx]; if (a) { const t = B_TON[a]; n++; r += t[0]; gg += t[1]; bb += t[2]; } }
        if (!n) continue;
        const m = n / 9, hell = Math.pow((px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 3 / 205, 1.8);   // stärkere Schatten: Muskelform bleibt sichtbar
        px[i * 4] = px[i * 4] * (1 - m) + Math.min(255, r / n * hell) * m; px[i * 4 + 1] = px[i * 4 + 1] * (1 - m) + Math.min(255, gg / n * hell) * m; px[i * 4 + 2] = px[i * 4 + 2] * (1 - m) + Math.min(255, bb / n * hell) * m;
      }
      ctx.putImageData(d, s * w, 0); fertig++;
    };
    img.src = KARTE[v].basis;
  });
}

function bDetail(D, e) {
  const tage = D.plan.days.filter((d) => !d.rest_day);
  sheet(`<h2>${esc(e.name)}</h2><div class="muted small">${e.eigen ? 'Eigene Übung' : esc(e.en)} · ${esc(e.geraet)}${e.typ ? ' · ' + esc(e.typ) : ''}${e.art && e.art !== 'Kraft' ? ' · ' + esc(e.art) : ''}</div>
    <div style="display:flex;justify-content:center;margin:10px 0 4px"><canvas id="bKarte" width="${KARTE.w * 2}" height="${KARTE.h}" style="width:100%;max-width:340px;height:auto" aria-label="Muskelkarte vorne und hinten"></canvas></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;justify-content:center">${Object.entries(e.mus).sort((a, b) => b[1] - a[1]).map(([k, a]) => `<span class="chip" style="cursor:default;background:rgb(${B_TON[a].join(',')});border-color:transparent;color:${a >= 3 ? '#fff' : '#14181c'}">${MUSKELN[k] || k} ${B_PROZ[a]} %</span>`).join('')}</div>
    <h3>Zum Plan hinzufügen</h3><div class="muted small" style="margin-bottom:6px">${esc(D.plan.name)} · startet mit 3 × 8–12</div>
    <div class="list">${tage.map((d) => { const drin = d.ex.some((x) => x.name === e.name); return `<button class="li pick" data-h="bplan" data-i="${e.i}" data-no="${d.no}" ${drin ? 'disabled style="opacity:.5"' : ''}><div class="body"><b>Tag ${d.no}: ${esc(d.name)}</b><div class="muted">${drin ? 'schon im Tag' : `${d.ex.length} Übungen`}</div></div>${drin ? '' : ic('plus', 18)}</button>`; }).join('')}</div>
    ${e.eigen ? `<button class="btn block" style="margin-top:12px" data-h="beigen" data-i="${e.i}">Bearbeiten</button>` : ''}
    <button class="btn block" style="margin-top:12px" data-close>Schließen</button>`);
  bKarteMalen(document.getElementById('bKarte'), e.mus);
}

export function bibliothekAktion(el, D, render) {
  const h = el.dataset.h;
  if (h === 'bmehr') { BZ.n += 40; document.getElementById('bErg').innerHTML = bListeHtml(); }
  if (h === 'bueb') bDetail(D, bNr(el.dataset.i));
  if (h === 'bneu') euSheet(D, () => { bEigen = euListe(D); render(); });
  if (h === 'beigen') { const e = bNr(el.dataset.i); euSheet(D, () => { bEigen = euListe(D); render(); }, { alt: euListe(D).find((u) => u.name === e.name) }); }
  if (h === 'bplan') {
    const e = bNr(el.dataset.i), d = D.plan.days.find((x) => x.no === +el.dataset.no);
    const neu = { name: e.name, mus: Object.fromEntries(Object.entries(e.mus).map(([k, a]) => [k, B_WERT[a]])), sets: 3, lo: 8, hi: 12, inc: eh() === 'lb' ? Math.round(vonAnz(5) * 1000) / 1000 : 2.5, rest: 120, last: null };
    d.ex.push(neu); closeSheet(); render();
    toast(`${e.name} → Tag ${d.no}`, () => { d.ex.splice(d.ex.indexOf(neu), 1); }, render);
  }
}
