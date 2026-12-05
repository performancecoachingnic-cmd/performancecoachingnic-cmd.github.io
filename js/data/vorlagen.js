// Iron Log – Trainingsplan-Vorlagen für den Start-Fragebogen (Nic 05.12.2026: „feste Vorlagen“).
// Ein Plan = eine Woche (7 Tage, Montag zuerst), null = Ruhetag. g = Grundübung, i = Isolation.
// Stufe: anfaenger 2 Sätze, fortgeschritten 3 Sätze, profi 3 Sätze und 4 bei den ersten zwei Grundübungen.
// Nur Namen aus der Übungsbibliothek (data/uebungen.js).

const VL_STUDIO = {
  'Ganzkörper A': [['Kniebeuge Langhantel', 'g'], ['Bankdrücken Langhantel', 'g'], ['Latziehen breit', 'g'], ['Rumänisches Kreuzheben', 'g'], ['Seitheben', 'i'], ['Trizepsdrücken Kabel mit Seil', 'i'], ['Kabel-Crunch', 'i']],
  'Ganzkörper B': [['Beinpresse', 'g'], ['Schrägbankdrücken Kurzhantel', 'g'], ['Kabelrudern sitzend', 'g'], ['Beinbeuger sitzend', 'i'], ['Schulterdrücken Kurzhantel', 'g'], ['Kurzhantel-Curl', 'i'], ['Unterarmstütz (Plank)', 'i']],
  'Ganzkörper C': [['Hackenschmidt-Kniebeuge (Maschine)', 'g'], ['Brustpresse Maschine', 'g'], ['Latziehen V-Griff', 'g'], ['Hip Thrust Langhantel', 'g'], ['Face Pull', 'i'], ['Hammercurl', 'i'], ['Wadenheben stehend', 'i']],
  'Oberkörper A': [['Bankdrücken Langhantel', 'g'], ['Langhantelrudern vorgebeugt', 'g'], ['Schulterdrücken Kurzhantel', 'g'], ['Latziehen breit', 'g'], ['Seitheben', 'i'], ['Trizepsdrücken Kabel mit Seil', 'i'], ['Kurzhantel-Curl', 'i']],
  'Unterkörper A': [['Kniebeuge Langhantel', 'g'], ['Rumänisches Kreuzheben', 'g'], ['Beinpresse', 'g'], ['Beinbeuger sitzend', 'i'], ['Wadenheben stehend', 'i'], ['Kabel-Crunch', 'i']],
  'Oberkörper B': [['Schrägbankdrücken Kurzhantel', 'g'], ['Kabelrudern sitzend', 'g'], ['Latziehen V-Griff', 'g'], ['Butterfly', 'i'], ['Face Pull', 'i'], ['Hammercurl', 'i'], ['Trizepsstrecken Kabel über Kopf mit Seil', 'i']],
  'Unterkörper B': [['Hackenschmidt-Kniebeuge (Maschine)', 'g'], ['Hip Thrust Langhantel', 'g'], ['Beinstrecker', 'i'], ['Beinbeuger liegend', 'i'], ['Wadenheben sitzend', 'i'], ['Beinheben hängend', 'i']],
  'Push': [['Bankdrücken Langhantel', 'g'], ['Schrägbankdrücken Kurzhantel', 'g'], ['Schulterdrücken Kurzhantel', 'g'], ['Seitheben', 'i'], ['Butterfly', 'i'], ['Trizepsdrücken Kabel mit Seil', 'i']],
  'Pull': [['Latziehen breit', 'g'], ['Langhantelrudern vorgebeugt', 'g'], ['Kabelrudern sitzend', 'g'], ['Face Pull', 'i'], ['SZ-Curl', 'i'], ['Hammercurl', 'i']],
  'Beine': [['Kniebeuge Langhantel', 'g'], ['Rumänisches Kreuzheben', 'g'], ['Beinpresse', 'g'], ['Beinbeuger sitzend', 'i'], ['Wadenheben stehend', 'i'], ['Kabel-Crunch', 'i']],
};
// Zuhause: Kurzhanteln und eigenes Körpergewicht (keine Bank, keine Stange nötig)
const VL_ZUHAUSE = {
  'Ganzkörper A': [['Kniebeuge Kurzhantel', 'g'], ['Bodendrücken Kurzhantel', 'g'], ['Kurzhantelrudern vorgebeugt', 'g'], ['Kreuzheben gestreckte Beine Kurzhantel', 'g'], ['Seitheben', 'i'], ['Trizeps-Kickback Kurzhantel', 'i'], ['Unterarmstütz (Plank)', 'i']],
  'Ganzkörper B': [['Split Squat Kurzhantel', 'g'], ['Liegestütz', 'g'], ['Kurzhantelrudern einarmig', 'g'], ['Glute Bridge', 'g'], ['Schulterdrücken Kurzhantel', 'g'], ['Hammercurl', 'i'], ['Crunch', 'i']],
  'Ganzkörper C': [['Ausfallschritt Kurzhantel', 'g'], ['Bodendrücken Kurzhantel', 'g'], ['Kurzhantelrudern vorgebeugt neutraler Griff', 'g'], ['Glute Bridge einbeinig', 'g'], ['Arnold Press', 'g'], ['Kurzhantel-Curl', 'i'], ['Wadenheben stehend Kurzhantel', 'i']],
  'Oberkörper A': [['Bodendrücken Kurzhantel', 'g'], ['Kurzhantelrudern vorgebeugt', 'g'], ['Schulterdrücken Kurzhantel', 'g'], ['Kurzhantelrudern einarmig', 'g'], ['Seitheben', 'i'], ['Trizeps-Kickback Kurzhantel', 'i'], ['Kurzhantel-Curl', 'i']],
  'Unterkörper A': [['Kniebeuge Kurzhantel', 'g'], ['Kreuzheben gestreckte Beine Kurzhantel', 'g'], ['Split Squat Kurzhantel', 'g'], ['Glute Bridge', 'g'], ['Wadenheben stehend Kurzhantel', 'i'], ['Unterarmstütz (Plank)', 'i']],
  'Oberkörper B': [['Liegestütz', 'g'], ['Kurzhantelrudern vorgebeugt neutraler Griff', 'g'], ['Arnold Press', 'g'], ['Reverse Flys', 'i'], ['Hammercurl', 'i'], ['Liegestütz eng (Trizeps)', 'i']],
  'Unterkörper B': [['Ausfallschritt rückwärts Kurzhantel', 'g'], ['Glute Bridge einbeinig', 'g'], ['Kniebeuge Kurzhantel', 'g'], ['Kreuzheben gestreckte Beine Kurzhantel', 'g'], ['Wadenheben stehend Kurzhantel', 'i'], ['Crunch', 'i']],
};
// Wochen je Trainingstage (Mo–So)
const VL_WOCHE = {
  studio: {
    2: ['Ganzkörper A', null, null, 'Ganzkörper B', null, null, null],
    3: ['Ganzkörper A', null, 'Ganzkörper B', null, 'Ganzkörper C', null, null],
    4: ['Oberkörper A', 'Unterkörper A', null, 'Oberkörper B', 'Unterkörper B', null, null],
    5: ['Push', 'Pull', 'Beine', null, 'Oberkörper A', 'Unterkörper A', null],
    6: ['Push', 'Pull', 'Beine', 'Push', 'Pull', 'Beine', null],
  },
  zuhause: {
    2: ['Ganzkörper A', null, null, 'Ganzkörper B', null, null, null],
    3: ['Ganzkörper A', null, 'Ganzkörper B', null, 'Ganzkörper C', null, null],
    4: ['Oberkörper A', 'Unterkörper A', null, 'Oberkörper B', 'Unterkörper B', null, null],
    5: ['Oberkörper A', 'Unterkörper A', null, 'Oberkörper B', 'Unterkörper B', 'Ganzkörper C', null],
    6: ['Oberkörper A', 'Unterkörper A', 'Ganzkörper C', 'Oberkörper B', 'Unterkörper B', 'Ganzkörper A', null],
  },
};
const VL_NAME = { 2: 'Ganzkörper 2×', 3: 'Ganzkörper 3×', 4: 'Ober-/Unterkörper 4×', 5: 'Push/Pull/Beine + OK/UK 5×', 6: 'Push/Pull/Beine 6×' };
const VL_NAME_HOME = { 5: 'Ober-/Unterkörper + Ganzkörper 5×', 6: 'Ober-/Unterkörper + Ganzkörper 6×' };

// Plan bauen: { name, days: [{ no, name, rest_day, ex: [{ name, sets, lo, hi, rest, typ }] }] }
export function vorlagePlan(tage, ort, stufe) {
  const n = Math.max(2, Math.min(6, +tage || 3)), o = ort === 'zuhause' ? 'zuhause' : 'studio', U = o === 'zuhause' ? VL_ZUHAUSE : VL_STUDIO;
  const days = VL_WOCHE[o][n].map((t, k) => {
    if (!t) return { no: k + 1, name: 'Ruhetag', rest_day: true, ex: [] };
    let g = 0;
    return { no: k + 1, name: t, rest_day: false, ex: U[t].map(([name, typ]) => {
      const sets = stufe === 'anfaenger' ? 2 : stufe === 'profi' && typ === 'g' && g++ < 2 ? 4 : 3;
      const [lo, hi] = typ === 'g' ? (stufe === 'anfaenger' ? [8, 12] : [6, 10]) : [10, 15];
      return { name, typ, sets, lo, hi, rest: typ === 'g' ? 150 : 90 };
    }) };
  });
  return { name: (o === 'zuhause' && VL_NAME_HOME[n]) || VL_NAME[n] + (o === 'zuhause' ? ' Zuhause' : ''), days };
}
export const VL_ALLE = () => Object.values(VL_STUDIO).concat(Object.values(VL_ZUHAUSE)).flat().map((x) => x[0]);
