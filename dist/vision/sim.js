(() => {
  'use strict';
  const VS = (window.VS = window.VS || {});
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  VS.clamp = clamp; VS.hash = hash; VS.rng = rng;

  /* 零件：金属垫圈，外径 24 mm、内径 10 mm；相机视野 32 mm × 32 mm */
  const R = 12, RI = 5, FOV = 32, EDGE = .35;
  VS.GEO = { R, RI, FOV };
  /* 本课件的缺陷标准（教学示例） */
  VS.STD = { scratch: 2.0, stain: 1.5, notch: .3 };
  VS.TYPE = { scratch: '划痕', stain: '油污', notch: '缺口' };

  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const segDist = (x, y, s) => {
    const dx = Math.cos(s.ang), dy = Math.sin(s.ang);
    const px = x - s.x, py = y - s.y;
    const t = clamp(px * dx + py * dy, -s.len / 2, s.len / 2);
    return Math.hypot(px - t * dx, py - t * dy);
  };
  VS.segDist = segDist;
  VS.inPart = (p, x, y) => {
    const rr = Math.hypot(x, y);
    if (rr > R || rr < RI) return false;
    const n = p.notch;
    if (n) {
      const half = n.w / 2 / R, d = angDiff(Math.atan2(y, x), n.ang);
      if (Math.abs(d) < half) { const q = d / half; if (rr > R - n.depth * Math.sqrt(1 - q * q)) return false; }
    }
    return true;
  };

  /* 某一点在相机里有多亮（0～255）。L.mode：top 正上方漫射光，low 低角度侧光，back 背光，eye 放大镜下人眼观察 */
  /* ring 低角度环形光：一圈光从四周低角度照来，划痕的方向不再影响亮度 */
  function shade(p, x, y, L) {
    const rad = Math.PI / 180, az = (L.az || 0) * rad, elev = L.elev == null ? 20 : L.elev;
    const low = L.mode === 'low' || L.mode === 'ring';
    if (!VS.inPart(p, x, y)) {
      if (L.mode === 'back') return 232;
      if (low) return 16 + elev * .2;
      return 44 + 4 * Math.sin(x * 3.1) * Math.sin(y * 2.3);
    }
    if (L.mode === 'back') return 10;
    const rr = Math.hypot(x, y), th = Math.atan2(y, x);
    const tex = .6 * Math.sin(rr * 7.3 + p.ph) + .4 * Math.sin(rr * 23 + p.ph * 2);
    const edge = rr > R - EDGE || rr < RI + EDGE;
    let v;
    if (low) {
      if (edge) { const face = L.mode === 'ring' ? .5 : rr > R - EDGE ? Math.cos(th - az) : -Math.cos(th - az); v = 60 + 150 * Math.max(0, face); }
      else v = 22 + elev * .9 + 4 * tex;
    } else {
      v = edge ? 118 : 165 + 7 * tex - 10 * (rr - RI) / (R - RI);
    }
    for (const s of p.scratches) {
      if (segDist(x, y, s) > s.w / 2) continue;
      if (low) v += 170 * (L.mode === 'ring' ? .64 : Math.abs(Math.sin(s.ang - az))) * clamp((65 - elev) / 50);
      else if (L.mode === 'eye') v += 60;
      else v -= 10;
    }
    for (const s of p.stains) {
      const d = Math.hypot(x - s.x, y - s.y);
      if (d >= s.r) continue;
      const k = clamp((1 - d / s.r) * 3);
      v -= (low ? 22 : 80) * k;
    }
    return v;
  }

  /* 拍一张 N × N 的灰度图。每个像素取它覆盖区域的平均亮度，再叠加传感器噪声 */
  const cache = new Map();
  VS.render = (p, L, N) => {
    const key = `${p.id}|${L.mode}|${L.elev}|${L.az}|${N}`;
    if (cache.has(key)) return cache.get(key);
    const px = new Float32Array(N * N), mm = FOV / N;
    const ss = N <= 96 ? 4 : N <= 160 ? 3 : 2;
    const seed = (p.seed || 1) * 7 + (L.mode === 'low' ? 3 : L.mode === 'back' ? 5 : 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let acc = 0;
      for (let b = 0; b < ss; b++) for (let a = 0; a < ss; a++) {
        const x = -FOV / 2 + (i + (a + .5) / ss) * mm, y = FOV / 2 - (j + (b + .5) / ss) * mm;
        acc += shade(p, x, y, L);
      }
      const k = j * N + i;
      px[k] = clamp(acc / (ss * ss) + (hash(k, seed) - .5) * 10, 0, 255);
    }
    const img = { N, mm, px, L: { ...L } };
    cache.set(key, img);
    if (cache.size > 400) cache.delete(cache.keys().next().value);
    return img;
  };
  VS.GOLDEN = { id: 'golden', seed: 99, ph: 0, scratches: [], stains: [], notch: null };
  VS.px = (img, x, y) => { const i = Math.floor((x + FOV / 2) / img.mm), j = Math.floor((FOV / 2 - y) / img.mm); return [i, j]; };

  /* 和标准件逐像素相减：差值超过灰度阈值的像素算“可疑像素”，再把相连的可疑像素合成区域，量出每个区域的最长尺寸 */
  VS.inspect = (img, gold, { gray = 35 } = {}) => {
    const N = img.N, mm = img.mm, mask = new Uint8Array(N * N);
    const r0 = RI - .6, r1 = R + .6;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -FOV / 2 + (i + .5) * mm, y = FOV / 2 - (j + .5) * mm, rr = Math.hypot(x, y);
      if (rr < r0 || rr > r1) continue;
      const k = j * N + i;
      if (Math.abs(img.px[k] - gold.px[k]) > gray) mask[k] = 1;
    }
    /* 细划痕在像素里时明时暗，会断成几截；先把可疑像素向外扩一格，让断开的小段连成一个区域 */
    const grow = new Uint8Array(N * N);
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = j * N + i;
      if (mask[k - N - 1] | mask[k - N] | mask[k - N + 1] | mask[k - 1] | mask[k] | mask[k + 1] | mask[k + N - 1] | mask[k + N] | mask[k + N + 1]) grow[k] = 1;
    }
    const seen = new Uint8Array(N * N), comps = [], st = [];
    for (let k0 = 0; k0 < N * N; k0++) {
      if (!grow[k0] || seen[k0]) continue;
      st.length = 0; st.push(k0); seen[k0] = 1;
      const mn = [1e9, 1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9, -1e9];
      let n = 0, i0 = 1e9, i1 = -1, j0 = 1e9, j1 = -1;
      while (st.length) {
        const k = st.pop(), i = k % N, j = (k / N) | 0;
        n += mask[k];
        const pr = [i, j, (i + j) * Math.SQRT1_2, (i - j) * Math.SQRT1_2];
        for (let d = 0; d < 4; d++) { if (pr[d] < mn[d]) mn[d] = pr[d]; if (pr[d] > mx[d]) mx[d] = pr[d]; }
        if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const a = i + di, b = j + dj;
          if (a < 0 || b < 0 || a >= N || b >= N) continue;
          const q = b * N + a;
          if (grow[q] && !seen[q]) { seen[q] = 1; st.push(q); }
        }
      }
      let ext = 0;
      for (let d = 0; d < 4; d++) ext = Math.max(ext, mx[d] - mn[d] + 1);
      comps.push({ n, len: Math.max(1, ext - 2) * mm, box: [i0 + 1, j0 + 1, i1 - 1, j1 - 1] });
    }
    comps.sort((a, b) => b.len - a.len);
    return { mask, comps, score: comps.length ? comps[0].len : 0, N, mm };
  };
  /* 一种或两种打光各拍一张，合并结果 */
  VS.check = (p, { lights, N = 128, gray = 35 }) => {
    const res = lights.map((L) => VS.inspect(VS.render(p, L, N), VS.render(VS.GOLDEN, L, N), { gray }));
    const score = Math.max(...res.map((r) => r.score));
    return { res, score };
  };

  /* 按标准判定的“正确答案” */
  VS.truth = (p) => {
    const found = [];
    p.scratches.forEach((s) => found.push({ type: 'scratch', size: s.len, ng: s.len >= VS.STD.scratch, txt: `划痕长 ${s.len.toFixed(1)} mm` }));
    p.stains.forEach((s) => found.push({ type: 'stain', size: s.r * 2, ng: s.r * 2 >= VS.STD.stain, txt: `油污直径 ${(s.r * 2).toFixed(1)} mm` }));
    if (p.notch) found.push({ type: 'notch', size: p.notch.w, ng: p.notch.depth >= VS.STD.notch, txt: `缺口宽 ${p.notch.w.toFixed(1)} mm、深 ${p.notch.depth.toFixed(1)} mm` });
    const bad = found.filter((f) => f.ng);
    return { ng: bad.length > 0, found, bad, main: (bad[0] || found[0] || null) };
  };

  /* 生成零件 */
  let uid = 0;
  VS.part = (o = {}) => {
    const seed = o.seed != null ? o.seed : ++uid * 13 + 5;
    return Object.assign({ id: 'p' + (++uid), seed, ph: hash(seed, 3) * 6.28, scratches: [], stains: [], notch: null }, o);
  };
  const scratchAt = (r, len, w = .13) => {
    const th = r() * Math.PI * 2, rr = 7.6 + r() * 1.8;
    return { x: Math.cos(th) * rr, y: Math.sin(th) * rr, ang: th + Math.PI / 2 + (r() - .5) * 1.1, len, w };
  };
  const stainAt = (r, d) => { const th = r() * Math.PI * 2, rr = 7 + r() * 3; return { x: Math.cos(th) * rr, y: Math.sin(th) * rr, r: d / 2 }; };
  VS.makeSet = (seed, n) => {
    const r = rng(seed), out = [];
    for (let k = 0; k < n; k++) {
      const u = r(), p = VS.part({ seed: seed * 101 + k });
      if (u < .4) {
        const v = r();
        if (v < .38) p.scratches.push(scratchAt(r, .7 + r() * 1.15, .11));
        else if (v < .7) p.stains.push(stainAt(r, .5 + r() * .75));
        else if (v < .85) p.stains.push(stainAt(r, .35 + r() * .2));
      } else if (u < .62) p.scratches.push(scratchAt(r, 2.1 + r() * 3.8, .1 + r() * .06));
      else if (u < .8) p.stains.push(stainAt(r, 1.6 + r() * 2));
      else p.notch = { ang: r() * Math.PI * 2, w: .7 + r() * 1.9, depth: .5 + r() * .7 };
      out.push(p);
    }
    return out;
  };

  /* 课件里固定使用的零件 */
  VS.DEMO = VS.part({ id: 'demo', seed: 7, ph: 1.3,
    scratches: [{ x: -5.6, y: 6.4, ang: -.55, len: 3.6, w: .14 }],
    stains: [{ x: 7.4, y: 4.6, r: 1.2 }],
    notch: { ang: -1.05, w: 1.8, depth: .9 } });
  VS.SCRATCH_ONLY = VS.part({ id: 'scr', seed: 9, ph: .4, scratches: [{ x: 3.4, y: 7.6, ang: .2, len: 2.8, w: .13 }] });
})();
