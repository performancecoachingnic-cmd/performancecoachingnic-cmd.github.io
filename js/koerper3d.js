// Iron Log – 3D-Muskel-Studio (Fortschritt), Aussehen nach Nics Vorlage „IronLog Muskel-Studio“ (04.12.2026):
// Bühne mit Umkleide-Kulisse in den App-Farben (hell/dunkel, Nic 04.12.2026), Figur auf Drehteller, Vorne/Hinten/Drehen/Zoom, Wischen dreht, Antippen wählt Muskel.
// three.js und das Modell werden erst geladen, wenn die Karte zu sehen ist.
// Modell: ironlog-body.glb, basiert auf Z-Anatomy (LluisV) / BodyParts3D (DBCLS), CC BY-SA 4.0, verändert.

let K = null;   // { T, R, sc, cam, cv, body, meshes, akz, ring, rimA, ... }
let kOpt = { farbe: () => null, sel: null, teil: null, glow: 12, mitte: '#e5342a', tipp: () => {} };

const k3Tex = (T, w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

async function k3Bauen() {
  const T = await import(window.IRONLOG_THREE || '../vendor/three-koerper.js');
  const cv = document.createElement('canvas'); cv.className = 'k3-canvas'; cv.setAttribute('aria-label', '3D-Körper: wischen zum Drehen, Muskel antippen');
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true });
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  R.toneMapping = T.ACESFilmicToneMapping; R.outputColorSpace = T.SRGBColorSpace;
  const sc = new T.Scene(); sc.background = new T.Color(); sc.fog = new T.Fog('#000', 8, 17);
  const cam = new T.PerspectiveCamera(46, 1, 0.1, 60); cam.position.set(0, 2.05, 5.4); cam.lookAt(0, 1.65, 0);
  const M = (o) => new T.MeshStandardMaterial(o);
  const add = (g, m, x, y, z, p = sc) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p) => add(new T.BoxGeometry(w, h, d), m, x, y, z, p);
  // Kulisse: Boden, Wände, Spinde, Bänke, Drehteller
  const boden = M({ roughness: 0.35, metalness: 0.2 }); add(new T.PlaneGeometry(16, 16), boden, 0, 0, 0).rotation.x = -Math.PI / 2;
  const wand = M({ roughness: 0.9 });
  box(16, 8, 0.2, wand, 0, 4, -4.7); box(0.2, 8, 16, wand, -4.7, 4, 0); box(0.2, 8, 16, wand, 4.7, 4, 0);
  // Spindtüren hell gezeichnet, die Materialfarbe tönt sie je Thema ab
  const tueren = [], tuer = (n) => { const m = M({ roughness: 0.45, metalness: 0.3, map: k3Tex(T, 256, 768, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#c9ced6'); q.addColorStop(0.45, '#ffffff'); q.addColorStop(1, '#cdd2da');
    g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = '#8d949e'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#7c838d'; for (let i = 0; i < 6; i++) { g.fillRect(60, 60 + i * 16, 136, 6); g.fillRect(60, 640 + i * 16, 136, 6); }
    g.fillStyle = '#5d646e'; g.fillRect(196, 340, 18, 90); g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText(n, 128, 210); }) }); tueren.push(m); return m; };
  const seite = M({ metalness: 0.3, roughness: 0.5 });
  const spind = (x, z, r, n) => { const g = new T.Group(); box(0.78, 2.7, 0.55, seite, 0, 1.5, 0, g); add(new T.PlaneGeometry(0.75, 2.62), tuer(n), 0, 1.5, 0.281, g); g.position.set(x, 0, z); g.rotation.y = r; sc.add(g); };
  for (let i = 0; i < 10; i++) spind(-3.6 + i * 0.8, -4.3, 0, 101 + i);
  for (let i = 0; i < 6; i++) { spind(-4.3, -3.4 + i * 0.8, Math.PI / 2, 111 + i); spind(4.3, -3.4 + i * 0.8, -Math.PI / 2, 117 + i); }
  const holz = M({ color: '#8a5a32', roughness: 0.5 }), stahl = M({ color: '#9aa1ad', metalness: 0.8, roughness: 0.3 });
  for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) box(0.15, 0.08, 2.4, holz, s * 2 + (k - 1) * 0.17, 0.55, -2.2); for (const z of [-3.2, -1.2]) box(0.45, 0.52, 0.07, stahl, s * 2, 0.26, z); }
  const akz = new T.MeshBasicMaterial({ color: kOpt.mitte }); box(9, 0.05, 0.05, akz, 0, 3.15, -4.5);
  const ring = add(new T.TorusGeometry(0.85, 0.025, 12, 90), new T.MeshBasicMaterial({ color: kOpt.mitte }), 0, 0.14, 0); ring.rotation.x = Math.PI / 2;
  const teller = M({ metalness: 0.6, roughness: 0.3 }); add(new T.CylinderGeometry(0.9, 0.98, 0.12, 64), teller, 0, 0.06, 0);
  // Licht (Werte der Vorlage, auf three r171 umgerechnet: ×π, ohne Abfall)
  const himmel = new T.HemisphereLight('#c4d0ee', '#1a1410', 0.55 * Math.PI); sc.add(himmel);
  const key = new T.SpotLight('#fff3e0', 1.5 * Math.PI, 18, 0.65, 0.5, 0); key.position.set(2.2, 4.8, 3.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; sc.add(key);
  const rimA = new T.DirectionalLight(kOpt.mitte, 0.9 * Math.PI); rimA.position.set(-4, 2.5, -2); sc.add(rimA);
  const rimB = new T.DirectionalLight('#5aa8ff', 0.7 * Math.PI); rimB.position.set(4, 2, -2); sc.add(rimB);
  // Figur
  const body = new T.Group(); sc.add(body); const meshes = [];
  const gltf = await new Promise((ok, err) => new T.GLTFLoader().load(window.IRONLOG_KOERPER || 'koerper/ironlog-body.glb', ok, undefined, err));
  const model = gltf.scene; model.scale.setScalar(1.65); model.position.y = 0.13;
  model.traverse((o) => {
    if (!o.isMesh) return;
    let n = o; while (n && !String(n.name || '').includes('__')) n = n.parent;
    const name = n ? n.name : 'body__x__m', kind = (o.material && o.material.name) || '';
    o.material = M({ vertexColors: !!o.geometry.attributes.color }); o.castShadow = o.receiveShadow = true;
    o.userData = { m: name.split('__')[0], name, kind }; meshes.push(o);
  });
  body.add(model);
  K = { T, R, sc, cam, cv, body, meshes, akz, ring, rimA, kulisse: { boden, wand, seite, tueren, teller, himmel }, thema: null, ziel: 0, auto: false, ansicht: 0, laeuft: false };
  // Wischen = drehen, Antippen = Muskel wählen
  let px = null, weg = 0;
  cv.addEventListener('pointerdown', (e) => { px = e.clientX; weg = 0; K.auto = false; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
  cv.addEventListener('pointermove', (e) => { if (px === null) return; const d = e.clientX - px; px = e.clientX; weg += Math.abs(d); K.ziel += d * 0.012; });
  cv.addEventListener('pointercancel', () => { px = null; });
  cv.addEventListener('pointerup', (e) => {
    px = null; if (weg > 8) return;
    const r = cv.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
    const h = ray.intersectObjects(meshes)[0], ok = h && h.object.userData.m !== 'body' && !h.object.userData.kind.startsWith('Sehne');
    kOpt.tipp(ok ? h.object.userData.m : null, ok ? h.object.userData.name : null);
  });
}

// Kulisse an die App-Farben anpassen (hell: helles Grau wie der Seitenhintergrund, dunkel: dunkles Grau)
function k3Thema() {
  const dunkel = document.documentElement.dataset.theme === 'dark'; if (K.thema === dunkel) return; K.thema = dunkel;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || (dunkel ? '#0f1215' : '#dfe3e6');
  const F = dunkel ? { boden: '#1c2024', wand: '#20252a', seite: '#262c32', tuer: '#4a525c', teller: '#2a3036', himmel: 0.55 }
    : { boden: '#c9ced3', wand: '#d6dade', seite: '#b4bac0', tuer: '#eceef0', teller: '#8e969f', himmel: 0.75 };
  const k = K.kulisse; K.sc.background.set(bg); K.sc.fog.color.set(bg);
  k.boden.color.set(F.boden); k.wand.color.set(F.wand); k.seite.color.set(F.seite); k.teller.color.set(F.teller);
  k.tueren.forEach((m) => m.color.set(F.tuer)); k.himmel.intensity = F.himmel * Math.PI;
  // hell: Wand und Boden leuchten leicht in der Seitenfarbe, damit sie nicht bläulich wirken
  for (const [m, w] of [[k.wand, dunkel ? 0 : 0.7], [k.boden, dunkel ? 0 : 0.45], [k.seite, dunkel ? 0 : 0.25]]) { m.emissive.set(bg); m.emissiveIntensity = w; }
}

// Farben setzen (nach jeder Auswahl oder neuen Daten)
function k3Malen() {
  const T = K.T, weiss = new T.Color('#ffffff');
  for (const o of K.meshes) {
    const { m, name, kind } = o.userData, mat = o.material, sehne = kind.startsWith('Sehne'), neutral = m === 'body';
    const f = neutral ? null : sehne ? '#d8d0c2' : kOpt.farbe(m);
    const c = new T.Color(neutral ? '#8b8f99' : f || kOpt.grau || '#6d7686'), an = !neutral && kOpt.sel === m, genau = an && kOpt.teil === name;
    mat.color.copy(c); mat.roughness = neutral ? 0.6 : 0.38; mat.metalness = neutral ? 0.15 : 0.25;
    mat.emissive.copy(an ? weiss : c); mat.emissiveIntensity = genau ? 0.45 : an ? 0.18 : (!neutral && !sehne && f) ? kOpt.glow / 100 : 0;
  }
  K.akz.color.set(kOpt.mitte); K.ring.material.color.set(kOpt.mitte); K.rimA.color.set(kOpt.mitte);
}

function k3Groesse() {
  const p = K.cv.parentElement; if (!p) return;
  const w = p.clientWidth, h = p.clientHeight; if (!w || !h) return;
  K.R.setSize(w, h, false); K.cam.aspect = w / h; K.cam.updateProjectionMatrix();
}

const K3_ANSICHTEN = [[2.05, 5.4, 1.65], [2.55, 3.1, 2.4], [1.15, 3.5, 0.9]];   // ganz, Oberkörper, Beine
function k3Knoepfe() {
  const q = (id) => document.getElementById(id);
  const fr = q('k3fr'), bk = q('k3bk'), dr = q('k3dr'), zm = q('k3zm');
  if (fr) fr.onclick = () => { K.auto = false; K.ziel = Math.round(K.ziel / (2 * Math.PI)) * 2 * Math.PI; };
  if (bk) bk.onclick = () => { K.auto = false; K.ziel = Math.round((K.ziel - Math.PI) / (2 * Math.PI)) * 2 * Math.PI + Math.PI; };
  if (dr) dr.onclick = () => { K.auto = !K.auto; };
  if (zm) zm.onclick = () => { K.ansicht = (K.ansicht + 1) % 3; const [y, z, l] = K3_ANSICHTEN[K.ansicht]; K.cam.position.set(0, y, z); K.cam.lookAt(0, l, 0); };
}

let k3Sicht = null;
function k3Schleife() {
  if (window.IntersectionObserver && K.cv) { if (k3Sicht) k3Sicht.disconnect(); k3Sicht = new IntersectionObserver((e) => { K.weg = !e[0].isIntersecting; }); k3Sicht.observe(K.cv); }
  if (K.laeuft) return; K.laeuft = true;
  const q = (id) => document.getElementById(id);
  const schritt = () => {
    if (!K.cv.isConnected) { K.laeuft = false; return; }
    if (K.weg) { requestAnimationFrame(schritt); return; }   // nicht im Bild: nichts zeichnen (ruhiges Scrollen)
    if (K.auto) K.ziel += 0.012;
    K.body.rotation.y += (K.ziel - K.body.rotation.y) * 0.15;
    const a = ((K.body.rotation.y % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), hinten = a > Math.PI / 2 && a < 1.5 * Math.PI;
    const fr = q('k3fr'), bk = q('k3bk'), dr = q('k3dr');
    if (fr) fr.classList.toggle('on', !hinten); if (bk) bk.classList.toggle('on', hinten); if (dr) dr.classList.toggle('on', K.auto);
    K.R.render(K.sc, K.cam); requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}

// In den Platzhalter einhängen (nach jedem Neuzeichnen der Seite).
// opt: { farbe(gruppe) → '#hex' | null (nicht trainiert), grau, mitte, glow, sel, teil, tipp(gruppe, teil) }
export async function koerper3d(platz, opt) {
  kOpt = { ...kOpt, ...opt };
  const hinweis = document.getElementById('k3hint');
  try {
    if (!K) { if (hinweis) hinweis.textContent = 'Figur wird geladen …'; await k3Bauen(); }
    if (!platz.isConnected) return;
    platz.prepend(K.cv); if (hinweis) hinweis.textContent = 'Wischen = drehen · Antippen = Details';
    k3Thema(); k3Malen(); k3Groesse(); k3Knoepfe(); k3Schleife();
  } catch (e) { if (hinweis) hinweis.textContent = '3D-Ansicht konnte nicht geladen werden.'; }
}
window.addEventListener('resize', () => { if (K && K.cv.isConnected) k3Groesse(); });
