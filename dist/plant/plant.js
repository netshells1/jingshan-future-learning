(() => {
  'use strict';
  const PL = (window.PL = window.PL || {});
  const V3 = THREE.Vector3;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  PL.clamp = clamp; PL.lerp = lerp; PL.smooth = smooth;
  const hash = (a, b) => { let h = (a * 2654435761 ^ b * 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  PL.hash = hash;

  /* ---------- 变径管 ---------- */
  function tube(pts, radii, radial = 7, cap = true) {
    if (typeof radii === 'number') { const r0 = radii; radii = () => r0; }
    const n = pts.length;
    const pos = [], uv = [], idx = [];
    const T = [], N = [], B = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      T.push(new V3().subVectors(b, a).normalize());
    }
    const t0 = T[0];
    let nn = Math.abs(t0.y) < .9 ? new V3(0, 1, 0) : new V3(1, 0, 0);
    nn = new V3().crossVectors(t0, nn).normalize();
    N.push(nn);
    for (let i = 1; i < n; i++) {
      const prev = N[i - 1].clone();
      const axis = new V3().crossVectors(T[i - 1], T[i]);
      const l = axis.length();
      if (l > 1e-6) {
        axis.divideScalar(l);
        const ang = Math.acos(clamp(T[i - 1].dot(T[i]), -1, 1));
        prev.applyAxisAngle(axis, ang);
      }
      N.push(prev);
    }
    for (let i = 0; i < n; i++) B.push(new V3().crossVectors(T[i], N[i]));
    for (let i = 0; i < n; i++) {
      const r = typeof radii === 'function' ? radii(i / (n - 1)) : radii[i];
      for (let j = 0; j <= radial; j++) {
        const a = j / radial * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a);
        pos.push(pts[i].x + r * (c * N[i].x + s * B[i].x), pts[i].y + r * (c * N[i].y + s * B[i].y), pts[i].z + r * (c * N[i].z + s * B[i].z));
        uv.push(j / radial, i / (n - 1));
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < radial; j++) {
        const a = i * (radial + 1) + j, b = a + radial + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    if (cap) {
      const tip = pts[n - 1].clone().addScaledVector(T[n - 1], (typeof radii === 'function' ? radii(1) : radii[n - 1]) * .8);
      const ti = pos.length / 3;
      pos.push(tip.x, tip.y, tip.z); uv.push(.5, 1);
      const base = (n - 1) * (radial + 1);
      for (let j = 0; j < radial; j++) idx.push(base + j, ti, base + j + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const nr = g.attributes.normal;
    for (let k = 0; k < nr.count; k++) {
      if (nr.getX(k) ** 2 + nr.getY(k) ** 2 + nr.getZ(k) ** 2 > 1e-8) continue;
      const i = Math.min(n - 1, Math.floor(k / (radial + 1)));
      const t = i < n / 2 ? T[0].clone().negate() : T[n - 1];
      nr.setXYZ(k, t.x, t.y, t.z);
    }
    return g;
  }
  PL.tube = tube;

  /* ---------- 叶片 ---------- */
  /* 叶脉：主脉 → 羽状侧脉（近叶缘处弯曲相连）→ 细网脉。贴图 y=0 为叶尖，y=h 为叶基 */
  function drawVeins(g, w, h, kind, col) {
    const mid = w / 2;
    const R = PL.rng(kind === 'tri' ? 5 : 8);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const vein = (lw, a) => { g.lineWidth = lw; g.strokeStyle = col(a); };
    const nSec = kind === 'tri' ? 7 : 6;
    const sec = [];
    for (let i = 0; i < nSec; i++) {
      const basal = kind === 'tri' && i === 0;
      const y0 = basal ? h * .985 : h * (.93 - i / nSec * .82);
      for (const s of [-1, 1]) {
        const pts = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12;
          if (basal) pts.push([mid + s * w * .4 * Math.sin(t * Math.PI * .62), y0 - h * .5 * Math.pow(t, 1.15)]);
          else pts.push([mid + s * w * .44 * Math.pow(t, .85) * (1 - i * .03), y0 - h * (.05 + .13 * Math.pow(t, 1.4)) * (1 - i * .04)]);
        }
        sec.push({ pts, s, i });
      }
    }
    vein(1.1, .22);
    for (let k = 0; k < 900; k++) {
      const x = R() * w, y = R() * h, a = R() * Math.PI * 2, l = 5 + R() * 9;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + .6) * l * .6, y + Math.sin(a + .6) * l * .6, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    sec.forEach(({ pts, s, i }) => {
      for (let k = 2; k < pts.length - 1; k += 2) {
        const [x, y] = pts[k];
        vein(1.4, .32);
        g.beginPath(); g.moveTo(x, y);
        g.quadraticCurveTo(x + s * 6, y + 14, x + s * (8 + R() * 6), y + 26 + R() * 8);
        g.stroke();
      }
      vein(kind === 'tri' && i === 0 ? 4.4 : 3.2 - i * .18, kind === 'tri' && i === 0 ? .75 : .62);
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      pts.forEach(([x, y]) => g.lineTo(x, y));
      g.stroke();
    });
    for (const s of [-1, 1]) {
      vein(1.6, .45);
      g.beginPath();
      sec.filter((v) => v.s === s).forEach((v, k) => { const [x, y] = v.pts[10]; k ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.stroke();
    }
    const grad = g.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, col(.95)); grad.addColorStop(1, col(.55));
    g.strokeStyle = grad;
    g.lineWidth = 7; g.beginPath(); g.moveTo(mid, h); g.lineTo(mid, h * .45); g.stroke();
    g.lineWidth = 4.5; g.beginPath(); g.moveTo(mid, h * .45); g.lineTo(mid, h * .04); g.stroke();
  }
  const LEAF_BUMP = {};
  function leafTexture(kind) {
    const W = 384, H = 768;
    LEAF_BUMP[kind] = PL.canvasTex(W, H, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      drawVeins(g, w, h, kind, (a) => `rgba(255,255,255,${a})`);
    }, { srgb: false });
    return PL.canvasTex(W, H, (g, w, h) => {
      PL.pixelFill(g, w, h, (x, y) => {
        const n = PL.fbm(x / 30, y / 30, kind === 'tri' ? 3 : 9, 3);
        const u = 1 - y / h, e = Math.abs(x / w - .5) * 2;
        const v = 86 + n * 26 + (1 - e) * 10 - u * 6;
        return [v * .42, v * .98 + 22, v * .27];
      });
      drawVeins(g, w, h, kind, (a) => `rgba(196,226,140,${a * .78})`);
    });
  }

  const LEAF_GEO = {};
  function leafGeo(kind) {
    if (LEAF_GEO[kind]) return LEAF_GEO[kind];
    /* 三出复叶小叶：宽卵形，基部圆，先端渐尖；侧小叶（triL）偏斜不对称 */
    const nu = 28, nv = 16;
    const pos = [], uv = [], idx = [];
    const widthR = kind === 'uni' ? .78 : kind === 'cot' ? .62 : .8;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      let f;
      if (kind === 'uni') f = Math.sin(Math.PI * Math.pow(.14 + .86 * u, .82));
      else if (kind === 'cot') f = Math.sin(Math.PI * Math.pow(u, .9)) * 1.0;
      else f = Math.min(Math.sin(Math.PI * Math.pow(u, .56)), Math.sqrt(Math.min(1, u / .1)) * .96 + .04);
      if (kind !== 'cot' && u > .7) f *= Math.pow(1 - (u - .7) / .3, 1.45) * .9 + .1 * (1 - u) / .3;
      for (let j = 0; j <= nv; j++) {
        const v = j / nv * 2 - 1, av = Math.abs(v);
        let x = v * f * widthR * .5;
        if (kind === 'triL') x *= v < 0 ? .78 : 1.14;
        let z = u;
        if (kind === 'uni') z -= .13 * av * Math.pow(1 - u, 4);
        let y = -.09 * v * v * f + .05 * Math.sin(u * Math.PI) - .1 * u * u;
        if (kind === 'cot') y -= .05 * v * v * f;
        else {
          y += .028 * av * f;
          y += .009 * Math.sin(u * 37 + v * 3) * av * av * f;
        }
        pos.push(x, y, z);
        uv.push(v * .5 + .5, u);
      }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + nv + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    LEAF_GEO[kind] = g;
    return g;
  }
  PL.leafGeo = leafGeo;

  const LEAF_TEX = {};
  const LEAF_MATS = {};
  const GREEN = new THREE.Color(0xffffff), YELLOW = new THREE.Color(0xf0dc6a), PALE = new THREE.Color(0xf4f0b8), BROWN = new THREE.Color(0xb48a4a);
  function leafMat(kind, green = 1, yellow = 0, brown = 0) {
    const key = `${kind}|${Math.round(green * 10)}|${Math.round(yellow * 10)}|${Math.round(brown * 10)}`;
    if (LEAF_MATS[key]) return LEAF_MATS[key];
    const tk = kind === 'cot' ? 'uni' : kind === 'triL' ? 'tri' : kind;
    LEAF_TEX[tk] = LEAF_TEX[tk] || leafTexture(tk);
    const c = GREEN.clone().lerp(PALE, 1 - green).lerp(YELLOW, yellow * .85).lerp(BROWN, brown);
    const m = new THREE.MeshStandardMaterial({ map: LEAF_TEX[tk], bumpMap: LEAF_BUMP[tk], bumpScale: kind === 'cot' ? .004 : .012, color: c, roughness: .55, metalness: 0, side: THREE.DoubleSide });
    LEAF_MATS[key] = m;
    return m;
  }
  PL.leafMat = leafMat;

  const M = {};
  function mat(key, make) { return M[key] || (M[key] = make()); }
  const sharedGeo = (key, make) => mat(`geo:${key}`, () => { const g = make(); g.userData.shared = true; return g; });
  PL.sharedGeo = sharedGeo;
  /* 茎表面：纵向棱纹与细毛点（u 绕茎一周，v 沿茎长） */
  const stemTex = () => mat('stemTex', () => PL.canvasTex(128, 256, (g, w, h) => {
    PL.pixelFill(g, w, h, (x, y) => {
      const rib = Math.pow(.5 + .5 * Math.cos(x / w * Math.PI * 2 * 6), 3);
      const n = PL.fbm(x / 9, y / 40, 4, 3);
      const v = 200 + rib * 40 + n * 22;
      return [v, v, v];
    });
    const R = PL.rng(17);
    g.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 260; i++) g.fillRect(R() * w, R() * h, 1, 2 + R() * 3);
  }, { repeat: [1, 6] }));
  const stemMat = (green, etiol) => mat(`stem${Math.round(green * 10)}${Math.round(etiol * 10)}`, () => new THREE.MeshStandardMaterial({ map: stemTex(), color: new THREE.Color(0x5f8f34).lerp(new THREE.Color(0xe6dc98), clamp(1 - green + etiol * .4)).convertSRGBToLinear(), roughness: .62 }));
  const pulvMat = (green, etiol) => mat(`pulv${Math.round(green * 10)}${Math.round(etiol * 10)}`, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0x46752a).lerp(new THREE.Color(0xd8cf88), clamp(1 - green + etiol * .4)).convertSRGBToLinear(), roughness: .5 }));
  /* 根：近基部木质化偏褐，向根尖逐渐变白（v 沿根长，0 为基部） */
  const rootTex = () => mat('rootTex', () => PL.canvasTex(32, 256, (g, w, h) => {
    PL.pixelFill(g, w, h, (x, y) => {
      const v = 1 - y / h, n = PL.fbm(x / 6, y / 14, 6, 2);
      const t = smooth(0, .55, v);
      return [lerp(196, 246, t) + n * 14, lerp(168, 236, t) + n * 12, lerp(118, 214, t) + n * 10];
    });
  }));
  const rootMat = () => mat('root', () => new THREE.MeshStandardMaterial({ map: rootTex(), color: 0xffffff, roughness: .6 }));
  const rootTipMat = () => mat('rootTip', () => new THREE.MeshStandardMaterial({ color: 0xfaf3e2, roughness: .4 }));
  /* 根尖分区：距根尖的长度（cm），根冠 0–mer、分生区 mer–elo、伸长区 elo–mat、成熟区 mat 以后 */
  const ROOT_ZONES = { mer: .22, elo: .7, mat: 1.9 };
  PL.ROOT_ZONES = ROOT_ZONES;
  const rootZoneMats = () => ({
    cap: mat('zoneCap', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0xd9a94e).convertSRGBToLinear(), roughness: .35, transparent: true, opacity: .85, emissive: 0x2a1a00, emissiveIntensity: .4 })),
    mer: mat('zoneMer', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0xfff1c4).convertSRGBToLinear(), roughness: .55, emissive: 0x2c2410, emissiveIntensity: .5 })),
    elo: mat('zoneElo', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0xe9f2ee).convertSRGBToLinear(), roughness: .12, transparent: true, opacity: .55, envMapIntensity: 2.4, depthWrite: false })),
  });
  PL.rootMat = rootMat;

  /* ---------- 种子 ---------- */
  function beanTexture(kind) {
    return PL.canvasTex(256, 128, (g, w, h) => {
      if (kind === 'corn') {
        const gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, '#d99a2a'); gr.addColorStop(.6, '#f2c24c'); gr.addColorStop(1, '#f7dc8a');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        return;
      }
      g.fillStyle = '#e9d6c4'; g.fillRect(0, 0, w, h);
      const R = PL.rng(kind === 'pinto' ? 31 : 7);
      for (let i = 0; i < 70; i++) {
        g.fillStyle = `rgba(${120 + R() * 50},${40 + R() * 30},${40 + R() * 20},${.5 + R() * .4})`;
        g.beginPath(); g.ellipse(R() * w, R() * h, 4 + R() * 14, 2 + R() * 6, R() * 3, 0, 7); g.fill();
      }
    });
  }
  let beanGeoCache = null;
  function beanGeo() {
    if (beanGeoCache) return beanGeoCache;
    const g = new THREE.SphereGeometry(1, 22, 14);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      x *= .78; y *= .48; z *= .4;
      const dent = Math.exp(-x * x * 18) * (y < 0 ? 1 : 0) * .18;
      y += dent;
      y += .06 * x * x;
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    beanGeoCache = g;
    return g;
  }
  let cornGeoCache = null;
  function cornGeo() {
    if (cornGeoCache) return cornGeoCache;
    const g = new THREE.SphereGeometry(1, 18, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const w = .55 + (y + 1) * .25;
      p.setXYZ(i, x * w * .7, y * .62, z * .32);
    }
    g.computeVertexNormals();
    cornGeoCache = g;
    return g;
  }
  const SEED_MATS = {};
  PL.seedMesh = function (kind = 'pinto', swell = 0) {
    const tex = SEED_MATS[kind] || (SEED_MATS[kind] = new THREE.MeshStandardMaterial({ map: beanTexture(kind), roughness: .35 }));
    const m = new THREE.Mesh(kind === 'corn' ? cornGeo() : beanGeo(), tex);
    const ball = sharedGeo('ball16', () => new THREE.SphereGeometry(1, 16, 10));
    const part = (color, pos, sc, rough = .4) => {
      const p = new THREE.Mesh(ball, mat(`seedPart${color}`, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(color).convertSRGBToLinear(), roughness: rough })));
      p.position.set(...pos); p.scale.set(...sc);
      m.add(p);
    };
    if (kind === 'corn') {
      part(0xf6e7ae, [0, -.16, .27], [.2, .34, .06], .5);
      part(0x9a7440, [0, -.6, 0], [.1, .05, .09], .7);
    } else {
      part(0x5a3a26, [0, -.305, 0], [.19, .03, .085], .6);
      part(0xf4efe2, [0, -.31, 0], [.15, .03, .055], .45);
    }
    m.scale.setScalar(1 + swell * .28);
    m.castShadow = true;
    return m;
  };

  /* ---------- 花 ---------- */
  function petalGeo(w, l, cup = .2, orb = false) {
    return sharedGeo(`petal${w}|${l}|${cup}|${orb}`, () => {
      const g = new THREE.PlaneGeometry(1, 1, 12, 12);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i) + .5;
        const f = orb
          ? Math.max(.2, Math.sqrt(Math.max(0, 1 - Math.pow(1.85 * y - .95, 2))))
          : Math.sin(Math.PI * Math.pow(clamp(y), .7)) * (1 - .12 * smooth(.85, 1, y) * (1 - Math.abs(x) * 2));
        const notch = orb ? .07 * Math.pow(Math.max(0, 1 - Math.abs(x) * 4), 2) * smooth(.8, 1, y) : 0;
        const ruffle = .025 * Math.sin(x * 22) * smooth(.6, 1, y) * w;
        p.setXYZ(i, x * f * w, (y - notch) * l, -cup * (x * 2) * (x * 2) * w - .15 * y * y * l + ruffle);
      }
      g.computeVertexNormals();
      return g;
    });
  }
  /* 花瓣：基部淡紫晕与黄绿色蜜导，向瓣缘放射的细脉（y=h 为瓣基） */
  const petalTex = () => mat('petalTex', () => PL.canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#fbf8f6'; g.fillRect(0, 0, w, h);
    let gr = g.createRadialGradient(w / 2, h, 4, w / 2, h, h * .75);
    gr.addColorStop(0, 'rgba(196,150,206,.75)'); gr.addColorStop(.55, 'rgba(222,196,228,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    gr = g.createRadialGradient(w / 2, h, 1, w / 2, h, h * .22);
    gr.addColorStop(0, 'rgba(206,214,96,.9)'); gr.addColorStop(1, 'rgba(206,214,96,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let i = 0; i < 15; i++) {
      const a = (i / 14 - .5) * 2.3;
      g.strokeStyle = `rgba(150,110,170,${.28 - Math.abs(a) * .06})`;
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(w / 2, h);
      g.quadraticCurveTo(w / 2 + Math.sin(a) * w * .25, h - h * .5, w / 2 + Math.sin(a) * w * .55, h - Math.cos(a) * h * .95);
      g.stroke();
    }
  }));
  const calyxGeo = () => sharedGeo('calyx', () => {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(.07 + .17 * Math.sin(t * Math.PI * .5) ** .8, t * .42)); }
    const g = new THREE.LatheGeometry(pts, 15);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x), t = y / .42;
      const tooth = Math.pow(Math.max(0, Math.cos(a * 5)), 2) * smooth(.55, 1, t) * .2;
      p.setY(i, y + tooth);
    }
    g.computeVertexNormals();
    return g;
  });
  const flowerMats = {
    petal: () => mat('petal', () => new THREE.MeshStandardMaterial({ map: petalTex(), color: 0xffffff, roughness: .45, side: THREE.DoubleSide, emissive: 0x221c22, emissiveIntensity: .3 })),
    petalPink: () => mat('petalPink', () => new THREE.MeshStandardMaterial({ color: 0xeed4dc, roughness: .5, side: THREE.DoubleSide })),
    wilt: () => mat('petalWilt', () => new THREE.MeshStandardMaterial({ map: petalTex(), color: 0xc8b68e, roughness: .8, side: THREE.DoubleSide })),
    calyx: () => mat('calyx', () => new THREE.MeshStandardMaterial({ map: stemTex(), color: new THREE.Color(0x5c8c34).convertSRGBToLinear(), roughness: .6, side: THREE.DoubleSide })),
    stamen: () => mat('stamen', () => new THREE.MeshStandardMaterial({ color: 0xf1e9cf, roughness: .5 })),
    anther: () => mat('anther', () => new THREE.MeshStandardMaterial({ color: 0xe7c34a, roughness: .5 })),
    pistil: () => mat('pistil', () => new THREE.MeshStandardMaterial({ color: 0x9cc65a, roughness: .5 })),
  };

  PL.flower = function ({ size = 1, open = 1, wilt = 0, explode = 0, detail = false } = {}) {
    const g = new THREE.Group();
    const pm = wilt > .5 ? flowerMats.wilt() : flowerMats.petal();
    const calyx = new THREE.Mesh(calyxGeo(), flowerMats.calyx());
    calyx.rotation.x = Math.PI / 2; calyx.position.z = -.12;
    g.add(calyx);
    const brGeo = sharedGeo('bract', () => new THREE.SphereGeometry(1, 8, 6));
    [-1, 1].forEach((s) => {
      const br = new THREE.Mesh(brGeo, flowerMats.calyx());
      br.scale.set(.13, .03, .27);
      br.position.set(s * .17, 0, -.05);
      br.rotation.set(0, 0, s * .9);
      g.add(br);
    });
    const ped = new THREE.Mesh(sharedGeo('pedicel', () => new THREE.CylinderGeometry(.035, .045, .5, 6)), flowerMats.calyx());
    ped.rotation.x = Math.PI / 2; ped.position.z = -.35;
    g.add(ped);
    const anchors = {};
    /* 旗瓣近圆形、顶端微凹，开放后向后反折；翼瓣倒卵形，比旗瓣长；龙骨瓣螺旋状卷曲 */
    const standard = new THREE.Mesh(petalGeo(1.15, 1.0, .4, true), pm);
    standard.position.set(0, .06 + explode * .6, .3);
    standard.rotation.x = -lerp(.25, 1.45, open) + wilt * .9 + explode * .2;
    g.add(standard);
    anchors.standard = new V3(0, .6 + explode * .9, .5);
    [-1, 1].forEach((s) => {
      const wing = new THREE.Mesh(petalGeo(.6, 1.0, .22), pm);
      wing.position.set(s * (.16 + explode * .9), -.04 - explode * .1, .34);
      wing.rotation.set(-.05 + wilt * .5, s * (.42 + .28 * open), s * -.55);
      g.add(wing);
      if (s > 0) anchors.wing = new V3(.6 + explode * .9, .05, .8);
    });
    const keelPts = [];
    const kp = new V3(0, -.08, .34);
    let th = 0;
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      keelPts.push(kp.clone().add(new V3(0, -explode * .7, explode * .2)));
      th += Math.PI * 1.8 / 18;
      const ds = .085 * (1 - .5 * t);
      kp.add(new V3(.013, -Math.sin(th) * ds, Math.cos(th) * ds));
    }
    const keel = new THREE.Mesh(tube(keelPts, (t) => .13 * (1 - t * .62), 8), pm);
    g.add(keel);
    anchors.keel = keelPts[7].clone();
    if (detail) {
      /* 二体雄蕊（9 枚合生 + 1 枚离生）和花柱都随龙骨瓣一起螺旋卷曲 */
      const raw = keelPts.map((p) => p.clone().sub(new V3(0, -explode * .7, explode * .2)));
      const along = (n, off, lift) => raw.slice(0, n + 1).map((p, k) => p.clone().add(new V3(off, lift * k / n, 0)));
      for (let i = 0; i < 10; i++) {
        const free = i === 9;
        const pts = along(free ? 12 : 13, (i / 9 - .5) * .07, .02 + explode * (free ? .5 : .32));
        g.add(new THREE.Mesh(tube(pts, .016, 4, false), flowerMats.stamen()));
        const an = new THREE.Mesh(sharedGeo('anther', () => new THREE.SphereGeometry(.035, 8, 6)), flowerMats.anther());
        an.position.copy(pts[pts.length - 1]);
        g.add(an);
        if (i === 0) anchors.stamen = an.position.clone();
      }
      const pis = along(17, .0, explode * .75);
      g.add(new THREE.Mesh(tube(pis, (t) => t < .4 ? .045 : .018, 6), flowerMats.pistil()));
      const stg = new THREE.Mesh(sharedGeo('stigma', () => new THREE.SphereGeometry(.03, 8, 6)), flowerMats.pistil());
      stg.position.copy(pis[17]);
      g.add(stg);
      anchors.pistil = pis[16].clone();
      anchors.ovary = pis[3].clone();
    }
    g.scale.setScalar(size);
    g.userData.anchors = anchors;
    return g;
  };

  /* ---------- 豆荚 ---------- */
  PL.pod = function ({ len = 10, fill = 1, ripe = 0, seeds = 5, open = 0, curve = .25, seedKind = 'pinto' } = {}) {
    const g = new THREE.Group();
    const green = new THREE.Color(0x4c7a26), dry = new THREE.Color(0x7d5f2c);
    const rq = Math.round(ripe * 10) / 10;
    const m = mat(`pod${rq}`, () => new THREE.MeshStandardMaterial({ color: green.clone().lerp(dry, rq).convertSRGBToLinear(), roughness: .5 + rq * .3, side: THREE.DoubleSide }));
    const n = 28;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push(new V3(0, -Math.sin(t * Math.PI * .5) * curve * len * .35 - t * len * .18, t * len));
    }
    const seedPos = [];
    for (let k = 0; k < seeds; k++) seedPos.push(.14 + (k + .5) / seeds * .72);
    const rf = (t) => {
      let r = .42 + .22 * fill;
      for (const s of seedPos) r += .2 * fill * Math.exp(-Math.pow((t - s) * seeds * 2.6, 2));
      return r * Math.min(1, t * 12) * Math.min(1, (1 - t) * 6 + .15) * (len / 11) ** .3;
    };
    const ks = (len / 11) ** .3;
    const tipP = pts[n], tipD = pts[n].clone().sub(pts[n - 1]).normalize();
    const beak = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5; beak.push(tipP.clone().addScaledVector(tipD, t * .9 * ks).add(new V3(0, t * t * .35 * ks, 0))); }
    g.add(new THREE.Mesh(tube(beak, (t) => .09 * ks * (1 - t * .7), 5), m));
    const cx = new THREE.Mesh(calyxGeo(), flowerMats.calyx());
    cx.rotation.x = Math.PI / 2; cx.position.copy(pts[0]).add(new V3(0, 0, -.25 * ks)); cx.scale.setScalar(1.3 * ks);
    g.add(cx);
    if (open < .02) {
      const body = new THREE.Mesh(tube(pts, rf, 12), m);
      body.scale.set(.72, 1, 1);
      body.castShadow = true;
      g.add(body);
      const seam = pts.map((p, i) => p.clone().add(new V3(0, rf(i / n) * .97, 0)));
      g.add(new THREE.Mesh(tube(seam.slice(1, n), .05 * ks, 4, false), m));
    } else {
      [-1, 1].forEach((s) => {
        const half = new THREE.Mesh(tube(pts, rf, 12, false), m);
        half.scale.set(.72, 1, 1);
        const clip = half.geometry;
        const p = clip.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i);
          if (x * s < 0) p.setX(i, 0);
        }
        p.needsUpdate = true; clip.computeVertexNormals();
        half.rotation.z = s * open * .9;
        half.position.x = s * open * .5;
        g.add(half);
      });
    }
    const anchors = { pod: pts[Math.floor(n * .5)].clone(), seed: null };
    if (open > .02 || fill > .2) {
      seedPos.forEach((s, k) => {
        const i = Math.round(s * n);
        const sm = PL.seedMesh(seedKind, 0);
        if (ripe <= .7) sm.material = mat('greenSeed', () => new THREE.MeshStandardMaterial({ color: 0xb9d68a, roughness: .45 }));
        const sz = .3 + fill * .45;
        sm.scale.set(sz, sz, sz);
        sm.position.copy(pts[i]);
        sm.rotation.set(0, Math.PI / 2, 0);
        sm.visible = open > .02;
        g.add(sm);
        if (k === 1) anchors.seed = pts[i].clone();
      });
    }
    g.userData.anchors = anchors;
    return g;
  };

  /* ---------- 生长模型 ---------- */
  const LIGHT = { natural: 1, boost: 1.25, lamp: .55, dark: 0 };
  const NFACT = { low: [.62, .6], ok: [1, 0], high: [1.12, 0] };
  const fTemp = (T) => Math.exp(-Math.pow((T - 27) / 9.5, 2));
  PL.fTemp = fTemp;

  PL.simulate = function (cond = {}) {
    const c = Object.assign({ days: 80, T: 26, light: 'natural', shade: 0, waterEvery: 1, co2: 420, N: 'ok', side: 0, depth: 3, stopWaterDay: null }, cond);
    const L = (LIGHT[c.light] ?? 1) * (1 - c.shade);
    const Tm = c.T - 4;
    const ttRate = Math.max(0, Math.min(Tm, 30) - 8) * (Tm > 32 ? .7 : 1);
    const fco2 = clamp(1 + .42 * Math.log2(c.co2 / 420), .45, 1.5);
    const [fN, yellow] = NFACT[c.N] || NFACT.ok;
    const lsat = L / (L + .25) * 1.25;
    const steps = 4;
    const out = { c, L, ttRate, TTem: 46 + c.depth * 15, days: [] };
    let tt = 0, W = .45, S = 82, green = 0, reserve = 1, collapse = 0, wiltDays = 0, failed = 0;
    let vigSum = 0;
    for (let d = 0; d <= c.days; d++) {
      for (let k = 0; k < steps; k++) {
        const dt = 1 / steps;
        const day = d + k * dt;
        if (!failed) tt += ttRate * dt;
        const emerged = tt >= out.TTem;
        const watering = c.stopWaterDay == null || day < c.stopWaterDay;
        if (watering && c.waterEvery > 0 && Math.abs(day / c.waterEvery - Math.round(day / c.waterEvery)) < 1e-6) S = Math.max(S, 84);
        const fW = S > 42 ? 1 : clamp(S / 42, .1, 1);
        const vig = emerged ? lsat * fTemp(c.T) * fco2 * fN * fW : 0;
        const la = Math.min(1, W / 6);
        const transp = emerged ? (1.2 + la * 13) * (.35 + .65 * fTemp(c.T + 4)) * (L > 0 ? .6 + .4 * Math.min(L, 1.2) : .25) * (fW > .5 ? 1 : .5) : .3;
        S = clamp(S - transp * dt, 4, 90);
        if (emerged) {
          green = clamp(green + (Math.min(1, L * 2.6) - green) * dt * .9);
          reserve = clamp(reserve - dt / (L > 0 ? 11 : 9));
          W += dt * (.19 * W * vig * (1 - W / 34) - .012 * W * fTemp(c.T));
          if (L === 0 && reserve <= 0) collapse = clamp(collapse + dt / 2.5);
        } else if (!failed && tt > 22) {
          reserve = clamp(reserve - ttRate * dt * c.depth / 820);
          if (reserve <= 0) failed = 1;
        }
        if (S < 24) wiltDays += dt; else wiltDays = Math.max(0, wiltDays - dt * 2);
      }
      vigSum += tt >= out.TTem ? lsat * fTemp(c.T) * fco2 * fN * (S > 42 ? 1 : S / 42) : 0;
      out.days.push({ d, tt, W: Math.max(.05, W), S, green, reserve, collapse, failed, wilt: clamp((30 - S) / 18), wiltDays, vigAvg: vigSum / (d + 1) });
    }
    out.fN = fN; out.yellow = yellow; out.etiol = clamp(1 - L * 2.4);
    out.vigStd = 1.25 / 1.5 * fTemp(26);
    return out;
  };

  function dayRec(sim, day) {
    const D = sim.days;
    const i = clamp(Math.floor(day), 0, D.length - 1), j = Math.min(D.length - 1, i + 1);
    const f = clamp(day - i);
    const a = D[i], b = D[j];
    const o = {};
    for (const k in a) o[k] = lerp(a[k], b[k], f);
    return o;
  }

  const FLOWER_TE = 420;
  PL.stateAt = function (sim, day, opts = {}) {
    const r = dayRec(sim, day);
    const c = sim.c;
    const tt = r.tt;
    const te = tt - sim.TTem;
    const L = sim.L;
    const vig = clamp(r.vigAvg / Math.max(.2, sim.vigStd), .15, 1.45);
    const et = sim.etiol;
    const s = { day, tt, te, emerged: te >= 0, failed: r.failed > .5, depth: c.depth, green: r.green, reserve: r.reserve, collapse: r.collapse, wilt: r.wilt, W: r.W, S: r.S, vig, et, yellow: sim.yellow };
    s.germ = tt >= 22;
    s.radicle = clamp((tt - 22) / 40);
    const hypMax = 4.2 + et * 9.5;
    s.hypo = te < 0 ? clamp((tt - 30) / (sim.TTem - 30)) * c.depth * 1.02 : c.depth + hypMax * smooth(0, 60, te);
    s.hook = te < 0 ? 1 : (L > 0 ? clamp(1 - te / (16 / Math.min(1.2, L + .2))) : clamp(1 - te / 220, .78, 1));
    s.cotOpen = te < 0 ? 0 : L > 0 ? smooth(4, 22, te) : .12;
    s.cotDrop = L > 0 && te > 210;
    s.epi = te < 8 ? 0 : (3.2 * vig + et * 9) * smooth(8, 60, te);
    s.uni = te < 10 ? 0 : smooth(10, 80, te) * 7.2 * (L > 0 ? vig : .25);
    const nodes = [];
    const maxNodes = 7;
    for (let k = 1; k <= maxNodes; k++) {
      const t0 = 48 + 40 * (k - 1);
      if (te < t0) break;
      const age = te - t0;
      const sz = smooth(0, 75, age);
      nodes.push({
        k, age,
        inter: (4.6 - k * .25) * vig * (1 + et * 1.6) * smooth(0, 70, age),
        leaf: (8.6 - k * .45) * vig * sz,
        sen: smooth(FLOWER_TE + 380 - k * 25, FLOWER_TE + 520 - k * 20, te),
        az: (k % 2 ? 0 : Math.PI) + .25 + k * .3,
      });
    }
    s.nodes = nodes;
    /* 第三片复叶展开（V3）后，下部叶腋的腋芽长成侧枝 */
    s.branches = [];
    if (L > 0) nodes.forEach((n) => {
      if (n.k > 2) return;
      const t0 = 150 + n.k * 35;
      if (te < t0) return;
      const age = te - t0;
      s.branches.push({
        node: n.k, sen: n.sen,
        len: 7 * vig * smooth(0, 160, age),
        leaves: [.45, 1].map((at, j) => ({ at, leaf: (5.8 - j * .9) * vig * smooth(0, 75, age - 15 - j * 50) })).filter((l) => l.leaf > .25),
      });
    });
    s.flowering = te >= FLOWER_TE;
    const racemes = [];
    let open = 0, dropped = 0, podN = 0, seedN = 0;
    const via = (T) => (T <= 30 ? .93 : clamp(.93 - (T - 30) * .2, .05, .93)) * (c.N === 'low' ? .8 : 1) * (L >= .3 ? 1 : .2);
    const podCap = Math.max(1, Math.floor(r.W / .9));
    if (L > 0) for (let k = 3; k <= maxNodes + 1; k++) {
      const node = Math.min(k, maxNodes);
      if (!nodes.find((n) => n.k === node)) continue;
      const fl = [];
      for (let i = 0; i < 4; i++) {
        const t0 = FLOWER_TE + (k - 3) * 15 + i * 20;
        if (te < t0 - 30) break;
        const age = te - t0;
        const ok = hash(k * 7 + 3, i * 13 + 1) < via(c.T) && podN < podCap;
        let st;
        if (age < 0) st = { kind: 'bud', grow: clamp(1 + age / 30) };
        else if (age < 32) { st = { kind: 'open', open: smooth(0, 10, age) }; open++; }
        else if (!ok) {
          if (age < 48) st = { kind: 'wilt' };
          else st = { kind: 'drop' };
          dropped++;
        } else {
          const pa = age - 32;
          const seeds = 4 + Math.floor(hash(k, i) * 3);
          st = { kind: 'pod', len: 11.5 * vig ** .3 * smooth(0, 150, pa) + .6, fill: smooth(110, 340, pa), ripe: smooth(360, 520, pa), seeds, wiltPetal: pa < 18 };
          podN++; seedN += st.fill > .4 ? seeds : 0;
        }
        fl.push(st);
      }
      if (fl.length) racemes.push({ node, terminal: k > maxNodes, fl });
    }
    s.racemes = racemes;
    s.open = open; s.dropped = dropped; s.pods = podN; s.seeds = seedN;
    s.bend = (c.side || 0) * .5 * smooth(0, 120, te) * (L > 0 ? 1 : 0);
    const podRipe = racemes.flatMap((r) => r.fl.filter((f) => f.kind === 'pod').map((f) => f.ripe));
    s.mature = podRipe.length > 0 && podRipe.filter((v) => v > .9).length * 2 >= podRipe.length;
    return s;
  };

  /* ---------- 植株几何 ---------- */
  const _bx = new V3(), _by = new V3(), _bz = new V3(), _bm = new THREE.Matrix4();
  function orientLeaf(m, dir, up, tilt) {
    _bz.copy(dir).normalize();
    _bx.crossVectors(new V3(0, 1, 0), _bz);
    if (_bx.lengthSq() < 1e-6) _bx.set(1, 0, 0);
    _bx.normalize();
    _by.crossVectors(_bz, _bx).normalize();
    _bm.makeBasis(_bx, _by, _bz);
    m.quaternion.setFromRotationMatrix(_bm);
    m.rotateZ(up);
    m.rotateX(tilt);
  }

  PL.buildPlant = function (s, opts = {}) {
    const root = new THREE.Group();
    const anchors = {};
    const g = new THREE.Group();
    root.add(g);
    const leafless = !!opts.leafless;
    const wilt = s.wilt || 0;
    const green = s.emerged ? s.green : 0;
    const yellow = s.yellow || 0;
    const sm = stemMat(Math.max(green, .05), s.et);
    const hookR = .65;
    const hyTop = s.hypo - s.depth;
    const pts = [];
    const below = -s.depth;
    const straight = Math.max(.05, s.hypo - (s.hook > 0 ? Math.PI * hookR * s.hook : 0));
    const n1 = 8;
    for (let i = 0; i <= n1; i++) pts.push(new V3(0, below + straight * i / n1, 0));
    let tip = pts[pts.length - 1].clone();
    let dir = new V3(0, 1, 0);
    if (s.hook > .02) {
      const ang = Math.PI * s.hook;
      const cx = tip.x + hookR;
      for (let i = 1; i <= 8; i++) {
        const a = Math.PI - ang * i / 8;
        pts.push(new V3(cx + Math.cos(a) * hookR, tip.y + Math.sin(a) * hookR * (s.hook > 0 ? 1 : 0), 0));
      }
      tip = pts[pts.length - 1].clone();
      dir = new V3(Math.sin(ang), Math.cos(ang), 0);
    }
    if (!s.germ) {
      const seed = PL.seedMesh(opts.seedKind || 'pinto', 0);
      seed.position.set(0, below, 0);
      g.add(seed);
      anchors.seed = seed.position.clone();
      root.userData.anchors = anchors;
      return root;
    }
    const thick = (.14 + .1 * Math.min(1, s.W / 4) + (s.nodes.length ? .05 : 0)) * (1 - s.et * .35);
    if (s.hypo > .05) {
      const hy = new THREE.Mesh(tube(pts, (t) => thick * (1.15 - t * .25), 8, false), sm);
      hy.castShadow = true;
      g.add(hy);
    }
    anchors.hypocotyl = pts[Math.floor(pts.length * .6)].clone();
    if (s.hook > .3 && s.emerged) anchors.hook = pts[pts.length - 3].clone();

    /* 子叶 */
    const cotSize = 1.25 * (.35 + .65 * s.reserve) + .2;
    if (!s.cotDrop) {
      [-1, 1].forEach((sd) => {
        const cot = new THREE.Mesh(leafGeo('cot'), leafMat('cot', s.emerged ? Math.min(green, .6) : 0, yellow * .5 + (1 - s.reserve) * .5, 0));
        const base = tip.clone();
        const spread = s.cotOpen * 1.25;
        const d = dir.clone();
        const side = new V3(0, 0, sd);
        const out = d.clone().multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread)).normalize();
        cot.scale.set(cotSize * 1.3, cotSize * 2.2, cotSize * 1.5);
        orientLeaf(cot, out, sd > 0 ? 0 : Math.PI, 0);
        cot.position.copy(base);
        cot.castShadow = true;
        g.add(cot);
        if (sd > 0) anchors.cotyledon = base.clone().addScaledVector(out, cotSize * 1.1);
      });
    }

    /* 上胚轴与节 */
    if (s.epi > .05 && s.hook < .2) {
      let p = tip.clone();
      let d = new V3(0, 1, 0);
      const bendStep = s.bend / Math.max(1, s.nodes.length + 1);
      const stemPts = [p.clone()];
      const radii = [thick * .95];
      const nodePos = [];
      const segs = [{ len: s.epi, uni: true }].concat(s.nodes.map((n) => ({ len: n.inter, node: n })));
      segs.forEach((sg, si) => {
        const nsub = 4;
        const prev = si > 1 && segs[si - 1].node;
        if (prev) d = d.clone().add(new V3(-Math.sin(prev.az) * .09, 0, -Math.cos(prev.az) * .09)).normalize();
        for (let i = 1; i <= nsub; i++) {
          d.applyAxisAngle(new V3(0, 0, 1), -bendStep / nsub);
          d.applyAxisAngle(new V3(1, 0, 0), wilt * .03);
          p = p.clone().addScaledVector(d, sg.len / nsub);
          stemPts.push(p.clone());
          radii.push(thick * (.92 - (si + i / nsub) * .07));
        }
        nodePos.push({ p: p.clone(), d: d.clone(), sg });
      });
      const stem = new THREE.Mesh(tube(stemPts, radii.map((r) => Math.max(.05, r)), 8), sm);
      stem.castShadow = true;
      g.add(stem);
      anchors.stem = stemPts[Math.floor(stemPts.length * .45)].clone();
      anchors.bud = p.clone().addScaledVector(d, .4);

      const petMat = stemMat(Math.max(green, .05), s.et);
      const pvMat = pulvMat(Math.max(green, .05), s.et);
      const ball = sharedGeo('ball', () => new THREE.SphereGeometry(1, 10, 8));
      const blob = (p, sx, sy, sz, m, dirV) => {
        const b = new THREE.Mesh(ball, m);
        b.position.copy(p); b.scale.set(sx, sy, sz);
        if (dirV) b.quaternion.setFromUnitVectors(new V3(0, 1, 0), dirV.clone().normalize());
        g.add(b);
        return b;
      };
      const stipule = (p, az, sz) => {
        if (leafless || sz < .05) return;
        const dv = new V3(Math.sin(az) * .45, 1, Math.cos(az) * .45).normalize();
        blob(p.clone().addScaledVector(dv, sz * .7), sz * .3, sz * .85, sz * .09, petMat, dv);
      };
      /* 三出复叶：叶柄基部有叶枕，叶轴伸向顶小叶；侧小叶对生、偏斜，小叶基部有小托叶 */
      const addTri = (np, az, L, sen, kk) => {
        const pl = L * .85;
        const pd = new V3(Math.sin(az), .7 - wilt * .8 - sen * .3, Math.cos(az)).normalize();
        const pp = [np.clone()];
        for (let i = 1; i <= 5; i++) pp.push(np.clone().addScaledVector(pd, pl * i / 5).add(new V3(0, -(wilt * .5 + .12) * pl * (i / 5) ** 2, 0)));
        const pr = .045 + L * .0035;
        blob(np.clone().addScaledVector(pd, .16), pr * 1.7, pr * 3.1, pr * 1.7, pvMat, pd);
        if (leafless) { g.add(new THREE.Mesh(tube(pp.slice(0, 2), pr, 5), petMat)); return null; }
        g.add(new THREE.Mesh(tube(pp, (t) => pr * (1.2 - t * .3), 6, false), petMat));
        stipule(np, az + .5, L * .045);
        stipule(np, az - .5, L * .045);
        const end = pp[5];
        const fwd = new V3(pd.x, 0, pd.z).normalize();
        const tEnd = end.clone().addScaledVector(fwd, L * .3).add(new V3(0, -L * .02 - wilt * L * .08, 0));
        g.add(new THREE.Mesh(tube([end, end.clone().lerp(tEnd, .5).add(new V3(0, .05, 0)), tEnd], pr * .8, 5, false), petMat));
        blob(end, pr * 1.3, pr * 1.6, pr * 1.3, pvMat, pd);
        const yel = Math.max(yellow, sen * .9), brn = sen > .7 ? (sen - .7) * 2 : 0;
        const mT = leafMat('tri', green, yel, brn), mL = leafMat('triL', green, yel, brn);
        const out = { mid: end.clone().addScaledVector(fwd, L * .6) };
        [[0, 1, tEnd], [-1, .82, end], [1, .82, end]].forEach(([sd, k, at], li) => {
          const lf = new THREE.Mesh(leafGeo(li ? 'triL' : 'tri'), li ? mL : mT);
          const sc = L * k;
          lf.scale.set(sd < 0 ? -sc : sc, sc, sc);
          const ld = fwd.clone().applyAxisAngle(new V3(0, 1, 0), sd * 1.4);
          ld.y = -.4 - wilt * 1.1 - sen * .4 + (li === 0 ? .14 : 0);
          ld.normalize();
          orientLeaf(lf, ld, sd * .45 + Math.sin(kk * 1.7) * .22, 0);
          const base = at.clone().addScaledVector(ld, .22);
          g.add(new THREE.Mesh(tube([at, base], pr * .7, 5, false), petMat));
          blob(base, pr * 1.1, pr * 1.9, pr * 1.1, pvMat, ld);
          const sp = (li ? [sd] : [-1, 1]);
          sp.forEach((ss) => blob(base.clone().add(new V3(0, .03, 0)), .02, .16 + L * .004, .02, petMat, new V3(Math.cos(az) * ss * .6, .8, -Math.sin(az) * ss * .6)));
          lf.position.copy(base);
          lf.castShadow = true;
          g.add(lf);
          if (li === 0) out.leaf = base.clone().addScaledVector(ld, L * .5);
        });
        return out;
      };
      nodePos.forEach(({ p: np, d: nd, sg }, ni) => {
        const nr = Math.max(.05, thick * (.92 - (ni + 1) * .07));
        blob(np, nr * 1.28, nr * 1.5, nr * 1.28, petMat, nd);
        if (sg.uni) {
          if (s.uni < .2) return;
          [-1, 1].forEach((sd) => {
            const pl = s.uni * .45;
            const az = sd * Math.PI / 2 + .3;
            const pd = new V3(Math.sin(az), .55 - wilt * .6, Math.cos(az)).normalize();
            const pp = [np.clone()];
            for (let i = 1; i <= 4; i++) pp.push(np.clone().addScaledVector(pd, pl * i / 4).add(new V3(0, -wilt * pl * .2 * (i / 4) ** 2, 0)));
            g.add(new THREE.Mesh(tube(pp, .07, 5, false), petMat));
            const end = pp[pp.length - 1];
            blob(np.clone().addScaledVector(pd, .14), .1, .17, .1, pvMat, pd);
            blob(end, .085, .15, .085, pvMat, pd);
            stipule(np, az, s.uni * .07);
            const lf = new THREE.Mesh(leafGeo('uni'), leafMat('uni', green, yellow, 0));
            lf.scale.setScalar(s.uni);
            const ld = new V3(pd.x, -.4 - wilt * .9, pd.z).normalize();
            orientLeaf(lf, ld, sd * .3, 0);
            lf.position.copy(end);
            lf.castShadow = true;
            if (!leafless) g.add(lf);
            if (sd > 0) anchors.unifoliate = end.clone().addScaledVector(ld, s.uni * .5);
          });
          return;
        }
        const n = sg.node;
        if (n.leaf < .25) return;
        const t = addTri(np, n.az, n.leaf, n.sen, n.k);
        if (t && !anchors.leaf && ni >= 2) anchors.leaf = t.leaf;
        if (ni === 1) anchors.trifoliate = t ? t.mid : np.clone();
      });

      /* 侧枝：从下部叶腋长出，枝上再生复叶 */
      (s.branches || []).forEach((b) => {
        const np = nodePos.find((x) => x.sg.node && x.sg.node.k === b.node);
        if (!np || b.len < .3) return;
        const azb = np.sg.node.az + (b.node % 2 ? .75 : -.75);
        const bd = new V3(Math.sin(azb) * .78, .62, Math.cos(azb) * .78).normalize();
        const bp = [];
        for (let i = 0; i <= 6; i++) {
          const t = i / 6;
          bp.push(np.p.clone().addScaledVector(bd, b.len * t).add(new V3(0, b.len * .38 * t * t - wilt * b.len * .1 * t, 0)));
        }
        const br0 = Math.max(.05, thick * .55);
        g.add(new THREE.Mesh(tube(bp, (t) => br0 * (1 - t * .45), 6), sm));
        blob(np.p, br0 * 1.5, br0 * 1.8, br0 * 1.5, petMat, bd);
        b.leaves.forEach((l, j) => {
          const p = bp[Math.round(l.at * 6)];
          addTri(p, azb + (j % 2 ? -1.3 : 1.3), l.leaf, b.sen, b.node * 10 + j);
        });
        if (!anchors.branch) anchors.branch = bp[3].clone();
      });

      /* 花序 */
      s.racemes.forEach((rc, ri) => {
        const np = nodePos.find((x) => x.sg.node && x.sg.node.k === rc.node);
        if (!np) return;
        const az = (np.sg.node.az + Math.PI * .5) + (rc.terminal ? Math.PI : 0);
        const pd = new V3(Math.sin(az) * .8, .6, Math.cos(az) * .8).normalize();
        /* 总状花序腋生，比叶短；花序梗顶端的短花轴上，花成对着生 */
        const base = rc.terminal ? anchors.bud.clone() : np.p.clone();
        const pedEnd = base.clone().addScaledVector(pd, rc.terminal ? 2.4 : 3.6);
        const rEnd = pedEnd.clone().addScaledVector(pd, 1.3).add(new V3(0, .2, 0));
        g.add(new THREE.Mesh(tube([base, base.clone().lerp(pedEnd, .5).add(new V3(0, .35, 0)), pedEnd, rEnd], (t) => .06 - t * .025, 5, false), petMat));
        const sideV = new V3().crossVectors(pd, new V3(0, 1, 0)).normalize();
        rc.fl.forEach((f, fi) => {
          if (f.kind === 'drop') return;
          const sd = fi % 2 ? 1 : -1;
          const a = az + sd * .9;
          const on = pedEnd.clone().lerp(rEnd, .2 + Math.floor(fi / 2) * .6);
          const fp = on.clone().addScaledVector(sideV, sd * .55).add(new V3(0, -.12, 0));
          g.add(new THREE.Mesh(tube([on, on.clone().lerp(fp, .5).add(new V3(0, .06, 0)), fp], .025, 4, false), petMat));
          if (f.kind === 'pod') {
            const pod = PL.pod({ len: f.len, fill: f.fill, ripe: f.ripe, seeds: f.seeds, curve: .2 });
            pod.position.copy(fp);
            pod.rotation.order = 'YXZ';
            pod.rotation.set(1.2 + fi * .1, a, 0);
            g.add(pod);
            if (f.wiltPetal) {
              const fl = PL.flower({ size: .9, open: .6, wilt: 1 });
              fl.position.copy(fp); fl.rotation.order = 'YXZ'; fl.rotation.set(-.4, a, 0); g.add(fl);
            }
            if (!anchors.pod && f.len > 3) anchors.pod = fp.clone().add(new V3(0, -f.len * .45, 0));
          } else {
            const fl = PL.flower({ size: f.kind === 'bud' ? .45 + f.grow * .35 : 1.05, open: f.kind === 'open' ? f.open : f.kind === 'bud' ? 0 : .7, wilt: f.kind === 'wilt' ? 1 : 0 });
            fl.position.copy(fp);
            fl.rotation.order = 'YXZ';
            fl.rotation.set(-.3, a, 0);
            g.add(fl);
            if (f.kind === 'open' && !anchors.flower) anchors.flower = fp.clone();
          }
        });
      });
    } else {
      anchors.bud = tip.clone();
    }
    if (s.collapse > 0) g.rotation.z = -s.collapse * 1.35;
    root.userData.anchors = anchors;
    return root;
  };

  /* ---------- 根系 ---------- */
  PL.growRoots = function ({ seed = 1, days = 30, start = 1.2, vigor = 1, w = 36, depth = 36, origin = { x: 0, y: -3 }, gravity = () => ({ x: 0, y: -1 }), speed = 1, laterals = 1, basal = true } = {}) {
    const R = PL.rng(seed * 7919 + 3);
    const roots = [];
    const minX = -w / 2 + .5, maxX = w / 2 - .5, minY = -depth + .6, maxY = -.3;
    const dtH = 1 / 12;
    function make(order, ox, oy, ang, t0, maxLen, rate, setAng) {
      const r = { order, pts: [{ x: ox, y: oy, t: t0 }], ang, t0, maxLen, rate, setAng, len: 0, kids: [], side: R() > .5 ? 1 : -1, r0: order === 0 ? .2 : order === 1 ? .11 : .065 };
      roots.push(r);
      return r;
    }
    const main = make(0, origin.x, origin.y, -Math.PI / 2, start, depth * 2.6, 2.7 * speed, 0);
    if (basal) for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1;
      make(1, origin.x + s * .2, origin.y + .4, -Math.PI / 2 + s * (.9 + R() * .55), start + 2 + i * .6, (9 + R() * 10) * vigor, 1.4 * speed, s * (1.0 + R() * .3));
    }
    const nextLat = { pos: 2.2 };
    for (let t = start; t <= days; t += dtH) {
      const gv = gravity(t);
      const ga = Math.atan2(gv.y, gv.x);
      for (let ri = 0; ri < roots.length; ri++) {
        const r = roots[ri];
        if (t < r.t0 || r.len >= r.maxLen || r.dead) continue;
        const age = t - r.t0;
        const v = r.rate * vigor / (1 + age / (r.order === 0 ? 16 : 9)) * dtH;
        let target = ga + (r.order ? r.setAng * Math.max(.6, 1 - age / 30) : 0);
        let da = Math.atan2(Math.sin(target - r.ang), Math.cos(target - r.ang));
        const k = r.order === 0 ? .35 : r.order === 1 ? .08 : .03;
        r.wob = (r.wob || 0) * .85 + (R() - .5) * (r.order ? .09 : .05);
        r.ang += clamp(da, -k * v * 4, k * v * 4) + r.wob;
        const last = r.pts[r.pts.length - 1];
        let nx = last.x + Math.cos(r.ang) * v, ny = last.y + Math.sin(r.ang) * v;
        if (nx < minX || nx > maxX) { nx = clamp(nx, minX, maxX); r.ang = ny > last.y ? Math.PI / 2 : -Math.PI / 2; }
        if (ny < minY || ny > maxY) { ny = clamp(ny, minY, maxY); r.ang = nx >= last.x ? 0 : Math.PI; if (r.order) r.maxLen = Math.min(r.maxLen, r.len + 3); }
        r.len += v;
        const fixed = r.pts.length > 1 ? r.pts[r.pts.length - 2] : last;
        const dd = Math.hypot(nx - fixed.x, ny - fixed.y);
        if (dd > .35 || r.pts.length < 2) r.pts.push({ x: nx, y: ny, t });
        else { last.x = nx; last.y = ny; last.t = t; }
        if (r.order === 0 && laterals > 0) {
          while (r.len > nextLat.pos + 3.5 && nextLat.pos < depth * 1.6) {
            const p = pointAtLen(r, nextLat.pos);
            const s = R() > .5 ? 1 : -1;
            make(1, p.x, p.y, r.ang + s * (1.2 + R() * .5), t + 1.6, (6 + R() * 12) * vigor * laterals * (1 - nextLat.pos / (depth * 2.2)), 1.25 * speed, s * (1.15 + R() * .35));
            nextLat.pos += .9 + R() * 1.2;
          }
        }
        if (r.order === 1 && r.len > 4 && r.kids.length < r.len / 3 && R() < .02 * laterals) {
          const p = pointAtLen(r, r.len - 2.5);
          const s = R() > .5 ? 1 : -1;
          r.kids.push(make(2, p.x, p.y, r.ang + s * 1.1, t + 2, 2 + R() * 4, .8 * speed, s * 1.2));
        }
      }
    }
    return roots;
  };
  function pointAtLen(r, L) {
    let acc = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + d >= L) { const f = (L - acc) / d; return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) }; }
      acc += d;
    }
    return r.pts[r.pts.length - 1];
  }
  PL.rootLength = function (roots, t) {
    let L = 0;
    roots.forEach((r) => {
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i];
        if (b.t > t) { if (a.t < t) L += Math.hypot(b.x - a.x, b.y - a.y) * (t - a.t) / (b.t - a.t); break; }
        L += Math.hypot(b.x - a.x, b.y - a.y);
      }
    });
    return L;
  };
  PL.mainTip = function (roots, t) {
    const r = roots[0];
    let last = r.pts[0];
    for (let i = 1; i < r.pts.length; i++) {
      const b = r.pts[i];
      if (b.t > t) { const a = r.pts[i - 1]; const f = (t - a.t) / Math.max(1e-6, b.t - a.t); return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), ang: Math.atan2(b.y - a.y, b.x - a.x) }; }
      last = b;
    }
    const p = r.pts[r.pts.length - 2] || r.pts[0];
    return { x: last.x, y: last.y, ang: Math.atan2(last.y - p.y, last.x - p.x) };
  };

  PL.buildRoots = function (roots, t, { z = 0, hairs = false, zJitter = .2, tipMark = false, nodules = true } = {}) {
    const g = new THREE.Group();
    /* 根瘤：根瘤菌侵入后约两周出现，集中在主根上部和上部侧根 */
    const nod = nodules && roots[0] ? clamp((t - roots[0].t0 - 12) / 16) : 0;
    const y0 = roots[0] ? roots[0].pts[0].y : 0;
    const nodGeo = sharedGeo('nodule', () => new THREE.IcosahedronGeometry(1, 2));
    const nodMat = mat('nodule', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0xc9a27e).convertSRGBToLinear(), roughness: .7 }));
    roots.forEach((r, ri) => {
      if (t < r.t0) return;
      const pts = [];
      for (let i = 0; i < r.pts.length; i++) {
        const p = r.pts[i];
        if (p.t <= t) pts.push(new V3(p.x, p.y, z + Math.sin(i * .7 + ri) * zJitter * .5));
        else {
          const a = r.pts[i - 1];
          if (a) {
            const f = clamp((t - a.t) / Math.max(1e-6, p.t - a.t));
            pts.push(new V3(lerp(a.x, p.x, f), lerp(a.y, p.y, f), z + Math.sin(i * .7 + ri) * zJitter * .5));
          }
          break;
        }
      }
      if (pts.length < 2) return;
      const len = pts.length;
      const r0 = r.r0 * (r.order === 0 ? clamp(.6 + (t - r.t0) / 25, .6, 1.25) : 1);
      const m = new THREE.Mesh(tube(pts, (u) => r0 * (1 - u * .55), r.order ? 4 : 6), rootMat());
      g.add(m);
      const back = [0];
      for (let i = len - 2; i >= 0; i--) back.unshift(back[0] + pts[i].distanceTo(pts[i + 1]));
      const at = (d) => {
        for (let i = len - 1; i > 0; i--) {
          if (back[i - 1] >= d) { const f = (d - back[i]) / Math.max(1e-6, back[i - 1] - back[i]); return pts[i].clone().lerp(pts[i - 1], f); }
        }
        return pts[0].clone();
      };
      const span = (d0, d1, n) => { const o = []; for (let k = 0; k <= n; k++) o.push(at(lerp(d1, d0, k / n))); return o; };
      const radAt = (d) => r0 * (1 - (1 - d / Math.max(1e-6, back[0])) * .55);
      const total = back[0];
      if (nod > 0 && r.order < 2 && pts[0].y > y0 - 9) {
        const reach = Math.min(total * .8, r.order ? 6 : 5);
        for (let d = r.order ? .5 : 1.2, k = 0; d < reach; d += .7 + PL.hash(ri, k) * .9, k++) {
          const sz = (.09 + PL.hash(k, ri + 5) * .1) * nod * (r.order ? 1 : 1.25);
          if (sz < .02) continue;
          const p = at(total - d);
          const a = PL.hash(ri * 3, k) * Math.PI * 2, off = radAt(total - d) * .85;
          const b = new THREE.Mesh(nodGeo, nodMat);
          b.position.set(p.x + Math.cos(a) * off, p.y + Math.sin(a) * off * .6, p.z + .1);
          b.scale.set(sz, sz * .88, sz);
          g.add(b);
          if (!g.userData.nodule && r.order === 1) g.userData.nodule = b.position.clone();
        }
      }
      if (hairs && r.order === 0) {
        const hm = mat('hair', () => new THREE.LineBasicMaterial({ color: 0xfbf6ea, transparent: true, opacity: .7 }));
        const pos = [];
        const h0 = tipMark ? ROOT_ZONES.mat : .9, h1 = Math.min(total, h0 + 3.2);
        for (let d = h0, k = 0; d < h1; d += .045, k++) {
          const p = at(d);
          const a = k * 2.4;
          const grow = clamp((d - h0) / .5);
          const l = (.18 + PL.hash(k, 3) * .26) * grow;
          pos.push(p.x, p.y, p.z, p.x + Math.cos(a) * l, p.y + Math.sin(a) * l, p.z + Math.sin(a * 1.7) * l * .5);
        }
        if (pos.length) {
          const hg = new THREE.BufferGeometry();
          hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.add(new THREE.LineSegments(hg, hm));
        }
      }
      if (tipMark && r.order === 0 && total > .4) {
        const Z = ROOT_ZONES;
        const zm = rootZoneMats();
        const seg = (d0, d1, m, k) => {
          if (total <= d0) return;
          const e = Math.min(d1, total);
          const p = span(d0, e, 8);
          g.add(new THREE.Mesh(tube(p, (u) => radAt(lerp(e, d0, u)) * k, 8, false), m));
        };
        seg(Z.mer, Z.elo, zm.mer, 1.12);
        seg(Z.elo, Z.mat, zm.elo, 1.1);
        const capPts = span(0, Z.mer, 6);
        g.add(new THREE.Mesh(tube(capPts, (u) => r0 * .62 * Math.sqrt(Math.max(.05, 1 - u * .9)) * (u > .92 ? .6 : 1), 8, true), zm.cap));
      }
    });
    return g;
  };

  PL.disposeTree = function (o) {
    o.traverse((n) => {
      if (n.geometry && !n.geometry.userData.shared && !Object.values(LEAF_GEO).includes(n.geometry) && n.geometry !== beanGeoCache && n.geometry !== cornGeoCache) n.geometry.dispose();
    });
  };
})();
