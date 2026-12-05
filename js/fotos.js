// Iron Log – Progress-Fotos (Nic 04.12.2026: „Wie alt“, unter Fortschritt).
// Tabelle progress_photos der alten App: je Woche (Montag) und Pose ein Foto, img = großes JPEG, thumb = kleines Vorschaubild.
// Bilder gehen direkt an den Server (nicht über die Warteschlange, zu groß) und liegen nur im Speicher, nie im Gerät (localStorage).
// Namen mit fo/FO_ (Vorschau bündelt alles in einen Bereich).
import { esc, fmt, sheet, closeSheet, toast, zuAnz, eh } from './core.js';
import { serverAnfrage } from './daten.js';

// Posen frei benannt, beliebig viele (Nic 04.12.2026). Gespeichert als Liste in settings.app.posen;
// ohne eigene Liste gelten die Posen, die schon Fotos haben. Der Name ist zugleich der Schlüssel in der Tabelle.
const FO_ALT = { side_chest: 'Side Chest', back_dbl_bi: 'Back Double Biceps', front_dbl_bi: 'Front Double Biceps', most_muscular: 'Most Muscular', front: 'Front', side: 'Seite', back: 'Rücken' };
const foPose = (k) => FO_ALT[k] || k;
export const foPosen = (D) => { const L = [...(D.posen || [])]; for (const p of D.fotos || []) if (p.pose && !L.includes(p.pose)) L.push(p.pose); return L; };
const foIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const foMontag = (iso) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return foIso(d); };
const foDatum = (iso) => new Date(iso + 'T00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit' });
const FO_TAG = ['', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const FO_TH = {};   // Vorschaubilder je Foto-Nummer (nur im Speicher)
let foThLaden = false, foVgl = null;

export const foListe = (D) => D.fotos || [];
export const foDieseWoche = (D) => foListe(D).filter((p) => p.week_start === foMontag(foIso(new Date())));
export const foTagHeute = (D) => !(D.start && D.start.fotos === false) && ((new Date().getDay() + 6) % 7) + 1 === (D.settings.photo_day || 7);

// Karte unter Fortschritt
export function fotoKarte(D) {
  const L = foListe(D), wk = {}, P = foPosen(D);
  for (const p of L) (wk[p.week_start] ||= {})[p.pose] = p;
  const wochen = Object.keys(wk).sort().reverse(), cur = wk[foMontag(foIso(new Date()))] || {}, n = P.filter((k) => cur[k]).length;
  const kachel = (p, k) => `<div style="min-width:0">${p ? `<button data-h="fozeig" data-id="${p.id}" aria-label="${esc(foPose(k))} ansehen" style="width:100%;aspect-ratio:3/4;border:0;padding:0;border-radius:8px;overflow:hidden;background:var(--line-soft,#2a2a2a);cursor:pointer;display:block">${FO_TH[p.id] ? `<img src="${FO_TH[p.id]}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">` : ''}</button>`
    : '<div style="width:100%;aspect-ratio:3/4;border-radius:8px;background:var(--line-soft,#2a2a2a);display:flex;align-items:center;justify-content:center" class="muted">–</div>'}
    <div class="small muted" style="margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(foPose(k))}</div></div>`;
  return `<section class="card" id="fotoKarte">
    <div class="card-h"><h2>Progress-Fotos</h2><span class="meta">${FO_TAG[D.settings.photo_day || 7]}s${P.length ? ` · ${n} von ${P.length}` : ''}</span></div>
    <div class="muted small">Nüchtern, nach dem Wiegen, gleiches Licht und gleicher Abstand.</div>
    ${P.length ? `<div class="list" style="margin-top:6px">${P.map((k) => `<div class="li">
      <div class="body"><b>${esc(foPose(k))}</b><div class="small" style="color:${cur[k] ? 'var(--ok)' : 'var(--muted)'}">${cur[k] ? 'diese Woche erledigt' : 'offen'}</div></div>
      ${L.some((p) => p.pose === k) ? '' : `<button class="btn ghost small" data-h="foposeweg" data-pose="${esc(k)}" aria-label="${esc(foPose(k))} entfernen">Entfernen</button>`}
      <label class="btn ${cur[k] ? 'ghost ' : 'primary '}small" style="cursor:pointer">${cur[k] ? 'Neu' : 'Foto'}<input type="file" accept="image/*" data-fo="${esc(k)}" hidden></label></div>`).join('')}</div>` : ''}
    <div class="row" style="gap:8px;margin-top:10px;align-items:center">
      <input id="foNeu" class="input" placeholder="Neue Pose, z. B. Front entspannt" maxlength="40" autocomplete="off" style="flex:1;min-width:0">
      <button class="btn small" data-h="foposeneu">Hinzufügen</button></div>
    ${wochen.length ? wochen.map((w, i) => { const wt = Object.values(wk[w]).find((p) => p.weight_kg)?.weight_kg;
      return `<div style="margin-top:14px"><div class="between small"><b>Woche ${wochen.length - i}</b><span class="muted">ab ${foDatum(w)}${wt ? ` · ${fmt(zuAnz(+wt), 1)} ${eh()}` : ''}</span></div>
      <div style="display:grid;grid-template-columns:repeat(${Math.min(4, Math.max(3, P.length))},1fr);gap:6px;margin-top:6px">${P.map((k) => kachel(wk[w][k], k)).join('')}</div></div>`; }).join('')
    : `<div class="empty" style="padding:12px 4px"><b>Noch keine Fotos</b>${P.length ? 'Tippe bei einer Pose auf „Foto“.' : 'Gib oben den Namen einer Pose ein und füge sie hinzu. So viele du willst.'}</div>`}
    ${wochen.length > 1 ? '<button class="btn block" data-h="fovgl" style="margin-top:14px">Wochen vergleichen</button>' : ''}
  </section>`;
}

// Vorschaubilder einer Woche (für den Wochen-Check-in)
export function fotoStreifen(D, woche) {
  const W = foListe(D).filter((p) => p.week_start === woche); if (!W.length) return '';
  return `<div class="row" style="gap:6px;margin-top:12px;align-items:stretch">${foPosen(D).filter((k) => W.some((x) => x.pose === k)).map((k) => { const p = W.find((x) => x.pose === k);
    return `<div style="flex:1;min-width:0;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:var(--line-soft,#2a2a2a)">${p && FO_TH[p.id] ? `<img src="${FO_TH[p.id]}" alt="${esc(foPose(k))}" style="width:100%;height:100%;object-fit:cover;display:block">` : ''}</div>`; }).join('')}</div>`;
}

// nach dem Zeichnen: Vorschaubilder laden, Datei-Auswahl anbinden
export function fotoNach(D, render) {
  document.querySelectorAll('input[data-fo]').forEach((i) => { i.onchange = () => { if (i.files[0]) foHochladen(D, render, i.dataset.fo, i.files[0]); }; });
  const neu = document.getElementById('foNeu'); if (neu) neu.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); foPoseNeu(D, render); } };
  const fehlt = foListe(D).some((p) => !(p.id in FO_TH));
  if (!fehlt || foThLaden || window.IRONLOG_DEMO) return;
  foThLaden = true;
  serverAnfrage('GET', 'progress_photos?select=id,thumb&order=id.desc&limit=300')
    .then((r) => { for (const x of r || []) FO_TH[x.id] = x.thumb; for (const p of foListe(D)) if (!(p.id in FO_TH)) FO_TH[p.id] = ''; render(); })
    .catch(() => {}).finally(() => { foThLaden = false; });
}

// Bild verkleinern (längste Seite max px), als JPEG-Daten-URL
async function foKlein(datei, max, q) {
  const bmp = await createImageBitmap(datei), f = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}

async function foHochladen(D, render, pose, datei) {
  if (window.IRONLOG_DEMO) return toast('In der Vorschau werden keine Fotos gespeichert');
  toast(`${foPose(pose)} wird hochgeladen …`);
  try {
    const [img, thumb] = await Promise.all([foKlein(datei, 1400, 0.8), foKlein(datei, 260, 0.7)]);
    const heute = foIso(new Date()), kg = D.weight.today || D.weight.last || null;
    const r = await serverAnfrage('POST', 'progress_photos?on_conflict=device_key,week_start,pose',
      { day: heute, week_start: foMontag(heute), pose, weight_kg: kg, thumb, img }, { prefer: 'resolution=merge-duplicates,return=representation' });
    const neu = Array.isArray(r) ? r[0] : r;
    D.fotos = [...foListe(D).filter((p) => !(p.week_start === neu.week_start && p.pose === neu.pose)), { id: neu.id, day: neu.day, week_start: neu.week_start, pose: neu.pose, weight_kg: neu.weight_kg }];
    FO_TH[neu.id] = thumb; render();
    toast(`${foPose(pose)} gespeichert`);
  } catch (e) {
    toast(e.abgemeldet ? 'Bitte neu anmelden' : 'Keine Verbindung: Foto nicht gespeichert');
  }
}

const foGross = (src) => (src ? `<img src="${src}" alt="" style="width:100%;border-radius:10px;display:block">` : '<div class="muted small" style="padding:30px 0;text-align:center">Kein Foto</div>');

function foZeigen(D, render, id, loeschen) {
  const p = foListe(D).find((x) => x.id === id); if (!p) return;
  const titel = `<h2>${esc(foPose(p.pose))}</h2><div class="muted small">${foDatum(p.day || p.week_start)}${p.weight_kg ? ` · ${fmt(zuAnz(+p.weight_kg), 1)} ${eh()}` : ''}</div>`;
  if (loeschen) {
    sheet(`<h2>Foto löschen?</h2><div class="muted small">${esc(foPose(p.pose))}, Woche ab ${foDatum(p.week_start)}. Das Foto wird endgültig vom Server gelöscht.</div>
      <div class="btns" style="margin-top:14px"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="foWeg">Löschen</button></div>`);
    document.getElementById('foWeg').onclick = async () => {
      try { await serverAnfrage('DELETE', `progress_photos?id=eq.${id}`, undefined, { prefer: 'return=minimal' }); D.fotos = foListe(D).filter((x) => x.id !== id); delete FO_TH[id]; closeSheet(); render(); toast('Foto gelöscht'); }
      catch (e) { toast('Keine Verbindung: nicht gelöscht'); }
    };
    return;
  }
  sheet(`${titel}<div id="foBild" style="margin-top:12px">${FO_TH[id] ? `<img src="${FO_TH[id]}" alt="" style="width:100%;border-radius:10px;filter:blur(4px)">` : '<div class="muted small">Lädt …</div>'}</div>
    <div class="btns" style="margin-top:14px"><button class="btn" id="foLoe">Löschen</button><button class="btn primary" data-close>Schließen</button></div>`);
  document.getElementById('foLoe').onclick = () => foZeigen(D, render, id, true);
  serverAnfrage('GET', `progress_photos?select=img&id=eq.${id}`).then((r) => { const el = document.getElementById('foBild'); if (el) el.innerHTML = foGross(r && r[0] && r[0].img); })
    .catch(() => { const el = document.getElementById('foBild'); if (el) el.insertAdjacentHTML('beforeend', '<div class="muted small">Keine Verbindung: nur Vorschau</div>'); });
}

// zwei Wochen nebeneinander (gleiche Pose)
function foVergleich(D) {
  const W = [...new Set(foListe(D).map((p) => p.week_start))].sort();
  const P = foPosen(D).filter((k) => foListe(D).some((x) => x.pose === k));
  foVgl ||= { a: W[0], b: W[W.length - 1], pose: P[0] };
  if (!P.includes(foVgl.pose)) foVgl.pose = P[0];
  if (!W.includes(foVgl.a)) foVgl.a = W[0]; if (!W.includes(foVgl.b)) foVgl.b = W[W.length - 1];
  const wahl = (k) => `<select class="input" data-fov="${k}" style="width:100%">${W.map((w, i) => `<option value="${w}"${w === foVgl[k] ? ' selected' : ''}>Woche ${i + 1} · ${foDatum(w)}</option>`).join('')}</select>`;
  const bild = (w) => { const p = foListe(D).find((x) => x.week_start === w && x.pose === foVgl.pose); return `<div id="fov_${w}" style="flex:1;min-width:0">${p && FO_TH[p.id] ? `<img src="${FO_TH[p.id]}" alt="" style="width:100%;border-radius:8px;display:block">` : '<div class="muted small" style="padding:30px 0;text-align:center">Kein Foto</div>'}</div>`; };
  sheet(`<h2>Wochen vergleichen</h2>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">${P.map((k) => `<button class="chip" data-fop="${esc(k)}" style="${k === foVgl.pose ? 'background:var(--accent);color:var(--on-accent,#fff)' : ''}">${esc(foPose(k))}</button>`).join('')}</div>
    <div class="row" style="gap:8px;margin-top:10px"><div style="flex:1">${wahl('a')}</div><div style="flex:1">${wahl('b')}</div></div>
    <div class="row" style="gap:8px;margin-top:10px;align-items:flex-start">${bild(foVgl.a)}${foVgl.a === foVgl.b ? '' : bild(foVgl.b)}</div>
    <button class="btn block" data-close style="margin-top:14px">Schließen</button>`);
  document.querySelectorAll('[data-fop]').forEach((b) => { b.onclick = () => { foVgl.pose = b.dataset.fop; foVergleich(D); }; });
  document.querySelectorAll('[data-fov]').forEach((s) => { s.onchange = () => { foVgl[s.dataset.fov] = s.value; foVergleich(D); }; });
  const wochen = [...new Set([foVgl.a, foVgl.b])];
  serverAnfrage('GET', `progress_photos?select=week_start,img&pose=eq.${encodeURIComponent(foVgl.pose)}&week_start=in.(${wochen.join(',')})`).then((r) => {
    for (const x of r || []) { const el = document.getElementById(`fov_${x.week_start}`); if (el && x.img) el.innerHTML = `<img src="${x.img}" alt="" style="width:100%;border-radius:8px;display:block">`; }
  }).catch(() => {});
}

export function fotoAktion(el, D, render) {
  const h = el.dataset.h;
  if (h === 'fozeig') foZeigen(D, render, +el.dataset.id);
  if (h === 'fovgl') foVergleich(D);
  if (h === 'foposeneu') foPoseNeu(D, render);
  if (h === 'foposeweg') { const k = el.dataset.pose, alt = [...foPosen(D)]; D.posen = alt.filter((x) => x !== k); render(); toast(`${foPose(k)} entfernt`, () => { D.posen = alt; }, render); }
}

function foPoseNeu(D, render) {
  const i = document.getElementById('foNeu'), name = (i && i.value || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!name) { toast('Bitte einen Namen für die Pose eingeben'); if (i) i.focus(); return; }
  const P = foPosen(D);
  if (P.some((k) => foPose(k).toLowerCase() === name.toLowerCase())) { toast('Diese Pose gibt es schon'); return; }
  D.posen = [...P, name]; render(); toast(`${name} hinzugefügt`);
}
