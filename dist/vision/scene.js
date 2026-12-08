(() => {
  'use strict';
  const VS = window.VS;
  const V3 = THREE.Vector3;
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const MM = .1;

  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }

  /* 垫圈：外圆（可带缺口）减内孔。关闭 bevel，内外圈同分段，避免入箱时侧面闪裂 */
  const steelMat = new THREE.MeshStandardMaterial({ color: lin(0x8d969e), roughness: .32, metalness: .88 });
  const stainMat = new THREE.MeshBasicMaterial({ color: 0x3a2a12, transparent: true, opacity: .78, depthWrite: false });
  const scratchMat = new THREE.MeshBasicMaterial({ color: 0xf4f7fa });
  const THICK = .2;
  VS.partMesh = (p) => {
    const { R, RI } = VS.GEO;
    const n = 128;
    const sh = new THREE.Shape();
    for (let k = 0; k <= n; k++) {
      const a = k / n * Math.PI * 2;
      let r = R;
      if (p.notch) {
        const half = Math.max(.02, p.notch.w / 2 / R);
        const d = Math.atan2(Math.sin(a - p.notch.ang), Math.cos(a - p.notch.ang));
        if (Math.abs(d) < half) {
          const q = d / half;
          r = R - p.notch.depth * Math.pow(Math.cos(q * Math.PI / 2), 2);
        }
      }
      const x = Math.cos(a) * r * MM, y = Math.sin(a) * r * MM;
      if (k === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }
    const hole = new THREE.Path();
    for (let k = 0; k <= n; k++) {
      const a = -k / n * Math.PI * 2;
      const x = Math.cos(a) * RI * MM, y = Math.sin(a) * RI * MM;
      if (k === 0) hole.moveTo(x, y); else hole.lineTo(x, y);
    }
    sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: THICK, bevelEnabled: false, curveSegments: n, steps: 1 });
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    const grp = new THREE.Group();
    const body = new THREE.Mesh(g, steelMat.clone());
    body.castShadow = false;
    grp.add(body);
    const top = THICK + .001;
    (p.scratches || []).forEach((s) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.len * MM, Math.max(.018, s.w * MM * 1.6)), scratchMat.clone());
      m.rotation.x = -Math.PI / 2; m.rotation.z = s.ang;
      m.position.set(s.x * MM, top, -s.y * MM);
      grp.add(m);
    });
    (p.stains || []).forEach((s) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(s.r * MM, 32), stainMat.clone());
      m.rotation.x = -Math.PI / 2;
      m.position.set(s.x * MM, top + .002, -s.y * MM);
      grp.add(m);
    });
    grp.userData.dispose = () => {
      grp.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    };
    return grp;
  };

  VS.Scene = function (canvas, tagsEl) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    const scene = new THREE.Scene();
    scene.background = lin(0x07090b);
    scene.fog = new THREE.Fog(0x07090b, 50, 110);
    const camera = new THREE.PerspectiveCamera(36, 1, .1, 300);
    scene.add(new THREE.HemisphereLight(0xcfdcea, 0x24221f, .55));
    const key = new THREE.DirectionalLight(0xffffff, .6);
    key.position.set(-12, 22, 14);
    scene.add(key);
    const env = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = lin(0x6b7680);
    const box = new THREE.Mesh(new THREE.BoxGeometry(40, 2, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide }));
    box.position.y = 18; envScene.add(box);
    scene.environment = env.fromScene(envScene, .04).texture;

    const S = { scene, camera, tags: [], picks: [], t: 0 };
    const mat = (c, r = .6, m = .3) => new THREE.MeshStandardMaterial({ color: lin(c), roughness: r, metalness: m });
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); scene.add(o); return o; };

    /* 地面 */
    const floorTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#121518'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2;
      for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke(); }
    }, [8, 8]);
    const floor = add(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .9 }), 0, -3.2, 0);
    floor.rotation.x = -Math.PI / 2;

    /* 传送带 */
    const BL = 30, BW = 4;
    const beltTex = canvasTex(512, 64, (g, w, h) => {
      g.fillStyle = '#1d2024'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(x, 0, 2, h); }
      for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${.02 + VS.hash(i, 2) * .03})`; g.fillRect(VS.hash(i, 1) * w, VS.hash(i, 3) * h, 1.5, 1.5); }
    }, [6, 1]);
    const belt = add(new THREE.BoxGeometry(BL, .14, BW), new THREE.MeshStandardMaterial({ map: beltTex, roughness: .85 }), 0, -.07, 0);
    const frame = mat(0x5d6670, .45, .7);
    [-1, 1].forEach((s) => {
      add(new THREE.BoxGeometry(BL + .6, .38, .14), frame, 0, -.12, s * (BW / 2 + .07));
      [-13, -4.5, 4.5, 13].forEach((x) => add(new THREE.BoxGeometry(.22, 3, .22), frame, x, -1.7, s * (BW / 2 - .1)));
    });
    [-1, 1].forEach((s) => { const r = add(new THREE.CylinderGeometry(.3, .3, BW + .1, 24), mat(0x3a3f45, .4, .8), s * BL / 2, -.15, 0); r.rotation.x = Math.PI / 2; });

    /* 检测工位：龙门架、相机、光源 */
    const dark = mat(0x23272c, .5, .5);
    [-1, 1].forEach((s) => add(new THREE.BoxGeometry(.3, 9.6, .3), frame, 0, 1.6, s * 3));
    add(new THREE.BoxGeometry(.4, .4, 6.3), frame, 0, 6.4, 0);
    add(new THREE.BoxGeometry(1, 1.2, 1), dark, 0, 5.6, 0);
    add(new THREE.CylinderGeometry(.34, .38, .9, 28), mat(0x101215, .3, .6), 0, 4.6, 0);
    add(new THREE.CylinderGeometry(.24, .24, .02, 28), new THREE.MeshStandardMaterial({ color: 0x0a1830, roughness: .05, metalness: 1 }), 0, 4.14, 0);
    const ledMat = (c) => new THREE.MeshStandardMaterial({ color: lin(0x222222), emissive: lin(c), emissiveIntensity: 0, roughness: .4 });
    const topRing = add(new THREE.TorusGeometry(.75, .1, 10, 40), ledMat(0xfff6e0), 0, 4.05, 0); topRing.rotation.x = Math.PI / 2;
    const lowRing = add(new THREE.TorusGeometry(2.2, .09, 10, 60), ledMat(0xdfefff), 0, .8, 0); lowRing.rotation.x = Math.PI / 2;
    [0, 1, 2, 3].forEach((k) => { const a = k / 4 * Math.PI * 2 + Math.PI / 4; add(new THREE.BoxGeometry(.06, .8, .06), frame, Math.cos(a) * 2.2, .4, Math.sin(a) * 2.2); });
    const backPanel = add(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), 0, .005, 0);
    backPanel.rotation.x = -Math.PI / 2;
    const bar = new THREE.Group();
    const barBody = new THREE.Mesh(new THREE.BoxGeometry(.9, .32, .3), dark);
    const barLed = new THREE.Mesh(new THREE.PlaneGeometry(.8, .22), new THREE.MeshBasicMaterial({ color: 0xfff1cc }));
    barLed.position.z = .16;
    bar.add(barBody, barLed);
    scene.add(bar);
    const lamp = new THREE.PointLight(0xfff1dc, 0, 12, 2);
    scene.add(lamp);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff1cc, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1, 24, 1, true), beamMat);
    scene.add(beam);
    const camLight = new THREE.SpotLight(0xffffff, 0, 12, .5, .6, 1.5);
    camLight.position.set(0, 4, 0); camLight.target.position.set(0, 0, 0);
    scene.add(camLight, camLight.target);

    /* 视野：从镜头到传送带的四棱锥 */
    const F = VS.GEO.FOV * MM / 2;
    const fovGeo = new THREE.BufferGeometry().setFromPoints([0, 1, 2, 3].flatMap((k) => { const c = [[F, F], [-F, F], [-F, -F], [F, -F]][k]; return [new V3(0, 4.1, 0), new V3(c[0], .02, c[1])]; }).concat([[F, F], [-F, F], [-F, F], [-F, -F], [-F, -F], [F, -F], [F, -F], [F, F]].map(([x, z]) => new V3(x, .02, z))));
    const fovMat = new THREE.LineBasicMaterial({ color: 0x6fc8e0, transparent: true, opacity: .55 });
    const fov = new THREE.LineSegments(fovGeo, fovMat);
    scene.add(fov);

    /* 剔除与分流 */
    const pusher = (x, side, col) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 1.4, 20), mat(0x8c939a, .35, .8));
      body.rotation.x = Math.PI / 2; body.position.z = -side * 3.1;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.4, 12), mat(0xd6dade, .2, .9));
      rod.rotation.x = Math.PI / 2;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.8, .5, .12), mat(col, .5, .2));
      g.add(body, rod, plate);
      g.position.set(x, .3, 0);
      scene.add(g);
      const o = { g, rod, plate, side, ext: 0, set(e) { o.ext = e; const z = -side * (2.3 - e * 4.1); plate.position.z = z; rod.position.z = (z + -side * 3.1) / 2; rod.scale.y = Math.max(.05, Math.abs(z + side * 3.1) / 1.4); } };
      o.set(0);
      return o;
    };
    const binMat = (c) => new THREE.MeshStandardMaterial({ color: lin(c), roughness: .7, metalness: .1, transparent: true, opacity: .72, depthWrite: false });
    const bin = (x, z, c) => {
      const g = new THREE.Group();
      const m = binMat(c);
      const w = 2.6, d = 1.8, hh = 1.2;
      [[0, -hh, 0, w, .08, d], [0, -hh / 2, d / 2, w, hh, .06], [0, -hh / 2, -d / 2, w, hh, .06], [w / 2, -hh / 2, 0, .06, hh, d], [-w / 2, -hh / 2, 0, .06, hh, d]].forEach(([a, b, cc, sx, sy, sz]) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(a, b, cc); g.add(o); });
      g.position.set(x, -.4, z);
      scene.add(g);
      return g;
    };
    const P_REJ = pusher(6, 1, 0xff5f57), P_REV = pusher(10.5, -1, 0xffc95c);
    const BIN = { reject: bin(6, 3.5, 0xff5f57), review: bin(10.5, -3.5, 0xffc95c), pass: bin(16.6, 0, 0x6fd68f) };
    BIN.pass.position.y = -1.2;
    S.showReview = (on) => { BIN.review.visible = on; P_REV.g.visible = on; S.tagRev.el.style.visibility = on ? '' : 'hidden'; };

    /* ---------- 标签 ---------- */
    S.tag = (pos, html, cls = '', onClick) => {
      const el = document.createElement('div');
      el.className = 'tag ' + cls;
      el.innerHTML = html;
      if (onClick) el.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
      tagsEl.appendChild(el);
      const t = { el, pos: typeof pos === 'function' ? pos : () => pos, set(h, c) { if (h != null && t._h !== h) { el.innerHTML = h; t._h = h; } if (c != null && t._c !== c) { el.className = 'tag ' + c; t._c = c; } }, remove() { el.remove(); S.tags.splice(S.tags.indexOf(t), 1); } };
      S.tags.push(t);
      return t;
    };
    S.tag(new V3(0, 7, 0), '工业相机', 'plain');
    S.tagLight = S.tag(new V3(-1.6, 1.3, 2.4), '低角度环形光', 'plain');
    S.tag(new V3(6, 1.2, -3.2), '剔除气缸', 'plain');
    S.tag(new V3(6, .6, 3.6), '不合格品', 'plain');
    S.tagRev = S.tag(new V3(10.5, .6, -3.6), '人工复核', 'plain');
    S.tag(new V3(16.6, .2, 0), '合格品', 'plain');
    S.tag(new V3(-13, .7, 0), '来料', 'plain');

    /* ---------- 打光 ---------- */
    S.light = { mode: 'ring', elev: 20, az: 30 };
    let flash = 0;
    S.setLight = (L) => {
      Object.assign(S.light, L);
      const m = S.light.mode;
      S.tagLight.set({ top: '正上方光源', ring: '低角度环形光', low: '低角度条形光', back: '背光板', eye: '放大镜观察' }[m] || '光源');
      bar.visible = m === 'low';
      beam.visible = m === 'low';
      if (m === 'low') {
        const a = S.light.az * Math.PI / 180, e = S.light.elev * Math.PI / 180, d = 3.2;
        const p = new V3(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d + .23, -Math.sin(a) * Math.cos(e) * d);
        bar.position.copy(p); bar.lookAt(0, .23, 0);
        lamp.position.copy(p);
        const mid = p.clone().multiplyScalar(.5); beam.position.copy(mid);
        beam.scale.set(1, p.length(), 1);
        beam.quaternion.setFromUnitVectors(new V3(0, -1, 0), new V3(0, .23, 0).sub(p).normalize());
      }
    };
    S.setLight({});

    /* ---------- 零件流 ---------- */
    const line = { items: [], feed: null, speed: 2.4, gap: 3.4, next: 0, single: null, run: true };
    const holder = new THREE.Group(); scene.add(holder);
    const dropOf = (route) => route === 'reject' ? { x: 6, z: 3.35, y: -.95 }
      : route === 'review' ? { x: 10.5, z: -3.35, y: -.95 }
      : { x: 16.6, z: 0, y: -1.55 };
    const disposeItem = (it) => {
      holder.remove(it.mesh);
      if (it.mesh.userData.dispose) it.mesh.userData.dispose();
    };
    const clearLine = () => { line.items.forEach(disposeItem); line.items = []; };
    S.single = (p) => {
      clearLine(); line.feed = null;
      if (!p) return;
      const it = { p, mesh: VS.partMesh(p), x: 0, z: 0, y: .0, st: 'still' };
      it.mesh.position.set(0, 0, 0);
      holder.add(it.mesh); line.items.push(it);
      line.single = it;
    };
    /* feed：list 零件清单；route(p) 返回 pass / reject / review；onShot(p) 拍照时回调 */
    S.feed = (list, { route = () => 'pass', onShot, onDone, loop = true, speed = 2.4 } = {}) => {
      clearLine(); line.single = null;
      line.feed = { list, route, onShot, onDone, loop, k: 0 };
      line.speed = speed; line.next = 0; line.run = true;
    };
    S.pause = (p) => { line.run = !p; };
    S.setSpeed = (v) => { line.speed = v; };
    const spawn = () => {
      const f = line.feed;
      if (f.k >= f.list.length) { if (!f.loop) return; f.k = 0; }
      const p = f.list[f.k++];
      const it = { p, mesh: VS.partMesh(p), x: -14, z: 0, y: 0, st: 'go', route: null, t: 0 };
      holder.add(it.mesh); line.items.push(it);
    };
    const anim = { rej: 0, rev: 0 };

    /* ---------- 相机 ---------- */
    const view = { target: new V3(1.5, 0, 0), dist: 34, yaw: -.6, pitch: .62 };
    let fly = null;
    S.views = {
      all: { target: new V3(1.5, .5, 0), dist: 34, yaw: -.6, pitch: .62 },
      station: { target: new V3(0, 1.6, 0), dist: 13, yaw: -1.3, pitch: .42 },
      part: { target: new V3(0, .2, 0), dist: 6.8, yaw: -1.35, pitch: 1.0 },
      sort: { target: new V3(8.5, 0, 0), dist: 20, yaw: -.25, pitch: .7 },
    };
    S.fly = (v, dur = 1.1) => { fly = { from: { ...view, target: view.target.clone() }, to: v, t: 0, dur }; };
    const apply = () => {
      const cp = Math.cos(view.pitch);
      camera.position.set(view.target.x + Math.sin(view.yaw) * cp * view.dist, view.target.y + Math.sin(view.pitch) * view.dist, view.target.z + Math.cos(view.yaw) * cp * view.dist);
      camera.lookAt(view.target);
    };
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      fly = null;
      if (drag.pan) {
        const k = view.dist * .0016;
        const right = new V3(Math.cos(view.yaw), 0, -Math.sin(view.yaw)), fwd = new V3(-Math.sin(view.yaw), 0, -Math.cos(view.yaw));
        view.target.addScaledVector(right, -dx * k).addScaledVector(fwd, dy * k);
      } else { view.yaw -= dx * .006; view.pitch = Math.max(.1, Math.min(1.5, view.pitch + dy * .005)); }
    });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); fly = null; view.dist = Math.max(3, Math.min(80, view.dist * (1 + e.deltaY * .001))); }, { passive: false });

    const tmp = new V3();
    S.tick = (dt) => {
      S.t += dt;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w) return;
      if (canvas.width !== Math.floor(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
      if (fly) {
        fly.t += dt / fly.dur;
        const k = fly.t >= 1 ? 1 : 1 - Math.pow(1 - fly.t, 3);
        view.target.lerpVectors(fly.from.target, fly.to.target, k);
        view.dist = fly.from.dist + (fly.to.dist - fly.from.dist) * k;
        let dy = fly.to.yaw - fly.from.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        view.yaw = fly.from.yaw + dy * k;
        view.pitch = fly.from.pitch + (fly.to.pitch - fly.from.pitch) * k;
        if (fly.t >= 1) fly = null;
      }
      apply();

      /* 零件运动 */
      const f = line.feed, v = line.run ? line.speed : 0;
      if (f && line.run) {
        line.next -= dt * v;
        if (line.next <= 0) { spawn(); line.next = line.gap; }
      }
      if (v) beltTex.offset.x -= dt * v / BL * 6;
      for (let i = line.items.length - 1; i >= 0; i--) {
        const it = line.items[i];
        if (it.st === 'go') {
          const x0 = it.x;
          it.x += dt * v;
          if (x0 < 0 && it.x >= 0) { it.route = f.route(it.p); flash = 1; if (f.onShot) f.onShot(it.p, it.route); }
          if (it.route === 'reject' && x0 < 6 && it.x >= 6) { it.x = 6; it.st = 'push'; it.t = 0; it.side = 1; anim.rej = 1; }
          if (it.route === 'review' && x0 < 10.5 && it.x >= 10.5) { it.x = 10.5; it.st = 'push'; it.t = 0; it.side = -1; anim.rev = 1; }
          if (it.x > BL / 2 - .2) {
            const d = dropOf('pass');
            it.st = 'fall'; it.t = 0; it.side = it.side || 0;
            it.from = { x: it.x, y: it.y, z: it.z };
            it.to = d;
          }
        } else if (it.st === 'push') {
          it.t += dt;
          const pushZ = it.side * (BW / 2 + .55);
          it.z += (pushZ - it.z) * Math.min(1, dt * 7);
          it.x += ( (it.route === 'reject' ? 6 : 10.5) - it.x) * Math.min(1, dt * 4);
          if (Math.abs(it.z) >= BW / 2 + .45 || it.t > .35) {
            const d = dropOf(it.route);
            it.st = 'fall'; it.t = 0;
            it.from = { x: it.x, y: it.y, z: it.z };
            it.to = d;
          }
        } else if (it.st === 'fall') {
          it.t += dt;
          const dur = .55;
          const u = Math.min(1, it.t / dur);
          const e = 1 - Math.pow(1 - u, 3);
          const f0 = it.from || { x: it.x, y: it.y, z: it.z };
          const t0 = it.to || dropOf(it.route || 'pass');
          it.x = f0.x + (t0.x - f0.x) * e;
          it.z = f0.z + (t0.z - f0.z) * e;
          /* 抛物线落入箱心，避免贴箱壁被透明面切开 */
          const arc = Math.sin(u * Math.PI) * .38;
          it.y = f0.y + (t0.y - f0.y) * e + arc * (1 - e);
          const spin = it.side || (it.route === 'pass' ? .35 : 1);
          it.mesh.rotation.x = e * .5 * spin;
          it.mesh.rotation.z = e * .22 * spin;
          const fade = u < .55 ? 1 : 1 - (u - .55) / .45;
          it.mesh.scale.setScalar(.5 + .5 * fade);
          if (!it._fadeReady) {
            it._fadeReady = true;
            it.mesh.traverse((o) => {
              if (!o.isMesh || !o.material) return;
              (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
                m.transparent = true;
                m.userData.baseOpacity = m.opacity == null ? 1 : m.opacity;
              });
            });
          }
          it.mesh.traverse((o) => {
            if (!o.isMesh || !o.material) return;
            (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
              m.opacity = (m.userData.baseOpacity == null ? 1 : m.userData.baseOpacity) * fade;
              m.depthWrite = fade > .8;
            });
          });
          if (u >= 1) {
            disposeItem(it);
            line.items.splice(i, 1);
            if (f && f.onDone) f.onDone(it.p, it.route);
            continue;
          }
        }
        it.mesh.position.set(it.x, it.y, it.z);
      }
      anim.rej = Math.max(0, anim.rej - dt * 2.2); anim.rev = Math.max(0, anim.rev - dt * 2.2);
      const pz = (a) => (a > .5 ? (1 - a) * 2 : a * 2);
      P_REJ.set(pz(anim.rej)); P_REV.set(pz(anim.rev));

      /* 光源显示 */
      flash = Math.max(0, flash - dt * 3);
      const m = S.light.mode, on = line.feed ? .35 + flash * .65 : 1;
      topRing.material.emissiveIntensity = m === 'top' || m === 'eye' ? 2.2 * on : 0;
      lowRing.material.emissiveIntensity = m === 'ring' ? 2.4 * on : 0;
      backPanel.material.opacity = m === 'back' ? .9 * on : 0;
      camLight.intensity = m === 'top' || m === 'eye' ? 3 * on : 0;
      lamp.intensity = m === 'low' ? 2.5 : 0;
      beamMat.opacity = m === 'low' ? .08 : 0;
      fovMat.opacity = .25 + flash * .6;

      renderer.render(scene, camera);
      for (const t of S.tags) {
        const p = t.pos();
        if (!p) { t.el.style.display = 'none'; continue; }
        tmp.copy(p).project(camera);
        if (tmp.z > 1 || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1) { t.el.style.display = 'none'; continue; }
        t.el.style.display = '';
        t.el.style.transform = `translate(${(tmp.x * .5 + .5) * w}px, ${(-tmp.y * .5 + .5) * h}px) translate(-50%, -100%)`;
      }
    };
    S.view = view;
    return S;
  };
})();
