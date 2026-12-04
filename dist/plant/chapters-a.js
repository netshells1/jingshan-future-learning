(() => {
  'use strict';
  const PL = window.PL;
  const V3 = THREE.Vector3;
  const { clamp, lerp, smooth, hash } = PL;

  /* ---------- 公用：根箱里的一株菜豆 ---------- */
  PL.heightOf = (s) => {
    if (!s || !s.germ) return 0;
    const above = s.hypo - s.depth - s.hook * 1.4;
    let h = above;
    if (s.hook < .2) h += s.epi + s.nodes.reduce((a, n) => a + n.inter, 0);
    return Math.max(0, h * Math.cos(s.collapse * 1.35));
  };
  PL.leafArea = (s) => {
    let a = s.uni > .2 ? 2 * .5 * s.uni * s.uni : 0;
    s.nodes.forEach((n) => { if (n.leaf > .25) a += 1.04 * n.leaf * n.leaf; });
    (s.branches || []).forEach((b) => b.leaves.forEach((l) => { a += 1.04 * l.leaf * l.leaf; }));
    return a;
  };
  PL.leafCount = (s) => (s.uni > .2 ? 2 : 0) + s.nodes.filter((n) => n.leaf > .25).length + (s.branches || []).reduce((a, b) => a + b.leaves.length, 0);

  PL.germDay = (sim) => {
    for (let i = 1; i < sim.days.length; i++) {
      if (sim.days[i].tt >= 22) { const a = sim.days[i - 1].tt, b = sim.days[i].tt; return i - 1 + (22 - a) / Math.max(1e-6, b - a); }
    }
    return Infinity;
  };
  PL.emergeDay = (sim) => {
    for (let i = 1; i < sim.days.length; i++) {
      if (sim.days[i].tt >= sim.TTem) { const a = sim.days[i - 1].tt, b = sim.days[i].tt; return i - 1 + (sim.TTem - a) / Math.max(1e-6, b - a); }
    }
    return Infinity;
  };

  PL.PlantBox = function (parent, o = {}) {
    const box = PL.makeRootBox({ w: o.w || 36, h: o.h || 40, d: o.d || 9, label: o.label || '根箱', sub: o.sub, seed: o.seed });
    box.position.set(o.x || 0, o.y || 0, o.z || 0);
    (o.mount || parent).add(box);
    const ud = box.userData;
    const holder = new THREE.Group();
    holder.position.set(0, ud.soilTop, ud.front + .15);
    box.add(holder);
    const rootHolder = new THREE.Group();
    rootHolder.position.set(0, ud.soilTop, ud.front + .1);
    box.add(rootHolder);
    const self = { box, holder, rootHolder, ud, sim: null, roots: [], plant: null, rootMesh: null, s: null, lastDay: -1, lastRoot: -1, lastT: 0, lastRT: 0 };
    self.setSim = (sim, rootOpt = {}) => {
      self.sim = sim;
      self.germDay = PL.germDay(sim);
      const vig = clamp(sim.days[Math.min(sim.days.length - 1, 30)].vigAvg / Math.max(.2, sim.vigStd), .35, 1.3);
      self.roots = Number.isFinite(self.germDay) ? PL.growRoots(Object.assign({ seed: o.seed || 1, days: sim.c.days, start: self.germDay, vigor: sim.L > 0 ? vig : .5, w: ud.w, depth: ud.soilTop - ud.soilBottom, origin: { x: 0, y: -sim.c.depth } }, rootOpt)) : [];
      self.lastDay = self.lastRoot = -1;
    };
    self.setRoots = (roots) => { self.roots = roots; self.lastRoot = -1; };
    self.update = (day, force, override) => {
      const now = performance.now();
      if (force || (Math.abs(day - self.lastDay) > .012 && now - self.lastT > 45)) {
        const s = PL.stateAt(self.sim, day);
        if (override) Object.assign(s, override(s));
        self.s = s;
        if (self.plant) { holder.remove(self.plant); PL.disposeTree(self.plant); }
        self.plant = PL.buildPlant(s, { leafless: o.leafless, seedKind: o.seedKind });
        holder.add(self.plant);
        self.lastDay = day; self.lastT = now;
      }
      if (force || (Math.abs(day - self.lastRoot) > .03 && now - self.lastRT > 100)) {
        if (self.rootMesh) { rootHolder.remove(self.rootMesh); PL.disposeTree(self.rootMesh); }
        self.rootMesh = PL.buildRoots(self.roots, day, { hairs: !!o.hairs, tipMark: !!o.tipMark });
        rootHolder.add(self.rootMesh);
        self.lastRoot = day; self.lastRT = now;
      }
    };
    self.anchor = (key) => {
      const a = self.plant && self.plant.userData.anchors[key];
      if (!a) return null;
      const g = self.plant.children[0];
      return g.localToWorld(a.clone());
    };
    self.rootAt = (day, frac = .5, order = 0) => {
      const r = self.roots.find((x) => x.order === order && x.t0 < day - .3 && x.pts.length > 3);
      if (!r) return null;
      const pts = r.pts.filter((p) => p.t <= day);
      if (pts.length < 2) return null;
      const p = pts[Math.floor((pts.length - 1) * frac)];
      return rootHolder.localToWorld(new V3(p.x, p.y, .3));
    };
    self.noduleAt = () => (self.rootMesh && self.rootMesh.userData.nodule ? rootHolder.localToWorld(self.rootMesh.userData.nodule.clone()) : null);
    self.rootLen = (day) => PL.rootLength(self.roots, day);
    return self;
  };

  const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
  const fmtLen = (cm) => cm >= 100 ? `${(cm / 100).toFixed(1)}` : `${Math.round(cm)}`;
  PL.fmt1 = fmt1;

  const CAM = (x, y, z, r, theta, phi) => ({ target: new V3(x, y, z), r, theta, phi });

  /* ==================== 00 认识植物 ==================== */
  const STAGES = [['seedling', '幼苗', 12], ['veg', '营养生长', 26], ['flower', '开花期', 40], ['pod', '结荚期', 55], ['ripe', '成熟期', 78]];
  const ORGANS = {
    root: ['根', '营养器官', '主根由胚根发育而来，一直向下扎；侧根从主根上分出，向四周伸展，主根和侧根组成<b>直根系</b>。根把植株固定在土里，并从土壤中吸收水和无机盐。主根上部和侧根上的小圆疙瘩是<b>根瘤</b>，里面的根瘤菌能把空气中的氮转变成植物可以利用的含氮物质。'],
    stem: ['茎', '营养器官', '茎上长叶的部位叫<b>节</b>，两节之间叫<b>节间</b>。茎顶端的<b>顶芽</b>让茎不断长高，叶腋里的<b>腋芽</b>长成侧枝——枝条就是由芽发育来的。茎里的导管把根吸收的水和无机盐运到叶，筛管把叶制造的有机物运到全身。'],
    leaf: ['叶', '营养器官', '菜豆最先长出的一对真叶是对生的心形<b>单叶</b>；之后每一节互生一片<b>三出复叶</b>：叶柄基部膨大成叶枕，两侧有托叶，叶轴顶端一枚对称的顶小叶，下面一对偏斜的侧小叶。小叶宽卵形、先端渐尖，从基部伸出三条主脉，属于<b>网状脉</b>。叶是进行光合作用、制造有机物的主要器官。'],
    flower: ['花', '生殖器官', '花序从叶腋长出，比叶短，花集中在花序顶端，属于<b>总状花序</b>。每朵花基部有一对小苞片托着钟形的花萼；花冠是<b>蝶形花冠</b>：旗瓣、两片翼瓣、两片合生的龙骨瓣。雄蕊和雌蕊藏在螺旋卷曲的龙骨瓣里，与结出果实和种子直接相关。'],
    fruit: ['果实', '生殖器官', '豆荚就是菜豆的果实，由花的子房发育而来，豆荚的壳是果皮。荚的基部还留着花萼，顶端尖尖的“喙”是花柱留下的。成熟后豆荚变黄变干，沿缝线裂开。'],
    seed: ['种子', '生殖器官', '豆荚里的豆粒是种子，由子房里的胚珠发育而来。豆粒凹进去的一侧有一块白色小疤，叫<b>种脐</b>，是种子从种柄上脱落后留下的痕迹（种柄把种子连在果皮上）。种子里的胚是一株新植物的雏形。'],
  };

  PL.chapter({
    short: '认识植物', title: '一株菜豆', kicker: '根 · 茎 · 叶 · 花 · 果实 · 种子',
    explain: `<p>根箱里种着一株菜豆。根箱前壁是一块玻璃，根贴着玻璃向下生长，土面以上的茎叶和土里的根可以同时看到。</p>
      <p>绿色开花植物通常有<b>根、茎、叶、花、果实、种子</b>六种器官。根、茎、叶负责吸收水分和无机盐、运输物质、制造有机物，合称<span class="key">营养器官</span>；花、果实、种子与繁殖后代有关，合称<span class="key">生殖器官</span>。</p>
      <p>在右侧点一个器官，镜头会移过去；在“生长时期”里切换，比较同一株菜豆在不同阶段的样子。</p>
      <p>农学上把菜豆的一生分成几个<b>生育期</b>：先是营养生长（出苗、一对单叶展开、陆续长出三出复叶），再转入生殖生长（开花、结荚、鼓粒、成熟）。右侧「生育期」一栏会随植株变化。</p>`,
    view: CAM(0, 46, 0, 130, .34, 1.22),
    build(ctx) {
      const { group, ui } = ctx;
      const pb = PL.PlantBox(group, { seed: 3 });
      pb.setSim(PL.simulate({ days: 80 }));
      const dish = new THREE.Group();
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(7, 6.4, 1, 36), PL.mat.potWhite());
      plate.position.y = .5; plate.receiveShadow = plate.castShadow = true;
      dish.add(plate);
      const SEED_AT = [[-3.6, 2.6, .4], [-1.6, 4.4, 2.1], [-4.4, 4.6, 4.2], [-2.2, 1, 1.4], [-4.8, .8, 5.5]];
      SEED_AT.forEach(([x, z, r], i) => {
        const s = PL.seedMesh('pinto');
        s.scale.setScalar(.85);
        s.position.set(x, 1.25, z);
        s.rotation.set(-Math.PI / 2, 0, r);
        if (i === 3) s.rotation.set(Math.PI, r, 0);
        dish.add(s);
      });
      const ripePod = PL.pod({ len: 10, fill: 1, ripe: 1, seeds: 5, open: .55, curve: .12 });
      ripePod.scale.setScalar(.95);
      ripePod.rotation.set(-.2, -.35, 0);
      ripePod.position.set(.6, 2.2, -4.6);
      dish.add(ripePod);
      dish.position.set(34, 0, 18);
      group.add(dish);
      const dishTop = () => dish.localToWorld(new V3(-3.2, 2, 2.8));
      const podTop = () => dish.localToWorld(new V3(2.2, 3.4, 0));

      let day = 40, target = 40, focus = null;
      ui.stats([['h', '株高', 'cm'], ['n', '叶片数', ''], ['la', '叶面积', 'cm²'], ['rl', '根总长', 'm'], ['fl', '花', ''], ['pod', '豆荚', '']]);
      const sec = ui.sec('器官');
      const setList = ui.list(sec, Object.entries(ORGANS).map(([k, v]) => [k, v[0], v[1]]), pick);
      const info = ui.note(ui.sec(''), '点上面任意一个器官，看它在植株上的位置。');
      const stageNote = ui.note(ui.sec('生育期'), '');
      const stageInfo = (s) => {
        if (!s.germ) return ['播种', '种子吸水膨胀，还没有萌发。'];
        if (!s.emerged) return ['萌发', '胚根已经扎进土里，胚轴弯成钩状向上顶土。'];
        if (s.hook > .2) return ['出苗期', '弯钩状的胚轴顶出土面，把子叶拉了出来。'];
        const n = s.nodes.filter((x) => x.leaf > 2).length;
        if (!s.flowering) {
          if (!n) return ['真叶期', '子叶已经出土变绿，第一对真叶——一对对生的心形单叶正在展开。子叶里储存的营养供幼苗生长。'];
          return [`复叶期 · 第 ${n} 片`, `主茎上已有 ${n} 片展开的三出复叶。${n >= 3 ? '下部叶腋的腋芽长成侧枝；子叶营养耗尽，已经皱缩脱落。' : '顶芽不断分化出新的节和叶。'}`];
        }
        if (s.mature) return ['成熟期', '大部分豆荚变黄变干，叶片发黄脱落，种子已经成熟。'];
        if (s.pods > 0) return ['结荚鼓粒期', `已结 ${s.pods} 个豆荚。受精后子房膨大成豆荚，种子在荚里逐渐鼓起。`];
        return ['开花期', '叶腋的花序陆续开花，植株不再明显长高，转向开花结果。'];
      };
      ui.condTitle('条件');
      const stageSeg = ui.seg({ label: '生长时期', options: STAGES.map(([k, n]) => [k, n]), value: 'flower', onChange: (k) => { target = STAGES.find((x) => x[0] === k)[2]; } });

      const L = {};
      L.main = ctx.label('主根', () => pb.rootAt(day, .55, 0), { side: 'left' });
      L.lat = ctx.label('侧根', () => pb.rootAt(day, .7, 1));
      L.cot = ctx.label('子叶', () => pb.anchor('cotyledon'));
      L.uni = ctx.label('单叶', () => pb.anchor('unifoliate'));
      L.tri = ctx.label('三出复叶', () => pb.anchor('trifoliate'));
      L.stem = ctx.label('茎', () => pb.anchor('stem'), { side: 'left' });
      L.flower = ctx.label('花', () => pb.anchor('flower'));
      L.pod = ctx.label('豆荚', () => pb.anchor('pod'));
      L.seed = ctx.label('种子', dishTop, { side: 'left' });
      L.ripe = ctx.label('成熟豆荚（剥开）', podTop);
      L.nod = ctx.label('根瘤', () => pb.noduleAt());
      L.branch = ctx.label('侧枝', () => pb.anchor('branch'), { side: 'left' });
      L.bud = ctx.label('顶芽', () => (pb.s && !pb.s.flowering ? pb.anchor('bud') : null));

      function pick(k) {
        setList(k);
        const o = ORGANS[k];
        info.set(`<b>${o[0]}</b>（${o[1]}）：${o[2]}`);
        const need = { flower: [36, 52, 40], fruit: [48, 80, 55], seed: [0, 99, 74] }[k];
        if (need && (target < need[0] || target > need[1])) {
          target = need[2];
          stageSeg.set(STAGES.find((x) => x[2] === target)[0]);
        }
        focus = k;
        Object.values(L).forEach((l) => l.hi(false));
        ({ root: [L.main, L.lat, L.nod], stem: [L.stem, L.branch, L.bud], leaf: [L.uni, L.tri], flower: [L.flower], fruit: [L.pod, L.ripe], seed: [L.seed, L.ripe] })[k].forEach((l) => l.hi(true));
      }
      const focusPos = (k) => ({
        root: () => pb.rootAt(day, .4, 0), stem: () => pb.anchor('stem'), leaf: () => pb.anchor('trifoliate') || pb.anchor('unifoliate'),
        flower: () => pb.anchor('flower'), fruit: () => pb.anchor('pod'), seed: dishTop,
      })[k]();

      return {
        update(t, dt) {
          const prev = day;
          day += (target - day) * Math.min(1, dt * 3);
          if (Math.abs(target - day) < .02) day = target;
          pb.update(day, prev === day && !pb.s);
          const s = pb.s;
          ui.set('h', fmt1(PL.heightOf(s)));
          ui.set('n', PL.leafCount(s));
          ui.set('la', Math.round(PL.leafArea(s)));
          ui.set('rl', (pb.rootLen(day) * 7.5 / 100).toFixed(1));
          ui.set('fl', s.open);
          ui.set('pod', s.pods);
          const [sn, st] = stageInfo(s);
          stageNote.set(`<b>${sn}</b>：${st}`);
          if (focus && Math.abs(target - day) < .3) {
            const p = focusPos(focus);
            if (p) PL.flyTo({ target: p, r: focus === 'root' ? 70 : 52, phi: 1.4 }, 1.2);
            focus = null;
          }
        },
        clock: () => ({ sub: '播种后', main: PL.fmtDay(day), note: STAGES.reduce((a, s) => (day >= s[2] - 6 ? s[1] : a), '幼苗') }),
      };
    },
  });

  /* ==================== 01 种子萌发 ==================== */
  const DISH_COL = ['#d9c27a', '#b7d86b', '#7fb6e8', '#e48b6a'];
  PL.chapter({
    short: '种子萌发', title: '种子萌发的条件', kicker: '对照实验 · 水分 · 温度 · 空气',
    explain: `<p>四个培养皿里各放 12 粒种子，下面垫着吸水纸：<b>1 号</b>不加水，保持干燥；<b>2 号</b>加水到纸刚好湿润；<b>3 号</b>加水把种子完全淹没，种子接触不到空气；<b>4 号</b>加水到湿润，然后放进冰箱。冰箱里不见光，但光照不是菜豆种子萌发的必要条件（见下文），所以 4 号和 2 号相比，起作用的只有温度。</p>
      <p>2 号是<span class="key">对照组</span>。其余三组和它相比，都只改变了一个条件，这种做法叫<span class="key">控制单一变量</span>。</p>
      <p>种子萌发的外界条件是<b>适宜的温度、一定的水分和充足的空气</b>；自身条件是胚完整、是活的，并且已度过休眠期。播放时间轴，看哪个培养皿里的种子先吸水胀大、再长出白色的胚根。</p>
      <p>萌发的种子很好认：<b>胚根</b>最先突破种皮，尖端是淡黄色的根冠，后面长出一圈细细的<b>根毛</b>；菜豆的<b>胚轴</b>接着拱成一个弯钩，玉米则伸出淡绿色、尖尖的<b>胚芽鞘</b>，旁边还会冒出几条种子根。</p>
      <p>每组用 12 粒而不是 1 粒，是为了<b>避免偶然因素</b>的影响；右侧的<span class="key">发芽率</span> = 萌发的种子数 ÷ 供检测的种子数 × 100%。播种前测一测发芽率，才能知道该播多少种子。光照不是菜豆种子萌发的必要条件，在光下和暗处都能萌发；而胚已死亡、被虫蛀坏或正处在休眠期的种子，条件再好也不萌发。</p>`,
    view: CAM(8, 0, 6, 150, 0, .72),
    time: { max: 120, unit: 'h', start: 0, speeds: [['1 小时/秒', 1], ['4 小时/秒', 4], ['1 天/秒', 24]], speedIndex: 1, marks: [[0, '0 h'], [24, '24 h'], [48, '48 h'], [72, '72 h'], [96, '96 h'], [120, '120 h']] },
    build(ctx) {
      const { group, ui } = ctx;
      const table = PL.makeTable(230, 120);
      table.position.y = .3;
      group.add(table);
      const st = { room: 25, fridge: 4, kind: 'pinto', mode: 'exp', iodine: false };
      const R = 10, xs = [-48, -16, 16, 48];
      const dishes = [];
      const glass = new THREE.MeshStandardMaterial({ color: 0xf2f8f8, roughness: .05, transparent: true, opacity: .2, depthWrite: false, envMapIntensity: 2, side: THREE.DoubleSide });
      const water = new THREE.MeshStandardMaterial({ color: 0x9fc6d6, roughness: .05, transparent: true, opacity: .28, depthWrite: false, envMapIntensity: 2.4 });
      const paperDry = new THREE.MeshStandardMaterial({ map: PL.tex.paper(), roughness: .95, color: 0xdcd8ce });
      const paperWet = new THREE.MeshStandardMaterial({ map: PL.tex.paper(), roughness: .5, color: 0xb4b3ac });
      const radMat = new THREE.MeshStandardMaterial({ color: 0xf7f0de, roughness: .45 });
      const exp = new THREE.Group();
      group.add(exp);
      xs.forEach((x, i) => {
        const g = new THREE.Group();
        g.position.set(x, .3, 0);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(R, R, .4, 48), glass);
        base.position.y = .2;
        const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.8, 48, 1, true), glass);
        wall.position.y = .9;
        const paper = new THREE.Mesh(new THREE.CircleGeometry(R - .4, 40), i === 0 ? paperDry : paperWet);
        paper.rotation.x = -Math.PI / 2; paper.position.y = .45; paper.receiveShadow = true;
        g.add(base, wall, paper);
        if (i === 2) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(R - .3, R - .3, 1.3, 40), water);
          w.position.y = 1.1; w.renderOrder = 3;
          g.add(w);
        }
        if (i === 3) {
          const frost = new THREE.MeshStandardMaterial({ color: 0xdfeeff, roughness: .3, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide });
          const cold = new THREE.Mesh(new THREE.BoxGeometry(2 * R + 6, 12, 2 * R + 6), frost);
          cold.position.y = 6.1; cold.renderOrder = 4;
          const edges = new THREE.LineSegments(new THREE.EdgesGeometry(cold.geometry), new THREE.LineBasicMaterial({ color: 0xbfd8ee, transparent: true, opacity: .5 }));
          edges.position.copy(cold.position);
          g.add(cold, edges);
        }
        const card = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardMaterial({ map: PL.tex.card(String(i + 1)), roughness: .8 }));
        card.rotation.x = -Math.PI / 2; card.position.set(0, .35, R + 4.5);
        g.add(card);
        const seeds = [];
        for (let j = 0; j < 12; j++) {
          const ring = j < 4 ? 3 : 6.8;
          const a = j < 4 ? j / 4 * Math.PI * 2 + .4 : (j - 4) / 8 * Math.PI * 2;
          const holder = new THREE.Group();
          holder.position.set(Math.cos(a) * ring, .9, Math.sin(a) * ring);
          holder.rotation.y = hash(i, j) * 6.28;
          g.add(holder);
          seeds.push({ holder, mesh: null, rad: null, lastL: -1, tg: 0, viable: hash(j + 3, i + 9) > .09 });
        }
        exp.add(g);
        dishes.push({ g, seeds, x });
      });

      const germMats = {
        rad: new THREE.MeshStandardMaterial({ color: 0xfff7e4, roughness: .4, emissive: 0x2a2416, emissiveIntensity: .35 }),
        tip: new THREE.MeshStandardMaterial({ color: 0xead08a, roughness: .45 }),
        hair: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, transparent: true, opacity: .8 }),
        hyp: new THREE.MeshStandardMaterial({ color: 0xe6ecb4, roughness: .45 }),
        coleo: new THREE.MeshStandardMaterial({ color: 0xd8e398, roughness: .45 }),
      };
      const hairGeo = new THREE.CylinderGeometry(.007, .007, 1, 3);
      hairGeo.translate(0, .5, 0);
      const tipGeo = new THREE.SphereGeometry(1, 10, 8);
      const shared = new Set([hairGeo, tipGeo]);
      const dropGerm = (o) => o.traverse((n) => { if (n.geometry && !shared.has(n.geometry)) n.geometry.dispose(); });
      const rootPath = (from, dir, len, drop, wob) => {
        const pts = [];
        for (let k = 0; k <= 10; k++) {
          const d = k / 10 * len;
          pts.push(from.clone().addScaledVector(dir, d).add(new V3(Math.sin(d * 2.2 + wob) * .06 * d, -drop * Math.min(1, d / .6), 0)));
        }
        return pts;
      };
      /* 萌发后的形态：胚根（根冠、根毛）＋ 菜豆胚轴弯钩 / 玉米胚芽鞘和种子根 */
      function buildGerm(kind, L, h) {
        const g = new THREE.Group();
        const cm = L / 10, z0 = kind === 'corn' ? .2 : .42;
        const r0 = kind === 'corn' ? .15 : .19;
        const radR = (u) => r0 * (1 - u * .45) * Math.min(1, (1 - u) * 14 + .35);
        const pts = rootPath(new V3(0, 0, z0), new V3(0, 0, 1), cm, .36, h * 6);
        g.add(new THREE.Mesh(PL.tube(pts, radR, 8), germMats.rad));
        const tipP = pts[pts.length - 1];
        const cap = new THREE.Mesh(tipGeo, germMats.tip);
        cap.scale.setScalar(r0 * .62);
        cap.position.copy(tipP);
        g.add(cap);
        if (L > 7) {
          const zoneA = .3, zoneB = Math.max(.31, cm - .35);
          const n = Math.min(70, Math.floor((zoneB - zoneA) * 34));
          if (n > 0) {
            const inst = new THREE.InstancedMesh(hairGeo, germMats.hair, n);
            const dm = new THREE.Object3D();
            for (let k = 0; k < n; k++) {
              const u = (zoneA + (zoneB - zoneA) * hash(k, h * 97)) / cm;
              const fi = u * 10, i0 = Math.min(9, Math.floor(fi));
              const p = pts[i0].clone().lerp(pts[i0 + 1], fi - i0);
              const a = hash(k * 3, 11) * Math.PI * 2;
              dm.position.copy(p);
              dm.rotation.set(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4);
              dm.scale.set(1, .1 + .14 * hash(k, 7) * Math.min(1, (cm - u * cm) / .8), 1);
              dm.updateMatrix();
              inst.setMatrixAt(k, dm.matrix);
            }
            g.add(inst);
          }
        }
        if (kind === 'pinto' && L > 9) {
          const hk = clamp((L - 9) / 15);
          const H = .25 + hk * 1.1;
          const b = new V3(0, .12, z0 - .05);
          const curve = new THREE.CatmullRomCurve3([
            b,
            b.clone().add(new V3(0, H * .55, .12)),
            b.clone().add(new V3(0, H, -.02)),
            b.clone().add(new V3(0, H - .12 - hk * .1, -.3 - hk * .1)),
            b.clone().add(new V3(0, H - .35 - hk * .2, -.42 - hk * .12)),
          ]);
          g.add(new THREE.Mesh(PL.tube(curve.getPoints(16), (u) => .16 * (1 - u * .25), 8), germMats.hyp));
        }
        if (kind === 'corn') {
          if (L > 4) {
            const cl = clamp((L - 4) / 18) * 1.5 + .12;
            const cp = [];
            for (let k = 0; k <= 8; k++) { const u = k / 8; cp.push(new V3(0, .12 + u * cl * .35, -.1 - u * cl)); }
            g.add(new THREE.Mesh(PL.tube(cp, (u) => .15 * (1 - Math.pow(u, 3) * .85), 8), germMats.coleo));
          }
          if (L > 11) {
            const sl = (L - 11) / 15 * cm * .7;
            [-1, 1].forEach((sd) => {
              const dir = new V3(sd * Math.sin(.75), 0, Math.cos(.75));
              g.add(new THREE.Mesh(PL.tube(rootPath(new V3(sd * .06, -.04, z0 - .05), dir, sl, .3, sd + h), (u) => .09 * (1 - u * .4), 6), germMats.rad));
            });
          }
        }
        return g;
      }

      const tgOf = (i, j) => {
        const T = i === 3 ? st.fridge : st.room;
        if (i === 0 || i === 2) return Infinity;
        if (!dishes[i].seeds[j].viable) return Infinity;
        if (T < 9 || T >= 42) return Infinity;
        let base = 30 * 17 / (T - 8);
        if (T > 32) base *= 1 + (T - 32) * .3;
        if (st.kind === 'corn') base *= 1.25;
        return base * (.75 + .6 * hash(j * 5 + 1, i * 3 + 2));
      };
      const imbOf = (i, t) => {
        if (i === 0) return 0;
        const tau = i === 2 ? 6 : i === 3 ? 15 : 9;
        return 1 - Math.exp(-t / tau);
      };
      const radLen = (i, j, t) => {
        const tg = dishes[i].seeds[j].tg;
        if (!(t > tg)) return 0;
        const T = i === 3 ? st.fridge : st.room;
        return Math.min(26, (t - tg) * .55 * clamp((T - 8) / 17, .2, 1.4));
      };
      function recalc() {
        dishes.forEach((d, i) => d.seeds.forEach((s, j) => { s.tg = tgOf(i, j); s.lastL = -1; }));
        series = DISH_COL.map((c, i) => ({ color: c, data: [] }));
        for (let t = 0; t <= 120; t += 2) dishes.forEach((d, i) => series[i].data.push([t, d.seeds.filter((s) => s.tg <= t).length / 12 * 100]));
      }
      function rebuildSeeds() {
        dishes.forEach((d) => d.seeds.forEach((s) => {
          if (s.mesh) s.holder.remove(s.mesh);
          s.mesh = PL.seedMesh(st.kind);
          s.mesh.rotation.x = -Math.PI / 2;
          if (st.kind === 'corn') s.mesh.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
          s.holder.add(s.mesh);
          s.lastL = -1;
        }));
      }
      let series = [];
      recalc(); rebuildSeeds();

      /* 种子结构 */
      const struct = new THREE.Group();
      struct.visible = false;
      group.add(struct);
      const structLabels = [];
      let iodMats = [];
      function buildStruct() {
        while (struct.children.length) { const c = struct.children.pop(); PL.disposeTree(c); }
        structLabels.forEach((l) => l.el.remove());
        structLabels.length = 0;
        iodMats = [];
        const S = 6.5;
        if (st.kind === 'pinto') {
          const whole = PL.seedMesh('pinto');
          whole.scale.setScalar(S); whole.rotation.x = -Math.PI / 2;
          whole.position.set(-22, S * .4 + .4, 0);
          struct.add(whole);
          const cotMat = new THREE.MeshStandardMaterial({ color: 0xefe4c6, roughness: .55 });
          iodMats.push([cotMat, 0xefe4c6, 0x1d2350]);
          const halves = [];
          [-1, 1].forEach((sd) => {
            const half = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), cotMat);
            half.scale.set(.78 * S, .4 * S, .48 * S);
            half.rotation.x = Math.PI;
            half.position.set(sd * 7.5 + 8, .4 * S + .3, 0);
            const cap = new THREE.Mesh(new THREE.CircleGeometry(1, 32), cotMat);
            cap.scale.set(.78 * S, .48 * S, 1);
            cap.rotation.x = -Math.PI / 2;
            cap.position.set(sd * 7.5 + 8, .4 * S + .32, 0);
            struct.add(half, cap);
            halves.push(cap.position.clone());
          });
          const emb = new THREE.Group();
          const embMat = new THREE.MeshStandardMaterial({ color: 0xf6efd8, roughness: .5 });
          const rad = new THREE.Mesh(new THREE.ConeGeometry(.42, 1.8, 14), embMat);
          rad.rotation.z = Math.PI / 2; rad.position.set(-1.6, 0, 0);
          const hyp = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 1.2, 14), embMat);
          hyp.rotation.z = Math.PI / 2; hyp.position.set(-.1, 0, 0);
          const plum = new THREE.Group();
          [-1, 1].forEach((sd) => {
            const lf = new THREE.Mesh(PL.leafGeo('uni'), new THREE.MeshStandardMaterial({ color: 0xe6e2b8, roughness: .5, side: THREE.DoubleSide }));
            lf.scale.setScalar(1.3);
            lf.rotation.set(0, Math.PI / 2 + sd * .35, 0);
            lf.position.set(.5, .15, sd * .2);
            plum.add(lf);
          });
          emb.add(rad, hyp, plum);
          emb.position.copy(halves[1]).add(new V3(-1.2, .35, -1.4));
          emb.rotation.y = .2;
          struct.add(emb);
          const w = (o, d) => () => struct.localToWorld(o.clone().add(d || new V3()));
          structLabels.push(
            ctx.label('种皮', w(whole.position, new V3(0, 2.5, 0))),
            ctx.label('子叶（两片）', w(halves[0], new V3(0, .2, 1.6)), { side: 'left' }),
            ctx.label('胚根', w(emb.position, new V3(-1.6, .4, .3)), { side: 'left' }),
            ctx.label('胚轴', w(emb.position, new V3(-.1, .5, .4))),
            ctx.label('胚芽', w(emb.position, new V3(1.6, .6, .2))),
          );
        } else {
          const whole = PL.seedMesh('corn');
          whole.scale.setScalar(S * 1.1); whole.rotation.set(-Math.PI / 2, 0, 0);
          whole.position.set(-20, S * .35, 0);
          struct.add(whole);
          const sec = PL.canvasTex(512, 640, (g) => drawCornSection(g, st.iodine), { repeat: [1, 1] });
          const plane = new THREE.Mesh(new THREE.PlaneGeometry(13, 16.25), new THREE.MeshStandardMaterial({ map: sec, transparent: true, alphaTest: .5, roughness: .6, side: THREE.DoubleSide }));
          plane.rotation.x = -Math.PI / 2;
          plane.position.set(8, .6, 0);
          struct.add(plane);
          const P = (u, v) => () => struct.localToWorld(new V3(8 + (u - .5) * 13, .8, (v - .5) * 16.25));
          structLabels.push(
            ctx.label('果皮和种皮', P(.86, .32)),
            ctx.label('胚乳', P(.58, .3)),
            ctx.label('子叶', P(.3, .62), { side: 'left' }),
            ctx.label('胚芽', P(.21, .5), { side: 'left' }),
            ctx.label('胚轴', P(.2, .66), { side: 'left' }),
            ctx.label('胚根', P(.22, .84), { side: 'left' }),
          );
        }
        if (st.iodine) iodMats.forEach(([m, a, b]) => m.color.setHex(b));
      }
      function drawCornSection(g, iod) {
        const W = 512, H = 640;
        g.clearRect(0, 0, W, H);
        const outline = new Path2D('M256 20 C380 30 470 120 470 300 C470 470 380 600 270 620 C200 630 120 600 80 520 C40 430 50 260 90 160 C130 70 190 18 256 20 Z');
        g.fillStyle = '#d9962c'; g.fill(outline);
        g.save(); g.clip(outline);
        g.fillStyle = iod ? '#20244f' : '#f6dc86';
        g.beginPath(); g.ellipse(300, 290, 165, 255, .05, 0, 7); g.fill();
        g.fillStyle = iod ? '#2e3468' : '#fbf0c2';
        g.beginPath(); g.ellipse(310, 200, 110, 130, 0, 0, 7); g.fill();
        g.fillStyle = '#efe1b0';
        g.beginPath(); g.ellipse(150, 400, 72, 210, -.08, 0, 7); g.fill();
        g.fillStyle = '#f7ecc8';
        g.beginPath(); g.ellipse(120, 410, 30, 150, -.08, 0, 7); g.fill();
        g.strokeStyle = '#c9b47a'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(112, 260); g.lineTo(112, 330); g.stroke();
        g.fillStyle = '#e4e8b0';
        g.beginPath(); g.ellipse(112, 300, 14, 50, 0, 0, 7); g.fill();
        g.fillStyle = '#f2e6c0';
        g.beginPath(); g.ellipse(115, 520, 12, 50, 0, 0, 7); g.fill();
        g.restore();
        g.strokeStyle = '#9b6618'; g.lineWidth = 6; g.stroke(outline);
      }

      ui.stats([['imb', '2 号吸水', '%'], ['rad', '2 号胚根平均长', 'mm'], ['room', '室温', '°C'], ['fr', '冰箱', '°C']]);
      const sb = ui.sec('萌发的种子');
      const setBars = ui.bars(sb, ['1 号 干燥', '2 号 湿润', '3 号 淹没', '4 号 低温'].map((t, i) => [t, DISH_COL[i]]));
      const sc = ui.sec('发芽率', '%');
      const chart = ui.chart(sc);
      ui.legend(sc, ['1 号 干燥', '2 号 湿润', '3 号 淹没', '4 号 低温'].map((t, i) => [t, DISH_COL[i]]));
      const note = ui.note(ui.sec(''), '');
      ui.condTitle('条件');
      ui.seg({ label: '看什么', options: [['exp', '萌发对照实验'], ['struct', '种子的结构']], value: 'exp', onChange: (k) => setMode(k) });
      ui.seg({ label: '种子', options: [['pinto', '菜豆'], ['corn', '玉米']], value: 'pinto', onChange: (k) => { st.kind = k; recalc(); rebuildSeeds(); if (st.mode === 'struct') buildStruct(); } });
      const sRoom = ui.slider({ label: '室温（1–3 号）', min: 5, max: 40, value: 25, unit: '°C', onInput: (v) => { st.room = v; recalc(); } });
      const sFr = ui.slider({ label: '冰箱（4 号）', min: 0, max: 12, value: 4, unit: '°C', onInput: (v) => { st.fridge = v; recalc(); } });
      const q = ui.quick([['iod', '滴一滴碘液', () => { st.iodine = !st.iodine; q.set(st.iodine ? 'iod' : null); buildStruct(); }]]);
      q.btn('iod').hidden = true;

      const dishLabels = dishes.map((d, i) => ctx.label(['1 号 干燥', '2 号 湿润', '3 号 淹没', '4 号 低温'][i], () => group.localToWorld(new V3(d.x - R * .55, 4, -R * .55)), { side: 'left' }));
      const radLabel = ctx.label('胚根', () => {
        const s = dishes[1].seeds.find((x) => x.rad && x.lastL > 4);
        return s ? s.rad.localToWorld(new V3(0, 0, s.lastL / 10 * .9)) : null;
      });

      function setMode(k) {
        st.mode = k;
        exp.visible = k === 'exp';
        struct.visible = k === 'struct';
        dishLabels.forEach((l) => { l.el.style.display = k === 'exp' ? '' : 'none'; });
        radLabel.el.style.display = k === 'exp' ? '' : 'none';
        q.btn('iod').hidden = k !== 'struct';
        sRoom.disable(k !== 'exp'); sFr.disable(k !== 'exp');
        if (k === 'struct') {
          buildStruct();
          PL.setupTime(null);
          PL.flyTo({ target: new V3(-2, 2, 0), r: 62, theta: 0, phi: .72 });
          note.set(st.kind === 'pinto'
            ? '菜豆种子由<b>种皮</b>和<b>胚</b>组成。胚包括胚芽、胚轴、胚根和两片肥厚的<b>子叶</b>，营养储存在子叶里。滴碘液，子叶会变蓝。'
            : '玉米籽粒的果皮和种皮紧贴在一起。里面除了胚，还有储存营养的<b>胚乳</b>；玉米只有一片子叶。滴碘液，胚乳会变蓝——那里储存着淀粉。');
        } else {
          structLabels.forEach((l) => l.el.remove()); structLabels.length = 0;
          PL.setupTime(ctx.def.time);
          PL.flyTo({ target: new V3(8, 0, 6), r: 150, theta: 0, phi: .72 });
        }
      }

      return {
        update(t) {
          if (st.mode !== 'exp') return;
          dishes.forEach((d, i) => {
            const imb = imbOf(i, t);
            d.seeds.forEach((s, j) => {
              s.mesh.scale.setScalar(1.3 * (1 + imb * .26));
              const L = radLen(i, j, t);
              if (Math.abs(L - s.lastL) > .25 || (L === 0 && s.lastL !== 0)) {
                if (s.rad) { s.holder.remove(s.rad); dropGerm(s.rad); s.rad = null; }
                if (L > .2) {
                  s.rad = buildGerm(st.kind, L, hash(i * 13 + j, 5));
                  s.rad.position.set(st.kind === 'corn' ? .6 : 0, 0, st.kind === 'corn' ? 0 : .2);
                  s.rad.rotation.y = st.kind === 'corn' ? Math.PI / 2 : 0;
                  s.holder.add(s.rad);
                }
                s.lastL = L;
              }
            });
          });
          const counts = dishes.map((d) => d.seeds.filter((s) => s.tg <= t).length);
          setBars(counts.map((c) => [c / 12, `${c}/12`]));
          const g2 = dishes[1].seeds.filter((s) => s.tg <= t);
          ui.set('imb', Math.round(imbOf(1, t) * 96));
          ui.set('rad', g2.length ? fmt1(g2.reduce((a, s, j) => a + radLen(1, dishes[1].seeds.indexOf(s), t), 0) / g2.length) : '0.0');
          ui.set('room', st.room); ui.set('fr', st.fridge);
          PL.drawChart(chart, { xr: [0, 120], yr: [0, 100], series, cursor: t, xlabels: [[0, '0'], [60, '60 h'], [120, '120 h']] });
          const T = st.room;
          let msg;
          if (t < 12) msg = '种子先吸水膨胀：1 号没有水，体积几乎不变；2、3、4 号的种子都在慢慢胀大。';
          else if (counts[1] === 0 && T >= 12) msg = '湿润的种子已经吸足了水，胚正在苏醒，再等一等。';
          else if (T < 12) msg = `室温只有 ${T} °C，连 2 号也很难萌发——温度太低，种子里的酶几乎不工作。`;
          else if (T >= 38) msg = `室温 ${T} °C 偏高，2 号萌发得明显更慢；温度再高，胚就会受到伤害。`;
          else msg = `2 号萌发 ${counts[1]}/12；1 号缺水、3 号缺少空气${st.fridge < 9 ? '、4 号温度太低' : ''}，${counts[0] + counts[2] + (st.fridge < 9 ? counts[3] : 0) === 0 ? '都没有萌发' : '萌发很少'}。${st.fridge >= 9 ? (counts[3] > 0 ? `把冰箱调到 ${st.fridge} °C 以后，4 号也开始萌发了，只是比 2 号慢。` : `冰箱 ${st.fridge} °C 仍然偏低，4 号到现在还没有萌发。`) : ''}`;
          note.set(msg);
        },
        clock: (t) => st.mode === 'exp' ? ({ sub: '放入种子后', main: `${Math.floor(t)} 小时`, note: PL.fmtHour(8 + t) }) : ({ sub: '解剖观察', main: st.kind === 'pinto' ? '菜豆种子' : '玉米籽粒', note: '放大约 6 倍' }),
      };
    },
  });

  /* ==================== 02 幼苗出土 ==================== */
  PL.chapter({
    short: '幼苗出土', title: '幼苗出土与黄化', kicker: '胚根 · 胚轴弯钩 · 子叶 · 叶绿素',
    explain: `<p>菜豆种子萌发时，<b>胚根</b>最先突破种皮，向下长成主根；随后<b>胚轴</b>伸长，弯成一个钩子把土顶开，再把两片<b>子叶</b>拉出地面。娇嫩的顶芽藏在弯钩后面，不会被土粒磨伤。</p>
      <p>左边的根箱见光，右边的罩在暗箱里。见光的幼苗很快把弯钩伸直，子叶张开并变绿；暗箱里的幼苗茎又细又长、颜色发黄，弯钩迟迟不伸直，这叫<span class="key">黄化</span>——叶绿素的形成需要光。</p>
      <p>子叶里的营养耗尽后，暗处的幼苗会倒伏死去。再试试把种子播得很深，看它还能不能出土。</p>
      <p>菜豆的子叶被胚轴带出地面，叫<b>子叶出土</b>；豌豆、玉米的子叶（或胚乳）留在土里，只有胚芽伸出地面，叫<b>子叶留土</b>。子叶出土的种子要顶开更多土，所以菜豆宜浅播。出土后的子叶变绿，能进行少量光合作用；等到第三片复叶展开，子叶里的营养耗尽，便皱缩脱落。</p>`,
    view: CAM(0, 40, 0, 112, .12, 1.3),
    time: { max: 16, unit: 'd', start: 0, speeds: [['1 小时/秒', 1 / 24], ['4 小时/秒', 1 / 6], ['1 天/秒', 1], ['3 天/秒', 3]], speedIndex: 2, marks: [[0, '第 0 天'], [4, '4'], [8, '8'], [12, '12'], [16, '16 天']] },
    build(ctx) {
      const { group, ui } = ctx;
      const st = { depth: 3, T: 26 };
      const A = PL.PlantBox(group, { x: -27, w: 30, seed: 5, label: '见光', sub: 'LIGHT' });
      const B = PL.PlantBox(group, { x: 27, w: 30, seed: 6, label: '暗箱', sub: 'DARK' });
      const dark = new THREE.MeshStandardMaterial({ color: 0x101112, roughness: .9 });
      const darkFront = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .3, transparent: true, opacity: .42, depthWrite: false });
      const cover = new THREE.Group();
      const cw = 38, ch = 62, cd = 16;
      cover.add(PL.box(1, ch, cd, dark, -cw / 2, ch / 2, 0), PL.box(1, ch, cd, dark, cw / 2, ch / 2, 0), PL.box(cw, ch, 1, dark, 0, ch / 2, -cd / 2), PL.box(cw + 1, 1, cd + 1, dark, 0, ch, 0));
      const front = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), darkFront);
      front.position.set(0, ch / 2, cd / 2 + .1); front.renderOrder = 6;
      cover.add(front);
      cover.position.set(27, 0, 0);
      group.add(cover);
      let simA, simB, emA;
      let series = [];
      function recalc() {
        simA = PL.simulate({ days: 17, T: st.T, depth: st.depth, light: 'natural' });
        simB = PL.simulate({ days: 17, T: st.T, depth: st.depth, light: 'dark' });
        A.setSim(simA); B.setSim(simB);
        emA = PL.emergeDay(simA);
        const a = [], b = [];
        for (let d = 0; d <= 16; d += .25) { a.push([d, PL.heightOf(PL.stateAt(simA, d))]); b.push([d, PL.heightOf(PL.stateAt(simB, d))]); }
        series = [{ color: '#b7d86b', data: a }, { color: '#e9d36a', data: b, dash: true }];
      }
      recalc();
      ui.stats([['ha', '见光苗高', 'cm'], ['hb', '暗处苗高', 'cm'], ['chl', '见光 · 叶绿素', '%'], ['res', '暗处 · 子叶储备', '%'], ['em', '出土', ''], ['stB', '暗处幼苗', '']]);
      const sc = ui.sec('苗高', 'cm');
      const chart = ui.chart(sc);
      ui.legend(sc, [['见光', '#b7d86b'], ['暗箱', '#e9d36a', true]]);
      const note = ui.note(ui.sec(''), '');
      ui.condTitle('条件');
      ui.slider({ label: '播种深度', min: 1, max: 9, step: .5, value: 3, unit: 'cm', onInput: (v) => { st.depth = v; recalc(); } });
      ui.slider({ label: '气温', min: 10, max: 36, value: 26, unit: '°C', onInput: (v) => { st.T = v; recalc(); } });
      ctx.label('弯钩', () => A.s && A.s.hook > .3 && A.s.emerged ? A.anchor('hook') : null);
      ctx.label('子叶', () => A.s && A.s.emerged ? A.anchor('cotyledon') : null);
      ctx.label('胚轴', () => A.s && A.s.germ ? A.anchor('hypocotyl') : null, { side: 'left' });
      ctx.label('主根', () => A.rootAt(PL.time.t, .5), { side: 'left' });
      ctx.label('种子', () => A.s && !A.s.germ ? A.anchor('seed') : null);
      ctx.label('黄化苗', () => B.s && B.s.emerged ? B.anchor('stem') || B.anchor('hook') || B.anchor('hypocotyl') : null);
      return {
        update(t) {
          A.update(t); B.update(t);
          const a = A.s, b = B.s;
          ui.set('ha', a.emerged ? fmt1(PL.heightOf(a)) : '0.0');
          ui.set('hb', b.emerged ? fmt1(PL.heightOf(b)) : '0.0');
          ui.set('chl', a.emerged ? Math.round(a.green * 100) : 0, a.green > .8 ? 'good' : '');
          ui.set('res', Math.round(b.reserve * 100), b.reserve < .25 ? 'warn' : '');
          ui.set('em', a.failed ? '未能出土' : a.emerged ? `第 ${emA.toFixed(1)} 天` : '未出土', a.failed ? 'warn' : '');
          ui.set('stB', b.failed ? '未能出土' : b.collapse > .1 ? '倒伏' : b.emerged ? '黄化' : '未出土', b.collapse > .1 || b.failed ? 'warn' : '');
          PL.drawChart(chart, { xr: [0, 16], yr: [0, 22], series, cursor: t, xlabels: [[0, '0'], [8, '8'], [16, '16 天']] });
          let msg;
          if (a.failed) msg = `播种深度 ${st.depth} cm：胚轴还没顶出土面，子叶里的营养就已经用完了。播种太深，幼苗出不了土。`;
          else if (!a.germ) msg = '种子正在吸水，胚根马上要突破种皮。';
          else if (!a.emerged) msg = '胚根向下长，胚轴弯成钩状向上顶土。';
          else if (b.collapse > .1) msg = '暗处幼苗的子叶营养耗尽，茎支撑不住，倒伏了；见光的幼苗已经靠自己的叶进行光合作用。';
          else if (a.hook > .2) msg = '见光的幼苗刚出土，弯钩正在伸直；暗箱里的幼苗弯钩一直不伸直。';
          else msg = '见光的幼苗子叶张开、变绿，长出一对单叶；暗处的幼苗又细又长，颜色发黄。';
          note.set(msg, a.failed || b.collapse > .1);
        },
        clock: (t) => ({ sub: '播种后', main: PL.fmtDay(t), note: PL.fmtHour((t % 1) * 24) }),
      };
    },
  });

  /* ==================== 03 根的生长 ==================== */
  const ZONES = [['cap', '根冠', '位于根尖最前端，像一顶帽子，保护里面幼嫩的分生区。'], ['mer', '分生区', '细胞小、排列紧密、细胞核大，能不断分裂产生新细胞。'], ['elo', '伸长区', '细胞迅速伸长，是根长长最快的部位；根向下弯曲也发生在这里。'], ['mat', '成熟区', '细胞停止伸长，表皮细胞向外突起形成大量<b>根毛</b>，是吸收水和无机盐的主要部位。']];
  function drawRootTip(cv, zone) {
    const dpr = Math.min(2, devicePixelRatio);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W) return;
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#16130f'; g.fillRect(0, 0, W, H);
    const cy = H / 2, rh = 22;
    const xs = { mat: [6, W * .42], elo: [W * .42, W * .72], mer: [W * .72, W * .86], cap: [W * .86, W - 8] };
    const dim = (k) => (zone && zone !== k ? .35 : 1);
    const col = (k, a) => `rgba(${k === 'mat' ? '226,214,184' : k === 'elo' ? '236,224,196' : k === 'mer' ? '244,232,206' : '214,196,160'},${a})`;
    for (let x = 6; x < xs.mat[1]; x += 4) {
      if (Math.floor(x) % 9 === 0) {
        g.strokeStyle = `rgba(240,232,210,${.55 * dim('mat')})`; g.lineWidth = 1;
        const up = (x * 7) % 2 ? -1 : 1;
        g.beginPath(); g.moveTo(x, cy + up * rh); g.lineTo(x - 4, cy + up * (rh + 10 + (x * 13 % 9))); g.stroke();
      }
    }
    Object.entries(xs).forEach(([k, [a, b]]) => {
      g.globalAlpha = dim(k);
      const cw = k === 'mat' ? 26 : k === 'elo' ? 18 : k === 'mer' ? 6 : 9;
      const rows = k === 'mer' ? 7 : 5;
      for (let r = 0; r < rows; r++) {
        const y0 = cy - rh + r * (2 * rh / rows);
        let x = a + (r % 2) * cw * .4;
        let w = cw;
        while (x < b) {
          let ww = Math.min(w, b - x);
          if (k === 'elo') ww = Math.min(b - x, 6 + (b - x) / (b - a) * 0 + (x - a) / (b - a) * -10 + 18);
          let top = y0, hh = 2 * rh / rows;
          if (k === 'cap') {
            const f = (x - a) / (b - a);
            const lim = rh * Math.sqrt(Math.max(0, 1 - f * f));
            if (Math.abs(y0 + hh / 2 - cy) > lim) { x += ww; continue; }
          }
          g.fillStyle = col(k, .9);
          g.strokeStyle = 'rgba(110,90,60,.8)';
          g.lineWidth = 1;
          g.fillRect(x, top, ww - 1, hh - 1);
          g.strokeRect(x, top, ww - 1, hh - 1);
          if (k === 'mer') { g.fillStyle = 'rgba(120,80,60,.8)'; g.beginPath(); g.arc(x + ww / 2, top + hh / 2, 1.6, 0, 7); g.fill(); }
          x += ww;
        }
      }
      g.globalAlpha = 1;
      g.fillStyle = zone === k ? '#b7d86b' : 'rgba(255,255,255,.55)';
      g.font = '11px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText(ZONES.find((z) => z[0] === k)[1], (a + b) / 2, H - 6);
      if (zone === k) { g.strokeStyle = '#b7d86b'; g.lineWidth = 1.5; g.strokeRect(a, cy - rh - 4, b - a, 2 * rh + 8); }
    });
  }

  PL.chapter({
    short: '根的生长', title: '根的生长与向地性', kicker: '根冠 · 分生区 · 伸长区 · 成熟区',
    explain: `<p>根尖从顶端往后依次是：<b>根冠</b>（像帽子一样起保护作用）、<b>分生区</b>（细胞小，不断分裂）、<b>伸长区</b>（细胞迅速伸长，根长长最快的部位）、<b>成熟区</b>（表皮细胞向外突起形成大量<b>根毛</b>，是吸收水和无机盐的主要部位）。根箱里的主根尖端按这四个区着色：淡黄褐色的帽子是根冠，乳白不透明的一小段是分生区，透亮光滑的是伸长区，再往后长满根毛的就是成熟区。点右侧的分区可以拉近观察。</p>
      <p>根能不断长长，一方面靠分生区细胞<span class="key">分裂</span>增加细胞数量，一方面靠伸长区细胞<span class="key">伸长</span>增大细胞体积。</p>
      <p>到了设定的那一天，根箱会被转过一个角度。几个小时后，根尖又重新弯向下方，这就是根的<span class="key">向地性</span>。注意：弯曲只发生在根尖后面正在伸长的那一段，已经长成的部分形状不变。</p>
      <p>根毛又细又多，大大增加了根吸水的面积，但也很容易被碰断，所以移栽幼苗时要<b>带土坨</b>。播种两周左右，主根上部会长出一个个小疙瘩，这是<b>根瘤</b>：土壤里的根瘤菌钻进根里定居，把空气中的氮气转变成含氮物质供植物利用，植物则为根瘤菌提供有机物。</p>`,
    view: CAM(0, 26, 0, 118, .12, 1.42),
    time: { max: 16, unit: 'd', start: 0, speeds: [['1 小时/秒', 1 / 24], ['4 小时/秒', 1 / 6], ['1 天/秒', 1]], speedIndex: 2, marks: [[0, '第 0 天'], [16, '16 天']] },
    build(ctx) {
      const { group, ui } = ctx;
      const st = { rot: 90, day: 8, zone: null };
      const pivot = new THREE.Group();
      pivot.position.set(0, 26, 0);
      group.add(pivot);
      const stand = new THREE.Group();
      stand.add(PL.box(4, 26, 4, PL.mat.darkMetal(), 0, 13, -9), PL.box(30, 2, 14, PL.mat.darkMetal(), 0, 1, -9));
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 3, 28), PL.mat.metal());
      axle.rotation.x = Math.PI / 2; axle.position.set(0, 26, -7.6);
      stand.add(axle);
      group.add(stand);
      const P = PL.PlantBox(group, { mount: pivot, w: 30, h: 40, seed: 11, y: -21, hairs: true, tipMark: true, label: '根箱', sub: '可转动' });
      const sim = PL.simulate({ days: 17 });
      P.setSim(sim);
      const germ = P.germDay;
      let roots, series = [];
      const rotAt = (t) => st.rot * Math.PI / 180 * smooth(st.day, st.day + .08, t);
      function recalc() {
        const th = st.rot * Math.PI / 180;
        roots = PL.growRoots({ seed: 11, days: 17, start: germ, vigor: 1, w: 30, depth: 36, origin: { x: 0, y: -3 }, laterals: .55, basal: false, gravity: (t) => (t < st.day || !th ? { x: 0, y: -1 } : { x: -Math.sin(th), y: -Math.cos(th) }) });
        P.setRoots(roots);
        const d = [];
        for (let t = 0; t <= 16; t += .2) d.push([t, mainLen(t)]);
        series = [{ color: '#e9dcc0', data: d }];
        PL.setupTime(Object.assign({}, ctx.def.time, { start: PL.time.t, autoplay: PL.time.playing, marks: [[0, '第 0 天'], [st.day, st.rot ? `第 ${st.day} 天 转 ${st.rot}°` : '', true], [16, '16 天']] }));
      }
      const mainLen = (t) => {
        const r = roots[0]; let L = 0;
        for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; if (b.t > t) { if (a.t < t) L += Math.hypot(b.x - a.x, b.y - a.y) * (t - a.t) / (b.t - a.t); break; } L += Math.hypot(b.x - a.x, b.y - a.y); }
        return L;
      };
      recalc();
      ui.stats([['len', '主根长', 'cm'], ['ang', '根尖偏离竖直', '°'], ['lat', '侧根', '条'], ['box', '根箱角度', '°'], ['v', '主根生长', 'mm/h'], ['st', '状态', '']]);
      const sz = ui.sec('根尖纵切（示意）');
      const tipCv = ui.chart(sz, 'cells');
      const setZone = ui.list(sz, ZONES.map(([k, n]) => [k, n, '']), (k) => pickZone(k));
      const zn = ui.note(sz, '点一个分区，看它的细胞有什么特点。');
      const sc = ui.sec('主根长度', 'cm');
      const chart = ui.chart(sc);
      ui.condTitle('条件');
      ui.seg({ label: '把根箱转过', options: [[0, '不转'], [90, '90°'], [180, '180°']], value: 90, onChange: (k) => { st.rot = k; recalc(); } });
      ui.slider({ label: '转动的时间', min: 4, max: 12, value: 8, unit: '', fmt: (v) => `第 ${v} 天`, onInput: (v) => { st.day = v; recalc(); } });
      const tipInfo = (t, back) => {
        const r = roots[0];
        const pts = []; for (const p of r.pts) { if (p.t > t) break; pts.push(p); }
        if (pts.length < 2) return null;
        let acc = 0;
        for (let i = pts.length - 1; i > 0; i--) {
          const a = pts[i - 1], b = pts[i];
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          if (acc + d >= back) { const f = (back - acc) / d; return { x: lerp(b.x, a.x, f), y: lerp(b.y, a.y, f), ang: Math.atan2(b.y - a.y, b.x - a.x) }; }
          acc += d;
        }
        return { x: pts[0].x, y: pts[0].y, ang: -Math.PI / 2 };
      };
      const RZ = PL.ROOT_ZONES;
      const zoneBack = { cap: RZ.mer * .35, mer: (RZ.mer + RZ.elo) / 2, elo: (RZ.elo + RZ.mat) / 2, mat: RZ.mat + .9 };
      const zl = {};
      ZONES.forEach(([k, n]) => { zl[k] = ctx.label(n, () => { if (PL.view.r > 48 && st.zone !== k) return null; const p = tipInfo(PL.time.t, zoneBack[k]); return p ? P.rootHolder.localToWorld(new V3(p.x, p.y, .4)) : null; }, { side: k === 'mat' || k === 'mer' ? 'left' : 'right' }); });
      ctx.label('根尖', () => { if (PL.view.r <= 48) return null; const p = tipInfo(PL.time.t, 0); return p ? P.rootHolder.localToWorld(new V3(p.x, p.y, .4)) : null; });
      function pickZone(k) {
        st.zone = k; setZone(k);
        Object.entries(zl).forEach(([kk, l]) => l.hi(kk === k));
        zn.set(`<b>${ZONES.find((z) => z[0] === k)[1]}</b>：${ZONES.find((z) => z[0] === k)[2]}`);
        drawRootTip(tipCv, k);
        const p = tipInfo(PL.time.t, zoneBack[k]);
        if (p) PL.flyTo({ target: P.rootHolder.localToWorld(new V3(p.x, p.y, 0)), r: 13, phi: 1.5, theta: .05 });
      }
      requestAnimationFrame(() => drawRootTip(tipCv, null));
      let lastLen = 0, lastT = 0;
      return {
        update(t) {
          const th = rotAt(t);
          pivot.rotation.z = th;
          P.update(t, false, (s) => ({ bend: th * smooth(st.day + .2, st.day + 3, t) }));
          const L = mainLen(t);
          const tip = tipInfo(t, 0);
          const worldAng = tip ? tip.ang + th : -Math.PI / 2;
          const dev = Math.abs(((worldAng + Math.PI / 2 + Math.PI) % (2 * Math.PI)) - Math.PI) * 180 / Math.PI;
          ui.set('len', fmt1(L));
          ui.set('ang', t > germ ? Math.round(dev) : 0, dev > 20 ? 'warn' : '');
          ui.set('lat', roots.filter((r) => r.order === 1 && r.t0 < t).length);
          ui.set('box', Math.round(th * 180 / Math.PI));
          const ve = Math.abs(t - lastT) > 1e-4 ? (L - lastLen) / ((t - lastT) * 24) * 10 : 0;
          if (Math.abs(t - lastT) > .02) { ui.set('v', Math.max(0, ve).toFixed(2)); lastLen = L; lastT = t; }
          const turned = st.rot && t > st.day;
          const back = turned && dev < 15;
          ui.set('st', t < germ ? '种子吸水' : !turned ? '向下生长' : back ? '已重新向下' : '正在弯曲', back ? 'good' : turned ? 'warn' : '');
          PL.drawChart(chart, { xr: [0, 16], yr: [0, 40], series, cursor: t, vmarks: st.rot ? [{ x: st.day, label: '转动', color: '#e48b6a' }] : [], xlabels: [[0, '0'], [8, '8'], [16, '16 天']] });
        },
        clock: (t) => ({ sub: '播种后', main: PL.fmtDay(t), note: PL.fmtHour((t % 1) * 24) }),
      };
    },
  });

  /* ==================== 04 光合速率 ==================== */
  PL.chapter({
    short: '光合速率', title: '光照强度与光合作用', kicker: '金鱼藻放氧 · 光补偿点 · 光饱和点',
    mood: 'night',
    explain: `<p>天黑以后，温室里只开着一盏补光灯。灯下的烧杯里插着一枝<b>金鱼藻</b>——一种沉在水里生活的植物。它进行光合作用放出的<b>氧气</b>会从茎的断口冒出来，数一数每分钟冒出多少个气泡，就能比较光合作用的快慢。用试管收集这些气体，把快要熄灭的卫生香伸进去，卫生香会重新燃烧起来，说明气体是氧气。</p>
      <p>光合作用可以写成：<b>二氧化碳 + 水 →（光能，叶绿体）→ 有机物（储存着能量）+ 氧气</b>。植物同时还在进行呼吸作用：<b>有机物（储存着能量）+ 氧气 → 二氧化碳 + 水 + 能量</b>。</p>
      <p>把灯移近，光照变强，气泡越来越多；可是光强到了一定程度，气泡数就不再增加了，光合作用不再加快。（以下是拓展内容）这时的光照强度叫<span class="key">光饱和点</span>。灯离得太远，光合作用制造的有机物还抵不上呼吸作用消耗的，<b>净光合速率</b>为负；两者正好相等时的光照强度叫<span class="key">光补偿点</span>。</p>
      <p>再试试提高 CO₂ 浓度、改变温度：光合作用的原料（CO₂ 和水）、条件（光）以及酶的活性（受温度影响）都会改变它的速率。</p>`,
    view: CAM(6, 22, 0, 128, -.5, 1.24),
    build(ctx) {
      const { group, ui } = ctx;
      const st = { d: 30, co2: 420, T: 25, count: 0, acc: 0, panelX: 30 };
      const table = PL.makeTable(220, 110);
      table.position.y = .3;
      group.add(table);
      const glass = new THREE.MeshStandardMaterial({ color: 0xeef7f7, roughness: .04, transparent: true, opacity: .16, depthWrite: false, envMapIntensity: 3, side: THREE.DoubleSide });
      const bk = new THREE.Group();
      bk.position.y = .3;
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 22, 48, 1, true), glass);
      wall.position.y = 11; wall.renderOrder = 6;
      const bot = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, .5, 48), glass);
      bot.position.y = .25;
      const water = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 18, 48), new THREE.MeshStandardMaterial({ color: 0x86b2c0, roughness: .1, transparent: true, opacity: .16, depthWrite: false }));
      water.position.y = 9.3; water.renderOrder = 5;
      const surf = new THREE.Mesh(new THREE.CircleGeometry(6.8, 48), new THREE.MeshStandardMaterial({ color: 0xbcd8e0, roughness: .05, transparent: true, opacity: .25, depthWrite: false, envMapIntensity: 3 }));
      surf.rotation.x = -Math.PI / 2; surf.position.y = 18.3; surf.renderOrder = 5;
      bk.add(wall, bot, water, surf);
      const gradMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 });
      for (let i = 1; i <= 8; i++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(i % 2 ? .9 : 1.6, .14), gradMat);
        const a = -.9;
        m.position.set(Math.sin(a) * 7.05, i * 2.2, Math.cos(a) * 7.05);
        m.rotation.y = a;
        bk.add(m);
      }
      group.add(bk);
      const sprig = new THREE.Group();
      const sprMat = new THREE.MeshStandardMaterial({ color: 0x4f7f32, roughness: .6 });
      const stemPts = [];
      for (let i = 0; i <= 10; i++) stemPts.push(new V3(Math.sin(i * .5) * .25, 1.2 + i * 1.5, Math.cos(i * .4) * .2));
      sprig.add(new THREE.Mesh(PL.tube(stemPts, .14, 6, false), sprMat));
      const needle = new THREE.CylinderGeometry(.03, .05, 1, 4);
      needle.translate(0, .5, 0);
      const inst = new THREE.InstancedMesh(needle, sprMat, 17 * 9 * 2);
      let ni = 0;
      const dummy = new THREE.Object3D();
      for (let w = 0; w < 17; w++) {
        const y = 1.6 + w * .82;
        const len = 1.4 + Math.sin(w / 16 * Math.PI) * .9 - (w > 13 ? (w - 13) * .3 : 0);
        for (let k = 0; k < 9; k++) {
          const a = k / 9 * Math.PI * 2 + w * .4;
          for (let f = 0; f < 2; f++) {
            dummy.position.set(Math.sin(y * .33) * .25, y, 0);
            dummy.rotation.set(0, a, 1.05 - (f ? .25 : 0) + (w > 12 ? -.3 : 0));
            dummy.rotateZ(f ? .18 : -.18);
            dummy.scale.set(1, len * (f ? .7 : 1), 1);
            dummy.updateMatrix();
            inst.setMatrixAt(ni++, dummy.matrix);
          }
        }
      }
      inst.count = ni;
      sprig.add(inst);
      sprig.position.set(-1, .5, 0);
      group.add(sprig);
      const cut = new V3(-1 + Math.sin(16.2 * .33) * .25, 17, 0);
      const thermo = new THREE.Group();
      const tg = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, 24, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .35 }));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.5, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc8322a, roughness: .3 }));
      bulb.position.y = -12;
      const liq = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1, 8), new THREE.MeshStandardMaterial({ color: 0xc8322a, roughness: .3, emissive: 0x300000 }));
      thermo.add(tg, bulb, liq);
      thermo.position.set(-4.2, 13.5, -2.6);
      thermo.rotation.z = -.14;
      group.add(thermo);

      const panel = new THREE.Group();
      panel.add(PL.box(12, 38, 1.4, new THREE.MeshStandardMaterial({ color: 0x141618, roughness: .5, metalness: .6 }), 0, 0, 0));
      const ledMats = [0xff5fa8, 0x9b7bff, 0xffffff].map((c) => new THREE.MeshBasicMaterial({ color: c }));
      for (let col = 0; col < 3; col++) for (let r = 0; r < 9; r++) {
        const led = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), ledMats[(r + col) % 3]);
        led.position.set(-3.4 + col * 3.4, -15 + r * 3.75, .75);
        panel.add(led);
      }
      const stand = PL.box(1.4, 18, 1.4, PL.mat.darkMetal(), 0, -27, -1.4);
      panel.add(stand, PL.box(10, 1, 8, PL.mat.darkMetal(), 0, -36, -1.4));
      panel.rotation.y = -Math.PI / 2;
      panel.position.set(30, 37, 0);
      group.add(panel);
      const spot = new THREE.SpotLight(0xf6e9ff, 2, 260, .55, .7, 1.2);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.position.set(28, 30, 0);
      spot.target.position.set(0, 8, 0);
      group.add(spot, spot.target);
      const glow = new THREE.PointLight(0xc49bff, .6, 80, 2);
      glow.position.set(27, 30, 0);
      group.add(glow);
      const rulerTex = PL.canvasTex(1024, 64, (g, w, hh) => {
        g.fillStyle = '#d8d3c4'; g.fillRect(0, 0, w, hh);
        g.fillStyle = '#222'; g.font = 'bold 18px sans-serif';
        for (let cm = 0; cm <= 80; cm++) {
          const x = cm / 80 * (w - 10) + 5;
          const l = cm % 10 === 0 ? 30 : cm % 5 === 0 ? 20 : 11;
          g.fillRect(x, 0, 2, l);
          if (cm % 10 === 0) g.fillText(String(cm), x + 3, 52);
        }
      });
      const ruler = new THREE.Mesh(new THREE.PlaneGeometry(80, 4), new THREE.MeshStandardMaterial({ map: rulerTex, roughness: .7 }));
      ruler.rotation.x = -Math.PI / 2; ruler.position.set(40, .35, 10);
      group.add(ruler);

      const bubbles = [];
      const bMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transparent: true, opacity: .75, envMapIntensity: 3, emissive: 0x222233 });
      const bGeo = new THREE.SphereGeometry(1, 10, 8);
      for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(bGeo, bMat); m.visible = false; group.add(m); bubbles.push({ m, on: false }); }

      const model = (I) => {
        const fT = Math.exp(-Math.pow((st.T - 30) / 11, 2));
        const fC = clamp(st.co2 / (st.co2 + 380) * 1.905, .2, 1.6);
        const Pmax = 26 * fT * fC;
        const Rd = 1.1 * Math.pow(2, (st.T - 25) / 10);
        const K = 420 * (fC > 1 ? fC : 1);
        const Is = K * 2.6;
        const norm = 1 - Math.exp(-Is / K);
        const Pg = I >= Is ? Pmax : Pmax * (1 - Math.exp(-I / K)) / norm;
        const Ic = Pmax > Rd ? -K * Math.log(1 - Rd / Pmax * norm) : Infinity;
        return { Pg, Rd, Pn: Pg - Rd, Pmax, K, Ic, Is };
      };
      const Iof = (d) => 264 * Math.pow(30 / d, 2);

      ui.stats([['d', '灯的距离', 'cm'], ['I', '光强', 'μmol·m⁻²·s⁻¹'], ['b', '气泡', '个/分'], ['n', '已数', '个'], ['pg', '总光合速率', ''], ['r', '呼吸速率', '']]);
      const note = ui.note(ui.sec(''), '');
      const sc = ui.sec('净光合速率', 'μmol O₂·m⁻²·s⁻¹');
      const chart = ui.chart(sc, 'tall');
      ui.legend(sc, [['CO₂ 420 ppm · 25 °C', 'rgba(255,255,255,.35)', true], ['当前条件', '#b7d86b']]);
      ui.condTitle('条件');
      ui.slider({ label: '灯与烧杯的距离', min: 10, max: 80, value: 30, unit: 'cm', onInput: (v) => { st.d = v; st.count = 0; } });
      ui.slider({ label: 'CO₂ 浓度', min: 200, max: 1200, step: 20, value: 420, unit: 'ppm', onInput: (v) => { st.co2 = v; st.count = 0; } });
      ui.slider({ label: '气温', min: 5, max: 45, value: 25, unit: '°C', onInput: (v) => { st.T = v; st.count = 0; } });
      ctx.label('金鱼藻', () => group.localToWorld(new V3(1.5, 7, 1)));
      ctx.label('氧气泡', () => group.localToWorld(cut.clone().add(new V3(.8, .6, 0))));
      ctx.label('温度计', () => thermo.localToWorld(new V3(0, 12.5, 0)), { side: 'left' });
      ctx.label('LED 补光灯', () => panel.localToWorld(new V3(0, 18, 0)));
      const refCurve = [];
      { const save = [st.co2, st.T]; st.co2 = 420; st.T = 25; for (let I = 0; I <= 2400; I += 40) refCurve.push([I, model(I).Pn]); [st.co2, st.T] = save; }
      return {
        update(t, dt) {
          st.panelX += (st.d - st.panelX) * Math.min(1, dt * 5);
          panel.position.x = st.panelX;
          spot.position.x = st.panelX - 2;
          glow.position.x = st.panelX - 3;
          const I = Iof(st.d);
          spot.intensity = clamp(I / 264 * 2.2, .25, 9);
          glow.intensity = .4 + Math.min(1.5, I / 600);
          const m = model(I);
          const rate = Math.max(0, m.Pn) * 2.1;
          st.acc += dt * rate / 60;
          while (st.acc >= 1) {
            st.acc -= 1;
            const b = bubbles.find((x) => !x.on);
            if (b) { b.on = true; b.m.visible = true; b.y = cut.y; b.ph = Math.random() * 6; b.s = .16 + Math.random() * .14; b.m.scale.setScalar(b.s); st.count++; }
          }
          bubbles.forEach((b) => {
            if (!b.on) return;
            b.y += dt * (3.2 + b.s * 8);
            b.m.position.set(cut.x + Math.sin(b.y * 2 + b.ph) * .15, b.y, cut.z + Math.cos(b.y * 1.6 + b.ph) * .15);
            if (b.y > 18.2) { b.on = false; b.m.visible = false; }
          });
          liq.scale.y = clamp((st.T + 10) / 60, .05, 1) * 22;
          liq.position.y = -12 + liq.scale.y / 2;
          ui.set('d', Math.round(st.d)); ui.set('I', Math.round(I)); ui.set('b', Math.round(rate)); ui.set('n', st.count);
          ui.set('pg', fmt1(m.Pg)); ui.set('r', fmt1(m.Rd));
          let msg, warn = false;
          if (m.Pn <= 0) { msg = '灯太远，光太弱：光合作用产生的氧气还不够呼吸作用消耗，净光合速率为负，看不到气泡。'; warn = true; }
          else if (I > m.Is) msg = '再把灯移近，气泡也不怎么增加了：光照已经超过光饱和点，这时限制光合作用的是 CO₂ 浓度或温度。';
          else msg = '灯越近，光越强，气泡越多：在这个范围内，光照强度是限制光合作用的主要因素。';
          if (st.T >= 40) { msg = `水温 ${st.T} °C 太高，酶的活性下降，呼吸作用却更强，气泡反而变少。`; warn = true; }
          if (st.T <= 8) { msg = `水温只有 ${st.T} °C，酶的活性很低，即使灯很近，气泡也很少。`; warn = true; }
          note.set(msg, warn);
          const cur = [];
          for (let x = 0; x <= 2400; x += 40) cur.push([x, model(x).Pn]);
          PL.drawChart(chart, {
            xr: [0, 2400], yr: [-4, 30], series: [{ color: 'rgba(255,255,255,.35)', data: refCurve, dash: true }, { color: '#b7d86b', data: cur }],
            points: [{ x: Math.min(I, 2400), y: m.Pn, color: '#fff' }],
            vmarks: [Number.isFinite(m.Ic) && m.Ic < 2300 ? { x: m.Ic, label: '补偿点', color: 'rgba(228,139,106,.8)' } : null, { x: Math.min(2300, m.Is), label: '饱和点', color: 'rgba(127,182,232,.8)' }].filter(Boolean),
            xlabels: [[0, '0'], [1200, '1200'], [2400, '2400 光强']],
          });
        },
        clock: () => ({ sub: '夜晚 21:30 · 只开补光灯', main: String(Math.round(Iof(st.d))), note: '光照强度 μmol·m⁻²·s⁻¹' }),
      };
    },
  });
})();
