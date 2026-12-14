// Iron Log – Training je Konto: Plan (plan_days, plan_exercises), Einheiten (sessions, sets), Notizen (exercise_notes).
// Gleiche Tabellen und gleiche Tagesrechnung wie die alte App (Anker-Datum + Ausfall-Tage), damit beide denselben Tag zeigen.
// Neue Einträge bekommen eine vorläufige Nummer (tmp_…); der Server vergibt die echte, daten.js tauscht sie beim Senden.
import { UEB } from './data/uebungen.js';

export const heuteIso = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const dtTageZw = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const dtPlus = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const tmpId = () => 'tmp_' + Math.random().toString(36).slice(2, 10);

// ---------- Muskeln je Übung: eigene Angabe, sonst Bibliothek, sonst Muskel-Spalte der alten App ----------
const DT_WERT = { 1: 0.25, 2: 0.5, 3: 0.75, 4: 1 };
const DT_WORT = { brust: 'chest', 'rücken': 'upper-back', schulter: 'deltoids', schultern: 'deltoids', bizeps: 'biceps', trizeps: 'triceps', quad: 'quadriceps', quads: 'quadriceps', beine: 'quadriceps', hamstrings: 'hamstring', beinbeuger: 'hamstring', waden: 'calves', trapez: 'trapezius', bauch: 'abs', po: 'gluteal', 'gesäß': 'gluteal', unterarme: 'forearm', nacken: 'neck' };
const DT_DEUTSCH = { chest: 'Brust', 'upper-back': 'Rücken', 'lower-back': 'Rücken', deltoids: 'Schulter', biceps: 'Bizeps', triceps: 'Trizeps', quadriceps: 'Quad', hamstring: 'Hamstrings', calves: 'Waden', trapezius: 'Trapez', abs: 'Bauch', obliques: 'Bauch', gluteal: 'Po', adductors: 'Beine', forearm: 'Unterarme', neck: 'Nacken', tibialis: 'Beine' };
let dtIdx = null;
const dtMusText = (t) => Object.fromEntries(t.split(',').map((x) => { const [k, v] = x.split(':'); return [k, DT_WERT[v] || 1]; }));
function musAus(name, muscle) {
  if (!dtIdx) { dtIdx = new Map(); for (const u of UEB) { dtIdx.set(u[0].toLowerCase(), u); if (!dtIdx.has(u[1].toLowerCase())) dtIdx.set(u[1].toLowerCase(), u); } }
  const n = String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!n) return {};
  if (/adduktor/.test(n)) return { adductors: 1 };
  if (/abduktor/.test(n)) return { gluteal: 1 };
  const grp = DT_WORT[String(muscle || '').trim().toLowerCase()];
  let u = dtIdx.get(n);
  if (!u) {   // „Bankdrücken“ → passende Standardvariante („Bankdrücken Langhantel“), Hauptmuskel wie in der Muskel-Spalte bevorzugt
    const w = n.split(' '), haupt = (x) => x[6].split(',')[0].split(':')[0];
    const kand = UEB.filter((x) => { const de = x[0].toLowerCase(), en = x[1].toLowerCase(); return de.startsWith(n + ' ') || en.startsWith(n + ' ') || w.every((t) => de.split(/[\s-]+/).includes(t)); });
    const DT_GERAET = new Set(['langhantel', 'kurzhantel', 'maschine', 'kabel', 'multipresse', 'kurzhanteln']);
    const nurGeraet = (x) => x[0].toLowerCase().split(/[\s-]+/).filter((t) => !w.includes(t)).every((t) => DT_GERAET.has(t));
    const wert = (x) => (grp && haupt(x) === grp ? 4 : 0) + (x[5] ? 2 : 0) + (nurGeraet(x) ? 1.5 : 0) - x[0].length / 100;
    u = kand.sort((p, q) => wert(q) - wert(p))[0];
    if (u && grp && haupt(u) !== grp && !dtIdx.has(n)) u = null;   // passt nicht zur Muskel-Spalte: lieber die Spalte nehmen
  }
  if (u) return dtMusText(u[6]);
  return grp ? { [grp]: 1 } : {};
}
const dtHaupt = (mus) => { const k = Object.entries(mus || {}).sort((a, b) => b[1] - a[1])[0]; return k ? DT_DEUTSCH[k[0]] || null : null; };

// ---------- Tag im Plan (wie alte App: planDayOn) ----------
export { musAus };
export function planTagAm(rot, n, d) {
  if (!rot || !rot.anchor_date || !n) return null;
  const skip = rot.skip || [], jumps = rot.jumps || [];
  if (skip.includes(d)) return null;
  const aday = rot.anchor_day || 1, diff = dtTageZw(rot.anchor_date, d);
  if (diff >= 0) {
    let idx = diff;
    skip.forEach((sd) => { const x = dtTageZw(rot.anchor_date, sd); if (x >= 0 && x < diff) idx--; });
    jumps.forEach((jd) => { const x = dtTageZw(rot.anchor_date, jd); if (x >= 0 && x <= diff && !skip.includes(jd)) idx++; });
    return ((aday - 1 + idx) % n) + 1;
  }
  return ((((aday - 1 + diff) % n) + n) % n) + 1;
}
// heute: Tag, ausgefallen?, getauscht? (Tausch gilt nur heute, steht in settings.app.heute_tag)
export function planHeute(D) {
  const P = D.plan, rot = P.rot; if (!rot) return;
  const h = heuteIso(), n = P.days.length;
  P.skipped = (rot.skip || []).includes(h);
  P.today = planTagAm({ ...rot, skip: (rot.skip || []).filter((x) => x !== h) }, n, h) || 1;
  P.override = rot.tausch && rot.tausch.datum === h ? rot.tausch.no : null;
}

// ---------- Server → App ----------
const dtEpley = (w, r) => w * (1 + r / 30);
const dtMontag = (iso) => { const d = new Date(iso + 'T00:00:00Z'), w = (d.getUTCDay() + 6) % 7; return dtPlus(iso, -w); };

export function trainingAusServer(D, s, tage, ueb, sitz, saetze, notizen) {
  const a = (s && s.app) || {}, h = heuteIso(), set = (s && s.active_plan) || (tage[0] && tage[0].plan_set) || null;
  const namen = a.plannamen || {}, meta = a.ueb || {};
  // Sätze je Einheit
  const jeSitz = new Map();
  for (const x of saetze) { if (!jeSitz.has(x.session_id)) jeSitz.set(x.session_id, []); jeSitz.get(x.session_id).push(x); }
  const fertigSitz = sitz.filter((x) => jeSitz.has(x.id)).sort((p, q) => (p.day < q.day ? -1 : p.day > q.day ? 1 : p.id - q.id));
  // letzte Sätze je Übung (ohne heute) und letzter Termin je Tag
  // Nic 06.12.2026: über Mitternacht weitertrainieren – offene Einheit von gestern bleibt die laufende, bis sie beendet ist
  const offen = sitz.filter((x) => x.day === dtPlus(h, -1) && !x.finished_at && jeSitz.has(x.id)).sort((p, q) => q.id - p.id)[0];
  // Nic 14.12.2026: „letztes Mal“ je Trainingstag (Tag 1 und Tag 3 mit derselben Übung zählen getrennt);
  // nie auf diesem Tag gemacht → letztes Mal von irgendeinem Tag
  const letzte = {}, letzteTag = {}, tagLetzt = {};
  for (const x of fertigSitz) {
    if (x.day >= h || (offen && x.id === offen.id)) continue;
    if (x.day_id) tagLetzt[x.day_id] = x.day;
    const g = {};
    for (const r of jeSitz.get(x.id).slice().sort((p, q) => p.set_no - q.set_no)) if (+r.reps > 0) (g[r.exercise] ||= []).push([+r.weight_kg || 0, +r.reps]);
    Object.assign(letzte, g);
    if (x.day_id) for (const [n, l] of Object.entries(g)) letzteTag[`${x.day_id}|${n}`] = l;
  }
  const tagObj = (t) => {
    const ex = ueb.filter((e) => e.day_id === t.id).sort((p, q) => (p.position || 0) - (q.position || 0)).map((e) => {
      const m = meta[e.name] || {};
      return { id: e.id, name: e.name, mus: m.mus && Object.keys(m.mus).length ? m.mus : musAus(e.name, e.muscle), sets: e.sets || 3, lo: e.rep_min || 8, hi: e.rep_max || 12, inc: e.inc_kg ?? 2.5,
        rest: m.rest ?? null, fs: !!e.fs_max, hint: e.rep_note || '', muscle: e.muscle || null, role: e.block_role || null, last: letzteTag[`${t.id}|${e.name}`] || letzte[e.name] || null };
    });
    return { id: t.id, no: t.day_no, name: t.name || `Tag ${t.day_no}`, rest_day: !!t.is_rest, quad: !!t.quad_day, set: t.plan_set, last: tagLetzt[t.id] || null, ex };
  };
  const sets = [...new Set(tage.map((t) => t.plan_set))];
  const planVon = (k) => tage.filter((t) => t.plan_set === k).sort((p, q) => p.day_no - q.day_no).map(tagObj);
  D.plan.set = set;
  D.plan.name = namen[set] || (set ? 'Mein Plan' : '');
  D.plan.days = set ? planVon(set) : [];
  D.plan.others = sets.filter((k) => k !== set).map((k) => ({ set: k, name: namen[k] || `Plan ${k.toUpperCase()}`, days: planVon(k) }));
  D.plan.time = a.trainingszeit || D.plan.time;
  D.plan.rot = { set, anchor_date: s && s.plan_anchor_date ? String(s.plan_anchor_date).slice(0, 10) : null, anchor_day: (s && s.plan_anchor_day) || 1,
    skip: (s && s.skip_dates) || [], jumps: (s && s.plan_jumps) || [], tausch: a.heute_tag || null };
  planHeute(D);
  // laufende Einheit von heute (auch aus der alten App)
  const tagNo = Object.fromEntries(D.plan.days.map((d) => [d.id, d.no]));
  const heute = sitz.filter((x) => x.day === h).sort((p, q) => q.id - p.id)[0] || offen;
  D.session = null;
  if (heute && tagNo[heute.day_id]) {
    const st = {}; for (const r of (jeSitz.get(heute.id) || []).slice().sort((p, q) => p.set_no - q.set_no)) (st[r.exercise] ||= [])[r.set_no - 1] = +r.reps > 0 ? { w: +r.weight_kg || 0, r: +r.reps } : { skip: true };
    for (const k of Object.keys(st)) st[k] = Array.from(st[k], (x) => x || { skip: true });
    D.session = { id: heute.id, day: tagNo[heute.day_id], datum: heute.day, started: Date.parse(heute.started_at) || Date.now(), finished: heute.finished_at ? Date.parse(heute.finished_at) : 0, sets: st, extra: {}, gezaehlt: !!heute.finished_at };
  }
  // nachgetragene Einheiten der letzten 84 Tage (eine je Tag), damit Nachtragen sie zeigt und löschen kann
  D.nachtrag = {};
  const alleTage = Object.fromEntries([...D.plan.days, ...D.plan.others.flatMap((p) => p.days)].map((d) => [d.id, d]));
  for (const x of fertigSitz) {
    if (x.day >= h || dtTageZw(x.day, h) > 84 || (D.session && x.id === D.session.id)) continue;
    const d = alleTage[x.day_id], S = jeSitz.get(x.id).filter((r) => +r.reps > 0).sort((p, q) => p.set_no - q.set_no);
    if (!S.length) continue;
    D.nachtrag[x.day] = { essen: [], wasser: null, training: { id: x.id, day: d ? d.no : null, name: d ? `Tag ${d.no}: ${d.name}` : 'Training', saetze: S.length,
      uebungen: [...new Set(S.map((r) => r.exercise))], sets: S.map((r) => ({ ex: r.exercise, w: +r.weight_kg || 0, r: +r.reps || 0, no: r.set_no })) } };
  }
  // Verlauf: 12 Wochen Einheiten/Sätze und Kraft (bestes geschätztes 1RM je Woche; Körpergewicht: beste Wdh)
  const m0 = dtMontag(h), wochen = Array.from({ length: 12 }, (_, i) => dtPlus(m0, -7 * (11 - i)));
  const wi = (iso) => wochen.indexOf(dtMontag(iso));
  const T = wochen.map(() => [0, 0]), K = {}, gew = new Set(), alle = [];
  for (const x of fertigSitz) {
    const k = wi(x.day); if (k < 0) continue;
    const S = jeSitz.get(x.id).filter((r) => +r.reps > 0); if (!S.length) continue; T[k][0]++; T[k][1] += S.length;
    for (const r of S) { const w = +r.weight_kg || 0, rp = +r.reps || 0; if (!rp) continue; if (w > 0) gew.add(r.exercise); alle.push([r.exercise, k, w, rp]); }
  }
  for (const [n, k, w, rp] of alle) {
    if (gew.has(n) && !(w > 0)) continue;   // gemischt: nur Sätze mit Gewicht
    const v = w > 0 ? Math.round(dtEpley(w, rp) * 2) / 2 : rp; (K[n] ||= Array(12).fill(null)); K[n][k] = Math.max(K[n][k] || 0, v);
  }
  for (const [n, r] of Object.entries(K)) { let v = r.find((x) => x != null); for (let i = 0; i < 12; i++) { if (r[i] == null) r[i] = v; else v = r[i]; } }
  D.verlauf.kraft = K;
  D.verlauf.kraftWdh = Object.keys(K).filter((n) => !gew.has(n));
  D.verlauf.training = T;
  D.einheitenGesamt = fertigSitz.filter((x) => jeSitz.get(x.id).some((r) => +r.reps > 0)).length;
  D.notes = Object.fromEntries(notizen.filter((n) => n.note).map((n) => [n.exercise, n.note]));
}

// ---------- App → Server: Soll-Stand ----------
export function trainingSoll(D) {
  const P = D.plan, h = heuteIso();
  if (!P.set && P.days.length) P.set = 'p' + Math.random().toString(36).slice(2, 6);
  // Rotation: neuer Plan oder Planwechsel startet heute mit Tag 1; Ausfall und Tausch aus den Knöpfen der App
  let rot = P.rot || {};
  if (P.set && (rot.set !== P.set || !rot.anchor_date)) rot = { set: P.set, anchor_date: h, anchor_day: 1, skip: [], jumps: [], tausch: null };
  const skip = new Set(rot.skip || []); P.skipped ? skip.add(h) : skip.delete(h);
  rot = { ...rot, skip: [...skip].sort(), tausch: P.override != null ? { datum: h, no: P.override } : null };
  P.rot = rot;
  const tage = {}, ueb = {}, meta = {}, namen = {};
  const plaene = [{ set: P.set, name: P.name, days: P.days }, ...(P.others || [])];
  for (const p of plaene) {
    if (!p.set) continue; namen[p.set] = p.name;
    for (const d of p.days) {
      d.id ||= tmpId();
      tage[d.id] = { day_no: d.no, name: d.name, is_rest: !!d.rest_day, quad_day: !!d.quad, plan_set: p.set };
      d.ex.forEach((e, i) => {
        e.id ||= tmpId();
        if (!e.mus || !Object.keys(e.mus).length) e.mus = musAus(e.name, e.muscle);   // neue Übung: Muskeln aus der Bibliothek
        ueb[e.id] = { day_id: d.id, position: i + 1, name: e.name, sets: e.sets, rep_min: e.lo, rep_max: e.hi, inc_kg: e.inc, fs_max: !!e.fs, rep_note: e.hint || null, muscle: e.muscle || dtHaupt(e.mus), block_role: e.role || null };
        meta[e.name] = { mus: e.mus || {}, rest: e.rest ?? null };
      });
    }
  }
  // Einheiten: heute laufende + nachgetragene
  const sitz = {}, tagId = Object.fromEntries(P.days.map((d) => [d.no, d.id]));
  const S = D.session;
  if (S && Object.values(S.sets || {}).some((l) => l.length)) {
    S.id ||= tmpId(); S.datum ||= h;
    const sets = {};
    for (const [ex, l] of Object.entries(S.sets)) l.forEach((x, i) => { if (x) sets[`${ex}|${i + 1}`] = x.skip ? 'skip' : [x.w, x.r]; });   // wie alte App: übersprungen = 0 Wdh
    sitz[S.id] = { kopf: { day_id: tagId[S.day] || null, day: S.datum, started_at: new Date(S.started || Date.now()).toISOString(), finished_at: S.finished ? new Date(S.finished).toISOString() : null }, sets };
  }
  for (const [iso, t] of Object.entries(D.nachtrag || {})) {
    const tr = t && t.training; if (!tr) continue;
    tr.id ||= tmpId();
    const sets = {}, n = {};
    for (const x of tr.sets || []) { n[x.ex] = (n[x.ex] || 0) + 1; sets[`${x.ex}|${x.no || n[x.ex]}`] = [x.w, x.r]; }
    const z = `${iso}T12:00:00.000Z`;
    sitz[tr.id] = { kopf: { day_id: tr.day ? tagId[tr.day] || null : null, day: iso, started_at: z, finished_at: z }, sets };
  }
  const notizen = { ...(D.notes || {}) };
  return {
    felder: { active_plan: P.set || null, plan_anchor_date: rot.anchor_date || null, plan_anchor_day: rot.anchor_day || 1, skip_dates: rot.skip || [], plan_jumps: rot.jumps || [] },
    app: { ueb: meta, plannamen: namen, heute_tag: rot.tausch || null },
    tage, ueb, sitz, notizen, weg: (D.sitzWeg || []).map(String),
  };
}

// ---------- Unterschied → Aufträge ----------
const dtGleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const dtNeuOp = (p, b, tmp) => ({ m: 'POST', p, b, tmp, h: { prefer: 'return=representation' } });
const dtEnc = encodeURIComponent;
export function trainingOps(alt, neu) {
  const ops = [], A = alt || { tage: {}, ueb: {}, sitz: {}, notizen: {} };
  // 1. neue/geänderte Tage, 2. Übungen, 3. Einheiten + Sätze, 4. Notizen, 5. Löschen (Übungen vor Tagen)
  for (const [id, t] of Object.entries(neu.tage)) {
    if (!(id in A.tage)) ops.push(dtNeuOp('plan_days', t, id));
    else if (!dtGleich(A.tage[id], t)) ops.push({ m: 'PATCH', p: `plan_days?id=eq.${id}`, b: t, h: { prefer: 'return=minimal' } });
  }
  for (const [id, e] of Object.entries(neu.ueb)) {
    if (!(id in A.ueb)) ops.push(dtNeuOp('plan_exercises', e, id));
    else if (!dtGleich(A.ueb[id], e)) ops.push({ m: 'PATCH', p: `plan_exercises?id=eq.${id}`, b: e, h: { prefer: 'return=minimal' } });
  }
  for (const [id, s] of Object.entries(neu.sitz)) {
    const a = A.sitz[id];
    if (!a) ops.push(dtNeuOp('sessions', s.kopf, id));
    else if (!dtGleich(a.kopf, s.kopf)) ops.push({ m: 'PATCH', p: `sessions?id=eq.${id}`, b: s.kopf, h: { prefer: 'return=minimal' } });
    const as = a ? a.sets : {};
    const werte = (v) => (v === 'skip' ? { weight_kg: null, reps: 0, note: 'übersprungen' } : { weight_kg: v[0], reps: v[1] });
    for (const [k, v] of Object.entries(s.sets)) {
      const i = k.lastIndexOf('|'), ex = k.slice(0, i), no = +k.slice(i + 1);
      if (!(k in as)) ops.push({ m: 'POST', p: 'sets', b: { session_id: id, exercise: ex, set_no: no, ...werte(v) }, h: { prefer: 'return=minimal' } });
      else if (!dtGleich(as[k], v)) ops.push({ m: 'PATCH', p: `sets?session_id=eq.${id}&exercise=eq.${dtEnc(ex)}&set_no=eq.${no}`, b: { ...werte(v), ...(as[k] === 'skip' && v !== 'skip' ? { note: null } : {}) }, h: { prefer: 'return=minimal' } });
    }
    for (const k of Object.keys(as)) if (!(k in s.sets)) { const i = k.lastIndexOf('|'); ops.push({ m: 'DELETE', p: `sets?session_id=eq.${id}&exercise=eq.${dtEnc(k.slice(0, i))}&set_no=eq.${k.slice(i + 1)}`, h: { prefer: 'return=minimal' } }); }
  }
  // Einheiten werden nur gelöscht, wenn die App es ausdrücklich will (neu.weg); sonst bleibt der alte Stand stehen
  for (const id of Object.keys(A.sitz)) if (!(id in neu.sitz)) { if ((neu.weg || []).includes(id)) ops.push({ m: 'DELETE', p: `sessions?id=eq.${id}`, h: { prefer: 'return=minimal' } }); else neu.sitz[id] = A.sitz[id]; }
  for (const [ex, n] of Object.entries(neu.notizen)) if (A.notizen[ex] !== n) ops.push({ m: 'POST', p: 'exercise_notes?on_conflict=device_key,exercise', b: { exercise: ex, note: n, updated_at: new Date().toISOString() }, h: { prefer: 'resolution=merge-duplicates,return=minimal' } });
  for (const ex of Object.keys(A.notizen)) if (!(ex in neu.notizen)) ops.push({ m: 'DELETE', p: `exercise_notes?exercise=eq.${dtEnc(ex)}`, h: { prefer: 'return=minimal' } });
  for (const id of Object.keys(A.ueb)) if (!(id in neu.ueb)) ops.push({ m: 'DELETE', p: `plan_exercises?id=eq.${id}`, h: { prefer: 'return=minimal' } });
  for (const id of Object.keys(A.tage)) if (!(id in neu.tage)) ops.push({ m: 'DELETE', p: `plan_days?id=eq.${id}`, h: { prefer: 'return=minimal' } });
  return ops;
}
