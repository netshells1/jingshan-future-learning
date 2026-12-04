(() => {
  'use strict';
  const MN = window.MN;
  const V3 = THREE.Vector3;
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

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
  function speckle(g, w, h, n, cols, rMax, seed) {
    for (let i = 0; i < n; i++) {
      const x = MN.hash(i, seed) * w, y = MN.hash(i, seed + 1) * h, r = .5 + MN.hash(i, seed + 2) * rMax;
      g.fillStyle = cols[Math.floor(MN.hash(i, seed + 3) * cols.length)];
      g.beginPath(); g.ellipse(x, y, r * (1 + MN.hash(i, 9)), r, MN.hash(i, 4) * 3, 0, Math.PI * 2); g.fill();
    }
  }
  const TEX = {};
  TEX.rock = () => TEX._rock || (TEX._rock = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#5d5a55'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2600, ['#4a4844', '#6b6862', '#57544f', '#757069', '#3f3d3a'], 7, 11);
    g.globalAlpha = .25;
    for (let i = 0; i < 40; i++) { g.strokeStyle = '#2f2d2a'; g.lineWidth = 1 + MN.hash(i, 5) * 2; g.beginPath(); let x = MN.hash(i, 6) * w, y = MN.hash(i, 7) * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (MN.hash(i, k) - .5) * 60; y += (MN.hash(k, i) - .3) * 30; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1;
  }, [6, 1]));
  TEX.coal = () => TEX._coal || (TEX._coal = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#141416'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4 + MN.hash(y, 3) * 10) { g.fillStyle = `rgba(${40 + MN.hash(y, 1) * 30},${40 + MN.hash(y, 1) * 30},${46 + MN.hash(y, 1) * 30},.5)`; g.fillRect(0, y, w, 1 + MN.hash(y, 2) * 3); }
    speckle(g, w, h, 900, ['#26262a', '#0b0b0c', '#34343a', '#4a4a52'], 4, 21);
    g.fillStyle = '#6b5a3c'; g.fillRect(0, h * .78, w, 5);
  }, [10, 1]));
  TEX.floor = () => TEX._floor || (TEX._floor = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a3733'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 1800, ['#2c2a27', '#48443f', '#55514b', '#25231f'], 3, 31);
  }, [2, 12]));

  MN.Scene = function (canvas, tagsEl) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    const scene = new THREE.Scene();
    scene.background = lin(0x07090b);
    scene.fog = new THREE.Fog(0x07090b, 90, 190);
    const camera = new THREE.PerspectiveCamera(38, 1, .3, 400);
    scene.add(new THREE.HemisphereLight(0xbfd3e6, 0x2a2622, .55));
    const key = new THREE.DirectionalLight(0xfff1dc, .55);
    key.position.set(-30, 60, 40);
    scene.add(key);

    const S = { scene, camera, sensors: {}, tags: [], picks: [], t: 0 };
    const W = 4.6, HW = 2.1, R = W / 2;
    const FACE_W = 5.2, FACE_H = 2.9;
    const IN_X = -24, RET_X = 24, Z0 = 0, ZE = 44;
    S.geo = { IN_X, RET_X, ZE };

    /* ---------- 巷道壳体：法线朝内，从外部看会自动剖开顶板和近侧墙 ---------- */
    const archProfile = () => {
      const p = [[-R, 0], [-R, HW]];
      for (let i = 1; i < 12; i++) { const a = Math.PI - i / 12 * Math.PI; p.push([Math.cos(a) * R, HW + Math.sin(a) * R * .82]); }
      p.push([R, HW], [R, 0]);
      return p;
    };
    const rectProfile = (w, h) => [[-w / 2, 0], [-w / 2, h], [-w / 4, h + .05], [w / 4, h + .05], [w / 2, h], [w / 2, 0]];
    function shell(a, b, prof, mat, segs) {
      const dir = b.clone().sub(a); const L = dir.length(); dir.normalize();
      const side = new V3().crossVectors(new V3(0, 1, 0), dir).normalize();
      const pos = [], uv = [], idx = [];
      let per = [0];
      for (let i = 1; i < prof.length; i++) per.push(per[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
      const P = per[per.length - 1];
      for (let j = 0; j <= segs; j++) {
        const s = j / segs * L;
        for (let i = 0; i < prof.length; i++) {
          const [x, y] = prof[i];
          const jit = (j > 0 && j < segs && i > 0 && i < prof.length - 1) ? (MN.hash(i, j) - .5) * .12 : 0;
          const p = a.clone().addScaledVector(dir, s).addScaledVector(side, x + jit * Math.sign(x || 1)).add(new V3(0, y + jit * .5, 0));
          pos.push(p.x, p.y, p.z);
          uv.push(s / 8, per[i] / P);
        }
      }
      const n = prof.length;
      for (let j = 0; j < segs; j++) for (let i = 0; i < n - 1; i++) {
        const a0 = j * n + i, b0 = a0 + 1, c0 = a0 + n, d0 = c0 + 1;
        idx.push(a0, b0, c0, b0, d0, c0);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      scene.add(m);
      return { dir, side, L };
    }
    function floor(a, b, w, mat) {
      const dir = b.clone().sub(a); const L = dir.length();
      const alongX = Math.abs(dir.x) > Math.abs(dir.z);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(alongX ? L : w, alongX ? w : L), mat);
      f.rotation.x = -Math.PI / 2;
      f.position.copy(a.clone().add(b).multiplyScalar(.5)).add(new V3(0, .01, 0));
      scene.add(f);
    }
    const rockMat = new THREE.MeshStandardMaterial({ map: TEX.rock(), color: 0xb3ada4, roughness: .95 });
    const floorMat = new THREE.MeshStandardMaterial({ map: TEX.floor(), roughness: 1 });
    const steel = new THREE.MeshStandardMaterial({ color: lin(0x7a7f85), roughness: .45, metalness: .7 });
    const yellow = new THREE.MeshStandardMaterial({ color: lin(0xd9a321), roughness: .5, metalness: .3 });
    const dark = new THREE.MeshStandardMaterial({ color: lin(0x2b2f33), roughness: .6, metalness: .5 });

    const inA = new V3(IN_X, 0, ZE), inB = new V3(IN_X, 0, -R);
    const reA = new V3(RET_X, 0, -R), reB = new V3(RET_X, 0, ZE);
    const faA = new V3(IN_X + R - .2, 0, 0), faB = new V3(RET_X - R + .2, 0, 0);
    const sIn = shell(inA, inB, archProfile(), rockMat, 40);
    shell(reA, reB, archProfile(), rockMat, 40);
    floor(inA, inB, W, floorMat); floor(reA, reB, W, floorMat);
    /* 工作面：一侧是煤壁 */
    const coalMat = new THREE.MeshStandardMaterial({ map: TEX.coal(), roughness: .55, metalness: .15 });
    const fprof = rectProfile(FACE_W, FACE_H);
    const sFace = shell(faA, faB, fprof, rockMat, 30);
    floor(faA, faB, FACE_W, floorMat);
    const coal = new THREE.Mesh(new THREE.PlaneGeometry(faB.x - faA.x, FACE_H), coalMat);
    coal.position.set(0, FACE_H / 2, -FACE_W / 2 + .02);
    scene.add(coal);

    /* 支护：拱形钢支架、液压支架 */
    const arch = archProfile().map(([x, y]) => new V3(x * .97, y * .97, 0));
    const archGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch), 40, .07, 5, false);
    const setBasis = (o, p, side, dir) => { const m = new THREE.Matrix4().makeBasis(side, new V3(0, 1, 0), dir); o.quaternion.setFromRotationMatrix(m); o.position.copy(p); };
    const dummy = new THREE.Object3D();
    const archInst = new THREE.InstancedMesh(archGeo, steel, 40);
    let ai = 0;
    for (let z = ZE - 1; z > 3; z -= 2.4) for (const [x, sd] of [[IN_X, sIn], [RET_X, sIn]]) {
      if (ai >= 40) break;
      setBasis(dummy, new V3(x, 0, z), sd.side, sd.dir);
      dummy.updateMatrix(); archInst.setMatrixAt(ai++, dummy.matrix);
    }
    archInst.count = ai;
    scene.add(archInst);
    const nSup = 26;
    const canopyG = new THREE.BoxGeometry(1.35, .18, 3.8), baseG = new THREE.BoxGeometry(1.3, .35, 2.4), legG = new THREE.CylinderGeometry(.12, .14, 2.2, 10);
    const cI = new THREE.InstancedMesh(canopyG, yellow, nSup), bI = new THREE.InstancedMesh(baseG, yellow, nSup), lI = new THREE.InstancedMesh(legG, steel, nSup * 2);
    for (let i = 0; i < nSup; i++) {
      const x = faA.x + 1.2 + i * ((faB.x - faA.x - 2.4) / (nSup - 1));
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      dummy.position.set(x, FACE_H - .2, .35); dummy.rotation.x = .04; dummy.updateMatrix(); cI.setMatrixAt(i, dummy.matrix);
      dummy.rotation.x = 0; dummy.position.set(x, .18, .9); dummy.updateMatrix(); bI.setMatrixAt(i, dummy.matrix);
      [-.38, .38].forEach((dx, k) => { dummy.position.set(x + dx, 1.42, .75); dummy.rotation.set(-.12, 0, 0); dummy.updateMatrix(); lI.setMatrixAt(i * 2 + k, dummy.matrix); });
    }
    scene.add(cI, bI, lI);
    /* 刮板输送机与采煤机 */
    const conv = new THREE.Mesh(new THREE.BoxGeometry(faB.x - faA.x - 1, .35, .8), dark);
    conv.position.set(0, .18, -1.45);
    scene.add(conv);
    const shearer = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, .9, 1.1), new THREE.MeshStandardMaterial({ color: lin(0x3c6e8f), roughness: .5, metalness: .4 }));
    body.position.y = .8;
    shearer.add(body);
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, .3, .4), dark);
      arm.position.set(s * 3.3, 1.1 + (s > 0 ? .7 : -.15), -.2); arm.rotation.z = s * (s > 0 ? .45 : -.1);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, .75, 16), steel);
      drum.rotation.x = Math.PI / 2; drum.position.set(s * 4.1, s > 0 ? 2.05 : .85, -.55);
      shearer.add(arm, drum);
      if (s > 0) S.drum = drum; else S.drum2 = drum;
    });
    shearer.position.set(-7, .35, -1.45);
    scene.add(shearer);
    /* 轨道 */
    [-.5, .5].forEach((dx) => { const r = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, ZE - 2), steel); r.position.set(IN_X + dx, .06, ZE / 2 + 1); scene.add(r); });
    const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, .06, .22), new THREE.MeshStandardMaterial({ color: lin(0x4a3a2c), roughness: .9 }), 60);
    let si = 0;
    for (let z = 2; z < ZE; z += .8) { if (si >= 60) break; dummy.position.set(IN_X, .03, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); sl.setMatrixAt(si++, dummy.matrix); }
    sl.count = si;
    scene.add(sl);
    /* 巷道灯 */
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff1cf });
    const lampG = new THREE.BoxGeometry(.25, .12, .7);
    const lamps = [[IN_X, 34], [IN_X, 18], [RET_X, 12], [RET_X, 30]];
    lamps.forEach(([x, z]) => { const l = new THREE.Mesh(lampG, lampMat); l.position.set(x, HW + R * .78, z); scene.add(l); });
    for (let x = -18; x <= 18; x += 6) { const l = new THREE.Mesh(lampG, lampMat); l.rotation.y = Math.PI / 2; l.position.set(x, FACE_H - .1, -1.2); scene.add(l); }
    [[IN_X, 2.6, 26], [0, 2.2, -.6], [RET_X, 2.6, 20]].forEach(([x, y, z]) => { const p = new THREE.PointLight(0xffe2b8, 1.1, 26, 1.6); p.position.set(x, y, z); scene.add(p); });

    /* 主通风机：回风侧，抽出式 */
    const fan = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, .18, 8, 32), dark);
    fan.add(ring);
    const blades = new THREE.Group();
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.3, 1.65, .05), steel); b.position.y = .85; const w = new THREE.Group(); w.add(b); w.rotation.z = i / 6 * Math.PI * 2; b.rotation.y = .5; blades.add(w); }
    blades.add(new THREE.Mesh(new THREE.SphereGeometry(.35, 12, 10), steel));
    fan.add(blades);
    fan.position.set(RET_X, 2.2, ZE - .3);
    scene.add(fan);
    S.fanBlades = blades;
    S.fanPos = fan.position.clone();

    /* 监控分站与电缆 */
    const station = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.2, .5), new THREE.MeshStandardMaterial({ color: lin(0x2d5a3e), roughness: .5, metalness: .3 }));
    station.position.set(IN_X + R - .3, 1.1, 30);
    station.rotation.y = -Math.PI / 2;
    scene.add(station);
    S.stationPos = station.position.clone().add(new V3(0, .9, 0));
    const cableMat = new THREE.MeshStandardMaterial({ color: lin(0x9a5a22), roughness: .6 });

    /* ---------- 传感器 ---------- */
    const SPOT = {
      'CH4-01': { p: new V3(RET_X - R - .4, 2.35, -1.6), wall: 'face', note: '回风隅角' },
      'T-01': { p: new V3(-4, 2.2, 1.9), wall: 'face' },
      'V-01': { p: new V3(7, 2.1, 1.9), wall: 'face' },
      'CH4-02': { p: new V3(RET_X + R - .25, 2.3, 16), wall: 'ret' },
      'CO-01': { p: new V3(RET_X + R - .25, 2.3, 30), wall: 'ret' },
    };
    const boxG = new THREE.BoxGeometry(.32, .48, .18), ledG = new THREE.SphereGeometry(.07, 10, 8);
    const housing = new THREE.MeshStandardMaterial({ color: lin(0xd8d4c8), roughness: .5 });
    const cablePath = (from, to) => {
      const pts = [from.clone(), from.clone().setY(2.6)];
      if (to.z > 5 && to.x > 0) pts.push(new V3(IN_X + R - .2, 2.6, 1.2), new V3(RET_X - R + .3, 2.6, 1.2), new V3(RET_X + R - .25, 2.6, 1.2), new V3(RET_X + R - .25, 2.6, to.z), to.clone().setY(2.6));
      else pts.push(new V3(IN_X + R - .2, 2.6, 1.8), new V3(to.x, 2.6, 1.8), to.clone().setY(2.6));
      pts.push(to.clone());
      return pts;
    };
    MN.SENSORS.forEach((s) => {
      const sp = SPOT[s.id];
      const g = new THREE.Group();
      const b = new THREE.Mesh(boxG, housing);
      const led = new THREE.Mesh(ledG, new THREE.MeshBasicMaterial({ color: 0x6fd68f }));
      led.position.set(0, .14, .1);
      const probe = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .22, 8), dark);
      probe.position.y = -.34;
      g.add(b, led, probe);
      if (s.id === 'V-01') {
        const rot = new THREE.Group();
        for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6, 0, Math.PI), steel); c.position.set(Math.cos(i * 2.1) * .2, 0, Math.sin(i * 2.1) * .2); rot.add(c); }
        rot.position.y = -.5;
        g.add(rot);
        S.anemo = rot;
      }
      g.position.copy(sp.p);
      if (sp.wall === 'ret') g.rotation.y = -Math.PI / 2;
      if (sp.wall === 'face' && sp.p.z < 0) g.rotation.y = 0;
      if (sp.wall === 'face' && sp.p.z > 0) g.rotation.y = Math.PI;
      scene.add(g);
      const cp = cablePath(S.stationPos, sp.p.clone().add(new V3(0, .25, 0)));
      const cab = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp, false, 'catmullrom', .05), 120, .035, 5, false), cableMat.clone());
      scene.add(cab);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(.6, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff5f57, transparent: true, opacity: 0, depthWrite: false }));
      halo.position.copy(sp.p);
      scene.add(halo);
      S.sensors[s.id] = { s, g, led, cab, halo, pos: sp.p.clone(), state: 'ok', cut: false };
      S.picks.push({ obj: b, id: s.id });
    });

    /* ---------- 风流粒子：进风巷 → 工作面 → 回风巷 ---------- */
    const path = [new V3(IN_X, 2, ZE), new V3(IN_X, 2, 0), new V3(RET_X, 1.6, 0), new V3(RET_X, 2, ZE)];
    const segL = []; let PL = 0;
    for (let i = 1; i < path.length; i++) { const l = path[i].distanceTo(path[i - 1]); segL.push(l); PL += l; }
    const pathAt = (u, out) => {
      let d = ((u % PL) + PL) % PL;
      for (let i = 0; i < segL.length; i++) { if (d <= segL[i]) return out.copy(path[i]).lerp(path[i + 1], d / segL[i]); d -= segL[i]; }
      return out.copy(path[path.length - 1]);
    };
    const NP = 700;
    const pu = new Float32Array(NP), off = new Float32Array(NP * 2), ppos = new Float32Array(NP * 3);
    for (let i = 0; i < NP; i++) { pu[i] = MN.hash(i, 1) * PL; off[i * 2] = (MN.hash(i, 2) - .5) * 3.2; off[i * 2 + 1] = (MN.hash(i, 3) - .5) * 2.2; }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0x9fd8ff, size: .13, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending });
    scene.add(new THREE.Points(pg, pMat));
    const _p = new V3();

    /* 瓦斯积聚示意 */
    const hazeTex = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const haze = [];
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: hazeTex, color: 0xc9b98a, transparent: true, opacity: 0, depthWrite: false }));
      const ret = i > 9;
      sp.position.set(ret ? RET_X : -16 + i * 4, 2.3 + MN.hash(i, 5) * .4, ret ? 4 + (i - 10) * 5 : -.4 + MN.hash(i, 4));
      sp.scale.setScalar(3.6 + MN.hash(i, 6) * 2);
      scene.add(sp);
      haze.push({ sp, ret });
    }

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
    S.clearTags = () => { S.tags.slice().forEach((t) => t.remove()); };
    [['进风巷', new V3(IN_X, 4.8, 38)], ['采煤工作面', new V3(-12, 3.4, 0)], ['回风巷', new V3(RET_X, 4.8, 38)], ['主通风机（抽出式）', new V3(RET_X, 4.6, ZE)], ['监控分站', new V3(IN_X + 1.6, 2.9, 30)]].forEach(([t, p]) => S.tag(p, t, 'plain'));

    /* ---------- 状态 ---------- */
    const COL = { ok: 0x6fd68f, pend: 0xffc95c, alarm: 0xff5f57, lost: 0x6a7096, hide: 0xb8c2c8 };
    S.setSensor = (id, state, cut) => {
      const o = S.sensors[id];
      o.state = state; o.cut = !!cut;
      o.led.material.color.setHex(COL[state] || COL.ok);
      o.cab.material.color.copy(cut ? lin(0xff3b30) : lin(0x9a5a22));
      o.cab.material.emissive = o.cab.material.emissive || new THREE.Color();
      o.cab.material.emissive.setHex(cut ? 0x551010 : 0);
    };
    S.env = { wind: 1, gas: 0, gasRet: 0, fan: 1 };

    /* ---------- 相机 ---------- */
    const view = { target: new V3(0, 0, 16), dist: 78, yaw: -.55, pitch: .95 };
    let fly = null;
    S.views = {
      all: { target: new V3(0, 0, 16), dist: 78, yaw: -.55, pitch: .95 },
      face: { target: new V3(2, 1, 0), dist: 34, yaw: -.15, pitch: .62 },
      ret: { target: new V3(RET_X, 1.5, 20), dist: 30, yaw: -1.25, pitch: .6 },
      intake: { target: new V3(IN_X, 1.5, 28), dist: 30, yaw: 1.2, pitch: .6 },
    };
    S.fly = (v, dur = 1.1) => { fly = { from: { ...view, target: view.target.clone() }, to: v, t: 0, dur }; };
    S.focus = (id) => {
      const o = S.sensors[id];
      const ret = o.pos.x > 20 && o.pos.z > 4;
      S.fly({ target: o.pos.clone().add(new V3(0, -.5, 0)), dist: 14, yaw: ret ? -1.35 : o.pos.z < 0 ? -.25 : -.2, pitch: .5 });
    };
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
      } else { view.yaw -= dx * .006; view.pitch = Math.max(.12, Math.min(1.45, view.pitch + dy * .005)); }
    });
    const ray = new THREE.Raycaster();
    canvas.addEventListener('pointerup', (e) => {
      if (drag && drag.moved < 5 && S.onPick) {
        const r = canvas.getBoundingClientRect();
        ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, camera);
        const hit = ray.intersectObjects(S.picks.map((p) => p.obj))[0];
        if (hit) S.onPick(S.picks.find((p) => p.obj === hit.object).id);
      }
      drag = null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); fly = null; view.dist = Math.max(6, Math.min(140, view.dist * (1 + e.deltaY * .001))); }, { passive: false });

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
      const E = S.env;
      S.fanBlades.rotation.z += dt * 14 * E.fan;
      if (S.anemo) S.anemo.rotation.y += dt * 9 * E.wind;
      S.drum.rotation.y += dt * 3; S.drum2.rotation.y -= dt * 3;
      for (let i = 0; i < NP; i++) {
        pu[i] += dt * (2.2 + MN.hash(i, 8) * 1.2) * E.wind * 4;
        pathAt(pu[i], _p);
        const u = pu[i] % PL;
        if (u < segL[0] || u > segL[0] + segL[1]) { _p.x += off[i * 2]; _p.y += off[i * 2 + 1] * .7; }
        else { _p.z += off[i * 2] * .55; _p.y += off[i * 2 + 1] * .5 - .3; }
        ppos[i * 3] = _p.x; ppos[i * 3 + 1] = _p.y; ppos[i * 3 + 2] = _p.z;
      }
      pg.attributes.position.needsUpdate = true;
      pMat.opacity = .15 + .45 * Math.min(1, E.wind);
      haze.forEach((o, i) => { o.sp.material.opacity = Math.min(.5, (o.ret ? E.gasRet : E.gas) * .55) * (.75 + .25 * Math.sin(S.t * .6 + i)); o.sp.position.x += Math.sin(S.t * .3 + i) * dt * .1; });
      Object.values(S.sensors).forEach((o) => {
        const blink = o.state === 'alarm' ? (Math.sin(S.t * 10) > 0 ? 1 : .25) : o.state === 'pend' ? .75 + .25 * Math.sin(S.t * 6) : 1;
        o.led.scale.setScalar(blink);
        o.halo.material.opacity = o.state === 'alarm' ? .12 + .1 * Math.sin(S.t * 10) : 0;
        if (o.cut) o.cab.material.emissive.setHex(Math.sin(S.t * 8) > 0 ? 0x661111 : 0x220505);
      });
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
