// Verbindung zum Server (Cloudflare Worker ironlog-api). Die Adresse ist öffentlich; der Geräteschlüssel
// (nach der Anmeldung) liegt nur im Browser (localStorage), nie im Code. In der Vorschau: Beispiel-Schätzungen.
export const API_STANDARD = 'https://ironlog-api.ironlog-25bf1e.workers.dev';
const apiUrl = () => localStorage.getItem('ironlog_api') || API_STANDARD;
const apiKey = () => localStorage.getItem('ironlog_key') || '';
export const kiBereit = () => !window.IRONLOG_DEMO && !!(apiUrl() && apiKey());

// Aufgaben: schaetzen { text, bild }, plan { ziel, slots, vorlieben }
export async function ki(task, daten) {
  const r = await fetch(apiUrl().replace(/\/$/, '') + '/functions/v1/ai-essen', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: apiKey(), task, ...daten }),
  }).catch(() => null);
  if (!r) throw new Error('Keine Verbindung zum Server');
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || `Fehler ${r.status}`);
  return j.result;
}

// Foto verkleinern (längste Seite 1024 px, JPEG), damit es schnell hochlädt
export async function fotoKlein(datei) {
  const bmp = await createImageBitmap(datei);
  const f = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return { media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.82).split(',')[1] };
}
