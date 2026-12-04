// Iron Log – Mitteilungen aufs Handy (Nic 04.12.2026). Gerät anmelden (Web-Push), abmelden, Test senden.
// Der öffentliche Push-Schlüssel (VAPID) darf im Code stehen; der private liegt nur auf dem Server.
import { API_STANDARD } from './api.js';
import { serverAnfrage } from './daten.js';

const MI_PUB = 'BFeJZ983CaGP3CV3g6J9mFhmoF_SJdQJ8fuQtoyAuxhQZpRavBIr3-XrcYZr0ZBV08r6OfJnIBMhuJq3Ms5-2zY';
const miB64 = (s) => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const miIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const miInstalliert = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const miKann = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// Stand auf diesem Gerät: vorschau | installieren | nein | blockiert | an | aus
let miStand = 'aus';
export const miStandJetzt = () => miStand;
export async function miPruefen() {
  if (window.IRONLOG_DEMO) return (miStand = 'vorschau');
  if (!miKann()) return (miStand = miIos() && !miInstalliert() ? 'installieren' : 'nein');
  if (Notification.permission === 'denied') return (miStand = 'blockiert');
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && (await reg.pushManager.getSubscription());
  return (miStand = sub && Notification.permission === 'granted' ? 'an' : 'aus');
}

// Einschalten: Erlaubnis fragen (muss direkt aus dem Antippen kommen), Gerät beim Server eintragen
export async function miEinschalten() {
  const erlaubt = await Notification.requestPermission();
  if (erlaubt !== 'granted') { miStand = erlaubt === 'denied' ? 'blockiert' : 'aus'; throw new Error(erlaubt === 'denied' ? 'Mitteilungen sind blockiert. In den Handy-Einstellungen bei Iron Log erlauben.' : 'Nicht erlaubt.'); }
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: miB64(MI_PUB) }));
  const da = await serverAnfrage('GET', 'push_subs?select=id,subscription');
  if (!(da || []).some((x) => (x.subscription || {}).endpoint === sub.endpoint)) await serverAnfrage('POST', 'push_subs', { subscription: sub.toJSON() }, { prefer: 'return=minimal' });
  miStand = 'an';
}

export async function miAusschalten() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && (await reg.pushManager.getSubscription());
  if (sub) {
    const da = await serverAnfrage('GET', 'push_subs?select=id,subscription').catch(() => []);
    for (const x of da || []) if ((x.subscription || {}).endpoint === sub.endpoint) await serverAnfrage('DELETE', `push_subs?id=eq.${x.id}`, undefined, { prefer: 'return=minimal' });
    await sub.unsubscribe();
  }
  miStand = 'aus';
}

export async function miTest() {
  const r = await fetch(`${(localStorage.getItem('ironlog_api') || API_STANDARD).replace(/\/$/, '')}/functions/v1/push-test`, { method: 'POST', headers: { 'x-device-key': localStorage.getItem('ironlog_key') || '' } }).catch(() => null);
  if (!r) throw new Error('Keine Verbindung.');
  const j = await r.json().catch(() => ({}));
  if (r.status === 404) throw new Error('Der Server kennt den Test noch nicht (Server-Update fehlt).');
  if (!r.ok) throw new Error(j.error || 'Test hat nicht geklappt.');
}
