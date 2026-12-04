(() => {
  'use strict';
  const LG = (window.LG = window.LG || {});
  const V3 = THREE.Vector3;
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  LG.clamp = clamp;

  function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }
  LG.canvasTex = canvasTex;

  function roundBox(w, h, d, r) {
    const s = new THREE.Shape();
    const x = -w / 2 + r, y = -h / 2 + r, iw = w - 2 * r, ih = h - 2 * r;
    s.moveTo(x - r, y);
    s.absarc(x, y, r, Math.PI, Math.PI * 1.5);
    s.lineTo(x + iw, y - r);
    s.absarc(x + iw, y, r, Math.PI * 1.5, Math.PI * 2);
    s.lineTo(x + iw + r, y + ih);
    s.absarc(x + iw, y + ih, r, 0, Math.PI * .5);
    s.lineTo(x, y + ih + r);
    s.absarc(x, y + ih, r, Math.PI * .5, Math.PI);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * .98, bevelSegments: 3, curveSegments: 5 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    g.computeVertexNormals();
    return g;
  }
  function stadium(len, hgt, depth) {
    const r = hgt / 2, s = new THREE.Shape();
    s.moveTo(-len / 2 + r, -r);
    s.lineTo(len / 2 - r, -r);
    s.absarc(len / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2);
    s.lineTo(-len / 2 + r, r);
    s.absarc(-len / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .6, bevelSize: .6, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, -depth / 2);
    return g;
  }

  const FACES = {
    idle: { col: '#6fd6c2' }, go: { col: '#6fd6c2' }, stop: { col: '#ffc95c' }, think: { col: '#9fc3ff' },
    alert: { col: '#ff7a5c' }, happy: { col: '#6fd6c2' }, off: { col: '#2a3338' },
  };
  function drawFace(g, w, h, mode) {
    g.fillStyle = '#05080a'; g.fillRect(0, 0, w, h);
    const grd = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * .7);
    grd.addColorStop(0, 'rgba(40,60,66,.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const col = (FACES[mode] || FACES.idle).col;
    g.fillStyle = col; g.strokeStyle = col;
    g.shadowColor = col; g.shadowBlur = 18;
    g.lineCap = 'round'; g.lineWidth = 14;
    const ex = [w * .31, w * .69], ey = h * .5;
    if (mode === 'stop') ex.forEach((x) => { g.beginPath(); g.moveTo(x - 24, ey); g.lineTo(x + 24, ey); g.stroke(); });
    else if (mode === 'happy') ex.forEach((x) => { g.beginPath(); g.arc(x, ey + 12, 22, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); });
    else if (mode === 'alert') {
      ex.forEach((x) => { g.fillRect(x - 6, ey - 34, 12, 42); g.beginPath(); g.arc(x, ey + 26, 7, 0, 7); g.fill(); });
    } else if (mode === 'think') {
      ex.forEach((x) => { g.beginPath(); g.ellipse(x + 8, ey - 8, 15, 19, 0, 0, 7); g.fill(); });
      g.font = 'bold 30px sans-serif'; g.fillText('…', w * .44, h * .9);
    } else if (mode !== 'off') {
      ex.forEach((x) => { g.beginPath(); g.ellipse(x, ey, 17, 23, 0, 0, 7); g.fill(); });
      g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.75)';
      ex.forEach((x) => { g.beginPath(); g.arc(x + 6, ey - 9, 5, 0, 7); g.fill(); });
    }
  }

  function buildRobot() {
    const R = new THREE.Group();
    const M = {
      shell: new THREE.MeshStandardMaterial({ color: lin(0xe9e4da), roughness: .42, metalness: .05 }),
      amber: new THREE.MeshStandardMaterial({ color: lin(0xe3a73c), roughness: .45, metalness: .15 }),
      dark: new THREE.MeshStandardMaterial({ color: lin(0x2a3035), roughness: .55, metalness: .3 }),
      steel: new THREE.MeshStandardMaterial({ color: lin(0x9aa4aa), roughness: .3, metalness: .75 }),
      lens: new THREE.MeshStandardMaterial({ color: lin(0x0b1416), roughness: .1, metalness: .2, emissive: lin(0x2fb7a2), emissiveIntensity: .6 }),
    };
    const treadTex = canvasTex(64, 16, (g, w, h) => {
      g.fillStyle = '#1b1f22'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#34393d';
      for (let i = 0; i < 8; i++) g.fillRect(i * 8, 0, 4, h);
    }, { repeat: [5, 1] });
    const tracks = [];
    [-1, 1].forEach((s) => {
      const tm = new THREE.MeshStandardMaterial({ map: treadTex.clone(), roughness: .85, metalness: .1 });
      tm.map.needsUpdate = true;
      const tr = new THREE.Mesh(stadium(34, 11, 7), tm);
      tr.rotation.y = Math.PI / 2;
      tr.position.set(s * 15, 6.1, 0);
      tr.castShadow = true;
      R.add(tr);
      const hubs = [];
      [-11.5, 0, 11.5].forEach((z) => {
        const hb = new THREE.Group();
        const disk = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 1.2, 18), M.steel);
        disk.rotation.z = Math.PI / 2;
        hb.add(disk);
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.4, 1.2), M.dark);
        spoke.position.x = 0;
        hb.add(spoke);
        hb.position.set(s * 19, 6.1, z);
        R.add(hb);
        hubs.push(hb);
      });
      tracks.push({ mat: tm, hubs, s });
    });
    const body = new THREE.Mesh(roundBox(25, 20, 26, 2.4), M.shell);
    body.position.y = 21.5; body.castShadow = true; body.receiveShadow = true;
    R.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(25.4, 3, 26.4), M.amber);
    stripe.position.y = 15.5;
    R.add(stripe);
    const panel = new THREE.Mesh(roundBox(17, 10, 1.2, .5), M.dark);
    panel.position.set(0, 23, 13.2);
    R.add(panel);
    const leds = [];
    for (let i = 0; i < 4; i++) {
      const lm = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: lin(0xffc95c), emissiveIntensity: 0 });
      const l = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, .6), lm);
      l.position.set(-5.4 + i * 3.6, 25.4, 13.9);
      R.add(l);
      leds.push(lm);
    }
    const sensor = new THREE.Group();
    const sBody = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 3, 16), M.dark);
    sBody.rotation.x = Math.PI / 2;
    sensor.add(sBody);
    [-2.6, 2.6].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.6, 16), M.steel);
      eye.rotation.x = Math.PI / 2; eye.position.x = x;
      sensor.add(eye);
      const ln = new THREE.Mesh(new THREE.CircleGeometry(1.1, 16), M.lens);
      ln.position.set(x, 0, 1.85);
      sensor.add(ln);
    });
    sensor.position.set(0, 17.2, 13.6);
    R.add(sensor);
    const bumpMat = new THREE.MeshStandardMaterial({ color: lin(0x2a3035), roughness: .5, emissive: lin(0xffc95c), emissiveIntensity: 0 });
    const bumper = new THREE.Mesh(roundBox(30, 3.2, 3, 1.2), bumpMat);
    bumper.position.set(0, 4.5, 18.6);
    R.add(bumper);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 7, 12), M.steel);
    neck.position.y = 35;
    R.add(neck);
    const head = new THREE.Group();
    const hShell = new THREE.Mesh(roundBox(20, 12.5, 11, 2.6), M.shell);
    hShell.castShadow = true;
    head.add(hShell);
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 256; faceCanvas.height = 150;
    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.encoding = THREE.sRGBEncoding;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(16, 9.4), new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false }));
    screen.position.z = 5.62;
    head.add(screen);
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 2, 16), M.amber);
      ear.rotation.z = Math.PI / 2; ear.position.x = s * 10.6;
      head.add(ear);
    });
    const antM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: lin(0x6fd6c2), emissiveIntensity: 1.2 });
    const ant = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 8), antM);
    ant.position.set(6, 10, 0);
    const antRod = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 4.5, 6), M.steel);
    antRod.position.set(6, 7, 0);
    head.add(ant, antRod);
    head.position.y = 44;
    R.add(head);
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(roundBox(3, 4, 14, 1.2), M.steel);
      arm.position.set(s * 14.2, 21, 5);
      arm.rotation.x = .25;
      R.add(arm);
      const hand = new THREE.Mesh(roundBox(4, 4.4, 4, 1.4), M.dark);
      hand.position.set(s * 14.2, 19.2, 12.4);
      R.add(hand);
    });
    R.traverse((o) => { if (o.isMesh) o.castShadow = true; });

    let faceMode = null;
    const setFace = (mode) => {
      if (mode === faceMode) return;
      faceMode = mode;
      drawFace(faceCanvas.getContext('2d'), 256, 150, mode);
      faceTex.needsUpdate = true;
      antM.emissive.copy(lin(parseInt((FACES[mode] || FACES.idle).col.slice(1), 16)));
    };
    setFace('idle');
    return { group: R, tracks, leds, bumpMat, head, setFace, sensorPos: sensor.position };
  }

  LG.Arena = function (canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    scene.background = lin(0x0c1013);
    scene.fog = new THREE.Fog(scene.background.getHex(), 420, 900);
    const camera = new THREE.PerspectiveCamera(32, 2, 1, 3000);

    scene.add(new THREE.HemisphereLight(lin(0xcfe3ea), lin(0x1a1410), .55));
    const key = new THREE.DirectionalLight(0xfff2e0, 1.35);
    key.position.set(-140, 260, 160);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 10, far: 800 });
    key.shadow.bias = -.0006;
    scene.add(key);
    const rim = new THREE.DirectionalLight(lin(0x6fd6c2), .45);
    rim.position.set(200, 120, -220);
    scene.add(rim);

    const floorTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#1c2327'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2200; i++) {
        g.fillStyle = `rgba(255,255,255,${Math.random() * .025})`;
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      g.strokeStyle = 'rgba(255,255,255,.09)'; g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
    }, { repeat: [20, 20] });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .8, metalness: .05 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const TILE = 50;

    const bot = buildRobot();
    scene.add(bot.group);

    const rayMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .55, depthWrite: false, toneMapped: false });
    const RAY_OFF = rayMat(0x6fd6c2), RAY_ON = rayMat(0xffc95c), RAY_BAD = rayMat(0xff7a5c);
    const rays = {};
    ['F', 'L', 'R'].forEach((k) => {
      const g = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 1, 6), RAY_OFF);
      beam.rotation.x = Math.PI / 2;
      g.add(beam);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x6fd6c2, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      cone.rotation.x = -Math.PI / 2;
      g.add(cone);
      const hit = new THREE.Mesh(new THREE.RingGeometry(2, 3.4, 24), RAY_ON);
      g.add(hit);
      g.position.copy(bot.sensorPos).add(new V3(0, 0, 2));
      g.rotation.y = k === 'L' ? .75 : k === 'R' ? -.75 : 0;
      g.visible = false;
      bot.group.add(g);
      rays[k] = { g, beam, cone, hit, len: 100, on: false, bad: false };
    });

    const world = new THREE.Group();
    scene.add(world);
    const boxTex = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#b48a55'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,50,20,${Math.random() * .12})`; g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 2); }
      g.fillStyle = 'rgba(230,214,170,.6)'; g.fillRect(w * .42, 0, w * .16, h);
    });
    const boxMat = new THREE.MeshStandardMaterial({ map: boxTex, roughness: .85 });
    const wallMat = new THREE.MeshStandardMaterial({ color: lin(0x4a545b), roughness: .7 });
    const obstacles = [];

    const A = { renderer, scene, camera, bot, TILE, rays };
    A.state = { x: 0, z: 0, yaw: 0, l: 0, r: 0, mode: 'hold', speed: 40, spin: [0, 0] };
    const S = A.state;

    A.clear = () => {
      while (world.children.length) {
        const o = world.children.pop();
        o.traverse((n) => { if (n.geometry) n.geometry.dispose(); if (n.material && n.material._own) { if (n.material.map) n.material.map.dispose(); n.material.dispose(); } });
      }
      obstacles.length = 0;
      Object.values(rays).forEach((r) => { r.g.visible = false; r.on = r.bad = false; });
      S.mode = 'hold'; S.l = S.r = 0; S.queue = []; S.tw = null;
      A.place(0, 0, 0);
      A.leds(0);
      A.bumper(false);
      bot.setFace('idle');
    };
    A.place = (x, z, yaw = 0) => { S.x = x; S.z = z; S.yaw = yaw; sync(); };
    A.box = (x, z, w = 36, d = 36, h = 34, kind = 'box') => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), kind === 'wall' ? wallMat : boxMat);
      m.position.set(x, h / 2, z);
      m.castShadow = m.receiveShadow = true;
      world.add(m);
      obstacles.push(m);
      return m;
    };
    A.removeBox = (m) => { world.remove(m); m.geometry.dispose(); const i = obstacles.indexOf(m); if (i >= 0) obstacles.splice(i, 1); };
    A.label = (x, z, text, { color = '#93a0a8', size = 34, w = 44, bg = null } = {}) => {
      const t = canvasTex(128, 128, (g, cw, ch) => {
        if (bg) { g.fillStyle = bg; g.fillRect(6, 6, cw - 12, ch - 12); }
        g.fillStyle = color; g.font = `600 ${size * 2}px -apple-system, "PingFang SC", sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cw / 2, ch / 2 + 4);
      });
      const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
      mat._own = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, .3, z);
      world.add(m);
      return m;
    };
    A.tile = (x, z, color = 0x6fd6c2, op = .14, size = TILE - 4) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false });
      mat._own = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, .2, z);
      world.add(m);
      return m;
    };
    A.flag = (x, z, color = 0x6fd6c2) => {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 40, 8), new THREE.MeshStandardMaterial({ color: 0x9aa4aa, metalness: .6, roughness: .3 }));
      pole.position.y = 20;
      const fm = new THREE.MeshStandardMaterial({ color: lin(color), emissive: lin(color), emissiveIntensity: .4, side: THREE.DoubleSide });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), fm);
      fl.position.set(7, 35, 0);
      g.add(pole, fl);
      g.position.set(x, 0, z);
      world.add(g);
      return g;
    };
    A.ray = (k, { show = true, len = 100, on = false, bad = false } = {}) => {
      const r = rays[k];
      Object.assign(r, { len, on, bad });
      r.g.visible = show;
      const L = Math.max(1, len);
      r.beam.scale.set(1, L, 1);
      r.beam.position.z = L / 2;
      r.beam.material = bad ? RAY_BAD : on ? RAY_ON : RAY_OFF;
      r.cone.scale.set(L * .18, L, L * .18);
      r.cone.position.z = L / 2;
      r.cone.material.color.set(bad ? 0xff7a5c : on ? 0xffc95c : 0x6fd6c2);
      r.hit.visible = on && !bad && len < 400;
      r.hit.position.z = L;
    };
    const rc = new THREE.Raycaster();
    A.sense = (k = 'F', max = 400) => {
      const r = rays[k];
      bot.group.updateMatrixWorld(true);
      const o = new V3(), d = new V3(0, 0, 1);
      r.g.getWorldPosition(o);
      d.applyQuaternion(r.g.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
      rc.set(o, d); rc.far = max;
      const hit = rc.intersectObjects(obstacles, false)[0];
      return hit ? hit.distance : Infinity;
    };
    A.leds = (n) => bot.leds.forEach((m, i) => { m.emissiveIntensity = typeof n === 'number' ? (i < n ? 2.2 : 0) : (n[i] ? 2.2 : 0); });
    A.bumper = (on) => { bot.bumpMat.emissiveIntensity = on ? 1.6 : 0; };
    A.face = (m) => bot.setFace(m);
    A.drive = (l, r) => { S.mode = 'drive'; S.l = l; S.r = r; };
    A.stop = () => { S.l = S.r = 0; };
    A.moveTo = (x, z, yaw, dur = .8) => new Promise((res) => {
      S.mode = 'tween';
      S.tw = { x0: S.x, z0: S.z, y0: S.yaw, x, z, yaw: yaw ?? S.yaw, t: 0, dur, res };
    });

    function sync() {
      bot.group.position.set(S.x, 0, S.z);
      bot.group.rotation.y = S.yaw;
    }

    /* 视角 */
    const cam = { tx: 0, ty: 15, tz: 0, dist: 260, yaw: .6, pitch: .55 };
    const camT = { ...cam };
    A.view = (o, snap = false) => { Object.assign(camT, o); if (snap) Object.assign(cam, camT); };
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: camT.yaw, pitch: camT.pitch }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      camT.yaw = drag.yaw - (e.clientX - drag.x) * .006;
      camT.pitch = clamp(drag.pitch + (e.clientY - drag.y) * .004, .2, 1.3);
    });
    const endDrag = () => { drag = null; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); camT.dist = clamp(camT.dist * (1 + Math.sign(e.deltaY) * .08), 120, 700); }, { passive: false });

    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(canvas);
    resize();

    A.tick = (dt) => {
      dt = Math.min(dt, .05);
      let vl = 0, vr = 0;
      if (S.mode === 'drive') {
        vl = S.l; vr = S.r;
        const v = (vl + vr) / 2 * S.speed, w = (vr - vl) * S.speed / 30;
        S.yaw += w * dt;
        S.x += Math.sin(S.yaw) * v * dt;
        S.z += Math.cos(S.yaw) * v * dt;
        if (A.bounds) A.bounds(S);
      } else if (S.mode === 'tween' && S.tw) {
        const t = S.tw;
        t.t = Math.min(1, t.t + dt / t.dur);
        const e = t.t < .5 ? 2 * t.t * t.t : 1 - Math.pow(-2 * t.t + 2, 2) / 2;
        const px = S.x, pz = S.z, py = S.yaw;
        S.x = t.x0 + (t.x - t.x0) * e; S.z = t.z0 + (t.z - t.z0) * e; S.yaw = t.y0 + (t.yaw - t.y0) * e;
        const fwd = ((S.x - px) * Math.sin(S.yaw) + (S.z - pz) * Math.cos(S.yaw)) / S.speed / Math.max(dt, 1e-4);
        const turn = (S.yaw - py) * 30 / S.speed / Math.max(dt, 1e-4);
        vl = fwd - turn / 2; vr = fwd + turn / 2;
        if (t.t >= 1) { S.tw = null; S.mode = 'hold'; t.res(); }
      }
      sync();
      S.spin[0] += vl * dt * 6; S.spin[1] += vr * dt * 6;
      bot.tracks.forEach((tr, i) => {
        const sp = S.spin[tr.s < 0 ? 1 : 0];
        tr.mat.map.offset.x = -sp * .25 * tr.s;
        tr.hubs.forEach((hb) => { hb.rotation.x = sp; });
      });
      bot.head.position.y = 44 + Math.sin(performance.now() / 600) * .35;
      const a = Math.min(1, dt * 4);
      for (const k in cam) cam[k] += (camT[k] - cam[k]) * a;
      const cp = Math.cos(cam.pitch);
      camera.position.set(cam.tx + cam.dist * cp * Math.sin(cam.yaw), cam.ty + cam.dist * Math.sin(cam.pitch), cam.tz + cam.dist * cp * Math.cos(cam.yaw));
      camera.lookAt(cam.tx, cam.ty, cam.tz);
      renderer.render(scene, camera);
    };
    A.clear();
    return A;
  };
})();
