// Iron Log – echte Daten je Konto. Laden vom Server (REST, Geräteschlüssel), Zwischenspeicher im Gerät,
// Speichern über Abgleich: nach jeder Änderung wird der Stand mit dem zuletzt gespeicherten verglichen
// und nur der Unterschied geschickt (Warteschlange, geht offline nicht verloren).
// Bereich 1: Einstellungen (settings + settings.app) und Gewicht (bodyweight). Bereich 2: Training (daten_training.js).
// Bereich 3: Essen und Wasser (daten_essen.js). Bereich 4: Supplements/Medikamente (daten_supps.js).
import { API_STANDARD } from './api.js';
import { trainingAusServer, trainingSoll, trainingOps, planHeute, heuteIso } from './daten_training.js';
import { suppsAbfragen, suppsAusServer, suppsSoll, suppsOps } from './daten_supps.js';
import { termine } from './termine.js';
import { essenAbfragen, essenAltplanAbfrage, essenAusServer, essenSoll, essenOps } from './daten_essen.js';

const SPEICHER = 'ironlog_daten', SCHLANGE = 'ironlog_schlange', STAND = 'ironlog_stand', IDS = 'ironlog_ids';
const lies = (k, alt) => { try { return JSON.parse(localStorage.getItem(k)) ?? alt; } catch (e) { return alt; } };
const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* voll */ } };
const api = () => (localStorage.getItem('ironlog_api') || API_STANDARD).replace(/\/$/, '');
const key = () => localStorage.getItem('ironlog_key') || '';

// Leerer Stand für neue Konten (gleiche Form wie die Beispieldaten)
export function leer() {
  return {
    settings: { kcal: 2200, p: 150, c: 230, f: 70, water_goal_ml: 3000, weigh_time: '07:00', photo_day: 7, photo_time: '10:15' },
    fotos: [], eigeneUeb: [], posen: null,
    weight: { today: null, last: null },
    profil: { sex: 'm', cm: null, alter: null, akt: 1.55, ziel: 'ab', tempo: 'normal', eigen: null, fett: 0.7 },
    water: [],
    plan: { today: 1, skipped: false, override: null, time: '17:30', name: '', others: [], days: [] },
    session: null, notes: {},
    mealPlans: { active: null, list: [] }, food: [], week: [], meals: [], preps: [], prepEaten: {},
    supps: [],
    erinnerungen: { wiegen: { an: true }, training: { an: true, vorher: 30 }, mahlzeiten: { an: false }, wasser: { an: false, alle: 2, von: '08:00', bis: '20:00' }, supps: { an: false } },
    einheitenGesamt: 0,
    verlauf: { start: null, gewicht: [], kraft: {}, kraftWdh: {}, training: [], essen: [] },
  };
}

async function anfrage(methode, pfad, body, extra = {}) {
  const r = await fetch(`${api()}/rest/v1/${pfad}`, {
    method: methode, headers: { 'x-device-key': key(), 'content-type': 'application/json', ...extra }, body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (r.status === 401) { const e = new Error('abgemeldet'); e.abgemeldet = true; throw e; }
  if (!r.ok) { const e = new Error(`Server ${r.status}`); e.status = r.status; throw e; }
  const t = await r.text(); return t ? JSON.parse(t) : null;
}

export const serverAnfrage = (methode, pfad, body, extra) => anfrage(methode, pfad, body, extra);   // Fotos (direkt, nicht über die Warteschlange)

// ---------- Server → App ----------
const hm = (t) => (t ? String(t).slice(0, 5) : null);
function ausServer(D, s, bw, tr, es, sp) {
  const a = (s && s.app) || {};
  if (s) {
    D.settings = { ...D.settings, ...(a.makros || {}), kcal: s.kcal_target || (a.makros || {}).kcal || D.settings.kcal, water_goal_ml: s.water_goal_ml || D.settings.water_goal_ml, weigh_time: hm(s.weigh_time) || D.settings.weigh_time, photo_day: s.photo_day || 7, photo_time: hm(s.photo_time) || '10:15', checkin_day: s.checkin_day || 5, checkin_time: hm(s.checkin_time) || '12:30' };
    D.profil = { ...D.profil, ...(a.profil || {}), cm: s.height_cm || (a.profil || {}).cm || D.profil.cm };
    if (a.erinnerungen) D.erinnerungen = a.erinnerungen;
    if (a.trainingszeit) D.plan.time = a.trainingszeit;
    D.eigeneUeb = a.eigeneUeb || [];
    D.posen = Array.isArray(a.posen) ? a.posen : null;
    D.start = a.start || null;   // Start-Fragebogen (Nic 05.12.2026)
    D.startZeigen = !!a.start_zeigen;
    D.einwilligung = a.einwilligung || null;   // Einwilligung Gesundheitsdaten Art. 9 DSGVO {zeit, fassung} (Nic 05.12.2026)   // beim nächsten Öffnen zeigen (in der Datenbank gesetzt), nach dem Ausfüllen weg
  }
  if (tr) trainingAusServer(D, s, ...tr);
  if (es) essenAusServer(D, s, es);
  if (sp) suppsAusServer(D, s, ...sp);
  const L = (bw || []).filter((x) => x.kg).map((x) => ({ d: x.day, kg: +x.kg })).sort((x, y) => (x.d < y.d ? -1 : 1));
  const h = heuteIso();
  D.verlauf.gewicht = L.filter((x) => x.d < h).slice(-400);
  D.verlauf.start = L.length ? { datum: L[0].d, kg: L[0].kg } : null;
  const heute = L.find((x) => x.d === h);
  D.weight.today = heute ? heute.kg : null;
  D.weight.last = D.verlauf.gewicht.length ? D.verlauf.gewicht[D.verlauf.gewicht.length - 1].kg : null;
}

// ---------- App → Server: was gespeichert sein soll ----------
function sollStand(D, alt) {
  const S = D.settings, gew = {}, T = trainingSoll(D), E = essenSoll(D, alt), SP = suppsSoll(D, alt);
  for (const g of D.verlauf.gewicht) gew[g.d] = g.kg;
  if (D.weight.today) gew[heuteIso()] = D.weight.today;
  return {
    settings: { kcal_target: Math.round(S.kcal), water_goal_ml: Math.round(S.water_goal_ml), weigh_time: `${S.weigh_time}:00`, photo_day: S.photo_day || 7, photo_time: `${S.photo_time || '10:15'}:00`, height_cm: D.profil.cm || null, ...T.felder, tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin'; } catch (e) { return 'Europe/Berlin'; } })(),
      app: { makros: { p: S.p, c: S.c, f: S.f }, profil: D.profil, erinnerungen: D.erinnerungen, trainingszeit: D.plan.time, eigeneUeb: D.eigeneUeb || [], ...(D.posen ? { posen: D.posen } : {}), ...(D.start ? { start: D.start } : {}), ...(D.startZeigen ? { start_zeigen: true } : {}), ...(D.einwilligung ? { einwilligung: D.einwilligung } : {}), ...T.app, ...E.app, ...SP.app, push: termine(D) } },   // Erinnerungs-Termine (termine.js), der Server schickt sie
    gewicht: gew,
    training: T,
    essen: { zeilen: E.zeilen, wasser: E.wasser, plaene: E.plaene },
    supps: { meds: SP.meds, log: SP.log },
  };
}
function unterschied(alt, neu) {
  const ops = [];
  if (JSON.stringify(alt.settings) !== JSON.stringify(neu.settings)) ops.push({ m: 'PATCH', p: 'settings', b: neu.settings });
  for (const [d, kg] of Object.entries(neu.gewicht)) if (alt.gewicht[d] !== kg) ops.push({ m: 'POST', p: 'bodyweight?on_conflict=device_key,day', b: { day: d, kg }, h: { prefer: 'resolution=merge-duplicates,return=minimal' } });
  for (const d of Object.keys(alt.gewicht)) if (!(d in neu.gewicht)) ops.push({ m: 'DELETE', p: `bodyweight?day=eq.${d}`, h: { prefer: 'return=minimal' } });
  if (alt.training) ops.push(...trainingOps(alt.training, neu.training));   // alter Stand ohne Training: erst nach dem Laden vergleichen
  if (alt.essen) ops.push(...essenOps(alt.essen, neu.essen));   // ebenso Essen
  if (alt.supps) ops.unshift(...suppsOps(alt.supps, neu.supps));   // zuerst: neue Einträge bekommen ihre Nummer, bevor die Einstellungen sie nennen
  return ops;
}

let D0 = null, laeuft = false, melde = () => {};
const vor84 = () => { const d = new Date(Date.now() - 84 * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const datenStatus = { offen: 0, fehler: '' };

export function datenStart(D, aufNeu, aufAbgemeldet) {
  melde = aufNeu;
  const cache = lies(SPEICHER, null);
  // Tageswechsel (Nic 05.12.2026): Zwischenspeicher von gestern zeigt nur noch die festen Daten, nicht „heute“
  // (Gewicht, Wasser, Essen, Abgehaktes), und gespeichert wird erst wieder nach dem frischen Laden vom Server.
  // Sonst wurden gestrige Einträge auf heute umgeschrieben und das gestrige Gewicht gelöscht.
  const alt = cache && cache.tag !== heuteIso();
  if (cache) { Object.assign(D, cache); if (alt) { tagLeeren(D); D.tag = heuteIso(); } planHeute(D); }
  D0 = alt ? null : lies(STAND, null);
  // frisch vom Server, dann neu zeichnen
  (async () => {
    try {
      await senden();   // erst eigene offene Änderungen los, dann Server-Stand übernehmen
      if (lies(SCHLANGE, []).length) { datenStatus.fehler = 'offline'; melde(); return; }
      const vor = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
      const [s, bw, tage, ueb, sitz, notizen] = await Promise.all([anfrage('GET', 'settings?limit=1'), anfrage('GET', `bodyweight?day=gte.${vor}&order=day`),
        anfrage('GET', 'plan_days?order=plan_set,day_no'), anfrage('GET', 'plan_exercises?order=day_id,position'),
        anfrage('GET', 'sessions?select=id,day_id,day,started_at,finished_at&order=day,id'), anfrage('GET', 'exercise_notes?select=exercise,note')]);
      D.fotos = await anfrage('GET', 'progress_photos?select=id,day,week_start,pose,weight_kg&order=week_start.desc,id&limit=300');   // Wochen-Check-in entfernt (Nic 04.12.2026), Daten bleiben in der Datenbank
      const ab = (sitz.find((x) => x.day >= vor) || {}).id || 0;
      const [essen, foods, drinks, plaene, meds, zyklen, medlog] = await Promise.all([...essenAbfragen(vor84()), ...suppsAbfragen()].map((q) => anfrage('GET', q)));
      const altZeilen = !(s[0] && s[0].app && s[0].app.essen_umgewandelt) && plaene.some((p) => p.kind !== 'v2') ? await anfrage('GET', essenAltplanAbfrage) : null;
      const saetze = sitz.length ? await anfrage('GET', `sets?select=session_id,exercise,set_no,weight_kg,reps&session_id=gte.${ab}&order=session_id,set_no`) : [];
      ausServer(D, s[0], bw, [tage, ueb, sitz, saetze, notizen], { food: essen, foods, drinks, plaene, altZeilen }, [meds, zyklen, medlog]); D.sitzWeg = []; D.tag = heuteIso(); D0 = structuredClone(sollStand(D, null));   // Kopie: sonst teilt der Vergleichsstand Objekte mit D und Änderungen fallen nicht auf
      if (D.essenUmgewandelt && !(s[0] && s[0].app && s[0].app.essen_umgewandelt)) D0 = { ...D0, essen: { ...D0.essen, plaene: Object.fromEntries(Object.entries(D0.essen.plaene).filter(([id]) => !id.startsWith('tmp_'))) }, settings: { ...D0.settings, app: { ...D0.settings.app, essen_umgewandelt: false } } };   // umgewandelte Pläne gleich speichern
      // Erinnerungs-Termine und Zeitzone: Vergleich gegen den Server-Stand, damit neu berechnete Termine (jeden Tag andere) gespeichert werden
      if (s[0]) D0 = { ...D0, settings: { ...D0.settings, tz: s[0].tz ?? null, app: { ...D0.settings.app, push: (s[0].app && s[0].app.push) || null } } };
      schreib(STAND, D0); schreib(SPEICHER, D); datenStatus.fehler = ''; melde();
    } catch (e) { if (e.abgemeldet) aufAbgemeldet(); else { datenStatus.fehler = 'offline'; melde(); } }
  })();
}

function tagLeeren(D) {
  D.weight = { today: null, last: D.weight && (D.weight.today || D.weight.last) || null };
  D.water = []; D.wasserIds = []; D.food = []; D.prepEaten = {};
  (D.meals || []).forEach((m) => { m.eaten = false; m.skipped = false; delete m.sid; });
  (D.supps || []).forEach((x) => { x.heute = false; });
}
export const tagVorbei = (D) => !!D.tag && D.tag !== heuteIso();   // main.js lädt dann neu

// nach jeder Änderung aufrufen (main.js nach render)
export function datenMerken(D) {
  if (!D0 || tagVorbei(D)) return;   // Stand von gestern nie auf heute speichern
  const neu = sollStand(D, D0), ops = unterschied(D0, neu);
  schreib(SPEICHER, D);
  if (!ops.length) return;
  schreib(SCHLANGE, [...lies(SCHLANGE, []), ...ops]); D0 = structuredClone(neu); schreib(STAND, D0);
  senden();
}

// vorläufige Nummern (tmp_…) durch die echten vom Server ersetzen
const ersetze = (t, map) => t.replace(/tmp_[a-z0-9]{6,10}/g, (m) => map[m] ?? m);
async function senden() {
  if (laeuft) return; laeuft = true;
  try {
    let q = lies(SCHLANGE, []);
    while (q.length) {
      const o = q[0], map = lies(IDS, {});
      try {
        const res = await anfrage(o.m, ersetze(o.p, map), o.b === undefined ? undefined : JSON.parse(ersetze(JSON.stringify(o.b), map)), o.h);
        if (o.tmp && Array.isArray(res) && res[0] && res[0].id != null) { map[o.tmp] = res[0].id; schreib(IDS, map); }
      } catch (e) {
        // Auftrag passt nicht (z. B. Eintrag gibt es nicht mehr): verwerfen statt die Schlange zu blockieren
        if (!(e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429)) throw e;
        datenStatus.verworfen = (datenStatus.verworfen || 0) + 1;
      }
      q = lies(SCHLANGE, []).slice(1); schreib(SCHLANGE, q);
    }
    datenStatus.fehler = '';
  } catch (e) { datenStatus.fehler = 'offline'; }
  datenStatus.offen = lies(SCHLANGE, []).length; laeuft = false;
}
window.addEventListener('online', () => senden());

export function datenLoeschenLokal() { [SPEICHER, SCHLANGE, STAND, IDS].forEach((k) => localStorage.removeItem(k)); D0 = null; }
