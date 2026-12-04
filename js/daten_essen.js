// Iron Log – Essen und Wasser je Konto (Nic 04.12.2026).
// Tabellen der alten App werden mitbenutzt: food_log (Essen), drink_log (Wasser), meal_plans (Pläne, neue Form kind='v2').
// Alte Einträge werden nur gelesen und angezeigt; geändert oder gelöscht wird nur, was man in der App selbst ändert/löscht.
// Alte Essenspläne (Lebensmittel + Gramm) werden einmal als Kopie in die neue Form umgewandelt (Nic: „Umwandeln“), die alten bleiben.
// Alle Namen mit de/DE_ beginnen (die Vorschau bündelt alle Module in einen Bereich).
import { tmpId, heuteIso } from './daten_training.js';

const DE_TAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const deIso = (vor) => { const d = new Date(); d.setDate(d.getDate() - vor); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const deQ = (s) => { try { return typeof s === 'string' ? JSON.parse(s) : s || {}; } catch (e) { return {}; } };
const deR = (x) => Math.round((+x || 0) * 10) / 10;
const deHm = (t) => (t ? String(t).slice(0, 5) : '');

// Abfragen beim Laden (ab = ältester Tag)
export function essenAbfragen(ab) {
  return [`food_log?day=gte.${ab}&select=id,day,meal_name,food_id,grams,kcal,protein,carbs,fat,source&order=day,id`,
    'foods?select=id,name,per_g,kcal,protein,carbs,fat',
    `drink_log?day=gte.${ab}&count_water=eq.true&select=id,day,ml,name&order=day,id`,
    'meal_plans?select=id,name,kind,config&order=id'];
}
export const essenAltplanAbfrage = 'meal_plan?select=plan_id,meal_no,name,time_of_day,food_id,grams,day_type&order=plan_id,meal_no,id';

// ---------- alte Pläne → neue Form (Kopie) ----------
function deUmwandeln(plaene, zeilen, foods) {
  const F = Object.fromEntries(foods.map((f) => [f.id, f]));
  const mahlzeiten = (L) => {
    const nach = new Map();
    for (const r of L) { if (!nach.has(r.meal_no)) nach.set(r.meal_no, []); nach.get(r.meal_no).push(r); }
    return [...nach.entries()].sort((a, b) => a[0] - b[0]).map(([no, rs]) => {
      const z = rs.map((r) => ({ m: deR(r.grams), e: 'g', n: (F[r.food_id] || {}).name || 'Lebensmittel' }));
      const s = rs.reduce((a, r) => { const f = F[r.food_id] || {}, k = (+r.grams || 0) / (+f.per_g || 100); return { kcal: a.kcal + k * (+f.kcal || 0), p: a.p + k * (+f.protein || 0), c: a.c + k * (+f.carbs || 0), f: a.f + k * (+f.fat || 0) }; }, { kcal: 0, p: 0, c: 0, f: 0 });
      return { no, time: deHm(rs[0].time_of_day), name: rs[0].name || `Mahlzeit ${no}`, title: z.slice(0, 3).map((x) => x.n).join(', ') + (z.length > 3 ? ' …' : ''),
        kcal: Math.round(s.kcal), p: Math.round(s.p), c: Math.round(s.c), f: Math.round(s.f), z, steps: [] };
    });
  };
  const summe = (ms) => ms.reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), { kcal: 0, p: 0, c: 0, f: 0 });
  return plaene.filter((p) => p.kind !== 'v2').map((p) => {
    const cfg = deQ(p.config), L = zeilen.filter((r) => r.plan_id === p.id);
    let tage;
    if (p.kind === 'cycle' && cfg.schedule) tage = [1, 2, 3, 4, 5, 6, 7].map((w) => ({ meals: mahlzeiten(L.filter((r) => r.day_type === cfg.schedule[w])), typ: (cfg.types || {})[cfg.schedule[w]] ? cfg.types[cfg.schedule[w]].label : '' }));
    else { const ms = mahlzeiten(L.filter((r) => !r.day_type)); tage = [0, 1, 2, 3, 4, 5, 6].map(() => ({ meals: ms.map((m) => ({ ...m, z: m.z.map((x) => ({ ...x })) })) })); }
    // gleiche Zahl Mahlzeiten je Tag ist nicht garantiert; Ziel = Durchschnitt der Tage bzw. hinterlegtes Ziel
    const t = cfg.targets, d = tage.map((x) => summe(x.meals)), avg = (k) => Math.round(d.reduce((a, x) => a + x[k], 0) / 7);
    const ziel = t && t.kcal ? { kcal: t.kcal, p: t.p || avg('p'), f: t.f || avg('f'), c: Math.max(0, Math.round((t.kcal - 4 * (t.p || avg('p')) - 9 * (t.f || avg('f'))) / 4)) } : { kcal: avg('kcal'), p: avg('p'), c: avg('c'), f: avg('f') };
    return { id: 'alt' + p.id, name: p.name, ziel, tage, quelle: 'alte App' };
  });
}

// ---------- Server → App ----------
// ergebnis = { food, foods, drinks, plaene, altZeilen (nur beim Umwandeln) }
export function essenAusServer(D, s, R) {
  const a = (s && s.app) || {}, h = heuteIso(), FN = Object.fromEntries((R.foods || []).map((f) => [f.id, f.name]));
  // Pläne
  const v2 = (R.plaene || []).filter((p) => p.kind === 'v2').map((p) => ({ ...deQ(p.config), name: p.name, sid: p.id }));
  let liste = v2, aktiv = a.essensplan !== undefined ? a.essensplan : null;
  D.essenUmgewandelt = !!a.essen_umgewandelt;
  if (!D.essenUmgewandelt && R.altZeilen) {
    const neu = deUmwandeln(R.plaene || [], R.altZeilen, R.foods || []);
    liste = [...v2, ...neu.filter((n) => !v2.some((x) => x.id === n.id))];
    if (a.essensplan === undefined && s && s.active_plan_id && liste.some((x) => x.id === 'alt' + s.active_plan_id)) aktiv = 'alt' + s.active_plan_id;
    D.essenUmgewandelt = true;
  }
  for (const p of liste) p.id ||= 'p' + p.sid;
  D.mealPlans = { active: liste.some((x) => x.id === aktiv) ? aktiv : null, list: liste };
  const pl = D.mealPlans.list.find((x) => x.id === D.mealPlans.active);
  D.meals = pl && pl.tage[(new Date().getDay() + 6) % 7] ? pl.tage[(new Date().getDay() + 6) % 7].meals.map((m) => ({ ...m })) : [];
  // Essen
  D.food = []; const tag = {};
  for (const r of R.food || []) {
    const q = deQ(r.source).iron2, x = { sid: r.id, tag: r.day, name: r.meal_name || 'Essen', kcal: deR(r.kcal), p: deR(r.protein), c: deR(r.carbs), f: deR(r.fat) };
    if (q) { x.art = q.art; x.time = q.t || ''; x.src = q.src || 'selbst'; if (q.titel) x.titel = q.titel; }
    else { x.alt = true; x.time = ''; x.src = 'alt'; const fn = FN[r.food_id]; x.name = fn ? `${fn}${r.grams ? ` · ${deR(r.grams)} g` : ''}` : (r.meal_name || 'Essen'); }
    (tag[r.day] ||= []).push(x);
    if (r.day === h) {
      const m = q && q.art === 'plan' ? D.meals.find((y) => y.no === q.no && !y.sid) : null;
      if (m) { m.eaten = true; m.sid = r.id; if (m.kcal !== x.kcal) { m.kcal = x.kcal; m.p = x.p; m.c = x.c; m.f = x.f; m.changed = true; } }
      else { x.id = r.id; D.food.push(x); }
    }
  }
  // Wasser
  const wTag = {};
  for (const r of R.drinks || []) (wTag[r.day] ||= []).push(r);
  D.water = (wTag[h] || []).map((r) => +r.ml || 0); D.wasserIds = (wTag[h] || []).map((r) => r.id);
  // vergangene Tage (Nachtragen), Verlauf, Woche
  D.nachtrag ||= {};
  for (const iso of new Set([...Object.keys(tag), ...Object.keys(wTag)])) {
    if (iso >= h) continue;
    const T = (D.nachtrag[iso] ||= { essen: [], wasser: null, training: null });
    T.essen = (tag[iso] || []).map((x) => (x.art === 'plan' ? { ...x, name: x.titel ? `${x.name}: ${x.titel}` : x.name, mahl: x.name } : x));
    const w = wTag[iso] || []; T.wasser = w.length ? w.reduce((s2, r) => s2 + (+r.ml || 0), 0) : null; T.wasser0 = T.wasser; T.wasserZeilen = w.map((r) => ({ id: r.id, ml: +r.ml || 0, name: r.name || 'Wasser' }));
  }
  const summe = (L) => L.reduce((s2, x) => ({ kcal: s2.kcal + x.kcal, p: s2.p + x.p }), { kcal: 0, p: 0 });
  D.verlauf.essen = Object.keys(tag).filter((d) => d < h).sort().map((d) => { const t = summe(tag[d]); return { d, kcal: Math.round(t.kcal), p: Math.round(t.p) }; });
  D.week = [6, 5, 4, 3, 2, 1, 0].map((v) => { const d = deIso(v), t = tag[d] ? summe(tag[d]) : null; return { d: DE_TAG[new Date(d + 'T00:00').getDay()], kcal: t ? Math.round(t.kcal) : null, p: t ? Math.round(t.p) : null }; });
}

// ---------- App → Server ----------
// alt = zuletzt gespeicherter Stand (damit rückgängig gemachte Löschungen neu angelegt werden)
export function essenSoll(D, alt) {
  const h = heuteIso(), A = (alt && alt.essen) || { zeilen: {}, wasser: {}, plaene: {} }, Z = {}, W = {}, P = {};
  const sid = (x, k, bekannt) => { if (!x[k] || (alt && !String(x[k]).startsWith('tmp_') && !(x[k] in bekannt))) x[k] = tmpId(); return x[k]; };   // ohne alten Stand (gleich nach dem Laden): Server-Nummern gelten
  const koerper = (x, tg, extra) => (x.alt ? { day: tg, meal_name: x.name, kcal: x.kcal, protein: x.p, carbs: x.c, fat: x.f }
    : { day: tg, meal_name: x.mahl || x.name, kcal: x.kcal, protein: x.p, carbs: x.c, fat: x.f, source: { iron2: { art: x.art || 'frei', t: x.time || '', src: x.src || 'selbst', ...extra } } });
  // heute: freies Essen
  for (const x of D.food || []) { x.tag ||= h; Z[sid(x, 'sid', A.zeilen)] = koerper(x, x.tag); }
  // heute: abgehakte Mahlzeiten des Plans
  const pl = (D.mealPlans || {}).active || null;
  for (const m of D.meals || []) {
    if (!pl || !m.eaten || m.skipped) { delete m.sid; continue; }
    Z[sid(m, 'sid', A.zeilen)] = { day: m.tag ||= h, meal_name: m.name, kcal: m.kcal, protein: m.p, carbs: m.c, fat: m.f, source: { iron2: { art: 'plan', no: m.no, plan: pl, titel: m.title || '' } } };
  }
  // heute: Wasser (Liste, letzter Eintrag wird zurückgenommen)
  const ids = (D.wasserIds ||= []); ids.length = Math.min(ids.length, (D.water || []).length);
  (D.water || []).forEach((ml, i) => { const o = { id: ids[i] }; W[sid(o, 'id', A.wasser)] = { day: h, ml, name: 'Wasser', count_water: true }; ids[i] = o.id; });
  // vergangene Tage
  for (const [iso, T] of Object.entries(D.nachtrag || {})) {
    if (iso >= h || !T) continue;
    for (const x of T.essen || []) { x.tag ||= iso; if (!x.art && !x.alt) x.art = 'frei'; Z[sid(x, 'sid', A.zeilen)] = koerper(x, iso); }
    // unverändert: alte Einträge bleiben; geändert: alte weg, ein Eintrag mit der neuen Tagesmenge
    if (T.wasser === (T.wasser0 ?? null)) (T.wasserZeilen || []).forEach((r) => { W[r.id] = { day: iso, ml: r.ml, name: r.name, count_water: true }; });
    else if (T.wasser) { const o = { id: T.wasserNeu }; W[sid(o, 'id', A.wasser)] = { day: iso, ml: T.wasser, name: 'Wasser (nachgetragen)', count_water: true }; T.wasserNeu = o.id; }
  }
  // Pläne (neue Form)
  for (const p of (D.mealPlans || {}).list || []) { const { sid: _s, ...cfg } = p; P[sid(p, 'sid', A.plaene)] = { name: p.name, kind: 'v2', config: cfg }; }
  return { zeilen: Z, wasser: W, plaene: P, app: { essensplan: pl, essen_umgewandelt: !!D.essenUmgewandelt } };
}

const deGleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function essenOps(alt, neu) {
  const ops = [];
  for (const [tab, k] of [['meal_plans', 'plaene'], ['food_log', 'zeilen'], ['drink_log', 'wasser']]) {
    const A = alt[k] || {}, N = neu[k];
    for (const [id, b] of Object.entries(N)) {
      if (!(id in A)) ops.push({ m: 'POST', p: tab, b, tmp: id, h: { prefer: 'return=representation' } });
      else if (!deGleich(A[id], b)) ops.push({ m: 'PATCH', p: `${tab}?id=eq.${id}`, b, h: { prefer: 'return=minimal' } });
    }
    for (const id of Object.keys(A)) if (!(id in N)) ops.push({ m: 'DELETE', p: `${tab}?id=eq.${id}`, h: { prefer: 'return=minimal' } });
  }
  return ops;
}
