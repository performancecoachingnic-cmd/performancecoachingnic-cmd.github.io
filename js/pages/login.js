// Iron Log – Anmeldung: E-Mail eingeben, 6-stelligen Code aus der Mail eintippen, fertig (kein Passwort).
// Der Server gibt danach den Geräteschlüssel des Kontos zurück; er liegt nur im Gerät (localStorage).
// In der Vorschau (window.IRONLOG_DEMO) wird keine Mail gesendet: jeder 6-stellige Code geht.
import { esc } from '../core.js';
import { API_STANDARD } from '../api.js';
import { datenLoeschenLokal } from '../daten.js';

const L = { schritt: 'mail', email: '', fehler: '', laeuft: false, warte: 0, ok: false };
// Einwilligung Gesundheitsdaten (Art. 9 DSGVO, Nic 05.12.2026): Häkchen bei der Anmeldung, Zeitpunkt in settings.app.einwilligung
export const EINW_FASSUNG = 'datenschutz-2026-12';
const EINW_TEXT = 'Ich willige ein, dass Iron Log meine Gesundheitsdaten (z. B. Gewicht, Körpermaße, Essen, Fotos) wie in der <a href="datenschutz.html" style="color:var(--accent)">Datenschutzerklärung</a> beschrieben speichert und verarbeitet. Widerruf jederzeit möglich, z. B. durch Löschen des Kontos.';
const einwBox = (id, an) => `<label for="${id}" style="display:flex;gap:10px;align-items:flex-start;margin-top:14px;font-size:var(--fs-small);line-height:1.45;cursor:pointer"><input id="${id}" type="checkbox" ${an ? 'checked' : ''} style="width:22px;height:22px;flex:none;margin:0;accent-color:var(--accent)"><span>${EINW_TEXT}</span></label>`;
let lTimer = null;
const lDemo = () => !!window.IRONLOG_DEMO;
const lApi = () => (localStorage.getItem('ironlog_api') || API_STANDARD).replace(/\/$/, '');
export const angemeldet = () => { try { return !!localStorage.getItem('ironlog_key'); } catch (e) { return false; } };
export function abmelden() { try { localStorage.removeItem('ironlog_key'); localStorage.removeItem('ironlog_tour'); localStorage.removeItem('ironlog_email'); datenLoeschenLokal(); } catch (e) { /* kein Speicher */ } Object.assign(L, { schritt: 'mail', fehler: '' }); }

async function lPost(pfad, body) {
  if (lDemo()) { await new Promise((r) => setTimeout(r, 400)); return pfad === 'pruefen' ? { ok: true, key: 'bb_vorschau0000000000000000', neu: true } : { ok: true }; }
  const r = await fetch(`${lApi()}/auth/v1/${pfad}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (!r) throw new Error('Keine Verbindung. Bitte Internet prüfen.');
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || `Fehler ${r.status}`);
  return j;
}

export function loginView() {
  const logo = `<svg width="76" height="76" viewBox="0 0 512 512" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a7bff"/><stop offset="1" stop-color="#0b4fb3"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#lg)"/><g stroke="#fff" stroke-width="34" stroke-linecap="round" fill="none"><path d="M92 210v92M150 170v172M362 170v172M420 210v92M150 256h212"/></g></svg>`;
  const kopf = `<div style="text-align:center;padding:calc(48px + env(safe-area-inset-top)) 20px 26px;background:var(--head);color:var(--head-text)">
    ${logo}<div style="font:700 40px/1 var(--font-head);letter-spacing:.08em;margin-top:14px">IRON LOG</div>
    <div style="color:#aab3bb;margin-top:6px">Training, Essen und Fortschritt an einem Ort.</div></div>`;
  const fehler = L.fehler ? `<div role="alert" style="color:var(--bad);font-size:var(--fs-small);margin-top:8px">${esc(L.fehler)}</div>` : '';
  const inhalt = L.schritt === 'mail'
    ? `<h2 style="font:700 22px/1.1 var(--font-head);text-transform:uppercase;letter-spacing:.04em">Anmelden</h2>
      <div class="muted" style="margin:4px 0 14px">Gib deine E-Mail ein. Du bekommst einen Code, kein Passwort nötig. Neu hier? Dann wird dein Konto dabei angelegt.</div>
      <label for="l_mail" class="small muted">E-Mail</label>
      <input id="l_mail" class="input" type="email" inputmode="email" autocomplete="email" placeholder="name@beispiel.de" value="${esc(L.email)}" style="margin-top:4px;min-height:48px;font-size:17px">
      ${einwBox('l_ok', L.ok)}
      ${fehler}
      <button class="btn primary block" data-l="code" style="margin-top:14px;min-height:50px;font-size:16px" ${L.laeuft ? 'disabled' : ''}>${L.laeuft ? 'Wird gesendet …' : 'Code senden'}</button>`
    : `<h2 style="font:700 22px/1.1 var(--font-head);text-transform:uppercase;letter-spacing:.04em">Code eingeben</h2>
      <div class="muted" style="margin:4px 0 14px">Wir haben einen 6-stelligen Code an <b>${esc(L.email)}</b> geschickt. Schau auch im Spam-Ordner.${lDemo() ? '<br><b>Vorschau:</b> jeder 6-stellige Code geht.' : ''}</div>
      <input id="l_code" class="input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" aria-label="6-stelliger Code"
        style="min-height:60px;font:700 30px/1 var(--font);letter-spacing:.5em;text-align:center;padding-left:.5em">
      ${fehler}
      <button class="btn primary block" data-l="pruefen" style="margin-top:14px;min-height:50px;font-size:16px" ${L.laeuft ? 'disabled' : ''}>${L.laeuft ? 'Prüfe …' : 'Anmelden'}</button>
      <div class="row" style="justify-content:space-between;margin-top:12px">
        <button class="btn ghost small" data-l="zurueck">Andere E-Mail</button>
        <button class="btn ghost small" data-l="nochmal" ${L.warte > 0 ? 'disabled' : ''}>${L.warte > 0 ? `Neuer Code in ${L.warte} s` : 'Neuen Code senden'}</button>
      </div>`;
  return `${kopf}<div style="padding:20px 18px">${inhalt}
    <div class="small muted" style="margin-top:26px;text-align:center"><a href="datenschutz.html" style="color:inherit">Datenschutz</a> · <a href="impressum.html" style="color:inherit">Impressum</a></div></div>`;
}

export function loginNach(fertig, zeichne) {
  const m = document.getElementById('l_mail'), c = document.getElementById('l_code');
  if (m) { m.focus(); m.onkeydown = (e) => { if (e.key === 'Enter') document.querySelector('[data-l=code]').click(); }; }
  if (c) {
    c.focus();
    c.oninput = () => { c.value = c.value.replace(/\D/g, '').slice(0, 6); if (c.value.length === 6) document.querySelector('[data-l=pruefen]').click(); };
  }
}

function lWarten(zeichne) {
  L.warte = 60; clearInterval(lTimer);
  lTimer = setInterval(() => { L.warte--; const b = document.querySelector('[data-l=nochmal]'); if (b) { b.disabled = L.warte > 0; b.textContent = L.warte > 0 ? `Neuer Code in ${L.warte} s` : 'Neuen Code senden'; } if (L.warte <= 0) clearInterval(lTimer); }, 1000);
}

export async function loginAktion(el, fertig, zeichne) {
  const a = el.dataset.l;
  if (a === 'code' || a === 'nochmal') {
    if (a === 'code') { L.email = (document.getElementById('l_mail').value || '').trim().toLowerCase(); L.ok = !!(document.getElementById('l_ok') || {}).checked; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(L.email)) { L.fehler = 'Bitte eine gültige E-Mail-Adresse eingeben.'; return zeichne(); }
    if (!L.ok) { L.fehler = 'Bitte setz das Häkchen zur Einwilligung, sonst kann Iron Log deine Daten nicht speichern.'; return zeichne(); }
    L.fehler = ''; L.laeuft = true; zeichne();
    try { await lPost('code', { email: L.email }); L.schritt = 'code'; lWarten(zeichne); } catch (e) { L.fehler = e.message; }
    L.laeuft = false; zeichne();
  }
  if (a === 'pruefen') {
    const code = (document.getElementById('l_code').value || '').replace(/\D/g, '');
    if (code.length !== 6) { L.fehler = 'Der Code hat 6 Ziffern.'; return zeichne(); }
    L.fehler = ''; L.laeuft = true; zeichne();
    try {
      const r = await lPost('pruefen', { email: L.email, code });
      localStorage.setItem('ironlog_key', r.key); localStorage.setItem('ironlog_email', L.email); localStorage.setItem('ironlog_einw', new Date().toISOString());   // wird nach dem Laden ins Konto geschrieben
      if (!localStorage.getItem('ironlog_api')) localStorage.setItem('ironlog_api', lApi());
      L.laeuft = false; clearInterval(lTimer); fertig(r.neu); return;
    } catch (e) { L.fehler = e.message; }
    L.laeuft = false; zeichne();
  }
  if (a === 'zurueck') { L.schritt = 'mail'; L.fehler = ''; zeichne(); }
}

// Nach dem Laden vom Server: Einwilligung vorhanden? Sonst aus der Anmeldung übernehmen oder einmal fragen (bestehende Konten).
export function einwPruefen(D, zeichne, weiter, abmelden) {
  let neu = null; try { neu = localStorage.getItem('ironlog_einw'); } catch (e) { /* kein Speicher */ }
  if (D.einwilligung) { if (neu) try { localStorage.removeItem('ironlog_einw'); } catch (e) { /* egal */ } return weiter(); }
  if (neu) { D.einwilligung = { zeit: neu, fassung: EINW_FASSUNG, weg: 'anmeldung' }; try { localStorage.removeItem('ironlog_einw'); } catch (e) { /* egal */ } zeichne(); return weiter(); }
  if (document.getElementById('einw')) return;
  const el = document.createElement('div'); el.id = 'einw'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.style.cssText = 'position:fixed;inset:0;z-index:200;background:var(--bg);overflow:auto;-webkit-overflow-scrolling:touch';
  el.innerHTML = `<div style="background:var(--head);color:var(--head-text);padding:calc(22px + env(safe-area-inset-top)) 20px 18px"><div style="font:700 26px/1.1 var(--font-head);text-transform:uppercase;letter-spacing:.04em">Kurz bestätigen</div><div style="color:#aab3bb;margin-top:6px">Einmalig, dann geht's weiter.</div></div>
    <div style="padding:18px 18px calc(30px + env(safe-area-inset-bottom))"><section class="card" style="padding:14px 16px">
      <div>Iron Log hat jetzt eine <a href="datenschutz.html" style="color:var(--accent)">Datenschutzerklärung</a>. Damit deine Einträge weiter gespeichert werden dürfen, brauche ich einmal deine Einwilligung.</div>
      ${einwBox('einw_ok', false)}
      <div id="einw_f" role="alert" style="color:var(--bad);font-size:var(--fs-small);margin-top:8px"></div>
      <button class="btn primary block" id="einw_ja" style="margin-top:12px;min-height:50px;font-size:16px">Weiter</button>
      <button class="btn ghost block" id="einw_nein" style="margin-top:8px">Nicht einwilligen und abmelden</button></section></div>`;
  document.body.appendChild(el);
  el.querySelector('#einw_ja').onclick = () => {
    if (!el.querySelector('#einw_ok').checked) { el.querySelector('#einw_f').textContent = 'Bitte setz das Häkchen.'; return; }
    D.einwilligung = { zeit: new Date().toISOString(), fassung: EINW_FASSUNG, weg: 'nachtraeglich' }; el.remove(); zeichne(); weiter();
  };
  el.querySelector('#einw_nein').onclick = () => { el.remove(); abmelden(); };
}

// Konto endgültig löschen (Nic 05.12.2026): Server löscht alle Daten dieses Schlüssels, danach lokal abmelden
export async function kontoLoeschen() {
  if (window.IRONLOG_DEMO) { abmelden(); return; }
  const r = await fetch(`${lApi()}/auth/v1/loeschen`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-key': localStorage.getItem('ironlog_key') || '' }, body: JSON.stringify({ bestaetigung: 'LOESCHEN' }) }).catch(() => null);
  if (!r) throw new Error('Keine Verbindung. Bitte Internet prüfen und noch mal versuchen.');
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.message || 'Löschen hat nicht geklappt. Bitte noch mal versuchen.');
  abmelden(); try { localStorage.removeItem('ironlog_einw'); localStorage.removeItem('ironlog_api'); } catch (e) { /* egal */ }
}
