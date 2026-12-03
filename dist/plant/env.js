(() => {
  'use strict';
  const PL = (window.PL = window.PL || {});

  /* ---------- 随机与噪声 ---------- */
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }
  function hash2(x, y, seed) {
    let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
    const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, seed, oct = 4) {
    let s = 0, a = .5, f = 1;
    for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, seed + i * 17); f *= 2; a *= .5; }
    return s / (1 - Math.pow(.5, oct));
  }
  PL.rng = rng;
  PL.fbm = fbm;

  /* ---------- 画布贴图 ---------- */
  let maxAniso = 4;
  PL.setAniso = (n) => { maxAniso = n; };
  function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = maxAniso;
    return t;
  }
  function pixelFill(g, w, h, fn) {
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const [r, gg, b] = fn(x, y);
        d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }
  PL.canvasTex = canvasTex;
  PL.pixelFill = pixelFill;

  const cache = {};
  const once = (k, f) => cache[k] || (cache[k] = f());

  PL.tex = {
    planks: () => once('planks', () => canvasTex(512, 512, (g, w, h) => {
      const R = rng(11);
      const rows = 8;
      pixelFill(g, w, h, (x, y) => {
        const row = Math.floor(y / (h / rows));
        const tone = hash2(row, 3, 5);
        const grain = fbm(x / 140 + row * 3.1, y / 7, 21 + row, 4);
        const streak = fbm(x / 30, y / 2.2 + row * 9, 4, 3);
        let v = 70 + tone * 38 + grain * 46 + streak * 20;
        const yy = y % (h / rows);
        if (yy < 3 || yy > h / rows - 2) v *= .35;
        return [v * 1.03, v * .9, v * .74];
      });
      g.globalAlpha = .25;
      for (let i = 0; i < 40; i++) {
        g.fillStyle = R() > .5 ? '#2b241c' : '#a8987f';
        g.beginPath();
        g.ellipse(R() * w, R() * h, 2 + R() * 6, 1 + R() * 2.4, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = .5;
      g.fillStyle = '#1c1712';
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < 2; k++) {
          const nx = (hash2(r, k, 9) * .8 + .1) * w;
          const ny = r * h / rows + h / rows / 2;
          g.beginPath(); g.arc(nx, ny - 8, 2.2, 0, 7); g.arc(nx, ny + 8, 2.2, 0, 7); g.fill();
        }
      }
    }, { repeat: [3, 1.6] })),

    wood: () => once('wood', () => canvasTex(512, 256, (g, w, h) => {
      pixelFill(g, w, h, (x, y) => {
        const n = fbm(x / 180, y / 9, 31, 4);
        const fine = fbm(x / 20, y / 1.6, 7, 2);
        const ring = Math.sin((y / 12 + n * 6) * 1.2) * .5 + .5;
        const v = 150 + n * 60 + ring * 22 + fine * 18;
        return [v * 1.0, v * .83, v * .62];
      });
    })),

    darkWood: () => once('darkWood', () => canvasTex(1024, 512, (g, w, h) => {
      pixelFill(g, w, h, (x, y) => {
        const n = fbm(x / 260, y / 14, 41, 5);
        const fine = fbm(x / 26, y / 2, 13, 2);
        const ring = Math.sin((y / 18 + n * 8) * 1.1) * .5 + .5;
        const v = 62 + n * 52 + ring * 18 + fine * 14;
        return [v * 1.12, v * .78, v * .55];
      });
      const R = rng(4);
      g.strokeStyle = 'rgba(0,0,0,.18)';
      for (let i = 0; i < 6; i++) {
        g.lineWidth = 1 + R() * 2;
        const y = R() * h;
        g.beginPath(); g.moveTo(0, y);
        for (let x = 0; x <= w; x += 40) g.lineTo(x, y + Math.sin(x / 90 + i) * 6);
        g.stroke();
      }
    }, { repeat: [1.4, 1.4] })),

    soil: () => once('soil', () => canvasTex(512, 512, (g, w, h) => {
      pixelFill(g, w, h, (x, y) => {
        const n = fbm(x / 36, y / 36, 51, 4);
        const f = hash2(x, y, 3);
        const v = 26 + n * 34 + f * 16;
        return [v * 1.12, v * .9, v * .72];
      });
      const R = rng(77);
      for (let i = 0; i < 900; i++) {
        const x = R() * w, y = R() * h, r = .6 + R() * R() * 3.4;
        const l = 40 + R() * 90;
        g.fillStyle = R() > .82 ? `rgba(${l + 60},${l + 48},${l + 30},.75)` : `rgba(${l * .5},${l * .38},${l * .28},.8)`;
        g.beginPath(); g.ellipse(x, y, r, r * (.6 + R() * .5), R() * 3, 0, 7); g.fill();
      }
      for (let i = 0; i < 60; i++) {
        g.fillStyle = 'rgba(210,196,170,.5)';
        g.fillRect(R() * w, R() * h, 1, 1);
      }
    }, { repeat: [1.2, 1.2] })),

    gravel: () => once('gravel', () => canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#8d877d'; g.fillRect(0, 0, w, h);
      const R = rng(5);
      for (let i = 0; i < 5200; i++) {
        const x = R() * w, y = R() * h, r = 1.2 + R() * 3.6;
        const l = 100 + R() * 100;
        g.fillStyle = `rgb(${l},${l * .96},${l * .9})`;
        g.beginPath(); g.ellipse(x, y, r, r * (.6 + R() * .4), R() * 3, 0, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,.18)';
        g.beginPath(); g.ellipse(x + 1, y + 1.2, r, r * .5, 0, 0, 7); g.fill();
      }
    }, { repeat: [10, 10] })),

    brick: () => once('brick', () => canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#b7a99a'; g.fillRect(0, 0, w, h);
      const bw = 64, bh = 28;
      for (let r = 0; r * bh < h; r++) {
        for (let c = -1; c * bw < w; c++) {
          const x = c * bw + (r % 2 ? bw / 2 : 0), y = r * bh;
          const t = hash2(r, c, 8);
          g.fillStyle = `rgb(${120 + t * 40},${52 + t * 18},${40 + t * 12})`;
          g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
          g.fillStyle = 'rgba(0,0,0,.12)';
          g.fillRect(x + 2, y + bh - 6, bw - 4, 4);
        }
      }
    }, { repeat: [4, 1] })),

    ruler: () => once('ruler', () => canvasTex(64, 1024, (g, w, h) => {
      g.fillStyle = '#efece2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#26231d';
      g.font = 'bold 15px sans-serif';
      for (let cm = 0; cm <= 40; cm++) {
        const y = cm / 40 * (h - 8) + 4;
        const len = cm % 5 === 0 ? 30 : 16;
        g.fillRect(w - len, y - 1, len, 2);
        if (cm % 5 === 0 && cm > 0) g.fillText(String(cm), 4, y + 6);
        if (cm < 40) for (let mm = 1; mm < 10; mm++) {
          const yy = y + mm / 10 * (h - 8) / 40;
          g.fillRect(w - (mm === 5 ? 12 : 7), yy, mm === 5 ? 12 : 7, 1);
        }
      }
    }, { repeat: [1, 1] })),

    plate: (text, sub) => canvasTex(512, 160, (g, w, h) => {
      g.fillStyle = '#1d2226'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#8a949b'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#e9edef'; g.textAlign = 'center';
      g.font = '600 58px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.fillText(text, w / 2, 86);
      g.font = '26px "PingFang SC", sans-serif'; g.fillStyle = '#9aa5ab';
      g.fillText(sub || '', w / 2, 128);
    }, { repeat: [1, 1] }),

    card: (text) => canvasTex(128, 64, (g, w, h) => {
      g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#222'; g.textAlign = 'center';
      g.font = 'bold 34px sans-serif'; g.fillText(text, w / 2, 45);
    }, { repeat: [1, 1] }),

    paper: () => once('paper', () => canvasTex(256, 256, (g, w, h) => {
      pixelFill(g, w, h, (x, y) => {
        const n = fbm(x / 6, y / 6, 61, 3);
        const v = 226 + n * 22;
        return [v, v * .99, v * .96];
      });
    })),
  };

  /* ---------- 材质 ---------- */
  const mats = {};
  PL.mat = {
    glass: () => mats.glass || (mats.glass = new THREE.MeshStandardMaterial({ color: 0xeaf4f6, roughness: .04, metalness: 0, transparent: true, opacity: .13, depthWrite: false, envMapIntensity: 2.2, side: THREE.DoubleSide })),
    metal: () => mats.metal || (mats.metal = new THREE.MeshStandardMaterial({ color: 0xb9bec2, roughness: .38, metalness: .85 })),
    darkMetal: () => mats.darkMetal || (mats.darkMetal = new THREE.MeshStandardMaterial({ color: 0x3a3f43, roughness: .5, metalness: .7 })),
    wood: () => mats.wood || (mats.wood = new THREE.MeshStandardMaterial({ map: PL.tex.wood(), roughness: .82 })),
    soil: () => mats.soil || (mats.soil = new THREE.MeshStandardMaterial({ map: PL.tex.soil(), roughness: 1 })),
    pot: () => mats.pot || (mats.pot = new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: .7 })),
    potWhite: () => mats.potWhite || (mats.potWhite = new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: .55 })),
  };

  /* ---------- 温室 ---------- */
  function box(w, h, d, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  PL.box = box;

  function miniPlant(R, scale = 1, color = 0x6f9a45) {
    const g = new THREE.Group();
    const leafMat = new THREE.MeshStandardMaterial({ color, roughness: .7, side: THREE.DoubleSide });
    const n = 4 + Math.floor(R() * 4);
    for (let i = 0; i < n; i++) {
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(1, 10), leafMat);
      leaf.scale.set(2.4 * scale, 1.3 * scale, 1);
      const a = i / n * Math.PI * 2 + R();
      leaf.position.set(Math.cos(a) * 2 * scale, (3 + R() * 4) * scale, Math.sin(a) * 2 * scale);
      leaf.rotation.set(-1.1 + R() * .4, a, 0);
      leaf.castShadow = true;
      g.add(leaf);
    }
    return g;
  }

  function pot(R, white) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(6, 4.6, 9, 18, 1, true), white ? PL.mat.potWhite() : PL.mat.pot());
    m.position.y = 4.5; m.castShadow = m.receiveShadow = true;
    const s = new THREE.Mesh(new THREE.CircleGeometry(5.7, 18), PL.mat.soil());
    s.rotation.x = -Math.PI / 2; s.position.y = 8.2;
    g.add(m, s);
    const p = miniPlant(R, white ? 1.3 : 1, white ? 0x7c9a5a : 0x5f8f3e);
    p.position.y = 8; g.add(p);
    return g;
  }
  PL.pot = pot;

  function bench(len, R, white) {
    const g = new THREE.Group();
    const top = new THREE.Group();
    for (let i = 0; i < 7; i++) top.add(box(len, 1, 5.6, PL.mat.metal(), 0, 0, -18 + i * 6));
    top.position.y = 78;
    g.add(top);
    [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => g.add(box(2.4, 78, 2.4, PL.mat.metal(), sx * (len / 2 - 4), 39, sz * 18))));
    g.add(box(len, 1.6, 1.6, PL.mat.metal(), 0, 20, 18), box(len, 1.6, 1.6, PL.mat.metal(), 0, 20, -18));
    for (let x = -len / 2 + 10; x < len / 2 - 6; x += 15 + R() * 4) {
      for (let z = -12; z <= 12; z += 15) {
        if (R() < .2) continue;
        const p = pot(R, white);
        p.position.set(x + R() * 3, 79, z + R() * 3);
        g.add(p);
      }
    }
    return g;
  }

  PL.buildGreenhouse = function (scene) {
    const R = rng(2024);
    const root = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ map: PL.tex.gravel(), roughness: .95 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -12; floor.receiveShadow = true;
    root.add(floor);

    const deckMat = new THREE.MeshStandardMaterial({ map: PL.tex.darkWood(), roughness: .8 });
    const deck = box(260, 12, 220, deckMat, 0, -6, 30);
    root.add(deck);

    const wallMat = new THREE.MeshStandardMaterial({ map: PL.tex.planks(), roughness: .9 });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(900, 300), wallMat);
    wall.position.set(0, 138, -230); wall.receiveShadow = true;
    root.add(wall);
    const brickMat = new THREE.MeshStandardMaterial({ map: PL.tex.brick(), roughness: .9 });
    const brick = box(300, 46, 14, brickMat, 230, 11, -170);
    root.add(brick);
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), wallMat.clone());
    leftWall.material.map = PL.tex.planks().clone(); leftWall.material.map.needsUpdate = true;
    leftWall.rotation.y = Math.PI / 2; leftWall.position.set(-420, 138, 60);
    root.add(leftWall);

    const b1 = bench(240, R, false); b1.position.set(-200, -12, -150); root.add(b1);
    const b2 = bench(220, R, true); b2.position.set(260, 22, -60); b2.rotation.y = -Math.PI / 2; b2.scale.setScalar(.9); root.add(b2);

    const shelf = box(300, 2.4, 22, PL.mat.wood(), -150, 150, -215);
    root.add(shelf);
    for (let i = 0; i < 6; i++) {
      const p = pot(R, false); p.scale.setScalar(.8); p.position.set(-270 + i * 42, 151, -215); root.add(p);
    }

    const frame = new THREE.Group();
    for (let i = -4; i <= 4; i++) frame.add(box(2, 2, 600, PL.mat.darkMetal(), i * 100, 290, 60));
    for (let i = -2; i <= 3; i++) frame.add(box(900, 2, 2, PL.mat.darkMetal(), 0, 290, i * 100));
    for (let i = -4; i <= 4; i++) frame.add(box(3, 300, 3, PL.mat.darkMetal(), i * 100, 140, -228));
    root.add(frame);

    scene.add(root);
    return root;
  };

  /* ---------- 天空与光 ---------- */
  PL.buildLights = function (scene, renderer) {
    const hemi = new THREE.HemisphereLight(0xf3f1e6, 0x4a3f33, .62);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
    sun.position.set(140, 260, 160);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -200; sc.right = 200; sc.top = 200; sc.bottom = -120; sc.near = 50; sc.far = 700;
    sun.shadow.bias = -.0004;
    sun.shadow.radius = 3;
    scene.add(sun);
    scene.add(sun.target);
    const fill = new THREE.DirectionalLight(0xc8daf0, .35);
    fill.position.set(-200, 120, 100);
    scene.add(fill);

    const pm = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      map: canvasTex(16, 256, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(.42, '#e6ecef'); gr.addColorStop(.52, '#9a8f80'); gr.addColorStop(1, '#3b332b');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      }),
    }));
    envScene.add(sky);
    const envDay = pm.fromScene(envScene, .02).texture;
    sky.material.map = canvasTex(16, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#30343a'); gr.addColorStop(.5, '#16181b'); gr.addColorStop(1, '#0a0a0a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const envNight = pm.fromScene(envScene, .02).texture;
    scene.environment = envDay;
    return { hemi, sun, fill, envDay, envNight };
  };

  /* ---------- 根箱 ---------- */
  PL.makeRootBox = function ({ w = 36, h = 40, d = 9, label = '根箱', sub = 'ROOT BOX · 玻璃前板', seed = 1 } = {}) {
    const g = new THREE.Group();
    const wood = PL.mat.wood();
    const post = 2.6;
    const soilH = h - 4;
    g.add(box(w + post * 2, 2.2, d + 3, wood, 0, 1.1, 0));
    [-1, 1].forEach((sx) => {
      g.add(box(post, h + 4, d + 3, wood, sx * (w / 2 + post / 2), (h + 4) / 2, 0));
    });
    g.add(box(w + post * 2, 2, 1.4, wood, 0, h + 3, -d / 2 - .8));
    const back = box(w, h, 1, wood, 0, h / 2 + 2, -d / 2 - .5);
    g.add(back);
    const soilMat = PL.mat.soil().clone();
    soilMat.map = PL.tex.soil().clone(); soilMat.map.needsUpdate = true;
    soilMat.map.repeat.set(w / 30, soilH / 30);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w, soilH, d - .4), soilMat);
    soil.position.set(0, 2.2 + soilH / 2, 0);
    soil.receiveShadow = true;
    g.add(soil);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h + 1), PL.mat.glass());
    glass.position.set(0, (h + 1) / 2 + 2, d / 2 + .2);
    glass.renderOrder = 5;
    g.add(glass);
    const edge = new THREE.MeshStandardMaterial({ color: 0xc8d6d6, roughness: .1, transparent: true, opacity: .35 });
    g.add(box(w, .3, .3, edge, 0, h + 2.5, d / 2 + .2));
    const ruler = new THREE.Mesh(new THREE.PlaneGeometry(2.4, soilH), new THREE.MeshStandardMaterial({ map: PL.tex.ruler(), roughness: .6 }));
    ruler.position.set(w / 2 + post / 2, 2.2 + soilH / 2, d / 2 + 1.52);
    g.add(ruler);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.4), new THREE.MeshStandardMaterial({ map: PL.tex.plate(label, sub), roughness: .4, metalness: .3 }));
    plate.position.set(-w / 2 + 8.5, 5.6, d / 2 + .5);
    g.add(plate);
    g.userData = { w, h, d, soilTop: 2.2 + soilH, soilBottom: 2.2, front: d / 2 - .2, soil, glass, seed };
    return g;
  };

  PL.makeTable = function (w = 260, d = 180) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ map: PL.tex.darkWood(), roughness: .55 });
    const top = box(w, 5, d, mat, 0, -2.5, 0);
    g.add(top);
    return g;
  };
})();
