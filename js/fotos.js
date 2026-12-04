// Iron Log – Progress-Fotos (Nic 04.12.2026: „Wie alt“, unter Fortschritt).
// Tabelle progress_photos der alten App: je Woche (Montag) und Pose ein Foto, img = großes JPEG, thumb = kleines Vorschaubild.
// Bilder gehen direkt an den Server (nicht über die Warteschlange, zu groß) und liegen nur im Speicher, nie im Gerät (localStorage).
// Namen mit fo/FO_ (Vorschau bündelt alles in einen Bereich).
import { esc, fmt, sheet, closeSheet, toast, zuAnz, eh } from './core.js';
import { serverAnfrage } from './daten.js';

export const FO_POSEN = [['side_chest', 'Side Chest'], ['back_dbl_bi', 'Back Double Biceps'], ['front_dbl_bi', 'Front Double Biceps'], ['most_muscular', 'Most Muscular']];
const FO_ALT = { front: 'Front', side: 'Seite', back: 'Rücken' };
const foPose = (k) => (FO_POSEN.find((x) => x[0] === k) || [k, FO_ALT[k] || k])[1];
const foIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const foMontag = (iso) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return foIso(d); };
const foDatum = (iso) => new Date(iso + 'T00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit' });
const FO_TAG = ['', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const FO_TH = {};   // Vorschaubilder je Foto-Nummer (nur im Speicher)
let foThLaden = false, foVgl = null;

export const foListe = (D) => D.fotos || [];
export const foDieseWoche = (D) => foListe(D).filter((p) => p.week_start === foMontag(foIso(new Date())));
export const foTagHeute = (D) => ((new Date().getDay() + 6) % 7) + 1 === (D.settings.photo_day || 7);

// Karte unter Fortschritt
export function fotoKarte(D) {
  const L = foListe(D), wk = {};
  for (const p of L) (wk[p.week_start] ||= {})[p.pose] = p;
  const wochen = Object.keys(wk).sort().reverse(), cur = wk[foMontag(foIso(new Date()))] || {}, n = Object.keys(cur).filter((k) => FO_POSEN.some((x) => x[0] === k)).length;
  const kachel = (p) => (p ? `<button data-h="fozeig" data-id="${p.id}" aria-label="${esc(foPose(p.pose))} ansehen" style="flex:1;min-width:0;aspect-ratio:3/4;border:0;padding:0;border-radius:8px;overflow:hidden;background:var(--line-soft,#2a2a2a);cursor:pointer">${FO_TH[p.id] ? `<img src="${FO_TH[p.id]}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">` : ''}</button>`
    : '<div style="flex:1;min-width:0;aspect-ratio:3/4;border-radius:8px;background:var(--line-soft,#2a2a2a);display:flex;align-items:center;justify-content:center" class="muted">–</div>');
  return `<section class="card" id="fotoKarte">
    <div class="card-h"><h2>Progress-Fotos</h2><span class="meta">${FO_TAG[D.settings.photo_day || 7]}s · ${n} von ${FO_POSEN.length}</span></div>
    <div class="muted small">Diese Woche. Nüchtern, nach dem Wiegen, gleiches Licht und gleicher Abstand.</div>
    <div class="list" style="margin-top:6px">${FO_POSEN.map(([k, l]) => `<div class="li">
      <div class="body"><b>${l}</b><div class="small" style="color:${cur[k] ? 'var(--ok)' : 'var(--muted)'}">${cur[k] ? '✓ erledigt' : 'offen'}</div></div>
      <label class="btn ${cur[k] ? 'ghost ' : 'primary '}small" style="cursor:pointer">${cur[k] ? 'Neu' : 'Foto'}<input type="file" accept="image/*" data-fo="${k}" hidden></label></div>`).join('')}</div>
    ${wochen.length ? wochen.map((w, i) => { const wt = Object.values(wk[w]).find((p) => p.weight_kg)?.weight_kg;
      return `<div style="margin-top:14px"><div class="between small"><b>Woche ${wochen.length - i}</b><span class="muted">ab ${foDatum(w)}${wt ? ` · ${fmt(zuAnz(+wt), 1)} ${eh()}` : ''}</span></div>
      <div class="row" style="gap:6px;margin-top:6px;align-items:stretch">${FO_POSEN.map(([k]) => kachel(wk[w][k])).join('')}</div></div>`; }).join('')
    : '<div class="empty" style="padding:12px 4px"><b>Noch keine Fotos</b>Mach am Fotos-Tag die vier Posen, dann siehst du hier jede Woche nebeneinander.</div>'}
    ${wochen.length > 1 ? '<button class="btn block" data-h="fovgl" style="margin-top:14px">Wochen vergleichen</button>' : ''}
  </section>`;
}

// Vorschaubilder einer Woche (für den Wochen-Check-in)
export function fotoStreifen(D, woche) {
  const W = foListe(D).filter((p) => p.week_start === woche); if (!W.length) return '';
  return `<div class="row" style="gap:6px;margin-top:12px;align-items:stretch">${FO_POSEN.map(([k]) => { const p = W.find((x) => x.pose === k);
    return `<div style="flex:1;min-width:0;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:var(--line-soft,#2a2a2a)">${p && FO_TH[p.id] ? `<img src="${FO_TH[p.id]}" alt="${esc(foPose(k))}" style="width:100%;height:100%;object-fit:cover;display:block">` : ''}</div>`; }).join('')}</div>`;
}

// nach dem Zeichnen: Vorschaubilder laden, Datei-Auswahl anbinden
export function fotoNach(D, render) {
  document.querySelectorAll('input[data-fo]').forEach((i) => { i.onchange = () => { if (i.files[0]) foHochladen(D, render, i.dataset.fo, i.files[0]); }; });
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
  foVgl ||= { a: W[0], b: W[W.length - 1], pose: FO_POSEN[0][0] };
  if (!W.includes(foVgl.a)) foVgl.a = W[0]; if (!W.includes(foVgl.b)) foVgl.b = W[W.length - 1];
  const wahl = (k) => `<select class="input" data-fov="${k}" style="width:100%">${W.map((w, i) => `<option value="${w}"${w === foVgl[k] ? ' selected' : ''}>Woche ${i + 1} · ${foDatum(w)}</option>`).join('')}</select>`;
  const bild = (w) => { const p = foListe(D).find((x) => x.week_start === w && x.pose === foVgl.pose); return `<div id="fov_${w}" style="flex:1;min-width:0">${p && FO_TH[p.id] ? `<img src="${FO_TH[p.id]}" alt="" style="width:100%;border-radius:8px;display:block">` : '<div class="muted small" style="padding:30px 0;text-align:center">Kein Foto</div>'}</div>`; };
  sheet(`<h2>Wochen vergleichen</h2>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">${FO_POSEN.map(([k, l]) => `<button class="chip" data-fop="${k}" style="${k === foVgl.pose ? 'background:var(--accent);color:var(--on-accent,#fff)' : ''}">${l}</button>`).join('')}</div>
    <div class="row" style="gap:8px;margin-top:10px"><div style="flex:1">${wahl('a')}</div><div style="flex:1">${wahl('b')}</div></div>
    <div class="row" style="gap:8px;margin-top:10px;align-items:flex-start">${bild(foVgl.a)}${foVgl.a === foVgl.b ? '' : bild(foVgl.b)}</div>
    <button class="btn block" data-close style="margin-top:14px">Schließen</button>`);
  document.querySelectorAll('[data-fop]').forEach((b) => { b.onclick = () => { foVgl.pose = b.dataset.fop; foVergleich(D); }; });
  document.querySelectorAll('[data-fov]').forEach((s) => { s.onchange = () => { foVgl[s.dataset.fov] = s.value; foVergleich(D); }; });
  const wochen = [...new Set([foVgl.a, foVgl.b])];
  serverAnfrage('GET', `progress_photos?select=week_start,img&pose=eq.${foVgl.pose}&week_start=in.(${wochen.join(',')})`).then((r) => {
    for (const x of r || []) { const el = document.getElementById(`fov_${x.week_start}`); if (el && x.img) el.innerHTML = `<img src="${x.img}" alt="" style="width:100%;border-radius:8px;display:block">`; }
  }).catch(() => {});
}

export function fotoAktion(el, D, render) {
  const h = el.dataset.h;
  if (h === 'fozeig') foZeigen(D, render, +el.dataset.id);
  if (h === 'fovgl') foVergleich(D);
}
