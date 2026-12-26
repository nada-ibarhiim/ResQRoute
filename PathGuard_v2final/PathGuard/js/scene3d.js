(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const view = $('view');
  const ren = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFSoftShadowMap;
  view.prepend(ren.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x221a4a);
  scene.fog = new THREE.Fog(0x2a1d55, 14, 44);
  const cam = new THREE.PerspectiveCamera(55, 1, 0.05, 90);

  const P = (color, rough = 0.5, metal = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const glow = (c) => new THREE.MeshBasicMaterial({ color: c });

  const white = P(0xf4f2fa, 0.22, 0.15);
  const chrome = P(0xaab0c4, 0.25, 0.85);
  const dark = P(0x0b0d1a, 0.1, 0.6);
  const wall = P(0xcfc6ee, 0.8);
  const pink = P(0xb95bc4, 0.6);
  const skin = P(0xd8a184, 0.7);
  const cloth = P(0xf6e9f7, 0.9);

  function mesh(g, m, x, y, z, parent = scene) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  const box = (w, h, d, m, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const ball = (r, m, x, y, z, p, sx = 1, sy = 1, sz = 1) => {
    const o = mesh(new THREE.SphereGeometry(r, 24, 18), m, x, y, z, p);
    o.scale.set(sx, sy, sz);
    return o;
  };
  const tube = (a, b, h, m, x, y, z, p) => mesh(new THREE.CylinderGeometry(a, b, h, 22), m, x, y, z, p);
  const group = (x, y, z, p = scene) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    p.add(g);
    return g;
  };

  // Shared lights
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x8a3d8f, 0.58));
  const key = new THREE.DirectionalLight(0xffffff, 0.38);
  key.position.set(2, 7, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 18, bottom: -28, far: 50 });
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key);

  function panel(w, h, x, y, z, ry, p = scene) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const t = new THREE.CanvasTexture(c);
    const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }), x, y, z, p);
    m.rotation.y = ry;
    m.castShadow = false;
    return { g: c.getContext('2d'), t };
  }

  function writePanel(s, lines, color = '#6ff6ff', bg = '#0a1030') {
    const g = s.g;
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 160);
    g.fillStyle = color;
    g.textAlign = 'center';
    g.font = 'bold 28px system-ui, sans-serif';
    lines.forEach((l, idx) => g.fillText(l, 128, 52 + idx * 42, 240));
    s.t.needsUpdate = true;
  }

  function createHumanoidRobot(parent, visorHex = 0x6ff6ff, accentHex = null) {
    const bot = group(0, 0, 0, parent);
    const legs = [-0.16, 0.16].map((s) => {
      const hip = group(s, 1, 0, bot);
      ball(0.09, chrome, 0, 0, 0, hip);
      tube(0.11, 0.08, 0.42, white, 0, -0.24, 0, hip);
      const knee = group(0, -0.48, 0, hip);
      ball(0.075, chrome, 0, 0, 0, knee);
      tube(0.085, 0.065, 0.4, white, 0, -0.23, 0, knee);
      ball(0.11, white, 0, -0.47, 0.05, knee, 1, 0.55, 1.7);
      return { hip, knee };
    });
    ball(0.2, white, 0, 1.07, 0, bot, 1.15, 0.7, 0.8);
    tube(0.11, 0.13, 0.14, chrome, 0, 1.2, 0, bot);
    mesh(
      new THREE.LatheGeometry(
        [[0, 0], [0.15, 0.02], [0.19, 0.15], [0.27, 0.38], [0.24, 0.48], [0.1, 0.54], [0, 0.55]].map(
          (a) => new THREE.Vector2(...a)
        ),
        32
      ),
      white,
      0,
      1.24,
      0,
      bot
    ).scale.z = 0.72;
    if (accentHex !== null) {
      tube(0.255, 0.255, 0.045, glow(accentHex), 0, 1.38, 0, bot).scale.z = 0.72;
    }
    const chest = panel(0.17, 0.13, 0, 1.58, 0.205, 0, bot);
    for (let i = 0; i < 3; i++) tube(0.065, 0.065, 0.028, chrome, 0, 1.8 + i * 0.036, 0, bot);
    const head = group(0, 2.04, 0, bot);
    ball(0.17, white, 0, 0, 0, head, 1, 1.08, 1);
    ball(0.145, dark, 0, 0, 0.055, head, 1, 0.66, 0.9);
    for (const s of [-0.055, 0.055]) {
      box(0.03, 0.065, 0.01, glow(visorHex), s, 0.005, 0.188, head);
      tube(0.05, 0.05, 0.04, chrome, s * 3.1, 0, 0, head).rotation.z = 1.57;
    }
    const arms = [-1, 1].map((s) => {
      const sh = group(s * 0.33, 1.66, 0, bot);
      ball(0.095, white, 0, 0, 0, sh);
      tube(0.06, 0.05, 0.3, white, 0, -0.2, 0, sh);
      const el = group(0, -0.38, 0, sh);
      ball(0.055, chrome, 0, 0, 0, el);
      tube(0.055, 0.04, 0.3, white, 0, -0.18, 0, el);
      ball(0.055, chrome, 0, -0.36, 0, el, 1, 1.3, 0.6);
      return { sh, el };
    });
    return { bot, legs, chest, head, arms };
  }

  function person(x, z, ry, shirt, sit, parent = scene) {
    const g = group(x, 0, z, parent);
    g.rotation.y = ry;
    const h = sit ? -0.35 : 0;
    g.legs = [-0.13, 0.13].map((s) => {
      const leg = group(s, 0.92 + h, 0, g);
      tube(0.1, 0.075, 0.45, P(0x39406b, 0.9), 0, -0.22, 0, leg);
      const low = group(0, -0.45, 0, leg);
      tube(0.075, 0.06, 0.45, P(0x39406b, 0.9), 0, -0.22, 0, low);
      ball(0.08, dark, 0, -0.46, 0.06, low, 1, 0.6, 1.7);
      if (sit) {
        leg.rotation.x = -1.5;
        low.rotation.x = 1.5;
      }
      return leg;
    });
    tube(0.22, 0.17, 0.62, shirt, 0, 1.24 + h, 0, g);
    ball(0.22, shirt, 0, 1.52 + h, 0, g, 1.15, 0.55, 0.8);
    for (const s of [-0.29, 0.29]) {
      tube(0.065, 0.05, 0.6, shirt, s, 1.23 + h, 0, g).rotation.z = s * 0.35;
      ball(0.055, skin, s * 1.35, 0.9 + h, 0, g);
    }
    tube(0.055, 0.06, 0.1, skin, 0, 1.63 + h, 0, g);
    ball(0.15, skin, 0, 1.8 + h, 0, g, 0.9, 1.1, 0.95);
    ball(0.162, P(0x2a1a14, 0.9), 0, 1.85 + h, -0.03, g, 0.95, 0.95, 1);
    for (const s of [-0.05, 0.05]) ball(0.016, dark, s, 1.81 + h, 0.14, g);
    return g;
  }

  // =========================================================================
  // MODE 1: ORIGINAL 10-STEP CLINICAL DELIVERY STORY
  // =========================================================================
  const storyGroup = group(0, 0, 0, scene);

  for (const [c, x, z] of [
    [0xff3fd0, -2.6, -2],
    [0x42a5ff, 2.6, -7],
    [0xff3fd0, -2.6, -12],
    [0x42a5ff, 2.8, -18],
    [0xff3fd0, -2.8, -20]
  ]) {
    const l = new THREE.PointLight(c, 0.8, 9, 2);
    l.position.set(x, 2.4, z);
    storyGroup.add(l);
  }

  const storyFloor = mesh(
    new THREE.PlaneGeometry(8, 30),
    P(0x6f5cae, 0.12, 0.35, { transparent: true, opacity: 0.82 }),
    0,
    0,
    -10,
    storyGroup
  );
  storyFloor.rotation.x = -Math.PI / 2;
  storyFloor.castShadow = false;

  function neon(w, h, d, c, x, y, z, parent = storyGroup) {
    box(w, h, d, glow(c), x, y, z, parent).castShadow = false;
    box(w, h, d, glow(c), x, -y, z, parent).castShadow = false;
  }

  box(0.2, 3.4, 15, pink, -3.1, 1.7, -4.5, storyGroup);
  box(0.2, 3.4, 15, wall, 3.1, 1.7, -4.5, storyGroup);
  box(0.2, 3.4, 12, pink, -4, 1.7, -18, storyGroup);
  box(0.2, 3.4, 12, wall, 4, 1.7, -18, storyGroup);
  box(8, 3.4, 0.2, wall, 0, 1.7, -24, storyGroup);
  for (const x of [-2.55, 2.55]) box(1.3, 3.4, 0.2, wall, x, 1.7, -12, storyGroup);
  for (let z = 1; z > -12; z -= 3.5) {
    neon(0.04, 2.6, 0.08, 0xff6be0, -2.97, 1.5, z);
    box(0.06, 2.2, 1.1, P(0x8f3fa8, 0.4), -2.98, 1.1, z - 1.7, storyGroup);
  }
  for (const x of [-2.8, 2.8]) neon(0.08, 0.05, 26, x < 0 ? 0xff6be0 : 0x4fc3ff, x, 3.25, -10);
  for (let z = 0; z > -23; z -= 5) neon(1.6, 0.03, 0.1, 0xbfe8ff, 0, 3.35, z);

  const glass = P(0x8fd8ff, 0.05, 0.3, { transparent: true, opacity: 0.25 });
  const doors = [-1, 1].map((s) => {
    const d = box(1.25, 2.8, 0.05, glass, s * 0.63, 1.4, -12, storyGroup);
    box(0.04, 2.8, 0.07, chrome, -s * 0.6, 0, 0, d);
    return d;
  });

  box(0.08, 1.25, 1.8, P(0xd6249f, 0.4), 3.92, 1.9, -19, storyGroup);
  const vit = panel(1.5, 0.95, 3.86, 1.9, -19, -Math.PI / 2, storyGroup);
  box(0.1, 1, 1.3, dark, -2.95, 2.1, 0.2, storyGroup);
  const rx = panel(1.15, 0.85, -2.88, 2.1, 0.2, Math.PI / 2, storyGroup);

  box(0.9, 1, 2.2, white, -2.4, 0.5, 0.2, storyGroup);
  box(1, 0.06, 2.3, chrome, -2.4, 1.03, 0.2, storyGroup);
  for (let i = 0; i < 8; i++) {
    tube(0.07, 0.07, 0.22, P([0xff6ba8, 0x54c7ff, 0xffd166, 0x6ee7a8][i % 4], 0.3), -2.55, 1.18, -0.7 + i * 0.22, storyGroup);
  }
  tube(0.55, 0.55, 0.04, P(0x2b1f55, 0.3, 0.6), 2.1, 0.02, 2, storyGroup);
  neon(0.05, 1.4, 0.5, 0x39ffb0, 2.95, 0.9, 2);
  for (const z of [-3.5, -15.5]) {
    box(0.7, 0.9, 1.1, white, 2.6, 0.45, z, storyGroup);
    for (const y of [0.3, 0.65]) box(0.03, 0.04, 0.5, chrome, 2.23, y, z, storyGroup);
  }
  tube(0.22, 0.17, 0.45, white, -2.6, 0.22, -10.8, storyGroup);
  for (let i = 0; i < 14; i++) {
    ball(0.16, P(0x2f7d5c, 0.8), -2.6 + Math.sin(i * 2.4) * 0.22, 0.65 + i * 0.06, -10.8 + Math.cos(i * 2.4) * 0.22, storyGroup, 1, 0.45, 1);
  }

  person(-2.85, 1.1, Math.PI / 2, P(0xffffff, 0.8), false, storyGroup);
  const nurse = person(2, -19.6, -1.6, P(0x2bb3c0, 0.8), false, storyGroup);
  const chair = person(-2, -8.6, Math.PI / 2, P(0x8fb8ff, 0.9), true, storyGroup);
  for (const s of [-0.36, 0.36]) {
    const w = mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 32), dark, s, 0.33, -0.05, chair);
    w.rotation.y = Math.PI / 2;
    tube(0.02, 0.02, 0.6, chrome, s, 0.6, 0, chair).rotation.x = 1.57;
  }
  box(0.6, 0.08, 0.55, dark, 0, 0.5, 0, chair);
  box(0.6, 0.6, 0.08, dark, 0, 0.85, -0.28, chair);

  const bed = group(0.9, 0, -19, storyGroup);
  box(1.15, 0.18, 2.3, white, 0, 0.62, 0, bed);
  box(1.05, 0.16, 2.2, cloth, 0, 0.79, 0, bed);
  box(1.2, 0.8, 0.08, white, 0, 0.8, -1.18, bed);
  for (const x of [-0.45, 0.45]) {
    for (const z of [-0.95, 0.95]) {
      tube(0.04, 0.04, 0.45, chrome, x, 0.35, z, bed);
      ball(0.09, dark, x, 0.09, z, bed);
    }
  }
  ball(0.34, cloth, 0, 0.93, -0.82, bed, 1.2, 0.35, 0.7);
  ball(0.17, skin, 0, 1.08, -0.72, bed);
  ball(0.18, P(0x4a3428, 0.9), 0, 1.1, -0.8, bed);
  ball(0.5, P(0xe7b8ee, 0.95), 0, 0.9, 0.2, bed, 0.95, 0.36, 1.9);
  tube(0.06, 0.05, 0.6, skin, -0.45, 1.02, -0.2, bed).rotation.x = 1.57;
  tube(0.02, 0.02, 1.9, chrome, 1.9, 0.95, -20.2, storyGroup);
  ball(0.12, P(0x9fe3ff, 0.1, 0, { transparent: true, opacity: 0.6 }), 1.9, 1.9, -20.2, storyGroup, 0.8, 1.4, 0.5);

  const storyBotParts = createHumanoidRobot(storyGroup, 0x6ff6ff, null);
  const bot = storyBotParts.bot;
  bot.position.set(2.1, 0, 2);
  const legs = storyBotParts.legs;
  const chest = storyBotParts.chest;
  const head = storyBotParts.head;
  const arms = storyBotParts.arms;

  const med = group(0, 0, 0, storyGroup);
  box(0.34, 0.03, 0.24, chrome, 0, 0, 0, med);
  box(0.14, 0.1, 0.09, P(0xff4f9a, 0.4), -0.06, 0.07, 0, med);
  tube(0.035, 0.035, 0.13, P(0x54c7ff, 0.3), 0.09, 0.08, 0, med);

  const beam = mesh(
    new THREE.ConeGeometry(0.35, 1.1, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x6ff6ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    0,
    0,
    0,
    storyGroup
  );

  // =========================================================================
  // MODE 2: LIVE 3D PATHGUARD CORRIDOR TWIN (30m CORRIDOR + 10m & 20m BAYS)
  // =========================================================================
  const twinGroup = group(0, 0, 0, scene);
  twinGroup.visible = false;

  // Map corridor meters [0..30] -> z [15..-15]
  const mToZ = (m) => 15 - m;

  for (const [c, x, z] of [
    [0xff3fd0, -1.6, 13],
    [0x42a5ff, 1.6, 5],
    [0xff3fd0, -1.6, 0],
    [0x42a5ff, 1.6, -5],
    [0x2bb3c0, 1.6, -13]
  ]) {
    const l = new THREE.PointLight(c, 0.9, 10, 2);
    l.position.set(x, 2.5, z);
    twinGroup.add(l);
  }

  // Glossy mirrored floor for 30m corridor
  const twinFloor = mesh(
    new THREE.PlaneGeometry(7.2, 34),
    P(0x6f5cae, 0.12, 0.35, { transparent: true, opacity: 0.84 }),
    0,
    0,
    0,
    twinGroup
  );
  twinFloor.rotation.x = -Math.PI / 2;
  twinFloor.castShadow = false;

  // Corridor walls with openings at Bay 10m (z=+5) and Bay 20m (z=-5)
  box(0.2, 3.2, 32, pink, -1.7, 1.6, 0, twinGroup); // Left continuous wall
  // Right wall segments around bay openings (bay openings at z=+5 and z=-5, width 2.8m)
  box(0.2, 3.2, 9.6, wall, 1.7, 1.6, 11.2, twinGroup);  // z: 16..6.4
  box(0.2, 3.2, 7.2, wall, 1.7, 1.6, 0, twinGroup);     // z: 3.6..-3.6
  box(0.2, 3.2, 9.6, wall, 1.7, 1.6, -11.2, twinGroup); // z: -6.4..-16
  // End walls
  box(3.6, 3.2, 0.2, pink, 0, 1.6, 16, twinGroup);
  box(3.6, 3.2, 0.2, P(0x2bb3c0, 0.5), 0, 1.6, -16, twinGroup);

  // Side Bays at 10m (z = +5) and 20m (z = -5) on +x side
  const bayGlows = [10, 20].map((m) => {
    const bz = mToZ(m);
    box(2.2, 3.2, 0.2, wall, 2.7, 1.6, bz + 1.4, twinGroup);
    box(2.2, 3.2, 0.2, wall, 2.7, 1.6, bz - 1.4, twinGroup);
    box(0.2, 3.2, 3.0, P(0x4b3b8c, 0.6), 3.7, 1.6, bz, twinGroup);
    const pad = box(1.7, 0.04, 2.3, glow(0x2bb3c0), 2.55, 0.02, bz, twinGroup);
    pad.castShadow = false;
    const beacon = box(0.12, 2.4, 0.12, glow(0x5dffb0), 3.5, 1.3, bz, twinGroup);
    beacon.castShadow = false;
    const sign = panel(1.4, 0.65, 3.55, 2.3, bz, -Math.PI / 2, twinGroup);
    writePanel(sign, [`BAY ${m} m`, 'YIELD ZONE'], '#5dffb0');
    return { m, pad, beacon, sign };
  });

  // Neon strips along corridor ceiling & floor reflection
  neon(0.06, 0.05, 31, 0xff6be0, -1.5, 3.1, 0, twinGroup);
  neon(0.06, 0.05, 31, 0x4fc3ff, 1.5, 3.1, 0, twinGroup);
  for (let m = 0; m <= 30; m += 5) {
    const z = mToZ(m);
    neon(1.4, 0.03, 0.08, 0xbfe8ff, 0, 3.2, z, twinGroup);
    // Floor meter tick
    box(2.6, 0.015, 0.04, glow(m === 10 || m === 20 ? 0x5dffb0 : 0x5b47a8), 0, 0.01, z, twinGroup).castShadow = false;
  }

  const pharmSign = panel(1.8, 0.85, 0, 2.3, 15.85, Math.PI, twinGroup);
  writePanel(pharmSign, ['PHARMACY', '0 m (Urgent U)'], '#ff4fd8');
  const icuSign = panel(1.8, 0.85, 0, 2.3, -15.85, 0, twinGroup);
  writePanel(icuSign, ['ICU / WARD', '30 m (Normal N)'], '#6ff6ff');

  // Dual Humanoid Robots for Twin Mode
  const twinU = createHumanoidRobot(twinGroup, 0xff4fd8, 0xff4fd8);
  const twinN = createHumanoidRobot(twinGroup, 0x6ff6ff, 0x2bb3c0);
  writePanel(twinU.chest, ['URGENT U', '0 m'], '#ff4fd8');
  writePanel(twinN.chest, ['NORMAL N', '30 m'], '#6ff6ff');

  // Pool of pedestrian obstacles (orange figures)
  const pedMat = P(0xffb347, 0.6);
  const pedPool = Array.from({ length: 12 }, () => {
    const g = person(0, 0, 0, pedMat, false, twinGroup);
    g.visible = false;
    return g;
  });

  // =========================================================================
  // STORY STEPS & BILINGUAL CONTENT
  // =========================================================================
  const S_EN = [
    ['The nurse orders the medicine', 'The order reaches the pharmacy: antibiotic for the patient in Room 204.', 4, [[2.1, 2]], 'New order'],
    ['The robot goes to the pharmacy', 'It leaves the charging dock.', 5, [[2.1, 2], [0, 1.6], [-1.35, 0.3]], 'To pharmacy'],
    ['Loading and matching', 'The pharmacist loads the tray and the order is matched.', 5, [[-1.35, 0.3]], 'Matched ✓'],
    ['Into the corridor', 'The robot carries the tray to the ward.', 5, [[-1.35, 0.3], [0, -1.5], [0, -6.4]], 'Room 204'],
    ['Yielding to a wheelchair', 'The patient goes first.', 6, [[0, -6.4]], 'After you'],
    ['The door opens', 'The robot enters the room.', 6, [[0, -6.4], [0, -12], [-0.35, -18.9]], 'Arrived'],
    ['Checking the patient', 'It scans the wristband and waits for the nurse to confirm.', 5, [[-0.35, -18.9]], 'Verify ID'],
    ['Handing over', 'The nurse receives the medicine at the bedside.', 5, [[-0.35, -18.9], [-0.2, -17.2], [1.9, -17.2], [2, -18.7]], 'Delivered ✓'],
    ['Recording the delivery', 'The screen shows the delivery (illustrative data).', 5, [[2, -18.7]], 'Logged'],
    ['Back to charge', 'The robot returns to its dock.', 9, [[2, -18.7], [2, -17.2], [0, -15], [0, -6], [0, 0], [2.1, 2]], 'Charging']
  ];

  const S_AR = [
    ['الممرضة تطلب الدواء', 'يصل الطلب إلى الصيدلية: مضاد حيوي للمريض في الغرفة 204.', 4, [[2.1, 2]], 'طلب جديد'],
    ['الروبوت يتجه للصيدلية', 'يغادر الروبوت منصة الشحن نحو الصيدلية.', 5, [[2.1, 2], [0, 1.6], [-1.35, 0.3]], 'للصيدلية'],
    ['التحميل والمطابقة', 'يقوم الصيدلي بوضع الدواء ومطابقة الطلب رقمياً.', 5, [[-1.35, 0.3]], 'تمت المطابقة ✓'],
    ['دخول الممر الرئيسي', 'ينقل الروبوت صينية الدواء متجهاً إلى الجناح.', 5, [[-1.35, 0.3], [0, -1.5], [0, -6.4]], 'غرفة 204'],
    ['إفساح الطريق لكرسي متحرك', 'الأولوية للمريض، الروبوت يتوقف ويفسح الممر.', 6, [[0, -6.4]], 'تفضل أولاً'],
    ['فتح الباب الآلي', 'يدخل الروبوت إلى غرفة المريض 204.', 6, [[0, -6.4], [0, -12], [-0.35, -18.9]], 'وصل'],
    ['التحقق من هوية المريض', 'يمسح سوار المريض وينتظر تأكيد الممرضة.', 5, [[-0.35, -18.9]], 'تأكيد الهوية'],
    ['تسليم الدواء', 'تستلم الممرضة الدواء بجانب سرير المريض.', 5, [[-0.35, -18.9], [-0.2, -17.2], [1.9, -17.2], [2, -18.7]], 'تم التسليم ✓'],
    ['توثيق التسليم', 'تحديث شاشة المراقبة بتفاصيل التسليم (بيانات توضيحية).', 5, [[2, -18.7]], 'مسجل'],
    ['العودة للشحن', 'يعود الروبوت إلى منصة الشحن استعداداً للمهمة التالية.', 9, [[2, -18.7], [2, -17.2], [0, -15], [0, -6], [0, 0], [2.1, 2]], 'شحن']
  ];

  let lang = 'en';
  let sceneMode = 'story'; // 'story' | 'twin'
  let i = 0;
  let t = 0;
  let playing = true;
  let stepMode = false;
  let confirmed = false;
  let camMode = 'follow';
  let orbit = 0.6;
  let orbitPitch = 0.35;
  let orbitDist = 3.4;
  let clock = 0;
  let last = performance.now();

  // Live twin state synced from lab.js
  const twinState = {
    posU: 0,
    posN: 30,
    prevU: 0,
    prevN: 30,
    t: 0,
    yieldU: false,
    yieldN: false,
    outage: false,
    conflict: false,
    policyName: 'PathGuard',
    seed: 1,
    pedestrians: []
  };
  let smoothU = 0;
  let smoothN = 30;
  let smoothNX = 0;

  function stepsList() {
    return lang === 'ar' ? S_AR : S_EN;
  }

  function along(path, k) {
    if (path.length < 2) return { x: path[0][0], z: path[0][1], moving: false };
    const len = path.slice(1).map((p, j) => Math.hypot(p[0] - path[j][0], p[1] - path[j][1]));
    let d = k * len.reduce((a, b) => a + b, 0);
    for (let j = 0; j < len.length; j++) {
      if (d <= len[j] || j === len.length - 1) {
        const r = len[j] ? Math.min(1, d / len[j]) : 1;
        const a = path[j];
        const b = path[j + 1];
        return {
          x: a[0] + (b[0] - a[0]) * r,
          z: a[1] + (b[1] - a[1]) * r,
          h: Math.atan2(b[0] - a[0], b[1] - a[1]),
          moving: k < 1
        };
      }
      d -= len[j];
    }
    return { x: path[0][0], z: path[0][1], moving: false };
  }

  function updateCaptionForStory() {
    const S = stepsList();
    const [title, text, , , scr] = S[i];
    $('title').textContent = lang === 'ar' ? `${i + 1} من ${S.length}: ${title}` : `${i + 1} of ${S.length}: ${title}`;
    $('text').textContent = text;
    writePanel(storyBotParts.chest, [scr]);
    writePanel(rx, i < 2 ? ['New order', 'Room 204'] : i < 9 ? ['On the way', 'Room 204'] : ['Delivered', 'Room 204']);
    [...$('steps').children].forEach((b, j) => {
      b.className = j === i ? 'on' : '';
      b.title = S[j][0];
    });
  }

  function go(n) {
    const S = stepsList();
    i = Math.max(0, Math.min(S.length - 1, n));
    t = 0;
    if (i < 7) confirmed = false;
    updateCaptionForStory();
  }

  // Build step buttons
  S_EN.forEach((s, n) => {
    const b = document.createElement('button');
    b.textContent = n + 1;
    b.title = s[0];
    b.onclick = () => {
      setSceneMode('story');
      go(n);
      setPlay(true);
    };
    $('steps').append(b);
  });

  function setPlay(v) {
    playing = v;
    if ($('play')) {
      $('play').textContent = v
        ? (lang === 'ar' ? 'إيقاف مؤقت' : 'Pause')
        : (lang === 'ar' ? 'استئناف' : 'Resume');
    }
  }

  $('play').onclick = () => {
    const S = stepsList();
    if (sceneMode === 'twin') {
      window.PathGuardLab?.toggleReplay?.();
      return;
    }
    if (t >= 1 && i < S.length - 1) {
      go(i + 1);
      setPlay(true);
    } else {
      setPlay(!playing);
    }
  };

  $('next').onclick = () => {
    if (sceneMode === 'twin') {
      window.PathGuardLab?.replayNow?.();
      return;
    }
    const S = stepsList();
    go((i + 1) % S.length);
    setPlay(true);
  };

  $('auto').onclick = (e) => {
    stepMode = !stepMode;
    e.currentTarget.classList.toggle('on', stepMode);
  };

  $('confirm').onclick = () => {
    confirmed = true;
    writePanel(chest, ['✓ Confirmed'], '#6eff9a');
  };

  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.onclick = () => {
      camMode = b.dataset.cam;
      document.querySelectorAll('[data-cam]').forEach((o) => o.classList.toggle('on', o === b));
    };
  });

  function setSceneMode(nextMode) {
    sceneMode = nextMode === 'twin' ? 'twin' : 'story';
    storyGroup.visible = sceneMode === 'story';
    twinGroup.visible = sceneMode === 'twin';
    document.querySelectorAll('[data-scene-mode]').forEach((b) => {
      b.classList.toggle('on', b.dataset.sceneMode === sceneMode);
    });
    const storyBarIds = ['steps', 'auto'];
    storyBarIds.forEach((id) => {
      const el = $(id);
      if (el) el.style.opacity = sceneMode === 'story' ? '1' : '0.35';
    });
    if (sceneMode === 'story') {
      updateCaptionForStory();
      setPlay(playing);
    } else {
      $('confirm').style.display = 'none';
      if ($('play')) $('play').textContent = lang === 'ar' ? 'إعادة / إيقاف' : 'Play / Pause';
      updateTwinCaption();
    }
  }

  document.querySelectorAll('[data-scene-mode]').forEach((b) => {
    b.onclick = () => setSceneMode(b.dataset.sceneMode);
  });

  // Pointer orbit + wheel zoom
  let drag = null;
  view.onpointerdown = (e) => {
    drag = { x: e.clientX, y: e.clientY };
  };
  window.addEventListener('pointerup', () => {
    drag = null;
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    orbit += (e.clientX - drag.x) * 0.008;
    orbitPitch = Math.max(0.1, Math.min(1.15, orbitPitch + (e.clientY - drag.y) * 0.005));
    drag = { x: e.clientX, y: e.clientY };
  });
  view.addEventListener(
    'wheel',
    (e) => {
      if (camMode !== 'free') return;
      e.preventDefault();
      orbitDist = Math.max(2.0, Math.min(16.0, orbitDist + e.deltaY * 0.006));
    },
    { passive: false }
  );

  // Fullscreen toggle
  const fsBtn = $('fullscreen-3d');
  if (fsBtn) {
    fsBtn.onclick = () => {
      const appEl = $('app');
      if (!document.fullscreenElement) {
        appEl.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }

  let composer = null;
  if (THREE.UnrealBloomPass) {
    composer = new THREE.EffectComposer(ren);
    composer.addPass(new THREE.RenderPass(scene, cam));
    composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(512, 512), 0.55, 0.5, 0.82));
  }

  new ResizeObserver(() => {
    const w = Math.max(1, view.clientWidth);
    const h = Math.max(1, view.clientHeight);
    ren.setSize(w, h);
    if (composer) composer.setSize(w, h);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }).observe(view);

  function updateTwinCaption() {
    if (sceneMode !== 'twin') return;
    const { posU, posN, t: sec, yieldN, outage, conflict, policyName, seed } = twinState;
    const inBay = (posN === 10 || posN === 20) && (yieldN || Math.abs(posN - smoothN) < 0.08);
    if (lang === 'ar') {
      $('title').textContent = `توأم الممر ثلاثي الأبعاد — ${policyName} (تجربة #${seed})`;
      const status = conflict
        ? 'تعارض وجهاً لوجه!'
        : inBay && posU < posN
          ? `الروبوت العادي ينتظر في الخليج الجانبي (${posN} م)`
          : outage
            ? 'انقطاع اتصال لحظي (تقدير تحفظي)'
            : 'تقدم سلس في الممر';
      $('text').textContent = `الزمن ${sec} ث | العاجل U: ${posU} م | العادي N: ${posN} م — ${status}`;
    } else {
      $('title').textContent = `Live 3D Corridor Twin — ${policyName} (Trial #${seed})`;
      const status = conflict
        ? 'Head-on conflict detected!'
        : inBay && posU < posN
          ? `Normal N yielding in ${posN} m side bay`
          : outage
            ? 'Telemetry link outage active'
            : 'Corridor traversal active';
      $('text').textContent = `t = ${sec} s | Urgent U: ${posU} m | Normal N: ${posN} m — ${status}`;
    }
  }

  const eye = V(2, 1.8, 6);
  const look = V(0, 1.3, 0);

  function animateRobotLimbs(parts, walkPhase, holdTray) {
    parts.legs.forEach((l, k) => {
      const s = k ? -walkPhase : walkPhase;
      l.hip.rotation.x = s * 0.45;
      l.knee.rotation.x = Math.max(0, -s) * 0.6;
    });
    parts.arms.forEach((a, k) => {
      a.sh.rotation.x = holdTray ? -0.35 : (k ? walkPhase : -walkPhase) * 0.35;
      a.el.rotation.x = holdTray ? -1.2 : -0.15;
      a.sh.rotation.z = (k ? 1 : -1) * 0.07;
    });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;

    if (sceneMode === 'story') {
      const S = stepsList();
      const waiting = i === 6 && !confirmed;
      if (playing) {
        t = Math.min(1, t + dt / S[i][2]);
        if (t >= 1 && !waiting) {
          if (stepMode || i === S.length - 1) setPlay(false);
          else go(i + 1);
        }
      }
      $('confirm').style.display = waiting ? 'inline-block' : 'none';
      const p = along(S[i][3], t);
      bot.position.set(p.x, 0, p.z);
      let h = p.h;
      if (h === undefined) h = { 0: -0.6, 2: -Math.PI / 2, 4: Math.PI, 6: 1.9, 8: Math.PI }[i] ?? 0;
      bot.rotation.y += Math.atan2(Math.sin(h - bot.rotation.y), Math.cos(h - bot.rotation.y)) * Math.min(1, dt * 7);
      const walk = p.moving && playing ? Math.sin(clock * 7) : 0;
      const hold = (i === 2 && t > 0.6) || (i > 2 && i < 7) || (i === 7 && t < 0.85);
      animateRobotLimbs(storyBotParts, walk, hold);
      bot.updateMatrixWorld();
      if (hold) {
        med.position.copy(bot.localToWorld(V(0, 1.22, 0.46)));
        med.rotation.y = bot.rotation.y;
      } else if (i < 2) {
        med.position.set(-2.3, 1.08, 0.7);
      } else if (i === 2) {
        med.position.lerpVectors(V(-2.3, 1.08, 0.7), bot.localToWorld(V(0, 1.22, 0.46)), t / 0.6);
      } else {
        med.position.set(2, 1.1, -19.35);
        med.rotation.y = 0;
      }
      head.rotation.y = i === 4 ? Math.sin(t * 5) * 0.4 : 0;
      chair.position.x = i < 4 ? -2.2 : i === 4 ? -2.2 + 4.5 * t : 2.3;
      chair.visible = i <= 5;
      const open = (i === 5 && t > 0.2) || i === 6 || i === 7 || i === 8 || (i === 9 && t < 0.5);
      doors.forEach((d, k) => {
        d.position.x += ((k ? 1 : -1) * (open ? 1.7 : 0.63) - d.position.x) * Math.min(1, dt * 4);
      });
      beam.visible = i === 6 && !confirmed;
      if (beam.visible) {
        beam.position.set(0.4, 1.35, -19.2 + Math.sin(clock * 3) * 0.25);
        beam.rotation.z = 0.9;
      }
      nurse.position.set(2, 0, -19.6);

      const beat = [...Array(32)].map((_, k) => ((k + Math.floor(clock * 8)) % 8 === 0 ? -30 : 0));
      const g = vit.g;
      g.fillStyle = '#0a1030';
      g.fillRect(0, 0, 256, 160);
      g.strokeStyle = '#5dffb0';
      g.lineWidth = 3;
      g.beginPath();
      beat.forEach((v, k) => g.lineTo(k * 8, 80 + v));
      g.stroke();
      g.fillStyle = '#fff';
      g.font = '22px sans-serif';
      g.textAlign = 'center';
      g.fillText(i >= 8 ? 'Delivered ✓' : 'Room 204', 128, 140);
      vit.t.needsUpdate = true;

      head.visible = camMode !== 'eye';
      let want;
      let at;
      if (camMode === 'eye') {
        const f = V(Math.sin(bot.rotation.y), 0, Math.cos(bot.rotation.y));
        want = V(p.x, 2.05, p.z).addScaledVector(f, 0.2);
        at = V(p.x, 1.5, p.z).addScaledVector(f, 3);
      } else if (camMode === 'free') {
        want = V(
          p.x + Math.sin(orbit) * Math.cos(orbitPitch) * orbitDist,
          1.4 + Math.sin(orbitPitch) * orbitDist,
          p.z + Math.cos(orbit) * Math.cos(orbitPitch) * orbitDist
        );
        want.x = Math.max(-2.8, Math.min(2.8, want.x));
        at = V(p.x, 1.3, p.z);
      } else {
        at = V(p.x, 1.25, p.z);
        want =
          i < 3
            ? V(1.2, 2.2, p.z + 3.8)
            : i < 5
              ? V(1.7, 2, p.z + 3.6)
              : i === 9
                ? V(1.5, 2.4, p.z + 4)
                : V(-1.6, 2.3, p.z + 3.2);
        if (i === 4) at.z -= 1.5;
      }
      const kCam = camMode === 'eye' ? 1 : Math.min(1, dt * 2.5);
      eye.lerp(want, kCam);
      look.lerp(at, kCam);
    } else {
      // TWIN MODE ANIMATION
      const rate = Math.min(1, dt * 8);
      const prevSmoothU = smoothU;
      const prevSmoothN = smoothN;
      smoothU += (twinState.posU - smoothU) * rate;
      smoothN += (twinState.posN - smoothN) * rate;

      const uZ = mToZ(smoothU);
      const nZ = mToZ(smoothN);
      const nHoldingInBay =
        (twinState.posN === 10 || twinState.posN === 20) &&
        (twinState.yieldN || twinState.posN === twinState.prevN) &&
        twinState.posU < twinState.posN &&
        twinState.posU > 0;
      const targetNX = nHoldingInBay ? 2.4 : 0;
      smoothNX += (targetNX - smoothNX) * Math.min(1, dt * 6);

      const uX = nHoldingInBay ? -0.45 : smoothU >= 30 || smoothN <= 0 ? -0.45 : 0;
      twinU.bot.position.set(uX, 0, uZ);
      twinN.bot.position.set(smoothNX, 0, nZ);

      const uMoving = Math.abs(smoothU - prevSmoothU) > 0.002;
      const nMoving = Math.abs(smoothN - prevSmoothN) > 0.002 || Math.abs(targetNX - smoothNX) > 0.04;

      // Orient Urgent toward -z (Math.PI), Normal toward +z (0) or into bay
      const uRot = Math.PI;
      const nRot = nHoldingInBay ? -Math.PI / 2 : 0;
      twinU.bot.rotation.y += Math.atan2(Math.sin(uRot - twinU.bot.rotation.y), Math.cos(uRot - twinU.bot.rotation.y)) * Math.min(1, dt * 8);
      twinN.bot.rotation.y += Math.atan2(Math.sin(nRot - twinN.bot.rotation.y), Math.cos(nRot - twinN.bot.rotation.y)) * Math.min(1, dt * 8);

      animateRobotLimbs(twinU, uMoving ? Math.sin(clock * 8) : 0, true);
      animateRobotLimbs(twinN, nMoving ? Math.sin(clock * 8) : 0, false);

      // Highlight bay beacon if N is holding inside
      bayGlows.forEach((b) => {
        const active = nHoldingInBay && twinState.posN === b.m;
        b.pad.material.color.setHex(active ? 0x5dffb0 : 0x2bb3c0);
        b.beacon.material.color.setHex(active ? 0xff4fd8 : 0x5dffb0);
      });

      // Place pedestrians on blocked cells
      const peds = twinState.pedestrians || [];
      pedPool.forEach((pMesh, idx) => {
        if (idx < peds.length) {
          pMesh.visible = true;
          pMesh.position.set(idx % 2 === 0 ? -0.55 : 0.55, 0, mToZ(peds[idx]));
          pMesh.rotation.y = idx % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          pMesh.visible = false;
        }
      });

      twinU.head.visible = camMode !== 'eye';
      let want;
      let at;
      if (camMode === 'eye') {
        want = V(uX, 2.05, uZ - 0.2);
        at = V(uX, 1.5, uZ - 4);
      } else if (camMode === 'free') {
        const midZ = (uZ + nZ) * 0.5;
        const d = Math.max(4.5, orbitDist * 1.8);
        want = V(
          Math.sin(orbit) * Math.cos(orbitPitch) * d,
          2.2 + Math.sin(orbitPitch) * d,
          midZ + Math.cos(orbit) * Math.cos(orbitPitch) * d
        );
        at = V(0.4, 1.2, midZ);
      } else {
        const midZ = (uZ + nZ) * 0.5;
        want = V(-1.25, 3.3, midZ + 7.5);
        at = V(0.6, 1.0, midZ - 1.5);
      }
      const kCam = camMode === 'eye' ? 1 : Math.min(1, dt * 3.5);
      eye.lerp(want, kCam);
      look.lerp(at, kCam);
    }

    cam.position.copy(eye);
    cam.lookAt(look);
    if (composer) composer.render();
    else ren.render(scene, cam);
  }

  window.PathGuardScene = {
    setMode: setSceneMode,
    getMode: () => sceneMode,
    setLanguage: (nextLang) => {
      lang = nextLang === 'ar' ? 'ar' : 'en';
      if (sceneMode === 'story') {
        updateCaptionForStory();
        setPlay(playing);
      } else {
        updateTwinCaption();
      }
    },
    setTwinState: (next) => {
      Object.assign(twinState, next);
      writePanel(twinU.chest, ['URGENT U', `${twinState.posU} m`], '#ff4fd8');
      writePanel(twinN.chest, ['NORMAL N', `${twinState.posN} m`], '#6ff6ff');
      if (sceneMode === 'twin') updateTwinCaption();
    }
  };

  go(0);
  requestAnimationFrame(frame);
})();
