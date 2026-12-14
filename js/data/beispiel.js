// Iron Log – Beispieldaten für Entwürfe. Später kommen die echten Daten aus der Datenbank (gleiche Form).
export const BEISPIEL = {
  settings: { kcal: 2800, p: 180, c: 362, f: 70, water_goal_ml: 4000, weigh_time: '07:00' },
  weight: { today: null, last: 82.6 },
  profil: { sex: 'm', cm: 182, alter: 34, akt: 1.55, ziel: 'ab', tempo: 'normal', eigen: null },   // für den Ziel-Rechner
  water: [500, 500, 750],
  // Trainingsplan als Runde (Tag 1–6). rest_sec = Satzpause, wird beim Erstellen des Plans abgefragt (leer = keine Uhr).
  plan: {
    today: 3, skipped: false, override: null, time: '17:30', name: 'Push / Pull / Beine',
    // weitere gespeicherte Pläne (Wechsel in „Plan bearbeiten“)
    others: [{ name: 'Ganzkörper 3×', days: [
      { no: 1, name: 'Ganzkörper A', last: null, ex: [{ name: 'Kniebeuge', mus: { quadriceps: 1, gluteal: 0.5 }, sets: 3, lo: 6, hi: 10, inc: 2.5, rest: 180, last: null }, { name: 'Bankdrücken', mus: { chest: 1, triceps: 0.5, deltoids: 0.5 }, sets: 3, lo: 6, hi: 10, inc: 2.5, rest: 180, last: null }] },
      { no: 2, name: 'Ruhetag', rest_day: true, last: null, ex: [] },
      { no: 3, name: 'Ganzkörper B', last: null, ex: [{ name: 'Rumänisches Kreuzheben', mus: { hamstring: 1, gluteal: 0.5 }, sets: 3, lo: 8, hi: 10, inc: 5, rest: 180, last: null }] } ] }],
    days: [
      { no: 1, name: 'Beine A', last: '2026-11-30', ex: [
        { name: 'Kniebeuge', mus: { quadriceps: 1, gluteal: 0.5, adductors: 0.5, 'lower-back': 0.25 }, sets: 3, lo: 6, hi: 10, inc: 2.5, rest: 180, last: [[100, 8], [100, 7], [100, 7]] },
        { name: 'Beinpresse', mus: { quadriceps: 1, gluteal: 0.5, adductors: 0.25 }, sets: 3, lo: 10, hi: 15, inc: 5, rest: 120, last: [[180, 12], [180, 11], [180, 10]] },
        { name: 'Beinbeuger liegend', mus: { hamstring: 1, calves: 0.25 }, sets: 3, lo: 10, hi: 15, inc: 2.5, rest: 90, last: [[45, 12], [45, 12], [45, 11]] },
        { name: 'Wadenheben', mus: { calves: 1 }, sets: 4, lo: 12, hi: 20, inc: 5, rest: null, last: [[80, 15], [80, 14], [80, 14], [80, 13]] } ] },
      { no: 2, name: 'Pull A', last: '2026-12-01', ex: [
        { name: 'Klimmzüge', mus: { 'upper-back': 1, biceps: 0.5, forearm: 0.25 }, sets: 3, lo: 6, hi: 10, inc: 2.5, rest: 150, last: [[0, 9], [0, 8], [0, 7]] },
        { name: 'Rudern Kabel', mus: { 'upper-back': 1, trapezius: 0.5, biceps: 0.5 }, sets: 3, lo: 8, hi: 12, inc: 5, rest: 120, last: [[70, 12], [70, 11], [70, 10]] },
        { name: 'Latzug eng', mus: { 'upper-back': 1, biceps: 0.5 }, sets: 3, lo: 10, hi: 12, inc: 5, rest: 90, last: [[65, 12], [65, 12], [65, 11]] },
        { name: 'Bizepscurls KH', mus: { biceps: 1, forearm: 0.25 }, sets: 3, lo: 10, hi: 15, inc: 2, rest: null, last: [[16, 12], [16, 11], [16, 10]] } ] },
      { no: 3, name: 'Push A', last: '2026-11-26', ex: [
        { name: 'Bankdrücken', mus: { chest: 1, triceps: 0.5, deltoids: 0.5 }, sets: 3, lo: 8, hi: 12, inc: 2.5, rest: 180, last: [[77.5, 10], [77.5, 9], [75, 10]] },
        { name: 'Schrägbank KH', mus: { chest: 1, deltoids: 0.5, triceps: 0.25 }, sets: 3, lo: 8, hi: 12, inc: 2, rest: 120, last: [[30, 12], [30, 12], [30, 12]] },
        { name: 'Schulterdrücken Maschine', mus: { deltoids: 1, triceps: 0.5 }, sets: 3, lo: 8, hi: 12, inc: 5, rest: 120, last: [[60, 10], [60, 9], [60, 8]] },
        { name: 'Seitheben Kabel', mus: { deltoids: 1, trapezius: 0.25 }, sets: 3, lo: 12, hi: 15, inc: 1.25, rest: 90, last: [[10, 15], [10, 14], [10, 13]] },
        { name: 'Brustpresse', mus: { chest: 1, triceps: 0.5, deltoids: 0.25 }, sets: 2, lo: 10, hi: 12, inc: 5, rest: 90, fs: true, last: [[0, 12], [0, 11]] },
        { name: 'Trizeps Pushdown', mus: { triceps: 1 }, sets: 3, lo: 10, hi: 15, inc: 2.5, rest: null, last: [[35, 13], [35, 12], [35, 12]] } ] },
      { no: 4, name: 'Beine B', last: '2026-11-27', ex: [
        { name: 'Rumänisches Kreuzheben', mus: { hamstring: 1, gluteal: 0.5, 'lower-back': 0.5 }, sets: 3, lo: 8, hi: 10, inc: 5, rest: 180, last: [[110, 8], [110, 8], [110, 7]] },
        { name: 'Hackenschmidt', mus: { quadriceps: 1, gluteal: 0.5 }, sets: 3, lo: 8, hi: 12, inc: 5, rest: 150, last: [[90, 10], [90, 9], [90, 9]] },
        { name: 'Beinstrecker', mus: { quadriceps: 1 }, sets: 3, lo: 12, hi: 15, inc: 5, rest: 90, last: [[60, 15], [60, 13], [60, 12]] } ] },
      { no: 5, name: 'Pull B', last: '2026-11-28', ex: [
        { name: 'Rudern LH', mus: { 'upper-back': 1, trapezius: 0.5, 'lower-back': 0.25, biceps: 0.5 }, sets: 3, lo: 6, hi: 10, inc: 2.5, rest: 150, last: [[80, 9], [80, 8], [80, 8]] },
        { name: 'Face Pulls', mus: { deltoids: 1, trapezius: 0.5, 'upper-back': 0.25 }, sets: 3, lo: 12, hi: 20, inc: 2.5, rest: 60, last: [[25, 16], [25, 15], [25, 15]] },
        { name: 'Hammercurls', mus: { biceps: 1, forearm: 0.5 }, sets: 3, lo: 10, hi: 12, inc: 2, rest: null, last: [[18, 10], [18, 10], [18, 9]] } ] },
      { no: 6, name: 'Ruhetag', rest_day: true, last: null, ex: [] },
    ],
  },
  session: null,      // läuft: { day, started, finished, sets: { Übung: [ { w, r } | { skip: true } ] }, extra: {} }
  notes: { 'Schulterdrücken Maschine': 'Sitz Stufe 4, Griff mittig' },
  // Essen: mehrere Pläne (einer aktiv, oder keiner = nur tracken). Jeder Plan = 7 Tage (Mo–So), Zutaten mit festen Mengen.
  // Die Einkaufsliste wird daraus exakt berechnet (Summe der Woche, keine Packungsgrößen).
  mealPlans: { active: 'aufbau', list: [] },
  food: [
    { id: 1, time: '15:10', name: 'Cappuccino mit Hafermilch', kcal: 110, p: 3, c: 12, f: 5, src: 'beschreibung' },
  ],
  week: [
    { d: 'Do', kcal: 2760, p: 182 }, { d: 'Fr', kcal: 2910, p: 176 }, { d: 'Sa', kcal: 3150, p: 160 }, { d: 'So', kcal: 2480, p: 171 },
    { d: 'Mo', kcal: 2820, p: 185 }, { d: 'Di', kcal: 2790, p: 179 }, { d: 'Mi', kcal: null, p: null },
  ],
  meals: [],
  // Mehr: persönliche Einträge und Einstellungen
  // woche = die 6 Tage vor heute, ältester zuerst (1 = genommen)
  supps: [{ id: 1, name: 'Kreatin', menge: '5 g', zeit: 'morgens', heute: true, woche: [1, 1, 1, 1, 0, 1] }, { id: 2, name: 'Vitamin D3', menge: '2.000 IE', zeit: 'morgens', heute: true, woche: [1, 1, 1, 1, 1, 1] }, { id: 3, name: 'Omega-3', menge: '2 Kapseln', zeit: 'abends', heute: false, woche: [1, 0, 1, 1, 0, 1] }, { id: 4, name: 'Magnesium', menge: '400 mg', zeit: 'abends', heute: false, woche: [1, 1, 0, 1, 1, 1] },
    { id: 5, name: 'Vitamin B12', menge: '1 ml (1 mg)', art: 'injektion', inj: true, uhr: '19:30', zeit: 'abends', tage: [1, 4], heute: false, woche: [] },
    { id: 6, name: 'Vitamin D Depot', menge: '1 ml (20.000 IE)', art: 'injektion', inj: true, uhr: '08:00', zeit: 'morgens', tage: [1, 2, 3, 4, 5, 6, 7], alle: 14, anker: '2026-12-07', heute: false, woche: [] }],
  // Erinnerungen (Mitteilung aufs Handy). Zeiten kommen aus Wiegezeit, Training, Essensplan und Supplements.
  erinnerungen: { wiegen: { an: true }, training: { an: true, vorher: 30 }, mahlzeiten: { an: false }, wasser: { an: true, alle: 2, von: '08:00', bis: '20:00' }, supps: { an: true } },
  einheitenGesamt: 65,   // heutige Mahlzeiten des aktiven Plans (mit Abhak-Stand)
};

// ---------- Beispiel-Pläne ----------
// bz('250 g Skyr|100 g TK-Beeren|Salz, Pfeffer'): Zutat ohne Menge = Vorrat (Gewürze), nicht in der Einkaufsliste
const bz = (t) => t.split('|').map((x) => { const r = x.match(/^(\d+)\s*(g|ml|Stk)\s+(.+)$/); return r ? { m: +r[1], e: r[2], n: r[3] } : { m: null, e: '', n: x }; });
const bm = (no, time, name, title, [kcal, p, c, f], z, steps) => ({ no, time, name, title, kcal, p, c, f, z: bz(z), steps });
const AUF = {
  fr: () => bm(1, '07:30', 'Frühstück', 'Proteinshake mit Haferflocken', [540, 48, 62, 10], '40 g Proteinpulver|60 g Haferflocken|300 ml Milch 1,5 %|1 Stk Banane', ['Alles in den Mixer geben.', '30 Sekunden mixen.', 'Sofort trinken.']),
  s1: () => bm(2, '10:00', 'Snack', 'Skyr mit Beeren', [220, 25, 24, 2], '250 g Skyr|100 g TK-Beeren', ['Beeren antauen lassen.', 'Unter den Skyr rühren.']),
  miA: () => bm(3, '12:30', 'Mittagessen', 'Hähnchen-Reis-Bowl', [720, 55, 80, 18], '180 g Hähnchenbrust|90 g Reis|300 g Brokkoli|10 ml Olivenöl|Salz, Pfeffer, Paprikapulver', ['Reis nach Packung kochen.', 'Hähnchen würfeln und würzen.', 'In Öl 6–8 Minuten scharf anbraten.', 'Brokkoli 5 Minuten dämpfen.', 'Alles in die Schüssel geben.']),
  miB: () => bm(3, '12:30', 'Mittagessen', 'Puten-Nudeln mit Tomatensoße', [650, 62, 82, 7], '180 g Putenbrust|100 g Vollkornnudeln|300 g Zucchini|200 g passierte Tomaten|Salz, Oregano', ['Nudeln nach Packung kochen.', 'Pute würfeln und anbraten.', 'Zucchini dazu, 4 Minuten braten.', 'Tomaten dazu, 5 Minuten köcheln.', 'Mit den Nudeln mischen.']),
  s2: () => bm(4, '16:00', 'Snack', 'Reiswaffeln mit Putenbrust', [300, 30, 36, 4], '4 Stk Reiswaffeln|100 g Putenbrust-Aufschnitt', ['Putenbrust auf die Waffeln legen.']),
  abA: () => bm(5, '19:30', 'Abendessen', 'Rinderhack-Pfanne mit Kartoffeln', [780, 60, 90, 20], '200 g Rinderhack 5 %|350 g Kartoffeln|150 g Paprika|150 g Zucchini|1 Stk Zwiebel|Kräuter, Salz, Pfeffer', ['Kartoffeln würfeln und 15 Minuten kochen.', 'Hack krümelig anbraten.', 'Gemüse dazu, 5 Minuten braten.', 'Kartoffeln unterheben und würzen.']),
  abB: () => bm(5, '19:30', 'Abendessen', 'Lachs mit Kartoffeln und Bohnen', [750, 50, 79, 24], '180 g Lachs|400 g Kartoffeln|300 g grüne Bohnen|Zitrone, Salz, Dill', ['Kartoffeln 20 Minuten kochen.', 'Bohnen 6 Minuten dämpfen.', 'Lachs auf der Haut 4 Minuten braten, wenden, 2 Minuten.', 'Mit Zitrone und Dill anrichten.']),
};
// Di, Do, Sa = Variante A; Mo, Mi, Fr, So = Variante B
const aufbauTage = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ meals: i % 2 ? [AUF.fr(), AUF.s1(), AUF.miA(), AUF.s2(), AUF.abA()] : [AUF.fr(), AUF.s1(), AUF.miB(), AUF.s2(), AUF.abB()] }));
const diaetTag = () => ({ meals: [
  bm(1, '07:30', 'Frühstück', 'Proteinshake mit Beeren', [420, 45, 40, 8], '40 g Proteinpulver|300 ml Milch 1,5 %|150 g TK-Beeren', ['Alles in den Mixer geben.', '30 Sekunden mixen.', 'Sofort trinken.']),
  bm(2, '12:30', 'Mittagessen', 'Hähnchen mit Reis und Brokkoli', [650, 55, 70, 14], '170 g Hähnchenbrust|75 g Reis|300 g Brokkoli', ['Reis kochen.', 'Hähnchen anbraten.', 'Brokkoli dämpfen.']),
  bm(3, '16:00', 'Snack', 'Skyr mit Haferflocken', [380, 35, 45, 5], '300 g Skyr|40 g Haferflocken', ['Verrühren.']),
  bm(4, '19:30', 'Abendessen', 'Lachs mit Kartoffeln', [850, 55, 75, 33], '180 g Lachs|350 g Kartoffeln|300 g grüne Bohnen', ['Kartoffeln kochen.', 'Lachs braten.', 'Bohnen dämpfen.']),
] });
BEISPIEL.mealPlans.list = [
  { id: 'aufbau', name: 'Aufbau', ziel: { kcal: 2800, p: 180, c: 362, f: 70 }, tage: aufbauTage },
  { id: 'diaet', name: 'Diät', ziel: { kcal: 2300, p: 190, c: 230, f: 60 }, tage: [0, 1, 2, 3, 4, 5, 6].map(diaetTag) },
];
// heute: Frühstück und erster Snack schon abgehakt
BEISPIEL.meals = aufbauTage[(new Date().getDay() + 6) % 7].meals.map((m) => ({ ...m }));
BEISPIEL.meals[0].eaten = true; BEISPIEL.meals[1].eaten = true;

// ---------- Verlauf für „Fortschritt“ (Beispiel, deterministisch erzeugt) ----------
const bRausch = (i) => Math.sin(i * 12.9898) * 43758.5453 % 1;
const bHeute = new Date(); bHeute.setHours(0, 0, 0, 0);
const bTag = (vor) => { const d = new Date(bHeute); d.setDate(d.getDate() - vor); return d.toISOString().slice(0, 10); };
BEISPIEL.verlauf = {
  start: { datum: bTag(84), kg: 87.4 },
  // 84 Tage Morgengewicht, ca. -0,4 kg pro Woche mit Wasserschwankung
  gewicht: Array.from({ length: 84 }, (_, i) => ({ d: bTag(84 - i), kg: Math.round((87.4 - i * 0.058 + bRausch(i) * 0.55 + (i % 7 === 0 ? 0.3 : 0)) * 10) / 10 })),
  // geschätztes 1RM (Epley) je Woche, 12 Wochen, älteste zuerst
  kraft: {
    'Bankdrücken': [90.5, 91, 91, 92.5, 93, 93, 94.5, 95, 95, 96.5, 97, 98.5],
    'Kniebeuge': [118, 120, 121, 121, 123.5, 125, 125, 126, 128.5, 128.5, 130, 131],
    'Rumänisches Kreuzheben': [126, 128, 130, 130, 131, 133, 135, 135, 136, 138, 138, 139],
    'Rudern LH': [96, 96, 97.5, 98, 98, 100, 100, 101, 101, 102, 103.5, 104],
    'Schulterdrücken Maschine': [74, 75, 75, 76, 76, 77.5, 78, 78, 78, 78, 78, 80],
  },
  // Einheiten und Sätze je Woche, 12 Wochen, älteste zuerst; aktuelle Woche läuft noch
  training: [[4, 64], [5, 80], [5, 81], [3, 50], [5, 82], [5, 84], [4, 66], [5, 85], [5, 86], [6, 99], [5, 84], [2, 30]],
  // Ernährung: 84 Tage kcal und Protein, ältester zuerst
  essen: Array.from({ length: 84 }, (_, i) => ({ kcal: Math.round(2800 + bRausch(i + 7) * 260 + (i % 7 === 5 ? 380 : 0)), p: Math.round(178 + bRausch(i + 3) * 16) })),
};
// Kraftverlauf für alle Übungen des aktuellen Plans mit Gewicht (aus den letzten Sätzen, Epley) und aus früheren Plänen
(() => {
  const K = BEISPIEL.verlauf.kraft;
  for (const d of BEISPIEL.plan.days) for (const e of d.ex) {
    if (K[e.name] || !e.last || !e.last.some(([w]) => w > 0)) continue;
    const jetzt = Math.max(...e.last.map(([w, r]) => w * (1 + r / 30)));
    K[e.name] = Array.from({ length: 12 }, (_, i) => Math.round(jetzt * (1 - (11 - i) * 0.006 + (bRausch(i + e.name.length) * 0.008)) * 2) / 2);
  }
  K['Kreuzheben'] = [150, 152.5, 152.5, 155, 157.5, 157.5, 160, 160, 162.5, 162.5, 165, 165];
  K['Klimmzüge'] = [6, 6, 7, 7, 7, 8, 7, 8, 8, 9, 9, 9];   // Körpergewicht: beste Wiederholungen je Woche
  BEISPIEL.verlauf.kraftWdh = ['Klimmzüge'];
  K['Military Press'] = [58, 58, 59, 60, 60, 61, 61, 62.5, 62.5, 63, 63, 64];
})();
BEISPIEL.weight.last = BEISPIEL.verlauf.gewicht[BEISPIEL.verlauf.gewicht.length - 1].kg;
