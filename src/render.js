import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ITEMS, BUILDINGS } from './data.js';
import { createSurroundings, buildInterior, litMat } from './places.js';
import { buildItemMesh, solarPanel, batteryMesh, generatorMesh } from './models.js';

export const originX = (i) => BUILDINGS.slice(0, i).reduce((a, b) => a + b.size + 4, 0);

const box = (w, h, d, color, opts = {}) =>
  new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts }));

function sprite(text, color = '#fff') {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,14,30,.78)';
  g.beginPath(); g.roundRect(6, 6, 372, 148, 32); g.fill();
  g.strokeStyle = 'rgba(34,227,255,.7)'; g.lineWidth = 4; g.stroke();
  g.fillStyle = color; g.font = '800 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = text.split('\n');
  lines.forEach((l, i) => g.fillText(l, 192, 80 + (i - (lines.length - 1) / 2) * 54));
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  sp.renderOrder = 10;
  sp.scale.set(3, 1.25, 1);
  return sp;
}

function noiseCanvas(size, base, speck, count, line) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < count; i++) {
    const v = Math.random();
    g.fillStyle = speck[Math.floor(v * speck.length)];
    g.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 1.5, 1 + Math.random() * 1.5);
  }
  if (line) { g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, size, size); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const hazardTex = () => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f2c200'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#16181c';
  for (let i = -128; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 144, 128); g.lineTo(i + 128, 128); g.fill(); }
  g.strokeStyle = '#16181c'; g.lineWidth = 6; g.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const floorTexture = () => noiseCanvas(256, '#5d646d', ['rgba(255,255,255,.07)', 'rgba(0,0,0,.09)', 'rgba(40,40,50,.12)'], 5000, 'rgba(0,0,0,.45)');

export function createScene(canvas, getState, onTap) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 420);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI / 3;
  controls.minAzimuthAngle = Math.PI * 0.65;
  controls.maxAzimuthAngle = -Math.PI * 0.65;
  controls.minDistance = 4;
  controls.maxDistance = 60;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  const ambient = new THREE.HemisphereLight(0xe2ebf3, 0xb2a392, 0.7);
  const sunLight = new THREE.DirectionalLight(0xffe7c9, 1);
  sunLight.position.set(20, 40, 10);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.0008; sunLight.shadow.normalBias = 0.06;
  Object.assign(sunLight.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
  sunLight.target.position.set(10, 0, 5);
  scene.add(sunLight.target);
  scene.background = new THREE.Color();
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.ShadowMaterial({ opacity: 0.18 }));
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(25, -0.88, 12);
  contactShadow.receiveShadow = true;
  scene.add(contactShadow);
  const surroundings = createSurroundings(scene, originX);
  const floorTex = floorTexture();
  scene.add(ambient, sunLight);

  const backdrops = [0x84978d, 0x514e55, 0x87959e, 0x657f90].map(c => new THREE.Color(c));
  const night = new THREE.Color(0x26313f);
  let activeSite = 0;
  let world = new THREE.Group();
  scene.add(world);
  const itemViews = new Map();
  const rooms = [];
  const grids = [];
  const cableMats = [];
  const panelLeds = [];
  const pickables = [];
  const lamps = [];

  const ghost = box(0.9, 0.9, 0.9, 0xffffff, { transparent: true, opacity: 0.45 });
  ghost.visible = false;
  scene.add(ghost);

  function rebuild() {
    const s = getState();
    scene.remove(world);
    world = new THREE.Group();
    scene.add(world);
    itemViews.clear(); rooms.length = grids.length = 0; cableMats.length = 0; panelLeds.length = 0; pickables.length = 0; lamps.length = 0;

    BUILDINGS.forEach((def, bi) => {
      const room = new THREE.Group();
      world.add(room);
      rooms.push(room);
      room.visible = bi === activeSite;
      const b = s.buildings[bi], ox = originX(bi), size = def.size;
      const tex = floorTex.clone(); tex.needsUpdate = true; tex.repeat.set(size / 1.5, size / 1.5);
      const floor = box(size, 0.1, size, b.unlocked ? [0xffffff, 0xd9cbb2, 0xc9d3dc, 0xe8f6ff][bi] : 0x3b3f44, b.unlocked ? { map: tex } : {});
      floor.receiveShadow = true;
      floor.position.set(ox + size / 2, -0.05, size / 2);
      floor.userData = { bi, floor: true, locked: !b.unlocked };
      room.add(floor); pickables.push(floor);
      if (b.unlocked) {
        const st = floorTex.clone(); st.needsUpdate = true; st.repeat.set(0.8, size / 1.5);
        const strip = box(1.2, 0.1, size, 0xffffff, { map: st });
        strip.position.set(ox - 0.6, -0.05, size / 2);
        strip.receiveShadow = true;
        room.add(strip);
      }
      if (!b.unlocked) {
        const sp = sprite(`${def.name}\n🔒 ${def.price.toLocaleString('fr-FR')} $`, '#ffd54f');
        sp.position.set(ox + size / 2, 2, size / 2);
        room.add(sp);
        return;
      }
      const lamp = new THREE.PointLight(0xffd8a8, 0, size * 2.2, 1.5);
      lamp.position.set(ox + size / 2, 3, size / 2);
      room.add(lamp); lamps.push(lamp);
      const grid = new THREE.GridHelper(size, size, 0x333a44, 0x4a525c);
      grid.position.set(ox + size / 2, 0.03, size / 2);
      grid.visible = !!ghost.userData.active;
      grids.push(grid);
      room.add(grid);
      const wallColor = [0x7c8794, 0x9c8f7d, 0x6f8294, 0xcfd8e0][bi];
      const ledge = box(size + 1.2, 0.1, 0.56, wallColor);
      ledge.position.set(ox + size / 2 - 0.6, -0.05, size + 0.28);
      const back = box(size + 1.4, 1.6, 0.2, wallColor); back.position.set(ox + size / 2 - 0.5, 0.8, size + 0.66);
      const right = box(0.2, 1.6, size + 0.56, wallColor); right.position.set(ox + size + 0.1, 0.8, size / 2 + 0.28);
      const left = box(0.2, 1.6, size + 0.56, wallColor); left.position.set(ox - 1.2, 0.8, size / 2 + 0.28);
      room.add(ledge, back, right, left);
      for (const w of [back, right, left]) {
        const sz = w.geometry.parameters;
        const trim = box(sz.width + 0.02, 0.05, sz.depth + 0.02, [0x82694f, 0x65513f, 0x485965, 0x3f5560][bi]);
        trim.position.copy(w.position); trim.position.y = 1.62;
        room.add(trim);
      }

      const panel = box(0.2, 1.2, 0.7, 0x607d8b);
      panel.position.set(ox - 1.0, 0.7, 0.8);
      panel.userData = { bi, panel: true };
      const pled = box(0.05, 0.15, 0.15, 0x00ff00, { emissive: 0x00ff00 });
      pled.position.set(ox - 0.88, 1.0, 0.8);
      room.add(panel, pled); pickables.push(panel);
      panelLeds.push({ bi, led: pled });

      room.add(buildInterior(bi, ox, size));
      const hazard = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: hazardTex() }));
      hazard.rotation.x = -Math.PI / 2; hazard.position.set(ox - 0.6, 0.012, 0.8);
      room.add(hazard);
      const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 10), new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.4 }));
      ext.position.set(ox - 0.6, 0.25, 1.5); ext.castShadow = true; room.add(ext);

      const cableMat = new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0x442200 });
      cableMats.push({ bi, mat: cableMat });
      const seg = (x1, z1, x2, z2) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x2 - x1) + 0.06, 0.05, Math.abs(z2 - z1) + 0.06), cableMat);
        m.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
        room.add(m);
      };
      const rows = new Map();
      for (const it of b.items) {
        rows.set(it.z, Math.max(it.x, rows.get(it.z) ?? -1));
      }
      for (const [z, x] of rows) seg(ox - 0.4, z + 0.5, ox + x + 0.5, z + 0.5);
      if (rows.size) { const all = [...rows.keys()].map(z => z + 0.5).concat(0.8); seg(ox - 0.4, Math.min(...all), ox - 0.4, Math.max(...all)); }

      for (const it of b.items) {
        const m = buildItemMesh(it.type);
        m.position.set(ox + it.x + 0.5, 0, it.z + 0.5);
        m.traverse((o) => { o.userData.itemId = it.id; });
        m.userData.itemId = it.id; m.userData.bi = bi; m.userData.item = it;
        room.add(m); itemViews.set(it.id, m); pickables.push(m);
      }
    });

    // Cour technique : panneaux solaires, batteries, groupe électrogène
    // Aperçu borné du parc partagé ; les totaux réels restent dans Énergie.
    for (let i = 0; i < Math.min(30, s.power.solar); i++) {
      const p = solarPanel();
      p.position.set(-1 + (i % 10) * 1.0, 0, -3 - Math.floor(i / 10) * 1.0);
      rooms[0].add(p);
    }
    for (let i = 0; i < Math.min(10, s.power.battery); i++) {
      const b = batteryMesh();
      b.position.set(-1 + i * 0.9, 0, -7);
      rooms[0].add(b);
    }
    if (s.power.generator) {
      const g = generatorMesh();
      g.position.set(8.5, 0, -7);
      rooms[0].add(g);
    }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  function focusBuilding(i) {
    const ox = originX(i), size = BUILDINGS[i].size;
    activeSite = i;
    surroundings.sites.forEach((site, j) => { site.visible = rooms[j].visible = i === j; });
    ghost.visible = false;
    controls.maxDistance = size * 3.4;
    sunLight.target.position.set(ox + size / 2, 0, size / 2);
    sunLight.position.copy(sunLight.target.position).add(new THREE.Vector3(-12, 25, -8));
    controls.target.set(ox + size / 2, 0, size / 2);
    camera.position.set(ox + size * 1.03, size * 1.55, -size * 1.15);
    controls.update();
  }

  // Tap vs glisser
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down = null;
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables.filter(o => o.parent === rooms[activeSite]), true)[0];
    if (!hit) return null;
    let o = hit.object;
    while (o && o.userData.itemId === undefined && !o.userData.floor && !o.userData.panel) o = o.parent;
    if (!o) return null;
    const u = o.userData;
    if (u.itemId !== undefined) return { kind: 'item', id: u.itemId };
    if (u.panel) return { kind: 'panel', bi: u.bi };
    if (u.locked) return { kind: 'locked', bi: u.bi };
    const x = Math.floor(hit.point.x - originX(u.bi)), z = Math.floor(hit.point.z);
    return { kind: 'cell', bi: u.bi, x, z };
  };
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 400;
    down = null;
    if (moved < 10 && quick) { const p = pick(e); if (p) onTap(p); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!ghost.userData.active || e.buttons) return;
    const p = pick(e);
    if (p?.kind === 'cell' && p.x >= 0 && p.z >= 0 && p.x < BUILDINGS[p.bi].size && p.z < BUILDINGS[p.bi].size) {
      ghost.visible = true;
      ghost.position.set(originX(p.bi) + p.x + 0.5, 0.45, p.z + 0.5);
    } else ghost.visible = false;
  });

  function update(dt, s) {
    const sun = s.stats.sun ?? 0;
    const daylight = activeSite === 1 ? 0.32 : sun;
    scene.background.copy(night).lerp(backdrops[activeSite], 0.24 + 0.76 * daylight);
    ambient.intensity = 0.52 + 0.32 * daylight;
    sunLight.intensity = 0.32 + 0.85 * daylight;
    litMat.emissiveIntensity = 0.04 + (1 - daylight) * 0.24;
    if (activeSite === 3) for (const sp of surroundings.spinners) sp.mesh.rotation[sp.axis || 'y'] += dt * sp.speed;
    for (const l of lamps) l.intensity = 0.5 + 1.4 * (1 - daylight);

    s.buildings.forEach((b, bi) => {
      const info = s.stats.info?.[bi];
      const hot = b.temp > 70;
      for (const it of b.items) {
        const v = itemViews.get(it.id);
        if (!v) continue;
        const running = it.on && !b.tripped && !b.shutdown;
        if (running) for (const f of v.userData.fans) f.rotation.y += dt * (info?.throttle ?? 1) * 18;
        const col = !running ? 0xff0000 : hot ? 0xffa000 : 0x00ff00;
        v.userData.led.material.color.setHex(col);
        v.userData.led.material.emissive.setHex(col);
        v.userData.body.material.emissive.setHex(hot && running ? 0xff2200 : ITEMS[it.type].color);
        v.userData.body.material.emissiveIntensity = hot && running ? 0.5 : 0.05;
      }
      const pl = panelLeds.find((p) => p.bi === bi);
      if (pl) { const c = b.tripped ? 0xff0000 : 0x00ff00; pl.led.material.color.setHex(c); pl.led.material.emissive.setHex(c); }
      const cm = cableMats.find((c) => c.bi === bi);
      if (cm) cm.mat.emissive.setHex(b.tripped ? 0x000000 : 0x663300);
    });
    controls.update();
    renderer.render(scene, camera);
  }

  function setGhost(active, type) {
    ghost.userData.active = active;
    for (const grid of grids) grid.visible = active;
    ghost.visible = false;
    if (type) ghost.material.color.setHex(ITEMS[type].color);
  }

  resize();
  rebuild();
  focusBuilding(0);
  return { rebuild, update, focusBuilding, setGhost, resize };
}
