import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ITEMS } from './data.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2, ...o });
const glow = (color, k = 2.2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });

export function rbox(w, h, d, color, o = {}, r = 0.03) {
  const m = o.material ?? mat(color, o);
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2) * 0.99), m);
}

function place(mesh, x, y, z, parent) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }

// Ventilateur : anneau + moyeu + pales vrillées. `spin` est le groupe à faire tourner (axe local Y).
function makeFan(radius, bladeColor = 0x20262e, blades = 7) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.1, 8, 28), mat(0x0c0e11, { metalness: 0.6 }));
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const spin = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.25, radius * 0.25, radius * 0.18, 16), mat(0x111418, { metalness: 0.8 }));
  spin.add(hub);
  for (let i = 0; i < blades; i++) {
    const holder = new THREE.Group();
    const bl = rbox(radius * 0.72, radius * 0.04, radius * 0.34, bladeColor, { roughness: 0.4 }, radius * 0.02);
    bl.position.x = radius * 0.6;
    bl.rotation.x = 0.45;
    holder.add(bl);
    holder.rotation.y = (i / blades) * Math.PI * 2;
    spin.add(holder);
  }
  g.add(spin);
  return { group: g, spin };
}

function grille(radius, parent, x, y, z, vertical) {
  const gr = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const r = radius * (0.35 + i * 0.3);
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 4, 28), mat(0x9aa4ad, { metalness: 0.9, roughness: 0.3 }));
    t.rotation.x = Math.PI / 2;
    gr.add(t);
  }
  gr.position.set(x, y, z);
  if (vertical) gr.rotation.x = Math.PI / 2;
  parent.add(gr);
}

// Ventilateur dont l'axe pointe vers -z (face avant)
function frontFan(radius, parent, x, y, z, color) {
  const f = makeFan(radius, color);
  const holder = new THREE.Group();
  holder.add(f.group);
  holder.rotation.x = Math.PI / 2;
  holder.position.set(x, y, z);
  parent.add(holder);
  grille(radius, parent, x, y, z - 0.012, true);
  return f.spin;
}

function topFan(radius, parent, x, y, z, color) {
  const f = makeFan(radius, color);
  f.group.position.set(x, y, z);
  parent.add(f.group);
  return f.spin;
}

function finish(g, extra) {
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData = { type: extra.type, led: extra.led, fans: extra.fans, body: extra.body, glows: extra.glows ?? [] };
  return g;
}

function led(g, x, y, z) {
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.02), glow(0x00ff00, 3));
  l.position.set(x, y, z);
  g.add(l);
  return l;
}

const builders = {
  pi(d) {
    const g = new THREE.Group();
    const body = place(rbox(0.62, 0.18, 0.5, 0x1c7c3b, { metalness: 0.1, roughness: 0.45, emissive: d.color, emissiveIntensity: 0.05 }, 0.02), 0, 0.09, 0, g);
    place(rbox(0.5, 0.05, 0.4, 0x0f5a28, { roughness: 0.5 }), 0, 0.2, 0, g);
    place(rbox(0.2, 0.05, 0.2, 0x15181d, { metalness: 0.6 }), -0.08, 0.25, 0, g);
    for (let i = 0; i < 5; i++) place(rbox(0.01, 0.06, 0.2, 0xb0bec5, { metalness: 0.9, roughness: 0.3 }, 0.005), -0.16 + i * 0.04, 0.3, 0, g);
    for (let i = 0; i < 3; i++) place(rbox(0.1, 0.07, 0.08, 0xcfd8dc, { metalness: 0.9, roughness: 0.25 }, 0.01), -0.18 + i * 0.18, 0.15, -0.26, g);
    place(rbox(0.1, 0.04, 0.06, 0xd4af37, { metalness: 1, roughness: 0.25 }, 0.01), 0.22, 0.24, 0.1, g);
    const fan = topFan(0.1, g, 0.17, 0.27, 0.0, 0x30363d);
    return finish(g, { type: 'pi', body, led: led(g, 0.26, 0.15, -0.26), fans: [fan] });
  },
  gpu(d) {
    const g = new THREE.Group();
    place(rbox(0.8, 0.05, 0.8, 0x2a2f36, { metalness: 0.8, roughness: 0.35 }, 0.02), 0, 0.025, 0, g);
    const body = place(rbox(0.7, 0.06, 0.62, 0x15181d, { metalness: 0.5, roughness: 0.4, emissive: d.color, emissiveIntensity: 0.05 }, 0.02), 0, 0.2, 0.02, g);
    for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) place(rbox(0.04, 0.3, 0.04, 0x9aa4ad, { metalness: 0.9, roughness: 0.3 }, 0.01), x, 0.18, z, g);
    const fans = [];
    for (let i = 0; i < 3; i++) {
      const card = place(rbox(0.2, 0.28, 0.5, 0x1b1f26, { metalness: 0.7, roughness: 0.3 }, 0.02), -0.25 + i * 0.25, 0.4, 0.02, g);
      place(rbox(0.205, 0.02, 0.5, d.color, { emissive: d.color, emissiveIntensity: 1.6 }, 0.005), -0.25 + i * 0.25, 0.545, 0.02, g);
      fans.push(frontFan(0.075, g, -0.25 + i * 0.25 + 0, 0.4, -0.235, 0x30363d));
      card.castShadow = true;
    }
    place(rbox(0.55, 0.14, 0.06, 0x23272e, { metalness: 0.8 }, 0.01), 0, 0.12, 0.28, g);
    return finish(g, { type: 'gpu', body, led: led(g, 0.3, 0.62, -0.28), fans });
  },
  rig6(d) {
    const g = new THREE.Group();
    const body = place(rbox(0.82, 0.04, 0.82, 0x1a1d22, { metalness: 0.9, roughness: 0.3, emissive: d.color, emissiveIntensity: 0.05 }, 0.01), 0, 0.02, 0, g);
    for (const [x, z] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) place(rbox(0.05, 0.9, 0.05, 0xaeb7bf, { metalness: 0.95, roughness: 0.25 }, 0.01), x, 0.45, z, g);
    const fans = [];
    for (let level = 0; level < 3; level++) {
      const y = 0.15 + level * 0.3;
      place(rbox(0.8, 0.03, 0.8, 0x2b3037, { metalness: 0.85, roughness: 0.35 }, 0.01), 0, y - 0.1, 0, g);
      for (let i = 0; i < 2; i++) {
        const x = -0.19 + i * 0.38;
        place(rbox(0.32, 0.2, 0.55, 0x15181d, { metalness: 0.7, roughness: 0.3 }, 0.02), x, y, 0.05, g);
        place(rbox(0.32, 0.015, 0.55, d.color, { emissive: d.color, emissiveIntensity: 1.8 }, 0.004), x, y + 0.108, 0.05, g);
        fans.push(frontFan(0.095, g, x, y, -0.235, 0x30363d));
      }
    }
    return finish(g, { type: 'rig6', body, led: led(g, 0.34, 0.9, -0.4), fans });
  },
  asic(d) {
    const g = new THREE.Group();
    const body = place(rbox(0.8, d.h * 0.85, 0.8, 0xb9c2cc, { metalness: 0.8, roughness: 0.3, emissive: d.color, emissiveIntensity: 0.05 }, 0.05), 0, d.h * 0.425, 0, g);
    place(rbox(0.82, 0.06, 0.82, 0x1a1d22, { metalness: 0.8 }, 0.02), 0, 0.03, 0, g);
    place(rbox(0.7, 0.58, 0.04, 0x0d0f12, { metalness: 0.6 }, 0.015), 0, 0.5, -0.4, g);
    for (let i = 0; i < 9; i++) place(rbox(0.7, 0.03, 0.6, 0x7e8993, { metalness: 0.9, roughness: 0.3 }, 0.005), 0, 0.2 + i * 0.07, 0.05, g);
    place(rbox(0.82, 0.05, 0.4, d.color, { emissive: d.color, emissiveIntensity: 0.8 }, 0.01), 0, d.h * 0.85, -0.2, g);
    const fans = [frontFan(0.15, g, -0.18, 0.5, -0.435, 0x30363d), frontFan(0.15, g, 0.18, 0.5, -0.435, 0x30363d)];
    return finish(g, { type: 'asic', body, led: led(g, 0.3, 0.88, -0.42), fans });
  },
  asic2(d) {
    const g = new THREE.Group();
    const body = place(rbox(0.82, d.h * 0.9, 0.82, 0x20242b, { metalness: 0.85, roughness: 0.28, emissive: d.color, emissiveIntensity: 0.05 }, 0.06), 0, d.h * 0.45, 0, g);
    for (let i = 0; i < 12; i++) place(rbox(0.78, 0.025, 0.5, 0x3a414b, { metalness: 0.9, roughness: 0.3 }, 0.004), 0, 0.2 + i * 0.07, 0.15, g);
    place(rbox(0.74, 0.8, 0.04, 0x08090b, { metalness: 0.6 }, 0.015), 0, 0.6, -0.42, g);
    place(rbox(0.04, 0.9, 0.04, d.color, { emissive: d.color, emissiveIntensity: 2 }, 0.005), -0.4, 0.6, -0.43, g);
    place(rbox(0.04, 0.9, 0.04, d.color, { emissive: d.color, emissiveIntensity: 2 }, 0.005), 0.4, 0.6, -0.43, g);
    const fans = [frontFan(0.17, g, -0.19, 0.78, -0.455, 0x3a414b), frontFan(0.17, g, 0.19, 0.78, -0.455, 0x3a414b), frontFan(0.17, g, -0.19, 0.4, -0.455, 0x3a414b), frontFan(0.17, g, 0.19, 0.4, -0.455, 0x3a414b)];
    return finish(g, { type: 'asic2', body, led: led(g, 0.3, d.h * 0.93, -0.43), fans });
  },
  fan(d) {
    const g = new THREE.Group();
    place(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 20), mat(0x23272e, { metalness: 0.7 })), 0, 0.025, 0, g);
    const body = place(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 10), mat(0xb0bec5, { metalness: 0.9, roughness: 0.3, emissive: d.color, emissiveIntensity: 0.03 })), 0, 0.28, 0, g);
    const head = new THREE.Group();
    head.position.set(0, 0.55, 0);
    head.rotation.x = -0.15;
    g.add(head);
    place(rbox(0.16, 0.16, 0.2, 0x37474f, { metalness: 0.8 }, 0.04), 0, 0, 0.12, head);
    const spin = frontFan(0.3, head, 0, 0, -0.02, 0x90a4ae);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.015, 6, 28), mat(0xcfd8dc, { metalness: 0.9, roughness: 0.25 }));
    rim.position.z = -0.03;
    head.add(rim);
    return finish(g, { type: 'fan', body, led: led(g, 0.18, 0.05, -0.28), fans: [spin] });
  },
  ac(d) {
    const g = new THREE.Group();
    const body = place(rbox(0.86, d.h, 0.66, 0xf1f4f6, { metalness: 0.1, roughness: 0.45, emissive: d.color, emissiveIntensity: 0.03 }, 0.06), 0, d.h / 2, 0, g);
    place(rbox(0.8, 0.32, 0.03, 0xdde3e7, { roughness: 0.6 }, 0.01), 0, 0.78, -0.33, g);
    for (let i = 0; i < 6; i++) place(rbox(0.76, 0.018, 0.04, 0x90a4ae, { metalness: 0.4 }, 0.004), 0, 0.2 + i * 0.045, -0.335, g);
    const dis = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.02), glow(0x40c4ff, 2.5));
    dis.position.set(0.25, 0.8, -0.35);
    g.add(dis);
    const fans = [topFan(0.2, g, -0.2, d.h + 0.005, 0, 0x607d8b), topFan(0.2, g, 0.2, d.h + 0.005, 0, 0x607d8b)];
    grille(0.2, g, -0.2, d.h + 0.02, 0, false); grille(0.2, g, 0.2, d.h + 0.02, 0, false);
    return finish(g, { type: 'ac', body, led: led(g, -0.3, 0.8, -0.35), fans });
  },
  liq(d) {
    const g = new THREE.Group();
    place(rbox(0.86, 0.1, 0.86, 0x263238, { metalness: 0.8 }, 0.03), 0, 0.05, 0, g);
    const body = place(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.8, 24), new THREE.MeshPhysicalMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.55, roughness: 0.1, transmission: 0.3, emissive: d.color, emissiveIntensity: 0.25 })), -0.2, 0.55, 0.1, g);
    place(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 24), mat(0x37474f, { metalness: 0.9 })), -0.2, 0.97, 0.1, g);
    place(rbox(0.3, 0.8, 0.5, 0x2b3a42, { metalness: 0.8, roughness: 0.35 }, 0.03), 0.28, 0.5, 0.1, g);
    for (let i = 0; i < 10; i++) place(rbox(0.26, 0.012, 0.46, 0x90a4ae, { metalness: 0.9, roughness: 0.3 }, 0.003), 0.28, 0.2 + i * 0.07, 0.1, g);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), mat(0x00e5ff, { emissive: 0x00bcd4, emissiveIntensity: 0.8 }));
    pipe.rotation.z = Math.PI / 2; pipe.position.set(0.05, 0.9, 0.1); g.add(pipe);
    const fans = [frontFan(0.11, g, 0.28, 0.35, -0.16, 0x37474f), frontFan(0.11, g, 0.28, 0.68, -0.16, 0x37474f)];
    return finish(g, { type: 'liq', body, led: led(g, -0.2, 0.9, -0.3), fans });
  },
};

export function buildItemMesh(type) {
  return builders[type](ITEMS[type]);
}

export function solarPanel() {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#12306e'; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#7fa2e0'; x.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, 128); x.moveTo(0, i * 32); x.lineTo(128, i * 32); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const p = rbox(0.9, 0.04, 0.6, 0xffffff, { map: t, metalness: 0.7, roughness: 0.2 }, 0.01);
  p.rotation.x = -0.6; p.position.y = 0.5;
  const leg = rbox(0.05, 0.5, 0.05, 0x9aa4ad, { metalness: 0.9 }, 0.01); leg.position.y = 0.25;
  g.add(p, leg);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function batteryMesh() {
  const g = new THREE.Group();
  place(rbox(0.7, 0.7, 0.5, 0x263238, { metalness: 0.7, roughness: 0.35 }, 0.05), 0, 0.35, 0, g);
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.02), glow(0x76ff03, 2.5));
    s.position.set(-0.24 + i * 0.16, 0.5, -0.26);
    g.add(s);
  }
  const cap = rbox(0.2, 0.06, 0.2, 0xb0bec5, { metalness: 0.9 }, 0.01); cap.position.set(0, 0.73, 0); g.add(cap);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function generatorMesh() {
  const g = new THREE.Group();
  place(rbox(1.4, 0.8, 0.8, 0xe65100, { metalness: 0.4, roughness: 0.45 }, 0.08), 0, 0.5, 0, g);
  place(rbox(1.5, 0.1, 0.9, 0x263238, { metalness: 0.8 }, 0.02), 0, 0.05, 0, g);
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 10), mat(0x546e7a, { metalness: 0.9 }));
  ex.position.set(0.5, 1.1, 0.2); g.add(ex);
  for (let i = 0; i < 5; i++) {
    const v = rbox(0.5, 0.025, 0.02, 0x1a1d22, {}, 0.005);
    v.position.set(-0.3, 0.35 + i * 0.1, -0.41); g.add(v);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
