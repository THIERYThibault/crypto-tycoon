import * as THREE from 'three';

const rnd = (n) => { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const cache = new Map();
const M = (color, o = {}) => {
  const k = color + JSON.stringify(o);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o }));
  return cache.get(k);
};
// Matériau « fenêtre éclairée » : l'intensité est pilotée par le cycle jour/nuit
export const litMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0xffd48a, emissiveIntensity: 0.1, roughness: 0.2, metalness: 0.3 });

function add(g, w, h, d, color, x, y, z, o) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'object' ? color : M(color, o));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return m;
}
function cyl(g, r, h, color, x, y, z, o, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), M(color, o));
  m.position.set(x, y, z); m.castShadow = true;
  g.add(m);
  return m;
}
function label(text, w, h, bg, fg, font = 64) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * (h / w));
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg; g.font = `800 ${font}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  text.split('\n').forEach((l, i, a) => g.fillText(l, c.width / 2, c.height / 2 + (i - (a.length - 1) / 2) * font * 1.1));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
}
// Plaque face à -z (vers la caméra), ou orientée par ry
function sign(g, text, w, h, bg, fg, x, y, z, ry = Math.PI, font = 64) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), label(text, w, h, bg, fg, font));
  m.position.set(x, y, z); m.rotation.y = ry;
  g.add(m);
  return m;
}
function gable(g, x, z, w, d, y, rh, color, alongX = true) {
  const sh = new THREE.Shape();
  const half = (alongX ? d : w) / 2;
  sh.moveTo(-half - 0.3, 0); sh.lineTo(half + 0.3, 0); sh.lineTo(0, rh); sh.closePath();
  const len = (alongX ? w : d) + 0.6;
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }), M(color, { roughness: 0.9 }));
  m.geometry.translate(0, 0, -len / 2);
  if (alongX) m.rotation.y = Math.PI / 2;
  m.position.set(x + w / 2, y, z + d / 2);
  m.castShadow = true;
  g.add(m);
}
function house(g, x, z, w, d, h, wall, roof, o = {}) {
  add(g, w, h, d, wall, x + w / 2, h / 2, z + d / 2, { roughness: 0.9 });
  gable(g, x, z, w, d, h, o.rh ?? 2.2, roof, true);
  const fz = z - 0.02;
  const cols = Math.max(2, Math.floor(w / 2.6));
  for (let f = 0; f < (o.floors ?? 1); f++) for (let k = 0; k < cols; k++) {
    const wx = x + (k + 0.5) * (w / cols);
    if (f === 0 && k === Math.floor(cols / 2) && !o.noDoor) {
      add(g, 0.95, 1.9, 0.08, o.door ?? 0x6d3f23, wx, 0.95, fz - 0.02);
      add(g, 1.4, 0.1, 0.5, 0x2d2d2d, wx, 2.05, fz - 0.2);
      continue;
    }
    add(g, 1.0, 1.0, 0.06, 0xf4f1ea, wx, 1.5 + f * 2.4, fz - 0.01);
    const wy = 1.5 + f * 2.4;
    add(g, 0.82, 0.82, 0.07, litMat, wx, wy, fz - 0.02);
    add(g, 0.06, 0.84, 0.05, 0xb2aa95, wx, wy, fz - 0.08);
    add(g, 1.12, 0.09, 0.24, 0xa19a8b, wx, wy - 0.52, fz - 0.04);
  }
  if (o.chimney) add(g, 0.7, 2, 0.7, 0x8d4b3b, x + w * 0.75, h + 1.6, z + d / 2);
}
function warehouse(g, x, z, w, d, h, wall, bandColor, name) {
  add(g, w, h, d, wall, x + w / 2, h / 2, z + d / 2, { roughness: 0.7, metalness: 0.2 });
  add(g, w + 0.2, 0.25, d + 0.2, 0x4b5560, x + w / 2, h + 0.12, z + d / 2);
  for (const edge of [0.16, w - 0.16]) add(g, 0.22, h, 0.22, 0x687785, x + edge, h / 2, z - 0.05);
  sign(g, name, w * 0.8, 1.3, bandColor, '#ffffff', x + w / 2, h - 1.0, z - 0.03, Math.PI, 60);
  for (let k = 0; k < 2; k++) {
    const dx = x + w * (k ? 0.72 : 0.28);
    sign(g, '', 2.4, 2.8, '#8a96a3', '#fff', dx, 1.4, z - 0.03);
    for (let r = 0; r < 7; r++) add(g, 2.4, 0.03, 0.04, 0x6c7783, dx, 0.3 + r * 0.4, z - 0.06);
    add(g, 2.8, 0.2, 0.5, 0x2b323b, dx, 0.1, z - 0.3);
  }
}
function truck(g, x, z, color, ry = 0) {
  const t = new THREE.Group();
  add(t, 5, 2.2, 2.1, 0xf2f2f2, 1.2, 1.7, 0);
  add(t, 1.6, 1.8, 2.0, color, -1.9, 1.5, 0);
  add(t, 0.1, 0.8, 1.7, 0x203040, -2.75, 1.9, 0, { roughness: 0.1, metalness: 0.7 });
  const wm = M(0x111111);
  for (const [wx, wz] of [[-1.8, 1], [-1.8, -1], [2.2, 1], [2.2, -1], [3.1, 1], [3.1, -1]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14), wm);
    w.rotation.x = Math.PI / 2; w.position.set(wx, 0.42, wz); t.add(w);
  }
  add(t, 5, 0.2, 2, 0x333a44, 1.2, 0.5, 0);
  t.position.set(x, 0, z); t.rotation.y = ry;
  g.add(t);
}
function pallet(g, x, z, boxes = 2, ry = 0) {
  const p = new THREE.Group();
  add(p, 1.1, 0.12, 1.1, 0xb98a4e, 0, 0.06, 0);
  for (let k = 0; k < boxes; k++) add(p, 0.95, 0.5, 0.95, [0xc9a56a, 0xb89055, 0xd7b47a][k % 3], 0, 0.37 + k * 0.5, 0);
  p.position.set(x, 0, z); p.rotation.y = ry;
  g.add(p);
}
function lampPost(g, x, z, h = 5) {
  cyl(g, 0.07, h, 0x3b4450, x, h / 2, z, { metalness: 0.6 }, 8);
  add(g, 0.6, 0.12, 0.35, litMat, x, h, z);
}

// ---------- Décor extérieur permanent (hors bâtiments) ----------
export function createSurroundings(scene, originX) {
  const sites = Array.from({ length: 4 }, () => new THREE.Group());
  scene.add(...sites);
  let g = sites[0];
  const spinners = [];
  const o = [0, 1, 2, 3].map(originX);

  // Garage : adossé à une maison de famille
  add(g, 24, 0.65, 29, 0x667953, 1, -0.45, 1.5);
  add(g, 12, 0.10, 11, 0x8e8675, 3.5, -0.09, -5.5);
  for (const [x, z, h] of [[-8, 5, 1.8], [-6, 10, 2.4], [10, 12, 2]]) {
    cyl(g, 0.18, h, 0x66513c, x, h / 2 - 0.12, z);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), M(0x647d4c, { flatShading: true }));
    crown.scale.set(1.5, 1.7, 1.3); crown.position.set(x, h + 0.6, z); g.add(crown);
  }
  house(g, -3.5, 7.1, 12, 6.5, 4.2, 0xe9d8bf, 0x8d4b3b, { chimney: true });
  add(g, 0.5, 0.3, 0.5, 0x5a3b22, -5.2, 0.15, -3.2);
  // haie, boîte aux lettres, voiture familiale
  for (let k = 0; k < 8; k++) add(g, 1.1, 0.8, 0.7, 0x2f6b34, -6 + k * 1.2, 0.4, 14.2, { roughness: 1 });
  add(g, 0.4, 0.5, 0.25, 0x1565c0, -6.4, 1.1, -8.5); cyl(g, 0.04, 1, 0x333333, -6.4, 0.5, -8.5, {}, 6);
  add(g, 2.2, 0.55, 1.05, 0xb71c1c, -7.5, 0.45, -5.2, { metalness: 0.5, roughness: 0.35 });
  add(g, 1.1, 0.4, 0.95, 0x1b2733, -7.6, 0.93, -5.2, { metalness: 0.7, roughness: 0.2 });
  for (const dx of [-0.7, 0.7]) for (const dz of [-0.51, 0.51]) {
    const tyre = cyl(g, 0.23, 0.16, 0x303232, -7.5 + dx, 0.10, -5.2 + dz);
    tyre.rotation.x = Math.PI / 2;
  }

  // Coupe de fondation : le plancher de la maison reste ouvert côté joueur.
  g = sites[1];
  add(g, 12, 0.75, 12, 0x736454, o[1] + 3.5, -0.44, 4);
  add(g, 12, 1.85, 1.4, 0x71675d, o[1] + 3.5, 0.85, 9.47);
  add(g, 12, 0.18, 1.65, 0xa8825e, o[1] + 3.5, 1.86, 9.2);
  for (let k = 0; k < 8; k++) add(g, 0.17, 0.22, 1.5, 0x69513f, o[1] - 1.7 + k * 1.5, 1.66, 8.98);

  // Entrepôt : zone industrielle, voisins fictifs
  g = sites[2];
  add(g, 29, 0.72, 36, 0x646b6d, o[2] + 1, -0.41, 13);
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.95 }));
  lot.rotation.x = -Math.PI / 2; lot.position.set(o[2] + 1, 0.02, 22); lot.receiveShadow = true;
  g.add(lot);
  for (let k = 0; k < 8; k++) add(g, 0.12, 0.01, 2.6, 0xe8e2c0, o[2] - 11 + k * 3, 0.03, 14.2);
  warehouse(g, o[2] - 10, 18, 7.5, 11, 6.5, 0xc8d3dc, '#c0392b', 'CHAUSSURES\nMARTIN');
  warehouse(g, o[2] - 2, 18, 7.5, 11, 7.2, 0xdfd6c4, '#1e7a46', 'MEUBLES\nDIRECT');
  warehouse(g, o[2] + 6, 18, 7.5, 11, 6, 0xb9c4d0, '#1565c0', 'LOGISTIQUE\n24/7');
  truck(g, o[2] - 6, 15.7, 0xc0392b);
  truck(g, o[2] + 3, 15.7, 0x1e7a46);
  pallet(g, o[2] + 11, 15.5, 3); pallet(g, o[2] + 12.3, 15.8, 2, 0.3); pallet(g, o[2] - 11, 15.6, 2, 0.2);
  for (let k = 0; k < 3; k++) lampPost(g, o[2] - 10 + k * 10, 13.5);

  // Datacenter : campus technique clôturé
  g = sites[3];
  add(g, 53, 0.8, 69, 0x596970, o[3] + 18, -0.46, 32);
  const campus = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.MeshStandardMaterial({ color: 0x4b5157, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }));
  campus.rotation.x = -Math.PI / 2; campus.position.set(o[3] + 18, 0.04, 41.6); campus.receiveShadow = true;
  g.add(campus);
  const cx = o[3];
  add(g, 26, 5, 9, 0xe3e8ee, cx + 12, 2.5, 22, { roughness: 0.5, metalness: 0.2 });
  sign(g, 'DATA CENTER\nTIER IV', 12, 1.8, '#0b1220', '#22e3ff', cx + 12, 3.6, 17.45, Math.PI, 70);
  for (let k = 0; k < 9; k++) add(g, 1.5, 1.8, 0.1, 0x1d2733, cx + 0.5 + k * 2.7, 1.3, 17.45);
  for (let k = 0; k < 3; k++) {
    const x = cx + k * 7, z = 29;
    cyl(g, 1.7, 3.2, 0xb9c4cf, x, 1.6, z, { roughness: 0.5 }, 20);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.08, 4), M(0x222b33));
    fan.position.set(x, 3.3, z); fan.scale.set(1, 1, 0.12); g.add(fan); spinners.push({ mesh: fan, speed: 4 });
  }
  for (let k = 0; k < 3; k++) { // groupes électrogènes
    add(g, 3.2, 1.8, 1.4, 0xf2b705, cx + 29, 0.9, 19 + k * 2.2, { roughness: 0.5 });
    add(g, 0.3, 1.1, 0.3, 0x333a40, cx + 29.9, 2.3, 18.6 + k * 2.2);
  }
  // Poste de transformation + pylône
  for (let k = 0; k < 2; k++) {
    add(g, 2, 1.8, 1.6, 0x8a9ba8, cx + 29 + k * 3, 0.9, 32);
    for (let j = 0; j < 3; j++) cyl(g, 0.12, 0.7, 0xd7ccc8, cx + 28.4 + k * 3 + j * 0.6, 2.15, 32, {}, 8);
  }
  const py = new THREE.Group();
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 14, 0.12), M(0x6f7b86, { metalness: 0.7 }));
    l.position.set(a * 0.9, 7, b * 0.9); l.rotation.set(b * 0.04, 0, -a * 0.04); py.add(l);
  });
  for (let k = 0; k < 5; k++) add(py, 2.2 - k * 0.3, 0.1, 2.2 - k * 0.3, 0x6f7b86, 0, 2 + k * 2.4, 0, { metalness: 0.7 });
  add(py, 7, 0.15, 0.15, 0x6f7b86, 0, 12.6, 0, { metalness: 0.7 }); add(py, 5, 0.15, 0.15, 0x6f7b86, 0, 10.6, 0, { metalness: 0.7 });
  py.position.set(cx + 37, 0, 24); g.add(py);
  // Parc solaire + éoliennes
  const solarM = M(0x16263f, { metalness: 0.6, roughness: 0.25 });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 1.0), solarM);
    p.position.set(cx - 6 + c * 1.9, 0.6, 40 + r * 2.0); p.rotation.x = -0.6; p.castShadow = true; g.add(p);
  }
  for (let k = 0; k < 2; k++) {
    const x = cx + 8 + k * 16, z = 52;
    cyl(g, 0.22, 13, 0xeceff1, x, 6.5, z, {}, 10);
    const hub = new THREE.Group(); hub.position.set(x, 13, z - 0.4);
    for (let b = 0; b < 3; b++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.5, 0.08), M(0xf5f5f5)); bl.position.y = 2.75; const pv = new THREE.Group(); pv.rotation.z = b * 2.094; pv.add(bl); hub.add(pv); }
    g.add(hub); spinners.push({ mesh: hub, speed: 1.2, axis: 'z' });
  }
  // Parabole + guérite d'accueil
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 8, 0, Math.PI * 2, 0, 0.9), M(0xeeeeee, { side: THREE.DoubleSide }));
  dish.position.set(cx + 20, 5.6, 22); dish.rotation.x = 2.4; g.add(dish);
  add(g, 3, 2.4, 2.6, 0xdfe5ea, cx - 5, 1.2, 6);
  add(g, 2.4, 0.8, 0.06, litMat, cx - 5, 1.6, 4.67);
  sign(g, 'ACCUEIL', 2.2, 0.4, '#0b1220', '#22e3ff', cx - 5, 2.6, 4.66, Math.PI, 56);
  for (let k = 0; k < 5; k++) lampPost(g, cx - 4 + k * 8, 16.9, 4);
  return { sites, spinners };
}

// ---------- Aménagements intérieurs (dans la bande gauche et sur les murs) ----------
export function buildInterior(bi, ox, size) {
  const g = new THREE.Group();
  const L = ox - 0.8; // axe de la bande gauche
  const wallBack = size + 0.51;

  if (bi === 0) { // Garage : établi, outils, pneus
    add(g, 0.55, 0.07, 2.3, 0x9c6b3b, L, 0.82, 3.0);
    for (const dz of [-1.05, 1.05]) for (const dx of [-0.22, 0.22]) add(g, 0.06, 0.8, 0.06, 0x555d66, L + dx, 0.4, 3.0 + dz);
    add(g, 0.5, 0.05, 2.2, 0x6b4a2a, L, 0.3, 3.0);
    add(g, 0.18, 0.18, 0.3, 0x5b6770, L + 0.12, 0.93, 2.3, { metalness: 0.8 });
    add(g, 0.22, 0.1, 0.1, 0xe53935, L - 0.05, 0.9, 3.2);
    add(g, 0.1, 0.1, 0.32, 0xf9a825, L - 0.05, 0.9, 3.7);
    add(g, 0.2, 0.12, 0.35, 0x37474f, L, 0.92, 3.8);
    add(g, 0.3, 0.3, 0.5, 0xc62828, L, 0.15, 2.0); // caisse à outils
    const peg = add(g, 0.04, 0.7, 2.2, 0x8d6e63, ox - 1.08, 1.15, 3.0);
    [[0xe53935, 0.5], [0x90a4ae, 0.9], [0xf9a825, 1.3], [0x37474f, 1.7], [0x90a4ae, 2.1], [0xe53935, 2.5]].forEach(([c, z], i) => add(g, 0.06, 0.38, 0.08, c, ox - 1.03, 1.2 + (i % 2) * 0.12, 2.0 + z * 0.8));
    for (let k = 0; k < 3; k++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.12, 10, 18), M(0x1c1c1c));
      t.rotation.x = Math.PI / 2; t.position.set(L, 0.12 + k * 0.24, 5.0); t.castShadow = true; g.add(t);
    }
    cyl(g, 0.22, 0.7, 0x1565c0, L, 0.35, 5.7, { metalness: 0.3 });
    add(g, 3.2, 0.06, 0.3, 0x8d6e63, ox + size / 2, 1.1, wallBack - 0.15);
    for (let k = 0; k < 6; k++) add(g, 0.22, 0.25, 0.22, [0xe53935, 0x1e88e5, 0xfdd835][k % 3], ox + 1.4 + k * 0.5, 1.26, wallBack - 0.15);
    sign(g, 'GARAGE', 1.5, 0.45, '#101820', '#f9a825', ox + size - 1.6, 1.15, wallBack - 0.02, Math.PI, 70);
  }

  if (bi === 1) { // Sous-sol : étagères, cartons, chaudière, escalier
    for (let lv = 0; lv < 3; lv++) {
      add(g, 0.5, 0.04, 2.4, 0x78828c, L, 0.2 + lv * 0.45, 2.8, { metalness: 0.6 });
      for (let k = 0; k < 4; k++) add(g, 0.38, 0.28 - (k % 2) * 0.05, 0.45, [0xc9a56a, 0xb89055, 0xd7b47a][(k + lv) % 3], L, 0.36 + lv * 0.45, 1.9 + k * 0.55);
    }
    for (const dz of [1.55, 4.05]) add(g, 0.04, 1.4, 0.04, 0x4b5660, L, 0.7, dz, { metalness: 0.6 });
    cyl(g, 0.3, 1.2, 0xeceff1, L, 0.6, 4.7, { metalness: 0.4, roughness: 0.4 }, 16);
    add(g, 0.1, 0.1, 0.1, 0xff5252, L + 0.3, 0.8, 4.7, { emissive: 0xff1744 });
    for (let k = 0; k < 7; k++) add(g, 0.5, 0.04, 0.2, 0x8d6e63, L, 0.1 + k * 0.2, 5.6 + k * 0.3); // marches
    add(g, 0.5, 0.05, 2.0, 0x6d4c41, L, 1.55, 7.0);
    add(g, 3.4, 0.05, 0.4, 0x78828c, ox + size / 2 - 0.5, 1.0, wallBack - 0.2, { metalness: 0.6 });
    for (let k = 0; k < 5; k++) add(g, 0.5, 0.3 + (k % 2) * 0.1, 0.35, [0xc9a56a, 0xb89055, 0xd7b47a][k % 3], ox + 1.0 + k * 0.65, 1.2, wallBack - 0.2);
    add(g, 3.4, 0.05, 0.4, 0x78828c, ox + size / 2 - 0.5, 1.4, wallBack - 0.2, { metalness: 0.6 });
    for (let k = 0; k < 4; k++) cyl(g, 0.1, 0.22, [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047][k], ox + 1.4 + k * 0.7, 1.54, wallBack - 0.2, {}, 10);
    for (let k = 0; k < 3; k++) add(g, 0.7, 0.2, 0.04, 0x111111, ox + 1.6 + k * 2.4, 1.25, wallBack + 0.0).material = litMat; // soupiraux
  }

  if (bi === 2) { // Entrepôt : racks, rideaux métalliques, balisage
    for (let m = 0; m < 3; m++) {
      const z0 = 2.2 + m * 3.2;
      for (const dz of [0, 2.6]) add(g, 0.06, 1.5, 0.06, 0xf57c00, L, 0.75, z0 + dz);
      for (let lv = 0; lv < 3; lv++) {
        add(g, 0.5, 0.06, 2.7, 0x1565c0, L, 0.15 + lv * 0.5, z0 + 1.3);
        add(g, 0.42, 0.34, 0.8, [0xc9a56a, 0xb89055, 0xd7b47a][(m + lv) % 3], L, 0.35 + lv * 0.5, z0 + 0.6);
        add(g, 0.42, 0.3, 0.9, [0xd7b47a, 0xc9a56a, 0xb89055][(m + lv) % 3], L, 0.33 + lv * 0.5, z0 + 1.9);
      }
    }
    for (let k = 0; k < 2; k++) {
      const dx = ox + size * (k ? 0.72 : 0.28) - 0.5;
      add(g, 2.4, 1.3, 0.05, 0x9aa5b1, dx, 0.7, wallBack - 0.03, { metalness: 0.5 });
      for (let r = 0; r < 6; r++) add(g, 2.4, 0.02, 0.06, 0x6c7783, dx, 0.2 + r * 0.2, wallBack - 0.07);
    }
    sign(g, 'ENTREPÔT\nQUAI 1', 2.0, 0.55, '#f9a825', '#111', ox + size / 2 - 0.5, 1.2, wallBack - 0.04, Math.PI, 48);
    for (let k = 0; k < 10; k++) add(g, 0.5, 0.012, 0.18, k % 2 ? 0x111111 : 0xf2c200, ox + 0.5 + k * 0.5, 0.025, -0.35);
    pallet(g, ox + size + 1.3, 3, 3); pallet(g, ox + size + 1.3, 4.5, 2, 0.2);
  }

  if (bi === 3) { // Datacenter : baies, écran de supervision, extinction, passerelles de câbles
    for (let k = 0; k < 5; k++) {
      add(g, 0.5, 1.5, 0.8, 0x1b2330, L, 0.75, 2.0 + k * 1.0, { metalness: 0.5, roughness: 0.4 });
      for (let j = 0; j < 4; j++) add(g, 0.02, 0.06, 0.6, litMat, L + 0.26, 0.35 + j * 0.3, 2.0 + k * 1.0).material = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.2 });
    }
    cyl(g, 0.18, 1.1, 0xd32f2f, L, 0.55, 7.6, { metalness: 0.4 }, 12);
    cyl(g, 0.18, 1.1, 0xd32f2f, L, 0.55, 8.3, { metalness: 0.4 }, 12);
    add(g, size - 1, 0.18, 0.4, 0x1f2933, ox + size / 2 - 0.5, 1.25, wallBack - 0.25, { metalness: 0.5 });
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.1), label(['TEMP 21°C', 'PUE 1.18', 'UPTIME 99.99%'][k], 3, 1.1, '#07121f', ['#22e3ff', '#39ff88', '#ffc83d'][k], 60));
      m.position.set(ox + 2.2 + k * 3.8, 1.05, wallBack - 0.04); m.rotation.y = Math.PI; g.add(m);
    }
  }
  return g;
}
