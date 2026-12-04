// Iron Log – Wochen-Check-in (Nic 04.12.2026: „nur für mich“, Zahlen + Note + Wunsch).
// Tabelle checkins der alten App. Sichtbar nur für Konten, die schon Check-ins haben (Nics Konto), sonst nirgends.
// summary nutzt die Schlüssel der alten App (weight, sessions, kcal, protein, water), damit alte und neue Einträge gleich lesbar sind.
// Speichern geht direkt an den Server. Namen mit wc/WC_ (Vorschau bündelt alles).
import { esc, fmt, toast, zuAnz, eh } from './core.js';
import { serverAnfrage } from './daten.js';
import { foMontag, fotoStreifen } from './fotos.js';

const wcIso = (v) => { const d = new Date(); d.setDate(d.getDate() - v); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const wcDatum = (iso) => new Date(iso + 'T00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
const wcSchnitt = (L) => (L.length ? L.reduce((a, x) => a + x, 0) / L.length : null);
let wcForm = { note: null, wunsch: '' }, wcNochmal = false;

export const wcSichtbar = (D) => (D.wochenChecks || []).length > 0;
export const wcDieseWoche = (D) => (D.wochenChecks || []).find((c) => c.day >= foMontag(wcIso(0)));
export const wcTagHeute = (D) => ((new Date().getDay() + 6) % 7) + 1 === (D.settings.checkin_day || 5);

// Zahlen der letzten 7 Tage (vor heute) gegen die 7 davor
function wcZahlen(D) {
  const V = D.verlauf, a = wcIso(7), b = wcIso(14), h = wcIso(0);
  const gw = (von, bis) => wcSchnitt(V.gewicht.filter((x) => x.d >= von && x.d < bis).map((x) => x.kg));
  const E = V.essen.filter((x) => x.d >= a && x.d < h), T = V.training || [];
  const wasser = [...Array(7)].map((_, i) => ((D.nachtrag || {})[wcIso(i + 1)] || {}).wasser).filter((x) => x != null);
  return { weight: gw(a, h), weight_prev: gw(b, a), sessions: T.length ? T[T.length - 1][0] : 0, sessions_prev: T.length > 1 ? T[T.length - 2][0] : 0,
    kcal: wcSchnitt(E.map((x) => x.kcal)), protein: wcSchnitt(E.map((x) => x.p)), water: wcSchnitt(wasser), tage_essen: E.length };
}

const wcRund = (z) => Object.fromEntries(Object.entries(z).map(([k, v]) => [k, v == null ? null : Math.round(v * 10) / 10]));

function wcTabelle(D, z) {
  const S = D.settings, zeile = (l, w, u) => `<div class="li small"><div class="body">${l}</div><b class="tab">${w}</b>${u ? `<span class="muted tab" style="width:92px;text-align:right">${u}</span>` : ''}</div>`;
  const diff = z.weight != null && z.weight_prev != null ? z.weight - z.weight_prev : null;
  return `<div class="list">
    ${zeile('Gewicht Ø', z.weight == null ? '–' : `${fmt(zuAnz(z.weight), 1)} ${eh()}`, z.weight_prev == null ? '' : `Vorw. ${fmt(zuAnz(z.weight_prev), 1)}${diff == null ? '' : ` (${diff >= 0 ? '+' : ''}${fmt(zuAnz(diff), 1)})`}`)}
    ${zeile('Training', `${z.sessions ?? '–'} Einheiten`, z.sessions_prev == null ? '' : `Vorw. ${z.sessions_prev}`)}
    ${zeile('Kalorien Ø', z.kcal == null ? '–' : `${fmt(z.kcal)} kcal`, `Ziel ${fmt(S.kcal)}`)}
    ${zeile('Protein Ø', z.protein == null ? '–' : `${fmt(z.protein)} g`, `Ziel ${fmt(S.p)}`)}
    ${zeile('Wasser Ø', z.water == null ? '–' : `${fmt(z.water / 1000, 1)} l`, `Ziel ${fmt(S.water_goal_ml / 1000, 1)}`)}
  </div>`;
}

// Seite unter Mehr
export function wochencheck(D) {
  const z = wcZahlen(D), fertig = wcDieseWoche(D), alle = D.wochenChecks || [];
  const noten = [1, 2, 3, 4, 5].map((n) => `<button class="btn${wcForm.note === n ? ' primary' : ''}" data-h="wcnote" data-n="${n}" style="flex:1;padding:12px 0">${n}</button>`).join('');
  const formular = `<section class="card">
      <div class="card-h"><h2>Wie läuft es insgesamt?</h2></div>
      <div class="row" style="gap:6px">${noten}</div>
      <div class="field" style="margin-top:14px"><label for="wcWunsch">Was soll nächste Woche anders sein?</label>
      <textarea id="wcWunsch" class="input" rows="3" placeholder="Essen, Mengen, Gerichte, Training, Plan">${esc(wcForm.wunsch)}</textarea></div>
      <button class="btn primary block" data-h="wcspeichern" style="margin-top:12px"${wcForm.note ? '' : ' disabled'}>Check-in speichern</button>
    </section>`;
  return `<section class="card">
    <div class="card-h"><h2>Diese Woche</h2><span class="meta">letzte 7 Tage</span></div>
    ${wcTabelle(D, z)}
    ${fotoStreifen(D, foMontag(wcIso(0)))}
  </section>
  ${fertig && !wcNochmal ? `<section class="card"><div class="card-h"><h2>Erledigt</h2><span class="meta">${wcDatum(fertig.day)}</span></div>
    <div class="small">Note <b>${(fertig.ratings || {}).overall ?? '–'}</b>${fertig.wants ? ` · ${esc(fertig.wants)}` : ''}</div>
    <button class="btn block" data-h="wcnochmal" style="margin-top:12px">Noch einmal ausfüllen</button></section>` : formular}
  ${alle.length ? `<section class="card"><div class="card-h"><h2>Frühere Check-ins</h2><span class="meta">${alle.length}</span></div>
    <div class="list">${alle.map((c) => { const s = c.summary || {}; return `<div class="li small" style="align-items:flex-start"><div class="body">
      <b>${wcDatum(c.day)} · Note ${(c.ratings || {}).overall ?? '–'}</b>
      <div class="muted">${[s.weight != null ? `${fmt(zuAnz(s.weight), 1)} ${eh()}` : '', s.sessions != null ? `${s.sessions} Einheiten` : '', s.kcal != null ? `${fmt(s.kcal)} kcal` : '', s.protein != null ? `${fmt(s.protein)} g Protein` : '', s.water != null ? `${fmt(s.water / 1000, 1)} l Wasser` : ''].filter(Boolean).join(' · ')}</div>
      ${c.wants ? `<div style="margin-top:4px">${esc(c.wants)}</div>` : ''}</div></div>`; }).join('')}</div></section>` : ''}`;
}

export function wochencheckNach() {
  const t = document.getElementById('wcWunsch'); if (t) t.oninput = () => { wcForm.wunsch = t.value; };
}

export async function wochencheckAktion(el, D, render) {
  const h = el.dataset.h;
  if (h === 'wcnote') { wcForm.note = +el.dataset.n; render(); }
  if (h === 'wcnochmal') { wcNochmal = true; render(); }
  if (h === 'wcspeichern' && wcForm.note) {
    el.disabled = true;
    const body = { day: wcIso(0), ratings: { overall: wcForm.note }, wants: wcForm.wunsch.trim() || null, summary: wcRund(wcZahlen(D)) };
    try {
      const r = await serverAnfrage('POST', 'checkins', body, { prefer: 'return=representation' });
      const neu = Array.isArray(r) ? r[0] : r;
      D.wochenChecks = [{ id: neu.id, ...body, created_at: neu.created_at }, ...(D.wochenChecks || [])];
      wcForm = { note: null, wunsch: '' }; wcNochmal = false; render(); toast('Check-in gespeichert');
    } catch (e) { el.disabled = false; toast('Keine Verbindung: nicht gespeichert'); }
  }
}
