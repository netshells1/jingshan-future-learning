'use strict';

window.createWaterSandbox = function createWaterSandbox({ host, labels, tags, reducedMotion, redraw, onHover }) {
  const T = window.THREE;
  if (!T) return null;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.setClearColor('#d4d1e6', 1);
  host.append(renderer.domElement);

  const scene = new T.Scene();
  scene.background = new T.Color('#d4d1e6');
  scene.fog = new T.Fog(new T.Color('#cdc9e2').convertSRGBToLinear(), 60, 160);
  const camera = new T.PerspectiveCamera(30, 1, 0.2, 320);
  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  const dummy = new T.Object3D();
  const proj = new T.Vector3();
  const tmpV = new T.Vector3();
  const raycaster = new T.Raycaster();
  const pointerNDC = new T.Vector2();

  const W = 21.6;
  const D = 10;
  const X0 = -W / 2;
  const Z0 = -D / 2;
  const FRONT = D / 2;
  const SEA = 0;
  const BOTTOM = -2.05;
  const ux = u => X0 + u * W;
  const vz = v => Z0 + v * D;
  const UV = pts => pts.map(([u, v]) => [ux(u), vz(v)]);

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function smooth(a, b, x) {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function gauss(x, c, s) {
    const n = (x - c) / s;
    return Math.exp(-(n * n));
  }
  function smax(a, b, k) {
    const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
    return mix(a, b, h) + k * h * (1 - h);
  }

  // ---------------------------------------------------------------------------
  // Plan view (left → right): open sea → curved sandy coast → farmland plain →
  // forested foothills → a ridge running from the snowy back range down to the
  // front edge (anticline in the section) → raised inland basin with a salt lake.
  // ---------------------------------------------------------------------------
  function coastX(z) {
    return ux(0.37) + 0.26 * Math.sin(z * 0.6 + 0.9) + 0.1 * Math.cos(z * 1.5 + 0.3);
  }
  function landMask(x, z) {
    const c = coastX(z);
    return smooth(c - 0.3, c + 0.2, x);
  }
  function ridgeX(z) {
    return ux(0.69) + 0.16 * Math.sin(z * 0.8 + 0.6);
  }

  function makeLine(ctrl, samples) {
    const curve = new T.CatmullRomCurve3(ctrl.map(p => v3(p[0], 0, p[1])), false, 'centripetal');
    const pts = curve.getSpacedPoints(samples).map(p => ({ x: p.x, z: p.z }));
    const len = [0];
    for (let i = 1; i < pts.length; i += 1) {
      len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    }
    const total = len[len.length - 1];
    function near(x, z, reach = 2.3) {
      let best = Infinity;
      let bu = 0;
      let bx = pts[0].x;
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i];
        const b = pts[i + 1];
        if (x < Math.min(a.x, b.x) - reach || x > Math.max(a.x, b.x) + reach) continue;
        if (z < Math.min(a.z, b.z) - reach || z > Math.max(a.z, b.z) + reach) continue;
        const ex = b.x - a.x;
        const ez = b.z - a.z;
        const l2 = ex * ex + ez * ez || 1e-9;
        const t = clamp(((x - a.x) * ex + (z - a.z) * ez) / l2, 0, 1);
        const px = a.x + ex * t;
        const pz = a.z + ez * t;
        const d = Math.hypot(x - px, z - pz);
        if (d < best) {
          best = d;
          bu = (len[i] + t * (len[i + 1] - len[i])) / total;
          bx = px;
        }
      }
      return { d: best, u: bu, x: bx };
    }
    function at(u) {
      const target = clamp(u, 0, 1) * total;
      let lo = 0;
      let hi = len.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (len[m] < target) lo = m;
        else hi = m;
      }
      const seg = len[hi] - len[lo] || 1e-9;
      const t = (target - len[lo]) / seg;
      const a = pts[lo];
      const b = pts[hi];
      const tx = b.x - a.x;
      const tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), tx: tx / tl, tz: tz / tl };
    }
    return { pts, len, total, near, at };
  }

  const POND = { x: ux(0.598), z: vz(0.49), rx: 0.52, rz: 0.4, level: 0.72 };
  const LAKE = { x: ux(0.866), z: vz(0.52), rx: 1.2, rz: 1.05, level: 1.1 };
  const MARSH = { x: ux(0.392), z: vz(0.66), rx: 0.5, rz: 0.36 };
  // Main river: reservoir spillway → meanders across the plain → estuary
  const river = makeLine(UV([
    [0.58, 0.52], [0.566, 0.528], [0.55, 0.53], [0.534, 0.516], [0.516, 0.52], [0.498, 0.54], [0.478, 0.558],
    [0.458, 0.552], [0.438, 0.548], [0.418, 0.558], [0.398, 0.567], [0.378, 0.572], [0.35, 0.574]
  ]), 320);
  // Meltwater from the glacier valley and a stream off the ridge, both into the reservoir
  const streamA = makeLine(UV([[0.655, 0.23], [0.637, 0.33], [0.621, 0.405], [0.607, 0.462]]), 90);
  const streamB = makeLine(UV([[0.676, 0.7], [0.657, 0.63], [0.635, 0.57], [0.614, 0.527]]), 70);
  // Inland river off the ridge into the closed salt lake
  const inlandRiver = makeLine(UV([[0.724, 0.61], [0.748, 0.594], [0.772, 0.572], [0.795, 0.55], [0.816, 0.536]]), 70);
  const ROAD = makeLine(UV([[0.385, 0.37], [0.425, 0.33], [0.465, 0.365], [0.505, 0.395], [0.535, 0.445], [0.56, 0.475]]), 90);
  const ROAD2 = makeLine(UV([[0.425, 0.33], [0.437, 0.45], [0.45, 0.6], [0.47, 0.75], [0.492, 0.83], [0.5, 0.99]]), 90);
  const VILLAGES = [
    { x: ux(0.425), z: vz(0.3), rx: 0.6, rz: 0.42, n: 9 },
    { x: ux(0.506), z: vz(0.375), rx: 0.5, rz: 0.36, n: 7 },
    { x: ux(0.476), z: vz(0.77), rx: 0.52, rz: 0.38, n: 8 },
    { x: ux(0.545), z: vz(0.73), rx: 0.38, rz: 0.3, n: 5 }
  ];
  const PLOT = { x: ux(0.508), z: vz(0.885), w: 1.9, d: 0.95 };
  const CITY = { x: ux(0.44), z: vz(0.67), rx: 0.85, rz: 0.55 };

  function ellipseE(L, x, z) {
    return ((x - L.x) / L.rx) ** 2 + ((z - L.z) / L.rz) ** 2;
  }
  function inVillage(x, z, k = 1) {
    return VILLAGES.some(v => ellipseE(v, x, z) < k);
  }
  function bedAt(x) {
    return SEA - 0.05 + 0.3 * Math.pow(smooth(ux(0.36), ux(0.585), x), 1.5);
  }
  function widthAt(x) {
    return mix(0.07, 0.14, smooth(ux(0.58), ux(0.42), x)) + 0.12 * smooth(ux(0.4), ux(0.365), x);
  }
  function riverSurfaceAt(x) {
    return Math.max(bedAt(x) + 0.045, SEA + 0.012);
  }

  const PEAKS = [
    [0.70, 0.06, 6.1, 2.15], [0.588, 0.09, 4.5, 1.6], [0.508, 0.07, 3.4, 1.35], [0.802, 0.1, 4.7, 1.7],
    [0.905, 0.05, 5.3, 1.85], [0.975, 0.2, 3.9, 1.5], [0.648, 0.2, 3.5, 1.2], [0.752, 0.22, 3.2, 1.15],
    [0.45, 0.05, 2.5, 1.15], [0.68, 0.38, 2.9, 0.95]
  ].map(([u, v, h, r]) => ({ x: ux(u), z: vz(v), h: h * 0.84, r: r * 1.45 }));
  function ridgeH(z) {
    return 1.7 + 0.32 * gauss(z, 1.2, 1.7) + 1.5 * smooth(-0.5, -3.6, z);
  }
  function baseAlt(x, z) {
    const land = landMask(x, z);
    const c = coastX(z);
    const seaFloor = -0.42 - 0.3 * smooth(c - 0.6, c - 7, x) + 0.04 * Math.sin(x * 0.9) * Math.cos(z * 0.7);
    const rx = ridgeX(z);
    const dx = x - rx;
    const plain = 0.2 + 0.34 * smooth(c + 0.1, ux(0.6), x) + 0.05 * Math.sin(x * 1.3 + z * 0.8) * smooth(c + 0.4, c + 1.6, x);
    const foot = 0.45 * smooth(ux(0.545), ux(0.605), x) * (0.6 + 0.4 * Math.sin(x * 2.3 + 1.7 * Math.sin(z * 1.4)) * Math.cos(z * 1.9 - x * 0.7));
    const basin = 1.22 + 0.25 * smooth(1.5, -2.5, z) + 0.06 * Math.sin(x * 1.1 + z * 1.7)
      + 0.75 * smooth(ux(0.955), ux(1.02), x) * smooth(2.2, -1.5, z);
    const east = smooth(rx - 0.2, rx + 1.0, x);
    let y = mix(plain + foot * (1 - east), basin, east);
    const n = dx / (dx < 0 ? 1.35 : 0.8);
    let m = ridgeH(z) * (0.55 * Math.exp(-n * n) + 0.45 * Math.exp(-Math.abs(n) * 1.6));
    m += 2.2 * smooth(ux(0.4), ux(0.5), x) * Math.exp(-(((z - Z0 - 0.35) / 1.75) ** 2)) * (0.75 + 0.25 * Math.sin(x * 0.85 + 0.4));
    let pk = 0;
    for (const p of PEAKS) {
      const r = Math.hypot((x - p.x) * 0.92, z - p.z) / p.r;
      if (r < 1) pk = Math.max(pk, p.h * Math.pow(1 - r, 1.15) * (1 + 0.7 * r * (1 - r)));
    }
    m = smax(m, pk, 0.6);
    const nu = x * 0.8 + z * 0.6;
    const nv = z * 0.8 - x * 0.6;
    const ra = 1 - Math.abs(Math.sin(nu * 1.9 + 0.8 * Math.sin(nv * 1.3)));
    const rb = 1 - Math.abs(Math.sin(nv * 2.4 + 0.7 * Math.sin(nu * 1.6) + 1.1));
    m += smooth(0.6, 2.4, m) * (0.42 * (ra * ra * 0.55 + rb * rb * 0.45) - 0.14) * (1 + 0.5 * smooth(3, 5, m));
    const rough = Math.sin(x * 9.1 + 2.3 * Math.sin(z * 7.3)) * Math.sin(z * 8.3 - 1.9 * Math.cos(x * 6.1))
      + 0.5 * Math.sin(x * 15.7 - z * 13.1 + 1.7 * Math.sin(x * 5.3));
    m += smooth(1.0, 2.6, m) * 0.07 * rough;
    y += m;
    return mix(seaFloor, y, land);
  }

  // Stream beds only ever descend, and land exactly on the receiving water level
  function lineBed(line, endLevel, depth) {
    const n = 90;
    const arr = new Float32Array(n + 1);
    for (let i = 0; i <= n; i += 1) {
      const p = line.at(i / n);
      arr[i] = baseAlt(p.x, p.z) - depth;
    }
    for (let i = 1; i <= n; i += 1) arr[i] = Math.min(arr[i], arr[i - 1]);
    for (let i = 0; i <= n; i += 1) arr[i] = Math.max(endLevel, mix(arr[i], endLevel, smooth(0.7, 1, i / n)));
    const out = Float32Array.from(arr);
    for (let i = 1; i < n; i += 1) out[i] = (arr[i - 1] + arr[i] * 2 + arr[i + 1]) / 4;
    return u => {
      const f = clamp(u, 0, 1) * n;
      const i = Math.min(n - 1, Math.floor(f));
      return mix(out[i], out[i + 1], f - i);
    };
  }
  const bedA = lineBed(streamA, POND.level + 0.02, 0.09);
  const bedB = lineBed(streamB, POND.level + 0.02, 0.08);
  const bedIn = lineBed(inlandRiver, LAKE.level + 0.02, 0.08);
  const STREAMS = [
    { line: streamA, bed: bedA, w: 0.038 },
    { line: streamB, bed: bedB, w: 0.036 },
    { line: inlandRiver, bed: bedIn, w: 0.045 }
  ];

  function channelProfile(y, d, bed, w, k) {
    const bank = w + 0.12;
    let prof;
    if (d < w) prof = bed - 0.035;
    else if (d < bank) prof = bed - 0.035 + ((d - w) / (bank - w)) * 0.09;
    else prof = bed + 0.055 + (d - bank) * k;
    return Math.min(y, prof);
  }
  function basinCarve(y, L, x, z) {
    const e = ellipseE(L, x, z);
    if (e > 2.4) return y;
    const target = e < 1
      ? L.level - 0.05 - 0.14 * (1 - e)
      : mix(L.level + 0.03, y, smooth(1, 2.4, e));
    return Math.min(y, target);
  }

  function altitudeRaw(x, z) {
    let y = baseAlt(x, z);
    const r = river.near(x, z, 1.7);
    if (r.d < 1.6) y = mix(channelProfile(y, r.d, bedAt(r.x), widthAt(r.x), 0.32), y, smooth(0.9, 1.6, r.d));
    for (const s of STREAMS) {
      const q = s.line.near(x, z, 1.0);
      if (q.d < 0.9) y = mix(channelProfile(y, q.d, s.bed(q.u), s.w, 0.35), y, smooth(0.5, 0.9, q.d));
    }
    y = basinCarve(y, POND, x, z);
    y = basinCarve(y, LAKE, x, z);
    return y;
  }

  // Height lookup grid for runtime queries (rain floors, placement, occlusion)
  const HG_NX = 271;
  const HG_NZ = 126;
  const HG_DX = W / (HG_NX - 1);
  const HG_DZ = D / (HG_NZ - 1);
  const hgrid = new Float32Array(HG_NX * HG_NZ);
  const canopy = new Float32Array(HG_NX * HG_NZ).fill(-9);
  for (let j = 0; j < HG_NZ; j += 1) {
    for (let i = 0; i < HG_NX; i += 1) hgrid[j * HG_NX + i] = altitudeRaw(X0 + i * HG_DX, Z0 + j * HG_DZ);
  }
  function heightAt(x, z) {
    const fx = clamp((x - X0) / HG_DX, 0, HG_NX - 1.001);
    const fz = clamp((z - Z0) / HG_DZ, 0, HG_NZ - 1.001);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const tx = fx - i;
    const tz = fz - j;
    const a = hgrid[j * HG_NX + i];
    const b = hgrid[j * HG_NX + i + 1];
    const c = hgrid[(j + 1) * HG_NX + i];
    const d = hgrid[(j + 1) * HG_NX + i + 1];
    return mix(mix(a, b, tx), mix(c, d, tx), tz);
  }
  function surfaceTop(x, z) {
    const i = clamp(Math.round((x - X0) / HG_DX), 0, HG_NX - 1);
    const j = clamp(Math.round((z - Z0) / HG_DZ), 0, HG_NZ - 1);
    return Math.max(heightAt(x, z), canopy[j * HG_NX + i]);
  }
  function slopeAt(x, z) {
    return Math.hypot(heightAt(x + 0.2, z) - heightAt(x - 0.2, z), heightAt(x, z + 0.2) - heightAt(x, z - 0.2)) / 0.4;
  }

  // Shared 3D strata: every horizon is a function of plan position, so all four
  // cut faces show the same folded layers and meet at the corners.
  function blurH(x, z, r) {
    let s = 0;
    let n = 0;
    for (let a = -2; a <= 2; a += 1) {
      for (let b = -2; b <= 2; b += 1) {
        const w = 3 - Math.max(Math.abs(a), Math.abs(b));
        s += heightAt(x + a * r * 0.5, z + b * r * 0.5) * w;
        n += w;
      }
    }
    return s / n;
  }
  function soft(h) {
    return h < 1.5 ? h : 1.5 + 2.4 * Math.tanh((h - 1.5) / 2.4);
  }
  function strataAt(x, z, surfIn) {
    const surf = surfIn === undefined ? heightAt(x, z) : surfIn;
    const land = landMask(x, z);
    const c = coastX(z);
    const landS = smooth(c - 0.8, c + 0.8, x);
    const s1 = soft(blurH(x, z, 1.0));
    const s2 = soft(blurH(x, z, 2.4));
    const s3 = soft(blurH(x, z, 4.2));
    const f1 = 0.06 * Math.sin(x * 0.9 + z * 0.4 + 0.6);
    const f2 = 0.08 * Math.sin(x * 0.55 + z * 0.35 + 0.4) + 0.05 * Math.sin(x * 1.3 - z * 0.5);
    const soilT = land > 0.5 ? 0.075 + 0.02 * Math.sin(x * 1.7 + z) : 0.035;
    const soilB = surf - soilT;
    const vad = 0.05 + 0.18 * smooth(0.6, 2.2, s1) + 0.6 * Math.max(0, surf - s1 - 0.25);
    const wt = Math.max(SEA - 0.03, Math.min(soilB - 0.02, s1 - soilT - vad));
    const aqLand = wt - (0.44 - 0.1 * smooth(1.0, 2.4, s1));
    const aqB = mix(Math.min(surf - 0.42, aqLand), aqLand, landS);
    const imB = aqB - 0.17;
    const r1 = Math.min(imB - 0.1, -0.72 + 0.7 * s2 + f1);
    const r2 = Math.min(r1 - 0.08, -0.96 + 0.62 * s2 + f2);
    const r3 = Math.min(r2 - 0.08, -1.2 + 0.52 * s3 + f2);
    const r4 = Math.min(r3 - 0.08, -1.42 + 0.44 * s3 + f1);
    const r5 = Math.min(r4 - 0.05, -1.58 + 0.38 * s3);
    const r6 = Math.min(r5 - 0.08, -1.8 + 0.3 * s3 + f1);
    return { surf, land, wt, soilB, aqB, imB, r1, r2, r3, r4, r5, r6 };
  }

  // Front section lookups (groundwater paths and flow routes live on the front face)
  const SEC_N = 1200;
  const secSurf = new Float32Array(SEC_N + 1);
  const secWT = new Float32Array(SEC_N + 1);
  const secAqB = new Float32Array(SEC_N + 1);
  for (let i = 0; i <= SEC_N; i += 1) {
    const x = X0 + (W * i) / SEC_N;
    const st = strataAt(x, FRONT, altitudeRaw(x, FRONT));
    secSurf[i] = st.surf;
    secWT[i] = st.wt;
    secAqB[i] = st.aqB;
  }
  function secLookup(arr, x) {
    const f = clamp(((x - X0) / W) * SEC_N, 0, SEC_N - 0.001);
    const i = Math.floor(f);
    return mix(arr[i], arr[i + 1], f - i);
  }
  const sectionSurf = x => secLookup(secSurf, x);
  const waterTable = x => secLookup(secWT, x);
  const aquiferBottom = x => secLookup(secAqB, x);

  function roadDist(x, z) {
    return Math.min(ROAD.near(x, z, 0.4).d, ROAD2.near(x, z, 0.4).d);
  }
  function farmEdge(z) {
    return ux(0.562) + 0.18 * Math.sin(z * 1.1 + 0.5) + 0.1 * Math.cos(z * 2.3);
  }
  function farmAt(x, z) {
    if (x < coastX(z) + 0.55 || x > farmEdge(z) || z < vz(0.2) || z > FRONT - 0.12) return false;
    if (inVillage(x, z, 1.05) || ellipseE(MARSH, x, z) < 1.1) return false;
    const r = river.near(x, z, 0.6);
    if (r.d < widthAt(r.x) + 0.2) return false;
    if (roadDist(x, z) < 0.06) return false;
    return heightAt(x, z) < 1.0;
  }

  const mat = (color, extra = {}) => new T.MeshStandardMaterial({
    color: new T.Color(color).convertSRGBToLinear(), roughness: 0.9, metalness: 0.01, ...extra
  });
  const linear = hex => new T.Color(hex).convertSRGBToLinear();

  // Soft daylight from the front-left, cool fill from the back
  scene.add(new T.HemisphereLight('#f6f3ff', '#a49a8f', 0.72));
  const sun = new T.DirectionalLight('#fff4e4', 1.05);
  sun.position.set(-10, 16, 12);
  scene.add(sun);
  const fill = new T.DirectionalLight('#c8d0ee', 0.36);
  fill.position.set(12, 8, -8);
  scene.add(fill);
  scene.add(new T.AmbientLight('#e2e0f0', 0.22));

  // Sky dome: lavender overhead → pale lilac haze at the horizon → light floor
  const skyGeo = new T.SphereGeometry(150, 32, 20);
  const skyPos = skyGeo.attributes.position;
  const skyCol = [];
  const cTop = linear('#a29ecb');
  const cMid = linear('#b7b3d8');
  const cHz = linear('#cdc9e2');
  const cLow = linear('#dddbe8');
  for (let i = 0; i < skyPos.count; i += 1) {
    const ny = skyPos.getY(i) / 150;
    let c;
    if (ny > 0.25) c = cMid.clone().lerp(cTop, Math.min(1, (ny - 0.25) / 0.6));
    else if (ny > 0) c = cHz.clone().lerp(cMid, ny / 0.25);
    else c = cHz.clone().lerp(cLow, Math.min(1, -ny / 0.2));
    skyCol.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new T.Float32BufferAttribute(skyCol, 3));
  scene.add(new T.Mesh(skyGeo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })));

  // ---------------------------------------------------------------------------
  // Display table: board in a dark wooden tray with green leather inlay,
  // standing on a reddish wooden table with brass-shod legs
  // ---------------------------------------------------------------------------
  function woodTexture(w, h, base, line, planks) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i += 1) {
      const yy = (i / 90) * h;
      g.strokeStyle = i % 3 ? 'rgba(60,30,20,0.10)' : 'rgba(210,160,120,0.08)';
      g.lineWidth = 1 + (i % 3);
      g.beginPath();
      g.moveTo(0, yy);
      g.bezierCurveTo(w * 0.3, yy + 4 * Math.sin(i), w * 0.66, yy - 3, w, yy + 2 * Math.cos(i));
      g.stroke();
    }
    if (planks) {
      g.strokeStyle = line;
      g.lineWidth = 2;
      for (let k = 1; k < planks; k += 1) {
        g.beginPath();
        g.moveTo(0, (k / planks) * h);
        g.lineTo(w, (k / planks) * h);
        g.stroke();
      }
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }
  const RIM = 0.26;
  const BAND = 0.62;
  const BORDER = 1.1;
  const bandW = W + (RIM + BAND) * 2;
  const bandD = D + (RIM + BAND) * 2;
  function leatherTexture() {
    const cw = 2048;
    const ch = Math.round(cw * bandD / bandW);
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const g = c.getContext('2d');
    g.fillStyle = '#284c4a';
    g.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 5200; i += 1) {
      g.fillStyle = `rgba(${hash(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.02 + hash(i * 3.1) * 0.035})`;
      g.fillRect(hash(i * 1.7) * cw, hash(i * 2.9) * ch, 2, 2);
    }
    const px = cw / bandW;
    const inset = (BAND * 0.5) * px;
    g.strokeStyle = 'rgba(206,222,210,0.7)';
    g.lineWidth = 3;
    g.setLineDash([16, 12]);
    g.strokeRect(inset, inset, cw - inset * 2, ch - inset * 2);
    g.setLineDash([]);
    g.strokeStyle = 'rgba(10,22,22,0.55)';
    g.lineWidth = 6;
    g.strokeRect(3, 3, cw - 6, ch - 6);
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }
  const trayTop = BOTTOM;
  const rimWood = mat('#ffffff', { map: woodTexture(512, 128, '#3e2519', 'rgba(0,0,0,0)', 0), roughness: 0.55 });
  const rim = new T.Mesh(new T.BoxGeometry(W + RIM * 2, 0.5, D + RIM * 2), rimWood);
  rim.position.set(0, trayTop + 0.05 - 0.25, 0);
  scene.add(rim);
  const leather = mat('#ffffff', { map: leatherTexture(), roughness: 0.85 });
  const bandSide = mat('#1f3b3a', { roughness: 0.8 });
  const band = new T.Mesh(new T.BoxGeometry(bandW, 0.5, bandD), [bandSide, bandSide, leather, bandSide, bandSide, bandSide]);
  band.position.set(0, trayTop - 0.02 - 0.25, 0);
  scene.add(band);
  const brass = mat('#c8a25e', { roughness: 0.42, metalness: 0.55 });
  const tableTex = woodTexture(1024, 512, '#8a4a36', 'rgba(50,22,14,0.55)', 9);
  const tableMat = mat('#ffffff', { map: tableTex, roughness: 0.58 });
  const tableTopY = trayTop - 0.06;
  const TW = bandW + BORDER * 2;
  const TD = bandD + BORDER * 2;
  const table = new T.Mesh(new T.BoxGeometry(TW, 0.9, TD), tableMat);
  table.position.set(0, tableTopY - 0.45, 0);
  scene.add(table);
  const edge = new T.Mesh(new T.BoxGeometry(TW + 0.06, 0.05, TD + 0.06), mat('#5a2f22', { roughness: 0.5 }));
  edge.position.set(0, tableTopY - 0.02, 0);
  scene.add(edge);
  const apron = new T.Mesh(new T.BoxGeometry(TW - 0.6, 0.8, TD - 0.6), mat('#5c3324', { roughness: 0.6 }));
  apron.position.set(0, tableTopY - 1.3, 0);
  scene.add(apron);
  const legMat = mat('#4e2c20', { roughness: 0.55 });
  const legGeo = new T.CylinderGeometry(0.24, 0.16, 6.2, 10);
  const footGeo = new T.CylinderGeometry(0.18, 0.2, 0.3, 10);
  const LX = TW / 2 - 0.6;
  const LZ = TD / 2 - 0.6;
  for (const [lx, lz] of [[-LX, LZ], [LX, LZ], [-LX, -LZ], [LX, -LZ]]) {
    const leg = new T.Mesh(legGeo, legMat);
    leg.position.set(lx, tableTopY - 1.7 - 3.1, lz);
    scene.add(leg);
    const foot = new T.Mesh(footGeo, brass);
    foot.position.set(lx, tableTopY - 1.7 - 6.2 - 0.1, lz);
    scene.add(foot);
  }
  const floor = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshBasicMaterial({ color: linear('#e9e8ee'), fog: true }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = tableTopY - 8.0;
  scene.add(floor);

  // ---------------------------------------------------------------------------
  // Farmland texture: a patchwork of small square plots on the plain, plus roads
  // ---------------------------------------------------------------------------
  const FARM_BASE = '#b1a88f';
  function buildFarmTexture() {
    const PPU = 80;
    const CW = Math.round(W * PPU);
    const CH = Math.round(D * PPU);
    const c = document.createElement('canvas');
    c.width = CW;
    c.height = CH;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, CW, CH);
    const xa = ux(0.36);
    const xb = ux(0.6);
    const i0 = Math.floor((xa - X0) * PPU);
    const i1 = Math.ceil((xb - X0) * PPU);
    const img = g.getImageData(i0, 0, i1 - i0, CH);
    const data = img.data;
    // Texels are stored relative to FARM_BASE (the vertex colour under the plots), so plot edges
    // fade into the surrounding grass instead of leaving a white rim
    const base = linear(FARM_BASE);
    const tone = h => {
      const col = linear(h);
      col.setRGB(Math.min(1, col.r / base.r), Math.min(1, col.g / base.g), Math.min(1, col.b / base.b)).convertLinearToSRGB();
      return [col.r * 255, col.g * 255, col.b * 255];
    };
    const css = h => `rgb(${tone(h).map(Math.round).join(',')})`;
    const palette = ['#7f905b', '#899664', '#768a56', '#929a6a', '#9c976f', '#83935f', '#8f8f69', '#7a8d59', '#8b9867', '#a09a73'].map(tone);
    const border = tone('#a29d74');
    const GS = 0.28;
    const ang = 0.08;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    for (let py = 0; py < CH; py += 1) {
      const wz = Z0 + (py + 0.5) / PPU;
      for (let px = 0; px < i1 - i0; px += 1) {
        const wx = X0 + (i0 + px + 0.5) / PPU;
        if (!farmAt(wx, wz)) continue;
        const o = (py * (i1 - i0) + px) * 4;
        const gx = (wx * ca + wz * sa) / GS;
        const gz = (wz * ca - wx * sa) / GS;
        const row = Math.floor(gz);
        const merge = hash(row * 7.7) < 0.35 ? 2 : 1;
        const col = Math.floor(gx / merge + hash(row * 3.1) * 0.6);
        const fx = gx / merge + hash(row * 3.1) * 0.6 - col;
        const fz = gz - row;
        const id = col * 131 + row * 17;
        const edge = Math.min(fx * merge, (1 - fx) * merge, fz, 1 - fz) * GS;
        let pal = palette[Math.floor(hash(id * 1.3) * palette.length)];
        if (edge < 0.012) pal = border;
        let k = 0.96 + 0.07 * hash(id * 5.3);
        if (edge >= 0.012 && hash(id * 3.7) > 0.55) k *= Math.sin((gx * GS * Math.PI * 2) / 0.07) > 0.4 ? 0.93 : 1;
        data[o] = pal[0] * k;
        data[o + 1] = pal[1] * k;
        data[o + 2] = pal[2] * k;
      }
    }
    g.putImageData(img, i0, 0);
    const tx = x => (x - X0) * PPU;
    const tz = z => (z - Z0) * PPU;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const L of [ROAD, ROAD2]) {
      g.strokeStyle = css('#b1a88f');
      g.lineWidth = 0.1 * PPU;
      g.beginPath();
      L.pts.forEach((p, i) => (i ? g.lineTo(tx(p.x), tz(p.z)) : g.moveTo(tx(p.x), tz(p.z))));
      g.stroke();
      g.strokeStyle = 'rgba(150,136,112,0.4)';
      g.lineWidth = 0.015 * PPU;
      g.stroke();
    }
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  // ---------------------------------------------------------------------------
  // Terrain mesh: faceted low-poly lighting over smoothly blended land colours
  // ---------------------------------------------------------------------------
  const NX = 300;
  const NZ = 140;
  const landGeo = new T.PlaneGeometry(W, D, NX, NZ);
  landGeo.rotateX(-Math.PI / 2);
  const lp = landGeo.attributes.position;
  const baseColors = new Float32Array(lp.count * 3);
  const snowBias = new Float32Array(lp.count);

  const C = {
    beach: linear('#b8a98c'), beachWet: linear('#a89c84'), seabed: linear('#a69c82'),
    grass: linear('#86955b'), grassB: linear('#929a62'), forest: linear('#6f8056'), forestB: linear('#7a895c'),
    meadow: linear('#8d9564'), rockA: linear('#8f7b7f'), rockB: linear('#9d888b'), rockC: linear('#79676a'),
    rockTan: linear('#9a8774'), alpine: linear('#838d5e'), dry: linear('#ab9a88'), dryB: linear('#9f8f7a'),
    salt: linear('#9b9591'), saltWet: linear('#8f9a98'), bank: linear('#968e74'), channel: linear('#5c8a98'),
    marsh: linear('#6d8670'), farm: linear(FARM_BASE)
  };
  const vegNoise = (x, z) => clamp(0.5 + 0.28 * Math.sin(x * 1.9 + z * 1.2 + 1.3 * Math.sin(z * 2.1 - x * 0.6))
    + 0.22 * Math.sin(x * 4.3 - z * 3.7 + 0.8 * Math.cos(x * 2.6)), 0, 1);
  function plotVertex(x, z, y) {
    if (y > 1.1 || x < coastX(z) + 0.4 || x > farmEdge(z) + 0.1) return false;
    return farmAt(x, z) || roadDist(x, z) < 0.06;
  }
  const tmpB = new T.Color();

  for (let i = 0; i < lp.count; i += 1) {
    let x = lp.getX(i);
    let z = lp.getZ(i);
    const col = i % (NX + 1);
    const row = Math.floor(i / (NX + 1));
    if (col > 0 && col < NX && row > 0 && row < NZ) {
      x += (hash(i * 0.913 + 4.1) - 0.5) * 0.4 * (W / NX);
      z += (hash(i * 1.377 + 8.3) - 0.5) * 0.4 * (D / NZ);
      lp.setX(i, x);
      lp.setZ(i, z);
    }
    lp.setY(i, altitudeRaw(x, z));
  }
  const tmpCol = new T.Color();
  for (let i = 0; i < lp.count; i += 1) {
    const x = lp.getX(i);
    const z = lp.getZ(i);
    const y = lp.getY(i);
    const hx = heightAt(x + 0.25, z) - heightAt(x - 0.25, z);
    const hz = heightAt(x, z + 0.25) - heightAt(x, z - 0.25);
    const slope = Math.hypot(hx, hz) / 0.5;
    const curv = (heightAt(x + 0.3, z) + heightAt(x - 0.3, z) + heightAt(x, z + 0.3) + heightAt(x, z - 0.3)) / 4 - y;
    snowBias[i] = clamp(0.45 * Math.max(0, slope - 1.1) - 2.4 * curv + 0.22 * Math.sin(x * 2.1 + z * 1.3)
      + 0.16 * Math.sin(x * 8.7 + 2.6 * Math.sin(z * 3.9)), -0.6, 0.8);

    const land = landMask(x, z);
    const c = coastX(z);
    const r = river.near(x, z, 0.8);
    const rw = widthAt(r.x);
    let streamD = 9;
    for (const s of STREAMS) streamD = Math.min(streamD, s.line.near(x, z, 0.3).d - s.w);
    const eL = ellipseE(LAKE, x, z);
    const eP = ellipseE(POND, x, z);
    const rx = ridgeX(z);
    const rockN = 0.5 + 0.5 * Math.sin(x * 2.3 + z * 1.7 + 1.2 * Math.cos(z * 2.9 - x * 0.8));
    const n1 = vegNoise(x, z);
    const n2 = vegNoise(z * 1.3 + 4.1, x * 1.1 - 2.7);
    // Every zone is a weighted layer so neighbouring land covers blend instead of switching per face
    tmpCol.copy(C.grass).lerp(C.grassB, n1);
    tmpB.copy(C.forest).lerp(C.forestB, n2);
    tmpB.lerp(C.rockTan, 0.3 * smooth(1.2, 1.55, y) * smooth(0.5, 0.9, slope));
    tmpCol.lerp(tmpB, Math.max(smooth(ux(0.53), ux(0.57), x), smooth(0.8, 1.15, y)));
    const wet = clamp(smooth(4.6, 2.4, eL) + smooth(-0.5, 1.5, z) * 0.55, 0, 1);
    tmpB.copy(C.dry).lerp(C.dryB, n2).lerp(C.meadow, clamp(wet * 0.5 + 0.5 * smooth(0.55, 0.85, n1), 0, 1));
    tmpB.lerp(C.rockTan, smooth(1.45, 2.1, y) * 0.5);
    tmpCol.lerp(tmpB, smooth(rx + 0.2, rx + 1.0, x));
    tmpCol.lerp(C.marsh, (1 - smooth(0.7, 1.2, ellipseE(MARSH, x, z))) * 0.75);
    tmpCol.lerp(C.bank, 0.5 * Math.max(1 - smooth(rw + 0.02, rw + 0.24, r.d), 1 - smooth(0, 0.15, streamD)));
    const rockW = clamp(smooth(1.25, 1.85, y) * smooth(0.3, 0.7, slope) + smooth(1.9, 2.7, y), 0, 1);
    if (rockW > 0) {
      tmpB.copy(C.rockA).lerp(C.rockB, smooth(0.3, 0.8, rockN));
      tmpB.lerp(C.rockC, clamp(curv * 3.5, 0, 0.5));
      tmpB.lerp(C.rockC, 0.3 * smooth(0.55, 0.95, 0.5 + 0.5 * Math.sin(x * 6.3 + 2.2 * Math.sin(z * 5.1) + y * 1.7)));
      tmpB.lerp(C.rockB, 0.25 * smooth(0.6, 1.0, 0.5 + 0.5 * Math.sin(z * 7.9 - 1.8 * Math.cos(x * 4.4))));
      tmpB.lerp(C.rockTan, 0.5 * smooth(0.55, 0.9, 0.5 + 0.5 * Math.sin(x * 1.1 - z * 1.9 + 2.0 * Math.sin(z * 0.7))) * smooth(3.6, 2.0, y));
      tmpB.lerp(C.alpine, 0.6 * smooth(0.75, 0.3, slope) * smooth(3.0, 2.0, y));
      tmpB.multiplyScalar(0.95 + 0.07 * Math.sin(y * 7.5 + 1.6 * Math.sin(x * 1.3 + z * 0.9)) - clamp(curv * 1.6, -0.05, 0.1));
      tmpCol.lerp(tmpB, rockW);
    }
    const la = Math.atan2(z - LAKE.z, x - LAKE.x);
    const eS = eL * (1 + 0.14 * Math.sin(5 * la + 0.7) + 0.08 * Math.sin(9 * la + 2.3) + 0.05 * Math.sin(x * 9.3 + z * 7.1));
    tmpB.copy(C.salt).lerp(C.dry, smooth(1.2, 1.6, eS) * 0.5);
    tmpCol.lerp(tmpB, 1 - smooth(1.4, 1.65, eS));
    tmpCol.lerp(C.saltWet, 1 - smooth(0.85, 1.15, eL));
    tmpB.copy(C.beach).lerp(C.beachWet, 1 - smooth(0.35, 0.95, land));
    tmpCol.lerp(tmpB, (1 - smooth(c + 0.3, c + 0.7, x)) * (1 - smooth(0.4, 0.62, y)));
    tmpCol.lerp(C.seabed, 1 - smooth(0.25, 0.45, land));
    if ((r.d < rw + 0.03 && x < ux(0.585)) || streamD < 0.02 || eP < 1.02) tmpCol.copy(C.channel);
    if (plotVertex(x, z, y)) tmpCol.copy(C.farm);
    tmpCol.multiplyScalar(0.97 + 0.04 * hash(i * 2.71));
    baseColors[i * 3] = tmpCol.r;
    baseColors[i * 3 + 1] = tmpCol.g;
    baseColors[i * 3 + 2] = tmpCol.b;
  }
  landGeo.setAttribute('color', new T.Float32BufferAttribute(Array.from(baseColors), 3));
  landGeo.computeVertexNormals();
  const landMat = new T.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.94, metalness: 0.0, map: buildFarmTexture()
  });
  const landMesh = new T.Mesh(landGeo, landMat);
  landMesh.userData.pickType = 'land';
  scene.add(landMesh);

  // ---------------------------------------------------------------------------
  // Ocean: turquoise shallows → deep blue offshore, with pale foam patches
  // ---------------------------------------------------------------------------
  const OCEAN_X1 = ux(0.44);
  function buildOceanTexture() {
    const CW = 1024;
    const CH = 512;
    const c = document.createElement('canvas');
    c.width = CW;
    c.height = CH;
    const g = c.getContext('2d');
    const img = g.createImageData(CW, CH);
    const deep = new T.Color('#44749a');
    const mid = new T.Color('#5d91aa');
    const shallow = new T.Color('#7aabae');
    const col = new T.Color();
    for (let py = 0; py < CH; py += 1) {
      const z = Z0 + ((py + 0.5) / CH) * D;
      const cx = coastX(z);
      for (let px = 0; px < CW; px += 1) {
        const x = X0 + ((px + 0.5) / CW) * (OCEAN_X1 - X0);
        const dc = cx - x;
        col.copy(shallow).lerp(mid, smooth(0.2, 2.6, dc)).lerp(deep, smooth(2.8, 7.5, dc));
        const o = (py * CW + px) * 4;
        img.data[o] = col.r * 255;
        img.data[o + 1] = col.g * 255;
        img.data[o + 2] = col.b * 255;
        img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const sx = CW / (OCEAN_X1 - X0);
    const sz = CH / D;
    for (let k = 0; k < 95; k += 1) {
      const x = X0 + 0.2 + hash(k * 3.7) * (OCEAN_X1 - X0 - 0.4);
      const z = Z0 + 0.15 + hash(k * 5.3) * (D - 0.3);
      if (x > coastX(z) - 0.25) continue;
      const rx = 0.14 + hash(k * 1.9) * 0.42;
      const rz = rx * (0.32 + hash(k * 2.7) * 0.4);
      const n = 7 + Math.floor(hash(k) * 5);
      g.fillStyle = `rgba(176,198,208,${0.3 + hash(k * 8.1) * 0.25})`;
      g.beginPath();
      for (let j = 0; j < n; j += 1) {
        const a = (j / n) * Math.PI * 2;
        const rr = 0.65 + 0.5 * hash(k * 13 + j);
        const px = (x + Math.cos(a) * rx * rr - X0) * sx;
        const pz = (z + Math.sin(a) * rz * rr - Z0) * sz;
        if (j) g.lineTo(px, pz);
        else g.moveTo(px, pz);
      }
      g.closePath();
      g.fill();
    }
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }
  const oceanGeo = new T.PlaneGeometry(OCEAN_X1 - X0, D, 1, 1);
  oceanGeo.rotateX(-Math.PI / 2);
  oceanGeo.translate((X0 + OCEAN_X1) / 2, SEA, 0);
  const ocean = new T.Mesh(oceanGeo, new T.MeshPhongMaterial({
    map: buildOceanTexture(), shininess: 26, specular: 0x2a3440
  }));
  ocean.userData.pickType = 'ocean';
  scene.add(ocean);

  // Small boats
  const boats = [];
  const boatPickables = [];
  [
    { x: ux(0.12), z: vz(0.28), rot: 0.42, hull: '#d4553f', sail: '#f7f3ea', scale: 1.0 },
    { x: ux(0.22), z: vz(0.62), rot: -0.35, hull: '#f2efe8', sail: '#f2ece1', scale: 0.85 },
    { x: ux(0.28), z: vz(0.2), rot: 0.78, hull: '#c9483a', sail: '#f8f6f0', scale: 0.8 },
    { x: ux(0.08), z: vz(0.8), rot: -0.62, hull: '#d6603f', sail: '#efe9dc', scale: 0.9 },
    { x: ux(0.3), z: vz(0.82), rot: 0.2, hull: '#5b78a8', sail: '#f5f1e8', scale: 0.75 }
  ].forEach((cfg, idx) => {
    const g = new T.Group();
    const hull = new T.Mesh(new T.CylinderGeometry(0.1, 0.07, 0.4, 5), mat(cfg.hull, { flatShading: true }));
    hull.rotation.z = Math.PI / 2;
    hull.scale.set(0.65, 1, 1.05);
    hull.position.y = 0.03;
    const mast = new T.Mesh(new T.CylinderGeometry(0.01, 0.012, 0.36, 5), mat('#6b5342', { flatShading: true }));
    mast.position.set(0.01, 0.21, 0);
    const sailGeo = new T.BufferGeometry();
    sailGeo.setAttribute('position', new T.Float32BufferAttribute([0.02, 0.38, 0, 0.02, 0.09, 0, 0.19, 0.11, 0], 3));
    sailGeo.computeVertexNormals();
    const sail = new T.Mesh(sailGeo, mat(cfg.sail, { side: T.DoubleSide, flatShading: true, roughness: 0.85 }));
    [hull, mast, sail].forEach(m => {
      m.userData.pickType = 'ocean';
      boatPickables.push(m);
      g.add(m);
    });
    g.position.set(cfg.x, SEA + 0.02, cfg.z);
    g.rotation.y = cfg.rot;
    g.scale.setScalar(cfg.scale);
    g.userData.base = cfg;
    g.userData.phase = idx * 1.7;
    scene.add(g);
    boats.push(g);
  });

  // ---------------------------------------------------------------------------
  // Lakes: closed salt lake in the basin; reservoir at the foot of the ridge
  // ---------------------------------------------------------------------------
  function makeLake(L, deep, shallow, pickType) {
    const geo = new T.CircleGeometry(1, 64, 0, Math.PI * 2);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = [];
    const cd = new T.Color(deep);
    const cs = new T.Color(shallow);
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const k = 1.02 + 0.06 * Math.sin(3 * ang) + 0.04 * Math.cos(5 * ang + 1.0) + 0.03 * Math.sin(8 * ang + 2.1) + 0.015 * Math.cos(13 * ang);
      pos.setXYZ(i, x * k * L.rx, 0, z * k * L.rz);
      const c = cd.clone().lerp(cs, smooth(0.2, 1.0, r)).convertSRGBToLinear();
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    geo.translate(L.x, L.level, L.z);
    const mesh = new T.Mesh(geo, new T.MeshPhongMaterial({
      vertexColors: true, shininess: 40, specular: 0x26343a, transparent: true, opacity: 0.94,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2
    }));
    mesh.userData.pickType = pickType;
    return mesh;
  }
  const lake = makeLake(LAKE, '#5e929c', '#8fb2b0', 'lake');
  scene.add(lake);
  const pond = makeLake(POND, '#4f8798', '#7ea8ad', 'reservoir');
  scene.add(pond);

  // ---------------------------------------------------------------------------
  // River ribbons
  // ---------------------------------------------------------------------------
  const U_MOUTH = (() => {
    for (let k = 0; k <= 400; k += 1) {
      const p = river.at(k / 400);
      if (p.x < coastX(p.z)) return k / 400;
    }
    return 0.92;
  })();
  const U_END = Math.min(0.995, U_MOUTH + 0.06);
  function riverPoint(u, lane = 0) {
    const p = river.at(u);
    const w = widthAt(p.x);
    const x = p.x - p.tz * lane * w;
    const z = p.z + p.tx * lane * w;
    return { x, y: riverSurfaceAt(p.x), z, w };
  }
  function buildRibbon(sampleFn, steps, colorFn) {
    const pos = [];
    const col = [];
    const idx = [];
    const lanes = [-1, -0.5, 0, 0.5, 1];
    for (let s = 0; s <= steps; s += 1) {
      const u = s / steps;
      const p = sampleFn(u);
      lanes.forEach(l => {
        pos.push(p.x + p.nx * l * p.w, p.y, p.z + p.nz * l * p.w);
        const c = colorFn(u, Math.abs(l)).clone().convertSRGBToLinear();
        col.push(c.r, c.g, c.b);
      });
    }
    for (let s = 0; s < steps; s += 1) {
      for (let l = 0; l < 4; l += 1) {
        const a = s * 5 + l;
        const b = a + 1;
        const c = a + 5;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  const waterMat = new T.MeshPhongMaterial({
    vertexColors: true, shininess: 60, specular: 0xd9f2fa, transparent: true, opacity: 0.96, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4
  });
  const cRiverEdge = new T.Color('#88b0bc');
  const cRiverDeep = new T.Color('#4a7ea6');
  const cSeaShallow = new T.Color('#7aa9ad');
  const riverMesh = new T.Mesh(buildRibbon(u => {
    const p = river.at(u * U_END);
    return { x: p.x, y: riverSurfaceAt(p.x), z: p.z, nx: -p.tz, nz: p.tx, w: widthAt(p.x) + 0.02 };
  }, 300, (u, edge) => cRiverDeep.clone().lerp(cRiverEdge, smooth(0.2, 1, edge) * 0.85).lerp(cSeaShallow, smooth(U_MOUTH - 0.08, U_END, u * U_END))), waterMat);
  riverMesh.userData.pickType = 'river';
  scene.add(riverMesh);
  const streamMat = new T.MeshLambertMaterial({
    vertexColors: true, transparent: true, opacity: 0.92, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4
  });
  const streamMeshes = STREAMS.map(s => {
    const m = new T.Mesh(buildRibbon(u => {
      const p = s.line.at(u);
      return { x: p.x, y: s.bed(u) + 0.03, z: p.z, nx: -p.tz, nz: p.tx, w: s.w + 0.01 };
    }, 90, (u, edge) => cRiverDeep.clone().lerp(cRiverEdge, 0.15 + 0.4 * edge)), streamMat);
    m.userData.pickType = 'river';
    scene.add(m);
    return m;
  });

  // Spillway waterfall below the reservoir dam
  const damU = river.near(POND.x - POND.rx, POND.z, 1).u;
  const damPt = river.at(damU);
  const dam = new T.Mesh(new T.BoxGeometry(0.12, 0.3, 0.5), mat('#d8d6d0', { flatShading: true }));
  dam.position.set(damPt.x, POND.level - 0.08, damPt.z);
  dam.rotation.y = -Math.atan2(damPt.tz, damPt.tx);
  dam.userData.pickType = 'reservoir';
  scene.add(dam);
  const fallTop = POND.level;
  const fallBot = riverSurfaceAt(damPt.x - 0.2);
  const fallGeo = new T.PlaneGeometry(0.26, Math.max(0.05, fallTop - fallBot), 1, 4);
  const fall = new T.Mesh(fallGeo, new T.MeshBasicMaterial({ color: linear('#cfe0e6'), transparent: true, opacity: 0.85, side: T.DoubleSide }));
  fall.position.set(damPt.x - damPt.tx * 0.1, (fallTop + fallBot) / 2, damPt.z - damPt.tz * 0.1);
  fall.rotation.y = -Math.atan2(damPt.tz, damPt.tx) + Math.PI / 2;
  scene.add(fall);

  // ---------------------------------------------------------------------------
  // Four cut faces sharing one set of folded brick-textured strata
  // ---------------------------------------------------------------------------
  const strataVS = `
    attribute float aS; attribute vec4 aH0; attribute vec4 aH1; attribute vec4 aH2; attribute vec2 aM;
    varying float vS; varying float vY; varying vec4 vH0; varying vec4 vH1; varying vec4 vH2; varying vec2 vM;
    void main() {
      vS = aS; vY = position.y; vH0 = aH0; vH1 = aH1; vH2 = aH2; vM = aM;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;
  const strataFS = `
    uniform float uGlow; uniform float uBottom;
    varying float vS; varying float vY; varying vec4 vH0; varying vec4 vH1; varying vec4 vH2; varying vec2 vM;
    float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float seam(float y, float h, float w) { return 1.0 - smoothstep(0.0, w, abs(y - h)); }
    vec3 bricks(float s, float y, float top, float bot, float rowH, float len, vec3 a, vec3 b, float seed, float px) {
      float th = max(top - bot, 1e-3);
      float rows = max(1.0, floor(th / rowH + 0.5));
      float rh = th / rows;
      float t = clamp((y - bot) / th, 0.0, 0.9999) * rows;
      float row = floor(t);
      float fr = t - row;
      float bl = len * (0.8 + 0.4 * h21(vec2(row * 1.3, seed + 3.0)));
      float off = mod(row, 2.0) * 0.5 + (h21(vec2(row, seed)) - 0.5) * 0.3;
      float bx = s / bl + off;
      float bi = floor(bx);
      float fb = bx - bi;
      vec3 c = mix(a, b, h21(vec2(bi, row + seed * 7.0)));
      c *= 0.93 + 0.12 * h21(vec2(bi * 2.1 + 5.0, row * 1.7 + seed));
      float dy = min(fr, 1.0 - fr) * rh;
      float dx = min(fb, 1.0 - fb) * bl;
      float w = max(px * 0.75, 0.004);
      float fade = 1.0 - smoothstep(rh * 0.16, rh * 0.42, px);
      float m = (1.0 - smoothstep(w * 0.4, w * 1.25, min(dy, dx))) * fade;
      return mix(c, mix(c, vec3(0.98, 0.96, 0.93), 0.5), m * 0.88);
    }
    void main() {
      float y = vY; float s = vS;
      float surf = vH0.x; float soilB = vH0.y; float wt = vH0.z; float aqB = vH0.w;
      float imB = vH1.x; float r1 = vH1.y; float r2 = vH1.z; float r3 = vH1.w;
      float r4 = vH2.x; float r5 = vH2.y; float r6 = vH2.z;
      bool sea = vM.x < 0.5;
      float px = max(fwidth(y), 0.0008);
      vec3 col;
      if (y > soilB) {
        col = sea ? vec3(0.82, 0.76, 0.62) : vec3(0.45, 0.31, 0.21);
        col *= 0.92 + 0.1 * h21(floor(vec2(s, y) * 160.0));
      } else if (sea && y > aqB) {
        col = bricks(s, y, soilB, aqB, 0.036, 0.075, vec3(0.92, 0.87, 0.73), vec3(0.85, 0.78, 0.63), 1.0, px);
      } else if (!sea && y > wt) {
        col = bricks(s, y, soilB, wt, 0.055, 0.14, vec3(0.74, 0.58, 0.44), vec3(0.66, 0.51, 0.39), 2.0, px);
      } else if (!sea && y > aqB) {
        col = bricks(s, y, wt, aqB, 0.06, 0.13, vec3(0.49, 0.58, 0.85), vec3(0.58, 0.67, 0.90), 3.0, px);
        col = mix(col, vec3(0.45, 0.80, 0.99), uGlow * 0.45);
      } else if (y > imB) {
        col = bricks(s, y, aqB, imB, 0.055, 0.2, vec3(0.63, 0.53, 0.63), vec3(0.57, 0.48, 0.57), 4.0, px);
      } else if (y > r1) {
        col = bricks(s, y, imB, r1, 0.075, 0.22, vec3(0.94, 0.87, 0.74), vec3(0.89, 0.80, 0.66), 5.0, px);
      } else if (y > r2) {
        col = bricks(s, y, r1, r2, 0.08, 0.24, vec3(0.87, 0.68, 0.52), vec3(0.81, 0.61, 0.46), 6.0, px);
      } else if (y > r3) {
        col = bricks(s, y, r2, r3, 0.075, 0.22, vec3(0.93, 0.80, 0.72), vec3(0.87, 0.73, 0.64), 7.0, px);
      } else if (y > r4) {
        col = bricks(s, y, r3, r4, 0.085, 0.26, vec3(0.83, 0.57, 0.45), vec3(0.77, 0.50, 0.40), 8.0, px);
      } else if (y > r5) {
        col = bricks(s, y, r4, r5, 0.06, 0.2, vec3(0.74, 0.64, 0.71), vec3(0.67, 0.58, 0.65), 9.0, px);
      } else if (y > r6) {
        col = bricks(s, y, r5, r6, 0.08, 0.24, vec3(0.93, 0.84, 0.71), vec3(0.87, 0.77, 0.63), 10.0, px);
      } else {
        col = bricks(s, y, r6, uBottom - 0.05, 0.09, 0.28, vec3(0.80, 0.56, 0.45), vec3(0.73, 0.50, 0.40), 11.0, px);
      }
      float sm = seam(y, aqB, px * 1.6) + seam(y, imB, px * 1.6) + seam(y, r1, px * 1.4) + seam(y, r2, px * 1.4)
        + seam(y, r3, px * 1.4) + seam(y, r4, px * 1.4) + seam(y, r5, px * 1.4) + seam(y, r6, px * 1.4);
      col *= 1.0 - min(sm * 0.22, 0.35);
      col = mix(col, vec3(0.30, 0.20, 0.14), seam(y, surf, px * 2.4) * (sea ? 0.25 : 0.75));
      if (!sea && wt < soilB - 0.005) {
        float dash = step(0.42, fract(s * 4.5));
        col = mix(col, vec3(0.97, 0.99, 1.0), seam(y, wt, px * 1.6) * dash * 0.95);
      }
      gl_FragColor = vec4(col * vM.y, 1.0);
    }`;
  const seaColVS = `
    attribute float aS; attribute float aSurf; attribute float aShade;
    varying float vS; varying float vY; varying float vSurf; varying float vShade;
    void main() {
      vS = aS; vY = position.y; vSurf = aSurf; vShade = aShade;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;
  const seaColFS = `
    uniform float uSea;
    varying float vS; varying float vY; varying float vSurf; varying float vShade;
    void main() {
      float d = uSea - vY;
      float k = smoothstep(0.0, 0.9, d);
      vec3 col = mix(vec3(0.70, 0.88, 0.90), vec3(0.48, 0.72, 0.84), k);
      float px = max(fwidth(vY), 0.0012);
      float top = 1.0 - smoothstep(px * 0.8, px * 2.6, d);
      col = mix(col, vec3(0.95, 0.99, 1.0), top * 0.85);
      col *= 0.97 + 0.04 * sin(vS * 6.0 + vY * 3.0);
      gl_FragColor = vec4(col * vShade, mix(0.55, 0.78, k) + top * 0.2);
    }`;

  const CUT_FACES = [
    { id: 'front', n: [0, 0, 1], count: NX, at: t => [X0 + t * W, FRONT], s0: 0, len: W, shade: 1.0 },
    { id: 'right', n: [1, 0, 0], count: NZ, at: t => [W / 2, FRONT - t * D], s0: W, len: D, shade: 0.86 },
    { id: 'back', n: [0, 0, -1], count: NX, at: t => [W / 2 - t * W, Z0], s0: W + D, len: W, shade: 0.8 },
    { id: 'left', n: [-1, 0, 0], count: NZ, at: t => [X0, Z0 + t * D], s0: 2 * W + D, len: D, shade: 0.92 }
  ];
  const strataMat = new T.ShaderMaterial({
    uniforms: { uGlow: { value: 0 }, uBottom: { value: BOTTOM } },
    vertexShader: strataVS,
    fragmentShader: strataFS,
    side: T.DoubleSide,
    extensions: { derivatives: true }
  });
  const seaColMat = new T.ShaderMaterial({
    uniforms: { uSea: { value: SEA } },
    vertexShader: seaColVS,
    fragmentShader: seaColFS,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    extensions: { derivatives: true }
  });
  function buildCutFaces() {
    const pos = [];
    const aS = [];
    const h0 = [];
    const h1 = [];
    const h2 = [];
    const am = [];
    const idx = [];
    const wpos = [];
    const wS = [];
    const wSurf = [];
    const wShade = [];
    const widx = [];
    let base = 0;
    CUT_FACES.forEach(f => {
      const [cx, cz] = f.at(0.5);
      f.center = v3(cx, -0.6, cz);
      const ox = f.n[0] * 0.003;
      const oz = f.n[2] * 0.003;
      for (let i = 0; i <= f.count; i += 1) {
        const t = i / f.count;
        const [x, z] = f.at(t);
        const st = strataAt(x, z, altitudeRaw(x, z));
        const s = f.s0 + t * f.len;
        [BOTTOM, st.surf].forEach(y => {
          pos.push(x + ox, y, z + oz);
          aS.push(s);
          h0.push(st.surf, st.soilB, st.wt, st.aqB);
          h1.push(st.imB, st.r1, st.r2, st.r3);
          h2.push(st.r4, st.r5, st.r6, 0);
          am.push(st.land, f.shade);
        });
        [Math.min(st.surf, SEA), SEA].forEach(y => {
          wpos.push(x + ox * 2, y, z + oz * 2);
          wS.push(s);
          wSurf.push(st.surf);
          wShade.push(f.shade);
        });
        if (i < f.count) {
          const a = base + i * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          widx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      base += (f.count + 1) * 2;
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aS', new T.Float32BufferAttribute(aS, 1));
    geo.setAttribute('aH0', new T.Float32BufferAttribute(h0, 4));
    geo.setAttribute('aH1', new T.Float32BufferAttribute(h1, 4));
    geo.setAttribute('aH2', new T.Float32BufferAttribute(h2, 4));
    geo.setAttribute('aM', new T.Float32BufferAttribute(am, 2));
    geo.setIndex(idx);
    const mesh = new T.Mesh(geo, strataMat);
    mesh.userData.pickType = 'cutaway';
    const wgeo = new T.BufferGeometry();
    wgeo.setAttribute('position', new T.Float32BufferAttribute(wpos, 3));
    wgeo.setAttribute('aS', new T.Float32BufferAttribute(wS, 1));
    wgeo.setAttribute('aSurf', new T.Float32BufferAttribute(wSurf, 1));
    wgeo.setAttribute('aShade', new T.Float32BufferAttribute(wShade, 1));
    wgeo.setIndex(widx);
    const water = new T.Mesh(wgeo, seaColMat);
    water.renderOrder = 3;
    water.userData.pickType = 'ocean';
    return { mesh, water };
  }
  const cut = buildCutFaces();
  const cutawayMesh = cut.mesh;
  const seaColumn = cut.water;
  scene.add(cutawayMesh, seaColumn);
  const baseBoard = new T.Mesh(new T.BoxGeometry(W + 0.02, 0.04, D + 0.02), mat('#3e2a20'));
  baseBoard.position.set(0, BOTTOM - 0.02, 0);
  scene.add(baseBoard);

  // ---------------------------------------------------------------------------
  // Vegetation: dense forest on the foothills and lower mountain slopes, dark
  // conifers higher up, round broadleaf crowns with autumn accents, scattered
  // trees on the plain and around the salt lake
  // ---------------------------------------------------------------------------
  function clump(x, z) {
    return 0.5 + 0.27 * Math.sin(x * 1.7 + 1.3 * Math.sin(z * 1.1)) + 0.23 * Math.cos(z * 2.1 - 0.9 * Math.sin(x * 1.4));
  }
  function nearWater(x, z) {
    const r = river.near(x, z, 0.6);
    if (r.d < widthAt(r.x) + 0.14) return true;
    for (const s of STREAMS) if (s.line.near(x, z, 0.3).d < s.w + 0.1) return true;
    return ellipseE(POND, x, z) < 1.45 || ellipseE(LAKE, x, z) < 2.0;
  }
  const conifers = [];
  const rounds = [];
  const STEP = 0.105;
  let ti = 0;
  for (let gz = Z0 + 0.08; gz < FRONT - 0.05; gz += STEP) {
    for (let gx = X0 + 0.08; gx < W / 2 - 0.05; gx += STEP) {
      ti += 1;
      const x = gx + (hash(ti * 2.17) - 0.5) * STEP * 0.9;
      const z = gz + (hash(ti * 3.71) - 0.5) * STEP * 0.9;
      if (x < coastX(z) + 0.45) continue;
      const y = heightAt(x, z);
      if (y > 3.5) continue;
      const slope = slopeAt(x, z);
      if (slope > 1.5) continue;
      const cl = clump(x, z);
      const rx = ridgeX(z);
      let p = 0;
      if (x > ux(0.548) && x < rx + 0.5 && y > 0.45) p = 0.82 * smooth(0.42, 0.62, cl);
      else if (x >= rx + 0.5 && y > 1.35) p = 0.24 * smooth(0.4, 0.7, cl);
      if (y > 1.4 && y < 3.4 && x < rx + 0.5) p = Math.max(p, 0.6 * smooth(0.45, 0.7, cl) * smooth(3.4, 2.7, y));
      if (x < ux(0.548) && y < 0.95) {
        const r = river.near(x, z, 0.6);
        const bank = gauss(r.d - (widthAt(r.x) + 0.26), 0, 0.1);
        p = 0.035 + 0.45 * bank;
        if (farmAt(x, z)) p = 0.02;
      }
      if (x > rx + 0.5 && y <= 1.35) {
        const e = ellipseE(LAKE, x, z);
        p = 0.03 + 0.1 * smooth(1.9, 2.6, e) * smooth(7, 3.5, e) + 0.06 * smooth(-1, 2.5, z) * smooth(0.5, 0.75, cl);
      }
      if (nearWater(x, z) || inVillage(x, z, 1.15) || roadDist(x, z) < 0.09 || ellipseE(MARSH, x, z) < 1) continue;
      if (Math.abs(x - PLOT.x) < PLOT.w / 2 + 0.08 && Math.abs(z - PLOT.z) < PLOT.d / 2 + 0.08) continue;
      if (ellipseE(CITY, x, z) < 1.1) continue;
      if (hash(ti * 9.13 + 4) > p) continue;
      const conifer = hash(ti * 1.3) < clamp(0.18 + 0.75 * smooth(0.9, 2.2, y), 0, 0.92);
      const sc = 0.74 * (0.85 + hash(ti * 5.1) * 0.45) * mix(1.05, 0.8, smooth(1.4, 3.2, y));
      if (conifer) conifers.push([x, y, z, sc, ti]);
      else rounds.push([x, y, z, sc, ti]);
    }
  }
  function markCanopy(x, z, top) {
    const i = Math.round((x - X0) / HG_DX);
    const j = Math.round((z - Z0) / HG_DZ);
    for (let a = -1; a <= 1; a += 1) {
      for (let b = -1; b <= 1; b += 1) {
        const ii = i + a;
        const jj = j + b;
        if (ii < 0 || jj < 0 || ii >= HG_NX || jj >= HG_NZ) continue;
        canopy[jj * HG_NX + ii] = Math.max(canopy[jj * HG_NX + ii], top);
      }
    }
  }
  const PINE = ['#3d6e4a', '#467851', '#356244', '#2f5940', '#4f8156'].map(linear);
  const LEAF = ['#6a9549', '#78a152', '#5f8a45', '#83a95a', '#719b4e'].map(linear);
  const AUTUMN = ['#d68a40', '#cc763b', '#dc9d4c', '#c45e3e', '#d3a44e'].map(linear);
  const trunkGeo = new T.CylinderGeometry(0.018, 0.028, 0.16, 5);
  const pineLoGeo = new T.ConeGeometry(0.13, 0.28, 6);
  const pineHiGeo = new T.ConeGeometry(0.09, 0.22, 6);
  const crownGeo = new T.IcosahedronGeometry(0.12, 0);
  const trunkMat = mat('#7a5a44', { flatShading: true });
  const pineMat = mat('#ffffff', { flatShading: true, roughness: 0.92 });
  const leafMat = mat('#ffffff', { flatShading: true, roughness: 0.92 });
  const nTrees = conifers.length + rounds.length;
  const trunks = new T.InstancedMesh(trunkGeo, trunkMat, Math.max(1, nTrees));
  const pineLo = new T.InstancedMesh(pineLoGeo, pineMat, Math.max(1, conifers.length));
  const pineHi = new T.InstancedMesh(pineHiGeo, pineMat, Math.max(1, conifers.length));
  const crowns = new T.InstancedMesh(crownGeo, leafMat, Math.max(1, rounds.length));
  trunks.count = nTrees;
  pineLo.count = pineHi.count = conifers.length;
  crowns.count = rounds.length;
  const toneC = new T.Color();
  let tk = 0;
  conifers.forEach((t, i) => {
    const [x, y, z, s, id] = t;
    dummy.rotation.set(0, hash(id) * 6.2, 0);
    dummy.scale.set(s, s * (0.95 + 0.35 * hash(id + 4)), s);
    dummy.position.set(x, y + 0.07 * s, z);
    dummy.updateMatrix();
    trunks.setMatrixAt(tk, dummy.matrix);
    tk += 1;
    dummy.position.y = y + 0.26 * s;
    dummy.updateMatrix();
    pineLo.setMatrixAt(i, dummy.matrix);
    dummy.position.y = y + 0.42 * s;
    dummy.updateMatrix();
    pineHi.setMatrixAt(i, dummy.matrix);
    const c = PINE[Math.floor(hash(id * 2.3) * PINE.length)];
    toneC.copy(c).multiplyScalar(0.9 + 0.2 * hash(id * 7.1));
    pineLo.setColorAt(i, toneC);
    pineHi.setColorAt(i, toneC.multiplyScalar(1.08));
    markCanopy(x, z, y + 0.55 * s);
  });
  rounds.forEach((t, i) => {
    const [x, y, z, s, id] = t;
    dummy.rotation.set(0, hash(id) * 6.2, 0);
    dummy.scale.setScalar(s);
    dummy.position.set(x, y + 0.07 * s, z);
    dummy.updateMatrix();
    trunks.setMatrixAt(tk, dummy.matrix);
    tk += 1;
    dummy.position.set(x, y + 0.24 * s, z);
    dummy.scale.set(s * 1.05, s * (1.0 + 0.25 * hash(id + 2)), s);
    dummy.rotation.set(hash(id) * 0.6, hash(id + 5) * 6.2, hash(id + 2) * 0.5);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
    const autumn = hash(id * 4.7) < 0.17;
    const pal = autumn ? AUTUMN : LEAF;
    toneC.copy(pal[Math.floor(hash(id * 3.3) * pal.length)]).multiplyScalar(0.92 + 0.16 * hash(id * 6.1));
    crowns.setColorAt(i, toneC);
    markCanopy(x, z, y + 0.38 * s);
  });
  const dimMats = [pineMat, leafMat, trunkMat];
  dimMats.forEach(m => { m.userData.base = m.color.clone(); });
  const treeMeshes = [trunks, pineLo, pineHi, crowns];
  treeMeshes.forEach(m => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.userData.pickType = 'forest';
    scene.add(m);
  });

  // ---------------------------------------------------------------------------
  // Settlements, wind turbines, chimneys, lighthouse, pier, bridge, city
  // ---------------------------------------------------------------------------
  const villagePickables = [];
  const ROOFS = ['#d05a48', '#c9493d', '#5c74a6', '#e07b45', '#7b8fb5', '#b8453a'];
  const wallMat = mat('#f4f0e7', { flatShading: true });
  const roofMats = ROOFS.map(c => mat(c, { flatShading: true }));
  const houseGeo = new T.BoxGeometry(1, 1, 1);
  const roofGeo = new T.ConeGeometry(0.74, 0.55, 4);
  function house(x, z, w, d, h, rot, roofIdx, list = villagePickables, type = 'village') {
    const y = heightAt(x, z);
    const body = new T.Mesh(houseGeo, wallMat);
    body.scale.set(w, h, d);
    body.position.set(x, y + h / 2, z);
    body.rotation.y = rot;
    const top = new T.Mesh(roofGeo, roofMats[roofIdx % roofMats.length]);
    top.scale.set(Math.max(w, d), h, Math.max(w, d));
    top.position.set(x, y + h + h * 0.26, z);
    top.rotation.y = rot + Math.PI / 4;
    [body, top].forEach(m => {
      m.userData.pickType = type;
      list.push(m);
      scene.add(m);
    });
  }
  VILLAGES.forEach((v, vi) => {
    let placed = 0;
    for (let k = 0; k < 60 && placed < v.n; k += 1) {
      const a = hash(vi * 31 + k * 1.7) * Math.PI * 2;
      const rr = Math.sqrt(hash(vi * 17 + k * 2.9)) * 0.9;
      const x = v.x + Math.cos(a) * rr * v.rx;
      const z = v.z + Math.sin(a) * rr * v.rz;
      if (river.near(x, z, 0.5).d < widthAt(x) + 0.12 || roadDist(x, z) < 0.07) continue;
      const s = 0.85 + hash(vi * 7 + k) * 0.35;
      house(x, z, 0.17 * s, 0.13 * s, 0.11 * s, Math.round(hash(k * 3.3 + vi) * 4) * (Math.PI / 2) + 0.1, Math.floor(hash(vi * 5 + k * 1.1) * 6));
      placed += 1;
    }
  });
  [[0.39, 0.46], [0.53, 0.6], [0.43, 0.93], [0.52, 0.22], [0.555, 0.92]].forEach(([u, v], k) => {
    const x = ux(u);
    const z = vz(v);
    if (river.near(x, z, 0.5).d < 0.3) return;
    house(x, z, 0.15, 0.12, 0.1, k * 0.7, k + 2);
  });

  const turbines = [];
  const turbineMat = mat('#f6f6f6', { flatShading: true, roughness: 0.6 });
  [[0.455, 0.25], [0.488, 0.27], [0.522, 0.29], [0.44, 0.44]].forEach(([u, v]) => {
    const x = ux(u);
    const z = vz(v);
    const y = heightAt(x, z);
    const g = new T.Group();
    const tower = new T.Mesh(new T.CylinderGeometry(0.012, 0.024, 0.9, 6), turbineMat);
    tower.position.y = 0.45;
    const nac = new T.Mesh(new T.BoxGeometry(0.07, 0.04, 0.04), turbineMat);
    nac.position.set(0.02, 0.9, 0);
    const rotor = new T.Group();
    rotor.position.set(-0.025, 0.9, 0);
    for (let b = 0; b < 3; b += 1) {
      const blade = new T.Mesh(new T.BoxGeometry(0.008, 0.36, 0.026), turbineMat);
      blade.position.y = 0.18;
      const arm = new T.Group();
      arm.rotation.x = (b / 3) * Math.PI * 2;
      arm.add(blade);
      rotor.add(arm);
    }
    g.add(tower, nac, rotor);
    g.position.set(x, y, z);
    g.rotation.y = 0.15;
    g.traverse(m => { m.userData.pickType = 'village'; });
    scene.add(g);
    turbines.push(rotor);
    villagePickables.push(tower);
  });

  const chimMat = mat('#6d7ca8', { flatShading: true, roughness: 0.7 });
  const chimBand = mat('#dfe3ee', { flatShading: true });
  [[0.447, 0.875], [0.456, 0.882]].forEach(([u, v]) => {
    const x = ux(u);
    const z = vz(v);
    const y = heightAt(x, z);
    const ch = new T.Mesh(new T.CylinderGeometry(0.05, 0.065, 0.78, 8), chimMat);
    ch.position.set(x, y + 0.39, z);
    const band = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.05, 8), chimBand);
    band.position.set(x, y + 0.7, z);
    const base = new T.Mesh(new T.BoxGeometry(0.22, 0.1, 0.16), mat('#b9bdc6', { flatShading: true }));
    base.position.set(x, y + 0.05, z);
    [ch, band, base].forEach(m => {
      m.userData.pickType = 'village';
      villagePickables.push(m);
      scene.add(m);
    });
  });

  const lhX = coastX(vz(0.36)) + 0.22;
  const lhZ = vz(0.36);
  const lhY = heightAt(lhX, lhZ);
  const lhParts = [];
  for (let k = 0; k < 4; k += 1) {
    const seg = new T.Mesh(new T.CylinderGeometry(0.07 - k * 0.008, 0.078 - k * 0.008, 0.13, 10), mat(k % 2 ? '#f4f1ea' : '#d2483a', { flatShading: true }));
    seg.position.set(lhX, lhY + 0.065 + k * 0.13, lhZ);
    lhParts.push(seg);
  }
  const lhTop = new T.Mesh(new T.ConeGeometry(0.07, 0.1, 10), mat('#d2483a', { flatShading: true }));
  lhTop.position.set(lhX, lhY + 0.62, lhZ);
  const lhLamp = new T.Mesh(new T.SphereGeometry(0.04, 8, 6), new T.MeshBasicMaterial({ color: '#ffe6a8' }));
  lhLamp.position.set(lhX, lhY + 0.55, lhZ);
  [...lhParts, lhTop, lhLamp].forEach(m => {
    m.userData.pickType = 'coast';
    villagePickables.push(m);
    scene.add(m);
  });

  const pierZ = vz(0.86);
  const pierX = coastX(pierZ);
  const pier = new T.Mesh(new T.BoxGeometry(0.9, 0.04, 0.09), mat('#8a6a4f', { flatShading: true }));
  pier.position.set(pierX - 0.35, SEA + 0.06, pierZ);
  pier.userData.pickType = 'coast';
  scene.add(pier);
  villagePickables.push(pier);

  const bridgeHit = (() => {
    let best = null;
    for (let k = 0; k <= 120; k += 1) {
      const p = ROAD2.at(k / 120);
      const r = river.near(p.x, p.z, 0.4);
      if (!best || r.d < best.d) best = { d: r.d, x: p.x, z: p.z };
    }
    return best;
  })();
  const bridge = new T.Mesh(new T.BoxGeometry(0.16, 0.04, 0.42), mat('#c9c2b4', { flatShading: true }));
  bridge.position.set(bridgeHit.x, riverSurfaceAt(bridgeHit.x) + 0.06, bridgeHit.z);
  bridge.userData.pickType = 'village';
  scene.add(bridge);
  villagePickables.push(bridge);

  // City district (urbanisation chapter): towers rise with the paved share
  function windowTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#e4e6ec';
    g.fillRect(0, 0, 64, 128);
    g.fillStyle = '#9fb2cc';
    for (let yy = 6; yy < 124; yy += 10) {
      for (let xx = 5; xx < 60; xx += 11) g.fillRect(xx, yy, 7, 5);
    }
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return tex;
  }
  const towerMat = mat('#ffffff', { map: windowTexture(), roughness: 0.6 });
  const roofGreen = mat('#7fb363', { flatShading: true });
  const roofGrey = mat('#c7cad2', { flatShading: true });
  const cityGroup = new T.Group();
  const towers = [];
  for (let k = 0; k < 18; k += 1) {
    const a = hash(k * 2.7) * Math.PI * 2;
    const rr = Math.sqrt(hash(k * 4.1)) * 0.92;
    const x = CITY.x + Math.cos(a) * rr * CITY.rx;
    const z = CITY.z + Math.sin(a) * rr * CITY.rz;
    if (river.near(x, z, 0.5).d < widthAt(x) + 0.15) continue;
    const w = 0.16 + hash(k * 5.5) * 0.14;
    const h = 0.45 + hash(k * 6.6) * 1.2 * (1 - 0.5 * rr);
    const y = heightAt(x, z);
    const body = new T.Mesh(houseGeo, towerMat);
    body.userData = { pickType: 'village', h, y, w };
    body.position.set(x, y, z);
    const cap = new T.Mesh(houseGeo, roofGrey);
    cap.userData.pickType = 'village';
    cityGroup.add(body, cap);
    towers.push({ body, cap, h, y, w, x, z });
  }
  cityGroup.visible = false;
  scene.add(cityGroup);
  let cityK = 0;
  function layoutCity(k, sponge) {
    towers.forEach(t => {
      const h = Math.max(0.05, t.h * k);
      t.body.scale.set(t.w, h, t.w);
      t.body.position.set(t.x, t.y + h / 2, t.z);
      t.cap.scale.set(t.w * 1.02, 0.025, t.w * 1.02);
      t.cap.position.set(t.x, t.y + h + 0.012, t.z);
      t.cap.material = sponge ? roofGreen : roofGrey;
    });
  }

  // ---------------------------------------------------------------------------
  // Clouds: large faceted cumulus built from icosahedron puffs
  // ---------------------------------------------------------------------------
  const puffGeo = new T.IcosahedronGeometry(1, 1);
  const pPos = puffGeo.attributes.position;
  const pCol = [];
  const cCloudTop = new T.Color('#fdfcff');
  const cCloudBot = new T.Color('#bcb5cf');
  for (let i = 0; i < pPos.count; i += 1) {
    const ny = (pPos.getY(i) + 1) * 0.5;
    const c = cCloudBot.clone().lerp(cCloudTop, smooth(0.1, 0.75, ny)).convertSRGBToLinear();
    pCol.push(c.r, c.g, c.b);
  }
  puffGeo.setAttribute('color', new T.Float32BufferAttribute(pCol, 3));
  const cloudGroup = new T.Group();
  const clouds = [];
  const cloudPickables = [];
  function addCloud(cfg) {
    const g = new T.Group();
    const m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 1, color: cfg.rain ? linear('#e2deea') : linear('#ffffff') });
    for (let i = 0; i < cfg.n; i += 1) {
      const px = i === 0 ? 0 : (hash(i * 3.1 + cfg.seed) - 0.5) * cfg.sx;
      const pz = i === 0 ? 0 : (hash(i * 7.3 + cfg.seed) - 0.5) * cfg.sz;
      const edge = 1 - 0.5 * Math.min(1, Math.abs(px) / (cfg.sx * 0.5));
      const r = (i === 0 ? 0.95 : 0.48 + hash(i + cfg.seed * 3) * 0.42) * cfg.scale * edge;
      const py = (hash(i * 5.7 + cfg.seed) * 0.35 + 0.15) * cfg.scale * edge;
      const puff = new T.Mesh(puffGeo, m);
      puff.position.set(px, py, pz);
      puff.scale.set(r, r * 0.88, r);
      puff.rotation.set(hash(i + cfg.seed) * 3, hash(i * 2 + cfg.seed) * 3, 0);
      puff.userData.pickType = 'cloud';
      cloudPickables.push(puff);
      g.add(puff);
    }
    cloudGroup.add(g);
    clouds.push({ ...cfg, group: g, mat: m, env: 1, x: cfg.x0 });
  }
  const SEA_X1 = coastX(0) + 0.6;
  const CLOUDS = [
    { x0: -9.4, x1: SEA_X1, y: 4.5, z: -3.1, phase: 0.08, speed: 0.07, n: 11, sx: 2.8, sz: 1.6, scale: 0.95, drops: 46, seed: 1, rain: true },
    { x0: -9.4, x1: SEA_X1, y: 4.8, z: -0.7, phase: 0.42, speed: 0.07, n: 12, sx: 3.0, sz: 1.8, scale: 1.05, drops: 58, seed: 2, rain: true },
    { x0: -9.4, x1: SEA_X1, y: 4.4, z: 1.8, phase: 0.74, speed: 0.07, n: 11, sx: 2.8, sz: 1.7, scale: 1.0, drops: 52, seed: 3, rain: true },
    { x0: -9.4, x1: SEA_X1, y: 5.0, z: 3.8, phase: 0.28, speed: 0.07, n: 9, sx: 2.4, sz: 1.3, scale: 0.85, drops: 28, seed: 4, rain: true },
    { x0: -2.6, x1: 2.9, y: 5.3, z: -1.7, phase: 0.2, speed: 0.09, n: 9, sx: 2.4, sz: 1.5, scale: 0.92, drops: 26, seed: 5 },
    { x0: -2.6, x1: 2.9, y: 5.6, z: 1.0, phase: 0.6, speed: 0.09, n: 10, sx: 2.6, sz: 1.6, scale: 1.0, drops: 30, seed: 6 },
    { x0: -2.6, x1: 2.9, y: 5.0, z: 3.4, phase: 0.86, speed: 0.09, n: 8, sx: 2.2, sz: 1.3, scale: 0.82, drops: 16, seed: 7 },
    { x0: 2.6, x1: 6.4, y: 6.7, z: -3.0, phase: 0.4, speed: 0.045, n: 8, sx: 2.2, sz: 1.3, scale: 0.85, drops: 10, seed: 8 },
    { x0: 2.2, x1: 5.0, y: 5.2, z: 0.6, phase: 0.1, speed: 0.05, n: 8, sx: 2.2, sz: 1.4, scale: 0.85, drops: 18, seed: 9, rain: true },
    { x0: 6.0, x1: 10.0, y: 5.6, z: -1.6, phase: 0.5, speed: 0.045, n: 9, sx: 2.4, sz: 1.4, scale: 0.88, drops: 8, seed: 10, basin: true },
    { x0: 6.2, x1: 10.0, y: 4.9, z: 2.3, phase: 0.15, speed: 0.045, n: 7, sx: 2.0, sz: 1.2, scale: 0.78, drops: 6, seed: 11, basin: true },
    { x0: -9.6, x1: -4.0, y: 6.2, z: 0.6, phase: 0.6, speed: 0.06, n: 7, sx: 2.0, sz: 1.2, scale: 0.7, drops: 0, seed: 12 }
  ];
  CLOUDS.forEach(addCloud);
  scene.add(cloudGroup);

  // ---------------------------------------------------------------------------
  // Shaders: soft comet sprites, alpha-gradient rain streaks and wind streaks
  // ---------------------------------------------------------------------------
  const spriteVS = `
    attribute vec3 aColor; attribute float aAlpha; attribute float aSize;
    uniform float uPx; varying vec3 vC; varying float vA;
    void main() {
      vC = aColor; vA = aAlpha;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = max(1.5, aSize * uPx / -mv.z);
    }`;
  const spriteFS = `
    uniform float uCore; varying vec3 vC; varying float vA;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float d = length(p) * 2.0;
      if (d > 1.0) discard;
      float a = vA * (1.0 - smoothstep(0.35, 1.0, d));
      vec3 c = mix(vC, vec3(1.0), (1.0 - smoothstep(0.0, 0.5, d)) * uCore);
      gl_FragColor = vec4(c, a);
    }`;
  const spriteSystems = [];
  function makeSprites(max, additive, core, order) {
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(max * 3);
    const col = new Float32Array(max * 3);
    const alp = new Float32Array(max);
    const siz = new Float32Array(max);
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new T.BufferAttribute(col, 3));
    geo.setAttribute('aAlpha', new T.BufferAttribute(alp, 1));
    geo.setAttribute('aSize', new T.BufferAttribute(siz, 1));
    geo.setDrawRange(0, 0);
    const material = new T.ShaderMaterial({
      uniforms: { uPx: { value: 800 }, uCore: { value: core } },
      vertexShader: spriteVS,
      fragmentShader: spriteFS,
      transparent: true,
      depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending
    });
    const obj = new T.Points(geo, material);
    obj.frustumCulled = false;
    obj.renderOrder = order;
    scene.add(obj);
    let n = 0;
    const sys = {
      material,
      reset() { n = 0; },
      push(x, y, z, s, c, a) {
        if (n >= max || a <= 0.004) return;
        pos[n * 3] = x;
        pos[n * 3 + 1] = y;
        pos[n * 3 + 2] = z;
        col[n * 3] = c.r;
        col[n * 3 + 1] = c.g;
        col[n * 3 + 2] = c.b;
        alp[n] = Math.min(1, a);
        siz[n] = s;
        n += 1;
      },
      commit() {
        geo.setDrawRange(0, n);
        ['position', 'aColor', 'aAlpha', 'aSize'].forEach(k => { geo.attributes[k].needsUpdate = true; });
      }
    };
    spriteSystems.push(sys);
    return sys;
  }
  const spritesN = makeSprites(2600, false, 0.55, 11);
  const spritesA = makeSprites(1800, true, 0.4, 10);

  function makeStreaks(max, color, order) {
    const pos = new Float32Array(max * 6);
    const alpha = new Float32Array(max * 2);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aAlpha', new T.BufferAttribute(alpha, 1));
    const material = new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color(color) } },
      vertexShader: 'attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uColor; varying float vA; void main(){ gl_FragColor = vec4(uColor, vA); }',
      transparent: true,
      depthWrite: false
    });
    const lines = new T.LineSegments(geo, material);
    lines.frustumCulled = false;
    lines.renderOrder = order;
    scene.add(lines);
    return { pos, alpha, geo, max };
  }
  const rainMax = 900;
  const rainS = makeStreaks(rainMax, '#f4f9ff', 8);
  const WIND_N = 46;
  const windS = makeStreaks(WIND_N, '#ffffff', 8);
  const birdS = makeStreaks(28 * 2, '#5a5868', 9);

  function makeInstanced(geo, count) {
    const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({
      color: '#ffffff', transparent: true, depthWrite: false, blending: T.AdditiveBlending
    }), count);
    m.frustumCulled = false;
    m.renderOrder = 7;
    const black = new T.Color(0, 0, 0);
    for (let i = 0; i < count; i += 1) m.setColorAt(i, black);
    scene.add(m);
    return m;
  }
  const ringGeo = new T.RingGeometry(0.78, 1, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ripples = makeInstanced(ringGeo, rainMax);

  // ---------------------------------------------------------------------------
  // Direction paths (world space)
  // ---------------------------------------------------------------------------
  const vaporPaths = [
    [[-8.2, 3.2, -1.8], [-5.6, 3.5, -1.6], [-3.0, 3.75, -1.4], [-0.4, 3.95, -1.3], [1.8, 4.1, -1.3], [2.9, 4.6, -1.4], [3.4, 5.4, -1.5]],
    [[-8.6, 2.6, 0.9], [-6.0, 2.9, 0.8], [-3.2, 3.2, 0.6], [-0.4, 3.45, 0.4], [1.8, 3.7, 0.2], [2.8, 4.2, 0.1], [3.3, 5.0, 0.0]],
    [[-7.8, 3.5, 3.2], [-5.2, 3.75, 3.0], [-2.8, 3.95, 2.7], [-0.2, 4.1, 2.4], [2.0, 4.2, 2.2], [3.0, 4.6, 2.1], [3.5, 5.2, 2.0]]
  ].map(pts => new T.CatmullRomCurve3(pts.map(p => v3(...p))));
  const evapSources = [[-7.6, 0.4], [-6.0, -1.6], [-8.4, 2.6], [-5.2, 2.2]];

  const FZ = FRONT + 0.035;
  const COAST_F = coastX(FRONT);
  function groundCurve(xr, depthMix, endX) {
    const pts = [v3(xr, sectionSurf(xr) + 0.02, FZ), v3(xr - 0.05, mix(sectionSurf(xr), waterTable(xr), 0.6), FZ)];
    pts.push(v3(xr - 0.2, mix(waterTable(xr) - 0.05, aquiferBottom(xr), depthMix * 0.7), FZ));
    for (let x = xr - 0.65; x > COAST_F + 0.35; x -= 0.5) {
      pts.push(v3(x, mix(waterTable(x) - 0.07, aquiferBottom(x) + 0.05, depthMix), FZ));
    }
    pts.push(v3(COAST_F + 0.1, mix(waterTable(COAST_F + 0.1) - 0.06, aquiferBottom(COAST_F + 0.1) + 0.04, depthMix * 0.8), FZ));
    pts.push(v3(endX, sectionSurf(endX) - 0.1, FZ));
    return new T.CatmullRomCurve3(pts);
  }
  const groundPaths = [
    { curve: groundCurve(1.9, 0.25, COAST_F - 0.5), period: 18, heads: 2 },
    { curve: groundCurve(2.6, 0.5, COAST_F - 0.7), period: 21, heads: 2 },
    { curve: groundCurve(3.3, 0.8, COAST_F - 0.9), period: 26, heads: 3 }
  ];
  const riverZAt = x => {
    let best = null;
    for (let k = 0; k <= 200; k += 1) {
      const p = river.at(k / 200);
      if (!best || Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
    }
    return best.z;
  };
  const plotRunoff = [-0.6, 0, 0.6].map(dx => {
    const x = PLOT.x + dx;
    const rz = riverZAt(x) + 0.2;
    return new T.CatmullRomCurve3([v3(x, 0, PLOT.z - PLOT.d * 0.2), v3(x - 0.08, 0, mix(PLOT.z, rz, 0.5)), v3(x - 0.12, 0, rz)]);
  });

  // ---------------------------------------------------------------------------
  // Named flow routes (chapter view)
  // ---------------------------------------------------------------------------
  function caption(text, color, w = 360) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = 84;
    const g = c.getContext('2d');
    g.font = '600 28px "Noto Serif SC", "Songti SC", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const tw = Math.min(w - 24, g.measureText(text).width + 36);
    g.fillStyle = 'rgba(11,17,24,0.86)';
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.beginPath();
    if (g.roundRect) g.roundRect((w - tw) / 2, 16, tw, 52, 16);
    else g.rect((w - tw) / 2, 16, tw, 52);
    g.fill();
    g.stroke();
    g.fillStyle = '#f2f6fa';
    g.fillText(text, w / 2, 43);
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(2.55, 0.6, 1);
    sp.renderOrder = 20;
    return sp;
  }
  const hlSprite = caption('海洋水', '#9fdcf2', 280);
  hlSprite.visible = false;
  scene.add(hlSprite);
  const hAt = (x, z, dy = 0) => v3(x, heightAt(x, z) + dy, z);
  const storePos = {
    ocean: v3(-7.2, 1.0, 0.4),
    glacier: hAt(ux(0.7), vz(0.08), 0.8),
    ground: v3(-0.6, -0.35, FRONT),
    permafrost: hAt(ux(0.905), vz(0.06), 0.8),
    lake: v3(LAKE.x, LAKE.level + 0.9, LAKE.z),
    soil: v3(-1.3, 0.4, FRONT),
    atmos: v3(-5.0, 6.0, 0.2),
    swamp: hAt(MARSH.x, MARSH.z, 0.7),
    river: (() => { const p = river.at(0.55); return v3(p.x, 0.75, p.z); })(),
    bio: hAt(2.4, -0.8, 1.2)
  };

  const runoffPts = [0.04, 0.2, 0.38, 0.55, 0.72, 0.86, U_MOUTH + 0.02].map(u => {
    const p = river.at(u);
    return [p.x, riverSurfaceAt(p.x) + 0.14, p.z];
  });
  const inlandPts = [0, 0.35, 0.7, 1].map(u => {
    const p = inlandRiver.at(u);
    return [p.x, bedIn(u) + 0.16, p.z];
  });
  const precipX = 3.0;
  const precipZ = 0.1;
  const precipY = heightAt(precipX, precipZ);
  const transX = 2.3;
  const transZ = -1.0;
  const transY = heightAt(transX, transZ);
  const inRainY = heightAt(8.9, -1.0);
  const infilX = 1.5;
  const flowDefs = [
    { id: 'evap', name: '蒸发', kind: 'c-sealand', points: [[-6.9, 0.1, 0.8], [-6.8, 1.4, 0.7], [-6.6, 2.7, 0.5], [-6.4, 3.7, 0.3]] },
    { id: 'transport', name: '水汽输送', kind: 'c-sealand', points: [[-6.4, 3.8, 0.3], [-3.8, 4.0, 0.2], [-1.2, 4.15, 0.1], [1.2, 4.3, 0.1], [2.8, 4.6, 0.1]] },
    { id: 'precip', name: '降水', kind: 'c-sealand', points: [[precipX, 4.6, precipZ], [precipX + 0.03, 3.6, precipZ], [precipX + 0.05, 2.6, precipZ], [precipX + 0.06, precipY + 0.15, precipZ]] },
    { id: 'runoff', name: '地表径流', kind: 'c-sealand', points: runoffPts },
    { id: 'infil', name: '下渗', kind: 'c-sealand', points: [[infilX, sectionSurf(infilX) + 0.45, FZ + 0.02], [infilX, sectionSurf(infilX) + 0.02, FZ + 0.02], [infilX - 0.05, waterTable(infilX - 0.05) - 0.03, FZ + 0.02]] },
    { id: 'ground', name: '地下径流', kind: 'c-sealand', points: [[1.3, waterTable(1.3) - 0.1, FZ + 0.02], [0.0, waterTable(0) - 0.14, FZ + 0.02], [-1.4, waterTable(-1.4) - 0.14, FZ + 0.02], [COAST_F + 0.3, waterTable(COAST_F + 0.3) - 0.1, FZ + 0.02], [COAST_F - 0.5, sectionSurf(COAST_F - 0.5) - 0.08, FZ + 0.02]] },
    { id: 'transpire', name: '植物蒸腾', kind: 'c-land', points: [[transX, transY + 0.4, transZ], [transX - 0.05, transY + 1.5, transZ], [transX - 0.1, transY + 2.6, transZ]] },
    { id: 'seaEvap', name: '海面蒸发', kind: 'c-sea', points: [[-8.9, 0.1, 2.6], [-8.85, 1.7, 2.5], [-8.8, 3.3, 2.4]], extra: true },
    { id: 'seaRain', name: '海上降水', kind: 'c-sea', points: [[-8.2, 4.2, -1.2], [-8.2, 2.4, -1.2], [-8.2, 0.2, -1.2]], extra: true },
    { id: 'lakeEvap', name: '湖面蒸发', kind: 'c-land', points: [[LAKE.x, LAKE.level + 0.1, LAKE.z], [LAKE.x - 0.05, LAKE.level + 1.5, LAKE.z], [LAKE.x - 0.1, LAKE.level + 2.9, LAKE.z]], extra: true },
    { id: 'inlandRain', name: '内陆降水', kind: 'c-land', points: [[8.9, 4.8, -1.0], [8.9, 3.3, -1.0], [8.9, inRainY + 0.15, -1.0]], extra: true },
    { id: 'inlandRiver', name: '内流河', kind: 'c-land', points: inlandPts, extra: true }
  ];
  const flows = flowDefs.map(def => {
    const path = new T.CatmullRomCurve3(def.points.map(p => v3(...p)));
    const color = def.kind === 'c-land' ? '#7ee07a' : def.kind === 'c-sea' ? '#5ab8ff' : '#ffb347';
    const drawMat = new T.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, opacity: 0.85 });
    const tube = new T.Mesh(new T.TubeGeometry(path, 48, 0.03, 5, false), drawMat);
    tube.renderOrder = 6;
    const dir = path.getTangent(1).normalize();
    const arrow = new T.Mesh(new T.ConeGeometry(0.09, 0.24, 8), drawMat);
    arrow.position.copy(path.getPoint(1));
    arrow.quaternion.setFromUnitVectors(v3(0, 1, 0), dir);
    arrow.renderOrder = 7;
    scene.add(tube, arrow);
    const anchor = path.getPoint(0.5).add(v3(0, def.id === 'ground' ? -0.32 : 0.3, 0.1));
    return { ...def, path, drawMat, tube, arrow, anchor, color };
  });

  labels.innerHTML = '';
  const mainNums = ['①', '②', '③', '④', '⑤', '⑥', '⑦'];
  flows.forEach(f => {
    const el = document.createElement('div');
    el.className = `alabel ${f.kind}`;
    el.dataset.flow = f.id;
    const i = flows.filter(x => !x.extra).indexOf(f);
    el.innerHTML = f.extra ? `<span>${f.name}</span>` : `<em>${mainNums[i]}</em><span>${f.name}</span>`;
    labels.append(el);
  });
  const regionDefs = [
    { zh: '外流区', en: 'Exorheic area', at: hAt(ux(0.47), vz(0.42), 0.6) },
    { zh: '迎风坡 · 多雨', en: 'Windward · wet', at: hAt(ridgeX(vz(0.62)) - 1.15, vz(0.62), 0.55) },
    { zh: '背风坡 · 雨影区', en: 'Leeward · rain shadow', at: hAt(ridgeX(vz(0.36)) + 0.95, vz(0.36), 0.55) },
    { zh: '内流区', en: 'Endorheic area', at: hAt(LAKE.x + 0.25, LAKE.z - 1.55, 0.75) }
  ];
  regionDefs.forEach((r, i) => {
    const el = document.createElement('div');
    el.className = 'alabel region';
    el.dataset.region = String(i);
    el.innerHTML = `<span>${r.zh}</span>`;
    labels.append(el);
  });

  const strata = [
    { key: 'soil', zh: '土壤层', en: 'Topsoil', u: 0.47 },
    { key: 'watertable', zh: '潜水面', en: 'Water Table', u: 0.52, cls: 'wt' },
    { key: 'aquifer', zh: '透水层（含水层）', en: 'Permeable Aquifer', u: 0.575 },
    { key: 'impermeable', zh: '隔水层', en: 'Impermeable Layer', u: 0.655 },
    { key: 'bedrock', zh: '基岩', en: 'Bedrock', u: 0.69 },
    { key: 'seabed', zh: '海床沉积物', en: 'Seabed Sediment', u: 0.5, sea: true, faces: ['left'] }
  ];
  function faceTagPoint(face, s) {
    if (s.faces && !s.faces.includes(face.id)) return null;
    for (const du of [0, 0.03, -0.03, 0.06, -0.06, 0.1, -0.1, 0.16, -0.16]) {
      const u = clamp(s.u + du, 0.05, 0.95);
      const [x, z] = face.at(u);
      const st = strataAt(x, z, altitudeRaw(x, z));
      const wet = st.land < 0.5;
      if (Boolean(s.sea) !== wet) continue;
      let y;
      if (s.key === 'soil') y = mix(st.surf, st.soilB, 0.5);
      else if (s.key === 'seabed') y = mix(st.soilB, st.aqB, 0.5);
      else if (s.key === 'watertable') {
        if (st.wt < st.aqB + 0.08 || st.wt > st.surf - 0.06) continue;
        y = st.wt;
      } else if (s.key === 'aquifer') y = mix(st.wt, st.aqB, 0.5);
      else if (s.key === 'impermeable') y = mix(st.aqB, st.imB, 0.5);
      else y = mix(st.r2, Math.max(BOTTOM + 0.2, st.r4), 0.5);
      if (y < BOTTOM + 0.12) continue;
      return v3(x + face.n[0] * 0.1, y, z + face.n[2] * 0.1);
    }
    return null;
  }
  CUT_FACES.forEach(f => {
    f.tags = {};
    strata.forEach(s => { f.tags[s.key] = faceTagPoint(f, s); });
  });
  tags.innerHTML = '';
  strata.forEach(s => {
    const el = document.createElement('div');
    el.className = 'tag' + (s.cls ? ' ' + s.cls : '');
    el.dataset.tagKey = s.key;
    el.textContent = s.zh;
    tags.append(el);
  });
  function occluded(p) {
    const c = camera.position;
    const len = p.distanceTo(c);
    const steps = Math.ceil(len / 0.25);
    for (let k = 1; k < steps; k += 1) {
      const f = k / steps;
      const x = mix(p.x, c.x, f);
      const y = mix(p.y, c.y, f);
      const z = mix(p.z, c.z, f);
      if (x < X0 || x > W / 2 || z < Z0 || z > FRONT) continue;
      if (y < heightAt(x, z) - 0.02) return true;
    }
    return false;
  }
  function faceFacing(f) {
    const c = camera.position;
    const dx = c.x - f.center.x;
    const dy = c.y - f.center.y;
    const dz = c.z - f.center.z;
    return (dx * f.n[0] + dz * f.n[2]) / (Math.hypot(dx, dy, dz) || 1);
  }

  // Experiment plot overlays (pavement / sponge)
  function plotMesh(color) {
    const geo = new T.PlaneGeometry(PLOT.w, PLOT.d, 16, 8);
    geo.rotateX(-Math.PI / 2);
    geo.translate(PLOT.x, 0, PLOT.z);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 1) p.setY(i, heightAt(p.getX(i), p.getZ(i)) + 0.04);
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, mat(color, {
      flatShading: true, roughness: 0.75, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    }));
    m.visible = false;
    scene.add(m);
    return m;
  }
  const pavement = plotMesh('#868c93');
  const sponge = plotMesh('#6f9c62');

  // ---------------------------------------------------------------------------
  // Camera
  // ---------------------------------------------------------------------------
  const views = {
    overview: { az: 0.0, pol: 1.2, dist: 23.5, tx: 1.2, ty: 0.7, tz: 1.2 },
    mountain: { az: 0.04, pol: 1.1, dist: 20.5, tx: ux(0.565), ty: 1.5, tz: vz(0.56) },
    slope: { az: 0.16, pol: 1.06, dist: 17, tx: ux(0.6), ty: 1.1, tz: vz(0.62) },
    cut: { az: 0.03, pol: 1.25, dist: 15.5, tx: 1.6, ty: -0.4, tz: 4.0 },
    ground: { az: 0.02, pol: 1.2, dist: 19, tx: 0.6, ty: -0.4, tz: 2.8 },
    land: { az: 0.1, pol: 1.04, dist: 20, tx: ux(0.56), ty: 0.9, tz: vz(0.55) },
    city: { az: 0.1, pol: 0.98, dist: 15, tx: ux(0.46), ty: 0.4, tz: vz(0.7) },
    inland: { az: -0.25, pol: 1.0, dist: 14, tx: ux(0.86), ty: 1.3, tz: vz(0.5) }
  };
  const chapterView = ['overview', 'mountain', 'overview', 'overview', 'slope', 'overview', 'city', 'land', 'overview', 'overview', 'overview'];
  let target = { ...views.overview };
  let view = { ...target };
  let drag = null;
  let latest = null;
  let camTween = 0;
  let currentChapter = 0;
  let groundFocus = false;
  let frontFacing = 1;

  function applyCamera() {
    const { az, pol, dist, tx, ty, tz } = view;
    const d = dist * Math.max(1, 1.45 / Math.max(camera.aspect, 0.6));
    camera.position.set(
      tx + Math.sin(az) * Math.sin(pol) * d,
      ty + Math.cos(pol) * d,
      tz + Math.cos(az) * Math.sin(pol) * d
    );
    const cp = camera.position;
    let minY = BOTTOM + 0.15;
    if (cp.x > X0 - 0.4 && cp.x < W / 2 + 0.4 && cp.z > Z0 - 0.4 && cp.z < FRONT + 0.4) {
      let top = SEA;
      for (const [ox, oz] of [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) {
        top = Math.max(top, surfaceTop(clamp(cp.x + ox, X0, W / 2), clamp(cp.z + oz, Z0, FRONT)));
      }
      minY = top + (top > SEA + 0.3 ? 0.8 : 0.45);
    }
    if (cp.y < minY) cp.y = minY;
    camera.lookAt(tx, ty, tz);
  }

  function cameraMoving() {
    return Math.abs(view.az - target.az) > 0.004
      || Math.abs(view.dist - target.dist) > 0.05
      || Math.abs(view.pol - target.pol) > 0.004
      || Math.abs(view.tx - target.tx) > 0.01
      || Math.abs(view.ty - target.ty) > 0.01
      || Math.abs(view.tz - target.tz) > 0.01
      || camTween > 0;
  }

  function place(el, v, show) {
    if (!el) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    proj.copy(v).project(camera);
    const on = show && proj.z < 1 && proj.z > -1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1;
    el.classList.toggle('show', on);
    if (!on) return;
    el.style.left = ((proj.x * 0.5 + 0.5) * w) + 'px';
    el.style.top = ((-proj.y * 0.5 + 0.5) * h) + 'px';
  }

  function updateTags(state, isEn) {
    const w = host.clientWidth;
    const h = host.clientHeight;
    const showL = state.showLabels !== false;
    let best = null;
    let bestDot = 0.22;
    CUT_FACES.forEach(f => {
      const d = faceFacing(f);
      if (d > bestDot) {
        bestDot = d;
        best = f;
      }
    });
    const boxes = [];
    strata.forEach((s, i) => {
      const el = tags.children[i];
      if (!el) return;
      const text = isEn ? s.en : s.zh;
      if (el.textContent !== text) el.textContent = text;
      const p = best && best.tags[s.key];
      let on = showL && Boolean(p);
      if (on) {
        proj.copy(p).project(camera);
        on = proj.z < 1 && proj.z > -1 && Math.abs(proj.x) < 1.02 && Math.abs(proj.y) < 1.02;
      }
      if (on && occluded(p)) on = false;
      if (on) {
        const sx = (proj.x * 0.5 + 0.5) * w;
        const sy = (-proj.y * 0.5 + 0.5) * h;
        const bw = text.length * (isEn ? 7 : 12.5) + 24;
        const box = [sx - bw / 2, sy - 13, sx + bw / 2, sy + 13];
        if (boxes.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) on = false;
        else {
          boxes.push(box);
          el.style.left = sx + 'px';
          el.style.top = sy + 'px';
        }
      }
      el.classList.toggle('show', on);
    });
  }

  function snowLine(state) {
    const st = state ? state.seasonT : 0.62;
    return 3.4 + st * 0.85;
  }
  let paintedLine = null;
  function paintSnow(state) {
    const line = snowLine(state);
    if (paintedLine !== null && Math.abs(paintedLine - line) < 0.01) return;
    paintedLine = line;
    const attr = landGeo.attributes.color;
    for (let i = 0; i < lp.count; i += 1) {
      const y = lp.getY(i);
      const br = i * 3;
      let r = baseColors[br];
      let g = baseColors[br + 1];
      let b = baseColors[br + 2];
      const k = smooth(line + snowBias[i] - 0.03, line + snowBias[i] + 0.1, y);
      if (k > 0) {
        const shade = 0.95 + 0.05 * hash(i * 1.37);
        r = mix(r, 0.5 * shade, k);
        g = mix(g, 0.5 * shade, k);
        b = mix(b, 0.55 * shade, k);
      }
      attr.setXYZ(i, r, g, b);
    }
    attr.needsUpdate = true;
  }

  // ---------------------------------------------------------------------------
  // Per-frame animation
  // ---------------------------------------------------------------------------
  const CHANNEL_FLOWS = {
    vapor: ['evap', 'transport', 'seaEvap'],
    rain: ['precip', 'seaRain', 'inlandRain'],
    river: ['runoff', 'inlandRiver'],
    ground: ['infil', 'ground']
  };
  const cVapor = new T.Color('#ffb85c');
  const cVaporGuide = new T.Color('#ffd79a');
  const cEvap = new T.Color('#fff0d2');
  const cRiverLine = new T.Color('#d9f7ff');
  const cGround = new T.Color('#a8e6ff');
  const cGlint = new T.Color('#ffffff');
  const cRunoff = new T.Color('#cfefff');
  const tmpC = new T.Color();

  function channelGain(state, channel) {
    const ids = CHANNEL_FLOWS[channel];
    const emph = state.emphasis;
    if (emph && emph.length) return ids.some(id => emph.includes(id)) ? 1.25 : 0.2;
    const ch = state.flows || [];
    if (state.chapter === 0 || !ch.length) return 1;
    return ids.some(id => ch.includes(id)) ? 1 : 0.45;
  }

  function comet(sp, getP, u, n, du, size, color, alpha) {
    for (let j = 0; j < n; j += 1) {
      const uu = u - j * du;
      if (uu < 0) break;
      const f = smooth(0, 0.05, uu) * (1 - smooth(0.93, 1, uu));
      const k = 1 - j / n;
      const p = getP(uu);
      sp.push(p.x, p.y, p.z, size * (0.4 + 0.6 * k), color, alpha * f * Math.pow(k, 1.5));
    }
  }

  function updateClouds(t, state) {
    const reduce = reducedMotion.matches;
    clouds.forEach(c => {
      const span = c.x1 - c.x0;
      const p = reduce ? c.phase : (c.phase + (t * c.speed) / span) % 1;
      c.x = c.x0 + p * span;
      c.env = smooth(0, 0.14, p) * (1 - smooth(0.84, 1, p));
      const s = 0.6 + 0.4 * c.env;
      c.group.position.set(c.x, c.y + 0.1 * Math.sin(t * 0.3 + c.seed), c.z);
      c.group.scale.setScalar(s);
      c.mat.opacity = state.cloudOpacity * smooth(0, 0.6, c.env);
      c.mat.depthWrite = c.mat.opacity > 0.97;
      c.group.visible = state.cloudOpacity > 0.02 && c.env > 0.02;
    });
  }

  function updateOcean(t) {
    boats.forEach(boat => {
      const c = boat.userData.base;
      const ph = boat.userData.phase;
      boat.position.y = SEA + 0.02 + 0.015 * Math.sin(c.x * 1.6 - t * 1.5 + c.z * 0.25);
      boat.rotation.z = Math.sin(t * 1.1 + ph) * 0.05;
      boat.rotation.x = Math.cos(t * 0.9 + ph) * 0.03;
      boat.position.x = c.x + Math.sin(t * 0.15 + ph) * 0.1;
    });
    turbines.forEach((r, i) => { r.rotation.x = t * 1.6 + i; });
  }

  function waterAt(x, z) {
    if (x < coastX(z) - 0.15) return SEA;
    if (ellipseE(LAKE, x, z) < 0.95) return LAKE.level;
    if (ellipseE(POND, x, z) < 0.95) return POND.level;
    return null;
  }

  function updateRain(t, state) {
    const gain = channelGain(state, 'rain');
    const storm = state.chapter === 2 || state.chapter === 4 || state.chapter === 6;
    let n = 0;
    let rIdx = 0;
    const FALL = 1.25;
    const testing = (state.chapter === 4 || state.chapter === 6) && state.amount > 0 && state.amount < 1;
    const emitters = clouds.map(c => ({ x: c.x, y: c.y - 0.05, z: c.z, sx: c.sx * 0.5 * (0.6 + 0.4 * c.env), sz: c.sz * 0.5, drops: c.drops, env: c.env, seed: c.seed }));
    if (testing) emitters.push({ x: PLOT.x, y: 3.6, z: PLOT.z, sx: PLOT.w * 0.95, sz: PLOT.d * 0.95, drops: 60, env: 1, seed: 21, flat: true });
    const cam = camera.position;
    const { pos, alpha } = rainS;
    emitters.forEach(em => {
      for (let i = 0; i < em.drops && n < rainMax; i += 1) {
        const id = em.seed * 101 + i;
        if (hash(id * 1.7) > em.env * (storm ? 1 : 0.85)) continue;
        const ux2 = em.flat ? hash(id * 2.3) * 2 - 1 : hash(id * 2.3) + hash(id * 5.7) - 1;
        const uz2 = em.flat ? hash(id * 3.1) * 2 - 1 : hash(id * 3.1) + hash(id * 8.3) - 1;
        const x = em.x + ux2 * em.sx * 1.5;
        const z = em.z + uz2 * em.sz * 1.5;
        if (x < X0 + 0.08 || x > W / 2 - 0.08 || z < Z0 + 0.08 || z > FRONT - 0.08) continue;
        const water = waterAt(x, z);
        const floor = water !== null ? water + 0.01 : surfaceTop(x, z) + 0.01;
        const top = em.y;
        if (top - floor < 0.3) continue;
        const p = (hash(id * 4.9) + t / FALL) % 1;
        const y = top - p * (top - floor);
        const dc = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
        const len = Math.min(0.16 + 0.24 * smooth(50, 14, dc), y - floor + 0.001);
        const o = n * 6;
        pos[o] = x + 0.035;
        pos[o + 1] = y + len;
        pos[o + 2] = z;
        pos[o + 3] = x;
        pos[o + 4] = y;
        pos[o + 5] = z;
        alpha[n * 2] = 0;
        alpha[n * 2 + 1] = 0.85 * Math.min(1, 0.4 + gain) * smooth(0, 0.08, p);
        n += 1;
        if (water !== null && rIdx < rainMax && hash(id * 6.1) < 0.45) {
          const age = p / 0.28;
          if (age < 1) {
            const r = 0.03 + age * 0.2;
            dummy.position.set(x, water + 0.022, z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(r, 1, r);
            dummy.updateMatrix();
            ripples.setMatrixAt(rIdx, dummy.matrix);
            const k = 0.17 * (1 - age) * (1 - age) * Math.min(1, gain);
            tmpC.setRGB(k, k, k);
            ripples.setColorAt(rIdx, tmpC);
            rIdx += 1;
          }
        }
      }
    });
    rainS.geo.setDrawRange(0, n * 2);
    rainS.geo.attributes.position.needsUpdate = true;
    rainS.geo.attributes.aAlpha.needsUpdate = true;
    ripples.count = rIdx;
    ripples.instanceMatrix.needsUpdate = true;
    if (ripples.instanceColor) ripples.instanceColor.needsUpdate = true;
  }

  // Wind streaks drifting inland and a couple of bird flocks over the coast
  function updateAir(t, state) {
    const { pos, alpha } = windS;
    const gV = Math.min(1, channelGain(state, 'vapor'));
    for (let i = 0; i < WIND_N; i += 1) {
      const y = 2.4 + hash(i * 3.3) * 4.0;
      const z = Z0 + 0.4 + hash(i * 5.9) * (D - 0.8);
      const speed = 0.9 + hash(i * 7.7) * 0.8;
      const len = 0.5 + hash(i * 2.1) * 0.8;
      const p = (hash(i * 1.9) + (t * speed) / (W + 4)) % 1;
      const x = X0 - 1 + p * (W + 2);
      const o = i * 6;
      pos[o] = x;
      pos[o + 1] = y;
      pos[o + 2] = z;
      pos[o + 3] = x + len;
      pos[o + 4] = y + 0.02;
      pos[o + 5] = z;
      const a = 0.55 * Math.sin(Math.PI * p) * (0.5 + 0.5 * gV);
      alpha[i * 2] = 0;
      alpha[i * 2 + 1] = a;
    }
    windS.geo.setDrawRange(0, WIND_N * 2);
    windS.geo.attributes.position.needsUpdate = true;
    windS.geo.attributes.aAlpha.needsUpdate = true;

    const bp = birdS.pos;
    const ba = birdS.alpha;
    let b = 0;
    [[ux(0.3), 3.2, vz(0.25), 7], [ux(0.42), 3.8, vz(0.18), 7]].forEach(([cx, cy, cz, count], fi) => {
      const fx = cx + 1.2 * Math.sin(t * 0.07 + fi * 2);
      const fz = cz + 0.6 * Math.cos(t * 0.09 + fi);
      for (let k = 0; k < count; k += 1) {
        const x = fx + (hash(k * 3.1 + fi) - 0.5) * 0.9;
        const y = cy + (hash(k * 5.3 + fi) - 0.5) * 0.3;
        const z = fz + (hash(k * 7.9 + fi) - 0.5) * 0.6;
        const flap = 0.035 * Math.sin(t * 7 + k * 1.3);
        const s = 0.06;
        const o = b * 12;
        bp.set([x - s, y + flap, z, x, y, z, x, y, z, x + s, y + flap, z], o);
        ba.set([0.75, 0.75, 0.75, 0.75], b * 4);
        b += 1;
      }
    });
    birdS.geo.setDrawRange(0, b * 4);
    birdS.geo.attributes.position.needsUpdate = true;
    birdS.geo.attributes.aAlpha.needsUpdate = true;
  }

  function updateSprites(t, state) {
    spritesN.reset();
    spritesA.reset();
    const show = state.showFlows !== false;
    if (show) {
      const gV = channelGain(state, 'vapor');
      evapSources.forEach((s, si) => {
        for (let k = 0; k < 9; k += 1) {
          const id = si * 31 + k;
          const p = (hash(id * 1.3) + t / 3.4) % 1;
          const x = s[0] + (hash(id * 2.9) - 0.5) * 0.8 + 0.12 * Math.sin(t * 0.8 + id);
          const z = s[1] + (hash(id * 3.7) - 0.5) * 0.8;
          spritesA.push(x + p * 0.25, SEA + 0.05 + p * 2.3, z, 0.08 + 0.04 * (1 - p), cEvap, 0.9 * gV * Math.sin(Math.PI * p) * (1 - 0.5 * p));
        }
      });
      vaporPaths.forEach((curve, pi) => {
        const main = pi === 1;
        const wgt = main || gV > 1 ? 1 : 0.5;
        for (let k = 0; k < 40; k += 1) {
          const u = (k + 0.5) / 40;
          if (k % 3 === 2) continue;
          curve.getPointAt(u, tmpV);
          spritesN.push(tmpV.x, tmpV.y, tmpV.z, 0.06, cVaporGuide, (main ? 0.3 : 0.14) * gV * smooth(0, 0.08, u) * (1 - smooth(0.9, 1, u)));
        }
        const heads = main ? 3 : 1;
        const period = main ? 11 : 13;
        for (let h = 0; h < heads; h += 1) {
          const u = (t / period + h / heads + pi * 0.23) % 1;
          comet(spritesN, uu => curve.getPointAt(uu, tmpV), u, 26, 0.007, (main ? 0.27 : 0.17) * (gV > 1 ? 1.2 : 1), cVapor, Math.min(1, gV) * wgt);
        }
      });
      const gR = channelGain(state, 'river');
      for (let h = 0; h < 30; h += 1) {
        const lane = [-0.45, 0, 0.45][h % 3];
        const tt = (t / 15 + h / 30 + hash(h * 5.1) * 0.02) % 1;
        const u = (tt + 0.1 * Math.sin(Math.PI * tt)) * U_END;
        const n = Math.round(6 + 10 * (u / U_END));
        const du = 0.0035 + 0.0045 * (u / U_END);
        const size = 0.06 + 0.06 * (u / U_END);
        for (let j = 0; j < n; j += 1) {
          const uu = u - j * du;
          if (uu < 0) break;
          const p = riverPoint(uu, lane);
          const f = smooth(0, 0.03, uu) * (1 - smooth(U_MOUTH, U_END, uu));
          const k = 1 - j / n;
          spritesA.push(p.x, p.y + 0.012, p.z, size * (0.5 + 0.5 * k), cRiverLine, 0.75 * gR * f * Math.pow(k, 1.2));
        }
      }
      for (let k = 0; k < 14; k += 1) {
        const p = (hash(k * 3.3) + t / 6) % 1;
        const base = river.at(U_MOUTH);
        const spread = (hash(k * 8.1) - 0.5) * 1.2 * p;
        spritesA.push(base.x - p * 1.3, SEA + 0.025, base.z + spread, 0.05, cRiverLine, 0.35 * gR * Math.sin(Math.PI * p));
      }
      STREAMS.forEach((s, si) => {
        for (let h = 0; h < 3; h += 1) {
          const u = (t / (8 + si) + h / 3 + si * 0.2) % 1;
          comet(spritesA, uu => { const p = s.line.at(uu); return { x: p.x, y: s.bed(uu) + 0.05, z: p.z }; }, u, 7, 0.022, 0.035, cRiverLine, 0.7 * gR);
        }
      });
      const gG = channelGain(state, 'ground') * smooth(0.02, 0.2, frontFacing);
      if (gG > 0.01) groundPaths.forEach((gp, pi) => {
        for (let k = 0; k < 46; k += 1) {
          if (k % 2) continue;
          gp.curve.getPointAt(k / 46, tmpV);
          spritesN.push(tmpV.x, tmpV.y, tmpV.z, 0.03, cGround, 0.2 * gG);
        }
        for (let h = 0; h < gp.heads; h += 1) {
          const u = (t / gp.period + h / gp.heads + pi * 0.17) % 1;
          comet(spritesN, uu => gp.curve.getPointAt(uu, tmpV), u, 14, 0.012, 0.15, cGround, Math.min(1, gG));
        }
      });
      if ((state.chapter === 4 || state.chapter === 6) && state.amount > 0) {
        const paved = state.selected === 'pavement';
        plotRunoff.forEach((curve, pi) => {
          const heads = paved ? 5 : 1;
          for (let h = 0; h < heads; h += 1) {
            const u = (t / 3.2 + h / heads + pi * 0.31) % 1;
            comet(spritesN, uu => {
              curve.getPointAt(uu, tmpV);
              return { x: tmpV.x, y: heightAt(tmpV.x, tmpV.z) + 0.07, z: tmpV.z };
            }, u, 9, 0.025, 0.08, cRunoff, paved ? 0.95 : 0.45);
          }
        });
      }
    }
    for (let k = 0; k < 22; k += 1) {
      const x = X0 + 0.6 + hash(k * 4.1) * 6.4;
      const z = Z0 + 0.5 + hash(k * 6.7) * (D - 1);
      if (x > coastX(z) - 0.3) continue;
      const p = (hash(k * 2.2) + t / (2.2 + hash(k) * 2)) % 1;
      spritesA.push(x + p * 0.3, SEA + 0.03, z, 0.05, cGlint, 0.35 * Math.pow(Math.sin(Math.PI * p), 3));
    }
    spritesN.commit();
    spritesA.commit();
  }

  // ---------------------------------------------------------------------------
  // Hover
  // ---------------------------------------------------------------------------
  const pickTargets = [cutawayMesh, seaColumn, ...cloudPickables, ...boatPickables, ...villagePickables, ...cityGroup.children, lake, pond, riverMesh, ...streamMeshes, ocean, pineLo, pineHi, crowns, landMesh];
  function classifyHit(hit) {
    const type = hit.object.userData.pickType;
    const p = hit.point;
    if (type === 'cutaway') {
      const st = strataAt(clamp(p.x, X0, W / 2), clamp(p.z, Z0, FRONT));
      if (st.land < 0.5) return p.y >= st.aqB ? 'seabed' : (p.y >= st.imB ? 'impermeable' : 'bedrock');
      if (p.y >= st.soilB) return 'soil';
      if (Math.abs(p.y - st.wt) < 0.05) return 'watertable';
      if (p.y >= st.aqB) return 'aquifer';
      if (p.y >= st.imB) return 'impermeable';
      return 'bedrock';
    }
    if (type === 'land') {
      if (p.y > snowLine(latest) - 0.25) return 'glacier';
      if (ellipseE(LAKE, p.x, p.z) < 2.6) return 'lake';
      if (ellipseE(POND, p.x, p.z) < 1.5) return 'reservoir';
      if (p.x > ridgeX(p.z) + 0.9 && p.y < 2.0) return 'basin';
      if (p.y > 1.5) return 'mountain';
      if (p.x < coastX(p.z) + 0.5) return 'coast';
      if (inVillage(p.x, p.z)) return 'village';
      const r = river.near(p.x, p.z, 0.5);
      if (r.d < widthAt(r.x) + 0.12) return 'river';
      if (farmAt(p.x, p.z) || roadDist(p.x, p.z) < 0.1) return 'farmland';
      return p.x > ux(0.548) ? 'forest' : 'farmland';
    }
    if (type === 'river' && p.x > ridgeX(p.z)) return 'river';
    return type || null;
  }
  let hoverThrottle = 0;
  function handleHover(event) {
    if (!onHover || drag) return;
    if (cameraMoving()) {
      onHover(null);
      return;
    }
    const now = performance.now();
    if (now - hoverThrottle < 36) return;
    hoverThrottle = now;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerNDC.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(pickTargets, false).filter(h => h.object.visible !== false && (h.object.parent?.visible !== false));
    if (!hits.length) {
      onHover(null);
      return;
    }
    onHover(classifyHit(hits[0]), event.clientX, event.clientY);
  }

  function size() {
    if (!host.clientWidth || !host.clientHeight) return;
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    const px = renderer.getDrawingBufferSize(new T.Vector2()).y / (2 * Math.tan((camera.fov * Math.PI) / 360));
    spriteSystems.forEach(s => { s.material.uniforms.uPx.value = px; });
    if (latest) draw(latest);
  }
  new ResizeObserver(size).observe(host);
  size();

  const POL_MIN = 0.3;
  const POL_MAX = 1.5;
  function clampTarget() {
    target.tx = clamp(target.tx, X0 - 0.5, W / 2 + 0.5);
    target.tz = clamp(target.tz, Z0 - 0.5, FRONT + 0.5);
    target.ty = clamp(target.ty, BOTTOM + 0.4, 4.5);
    target.dist = clamp(target.dist, 4.5, 44);
    target.pol = clamp(target.pol, POL_MIN, POL_MAX);
  }
  function panBy(dx, dy) {
    const h = renderer.domElement.clientHeight || 800;
    const s = (2 * view.dist * Math.tan((camera.fov * Math.PI) / 360)) / h;
    const az = view.az;
    const flat = smooth(1.3, 0.85, view.pol);
    target.tx -= Math.cos(az) * dx * s;
    target.tz += Math.sin(az) * dx * s;
    target.tx -= Math.sin(az) * dy * s * flat;
    target.tz -= Math.cos(az) * dy * s * flat;
    target.ty += dy * s * (1 - flat);
    clampTarget();
  }
  const zoomPickTargets = () => [landMesh, cutawayMesh, seaColumn, ocean, lake];
  function pickPoint(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hit = raycaster.intersectObjects(zoomPickTargets(), false)[0];
    return hit ? hit.point : null;
  }
  const canvasEl = renderer.domElement;
  canvasEl.addEventListener('contextmenu', event => event.preventDefault());
  canvasEl.addEventListener('pointerdown', event => {
    const pan = event.shiftKey || event.button === 1 || event.button === 2;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, pan };
    try { canvasEl.setPointerCapture(event.pointerId); } catch { /* synthetic pointer */ }
    camTween = 0;
    onHover?.(null);
  });
  canvasEl.addEventListener('pointermove', event => {
    if (drag && drag.id === event.pointerId) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (drag.pan || event.shiftKey) panBy(dx, dy);
      else {
        target.az -= dx * 0.0058;
        target.pol = clamp(target.pol - dy * 0.0048, POL_MIN, POL_MAX);
      }
      drag.x = event.clientX;
      drag.y = event.clientY;
      redraw();
      return;
    }
    handleHover(event);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvasEl.addEventListener(name, () => { drag = null; });
  }
  canvasEl.addEventListener('pointerleave', () => onHover?.(null));
  canvasEl.addEventListener('wheel', event => {
    event.preventDefault();
    onHover?.(null);
    let dy = event.deltaY;
    if (event.deltaMode === 1) dy *= 16;
    else if (event.deltaMode === 2) dy *= 400;
    if (event.shiftKey && !event.ctrlKey) {
      panBy(-(event.deltaX || 0), -dy);
      camTween = 0;
      redraw();
      return;
    }
    const factor = Math.exp(clamp(dy, -240, 240) * (event.ctrlKey ? 0.012 : 0.0016));
    const nd = clamp(target.dist * factor, 4.5, 44);
    const real = nd / target.dist;
    const p = pickPoint(event.clientX, event.clientY);
    if (p && real < 1) {
      const k = 1 - real;
      target.tx += (p.x - target.tx) * k;
      target.ty += (p.y - target.ty) * k;
      target.tz += (p.z - target.tz) * k;
    } else if (real > 1) {
      const k = Math.min(1, (real - 1) * 0.8);
      target.tx += (views.overview.tx - target.tx) * k;
      target.ty += (views.overview.ty - target.ty) * k;
      target.tz += (views.overview.tz - target.tz) * k;
    }
    target.dist = nd;
    clampTarget();
    camTween = 0;
    redraw();
  }, { passive: false });

  function draw(state) {
    latest = state;
    const reduce = reducedMotion.matches;
    const emph = state.emphasis || [];
    const wantGround = emph.includes('ground') || emph.includes('infil');
    if (wantGround !== groundFocus) {
      groundFocus = wantGround;
      target = { ...(groundFocus ? views.ground : views[chapterView[currentChapter]] || views.overview) };
      target.az += Math.round((view.az - target.az) / (Math.PI * 2)) * Math.PI * 2;
      camTween = reduce ? 0 : 48;
      if (reduce) view = { ...target };
    }
    const k = reduce ? 1 : (camTween > 0 ? 0.085 : 0.14);
    view.az += (target.az - view.az) * k;
    view.pol += (target.pol - view.pol) * k;
    view.dist += (target.dist - view.dist) * k;
    view.tx += (target.tx - view.tx) * k;
    view.ty += (target.ty - view.ty) * k;
    view.tz += (target.tz - view.tz) * k;
    if (camTween > 0) camTween -= 1;
    applyCamera();
    frontFacing = faceFacing(CUT_FACES[0]);

    const t = (state.ambientClock || 0) * 0.001;
    paintSnow(state);
    updateClouds(t, state);
    updateOcean(t);
    updateRain(t, state);
    updateAir(t, state);
    updateSprites(t, state);

    const dimK = groundFocus ? 0.62 : 1;
    landMat.color.setScalar(dimK);
    dimMats.forEach(m => m.color.copy(m.userData.base).multiplyScalar(dimK));
    strataMat.uniforms.uGlow.value = groundFocus ? 0.75 + 0.25 * Math.sin(t * 2) : 0;

    const showFlows = state.showFlows !== false;
    const active = new Set(state.flows || []);
    const visible = new Set(state.visibleFlows || state.flows || []);
    const showAllTypes = state.chapter === 3 || state.chapter === 10;
    const emphSet = new Set(emph);
    flows.forEach(flow => {
      const inChapter = state.chapter !== 0 && (active.has(flow.id) || visible.has(flow.id) || (showAllTypes && (!flow.extra || state.chapter === 3)));
      const onFront = flow.id === 'infil' || flow.id === 'ground';
      const vis = showFlows && (inChapter || emphSet.has(flow.id)) && (!onFront || frontFacing > 0.08);
      flow.tube.visible = flow.arrow.visible = vis;
      let op = active.has(flow.id) || showAllTypes ? 0.8 : 0.3;
      if (emphSet.size) op = emphSet.has(flow.id) ? 0.95 : 0.1;
      flow.drawMat.opacity = op;
    });

    const isEn = state.lang === 'en';
    const showFlowLabels = state.showLabels && showFlows;
    for (const el of labels.children) {
      if (el.dataset.region) {
        const r = regionDefs[Number(el.dataset.region)];
        el.firstChild.textContent = isEn ? r.en : r.zh;
        place(el, r.at, Boolean(state.showLabels && state.chapter === 3 && !emphSet.size));
        continue;
      }
      const flow = flows.find(f => f.id === el.dataset.flow);
      const wanted = showFlowLabels && flow && flow.tube.visible && (emphSet.size ? emphSet.has(flow.id) : (active.has(flow.id) || showAllTypes || state.chapter === 2));
      el.classList.toggle('dim', Boolean(wanted && !emphSet.size && !active.has(flow.id) && !showAllTypes));
      place(el, flow ? flow.anchor : v3(0, 0, 0), Boolean(wanted));
    }
    updateTags(state, isEn);

    if (state.highlight && storePos[state.highlight]) {
      hlSprite.visible = true;
      hlSprite.position.copy(storePos[state.highlight]);
      const map = isEn ? {
        ocean: 'Ocean Water', glacier: 'Glaciers & Snow', ground: 'Groundwater', permafrost: 'Permafrost', lake: 'Lakes',
        soil: 'Soil Moisture', atmos: 'Atmosphere', swamp: 'Wetlands', river: 'Rivers', bio: 'Biological Water'
      } : {
        ocean: '海洋水', glacier: '冰川与积雪', ground: '地下水', permafrost: '永冻土底冰', lake: '湖泊水',
        soil: '土壤水', atmos: '大气水', swamp: '沼泽水', river: '河流水', bio: '生物水'
      };
      const tagKey = `${state.lang || 'zh'}:${state.highlight}`;
      if (hlSprite.userData.kind !== tagKey) {
        const next = caption(map[state.highlight], '#9fdcf2', 300);
        hlSprite.material.map.dispose();
        hlSprite.material.map = next.material.map;
        hlSprite.material.needsUpdate = true;
        hlSprite.userData.kind = tagKey;
      }
    } else hlSprite.visible = false;

    const urban = state.chapter === 6;
    const cityTarget = urban ? (state.selected === 'pavement' ? 1 : 0.62) : 0;
    cityK += (cityTarget - cityK) * (reduce ? 1 : 0.08);
    cityGroup.visible = cityK > 0.02;
    if (cityGroup.visible) layoutCity(cityK, state.selected === 'grass');
    pavement.visible = (state.chapter === 4 || state.chapter === 6) && state.selected === 'pavement';
    sponge.visible = state.chapter === 6 && state.selected === 'grass';
    renderer.render(scene, camera);
  }

  applyCamera();

  const api = {
    visible: () => true,
    settling: () => cameraMoving() || Math.abs(cityK - (latest && latest.chapter === 6 ? (latest.selected === 'pavement' ? 1 : 0.62) : 0)) > 0.01,
    focus(chapter, reset, instant) {
      currentChapter = chapter;
      const key = groundFocus ? 'ground' : reset ? 'overview' : (chapterView[chapter] || 'overview');
      target = { ...(views[key] || views.overview) };
      target.az += Math.round((view.az - target.az) / (Math.PI * 2)) * Math.PI * 2;
      camTween = instant ? 0 : 48;
      if (instant) view = { ...target };
    },
    view(next, instant) {
      if (next) {
        Object.assign(target, next);
        clampTarget();
        camTween = 0;
        if (instant) view = { ...target };
      }
      return { ...target };
    },
    resize: size,
    render: draw
  };
  if (/[?&]debug\b/.test(location.search)) window.__sandbox = { api, views, scene, camera };
  return api;
};
