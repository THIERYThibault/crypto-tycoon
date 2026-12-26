import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ITEMS, BUILDINGS } from './data.js';
import { buildItemMesh, solarPanel, batteryMesh, generatorMesh } from './models.js';

export const originX = (i) => BUILDINGS.slice(0, i).reduce((a, b) => a + b.size + 4, 0);

const box = (w, h, d, color, opts = {}) =>
  new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts }));

function sprite(text, color = '#fff') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = color; g.font = 'bold 34px sans-serif'; g.textAlign = 'center';
  text.split('\n').forEach((l, i) => g.fillText(l, 128, 52 + i * 42));
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  sp.scale.set(4, 2, 1);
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
const floorTexture = () => noiseCanvas(256, '#5d646d', ['rgba(255,255,255,.07)', 'rgba(0,0,0,.09)', 'rgba(40,40,50,.12)'], 5000, 'rgba(0,0,0,.45)');
const grassTexture = () => { const t = noiseCanvas(256, '#2d4a2a', ['#3b6034', '#25401f', '#46703b', '#1e3319'], 9000); t.repeat.set(120, 120); return t; };

export function createScene(canvas, getState, onTap) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 300);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.maxPolarAngle = 1.4;
  controls.minDistance = 4;
  controls.maxDistance = 60;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  const ambient = new THREE.AmbientLight(0xffffff, 0.6);
  const sunLight = new THREE.DirectionalLight(0xffffff, 1);
  sunLight.position.set(20, 40, 10);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.0008; sunLight.shadow.normalBias = 0.06;
  Object.assign(sunLight.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
  sunLight.target.position.set(10, 0, 5);
  scene.add(sunLight.target);
  scene.fog = new THREE.Fog(0x87b6e8, 40, 140);
  const floorTex = floorTexture();
  scene.add(ambient, sunLight);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.position.y = -0.02;
  scene.add(ground);

  // Extérieurs : dalle béton continue, cour technique, route, arbres
  const paveTex = floorTexture(); paveTex.repeat.set(40, 12);
  const pave = new THREE.Mesh(new THREE.BoxGeometry(60, 0.06, 20), new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.95, color: 0xb8bcc2 }));
  pave.position.set(24, -0.04, 0); pave.receiveShadow = true;
  const yard = new THREE.Mesh(new THREE.BoxGeometry(60, 0.05, 11), new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.95, color: 0xb8bcc2 }));
  yard.position.set(24, -0.035, -7); yard.receiveShadow = true;
  const roadTex = noiseCanvas(256, '#2b2e33', ['rgba(255,255,255,.05)', 'rgba(0,0,0,.2)'], 5000);
  roadTex.repeat.set(30, 2);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 7), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 }));
  road.rotation.x = -Math.PI / 2; road.position.set(24, -0.01, -18);
  road.receiveShadow = true;
  scene.add(pave, yard, road);
  for (let i = -8; i < 12; i++) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.2), new THREE.MeshStandardMaterial({ color: 0xe8e2c0, roughness: 0.8 }));
    dash.rotation.x = -Math.PI / 2; dash.position.set(i * 5, 0.0, -18);
    scene.add(dash);
  }
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 1 });
  const leafMs = [0x2e7d32, 0x388e3c, 0x1b5e20].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const seed = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 70; i++) {
    const x = -20 + seed(i) * 110, z = 14 + seed(i + 100) * 40;
    const h = 1.6 + seed(i + 200) * 1.6;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, h * 0.5, 6), trunkM);
    tr.position.set(x, h * 0.25, z);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.9 + seed(i + 300) * 0.5, h, 7), leafMs[i % 3]);
    crown.position.set(x, h * 0.5 + h * 0.4, z);
    tr.castShadow = crown.castShadow = true;
    scene.add(tr, crown);
  }
  const fenceM = new THREE.MeshStandardMaterial({ color: 0x78909c, metalness: 0.7, roughness: 0.4 });
  for (let x = -4; x <= 54; x += 2) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), fenceM);
    post.position.set(x, 0.5, -12); post.castShadow = true;
    scene.add(post);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(58, 0.05, 0.04), fenceM);
  rail.position.set(25, 0.85, -12);
  scene.add(rail);

  const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.5, 1.15);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let world = new THREE.Group();
  scene.add(world);
  const itemViews = new Map();
  const floors = [];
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
    itemViews.clear(); floors.length = 0; cableMats.length = 0; panelLeds.length = 0; pickables.length = 0; lamps.length = 0;

    BUILDINGS.forEach((def, bi) => {
      const b = s.buildings[bi], ox = originX(bi), size = def.size;
      const tex = floorTex.clone(); tex.needsUpdate = true; tex.repeat.set(size / 1.5, size / 1.5);
      const floor = box(size, 0.1, size, b.unlocked ? 0xffffff : 0x3b3f44, b.unlocked ? { map: tex } : {});
      floor.receiveShadow = true;
      floor.position.set(ox + size / 2, -0.05, size / 2);
      floor.userData = { bi, floor: true, locked: !b.unlocked };
      world.add(floor); pickables.push(floor);
      if (b.unlocked) {
        const st = floorTex.clone(); st.needsUpdate = true; st.repeat.set(0.8, size / 1.5);
        const strip = box(1.2, 0.1, size, 0xffffff, { map: st });
        strip.position.set(ox - 0.6, -0.05, size / 2);
        strip.receiveShadow = true;
        world.add(strip);
      }
      if (!b.unlocked) {
        const sp = sprite(`${def.name}\n🔒 ${def.price.toLocaleString('fr-FR')} $`, '#ffd54f');
        sp.position.set(ox + size / 2, 2, size / 2);
        world.add(sp);
        return;
      }
      const lamp = new THREE.PointLight(0xffd8a8, 0, size * 2.2, 1.5);
      lamp.position.set(ox + size / 2, 3, size / 2);
      world.add(lamp); lamps.push(lamp);
      const bulb = box(1.2, 0.06, 0.3, 0xffffff, { emissive: 0xffe0b0, emissiveIntensity: 1.5 });
      bulb.position.set(ox + size / 2, 2.6, size / 2);
      world.add(bulb);
      const grid = new THREE.GridHelper(size, size, 0x333a44, 0x4a525c);
      grid.position.set(ox + size / 2, 0.03, size / 2);
      world.add(grid);
      const wallColor = 0x7c8794;
      const back = box(size + 1.4, 1.6, 0.2, wallColor); back.position.set(ox + size / 2 - 0.5, 0.8, size + 0.1);
      const right = box(0.2, 1.6, size, wallColor); right.position.set(ox + size + 0.1, 0.8, size / 2);
      const left = box(0.2, 1.6, size, wallColor); left.position.set(ox - 1.2, 0.8, size / 2);
      world.add(back, right, left);
      for (const w of [back, right, left]) {
        const sz = w.geometry.parameters;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(sz.width + 0.02, 0.05, sz.depth + 0.02), new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 0.6 }));
        trim.position.copy(w.position); trim.position.y = 1.62;
        world.add(trim);
      }

      const panel = box(0.2, 1.2, 0.7, 0x607d8b);
      panel.position.set(ox - 1.0, 0.7, 0.8);
      panel.userData = { bi, panel: true };
      const pled = box(0.05, 0.15, 0.15, 0x00ff00, { emissive: 0x00ff00 });
      pled.position.set(ox - 0.88, 1.0, 0.8);
      world.add(panel, pled); pickables.push(panel);
      panelLeds.push({ bi, led: pled });

      const cableMat = new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0x442200 });
      cableMats.push({ bi, mat: cableMat });
      const seg = (x1, z1, x2, z2) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x2 - x1) + 0.06, 0.05, Math.abs(z2 - z1) + 0.06), cableMat);
        m.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
        world.add(m);
      };
      const zs = new Set();
      for (const it of b.items) {
        seg(ox - 0.9, it.z + 0.5, ox + it.x + 0.5, it.z + 0.5);
        zs.add(it.z + 0.5);
      }
      if (zs.size) { const all = [...zs, 0.8]; seg(ox - 0.9, Math.min(...all), ox - 0.9, Math.max(...all)); }

      for (const it of b.items) {
        const m = buildItemMesh(it.type);
        m.position.set(ox + it.x + 0.5, 0, it.z + 0.5);
        m.traverse((o) => { o.userData.itemId = it.id; });
        m.userData.itemId = it.id; m.userData.bi = bi; m.userData.item = it;
        world.add(m); itemViews.set(it.id, m); pickables.push(m);
      }
    });

    // Cour technique : panneaux solaires, batteries, groupe électrogène
    for (let i = 0; i < s.power.solar; i++) {
      const p = solarPanel();
      p.position.set(-1 + (i % 10) * 1.0, 0, -3 - Math.floor(i / 10) * 1.0);
      world.add(p);
    }
    for (let i = 0; i < s.power.battery; i++) {
      const b = batteryMesh();
      b.position.set(-1 + i * 0.9, 0, -7);
      world.add(b);
    }
    if (s.power.generator) {
      const g = generatorMesh();
      g.position.set(8, 0, -7);
      world.add(g);
    }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  function focusBuilding(i) {
    const ox = originX(i), size = BUILDINGS[i].size;
    controls.target.set(ox + size / 2, 0, size / 2);
    camera.position.set(ox + size / 2, size * 1.6, -size * 0.6);
  }

  // Tap vs glisser
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down = null;
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, true)[0];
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

  const day = new THREE.Color(0x87b6e8), night = new THREE.Color(0x0b1020);
  let clock = 0;
  function update(dt, s) {
    clock += dt;
    const sun = s.stats.sun ?? 0;
    scene.background = day.clone().lerp(night, 1 - sun);
    ambient.intensity = 0.2 + 0.3 * sun;
    sunLight.intensity = 0.15 + 0.75 * sun;
    scene.fog.color.copy(scene.background);
    for (const l of lamps) l.intensity = 6 * (1 - sun) + 1.5;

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
    composer.render();
  }

  function setGhost(active, type) {
    ghost.userData.active = active;
    ghost.visible = false;
    if (type) ghost.material.color.setHex(ITEMS[type].color);
  }

  resize();
  rebuild();
  focusBuilding(0);
  return { rebuild, update, focusBuilding, setGhost, resize };
}
