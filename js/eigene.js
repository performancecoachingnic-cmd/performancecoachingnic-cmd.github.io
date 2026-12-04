// Iron Log – eigene Übungen (Nic 04.12.2026): Name, Gerät, Muskeln mit Anteil (direkt 1 · stark 0,5 · leicht 0,25).
// Gespeichert in settings.app.eigeneUeb (je Konto). Erscheinen in der Übungsbibliothek und lassen sich zum Plan hinzufügen.
// Namen mit eu/EU_ (Vorschau bündelt alles).
import { esc, sheet, closeSheet, toast } from './core.js';
import { MUSKELN } from './pages/plan.js';

export const EU_GERAETE = ['Langhantel', 'Kurzhantel', 'Maschine', 'Kabelzug', 'Körpergewicht', 'Sonstiges'];
const EU_ANTEIL = [[1, 'direkt'], [0.5, 'stark'], [0.25, 'leicht']];
let EU = null;   // Entwurf im offenen Blatt

export const euListe = (D) => D.eigeneUeb || (D.eigeneUeb = []);
export const euFinde = (D, name) => euListe(D).find((u) => u.name.toLowerCase() === String(name || '').trim().toLowerCase());

function euHtml(D) {
  const an = 'background:var(--accent);color:var(--accent-text);border-color:var(--accent)';
  return `<h2>${EU.alt ? 'Eigene Übung ändern' : 'Eigene Übung erstellen'}</h2>
    <div class="field" style="margin-top:12px"><label for="eu_n">Name</label><input id="eu_n" class="input" value="${esc(EU.name)}" placeholder="z. B. Rudern am Baum" autocomplete="off"></div>
    <div class="field" style="margin-top:10px"><label>Gerät</label><div class="row" style="gap:6px;flex-wrap:wrap">${EU_GERAETE.map((g) => `<button class="chip${EU.geraet === g ? ' on' : ''}" data-eug="${esc(g)}" style="${EU.geraet === g ? an : ''}">${g}</button>`).join('')}</div></div>
    <div class="field" style="margin-top:10px"><label>Welche Muskeln trifft sie?</label>
      <div class="small muted">Antippen: direkt → stark → leicht → aus. Mindestens ein Muskel direkt.</div>
      <div class="chips" style="margin-top:6px">${Object.entries(MUSKELN).map(([k, l]) => { const a = EU.mus[k], t = a ? EU_ANTEIL.find((x) => x[0] === a)[1] : '';
        return `<button class="chip${a ? ' on' : ''}${a && a < 1 ? ' part' : ''}" data-eum="${k}" aria-pressed="${!!a}">${l}${a ? ` · ${t}` : ''}</button>`; }).join('')}</div></div>
    <div class="btns" style="margin-top:16px">${EU.alt ? '<button class="btn" id="eu_weg" style="color:var(--bad)">Löschen</button>' : '<button class="btn" data-close>Abbrechen</button>'}<button class="btn primary" id="eu_ok">${EU.zumTag ? 'Speichern und hinzufügen' : 'Speichern'}</button></div>`;
}

// opt: { name, alt (bestehende eigene Übung), zumTag (Text für Knopf), fertig(ueb) }
export function euSheet(D, render, opt = {}) {
  const alt = opt.alt || null;
  EU = { name: alt ? alt.name : opt.name || '', geraet: alt ? alt.geraet : 'Sonstiges', mus: alt ? { ...alt.mus } : {}, alt, zumTag: opt.zumTag, fertig: opt.fertig };
  euZeigen(D, render);
}

function euZeigen(D, render, keep) {
  sheet(euHtml(D), keep);
  const n = document.getElementById('eu_n'); n.oninput = () => { EU.name = n.value; };
  document.querySelectorAll('[data-eug]').forEach((b) => { b.onclick = () => { EU.geraet = b.dataset.eug; euZeigen(D, render, true); }; });
  document.querySelectorAll('[data-eum]').forEach((b) => { b.onclick = () => {
    const k = b.dataset.eum, cur = EU.mus[k], i = EU_ANTEIL.findIndex((x) => x[0] === cur);
    if (cur == null) EU.mus[k] = 1; else if (i < 2) EU.mus[k] = EU_ANTEIL[i + 1][0]; else delete EU.mus[k];
    euZeigen(D, render, true);
  }; });
  document.getElementById('eu_ok').onclick = () => {
    const name = EU.name.trim(), L = euListe(D);
    if (!name) { toast('Bitte einen Namen eintragen'); document.getElementById('eu_n').focus(); return; }
    if (!Object.values(EU.mus).includes(1)) { toast('Mindestens einen Muskel auf „direkt“ stellen'); return; }
    const doppelt = L.find((u) => u !== EU.alt && u.name.toLowerCase() === name.toLowerCase());
    if (doppelt) { toast('Diesen Namen gibt es schon bei deinen Übungen'); return; }
    const u = { name, geraet: EU.geraet, mus: { ...EU.mus } };
    if (EU.alt) Object.assign(EU.alt, u); else L.push(u);
    const fertig = EU.fertig; closeSheet();
    if (fertig) fertig(EU.alt || u); else { render(); toast(EU.alt ? 'Übung gespeichert' : `${name} erstellt`); }
  };
  const weg = document.getElementById('eu_weg');
  if (weg) weg.onclick = () => {
    const L = euListe(D), i = L.indexOf(EU.alt), x = EU.alt; if (i < 0) return;
    L.splice(i, 1); closeSheet(); render(); toast(`${x.name} gelöscht`, () => L.splice(i, 0, x), render);
  };
}
