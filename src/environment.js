import * as THREE from 'three';

const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

function windowTextures() {
  const draw = (lit) => (g, w, h) => {
    g.fillStyle = lit ? '#000' : '#7d8794'; g.fillRect(0, 0, w, h);
    for (let y = 6; y < h - 6; y += 12) for (let x = 5; x < w - 5; x += 10) {
      const on = rnd(x * 7 + y * 13) > 0.45;
      g.fillStyle = lit ? (on ? (rnd(x + y) > 0.5 ? '#ffd27a' : '#bfe6ff') : '#000') : (on ? '#a9c4dd' : '#4d5968');
      g.fillRect(x, y, 6, 7);
    }
  };
  const map = canvasTex(128, 256, draw(false));
  const emissive = canvasTex(128, 256, draw(true));
  map.wrapS = map.wrapT = emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
  return { map, emissive };
}

const cloudTexture = () => canvasTex(128, 128, (g, w, h) => {
  for (let i = 0; i < 9; i++) {
    const x = 30 + rnd(i) * 68, y = 50 + rnd(i + 20) * 30, r = 18 + rnd(i + 40) * 18;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  }
});

const glowTexture = (inner, outer) => canvasTex(128, 128, (g, w, h) => {
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner); grad.addColorStop(0.25, inner); grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
});

export function groundTexture() {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#35592f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = rnd(i) * w, y = rnd(i + 90) * h, r = 30 + rnd(i + 200) * 70;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      const col = ['58,98,48', '40,72,36', '74,112,52', '60,84,40'][i % 4];
      grad.addColorStop(0, `rgba(${col},.55)`); grad.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 14000; i++) {
      g.fillStyle = ['#4a7a3c', '#2b4d27', '#5a8a45', '#3a6232', '#6b9a4c'][i % 5];
      g.fillRect(rnd(i * 3) * w, rnd(i * 3 + 1) * h, 1.2, 2 + rnd(i * 3 + 2) * 3);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(70, 70);
  return t;
}

function ridge(radius, height, base, color, seedOff, rough) {
  const geo = new THREE.CylinderGeometry(radius, radius, height, 160, 1, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0) continue;
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const n = Math.sin(a * 7 + seedOff) * 0.5 + Math.sin(a * 17 + seedOff * 2) * 0.3 + Math.sin(a * 41 + seedOff * 3) * 0.2 * rough;
    pos.setY(i, height / 2 + n * height * 0.55 + height * 0.1);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true, side: THREE.BackSide }));
  m.position.y = base;
  return m;
}

function car(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 1.1), new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.5 }));
  body.position.y = 0.45;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 0.95), new THREE.MeshStandardMaterial({ color: 0x1a2430, roughness: 0.2, metalness: 0.7 }));
  cab.position.set(-0.1, 0.95, 0);
  const wm = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  for (const [x, z] of [[0.75, 0.55], [0.75, -0.55], [-0.75, 0.55], [-0.75, -0.55]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 12), wm);
    w.rotation.x = Math.PI / 2; w.position.set(x, 0.26, z); g.add(w);
  }
  const head = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xfff2c0, emissiveIntensity: 1.5 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 1.2 });
  for (const z of [-0.38, 0.38]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.2), head); h.position.set(1.2, 0.5, z);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.2), tail); t.position.set(-1.2, 0.5, z);
    g.add(h, t);
  }
  body.castShadow = cab.castShadow = true;
  g.add(body, cab);
  return g;
}

export function createEnvironment(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const dayTop = new THREE.Color(0x2f6fd6), dayHor = new THREE.Color(0xbfdcf5);
  const duskTop = new THREE.Color(0x1d2a5c), duskHor = new THREE.Color(0xff9a5c);
  const nightTop = new THREE.Color(0x040712), nightHor = new THREE.Color(0x16203f);

  // Ciel
  const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(330, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(hor, top, pow(h, 0.55)), 1.0); }',
    }),
  );
  sky.renderOrder = -10;
  root.add(sky);

  const starPos = new Float32Array(600 * 3);
  for (let i = 0; i < 600; i++) {
    const a = rnd(i) * Math.PI * 2, e = 0.15 + rnd(i + 700) * 1.3;
    starPos.set([Math.cos(a) * Math.cos(e) * 300, Math.sin(e) * 300, Math.sin(a) * Math.cos(e) * 300], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  root.add(stars);

  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,248,220,1)', 'rgba(255,200,120,0)'), fog: false, depthWrite: false, transparent: true }));
  sunSprite.scale.set(70, 70, 1);
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(210,225,255,1)', 'rgba(150,180,255,0)'), fog: false, depthWrite: false, transparent: true }));
  moonSprite.scale.set(40, 40, 1);
  root.add(sunSprite, moonSprite);

  // Nuages
  const cloudTex = cloudTexture();
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
    const s = 50 + rnd(i + 5) * 60;
    m.scale.set(s, s * 0.5, 1);
    m.position.set(-250 + rnd(i) * 500, 70 + rnd(i + 30) * 50, -250 + rnd(i + 60) * 500);
    clouds.push(m); root.add(m);
  }

  // Montagnes
  const mats = [];
  [[230, 40, -2, 0x56708f, 1.3, 1], [190, 26, -2, 0x4a6a62, 4.1, 0.8], [150, 14, -1, 0x3d5f48, 7.7, 0.6]].forEach(([r, h, y, c, so, ro]) => {
    const m = ridge(r, h, y, c, so, ro);
    root.add(m); mats.push(m.material);
  });

  // Ville + maisons (fenêtres allumées la nuit)
  const win = windowTextures();
  const bMat = new THREE.MeshStandardMaterial({ map: win.map, emissiveMap: win.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6, metalness: 0.2, color: 0xaab4c2 });
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bMat, 70);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 70; i++) {
    const a = rnd(i) * Math.PI * 2;
    const r = 105 + rnd(i + 50) * 30;
    const w = 6 + rnd(i + 100) * 8, h = 12 + rnd(i + 150) * 42 * (0.4 + Math.abs(Math.sin(a * 2)));
    dummy.position.set(24 + Math.cos(a) * r, h / 2 - 1, 6 + Math.sin(a) * r);
    dummy.scale.set(w, h, w * (0.8 + rnd(i + 200) * 0.6));
    dummy.rotation.y = rnd(i + 250) * 0.4;
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);
  }
  root.add(towers);

  const hMap = win.map.clone(), hEmi = win.emissive.clone();
  hMap.repeat.set(0.5, 0.3); hEmi.repeat.set(0.5, 0.3); hMap.needsUpdate = hEmi.needsUpdate = true;
  const houseWall = new THREE.MeshStandardMaterial({ map: hMap, emissiveMap: hEmi, emissive: 0xffffff, emissiveIntensity: 0, color: 0xe6dccb, roughness: 0.85 });
  const roofM = new THREE.MeshStandardMaterial({ color: 0x8d4b3b, roughness: 0.85 });
  const houses = [[-14, 26], [-4, 32], [10, 30], [30, 34], [44, 28], [58, 33], [-24, 36], [70, 30]];
  houses.forEach(([x, z], i) => {
    const w = 6 + rnd(i) * 2, d = 5 + rnd(i + 9) * 2, h = 3.2 + rnd(i + 3);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), houseWall);
    body.position.set(x, h / 2, z);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.2, 4), roofM);
    roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); roof.position.set(x, h + 1.1, z);
    body.castShadow = roof.castShadow = true;
    root.add(body, roof);
  });

  // Arbres instanciés
  const pineTrunk = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 1 });
  const N = 260;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.17, 1, 6), pineTrunk, N);
  const pines = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), N);
  const pines2 = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 0.8, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), N);
  const rounds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), N);
  const col = new THREE.Color();
  let tn = 0, pn = 0, rn = 0;
  for (let i = 0; i < N; i++) {
    let x = -90 + rnd(i * 2) * 250, z = 12 + rnd(i * 2 + 1) * 80;
    if (rnd(i + 900) > 0.65) z = -30 - rnd(i + 950) * 60;
    if (z > 18 && z < 40 && houses.some(([hx, hz]) => Math.abs(hx - x) < 7 && Math.abs(hz - z) < 6)) continue;
    const h = 2 + rnd(i + 200) * 2.6;
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, h * 0.2, z); dummy.scale.set(1, h * 0.4, 1); dummy.updateMatrix();
    trunks.setMatrixAt(tn++, dummy.matrix);
    if (i % 3 === 0) {
      dummy.position.set(x, h * 0.65, z); dummy.scale.set(1.2 + rnd(i) * 0.5, h * 0.5, 1.2 + rnd(i) * 0.5); dummy.updateMatrix();
      rounds.setMatrixAt(rn, dummy.matrix);
      rounds.setColorAt(rn++, col.setHSL(0.24 + rnd(i + 3) * 0.1, 0.5, 0.25 + rnd(i + 4) * 0.12));
    } else {
      dummy.position.set(x, h * 0.65, z); dummy.scale.set(1 + rnd(i) * 0.5, h, 1 + rnd(i) * 0.5); dummy.updateMatrix();
      pines.setMatrixAt(pn, dummy.matrix);
      pines.setColorAt(pn, col.setHSL(0.33 + rnd(i + 3) * 0.05, 0.55, 0.18 + rnd(i + 4) * 0.1));
      dummy.position.set(x, h * 1.02, z); dummy.scale.set(1.1 + rnd(i) * 0.5, h * 0.8, 1.1 + rnd(i) * 0.5); dummy.updateMatrix();
      pines2.setMatrixAt(pn, dummy.matrix);
      pines2.setColorAt(pn++, col.setHSL(0.33 + rnd(i + 3) * 0.05, 0.55, 0.2 + rnd(i + 4) * 0.1));
    }
  }
  trunks.count = tn; pines.count = pines2.count = pn; rounds.count = rn;
  for (const m of [trunks, pines, pines2, rounds]) { m.castShadow = true; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; root.add(m); }

  // Buissons, rochers et fleurs
  const bushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), 120);
  for (let i = 0; i < 120; i++) {
    const x = -20 + rnd(i + 11) * 100, z = i % 2 ? 12.5 + rnd(i) * 4 : -24 - rnd(i) * 6;
    const s = 0.6 + rnd(i + 5) * 0.8;
    dummy.position.set(x, s * 0.3, z); dummy.scale.set(s, s * 0.7, s); dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
    bushes.setColorAt(i, col.setHSL(0.27 + rnd(i) * 0.08, 0.5, 0.22 + rnd(i + 2) * 0.1));
  }
  bushes.castShadow = true;
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0x7b8088, roughness: 1, flatShading: true }), 40);
  for (let i = 0; i < 40; i++) {
    const s = 0.3 + rnd(i + 70) * 0.8;
    dummy.position.set(-30 + rnd(i + 71) * 120, s * 0.25, i % 2 ? 14 + rnd(i) * 30 : -25 - rnd(i) * 20);
    dummy.rotation.set(rnd(i), rnd(i + 1), 0); dummy.scale.set(s, s * 0.7, s); dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  dummy.rotation.set(0, 0, 0);
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 5, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x222222 }), 200);
  for (let i = 0; i < 200; i++) {
    dummy.position.set(-30 + rnd(i + 31) * 120, 0.07, i % 2 ? 13 + rnd(i) * 8 : -23 - rnd(i) * 8);
    dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    flowers.setColorAt(i, col.set(['#ffd54f', '#ff8a80', '#ffffff', '#b39ddb', '#ff80ab'][i % 5]));
  }
  root.add(bushes, rocks, flowers);

  // Trottoirs, lampadaires, voitures
  const walk = new THREE.Mesh(new THREE.BoxGeometry(200, 0.12, 2), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.95 }));
  walk.position.set(24, 0.0, -14.2); walk.receiveShadow = true;
  const walk2 = walk.clone(); walk2.position.z = -21.8;
  root.add(walk, walk2);
  const poleM = new THREE.MeshStandardMaterial({ color: 0x3b4450, metalness: 0.6, roughness: 0.5 });
  const lampM = new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffd08a, emissiveIntensity: 0.2 });
  for (let i = -6; i <= 14; i++) {
    const x = i * 8;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8), poleM); pole.position.set(x, 2.2, -21.6);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.4), poleM); arm.position.set(x, 4.4, -20.9);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.3), lampM); bulb.position.set(x, 4.32, -20.3);
    pole.castShadow = true;
    root.add(pole, arm, bulb);
  }
  const cars = [];
  [0x1e88e5, 0xe53935, 0xfdd835, 0x43a047, 0xf5f5f5, 0x8e24aa].forEach((c, i) => {
    const v = car(c);
    const dir = i % 2 ? -1 : 1;
    v.userData = { dir, speed: 6 + rnd(i) * 5, x: -60 + i * 28 };
    v.position.set(v.userData.x, 0, -18 + dir * -1.6);
    if (dir < 0) v.rotation.y = Math.PI;
    cars.push(v); root.add(v);
  });

  // Ambiance : zone technique (barrières, bidons, palettes)
  const barrel = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.5, metalness: 0.4 });
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.8, 12), barrel);
    b.position.set(-3.2 + (i % 2) * 0.6, 0.4, 14.5 + Math.floor(i / 2) * 0.6 + 6); b.castShadow = true; root.add(b);
  }
  const crateM = new THREE.MeshStandardMaterial({ color: 0xa1783f, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), crateM);
    c.position.set(4 + (i % 3) * 1.0, 0.35 + Math.floor(i / 3) * 0.7, 16 + (i % 2) * 0.1); c.rotation.y = rnd(i) * 0.3; c.castShadow = true; root.add(c);
  }

  const lerpSky = (sun) => {
    const k = Math.max(0, Math.min(1, sun));
    const dusk = Math.max(0, 1 - Math.abs(k - 0.35) / 0.3);
    skyU.top.value.copy(nightTop).lerp(dayTop, k).lerp(duskTop, dusk * 0.5);
    skyU.hor.value.copy(nightHor).lerp(dayHor, k).lerp(duskHor, dusk * 0.7);
    return k;
  };

  return {
    fogColor: new THREE.Color(),
    update(dt, sun, timeOfDay) {
      const k = lerpSky(sun);
      this.fogColor.copy(skyU.hor.value);
      const ang = timeOfDay * Math.PI * 2 - Math.PI / 2;
      sunSprite.position.set(Math.cos(ang) * 260, Math.sin(ang) * 220 + 10, -100);
      moonSprite.position.set(-Math.cos(ang) * 260, -Math.sin(ang) * 220 + 10, -100);
      sunSprite.visible = sunSprite.position.y > -20;
      moonSprite.visible = moonSprite.position.y > -20;
      stars.material.opacity = Math.max(0, 1 - k * 2.2);
      const lit = Math.max(0, 1 - k * 1.6);
      bMat.emissiveIntensity = houseWall.emissiveIntensity = lit * 1.3;
      lampM.emissiveIntensity = 0.2 + lit * 3;
      mats.forEach((m, i) => m.color.setScalar(1).multiply(new THREE.Color([0x56708f, 0x4a6a62, 0x3d5f48][i])).multiplyScalar(0.25 + 0.75 * k));
      for (const c of clouds) {
        c.position.x += dt * 1.5; if (c.position.x > 260) c.position.x = -260;
        c.material.opacity = 0.2 + 0.65 * k;
        c.material.color.setScalar(0.35 + 0.65 * k);
      }
      for (const v of cars) {
        const u = v.userData;
        u.x += u.dir * u.speed * dt;
        if (u.x > 110) u.x = -70; if (u.x < -70) u.x = 110;
        v.position.x = u.x;
      }
    },
  };
}
