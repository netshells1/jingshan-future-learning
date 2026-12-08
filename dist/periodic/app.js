(() => {
  'use strict';

  const E = window.ELEMENTS;
  E.forEach((e) => { e.shellArr = Object.values(e.shells); });
  const el = (z) => E[z - 1];
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const CATS = [
    ['alkali', '碱金属', '#e8734f'], ['alkaline', '碱土金属', '#d6b088'], ['transition', '过渡金属', '#4f86d9'],
    ['post', '其他金属', '#4ba2b6'], ['metalloid', '类金属', '#5db57b'], ['nonmetal', '其他非金属', '#8cc6ee'],
    ['halogen', '卤素', '#b4a1e6'], ['noble', '稀有气体', '#d7dbe2'], ['lanthanide', '镧系元素', '#7c78df'],
    ['actinide', '锕系元素', '#a364c8'],
  ];
  const CAT = Object.fromEntries(CATS.map(([k, name, color]) => [k, { name, color, n: E.filter((e) => e.cat === k).length }]));
  const METAL = new Set(['alkali', 'alkaline', 'transition', 'post', 'lanthanide', 'actinide']);
  const LIGHT_INK = new Set(['alkaline', 'nonmetal', 'noble', 'halogen']);

  const fmtNum = (v, d = 2) => (v >= 100 ? Math.round(v) : +v.toFixed(d)).toLocaleString('zh-CN');
  const fmtK = (v) => String(v >= 100 ? Math.round(v) : +v.toFixed(1));
  const PROPS = {
    r: { label: '原子半径', unit: 'pm', rule: '左下大，右上小', fmt: (v) => `${v}`,
      note: '这里用共价半径：两个相同原子以单键相连时核间距的一半。缺少测量值的元素以玻璃框表示。',
      caption: '同一周期从左到右，原子逐渐变小' },
    eneg: { label: '电负性', unit: '', rule: '右上强，左下弱', fmt: (v) => v.toFixed(2),
      note: '鲍林电负性：原子在化学键里吸引电子的能力。多数稀有气体没有可比的数值。',
      caption: '越靠右上角，原子越会“抢”电子' },
    ie: { label: '第一电离能', unit: 'kJ/mol', rule: '右上高，左下低', fmt: (v) => fmtNum(v),
      note: '第一电离能：从气态原子中拿走一个最外层电子需要的能量。数值越高，电子被抓得越牢。',
      caption: '每个周期的电离能峰顶，都是一种稀有气体' },
    mp: { label: '熔点', unit: 'K', rule: '中部最高', fmt: (v) => fmtNum(v, 1),
      note: '熔点：一个标准大气压下固体开始熔化的温度。碳在常压下直接升华，这里沿用常用的参考值。',
      caption: '碳和钨，站在熔点的最高处' },
    d: { label: '密度', unit: 'g/cm³', rule: '第 6 周期中部最重', fmt: (v) => v < .01 ? v.toExponential(1) : fmtNum(v, 2),
      note: '密度：常温常压下单位体积的质量。气体的数值极小，柱子几乎贴着地面。',
      caption: '最密的元素藏在第 6 周期中部：锇和铱' },
  };
  Object.entries(PROPS).forEach(([k, p]) => {
    const vals = E.map((e) => e[k]).filter((v) => v != null);
    p.min = Math.min(...vals);
    p.max = Math.max(...vals);
    p.count = vals.length;
    p.top = E.filter((e) => e[k] === p.max)[0];
  });

  const STATE_NAME = { solid: '固态', liquid: '液态', gas: '气态', unk: '未知' };
  function stateAt(e, T) {
    if (e.mp == null && e.bp == null) return 'unk';
    if (e.mp != null && T < e.mp) return 'solid';
    if (e.bp != null && T >= e.bp) return 'gas';
    return 'liquid';
  }
  const yearLabel = (y) => y === 0 ? '古代' : `${y} 年`;
  const YEAR_MIN = 1600;
  const YEAR_MAX = 2016;
  const discovered = (e, year) => year >= YEAR_MIN && e.y <= year;

  /* ---------- 章节 ---------- */
  const CHAPTERS = [
    {
      kicker: 'MAPPING THE ELEMENTS', title: '认识周期表', by: '门捷列夫，1869 年', mode: 'class', layout: 'long',
      explain: '把 118 种元素按原子序数——原子核里的质子数——从小到大排开，每当化学性质开始重复就另起一行。于是性质相近的元素落进同一列，称为“族”；每一行称为“周期”。颜色代表元素类别：左边多是活泼金属，右边是非金属，最右一列是几乎不参与反应的稀有气体。',
      tasks: [['legend', '点一下右侧图例，看看这一类元素分布在哪里'], ['pick', '点击任意一个元素，打开它的特写']],
      quick: [['突出碱金属', () => setCat('alkali')], ['突出稀有气体', () => setCat('noble')], ['金的特写', () => openCloseup(79)]],
    },
    {
      kicker: 'SHELLS AND PERIODS', title: '电子层与周期', by: '玻尔，1913 年', mode: 'class', layout: 'rings',
      explain: '玻尔提出，电子在原子核外一层一层排布。元素所在的周期数，恰好等于它的电子层数：第 1 周期的氢和氦只有 1 层，第 3 周期的钠有 3 层。把每个周期绕成一圈，就得到同心环——越靠外的圈，电子层越多，容纳的元素也越多。',
      tasks: [['na', '打开钠原子，数一数它有几层电子'], ['backlong', '切回长式表，把“第几圈”和“第几行”对照起来']],
      quick: [['钠原子', () => openCloseup(11)], ['钾原子', () => openCloseup(19)], ['氯原子', () => openCloseup(17)], ['长式表', () => setLayout('long')]],
    },
    {
      kicker: 'SIZE AND PULL', title: '原子半径与电负性', by: '鲍林，1932 年', mode: 'trend', layout: 'long', prop: 'r',
      explain: '柱子的高度代表原子半径。同一周期从左到右，核电荷增加而电子层数不变，原子核把电子拉得更紧，原子随之变小；同一族从上到下，电子层增多，原子变大。电负性的规律正好相反：越往右上，原子争夺电子的能力越强，氟最强。',
      tasks: [['eneg', '切换到“电负性”，看柱子的高低怎样翻转'], ['side', '从侧面看，找出最高的那根柱子']],
      quick: [['原子半径', () => setProp('r')], ['电负性', () => setProp('eneg')], ['从侧面看', () => { flyTo('side'); markTask('side'); }], ['氟', () => select(9)]],
    },
    {
      kicker: 'THE PERIODIC LAW', title: '电离能的锯齿', by: '元素周期律', mode: 'trend', layout: 'long', prop: 'ie',
      explain: '第一电离能是拿走一个最外层电子需要的能量。沿原子序数看，它一次次爬升到稀有气体的峰顶，又在下一个碱金属处骤然跌落，像一排锯齿。这种“重复”就是周期律：元素性质随原子序数周期性地变化。细看还有小台阶，比如氧比氮略低。',
      tasks: [['he', '找到氦——第一电离能最高的元素'], ['no', '比较氮和氧：氧为什么反而更低？']],
      quick: [['氦', () => select(2)], ['氮', () => select(7)], ['氧', () => select(8)], ['熔点', () => setProp('mp')]],
    },
    {
      kicker: 'AT ONE ATMOSPHERE', title: '物态与温度', by: '一个标准大气压下', mode: 'temp', layout: 'long', T: 298,
      explain: '拖动温度条，每种元素会按自己的熔点和沸点，变成固体、液体或气体。灰色方块是固体，亮蓝色是液体，冒着粒子的玻璃块是气体；暗色玻璃框表示缺少测量数据。温度足够高时，固态金属会发出炽热的光。',
      tasks: [['cold', '降到液氮温度 77 K，看看还有哪些元素是气体'], ['hot', '升到铁的熔点 1811 K 以上，观察金属发光']],
      quick: [['液氮 77 K', () => setT(77)], ['室温 298 K', () => setT(298)], ['30 ℃ · 303 K', () => setT(303)], ['太阳表面 5800 K', () => setT(5800)]],
    },
    {
      kicker: 'FROM ANTIQUITY TO 2016', title: '元素发现史', by: '从古代到 2016 年', mode: 'disc', layout: 'long', year: 1869,
      explain: '沿时间轴回看：古人已经会使用金、银、铜、铁等元素；18、19 世纪的化学分离、电解与光谱分析让新元素成批出现；20 世纪以后，最重的元素只能在反应堆和加速器里人工合成。2016 年，第七周期最后四种元素正式命名。',
      tasks: [['play', '点击播放，看元素一个个被点亮'], ['y1869', '回到 1869 年，看门捷列夫手里有多少种元素']],
      quick: [['播放', () => play(true)], ['1869 门捷列夫', () => setYear(1869)], ['1898 稀有气体', () => setYear(1898)], ['2016', () => setYear(2016)]],
    },
    {
      kicker: 'MORE THAN ONE SHAPE', title: '螺旋与同心环', by: '本菲，1964 年', mode: 'class', layout: 'spiral',
      explain: '周期表也可以画成一条连续的螺旋：每转一圈是一个周期，元素按原子序数一个接一个排下去，中间没有断开的空格。同一族的元素落在同一条“辐条”上。打开同族连线，看看熟悉的规律换了形状是否依然成立。',
      tasks: [['gline', '打开同族连线，看同族元素是否落在同一条辐条上'], ['shapes', '在长式表、螺旋和同心环之间各切换一次']],
      quick: [['卤素一族', () => setGroup(17)], ['碱金属一族', () => setGroup(1)], ['长式表', () => setLayout('long')], ['同心环', () => setLayout('rings')]],
    },
  ];

  const S = {
    ch: 0, mode: 'class', layout: 'long', prop: 'r', T: 298, year: 1869, cat: null, group: 0,
    sel: null, hover: null, open: null, playing: false, done: new Set(), shapes: new Set(), picked: new Set(),
  };

  /* ---------- 三维场景 ---------- */
  const canvas = $('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050608);
  scene.fog = new THREE.Fog(0x050608, 45, 95);
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 300);
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

  function makeEnv(r) {
    const pm = new THREE.PMREMGenerator(r);
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), new THREE.MeshBasicMaterial({ color: 0x0d0f14, side: THREE.BackSide })));
    const panel = (w, h, pos, k, color = 0xffffff) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...pos);
      m.lookAt(0, 0, 0);
      es.add(m);
    };
    panel(12, 5, [0, 11, 2], 4.5);
    panel(4, 10, [-11, 3, 4], 2.2);
    panel(5, 9, [11, 4, -3], 1.5, 0xbfd6ff);
    panel(16, 2.4, [0, 1, -11.5], 1, 0x6fa8ff);
    panel(6, 3, [3, -6, 10], .5, 0xffd9a8);
    const tex = pm.fromScene(es, .035).texture;
    pm.dispose();
    return tex;
  }
  scene.environment = makeEnv(renderer);

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x080a0e, .45));
  const key = new THREE.DirectionalLight(0xffffff, 1.15);
  key.position.set(6, 16, 9);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fa8ff, .7);
  rim.position.set(-10, 5, -12);
  scene.add(rim);

  function radialTex(stops, size = 256) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  }

  const floorTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(512, 512, 0, 512, 512, 512);
    gr.addColorStop(0, 'rgba(40,52,74,.55)');
    gr.addColorStop(.45, 'rgba(18,22,32,.35)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = 'rgba(150,175,220,.16)';
    for (let x = 0; x <= 1024; x += 32) for (let y = 0; y <= 1024; y += 32) {
      const d = Math.hypot(x - 512, y - 512) / 512;
      if (d < 1) { g.globalAlpha = 1 - d; g.fillRect(x - 1, y - 1, 2, 2); }
    }
    return new THREE.CanvasTexture(c);
  })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.02;
  scene.add(floor);

  /* 方块几何 */
  const TS = .9;
  function roundedRect(w, r) {
    const s = new THREE.Shape();
    const h = w / 2;
    s.moveTo(-h + r, -h);
    s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
    s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
    s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
    s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
    return s;
  }
  const tileGeo = new THREE.ExtrudeGeometry(roundedRect(TS - .06, .13), { depth: .94, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 3, curveSegments: 6 });
  tileGeo.rotateX(-Math.PI / 2);
  tileGeo.translate(0, .03, 0);
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(TS - .02, 1, TS - .02).translate(0, .5, 0));
  const labelGeo = new THREE.PlaneGeometry(TS - .06, TS - .06).rotateX(-Math.PI / 2);
  const glowTex = radialTex([[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);

  function labelTex(e) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.font = '500 44px -apple-system, "Helvetica Neue", sans-serif';
    g.textBaseline = 'top';
    g.fillText(String(e.z), 28, 24);
    g.font = `600 ${e.s.length > 1 ? 108 : 124}px -apple-system, "Helvetica Neue", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(e.s, 128, 150);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }

  const tiles = E.map((e) => {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: lin(CAT[e.cat].color), roughness: .42, metalness: .08, envMapIntensity: .35, transparent: true });
    const body = new THREE.Mesh(tileGeo, mat);
    body.userData.z = e.z;
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xa8c8ff, transparent: true, opacity: 0, depthWrite: false });
    const edges = new THREE.LineSegments(edgeGeo, edgeMat);
    const lmat = new THREE.MeshBasicMaterial({ map: labelTex(e), transparent: true, depthWrite: false, toneMapped: false });
    const label = new THREE.Mesh(labelGeo, lmat);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a30, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    grp.add(body, edges, label, glow);
    scene.add(grp);
    return {
      e, grp, body, mat, edges, edgeMat, label, lmat, glow,
      h: .28, th: .28, col: mat.color.clone(), tcol: mat.color.clone(), op: 1, top: 1, eop: 0, teop: 0,
      lc: new THREE.Color(1, 1, 1), tlc: new THREE.Color(1, 1, 1), lop: 1, tlop: 1,
      emi: new THREE.Color(0, 0, 0), temi: new THREE.Color(0, 0, 0), gl: 0, tgl: 0, gcol: new THREE.Color(0xff7a30),
      metal: .08, tmetal: .08, rough: .42, trough: .42, lift: 0, pop: 0, lit: true,
      from: null, to: null, cur: { x: 0, z: 0, rot: 0, s: 1 },
    };
  });
  const bodies = tiles.map((t) => t.body);

  /* 排布 */
  const U = 1;
  const RING_FIRST = [0, 1, 3, 11, 19, 37, 55, 87];
  const RING_COUNT = [0, 2, 8, 8, 18, 18, 32, 32];
  function spiralSlot(e) {
    if (e.g === 1) return 0;
    if (e.g === 2) return 1;
    if (e.g == null) { const k = e.z - (e.z < 89 ? 57 : 89); return k <= 13 ? 2 + k : 16; }
    return e.g + 13;
  }
  function target(e, name) {
    if (name === 'rings') {
      const k = e.z - RING_FIRST[e.p];
      const th = 2 * Math.PI * k / RING_COUNT[e.p];
      const r = .75 + 1.1 * e.p;
      return { x: r * Math.sin(th), z: -r * Math.cos(th), rot: -th, s: .92 };
    }
    if (name === 'spiral') {
      const slot = spiralSlot(e);
      const th = 2 * Math.PI * slot / 32;
      const r = 4.1 + 1.1 * ((e.p - 1) + slot / 32);
      return { x: r * Math.sin(th), z: -r * Math.cos(th), rot: -th, s: .95 };
    }
    const row = e.row >= 8 ? e.row - .5 : e.row;
    return { x: (e.col - 9.5) * U, z: (row - 4.25) * U, rot: 0, s: 1 };
  }
  let layoutT0 = -1e9;
  function applyLayout(instant) {
    tiles.forEach((t) => {
      t.from = { ...t.cur };
      t.to = target(t.e, S.layout);
      if (instant) { t.from = { ...t.to }; t.cur = { ...t.to }; }
    });
    layoutT0 = performance.now();
  }

  /* 外观目标 */
  const C = {
    dim: lin('#14171d'), white: new THREE.Color(1, 1, 1), ink: lin('#0d1016'),
    lo: lin('#eef3ff'), hi: lin('#2f6fe6'), glass: lin('#a9c4ea'), solid: lin('#8b919b'),
    liquid: lin('#3d9cff'), liqEmi: lin('#0a3c8a'), unk: lin('#262b35'), black: new THREE.Color(0, 0, 0),
  };
  const tmp = new THREE.Color();
  function blackbody(T, out) {
    const stops = [[0, '#ff2a00'], [.22, '#ff5a10'], [.45, '#ff9a3c'], [.72, '#ffd690'], [1, '#fff4e2']];
    const t = clamp((T - 700) / 4300, 0, 1);
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const a = stops[i - 1];
        const b = stops[i];
        return out.set(a[1]).lerp(tmp.set(b[1]), (t - a[0]) / (b[0] - a[0]));
      }
    }
    return out.set('#fff4e2');
  }

  function glassLook(t, tint, op, eop, lop) {
    t.tcol.copy(tint); t.top = op; t.teop = eop; t.tlop = lop; t.tlc.copy(C.white);
    t.tmetal = 0; t.trough = .1;
  }
  function computeTargets() {
    tiles.forEach((t) => {
      const e = t.e;
      const base = lin(CAT[e.cat].color);
      t.th = .28; t.teop = 0; t.top = 1; t.tlop = 1; t.tgl = 0; t.temi.setRGB(0, 0, 0);
      t.tmetal = .08; t.trough = .42; t.gas = false;
      t.tlc.copy(LIGHT_INK.has(e.cat) ? C.ink : C.white);
      if (S.mode === 'class') {
        t.tcol.copy(base);
        if (S.cat && e.cat !== S.cat) { t.tcol.copy(base).lerp(C.dim, .86); t.tlop = .22; t.tlc.copy(C.white); }
        else if (S.group && e.g !== S.group) { t.tcol.copy(base).lerp(C.dim, .6); t.tlop = .45; }
      } else if (S.mode === 'trend') {
        const p = PROPS[S.prop];
        const v = e[S.prop];
        if (v == null) {
          glassLook(t, C.glass, .07, .45, .5);
          t.th = .22;
        } else {
          const n = clamp((v - Math.min(0, p.min)) / (p.max - Math.min(0, p.min)), 0, 1);
          t.th = .22 + 4.5 * n;
          t.tcol.set('#eef3ff').lerp(tmp.set('#1d58d8'), Math.pow(n, .8)).convertSRGBToLinear();
          t.tlc.copy(n < .42 ? C.ink : C.white);
          t.trough = .32;
        }
      } else if (S.mode === 'temp') {
        const st = stateAt(e, S.T);
        const hot = METAL.has(e.cat) ? clamp((S.T - 760) / 2600, 0, 1) : 0;
        if (st === 'solid') {
          t.tcol.copy(C.solid); t.tmetal = METAL.has(e.cat) ? .6 : .15; t.trough = .34; t.tlc.copy(C.white);
        } else if (st === 'liquid') {
          t.tcol.copy(C.liquid); t.temi.copy(C.liqEmi); t.trough = .08; t.tmetal = .1; t.th = .2; t.top = .94; t.tlc.copy(C.white);
        } else if (st === 'gas') {
          glassLook(t, C.glass, .1, .55, .8); t.gas = true;
        } else {
          glassLook(t, C.unk, .35, .22, .35);
        }
        if (hot > 0 && st !== 'gas' && st !== 'unk') {
          blackbody(S.T, t.gcol);
          t.tgl = .25 + hot * .45;
          if (st === 'solid') {
            t.temi.copy(t.gcol).convertSRGBToLinear().multiplyScalar(.12 + hot * .5);
            t.tcol.copy(C.solid).multiplyScalar(1 - hot * .55);
          } else t.temi.copy(t.gcol).convertSRGBToLinear().multiplyScalar(.05 + hot * .12);
        }
      } else if (S.mode === 'disc') {
        const lit = discovered(e, S.year);
        if (lit) t.tcol.copy(base);
        else glassLook(t, C.glass, .05, .3, .18);
        if (lit && !t.lit) t.pop = 1;
        t.lit = lit;
      }
    });
  }

  /* 选中环、同族连线、气体粒子 */
  const selRing = new THREE.Mesh(new THREE.RingGeometry(.66, .74, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8cc0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  selRing.visible = false;
  scene.add(selRing);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: .92, toneMapped: false });
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0xfff1cc, toneMapped: false });
  const nodeGeo = new THREE.SphereGeometry(.14, 16, 12);
  const groupObj = new THREE.Group();
  scene.add(groupObj);
  let groupKey = '';
  function updateGroupLine() {
    if (!S.group) { if (groupKey) { clearGroup(); groupKey = ''; } return; }
    const members = tiles.filter((t) => t.e.g === S.group).sort((a, b) => a.e.z - b.e.z);
    const pts = members.map((t) => new THREE.Vector3(t.grp.position.x, t.grp.position.y + t.h + .2, t.grp.position.z));
    const k = S.group + ':' + pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`).join('|');
    if (k === groupKey) return;
    groupKey = k;
    clearGroup();
    if (pts.length > 1) {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1);
      groupObj.add(new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 24, .065, 10), lineMat));
    }
    pts.forEach((p) => { const n = new THREE.Mesh(nodeGeo, nodeMat); n.position.copy(p); groupObj.add(n); });
  }
  function clearGroup() {
    groupObj.children.forEach((c) => { if (c.geometry !== nodeGeo) c.geometry.dispose(); });
    groupObj.clear();
  }

  const PER = 9;
  const partPos = new Float32Array(E.length * PER * 3);
  const partSeed = Array.from({ length: E.length * PER }, () => [Math.random(), (Math.random() - .5) * .62, (Math.random() - .5) * .62, .6 + Math.random() * .8]);
  const partGeo = new THREE.BufferGeometry();
  partGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
  const parts = new THREE.Points(partGeo, new THREE.PointsMaterial({
    size: .075, color: 0xcfe6ff, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false,
    map: radialTex([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']], 64),
  }));
  parts.frustumCulled = false;
  scene.add(parts);

  /* ---------- 相机 ---------- */
  const PRESETS = {
    top: { t: [0, 0, .2], r: 27, phi: .6, theta: 0, w: 19.4, d: 9.6 },
    low: { t: [0, 1.2, .2], r: 27, phi: .8, theta: 0, w: 19.5, d: 10 },
    side: { t: [0, 1.6, 0], r: 26, phi: 1.2, theta: .9, w: 18, d: 7 },
    rings: { t: [0, 0, 0], r: 29, phi: .3, theta: 0, w: 18.5, d: 18.5 },
    ringsLow: { t: [0, 1.4, 0], r: 31, phi: .9, theta: 0, w: 19, d: 12 },
    spiral: { t: [0, 0, 0], r: 36, phi: .34, theta: 0, w: 24, d: 24 },
    spiralLow: { t: [0, 1.4, 0], r: 38, phi: .9, theta: 0, w: 25, d: 15 },
  };
  const cam = { t: new THREE.Vector3(0, 0, 0), r: 27, phi: .6, theta: 0 };
  const camT = { t: new THREE.Vector3(0, 0, 0), r: 27, phi: .6, theta: 0 };
  let camPreset = 'top';
  const panelW = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--panel-w')) || 372;
  function viewRegion() {
    const h = innerHeight;
    const top = 104;
    const story = $('story');
    let bottom = h - (story ? story.offsetHeight : 0) - 36;
    if (bottom - top < h * .42 || S.layout !== 'long') bottom = h - 50;
    return { top, bottom, w: Math.max(320, innerWidth - panelW() - 40) };
  }
  function fitR(p) {
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const v = viewRegion();
    const fullH = innerHeight + 2 * Math.max(0, innerHeight / 2 - (v.top + v.bottom) / 2);
    const need = Math.max(p.w / (2 * tanV * v.w / fullH), p.d / (2 * tanV * (v.bottom - v.top) / fullH));
    return Math.max(p.r * .75, need);
  }
  function flyTo(name, instant) {
    const p = PRESETS[name];
    camPreset = name;
    camT.t.set(...p.t); camT.r = fitR(p); camT.phi = p.phi;
    camT.theta = p.theta + Math.round((cam.theta - p.theta) / (2 * Math.PI)) * 2 * Math.PI;
    if (instant) { cam.t.copy(camT.t); cam.r = camT.r; cam.phi = camT.phi; cam.theta = camT.theta; }
  }
  function autoCam(instant) {
    const tall = S.mode === 'trend';
    if (S.layout === 'rings') flyTo(tall ? 'ringsLow' : 'rings', instant);
    else if (S.layout === 'spiral') flyTo(tall ? 'spiralLow' : 'spiral', instant);
    else flyTo(tall ? 'low' : 'top', instant);
  }
  function applyCam() {
    const sp = Math.sin(cam.phi);
    camera.position.set(cam.t.x + cam.r * sp * Math.sin(cam.theta), cam.t.y + cam.r * Math.cos(cam.phi), cam.t.z + cam.r * sp * Math.cos(cam.theta));
    camera.lookAt(cam.t);
  }

  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    const v = viewRegion();
    const dx = panelW() / 2;
    const dy = Math.max(0, h / 2 - (v.top + v.bottom) / 2);
    renderer.setSize(w, h, false);
    camera.aspect = (w + 2 * dx) / (h + 2 * dy);
    camera.setViewOffset(w + 2 * dx, h + 2 * dy, 2 * dx, 2 * dy, w, h);
    camera.updateProjectionMatrix();
    if (CU.saved) CU.saved.r = fitR(PRESETS[camPreset]);
    else camT.r = fitR(PRESETS[camPreset]);
    if (S.mode === 'trend') drawChart();
    if (S.mode === 'disc') drawHist();
  }
  addEventListener('resize', resize);

  /* 指针 */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let drag = null;
  canvas.addEventListener('pointerdown', (ev) => {
    drag = { x: ev.clientX, y: ev.clientY, moved: 0, btn: ev.button };
    if (S.open) return;
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (drag) {
      const dx = ev.clientX - drag.x;
      const dy = ev.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = ev.clientX; drag.y = ev.clientY;
      if (S.open) return;
      if (drag.moved > 4) {
        canvas.classList.add('dragging');
        camT.theta -= dx * .006;
        camT.phi = clamp(camT.phi - dy * .005, .08, 1.45);
        hideTip();
        return;
      }
    }
    if (!S.open) pick(ev.clientX, ev.clientY);
  });
  canvas.addEventListener('pointerup', (ev) => {
    canvas.classList.remove('dragging');
    if (drag && drag.moved <= 4) {
      if (S.open) closeCloseup();
      else {
        const z = pick(ev.clientX, ev.clientY);
        if (z) openCloseup(z);
      }
    }
    drag = null;
  });
  canvas.addEventListener('pointerleave', () => { setHover(null); hideTip(); });
  canvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    if (S.open) return;
    camT.r = clamp(camT.r * Math.exp(ev.deltaY * .0012), 12, 110);
  }, { passive: false });

  function pick(x, y) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(bodies, false)[0];
    const z = hit ? hit.object.userData.z : null;
    setHover(z);
    if (z) showTip(z, x, y); else hideTip();
    canvas.classList.toggle('pointing', !!z);
    return z;
  }
  function setHover(z) {
    if (S.hover === z) return;
    S.hover = z;
    if (S.mode === 'trend') drawChart();
  }

  const tip = $('tip');
  function tipText(e) {
    let s = `<b>${e.z} ${e.zh} ${e.s}</b> <em>${CAT[e.cat].name}</em>`;
    if (S.mode === 'trend') {
      const p = PROPS[S.prop];
      const v = e[S.prop];
      s += `<br>${p.label}：${v == null ? '暂无数据' : `${p.fmt(v)} ${p.unit}`}`;
    } else if (S.mode === 'temp') {
      s += `<br>${Math.round(S.T)} K 时：${STATE_NAME[stateAt(e, S.T)]}`;
      if (e.mp != null) s += ` <em>· 熔点 ${fmtK(e.mp)} K${e.bp != null ? ` · 沸点 ${fmtK(e.bp)} K` : ''}</em>`;
    } else if (S.mode === 'disc') {
      s += `<br>发现：${yearLabel(e.y)}`;
    } else {
      s += `<br><em>第 ${e.p} 周期 · ${e.g ? `第 ${e.g} 族` : CAT[e.cat].name}</em>`;
    }
    return s + '<br><em>点击查看特写</em>';
  }
  function showTip(z, x, y) {
    tip.innerHTML = tipText(el(z));
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = `${Math.min(x + 16, innerWidth - r.width - 12)}px`;
    tip.style.top = `${Math.max(12, y - r.height - 14)}px`;
  }
  function hideTip() { tip.hidden = true; }

  /* ---------- 界面 ---------- */
  const MODES = [['class', '分类'], ['trend', '趋势'], ['temp', '温度'], ['disc', '发现史']];
  const LAYOUTS = [['long', '长式表'], ['spiral', '螺旋'], ['rings', '同心环']];

  $('chapters').innerHTML = CHAPTERS.map((c, i) => `<button type="button" data-i="${i}">${String(i + 1).padStart(2, '0')} ${c.title}</button>`).join('');
  $('chapters').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) setChapter(+b.dataset.i); });
  $('modeTabs').innerHTML = MODES.map(([k, n]) => `<button type="button" role="tab" data-k="${k}">${n}</button>`).join('');
  $('modeTabs').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) setMode(b.dataset.k); });
  $('layoutTabs').innerHTML = LAYOUTS.map(([k, n]) => `<button type="button" role="tab" data-k="${k}">${n}</button>`).join('');
  $('layoutTabs').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) setLayout(b.dataset.k); });
  $('groupSel').innerHTML = '<option value="0">关闭</option>' + Array.from({ length: 18 }, (_, i) => `<option value="${i + 1}">第 ${i + 1} 族</option>`).join('');
  $('groupSel').addEventListener('change', (ev) => setGroup(+ev.target.value));
  $('prev').addEventListener('click', () => setChapter(S.ch - 1));
  $('next').addEventListener('click', () => setChapter(S.ch + 1));
  $('explainToggle').addEventListener('click', (ev) => {
    const box = ev.currentTarget.parentElement;
    const open = box.classList.toggle('closed');
    ev.currentTarget.setAttribute('aria-expanded', String(!open));
    setTimeout(() => { resize(); autoCam(false); }, 360);
  });
  if (innerHeight < 860) {
    $('explainToggle').parentElement.classList.add('closed');
    $('explainToggle').setAttribute('aria-expanded', 'false');
  }
  $('fullscreen').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
  });
  document.addEventListener('fullscreenchange', () => { $('fullscreen').textContent = document.fullscreenElement ? '退出大屏' : '大屏'; });

  function renderStory() {
    const c = CHAPTERS[S.ch];
    $('chNo').textContent = String(S.ch + 1).padStart(2, '0');
    $('chKicker').textContent = c.kicker;
    $('chTitle').textContent = c.title;
    $('chBy').textContent = c.by;
    $('chExplain').textContent = c.explain;
    $('quick').innerHTML = c.quick.map(([n], i) => `<button type="button" data-i="${i}">${n}</button>`).join('');
    $('pageNo').textContent = `${String(S.ch + 1).padStart(2, '0')} / ${String(CHAPTERS.length).padStart(2, '0')}`;
    $('prev').disabled = S.ch === 0;
    $('next').disabled = S.ch === CHAPTERS.length - 1;
    [...$('chapters').children].forEach((b, i) => b.classList.toggle('on', i === S.ch));
    renderTasks();
  }
  $('quick').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (b) CHAPTERS[S.ch].quick[+b.dataset.i][1]();
  });
  function renderTasks() {
    $('tasks').innerHTML = CHAPTERS[S.ch].tasks.map(([id, t]) => `<li class="${S.done.has(id) ? 'done' : ''}">${t}</li>`).join('');
  }
  function markTask(id) {
    if (S.done.has(id)) return;
    S.done.add(id);
    renderTasks();
  }

  function statsFor() {
    const n = (v, u) => `${v}<small>${u}</small>`;
    if (S.mode === 'trend') {
      const p = PROPS[S.prop];
      return [['柱高', p.label], ['规律', p.rule], S.ch === 3 && S.prop === 'ie' ? ['周期律', '每一行都在重复'] : ['最高', `${p.top.zh} ${p.top.s} <small>${p.fmt(p.max)} ${p.unit}</small>`]];
    }
    if (S.mode === 'temp') {
      const liq = E.filter((e) => stateAt(e, S.T) === 'liquid').map((e) => e.s);
      const gas = E.filter((e) => stateAt(e, S.T) === 'gas').length;
      return [['温度', n(Math.round(S.T), 'K')], ['液体', liq.length ? (liq.length > 5 ? n(liq.length, '种') : liq.join(' ')) : '无'], ['气态', n(gas, '种')]];
    }
    if (S.mode === 'disc') {
      const k = E.filter((e) => discovered(e, S.year)).length;
      return [['已发现', n(k, '种')], ['年份', S.year <= YEAR_MIN ? '古代' : n(S.year, '年')], ['1869 年', `已知 ${n(63, '种')}`]];
    }
    if (S.layout === 'rings') return [['元素', n(118, '种')], ['同心环', n(7, '圈')], ['电子层', '第 n 圈<small>，</small>n 层']];
    if (S.layout === 'spiral') return [['元素', n(118, '种')], ['螺旋', '一圈一周期'], ['辐条', '同族同一线']];
    return [['元素', n(118, '种')], ['颜色', '元素类别'], ['周期 · 族', `7 行<small>，</small>18 列`]];
  }
  function renderStats() {
    $('stats').innerHTML = statsFor().map(([a, b]) => `<div class="stat"><span>${a}</span><b>${b}</b></div>`).join('');
  }

  /* 模式面板 */
  const T_MARKS = [0, 1000, 3000, 6000];
  const tToSlider = (T) => T <= 1000 ? T / 1000 / 3 : T <= 3000 ? 1 / 3 + (T - 1000) / 2000 / 3 : 2 / 3 + (T - 3000) / 3000 / 3;
  const sliderToT = (s) => s <= 1 / 3 ? s * 3 * 1000 : s <= 2 / 3 ? 1000 + (s - 1 / 3) * 3 * 2000 : 3000 + (s - 2 / 3) * 3 * 3000;
  const BINS = [[0, 0, '古代'], [1600, 1749], [1750, 1774], [1775, 1799], [1800, 1824], [1825, 1849], [1850, 1874], [1875, 1899], [1900, 1924], [1925, 1949], [1950, 1974], [1975, 1999], [2000, 2016]];
  BINS.forEach((b) => { b.n = E.filter((e) => (b[0] === 0 ? e.y === 0 : e.y >= b[0] && e.y <= b[1])).length; });

  function renderModeBody() {
    const body = $('modeBody');
    if (S.mode === 'class') {
      body.innerHTML = `<div class="legend${S.cat ? ' dim' : ''}" id="legend">${CATS.map(([k, n, c]) =>
        `<button type="button" data-k="${k}" class="${S.cat === k ? 'on' : ''}"><i style="background:${c}"></i>${n}<em>${CAT[k].n}</em></button>`).join('')}</div>
        <p class="hint">点图例突出一类元素，再点一次取消。拖动旋转，滚轮缩放。</p>`;
      $('legend').addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (b) { setCat(S.cat === b.dataset.k ? null : b.dataset.k); markTask('legend'); }
      });
    } else if (S.mode === 'trend') {
      body.innerHTML = `<div class="subtabs" id="propTabs">${Object.entries(PROPS).map(([k, p]) => `<button type="button" data-k="${k}" class="${S.prop === k ? 'on' : ''}">${p.label}</button>`).join('')}</div>
        <canvas class="chart" id="chart"></canvas>
        <p class="readout" id="readout"></p>
        <p class="hint" id="propNote">${PROPS[S.prop].note}</p>`;
      $('propTabs').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) setProp(b.dataset.k); });
      const ch = $('chart');
      ch.addEventListener('mousemove', (ev) => setHover(chartZ(ev)));
      ch.addEventListener('mouseleave', () => setHover(null));
      ch.addEventListener('click', (ev) => { const z = chartZ(ev); if (z) select(z); });
      drawChart();
    } else if (S.mode === 'temp') {
      body.innerHTML = `<div class="temp-now" id="tempNow"></div>
        <input type="range" id="tSlider" min="0" max="1000" step="1" aria-label="温度">
        <div class="scale">${T_MARKS.map((t, i) => `<span style="left:${i / 3 * 100}%">${t} K</span>`).join('')}</div>
        <div class="presets" id="tPresets">${[[20, '20 K'], [77, '液氮 77 K'], [298, '室温 298 K'], [1811, '铁熔化 1811 K'], [5800, '太阳表面 5800 K']].map(([t, n]) => `<button type="button" data-t="${t}">${n}</button>`).join('')}</div>
        <div class="states" id="states"></div>
        <p class="liquids" id="liquids"></p>`;
      $('tSlider').addEventListener('input', (ev) => setT(Math.round(sliderToT(ev.target.value / 1000)), true));
      $('tPresets').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) setT(+b.dataset.t); });
      updateTempBody();
    } else {
      body.innerHTML = `<div class="disc-head"><button class="play" id="playBtn" type="button" aria-label="播放">▶</button><span class="year-now" id="yearNow"></span></div>
        <canvas class="chart" id="hist" style="height:120px"></canvas>
        <input type="range" class="year" id="ySlider" min="${YEAR_MIN}" max="${YEAR_MAX}" step="1" aria-label="年份">
        <div class="scale">${[[YEAR_MIN, '古代'], [1750, '1750'], [1850, '1850'], [1950, '1950'], [YEAR_MAX, '2016']].map(([y, n]) => `<span style="left:${(y - YEAR_MIN) / (YEAR_MAX - YEAR_MIN) * 100}%">${n}</span>`).join('')}</div>
        <p class="hint" id="eraNote"></p>`;
      $('playBtn').addEventListener('click', () => play(!S.playing));
      $('ySlider').addEventListener('input', (ev) => { play(false); setYear(+ev.target.value, true); });
      updateDiscBody();
    }
  }
  function updateTempBody() {
    if (!$('tempNow')) return;
    $('tempNow').innerHTML = `${Math.round(S.T)} K<small>${Math.round(S.T - 273.15)} ℃</small>`;
    $('tSlider').value = Math.round(tToSlider(S.T) * 1000);
    const cnt = { solid: 0, liquid: 0, gas: 0, unk: 0 };
    E.forEach((e) => cnt[stateAt(e, S.T)]++);
    const sw = { solid: '#8b919b', liquid: '#3d9cff', gas: 'rgba(169,196,234,.25);border:1px solid #a9c4ea', unk: '#262b35;border:1px solid #4a5160' };
    $('states').innerHTML = Object.keys(cnt).map((k) => `<div><i style="background:${sw[k]}"></i><b>${cnt[k]}</b><span>${STATE_NAME[k]}</span></div>`).join('');
    const liq = E.filter((e) => stateAt(e, S.T) === 'liquid');
    $('liquids').innerHTML = liq.length ? `此时的液体：<b>${liq.length > 12 ? `${liq.slice(0, 12).map((e) => e.s).join(' ')} …` : liq.map((e) => e.s).join(' ')}</b>` : '此时没有液态元素';
  }
  function updateDiscBody() {
    if (!$('yearNow')) return;
    $('yearNow').textContent = S.year <= YEAR_MIN ? '古代' : `${S.year} 年`;
    $('ySlider').value = S.year;
    $('playBtn').textContent = S.playing ? '❚❚' : '▶';
    $('eraNote').textContent = eraText();
    drawHist();
  }

  function eraText() {
    const y = S.year;
    if (y <= YEAR_MIN) return '古人已经认识金、银、铜、铁、锡、铅、汞、碳、硫等十二种元素。';
    if (y < 1750) return '1669 年，人们从尿液中提炼出磷——第一种有明确发现者的元素。';
    if (y < 1800) return '燃烧与气体研究兴起，氢、氮、氧、氯相继被分离出来。';
    if (y < 1869) return '电解和光谱分析登场，钠、钾、钙以及铷、铯成批出现。';
    if (y < 1894) return '门捷列夫为未知元素留下空位，镓、钪、锗被一一找到。';
    if (y < 1910) return '稀有气体被陆续发现，周期表多出完整的一列；钋和镭揭开了放射性。';
    if (y < 1940) return '原子结构研究补上了铪、铼等最后几种稳定元素。';
    if (y < 2016) return '反应堆和加速器里，人类一种接一种地合成出更重的元素。';
    return '2016 年，第七周期最后四种元素正式命名，七行全部填满。';
  }

  function prepCanvas(c) {
    const r = c.getBoundingClientRect();
    const d = Math.min(devicePixelRatio, 2);
    if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
    const g = c.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, r.width, r.height);
    return [g, r.width, r.height];
  }
  const CH_PAD = { l: 34, r: 6, t: 16, b: 18 };
  function chartZ(ev) {
    const r = ev.currentTarget.getBoundingClientRect();
    const x = ev.clientX - r.left;
    return clamp(Math.round(1 + (x - CH_PAD.l) / (r.width - CH_PAD.l - CH_PAD.r) * 117), 1, 118);
  }
  function drawChart() {
    const c = $('chart');
    if (!c) return;
    const [g, w, h] = prepCanvas(c);
    const p = PROPS[S.prop];
    const X = (z) => CH_PAD.l + (z - 1) / 117 * (w - CH_PAD.l - CH_PAD.r);
    const lo = Math.min(0, p.min);
    const Y = (v) => h - CH_PAD.b - (v - lo) / (p.max - lo) * (h - CH_PAD.t - CH_PAD.b);
    g.font = '10px -apple-system, sans-serif';
    g.fillStyle = 'rgba(139,147,163,.9)';
    g.textAlign = 'right';
    g.fillText(p.fmt(p.max), CH_PAD.l - 5, CH_PAD.t + 4);
    g.fillText(p.fmt(Math.max(lo, p.min)), CH_PAD.l - 5, h - CH_PAD.b);
    g.textAlign = 'center';
    const starts = [1, 3, 11, 19, 37, 55, 87, 119];
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = 'rgba(255,255,255,.07)';
      g.beginPath(); g.moveTo(X(starts[i]), CH_PAD.t - 6); g.lineTo(X(starts[i]), h - CH_PAD.b); g.stroke();
      g.fillText(String(i + 1), (X(starts[i]) + X(Math.min(118, starts[i + 1]))) / 2, h - 4);
    }
    g.strokeStyle = 'rgba(255,255,255,.14)';
    g.beginPath(); g.moveTo(CH_PAD.l, h - CH_PAD.b); g.lineTo(w - CH_PAD.r, h - CH_PAD.b); g.stroke();
    g.strokeStyle = '#7fb0ff';
    g.lineWidth = 1.4;
    g.beginPath();
    let pen = false;
    E.forEach((e) => {
      const v = e[S.prop];
      if (v == null) { pen = false; return; }
      if (pen) g.lineTo(X(e.z), Y(v)); else g.moveTo(X(e.z), Y(v));
      pen = true;
    });
    g.stroke();
    g.fillStyle = '#cfe0ff';
    E.forEach((e) => { const v = e[S.prop]; if (v != null) { g.beginPath(); g.arc(X(e.z), Y(v), 1.3, 0, 7); g.fill(); } });
    const mark = (z, color) => {
      const e = el(z);
      const v = e[S.prop];
      g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1;
      g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(X(z), CH_PAD.t - 4); g.lineTo(X(z), h - CH_PAD.b); g.stroke();
      g.setLineDash([]);
      if (v != null) { g.beginPath(); g.arc(X(z), Y(v), 3.6, 0, 7); g.fill(); }
      g.textAlign = X(z) > w - 50 ? 'right' : X(z) < CH_PAD.l + 30 ? 'left' : 'center';
      g.font = '600 11px -apple-system, sans-serif';
      g.fillText(e.s, X(z), CH_PAD.t - 7 < 9 ? 10 : CH_PAD.t - 7);
    };
    if (S.sel) mark(S.sel, '#ffd27a');
    if (S.hover && S.hover !== S.sel) mark(S.hover, '#ffffff');
    const z = S.hover || S.sel;
    const ro = $('readout');
    if (ro) {
      if (z) { const e = el(z); const v = e[S.prop]; ro.innerHTML = `<b>${e.zh} ${e.s}</b> · 原子序数 ${e.z} · ${p.label} <b>${v == null ? '暂无数据' : `${p.fmt(v)} ${p.unit}`}</b>`; } else ro.textContent = `横轴：原子序数 1–118，数字为周期；共 ${p.count} 种元素有数据。`;
    }
  }
  function drawHist() {
    const c = $('hist');
    if (!c) return;
    const [g, w, h] = prepCanvas(c);
    const max = Math.max(...BINS.map((b) => b.n));
    const bw = (w - 4) / BINS.length;
    BINS.forEach((b, i) => {
      const bh = (h - 30) * b.n / max;
      const active = S.year > YEAR_MIN ? (b[0] === 0 || b[0] <= S.year) : b[0] === 0;
      const x = 2 + i * bw;
      g.fillStyle = active ? '#6fa8ff' : 'rgba(255,255,255,.12)';
      if (active && b[0] !== 0 && S.year < b[1]) {
        const lit = E.filter((e) => e.y >= b[0] && e.y <= S.year).length;
        g.fillStyle = 'rgba(255,255,255,.12)';
        g.fillRect(x + 2, h - 16 - bh, bw - 4, bh);
        g.fillStyle = '#6fa8ff';
        const lh = (h - 30) * lit / max;
        g.fillRect(x + 2, h - 16 - lh, bw - 4, lh);
      } else g.fillRect(x + 2, h - 16 - bh, bw - 4, bh);
      g.fillStyle = active ? '#cfe0ff' : 'rgba(139,147,163,.7)';
      g.font = '10px -apple-system, sans-serif';
      g.textAlign = 'center';
      g.fillText(String(b.n), x + bw / 2, h - 20 - bh);
      if (i === 0 || i % 3 === 0) g.fillText(b[2] || String(b[0]), x + bw / 2, h - 3);
    });
  }

  function renderPanel() {
    renderStats();
    renderModeBody();
    [...$('modeTabs').children].forEach((b) => b.classList.toggle('on', b.dataset.k === S.mode));
    [...$('layoutTabs').children].forEach((b) => b.classList.toggle('on', b.dataset.k === S.layout));
    $('groupSel').value = String(S.group);
    renderCaption();
  }

  const capEl = $('caption');
  let capText = '';
  function captionFor() {
    if (S.mode === 'trend') return PROPS[S.prop].caption;
    if (S.mode === 'temp') {
      const liq = E.filter((e) => stateAt(e, S.T) === 'liquid').map((e) => e.zh);
      const cnt = { solid: 0, gas: 0 };
      E.forEach((e) => { const s = stateAt(e, S.T); if (s in cnt) cnt[s]++; });
      if (liq.join() === '溴,汞') return '常温下，只有溴和汞是液体';
      if (S.T < 14) return '接近绝对零度，只剩氦还没有凝固';
      if (S.T >= 5000) return cnt.solid ? `${Math.round(S.T)} K，只剩 ${cnt.solid} 种元素还是固体` : `${Math.round(S.T)} K，已知元素中再没有固体`;
      if (S.T >= 1811) return '温度越高，金属发出的光越亮、越白';
      return `${Math.round(S.T)} K：${cnt.solid} 种固体，${liq.length} 种液体，${cnt.gas} 种气体`;
    }
    if (S.mode === 'disc') {
      const k = E.filter((e) => discovered(e, S.year)).length;
      if (S.year <= YEAR_MIN) return '最早被认识的元素，大多是金属';
      if (S.year === 1869) return '1869 年，门捷列夫手里只有 63 种元素';
      if (S.year >= 2016) return '118 种元素，全部就位';
      return `到 ${S.year} 年，已知元素 ${k} 种`;
    }
    if (S.cat) return `${CAT[S.cat].name}：共 ${CAT[S.cat].n} 种`;
    if (S.group) return `第 ${S.group} 族的元素，连成了一条线`;
    if (S.layout === 'rings') return '从内到外，每圈依次容纳 2、8、8、18、18、32、32 种元素';
    if (S.layout === 'spiral') return '换一种形状，元素之间的规律依然成立';
    return '原子序数从小到大，性质相近的元素排进同一列';
  }
  function renderCaption() {
    const t = captionFor();
    if (t === capText) return;
    capText = t;
    capEl.classList.add('fade');
    clearTimeout(renderCaption.timer);
    renderCaption.timer = setTimeout(() => { capEl.textContent = t; capEl.classList.remove('fade'); }, 220);
  }

  /* ---------- 状态切换 ---------- */
  function refresh() { computeTargets(); renderPanel(); }
  function setChapter(i) {
    if (i < 0 || i >= CHAPTERS.length) return;
    const c = CHAPTERS[i];
    play(false);
    closeCloseup();
    S.ch = i; S.mode = c.mode; S.prop = c.prop || 'r'; S.cat = null; S.group = 0; S.sel = null;
    if (c.T) S.T = c.T;
    if (c.year) S.year = c.year;
    if (S.layout !== c.layout) { S.layout = c.layout; applyLayout(false); }
    S.shapes.add(S.layout);
    history.replaceState(null, '', `#${i + 1}`);
    renderStory();
    refresh();
    resize();
    autoCam(false);
  }
  function setMode(m) {
    if (S.mode === m) return;
    play(false);
    S.mode = m;
    if (m !== 'class') S.cat = null;
    refresh();
    autoCam(false);
  }
  function setLayout(l) {
    if (S.layout !== l) { S.layout = l; applyLayout(false); }
    S.shapes.add(l);
    if (S.ch === 1 && l === 'long') markTask('backlong');
    if (S.shapes.size >= 3) markTask('shapes');
    renderPanel();
    resize();
    autoCam(false);
  }
  function setCat(k) {
    if (S.mode !== 'class') S.mode = 'class';
    S.cat = k;
    refresh();
  }
  function setProp(k) {
    S.prop = k;
    if (S.mode !== 'trend') { S.mode = 'trend'; autoCam(false); }
    if (k === 'eneg') markTask('eneg');
    refresh();
  }
  function setT(T, fromSlider) {
    S.T = clamp(T, 0, 6000);
    if (S.mode !== 'temp') { S.mode = 'temp'; renderPanel(); autoCam(false); }
    if (S.T <= 80) markTask('cold');
    if (S.T >= 1811) markTask('hot');
    computeTargets();
    renderStats();
    if (!fromSlider) updateTempBody(); else updateTempBody();
    renderCaption();
  }
  function setYear(y, fromSlider) {
    S.year = clamp(Math.round(y), YEAR_MIN, YEAR_MAX);
    if (S.mode !== 'disc') { S.mode = 'disc'; renderPanel(); autoCam(false); }
    if (S.year === 1869) markTask('y1869');
    computeTargets();
    renderStats();
    updateDiscBody();
    renderCaption();
  }
  let playAcc = 0;
  function play(on) {
    if (on && S.mode !== 'disc') setYear(S.year);
    S.playing = on;
    if (on) {
      markTask('play');
      if (S.year >= YEAR_MAX) setYear(YEAR_MIN);
      playAcc = S.year;
    }
    if ($('playBtn')) $('playBtn').textContent = S.playing ? '❚❚' : '▶';
  }
  function setGroup(g) {
    S.group = g;
    if (g && S.layout === 'spiral') markTask('gline');
    if (S.mode === 'class') S.cat = null;
    computeTargets();
    renderPanel();
  }
  function select(z) {
    S.sel = S.sel === z && S.mode === 'trend' ? null : z;
    if (z === 2) markTask('he');
    if (z === 7 || z === 8) { S.picked.add(z); if (S.picked.has(7) && S.picked.has(8)) markTask('no'); }
    drawChart();
  }

  /* ---------- 元素特写（在三维场景内展开） ---------- */
  const elView = $('elementView');
  const modeView = $('modeView');
  const CU = { k: 0, goal: 0, saved: null, z: null, t0: 0 };
  const cuRoot = new THREE.Group();
  cuRoot.visible = false;
  camera.add(cuRoot);
  scene.add(camera);
  const cuKey = new THREE.DirectionalLight(0xffffff, 0);
  cuKey.position.set(-3, 5, 6);
  cuKey.target.position.set(0, 0, -10);
  const cuFill = new THREE.PointLight(0xffffff, 0, 30, 2);
  camera.add(cuKey, cuKey.target, cuFill);

  const softTex = radialTex([[0, 'rgba(255,255,255,1)'], [.18, 'rgba(255,255,255,.5)'], [.5, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]);
  const sprite = (color, op) => new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));

  /* 立起来的元素块 */
  const cardC = document.createElement('canvas');
  cardC.width = cardC.height = 1024;
  const cardTex = new THREE.CanvasTexture(cardC);
  cardTex.encoding = THREE.sRGBEncoding;
  cardTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  cardTex.repeat.set(1 / 3, 1 / 3);
  cardTex.offset.set(.5, .5);
  const cardGeo = new THREE.ExtrudeGeometry(roundedRect(3, .06), { depth: .3, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 3, curveSegments: 6 });
  cardGeo.center();
  const cardFace = new THREE.MeshPhysicalMaterial({ map: cardTex, roughness: .4, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .35 });
  cardFace.color.setScalar(.66);
  const cardSide = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .18, metalness: .1, clearcoat: 1, envMapIntensity: 1.3 });
  const card = new THREE.Mesh(cardGeo, [cardFace, cardSide]);
  const cardRim = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.05, 3.05, .35)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28 }));
  const cardGlow = sprite(0x6fa8ff, .22);
  cardGlow.scale.set(6.5, 6.5, 1);
  cardGlow.position.z = -.6;
  const cardG = new THREE.Group();
  cardG.add(cardGlow, card, cardRim);
  cuRoot.add(cardG);

  function drawCard(e) {
    const g = cardC.getContext('2d');
    const W = 1024;
    const base = CAT[e.cat].color;
    const gr = g.createLinearGradient(0, 0, W, W);
    gr.addColorStop(0, shade(base, -.24));
    gr.addColorStop(.6, shade(base, -.4));
    gr.addColorStop(1, shade(base, -.54));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, W);
    const ink = LIGHT_INK.has(e.cat) ? '#12161d' : '#f4f6fa';
    const sub = LIGHT_INK.has(e.cat) ? 'rgba(18,22,29,.62)' : 'rgba(244,246,250,.72)';
    g.strokeStyle = LIGHT_INK.has(e.cat) ? 'rgba(18,22,29,.22)' : 'rgba(255,255,255,.3)';
    g.lineWidth = 3;
    g.strokeRect(54, 54, W - 108, W - 108);
    g.fillStyle = ink;
    g.textBaseline = 'top';
    g.font = '300 64px "Helvetica Neue", -apple-system, sans-serif';
    g.textAlign = 'left';
    g.fillText(String(e.z), 96, 92);
    g.textAlign = 'right';
    g.fillStyle = sub;
    g.font = '300 46px "Helvetica Neue", -apple-system, sans-serif';
    g.fillText(massText(e), W - 96, 100);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = ink;
    const fs = e.s.length > 2 ? 300 : e.s.length > 1 ? 380 : 440;
    g.font = `200 ${fs}px "Helvetica Neue", -apple-system, sans-serif`;
    g.fillText(e.s, W / 2, 640);
    g.font = '400 76px "PingFang SC", "Songti SC", serif';
    g.fillText(e.zh, W / 2, 780);
    g.fillStyle = sub;
    g.font = '300 40px "Helvetica Neue", -apple-system, sans-serif';
    g.fillText(e.conf, W / 2, 880);
    cardTex.needsUpdate = true;
    cardSide.color.copy(lin(shade(base, -.3)));
    cardGlow.material.color.set(base);
  }

  /* 立体玻尔模型 */
  const atomG = new THREE.Group();
  atomG.rotation.set(.12, .55, 0);
  cuRoot.add(atomG);
  const NUC_MAX = 72;
  const nucGeo = new THREE.SphereGeometry(.12, 20, 14);
  const nucleons = new THREE.InstancedMesh(nucGeo, new THREE.MeshStandardMaterial({ roughness: .32, metalness: .05, envMapIntensity: .9 }), NUC_MAX);
  const nucGlow = sprite(0xff6a3a, .55);
  atomG.add(nucGlow, nucleons);
  const elecGeo = new THREE.SphereGeometry(.075, 16, 12);
  const ringMat = new THREE.MeshBasicMaterial({ color: lin('#86a9e6'), toneMapped: false });
  const outerMat = new THREE.MeshBasicMaterial({ color: lin('#ecd187'), toneMapped: false });
  const elecMat = new THREE.MeshBasicMaterial({ color: lin('#8fb3ee'), toneMapped: false });
  const outerElecMat = new THREE.MeshBasicMaterial({ color: lin('#f0d07c'), toneMapped: false });
  const ringGeos = [];
  const shellR = (k) => 1 + k * .47;
  let shellObjs = [];
  const m4 = new THREE.Matrix4();
  const v3 = new THREE.Vector3();
  function buildAtom(e) {
    shellObjs.forEach((s) => atomG.remove(s.grp));
    shellObjs = [];
    const shells = e.shellArr;
    shells.forEach((cnt, k) => {
      const outer = k === shells.length - 1;
      if (!ringGeos[k]) ringGeos[k] = new THREE.TorusGeometry(shellR(k), .011, 6, 200);
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(ringGeos[k], outer ? outerMat : ringMat);
      grp.add(ring);
      const els = [];
      for (let i = 0; i < cnt; i++) {
        const m = new THREE.Mesh(elecGeo, outer ? outerElecMat : elecMat);
        grp.add(m);
        els.push(m);
      }
      grp.rotation.x = (k % 2 ? 1 : -1) * .04 * k;
      atomG.add(grp);
      shellObjs.push({ grp, els, r: shellR(k), sp: .9 / Math.sqrt(k + 1), ph: k * .8 });
    });
    const pr = e.z;
    const nt = Math.max(0, Math.round(parseFloat(e.m)) - e.z);
    const total = Math.min(NUC_MAX, pr + nt);
    const pCount = Math.round(total * pr / Math.max(1, pr + nt));
    const R = .12 * Math.cbrt(total) * 1.05;
    const red = lin('#e2603a');
    const white = lin('#eceff4');
    let seed = e.z * 9301 + 49297;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < total; i++) {
      const rr = R * Math.cbrt((i + .5) / total);
      const y = rnd() * 2 - 1;
      const th = rnd() * 2 * Math.PI;
      const s = Math.sqrt(1 - y * y);
      v3.set(Math.cos(th) * s * rr, y * rr, Math.sin(th) * s * rr);
      nucleons.setMatrixAt(i, m4.makeTranslation(v3.x, v3.y, v3.z));
      nucleons.setColorAt(i, (i * 7919) % total < pCount ? red : white);
    }
    nucleons.count = total;
    nucleons.instanceMatrix.needsUpdate = true;
    if (nucleons.instanceColor) nucleons.instanceColor.needsUpdate = true;
    nucGlow.scale.setScalar(Math.max(1.1, R * 7));
  }

  /* 底座与样品 */
  const sampleG = new THREE.Group();
  cuRoot.add(sampleG);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.46, .3, 96), new THREE.MeshStandardMaterial({ color: lin('#1b1f27'), roughness: .28, metalness: .85, envMapIntensity: 1.4 }));
  ped.position.y = .15;
  const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.24, .02, 96), new THREE.MeshStandardMaterial({ color: lin('#646b78'), roughness: .55, metalness: .3 }));
  pedTop.position.y = .31;
  const pedRimMat = new THREE.MeshBasicMaterial({ color: 0x3a8cff, toneMapped: false });
  const pedRim = new THREE.Mesh(new THREE.TorusGeometry(1.27, .022, 8, 160), pedRimMat);
  pedRim.rotation.x = Math.PI / 2;
  pedRim.position.y = .31;
  const pedGlow = sprite(0x3a8cff, .35);
  pedGlow.scale.set(4.2, 1.2, 1);
  pedGlow.position.y = .3;
  const backGlow = sprite(0xffffff, .3);
  backGlow.position.set(0, 1.3, -.8);
  sampleG.add(backGlow, ped, pedTop, pedRim, pedGlow);
  let spec = null;
  let specKind = '';
  let gasCol = null;

  const SPECIAL = {
    Au: ['#ffd889', 1, .2], Cu: ['#e38b63', 1, .2], Cs: ['#e5c87e', 1, .2], Os: ['#a8b6cc', 1, .2], Bi: ['#cdbbd8', 1, .2],
    Hg: ['#dfe3ea', 1, .02], C: ['#24252a', .3, .38], S: ['#e9cf3a', 0, .45], P: ['#c0483a', 0, .5], Se: ['#5a5b62', .5, .3],
    I: ['#3e3554', .6, .2], B: ['#4d4339', .25, .42], Si: ['#8a93a4', .8, .24], Ge: ['#a4a8b0', .85, .22], As: ['#8d9096', .75, .28],
    Sb: ['#b9bcc2', .9, .2], Te: ['#a9acb2', .85, .22], Po: ['#b7b9bf', .85, .25], At: ['#3b3d44', .6, .3], Br: ['#7a1d10', 0, .04],
  };
  const GASGLOW = { H: '#ff7fc4', He: '#ffc2a2', N: '#e07ae6', O: '#c3a6ff', F: '#f1ec9c', Cl: '#c6e66a', Ne: '#ff5a2a', Ar: '#b47cff', Kr: '#eef2ff', Xe: '#7fb0ff', Rn: '#ff6b6b' };

  function disposeSpec() {
    if (!spec) return;
    spec.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== cardFace) o.material.dispose(); });
    sampleG.remove(spec);
    spec = null;
  }
  function solidMat(e) {
    const sp = SPECIAL[e.s];
    if (sp) return new THREE.MeshStandardMaterial({ color: lin(sp[0]), metalness: sp[1], roughness: sp[2], envMapIntensity: sp[1] > .5 ? 3.4 : 1.6 });
    if (METAL.has(e.cat)) return new THREE.MeshStandardMaterial({ color: lin('#d3d8e0'), metalness: 1, roughness: .2, envMapIntensity: 3.4 });
    return new THREE.MeshStandardMaterial({ color: lin(e.cpk ? `#${e.cpk}` : '#9aa0aa'), metalness: .1, roughness: .45, envMapIntensity: 1.2 });
  }
  function buildSample(e, st) {
    disposeSpec();
    spec = new THREE.Group();
    gasCol = null;
    const baseY = .32;
    let note;
    if (st === 'gas') {
      specKind = 'gas';
      const c = GASGLOW[e.s] || '#dfe8ff';
      gasCol = new THREE.Color(c);
      const capMat = new THREE.MeshStandardMaterial({ color: lin('#cdd2da'), metalness: 1, roughness: .22, envMapIntensity: 1.6 });
      const capB = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .24, 48), capMat);
      capB.position.y = baseY + .12;
      const capT = capB.clone();
      capT.position.y = baseY + 2.5;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(.44, .44, 2.16, 64, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, metalness: 0, clearcoat: 1, transparent: true, opacity: .2, envMapIntensity: 1.8, depthWrite: false, side: THREE.DoubleSide }));
      tube.position.y = baseY + 1.31;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 2.0, 48), new THREE.MeshBasicMaterial({ color: gasCol.clone().lerp(new THREE.Color(1, 1, 1), .28), toneMapped: false, transparent: true, opacity: .92 }));
      core.position.y = tube.position.y;
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 2.0, 48, 1, true), new THREE.MeshBasicMaterial({ color: gasCol, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      halo.position.y = tube.position.y;
      const aura = sprite(gasCol, .85);
      aura.scale.set(3.4, 4.4, 1);
      aura.position.set(0, tube.position.y, -.3);
      core.renderOrder = 1; halo.renderOrder = 2; tube.renderOrder = 3;
      spec.add(aura, capB, core, halo, tube, capT);
      spec.userData = { core, halo, aura };
      note = e.cat === 'noble' ? '常温气态，通电后发出特征辉光' : '常温气态，放电管中可见辉光';
    } else if (st === 'liquid') {
      specKind = 'liquid';
      const isBr = e.s === 'Br';
      const mat = isBr
        ? new THREE.MeshPhysicalMaterial({ color: lin('#8a2412'), roughness: .04, metalness: 0, clearcoat: 1, transparent: true, opacity: .9, envMapIntensity: 1.4 })
        : new THREE.MeshStandardMaterial({ color: lin('#e3e7ee'), metalness: 1, roughness: .03, envMapIntensity: 2.2 });
      const pool = new THREE.Mesh(new THREE.SphereGeometry(.95, 96, 48), mat);
      pool.scale.set(1, .2, 1);
      pool.position.y = baseY + .17;
      spec.add(pool);
      [[.62, .5, .16], [-.55, .62, .12], [.15, -.72, .1]].forEach(([x, z, r]) => {
        const d = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), mat);
        d.scale.y = .7;
        d.position.set(x * 1.35, baseY + r * .6, z * 1.2);
        spec.add(d);
      });
      if (isBr) {
        const vap = sprite(0xc0502a, .45);
        vap.scale.set(2.4, 1.4, 1);
        vap.position.y = baseY + .7;
        spec.add(vap);
      }
      note = isBr ? '常温液态，红棕色，极易挥发' : '常温液态，银白色金属液体';
    } else if (st === 'unk') {
      specKind = 'unk';
      const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(.72, 1), new THREE.MeshBasicMaterial({ color: lin('#8fa6c8'), wireframe: true, transparent: true, opacity: .35 }));
      shell.position.y = baseY + 1.05;
      const spark = sprite(0x9fb8ff, .6);
      spark.scale.setScalar(1.2);
      spark.position.copy(shell.position);
      spec.add(shell, spark);
      spec.userData = { spark, shell };
      note = '人工合成，寿命极短，没有可观察的宏观样品';
    } else if (!METAL.has(e.cat)) {
      specKind = 'crystal';
      const mat = solidMat(e);
      mat.flatShading = true;
      const main = new THREE.Mesh(new THREE.IcosahedronGeometry(.62, 0), mat);
      main.scale.set(1, 1.3, 1);
      main.position.y = baseY + .78;
      main.rotation.set(.3, .2, .15);
      const a = new THREE.Mesh(new THREE.OctahedronGeometry(.34, 0), mat);
      a.scale.set(1, 1.4, 1);
      a.position.set(.72, baseY + .4, .2);
      a.rotation.set(.1, .6, -.35);
      const b = new THREE.Mesh(new THREE.OctahedronGeometry(.26, 0), mat);
      b.scale.set(1, 1.3, 1);
      b.position.set(-.66, baseY + .3, .3);
      b.rotation.set(-.2, .3, .4);
      spec.add(main, a, b);
      note = SPECIAL[e.s] && SPECIAL[e.s][1] > .5 ? '常温固态，带有金属光泽的晶体' : '常温固态';
    } else {
      specKind = 'metal';
      const ball = new THREE.Mesh(new THREE.SphereGeometry(.8, 96, 64), solidMat(e));
      ball.position.y = baseY + .8;
      spec.add(ball);
      note = '常温固态，金属光泽';
    }
    sampleG.add(spec);
    const cc = CAT[e.cat].color;
    pedRimMat.color.copy(lin(cc)).multiplyScalar(1.6);
    pedGlow.material.color.set(cc);
    const bg = gasCol || (SPECIAL[e.s] ? new THREE.Color(SPECIAL[e.s][0]) : new THREE.Color(METAL.has(e.cat) ? '#cfd8e6' : cc));
    backGlow.material.color.copy(bg);
    backGlow.material.opacity = gasCol ? .55 : specKind === 'metal' ? .55 : .3;
    backGlow.scale.set(gasCol ? 4.8 : 4.2, gasCol ? 5 : 4, 1);
    cuFill.color.copy(bg);
    return note;
  }

  /* 摆放：按屏幕像素换算到相机前方固定深度 */
  const CU_D = 10;
  const pv = new THREE.Vector3();
  function toLocal(px, py, out) {
    out.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1, .5).applyMatrix4(camera.projectionMatrixInverse);
    return out.multiplyScalar(-CU_D / out.z);
  }
  const PARTS = [[atomG, 0], [cardG, .12], [sampleG, .24]];
  const HOME = PARTS.map(() => new THREE.Vector3());
  let cuUnit = 1;
  function placeCloseup() {
    const H = innerHeight;
    const aw = innerWidth - panelW();
    const u = Math.min(H * .1, aw / 9.4);
    const a = toLocal(0, 0, pv).y;
    cuUnit = (a - toLocal(0, u, pv).y);
    toLocal(aw * .07, H * .47, HOME[0]);
    toLocal(aw * .46, H * .47, HOME[1]);
    toLocal(aw * .82, H * .47 + 1.6 * u, HOME[2]);
  }

  function updateCloseup(now, dt) {
    CU.k += (CU.goal - CU.k) * (1 - Math.exp(-dt * (CU.goal ? 4.5 : 7)));
    if (CU.goal === 0 && CU.k < .004) CU.k = 0;
    cuRoot.visible = CU.k > 0;
    cuKey.intensity = .9 * CU.k;
    cuFill.intensity = (gasCol ? 1.4 : .6) * CU.k;
    if (!cuRoot.visible) return;
    placeCloseup();
    const t = now * .001;
    const since = (now - CU.t0) / 1000;
    PARTS.forEach(([obj, delay], i) => {
      const p = CU.goal ? ease(clamp((since - delay) / .7, 0, 1)) : CU.k;
      obj.position.copy(HOME[i]);
      obj.position.y -= (1 - p) * 1.4 * cuUnit;
      obj.scale.setScalar(cuUnit * Math.max(.001, .55 + .45 * p) * (p > .001 ? 1 : 0.001));
      obj.visible = p > .01;
    });
    cuFill.position.copy(HOME[2]).add(pv.set(0, 1.6 * cuUnit, 1.5 * cuUnit));
    cardG.rotation.set(-.04 + Math.sin(t * .6) * .015, -.16 + Math.sin(t * .45) * .05, 0);
    cardG.position.y += Math.sin(t * .8) * .04 * cuUnit;
    nucleons.rotation.y = t * .25;
    nucleons.rotation.x = t * .11;
    nucGlow.material.opacity = .45 + .1 * Math.sin(t * 2.2);
    shellObjs.forEach((s) => {
      const n = s.els.length;
      s.els.forEach((m, i) => {
        const a = t * s.sp + s.ph + i * 2 * Math.PI / n;
        m.position.set(Math.cos(a) * s.r, Math.sin(a) * s.r, 0);
      });
    });
    if (spec) {
      if (specKind === 'metal' || specKind === 'crystal') spec.rotation.y = t * .35;
      if (specKind === 'gas') {
        const f = .88 + .08 * Math.sin(t * 9) + .04 * Math.sin(t * 23);
        spec.userData.core.material.opacity = .82 * f + .1;
        spec.userData.halo.material.opacity = .5 * f;
        spec.userData.aura.material.opacity = .75 * f;
      }
      if (specKind === 'unk') {
        spec.userData.shell.rotation.y = t * .5;
        spec.userData.spark.material.opacity = .25 + .5 * Math.abs(Math.sin(t * 3.1) * Math.sin(t * 1.7));
      }
    }
  }

  function closeCloseup() {
    if (!S.open) return;
    S.open = null;
    CU.goal = 0;
    document.body.classList.remove('cu-open');
    elView.hidden = true;
    modeView.hidden = false;
    if (CU.saved) {
      camT.t.copy(CU.saved.t); camT.r = CU.saved.r; camT.phi = CU.saved.phi; camT.theta = CU.saved.theta;
      CU.saved = null;
    }
  }
  function openCloseup(z) {
    const e = el(z);
    if (!S.open) {
      CU.saved = { t: camT.t.clone(), r: camT.r, phi: camT.phi, theta: camT.theta };
      camT.phi = 1.2;
      camT.r = CU.saved.r * .62;
      camT.t.set(CU.saved.t.x, 4.4, CU.saved.t.z - .5);
    }
    if (S.open !== z) CU.t0 = performance.now();
    S.open = z;
    CU.goal = 1;
    markTask('pick');
    if (z === 11) markTask('na');
    if (z === 2) markTask('he');
    if (z === 7 || z === 8) { S.picked.add(z); if (S.picked.has(7) && S.picked.has(8)) markTask('no'); }
    hideTip();
    setHover(null);
    canvas.classList.remove('pointing');
    document.body.classList.add('cu-open');
    modeView.hidden = true;
    elView.hidden = false;
    const st = stateAt(e, 298);
    drawCard(e);
    buildAtom(e);
    const note = buildSample(e, st);
    const groupText = e.g ? `第 ${e.g} 族` : CAT[e.cat].name;
    const prevE = z > 1 ? el(z - 1) : null;
    const nextE = z < 118 ? el(z + 1) : null;
    const v = (x, u, f) => x == null ? '—' : `${f ? f(x) : x}${u ? ` ${u}` : ''}`;
    elView.innerHTML = `<div class="el-head"><h2>${e.zh}</h2><span>${e.s}</span></div>
      <p class="el-sub"><i style="background:${CAT[e.cat].color}"></i>${e.z} · ${CAT[e.cat].name} · 第 ${e.p} 周期 · ${groupText}</p>
      <p class="el-conf">${e.conf}</p>
      <p class="el-shell">电子层 ${e.shellArr.join(' · ')}</p>
      <div class="el-rows">
        <div><span>相对原子质量</span><b>${massText(e)}</b></div>
        <div><span>原子半径</span><b>${v(e.r, 'pm')}</b></div>
        <div><span>电负性</span><b>${v(e.eneg, '', (x) => x.toFixed(2))}</b></div>
        <div><span>第一电离能</span><b>${v(e.ie, 'kJ/mol', (x) => x.toLocaleString('zh-CN'))}</b></div>
        <div><span>密度</span><b>${st === 'gas' && e.d != null && e.d < .02 ? `${+(e.d * 1000).toPrecision(3)} g/L` : v(e.d, 'g/cm³', PROPS.d.fmt)}</b></div>
        <div><span>熔点 / 沸点</span><b>${e.mp == null && e.bp == null ? '—' : `${v(e.mp, '', fmtK)} / ${v(e.bp, '', fmtK)} K`}</b></div>
        <div><span>常温状态</span><b>${STATE_NAME[st]}</b></div>
        <div><span>发现</span><b>${yearLabel(e.y)}</b></div>
      </div>
      <p class="el-use">${e.use}</p>
      <p class="el-note">${note}</p>
      <div class="el-nav">
        <button type="button" data-z="${z - 1}" ${prevE ? '' : 'disabled'}>← ${prevE ? prevE.s : ''}</button>
        <button type="button" data-close="1">返回</button>
        <button type="button" data-z="${z + 1}" ${nextE ? '' : 'disabled'}>${nextE ? nextE.s : ''} →</button>
      </div>`;
  }
  elView.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.close) closeCloseup(); else openCloseup(+b.dataset.z);
  });
  document.addEventListener('click', (ev) => {
    if (!S.open || ev.target === canvas) return;
    if (ev.target.closest('button, a, select, input, label, #elementView')) return;
    closeCloseup();
  });
  function massText(e) {
    const m = parseFloat(e.m);
    return e.z > 94 || ['Tc', 'Pm', 'Po', 'At', 'Rn', 'Fr', 'Ra', 'Ac', 'Np', 'Pu'].includes(e.s) ? `[${Math.round(m)}]` : m.toFixed(m < 10 ? 3 : 2);
  }
  function shade(hex, k) {
    const c = new THREE.Color(hex);
    return `#${c.lerp(new THREE.Color(k < 0 ? 0x000000 : 0xffffff), Math.abs(k)).getHexString()}`;
  }

  /* ---------- 动画循环 ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    const k = 1 - Math.exp(-dt * 7);

    if (S.playing) {
      playAcc += dt * 34;
      const y = Math.min(YEAR_MAX, Math.floor(playAcc));
      if (y !== S.year) setYear(y);
      if (y >= YEAR_MAX) play(false);
    }

    cam.t.lerp(camT.t, k);
    cam.r += (camT.r - cam.r) * k;
    cam.phi += (camT.phi - cam.phi) * k;
    cam.theta += (camT.theta - cam.theta) * k;
    applyCam();
    scene.fog.near = cam.r * 1.1;
    scene.fog.far = cam.r * 2.4;
    if (S.ch === 2 && S.mode === 'trend' && Math.abs(Math.sin(cam.theta)) > .5) markTask('side');

    const lt = now - layoutT0;
    tiles.forEach((t) => {
      const e = t.e;
      if (t.from && t.to) {
        const p = ease(clamp((lt - e.z * 4) / 900, 0, 1));
        let dr = t.to.rot - t.from.rot;
        dr = Math.atan2(Math.sin(dr), Math.cos(dr));
        t.cur = { x: t.from.x + (t.to.x - t.from.x) * p, z: t.from.z + (t.to.z - t.from.z) * p, rot: t.from.rot + dr * p, s: t.from.s + (t.to.s - t.from.s) * p, lift: Math.sin(Math.PI * p) * 1.1 };
      }
      t.h += (t.th - t.h) * k;
      t.col.lerp(t.tcol, k);
      t.op += (t.top - t.op) * k;
      t.eop += (t.teop - t.eop) * k;
      t.lc.lerp(t.tlc, k);
      t.lop += (t.tlop - t.lop) * k;
      t.emi.lerp(t.temi, k);
      t.gl += (t.tgl - t.gl) * k;
      t.metal += (t.tmetal - t.metal) * k;
      t.rough += (t.trough - t.rough) * k;
      t.lift += ((S.hover === e.z && !drag ? .16 : 0) - t.lift) * Math.min(1, k * 1.6);
      t.pop = Math.max(0, t.pop - dt * 1.6);

      const s = t.cur.s * (1 + Math.sin(t.pop * Math.PI) * .25);
      t.grp.position.set(t.cur.x, (t.cur.lift || 0) + t.lift, t.cur.z);
      t.grp.rotation.y = t.cur.rot;
      t.body.scale.set(s, Math.max(.02, t.h), s);
      t.edges.scale.set(s, Math.max(.02, t.h), s);
      t.label.scale.set(s, 1, s);
      t.label.position.y = t.h + .012;
      t.mat.color.copy(t.col);
      if (CU.k > 0) t.mat.color.multiplyScalar(1 - .86 * CU.k);
      t.mat.opacity = t.op;
      t.mat.depthWrite = t.op > .9;
      t.mat.emissive.copy(t.emi);
      if (t.pop > 0) t.mat.emissive.add(tmp.set(0x6fa8ff).multiplyScalar(t.pop * .8));
      t.mat.metalness = t.metal;
      t.mat.roughness = t.rough;
      t.edgeMat.opacity = t.eop;
      t.edges.visible = t.eop > .01;
      t.lmat.color.copy(t.lc);
      t.lmat.opacity = t.lop * (1 - .8 * CU.k);
      t.mat.envMapIntensity = .35 * (1 - .7 * CU.k);
      const gl = t.gl + t.pop * .6;
      t.glow.visible = gl > .01;
      if (t.glow.visible) {
        t.glow.material.color.copy(t.pop > t.gl ? tmp.set(0x6fa8ff) : t.gcol);
        t.glow.material.opacity = Math.min(.7, gl * .6);
        t.glow.position.y = t.h * .6;
        t.glow.scale.setScalar(1.2 + gl * 1.1);
      }
    });

    const gasOn = S.mode === 'temp';
    const speed = .35 + S.T / 2500;
    tiles.forEach((t, i) => {
      for (let j = 0; j < PER; j++) {
        const q = i * PER + j;
        const sd = partSeed[q];
        if (gasOn && t.gas) {
          const ph = (now * .001 * speed * sd[3] + sd[0]) % 1;
          partPos[q * 3] = t.grp.position.x + sd[1] * t.cur.s + Math.sin(ph * 6 + sd[0] * 9) * .05;
          partPos[q * 3 + 1] = t.grp.position.y + t.h + ph * 1.7;
          partPos[q * 3 + 2] = t.grp.position.z + sd[2] * t.cur.s;
        } else partPos[q * 3 + 1] = -999;
      }
    });
    partGeo.attributes.position.needsUpdate = true;

    const st = S.sel && S.mode === 'trend' ? tiles[S.sel - 1] : null;
    selRing.visible = !!st;
    if (st) {
      selRing.position.set(st.grp.position.x, .03, st.grp.position.z);
      selRing.rotation.y = st.cur.rot;
      selRing.scale.setScalar(st.cur.s * (1.05 + .06 * Math.sin(now * .005)));
    }
    updateGroupLine();

    updateCloseup(now, dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  addEventListener('keydown', (ev) => {
    if (ev.target.closest && ev.target.closest('input, select')) return;
    if (ev.key === 'Escape') closeCloseup();
    if (ev.key === 'ArrowRight') { if (S.open) { if (S.open < 118) openCloseup(S.open + 1); } else setChapter(S.ch + 1); }
    if (ev.key === 'ArrowLeft') { if (S.open) { if (S.open > 1) openCloseup(S.open - 1); } else setChapter(S.ch - 1); }
  });

  /* 启动 */
  const start = clamp((parseInt(location.hash.slice(1), 10) || 1) - 1, 0, CHAPTERS.length - 1);
  const c0 = CHAPTERS[start];
  S.ch = start; S.mode = c0.mode; S.layout = c0.layout; S.prop = c0.prop || 'r';
  if (c0.T) S.T = c0.T;
  if (c0.year) S.year = c0.year;
  S.shapes.add(S.layout);
  tiles.forEach((t) => { t.cur = target(t.e, S.layout); });
  applyLayout(true);
  computeTargets();
  tiles.forEach((t) => { t.h = t.th; t.col.copy(t.tcol); t.op = t.top; t.eop = t.teop; t.lc.copy(t.tlc); t.lop = t.tlop; t.lit = t.e.cat && discovered(t.e, S.year); });
  renderStory();
  renderPanel();
  resize();
  autoCam(true);
  requestAnimationFrame(frame);
  window.__periodic = { S, cam, camT, camera, setChapter, setMode, setLayout, setT, setYear, setGroup, openCloseup, closeCloseup, select, setProp };
})();
