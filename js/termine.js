// Iron Log – Erinnerungs-Termine der nächsten 7 Tage (Nic 04.12.2026).
// Die App rechnet sie aus und speichert sie in settings.app.push, der Server schickt sie zur Uhrzeit als Mitteilung
// (nur wenn noch nicht erledigt). Form je Termin: [uhrzeit, art, titel, text, ref].
import { planTagAm, heuteIso } from './daten_training.js';
import { dsFaellig } from './daten_supps.js';
import { prepAm } from './daten_essen.js';

const TM_TAGE = 7;   // App wird meist täglich geöffnet; hält die gespeicherten Einstellungen klein
const tmPlus = (hm, n) => { if (!/^\d\d:\d\d$/.test(hm || '')) return null; const [h, m] = hm.split(':').map(Number), t = Math.max(0, Math.min(1439, h * 60 + m + n)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const tmTag = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const tmWt = (iso) => (new Date(iso + 'T12:00:00').getDay() + 6) % 7;   // 0 = Montag (wie die Essenspläne)
const tmZeiten = ['morgens', 'mittags', 'abends', 'vor dem Training', 'nach dem Training'];

// Trainingstag an einem Datum: { no, name } oder null (Ruhetag, ausgefallen, kein Plan)
function tmTraining(D, iso) {
  const P = D.plan || {}, rot = P.rot, tage = P.days || [];
  if (!rot || !tage.length) return null;
  let no = planTagAm(rot, tage.length, iso);
  if (rot.tausch && rot.tausch.datum === iso) no = rot.tausch.no;
  const d = no && tage.find((x) => x.no === no);
  return d && !d.rest_day ? { no: d.no, name: d.name } : null;
}

export function termine(D) {
  const E = D.erinnerungen || {}, S = D.settings || {}, h = heuteIso(), out = {};
  const pl = (D.mealPlans && D.mealPlans.list || []).find((x) => x.id === D.mealPlans.active) || null;
  const trZeit = /^\d\d:\d\d$/.test(D.plan && D.plan.time || '') ? D.plan.time : null;
  for (let i = 0; i < TM_TAGE; i++) {
    const d = tmTag(h, i), L = [], tr = tmTraining(D, d);
    const wt = D.start && D.start.wiegetage;   // Wiege-Tage (Mo = 0), ohne Angabe täglich
    if (E.wiegen && E.wiegen.an && S.weigh_time && (!Array.isArray(wt) || wt.includes(tmWt(d)))) L.push([S.weigh_time, 'wiegen', '⚖️ Wiegen', 'Morgens nüchtern, nach der Toilette', '']);
    if (E.training && E.training.an && tr && trZeit) {
      const v = +E.training.vorher || 0;
      L.push([tmPlus(trZeit, -v), 'training', `🏋️ Training: ${tr.name}`, v ? `In ${v} Minuten geht's los (Tag ${tr.no})` : `Jetzt geht's los (Tag ${tr.no})`, String(tr.no)]);
    }
    const mp = prepAm(D, d), weg = new Set(mp.filter((p) => p.ersetzt != null).map((p) => +p.ersetzt));   // Meal Prep ersetzt ggf. eine Plan-Mahlzeit
    if (E.mahlzeiten && E.mahlzeiten.an) for (const p of mp) if (/^\d\d:\d\d$/.test(p.time || '')) L.push([p.time, 'mahlzeit', `🍽️ ${p.name}`, `${p.title || 'Meal Prep'}${p.kcal ? ` · ${p.kcal} kcal` : ''}`.slice(0, 120), `prep:${p.id}`]);
    if (E.mahlzeiten && E.mahlzeiten.an && pl && pl.tage && pl.tage[tmWt(d)]) {
      for (const m of pl.tage[tmWt(d)].meals || []) if (/^\d\d:\d\d$/.test(m.time || '') && !weg.has(+m.no)) L.push([m.time, 'mahlzeit', `🍽️ ${m.name}`, `${m.title || 'Mahlzeit'}${m.kcal ? ` · ${m.kcal} kcal` : ''}`.slice(0, 120), String(m.no)]);
    }
    if (E.wasser && E.wasser.an) {
      const alle = Math.max(1, +E.wasser.alle || 2) * 60, von = tmPlus(E.wasser.von || '08:00', 0), bis = tmPlus(E.wasser.bis || '20:00', 0);
      if (von && bis) for (let t = von; t && t <= bis; t = tmPlus(t, alle)) { L.push([t, 'wasser', '💧 Wasser trinken', 'Ein großes Glas jetzt, dann bleibst du im Plan', '']); if (t === '23:59') break; }
    }
    if (E.supps && E.supps.an) {
      const uhr = { morgens: tmPlus(S.weigh_time, 15), mittags: '12:30', abends: '20:00', 'vor dem Training': tr && trZeit && tmPlus(trZeit, -30), 'nach dem Training': tr && trZeit && tmPlus(trZeit, 90) };
      for (const z of tmZeiten) {
        const X = (D.supps || []).filter((x) => !x.inj && x.zeit === z && dsFaellig(x, d));
        if (!uhr[z] || !X.length) continue;
        L.push([uhr[z], 'supps', `💊 Supplements ${z}`, X.map((x) => x.name).join(', ').slice(0, 120), X.map((x) => x.sid || x.id).filter((v) => /^\d+$/.test(String(v))).join(',')]);
      }
      for (const x of (D.supps || []).filter((y) => y.inj && /^\d\d:\d\d/.test(y.uhr || '') && dsFaellig(y, d))) L.push([x.uhr.slice(0, 5), 'supps', `💉 ${x.name}`, x.menge || 'Injektion', String(x.sid || x.id)]);
    }
    // gleiche Uhrzeit und Art nur einmal; Wasser entfällt, wenn zur selben Zeit schon eine Mahlzeit kommt
    const mz = new Set(L.filter((x) => x[1] === 'mahlzeit').map((x) => x[0])), seen = new Set();
    out[d] = L.filter((x) => x[0] && !(x[1] === 'wasser' && mz.has(x[0])) && !seen.has(x[0] + x[1] + x[4]) && seen.add(x[0] + x[1] + x[4])).sort((a, b) => a[0].localeCompare(b[0]));
  }
  return { tage: out };
}
