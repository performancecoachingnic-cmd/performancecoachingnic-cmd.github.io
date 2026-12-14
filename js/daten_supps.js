// Iron Log – Supplements/Medikamente je Konto (Nic 04.12.2026: „Alle übernehmen“).
// Nutzt die Tabellen der alten App direkt: meds (Einträge), med_log (Einnahmen), cycles (Zyklus aktiv/Zeitraum).
// Fällig = aktiv, Wochentag passt (1 = Mo … 7 = So), Zyklus läuft, innerhalb Start/Ende. Löschen in der App = deaktivieren (Verlauf bleibt).
// Tageszeit-Gruppe: eigene Wahl in settings.app.suppZeit, sonst aus der Uhrzeit. Namen mit ds/DS_ (Vorschau bündelt alles).
import { tmpId, heuteIso } from './daten_training.js';

const dsIso = (vor) => { const d = new Date(); d.setDate(d.getDate() - vor); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dsListe = (v) => { try { const x = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(x) ? x.map(Number) : null; } catch (e) { return null; } };
const dsWt = (iso) => { const g = new Date(iso + 'T00:00').getDay(); return g === 0 ? 7 : g; };
export const DS_UHR = { morgens: '07:30', mittags: '12:30', abends: '20:00', 'vor dem Training': '16:30', 'nach dem Training': '19:00' };
const dsZeitAusUhr = (t) => { const h = +String(t || '07').slice(0, 2); return h < 11 ? 'morgens' : h < 16 ? 'mittags' : 'abends'; };

export function suppsAbfragen() {
  return ['meds?active=eq.true&select=id,name,kind,dose,weekdays,time_of_day,cycle_id,start_day,end_day,interval_days,anchor_day&order=time_of_day,id',
    'cycles?select=id,active,start_day,end_day', `med_log?planned_day=gte.${dsIso(7)}&select=id,med_id,planned_day,skipped&order=id`];
}

// Menge einer Injektion: „1 ml (250 mg)“, „6 IE“ ↔ { ml, mg, ie }
const dsZahl = (t, re) => { const m = String(t || '').match(re); return m ? m[1] : ''; };
export const injTeile = (menge) => ({ ml: dsZahl(menge, /([\d.,]+)\s*ml/i), mg: dsZahl(menge, /([\d.,]+)\s*mg/i), ie: dsZahl(menge, /([\d.,]+)\s*(?:ie|iu|i\.e\.)/i) });
export const injMenge = (ml, mg, ie) => { const r = [mg && `${mg} mg`, ie && `${ie} IE`].filter(Boolean).join(', '); return ml ? `${ml} ml${r ? ` (${r})` : ''}` : r; };
const dsTage = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 864e5);
// Rhythmus (Nic 04.12.2026): entweder Wochentage oder alle X Tage ab Starttag (Spalten der alten App: interval_days, anchor_day)
export function dsFaellig(x, iso) {
  if (x.alle > 1) { const df = dsTage(x.anker || iso, iso); if (df < 0 || df % x.alle) return false; }
  else if (x.tage && !x.tage.includes(dsWt(iso))) return false;
  if (x.ab && iso < x.ab) return false;
  if (x.bis && iso > x.bis) return false;
  return true;
}

export function suppsAusServer(D, s, meds, zyklen, log) {
  const a = (s && s.app) || {}, wahl = a.suppZeit || {}, h = heuteIso(), Z = Object.fromEntries((zyklen || []).map((c) => [c.id, c]));
  D.supps = [];
  for (const m of meds || []) {
    const c = m.cycle_id ? Z[m.cycle_id] : null;
    if (c && !c.active) continue;   // Zyklus nicht aktiv: nicht anzeigen
    const x = { id: m.id, sid: m.id, name: m.name || '', menge: m.dose || '', art: m.kind || 'tablette', uhr: m.time_of_day ? String(m.time_of_day).slice(0, 5) : '',
      inj: m.kind === 'injektion', zyk: m.cycle_id || null, tage: dsListe(m.weekdays), alle: +m.interval_days || null, anker: m.anchor_day || null, ab: [m.start_day, c && c.start_day].filter(Boolean).sort().pop() || null, bis: [m.end_day, c && c.end_day].filter(Boolean).sort()[0] || null };
    x.zeit = wahl[m.id] || dsZeitAusUhr(x.uhr);
    const L = (log || []).filter((l) => l.med_id === m.id && !l.skipped), heute = L.find((l) => l.planned_day === h);
    x.heute = !!heute; if (heute) x.logId = heute.id;
    x.woche = [6, 5, 4, 3, 2, 1].map((v) => { const d = dsIso(v); return !dsFaellig(x, d) ? null : L.some((l) => l.planned_day === d) ? 1 : 0; });
    x.faellig = dsFaellig(x, h);
    D.supps.push(x);
  }
}

// alt = zuletzt gespeicherter Stand
export function suppsSoll(D, alt) {
  const A = (alt && alt.supps) || { meds: {}, log: {} }, M = {}, L = {}, zeit = {}, h = heuteIso();
  const sid = (x, k, bekannt) => { if (!x[k] || (alt && !String(x[k]).startsWith('tmp_') && !(x[k] in bekannt))) x[k] = tmpId(); return x[k]; };
  for (const x of D.supps || []) {
    const id = (x.sid ||= tmpId());   // Server-Nummer bleibt auch nach Löschen + Rückgängig (dann wieder aktiv)
    M[id] = { name: x.name, dose: x.menge || null, weekdays: x.tage || [1, 2, 3, 4, 5, 6, 7], interval_days: x.alle > 1 ? x.alle : null, anchor_day: x.alle > 1 ? x.anker || null : null };
    if (!(id in A.meds) && String(id).startsWith('tmp_')) Object.assign(M[id], { kind: x.art || 'tablette', time_of_day: `${DS_UHR[x.zeit] || '07:30'}:00`, active: true });
    // Injektionen (Nic 14.12.2026): eigene Uhrzeit und Zeitraum je Eintrag
    if (x.art === 'injektion') Object.assign(M[id], { kind: 'injektion', time_of_day: x.uhr ? `${String(x.uhr).slice(0, 5)}:00` : null, start_day: x.ab || null, end_day: x.bis || null, cycle_id: x.zyk || null });
    zeit[id] = x.zeit;
    if (x.heute && x.faellig !== false) L[sid(x, 'logId', A.log)] = { med_id: id, planned_day: h };
    else delete x.logId;
  }
  // nur von Hand geänderte Tageszeiten speichern (Server-Nummern bleiben, neue werden nach dem Anlegen ersetzt)
  return { meds: M, log: L, app: { suppZeit: zeit } };
}

const dsGleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function suppsOps(alt, neu) {
  const ops = [], A = alt || { meds: {}, log: {} };
  for (const [id, b] of Object.entries(neu.meds)) {
    if (!(id in A.meds)) ops.push(String(id).startsWith('tmp_') ? { m: 'POST', p: 'meds', b, tmp: id, h: { prefer: 'return=representation' } } : { m: 'PATCH', p: `meds?id=eq.${id}`, b: { ...b, active: true }, h: { prefer: 'return=minimal' } });
    else if (!dsGleich(A.meds[id], b)) ops.push({ m: 'PATCH', p: `meds?id=eq.${id}`, b, h: { prefer: 'return=minimal' } });
  }
  for (const id of Object.keys(A.meds)) if (!(id in neu.meds)) ops.push({ m: 'PATCH', p: `meds?id=eq.${id}`, b: { active: false }, h: { prefer: 'return=minimal' } });   // deaktivieren, Verlauf bleibt
  for (const [id, b] of Object.entries(neu.log)) if (!(id in A.log)) ops.push({ m: 'POST', p: 'med_log', b, tmp: id, h: { prefer: 'return=representation' } });
  for (const id of Object.keys(A.log)) if (!(id in neu.log)) ops.push({ m: 'DELETE', p: `med_log?id=eq.${id}`, h: { prefer: 'return=minimal' } });
  return ops;
}
