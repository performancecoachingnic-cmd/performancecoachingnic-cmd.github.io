// Verbindung zum Server (Cloudflare Worker ironlog-api). Die Adresse ist öffentlich; der Geräteschlüssel
// (nach der Anmeldung) liegt nur im Browser (localStorage), nie im Code. In der Vorschau: Beispiel-Schätzungen.
export const API_STANDARD = 'https://ironlog-api.ironlog-25bf1e.workers.dev';
const apiUrl = () => localStorage.getItem('ironlog_api') || API_STANDARD;
const apiKey = () => localStorage.getItem('ironlog_key') || '';
export const kiBereit = () => !window.IRONLOG_DEMO && !!(apiUrl() && apiKey());

// Aufgaben: schaetzen { text, bild }, plan { ziel, slots, vorlieben }, coach
// Ist die KI bei Google kurz überlastet (Server meldet 502), versucht die App es einmal selbst erneut.
// Fehlermeldungen kurz auf Deutsch statt rohem Text von Google (Nic 04.12.2026).
// Coach (Chat): kein zweiter Versuch und höchstens 70 Sekunden warten, damit nie „nichts“ passiert (Nic 04.12.2026)
export async function ki(task, daten) {
  const chat = task === 'coach';
  for (let versuch = 1; ; versuch++) {
    let zeit = false;
    const r = await fetch(apiUrl().replace(/\/$/, '') + '/functions/v1/ai-essen', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: apiKey(), task, ...daten }),
      ...(chat && typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(70000) } : {}),
    }).catch((e) => { zeit = e && (e.name === 'TimeoutError' || e.name === 'AbortError'); return null; });
    if (!r) throw new Error(zeit ? 'Die KI hat zu lange gebraucht. Bitte noch mal senden.' : 'Keine Verbindung. Bitte Internet prüfen und noch mal versuchen.');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) return j.result;
    if (r.status === 502 && versuch < 2 && !chat) { await new Promise((ok) => setTimeout(ok, 1500)); continue; }
    throw new Error(kiFehler(r.status, j.error));
  }
}
function kiFehler(status, text) {
  if (status === 429) return text || 'Tageslimit für KI erreicht. Morgen geht es wieder.';
  if (status === 502 || status === 503 || /nicht erreichbar|not available|overloaded|unavailable/i.test(text || '')) return 'Die KI ist gerade überlastet. Bitte in einer Minute noch mal versuchen.';
  if (status === 401) return 'Bitte neu anmelden.';
  return text && !/[a-z]+ [a-z]+ (is|was|has) /i.test(text) ? text : 'Das hat nicht geklappt. Bitte noch mal versuchen.';
}

// Foto verkleinern (längste Seite 1024 px, JPEG), damit es schnell hochlädt
export async function fotoKlein(datei) {
  const bmp = await createImageBitmap(datei);
  const f = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return { media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.82).split(',')[1] };
}
