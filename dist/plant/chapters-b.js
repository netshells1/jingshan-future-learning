(() => {
  'use strict';
  const PL = window.PL;
  const V3 = THREE.Vector3;
  const { clamp, lerp, smooth } = PL;
  const fmt1 = PL.fmt1;
  const CAM = (x, y, z, r, theta, phi) => ({ target: new V3(x, y, z), r, theta, phi });
  const glassMat = () => new THREE.MeshStandardMaterial({ color: 0xeef7f7, roughness: .04, transparent: true, opacity: .17, depthWrite: false, envMapIntensity: 3, side: THREE.DoubleSide });
  const liquid = (c, o = .35) => new THREE.MeshStandardMaterial({ color: c, roughness: .08, transparent: true, opacity: o, depthWrite: false });
  function beaker(R, H, liqH, liqMat) {
    const g = new THREE.Group();
    const w = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 40, 1, true), glassMat());
    w.position.y = H / 2; w.renderOrder = 6;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(R, R, .4, 40), glassMat());
    b.position.y = .2;
    g.add(w, b);
    if (liqMat) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(R - .15, R - .15, liqH, 40), liqMat);
      l.position.y = liqH / 2 + .3; l.renderOrder = 5;
      g.add(l);
      g.userData.liq = l;
    }
    return g;
  }

  /* ==================== 05 制造淀粉 ==================== */
  const STEPS = [
    ['dark', '暗处理', '把整株菜豆放进黑暗处一昼夜（约 24 小时）。', '让叶片里原有的淀粉运走或耗尽，这样最后检测到的淀粉只可能是实验期间新制造的。', true],
    ['mask', '遮光', '用两片黑纸从上下两面夹住叶片的一部分，用回形针固定。', '夹住的部分照不到光，没夹住的部分照得到光，同一片叶上形成对照，只有“光”这一个变量不同。'],
    ['light', '光照', '把植株放在阳光下（或强光灯下）照射 3～4 小时。', '见光部分进行光合作用制造淀粉；遮光部分照不到光，不能制造淀粉。'],
    ['pick', '摘叶', '摘下这片叶，去掉黑纸片。', '把叶片取下来，才能进行脱色和检验。'],
    ['alcohol', '酒精脱色', '把叶片放进盛有酒精的小烧杯，再把小烧杯放进大烧杯的热水里隔水加热，约 10 分钟。', '叶绿素溶解在酒精里，叶片变成黄白色、酒精变绿，之后才看得清碘液的颜色。酒精易燃，所以不能直接加热。', true],
    ['rinse', '漂洗', '用镊子夹出叶片，在清水里漂洗。', '洗去叶片表面的酒精，叶片也会变软，便于平铺。'],
    ['iodine', '滴碘液', '把叶片平铺在培养皿里，滴加碘液，几分钟后用清水冲掉碘液，观察颜色。', '淀粉遇碘变蓝：哪里变蓝，哪里就有淀粉。'],
  ];
  const STEP_SPOT = {
    dark: { target: new V3(-40, 62, -6), r: 150, theta: .15, phi: 1.28 },
    mask: { target: new V3(-37, 40, 0), r: 62, theta: .2, phi: 1.22 },
    light: { target: new V3(-40, 48, -4), r: 120, theta: .15, phi: 1.25 },
    pick: { target: new V3(-26, 36, 6), r: 80, theta: .15, phi: 1.2 },
    alcohol: { target: new V3(-8, 22, -4), r: 62, theta: .1, phi: 1.2 },
    rinse: { target: new V3(20, 6, -6), r: 56, theta: .05, phi: .95 },
    iodine: { target: new V3(44, 4, 4), r: 50, theta: 0, phi: .85 },
  };
  PL.chapter({
    short: '制造淀粉', title: '绿叶在光下制造有机物', kicker: '暗处理 · 遮光对照 · 脱色 · 碘液检验',
    explain: `<p>这是一个经典实验，一共七步：暗处理 → 遮光 → 光照 → 摘叶 → 酒精脱色 → 漂洗 → 滴碘液。右侧的步骤卡写明了每一步怎么做、为什么要这样做；点下方的按钮依次完成，镜头会移到正在操作的器材上，「叶片现在的样子」会随之变化。</p>
      <p>其中有两步可以试着<b>跳过</b>：不做暗处理，或者不用酒精脱色。看看最后的结果会怎样，再想想这两步为什么不能省。</p>
      <p>实验结论：叶片<span class="key">见光部分</span>遇碘变蓝，说明产生了淀粉；<span class="key">遮光部分</span>不变蓝。可见<b>光是绿叶制造有机物不可缺少的条件</b>，淀粉是光合作用的产物。</p>`,
    view: CAM(2, 26, 0, 165, .15, 1.2),
    build(ctx) {
      const { group, ui } = ctx;
      const table = PL.makeTable(230, 110);
      table.position.y = .3;
      group.add(table);
      const T0 = .3;
      /* 盆栽 */
      const pot = new THREE.Group();
      const potBody = new THREE.Mesh(new THREE.CylinderGeometry(8, 6, 13, 28), PL.mat.pot());
      potBody.position.y = 6.5; potBody.castShadow = potBody.receiveShadow = true;
      const potSoil = new THREE.Mesh(new THREE.CircleGeometry(7.6, 28), PL.mat.soil());
      potSoil.rotation.x = -Math.PI / 2; potSoil.position.y = 13.05;
      pot.add(potBody, potSoil);
      pot.position.set(-42, T0, -8);
      group.add(pot);
      const sim = PL.simulate({ days: 30 });
      const plant = PL.buildPlant(PL.stateAt(sim, 28));
      plant.position.set(-42, T0 + 13, -8);
      plant.scale.setScalar(1.05);
      group.add(plant);
      /* 暗箱 */
      const darkBox = new THREE.Mesh(new THREE.BoxGeometry(34, 62, 34), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .9 }));
      darkBox.castShadow = true;
      darkBox.position.set(-42, 140, -8);
      group.add(darkBox);
      /* 灯 */
      const lamp = new THREE.Group();
      const lampHead = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 6, 32, 1, true), PL.mat.darkMetal());
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0x555555 });
      const bulb = new THREE.Mesh(new THREE.CircleGeometry(8.6, 32), bulbMat);
      bulb.rotation.x = Math.PI / 2; bulb.position.y = -2.8;
      lamp.add(lampHead, bulb);
      lamp.position.set(-42, 78, -8);
      group.add(lamp);
      const lampLight = new THREE.SpotLight(0xfff4d8, 0, 160, .7, .6, 1);
      lampLight.position.set(-42, 74, -8); lampLight.target.position.set(-42, 20, -8);
      group.add(lampLight, lampLight.target);
      /* 水浴 */
      const tri = new THREE.Group();
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const leg = PL.box(.8, 16, .8, PL.mat.darkMetal(), Math.cos(a) * 9, 8, Math.sin(a) * 9); tri.add(leg); }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(10, .4, 8, 40), PL.mat.darkMetal());
      ring.rotation.x = Math.PI / 2; ring.position.y = 16;
      tri.add(ring);
      const flameMat = new THREE.MeshBasicMaterial({ color: 0x6ea8ff, transparent: true, opacity: 0 });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5, 16), flameMat);
      flame.position.y = 5;
      const burner = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3, 3, 20), PL.mat.metal());
      burner.position.y = 1.5;
      tri.add(burner, flame);
      tri.position.set(-8, T0, -4);
      group.add(tri);
      const bigB = beaker(9, 18, 13, liquid(0x9fc6d6, .22));
      bigB.position.set(-8, T0 + 16.4, -4);
      group.add(bigB);
      const alcMat = liquid(0xf2f2e8, .3);
      const smallB = beaker(4.2, 14, 9, alcMat);
      smallB.position.set(-8, T0 + 17, -4);
      group.add(smallB);
      /* 清水、碘液 */
      const rinse = beaker(10, 6, 4, liquid(0xa9cfdc, .25));
      rinse.position.set(20, T0, -6);
      group.add(rinse);
      const dish = new THREE.Group();
      dish.add(new THREE.Mesh(new THREE.CylinderGeometry(12, 12, .5, 48), glassMat()));
      const dwall = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 1.6, 48, 1, true), glassMat());
      dwall.position.y = .8; dish.add(dwall);
      dish.position.set(44, T0 + .25, 4);
      group.add(dish);
      const dropper = new THREE.Group();
      const dropGlass = new THREE.Mesh(new THREE.CylinderGeometry(.5, .25, 9, 12), new THREE.MeshStandardMaterial({ color: 0x8c5a2b, roughness: .1, transparent: true, opacity: .6 }));
      const bulbR = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 10), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: .6 }));
      bulbR.position.y = 5.2; bulbR.scale.y = 1.4;
      dropper.add(dropGlass, bulbR);
      dropper.position.set(60, T0 + 6, -10);
      group.add(dropper);

      /* 叶片 */
      const st = { dark: 0, mask: 0, light: 0, chl: 1, iod: 0, skipped: {}, done: -1 };
      const leafCv = document.createElement('canvas');
      leafCv.width = 256; leafCv.height = 512;
      const leafTex = new THREE.CanvasTexture(leafCv);
      leafTex.encoding = THREE.sRGBEncoding;
      const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, roughness: .6, side: THREE.DoubleSide, alphaTest: .4, transparent: false });
      const leaf = new THREE.Mesh(PL.leafGeo('tri'), leafMat);
      leaf.scale.setScalar(16);
      group.add(leaf);
      const MASK = [.22, .78, .42, .62];
      const maskMat = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: .8, side: THREE.DoubleSide });
      const masks = [new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), maskMat)];
      masks.forEach((m) => {
        m.scale.set(.66, .12, (MASK[3] - MASK[2]) * 1.02);
        m.position.set(0, -.005, (MASK[2] + MASK[3]) / 2);
        m.visible = false;
        leaf.add(m);
      });
      function paintLeaf() {
        const g = leafCv.getContext('2d');
        const W = 256, H = 512;
        g.clearRect(0, 0, W, H);
        const base = st.dark ? 0 : 1;
        const outS = Math.max(base, st.light), inS = base;
        const col = (starch) => {
          const green = [74, 128, 46], pale = [226, 214, 160];
          let c = green.map((v, i) => lerp(pale[i], v, st.chl));
          if (st.iod > 0) {
            const tgt = starch > .4 ? [30, 34, 78] : [176, 118, 48];
            const k = st.iod * (st.chl > .5 ? .25 : 1);
            c = c.map((v, i) => lerp(v, tgt[i], k));
          }
          return `rgb(${c.map(Math.round).join(',')})`;
        };
        g.fillStyle = col(outS); g.fillRect(0, 0, W, H);
        g.fillStyle = col(inS);
        g.fillRect(0, (1 - MASK[3]) * H, W, (MASK[3] - MASK[2]) * H);
        g.strokeStyle = `rgba(255,255,240,${.25 + .3 * st.chl})`; g.lineWidth = 4;
        g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 0); g.stroke();
        g.lineWidth = 2;
        for (let i = 1; i < 8; i++) { const y = H - i * H / 8; [-1, 1].forEach((s) => { g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + s * 40, y - 20, W / 2 + s * 110, y - 60); g.stroke(); }); }
        leafTex.needsUpdate = true;
      }
      paintLeaf();
      const P = {
        plant: { p: new V3(-36, T0 + 40, 2), r: new THREE.Euler(-.9, .3, 0) },
        hand: { p: new V3(-18, T0 + 34, 14), r: new THREE.Euler(-1.25, 0, 0) },
        alcohol: { p: new V3(-8, T0 + 20, -4), r: new THREE.Euler(-.05, 0, 0), s: 7 },
        rinse: { p: new V3(20, T0 + 2.4, -6), r: new THREE.Euler(-Math.PI / 2 + .05, 0, 0), s: 9 },
        dish: { p: new V3(44, T0 + 1.2, 4), r: new THREE.Euler(-Math.PI / 2, 0, 0), s: 11 },
      };
      let from = null, to = P.plant, mv = 1;
      const setPose = (k) => { from = { p: leaf.position.clone(), q: leaf.quaternion.clone(), s: leaf.scale.x }; to = P[k]; mv = 0; };
      leaf.position.copy(P.plant.p); leaf.setRotationFromEuler(P.plant.r);

      ui.stats([['step', '步骤', '/ 7'], ['chl', '叶绿素', '%'], ['out', '见光部分淀粉', ''], ['in', '遮光部分淀粉', '']]);
      const sv = ui.sec('叶片现在的样子');
      const leafView = ui.chart(sv, 'cells');
      const sl = ui.sec('实验步骤', '依次完成');
      const stepsEl = document.createElement('ol');
      stepsEl.className = 'steps';
      const rows = STEPS.map(([, n, op, why, sk], i) => {
        const li = document.createElement('li');
        li.innerHTML = `<i>${i + 1}</i><div><b>${n}${sk ? '<em>可跳过</em>' : ''}</b><p class="op">${op}</p><p class="why">目的：${why}</p></div><span class="tag"></span>`;
        stepsEl.appendChild(li);
        return li;
      });
      sl.appendChild(stepsEl);
      const note = ui.note(ui.sec(''), '');
      const res = ui.note(ui.sec('结果'), '完成全部步骤后，在这里看结果。');
      ui.condTitle('操作');
      const q = ui.quick([['do', '做这一步', () => act(false)], ['skip', '跳过（会怎样？）', () => act(true)]]);
      const sReset = ui.seg({ label: '', options: [['again', '从头再做一次']], value: null, onChange: () => PL.enter(5) });
      sReset.btn('again').classList.add('wide');
      let anim = null;
      const L = {
        mask: ctx.label('黑纸片', () => (masks[0].visible ? masks[0].localToWorld(new V3(.45, 0, 0)) : null)),
        lit: ctx.label('见光部分', () => (st.done >= 1 ? leaf.localToWorld(new V3(.12, 0, .2)) : null), { side: 'left' }),
        alc: ctx.label('酒精', () => (st.done >= 3 ? smallB.localToWorld(new V3(4, 10, 0)) : null)),
        water: ctx.label('清水（水浴）', () => (st.done >= 3 ? bigB.localToWorld(new V3(-9, 8, 0)) : null), { side: 'left' }),
        iod: ctx.label('碘液', () => dropper.localToWorld(new V3(0, 7, 0))),
      };
      const TAG = { done: '✓ 完成', skip: '已跳过', run: '进行中', now: '下一步', todo: '' };
      function paintSteps() {
        rows.forEach((li, i) => {
          const s = i <= st.done ? (st.skipped[STEPS[i][0]] ? 'skip' : 'done') : i === st.done + 1 ? (anim ? 'run' : 'now') : 'todo';
          li.className = s;
          li.querySelector('.tag').textContent = TAG[s];
        });
        const cur = rows[Math.min(rows.length - 1, st.done + 1)];
        if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      function drawLeafView() {
        const cv = leafView;
        const dpr = Math.min(2, devicePixelRatio);
        const W = cv.clientWidth, H = cv.clientHeight;
        if (!W) return;
        if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
        const g = cv.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#121511'; g.fillRect(0, 0, W, H);
        const x0 = 22, Lw = W - 48, y0 = H / 2 - 4, Wd = Math.min(42, H * .32);
        const path = new Path2D();
        path.moveTo(x0, y0);
        path.bezierCurveTo(x0 + Lw * .18, y0 - Wd * 1.05, x0 + Lw * .72, y0 - Wd * .95, x0 + Lw, y0);
        path.bezierCurveTo(x0 + Lw * .72, y0 + Wd * .95, x0 + Lw * .18, y0 + Wd * 1.05, x0, y0);
        g.save();
        g.clip(path);
        g.transform(0, 2 * Wd / 256, -Lw / 512, 0, x0 + Lw, y0 - Wd);
        g.drawImage(leafCv, 0, 0);
        g.restore();
        g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.stroke(path);
        g.strokeStyle = 'rgba(120,150,80,.8)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x0 - 14, y0 + 2); g.lineTo(x0, y0); g.stroke();
        const mx0 = x0 + MASK[2] * Lw, mx1 = x0 + MASK[3] * Lw;
        const paperOn = st.done >= 1 && st.done < 3;
        if (paperOn) { g.fillStyle = 'rgba(8,8,8,.88)'; g.fillRect(mx0, y0 - Wd - 4, mx1 - mx0, 2 * Wd + 8); }
        if (st.done >= 1) {
          g.setLineDash([4, 3]); g.strokeStyle = 'rgba(233,182,92,.9)'; g.lineWidth = 1.2;
          g.strokeRect(mx0, y0 - Wd - 4, mx1 - mx0, 2 * Wd + 8); g.setLineDash([]);
        }
        g.font = '11px "PingFang SC", sans-serif'; g.textAlign = 'center';
        if (st.done >= 1) {
          g.fillStyle = '#e9b65c'; g.fillText(paperOn ? '黑纸片' : '遮光部分', (mx0 + mx1) / 2, H - 6);
          g.fillStyle = '#b7d86b'; g.fillText('见光部分', x0 + Lw * .86, H - 6); g.fillText('见光部分', x0 + Lw * .16, H - 6);
        }
        g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.55)';
        const tags = [st.dark ? '已暗处理' : (st.skipped.dark ? '未暗处理' : '原有淀粉还在'), st.chl > .5 ? '绿色（含叶绿素）' : '已脱色（黄白色）', st.iod > .5 ? '已滴碘液' : '未滴碘液'];
        g.fillText(tags.join(' · '), 8, 15);
      }
      function showStep() {
        const i = st.done + 1;
        paintSteps();
        ui.set('step', Math.min(7, i + (i < STEPS.length ? 1 : 0)));
        if (i < STEPS.length) {
          const s = STEPS[i];
          note.set(`<b>第 ${i + 1} 步 · ${s[1]}</b>：${s[2]}`);
          q.btn('do').textContent = anim ? `正在${STEPS[i][1]}…` : `做第 ${i + 1} 步：${s[1]}`;
          q.btn('do').disabled = !!anim;
          q.btn('skip').hidden = !s[4];
          q.btn('skip').disabled = !!anim;
        } else {
          q.btn('do').textContent = '实验完成';
          q.btn('do').disabled = true; q.btn('skip').hidden = true;
        }
      }
      function act(skip) {
        if (anim) return;
        const i = st.done + 1;
        if (i >= STEPS.length) return;
        const k = STEPS[i][0];
        if (skip) st.skipped[k] = true;
        anim = { k, t: 0, dur: skip ? .4 : ({ dark: 4.2, light: 4, alcohol: 4.6, iodine: 3, mask: 2, rinse: 2 }[k] || 1.8), skip };
        if (!skip && STEP_SPOT[k]) PL.flyTo(STEP_SPOT[k]);
        if (!skip) {
          if (k === 'pick') setPose('hand');
          if (k === 'alcohol') setPose('alcohol');
          if (k === 'rinse') setPose('rinse');
          if (k === 'iodine') setPose('dish');
        } else if (k === 'alcohol') setPose('rinse');
        showStep();
        if (!skip) note.set(`<b>${STEPS[i][1]}</b>：${STEPS[i][3] || STEPS[i][2]}`);
        else note.set(`跳过了「${STEPS[i][1]}」。继续往下做，看看最后的结果有什么不同。`, true);
      }
      function finish(k) {
        st.done++;
        anim = null;
        if (k === 'alcohol' && st.skipped.alcohol) setPose('rinse');
        showStep();
        if (st.done === STEPS.length - 1) conclude();
      }
      function conclude() {
        let msg;
        if (st.skipped.dark && st.skipped.alcohol) msg = '叶片没有脱色，碘液的颜色被绿色掩盖，看不清；而且没有暗处理，原有的淀粉也会干扰结果。';
        else if (st.skipped.dark) msg = '整片叶都变蓝了，连遮光部分也不例外——叶片里原来就有淀粉。不做暗处理，就无法说明淀粉是实验期间在光下新制造的。';
        else if (st.skipped.alcohol) msg = '叶片还是绿的，碘液的蓝色被叶绿素掩盖，很难看出哪里变蓝。所以要先用酒精脱去叶绿素。';
        else msg = '<b>见光部分变蓝，遮光部分不变蓝。</b>说明见光部分产生了淀粉：光是绿叶制造有机物不可缺少的条件，淀粉是光合作用的产物。';
        res.set(msg, !!(st.skipped.dark || st.skipped.alcohol));
      }
      showStep();
      return {
        update(t, dt) {
          if (mv < 1 && from) {
            mv = Math.min(1, mv + dt / 1.1);
            const k = smooth(0, 1, mv);
            const lift = Math.sin(k * Math.PI) * 14;
            leaf.position.lerpVectors(from.p, to.p, k).y += lift;
            leaf.quaternion.copy(from.q).slerp(new THREE.Quaternion().setFromEuler(to.r), k);
            leaf.scale.setScalar(lerp(from.s, to.s || 16, k));
          }
          let dirty = false;
          if (anim) {
            anim.t += dt / anim.dur;
            const a = clamp(anim.t);
            if (!anim.skip) {
              if (anim.k === 'dark') {
                darkBox.position.y = T0 + 31 + (a < .25 ? (1 - a / .25) * 110 : a > .8 ? (a - .8) / .2 * 110 : 0);
                const nd = smooth(.3, .75, a);
                if (nd !== st.dark) { st.dark = nd > .5 ? 1 : 0; dirty = true; }
              }
              if (anim.k === 'mask') masks.forEach((m) => { m.visible = a > .3; });
              if (anim.k === 'light') {
                const on = smooth(0, .15, a) * (1 - smooth(.85, 1, a));
                lampLight.intensity = on * 3; bulbMat.color.setScalar(.35 + on * .65);
                const v = smooth(.2, .85, a);
                if (Math.abs(v - st.light) > .05) { st.light = v; dirty = true; }
              }
              if (anim.k === 'pick' && a > .5) masks.forEach((m) => { m.visible = false; });
              if (anim.k === 'alcohol') {
                flameMat.opacity = smooth(0, .1, a) * (1 - smooth(.9, 1, a)) * .8;
                flame.scale.y = .8 + Math.sin(t * 40 + performance.now() * .02) * .1;
                const c = 1 - smooth(.2, .85, a);
                if (Math.abs(c - st.chl) > .04) { st.chl = c; dirty = true; }
                alcMat.color.setRGB(lerp(.33, .95, c), lerp(.62, .95, c), lerp(.2, .9, c));
              }
              if (anim.k === 'iodine') {
                dropper.position.lerpVectors(new V3(60, T0 + 6, -10), new V3(44, T0 + 12, 4), smooth(0, .3, a) * (1 - smooth(.85, 1, a)));
                const v = smooth(.3, .8, a);
                if (Math.abs(v - st.iod) > .05) { st.iod = v; dirty = true; }
              }
            }
            if (anim.t >= 1) {
              if (anim.k === 'light') { st.light = 1; lampLight.intensity = 0; bulbMat.color.setScalar(.33); }
              if (anim.k === 'alcohol' && !anim.skip) st.chl = 0;
              if (anim.k === 'iodine') st.iod = 1;
              dirty = true;
              finish(anim.k);
            }
          }
          if (dirty) paintLeaf();
          if (dirty || !leafView._drawn || (anim && anim.k === 'mask')) { drawLeafView(); leafView._drawn = true; }
          const base = st.dark ? 0 : 1;
          const has = (v) => (v > .5 ? '有' : '无');
          ui.set('chl', Math.round(st.chl * 100));
          ui.set('out', st.done >= 2 || st.light > .5 ? has(Math.max(base, st.light)) : has(base));
          ui.set('in', has(base));
        },
        clock: () => {
          if (anim && !anim.skip) {
            const a = clamp(anim.t);
            const name = STEPS.find((s) => s[0] === anim.k)[1];
            if (anim.k === 'dark') return { sub: `第 1 步 · ${name}`, main: `${Math.round(a * 24)} 小时`, note: '放在黑暗处一昼夜' };
            if (anim.k === 'light') return { sub: `第 3 步 · ${name}`, main: `${(a * 4).toFixed(1)} 小时`, note: '阳光下照射 3～4 小时' };
            if (anim.k === 'alcohol') return { sub: `第 5 步 · ${name}`, main: `${Math.round(a * 10)} 分钟`, note: '隔水加热，不能直接加热酒精' };
          }
          const n = st.done + 1;
          return { sub: '实验进度', main: `${Math.min(7, n + (n < 7 ? 1 : 0))} / 7`, note: n < 7 ? `下一步：${STEPS[n][1]}` : '实验完成' };
        },
        dispose() { leafTex.dispose(); },
      };
    },
  });

  /* ==================== 06 蒸腾作用 ==================== */
  function drawStoma(cv, open) {
    const dpr = Math.min(2, devicePixelRatio);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W) return;
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#1a1712'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(200,210,170,.25)'; g.lineWidth = 1;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
      g.beginPath(); g.ellipse((i + (j % 2) * .5) * W / 8, (j + .5) * H / 3, W / 16, H / 6.5, 0, 0, 7); g.stroke();
    }
    const cx = W / 2, cy = H / 2, gap = 2 + open * 9;
    [-1, 1].forEach((s) => {
      g.fillStyle = '#6e9c3d';
      g.beginPath();
      g.ellipse(cx + s * (gap / 2 + 13), cy, 14 + open * 2, 32, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(190,230,120,.8)';
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(cx + s * (gap / 2 + 12) + Math.sin(k * 2) * 4, cy - 18 + k * 9, 2.6, 0, 7); g.fill(); }
    });
    g.fillStyle = '#0a0806';
    g.beginPath(); g.ellipse(cx, cy, gap / 2, 22 * (.3 + open * .7), 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '11px "PingFang SC", sans-serif';
    g.fillText('保卫细胞', cx + 34, cy - 24);
    g.fillText(open > .3 ? '气孔张开' : '气孔关闭', 8, H - 8);
  }

  PL.chapter({
    short: '蒸腾作用', title: '蒸腾作用', kicker: '叶是主要器官 · 气孔 · 温度 · 风 · 光照',
    explain: `<p>两株同龄的菜豆，左边保留全部叶片，右边把叶片摘掉。两株的地上部分都套上透明塑料袋，袋口扎在茎基部。</p>
      <p>水从根进入，沿茎里的<b>导管</b>向上运输，大部分以水蒸气的形式从叶片的<span class="key">气孔</span>散失到空气中，这就是<span class="key">蒸腾作用</span>。一段时间后，左边的袋子内壁出现大量水珠，右边几乎没有——叶是蒸腾作用的主要器官。</p>
      <p>蒸腾作用能促进根从土壤中吸收水分，促进水和无机盐在植物体内的运输，还能降低叶片温度，避免叶片被灼伤。白天气孔张开、蒸腾旺盛，夜晚气孔大多关闭；气温高、空气干燥、有风时蒸腾加快。试着停止浇水，看看会发生什么。</p>
      <p>叶片由<b>表皮、叶肉和叶脉</b>组成。气孔是由一对半月形的<span class="key">保卫细胞</span>围成的小孔：保卫细胞吸水膨胀时气孔张开，失水时气孔闭合。菜豆这类植物的气孔大多分布在<b>下表皮</b>，减少了阳光直射造成的水分散失。气孔是植物蒸腾失水的“门户”，也是 CO₂ 和 O₂ 进出叶片、进行气体交换的“窗口”。</p>
      <p>根吸收的水，绝大部分（约 99%）都通过蒸腾作用散失了，只有极少部分用于光合作用等生命活动。蒸腾作用还让大量水蒸气进入大气，增加空气湿度，参与生物圈的<b>水循环</b>。移栽植物时剪去部分枝叶、选在阴天或傍晚进行，都是为了减弱蒸腾作用。</p>`,
    view: CAM(4, 42, 0, 178, .1, 1.32),
    time: { min: 21, max: 27, start: 21, unit: 'd', speeds: [['1 小时/秒', 1 / 24], ['3 小时/秒', 1 / 8], ['半天/秒', .5]], speedIndex: 1, marks: [[21, '第 21 天'], [22, '22'], [23, '23'], [24, '24'], [25, '25'], [26, '26'], [27, '27 天']] },
    build(ctx) {
      const { group, ui } = ctx;
      const st = { T: 28, RH: 55, wind: 0, shade: 0, water: 'daily', stopAt: 22 };
      const sim = PL.simulate({ days: 30 });
      const A = PL.PlantBox(group, { x: -27, w: 30, seed: 21, label: '有叶', sub: 'WITH LEAVES' });
      const B = PL.PlantBox(group, { x: 27, w: 30, seed: 22, label: '去叶', sub: 'LEAVES REMOVED', leafless: true });
      A.setSim(sim); B.setSim(sim);
      const CAP = 320;
      const bagMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .15, transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2 });
      const bags = [A, B].map((pb, i) => {
        const bag = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), bagMat);
        bag.renderOrder = 7;
        const tie = new THREE.Mesh(new THREE.TorusGeometry(.9, .25, 6, 18), new THREE.MeshStandardMaterial({ color: 0xc8b98a, roughness: .7 }));
        tie.rotation.x = Math.PI / 2;
        const g = new THREE.Group();
        g.add(bag, tie);
        pb.holder.add(g);
        const N = 260;
        const pos = new Float32Array(N * 3);
        for (let k = 0; k < N; k++) {
          const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2;
          const r = Math.sqrt(1 - u * u);
          pos[k * 3] = Math.cos(a) * r * .97; pos[k * 3 + 1] = u * .97; pos[k * 3 + 2] = Math.sin(a) * r * .97;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setDrawRange(0, 0);
        const drops = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xeaf6ff, size: .42, transparent: true, opacity: .8, depthWrite: false }));
        bag.add(drops);
        return { g, bag, tie, drops, N };
      });
      /* 风扇 */
      const fan = new THREE.Group();
      const blades = new THREE.Group();
      for (let i = 0; i < 4; i++) { const b = PL.box(1, 12, .4, new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: .4 }), 0, 6, 0); const w = new THREE.Group(); w.add(b); w.rotation.x = i * Math.PI / 2; blades.add(w); }
      const hub = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 10), PL.mat.metal());
      blades.add(hub);
      const fanRing = new THREE.Mesh(new THREE.TorusGeometry(13.5, .5, 8, 40), PL.mat.metal());
      fanRing.rotation.y = Math.PI / 2;
      fan.add(blades, fanRing, PL.box(1.4, 40, 1.4, PL.mat.darkMetal(), 0, -20, 0), PL.box(14, 1.4, 14, PL.mat.darkMetal(), 0, -40, 0));
      fan.position.set(-74, 41, 4);
      fan.visible = false;
      group.add(fan);
      const net = new THREE.Mesh(new THREE.PlaneGeometry(130, 50, 1, 1), new THREE.MeshStandardMaterial({ color: 0x15201a, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false }));
      net.rotation.x = -Math.PI / 2; net.position.set(0, 92, 0); net.visible = false;
      group.add(net);

      let rec = null;
      const es = (T) => .6108 * Math.exp(17.27 * T / (T + 237.3));
      function recalc() {
        const out = { t: [], EA: [], EB: [], WA: [], WB: [], gs: [], cumA: [], cumB: [] };
        let wa = CAP * .92, wb = CAP * .92, ca = 0, cb = 0;
        const stop = st.water === 'stop' ? st.stopAt : 99;
        for (let hh = 0; hh <= 6 * 24; hh++) {
          const day = 21 + hh / 24, hour = hh % 24;
          if (hour === 8 && day < stop) { wa = CAP * .92; wb = CAP * .92; }
          const light = Math.max(0, Math.sin((hour - 6) / 12 * Math.PI)) * (1 - st.shade * .7);
          const Tl = st.T - 6 + 6 * Math.max(0, Math.sin((hour - 8) / 14 * Math.PI)) + light * 1.5;
          const vpd = Math.max(.05, es(Tl) * (1 - st.RH / 100));
          const wf = 1 + st.wind * .45;
          const fwA = clamp((wa / CAP - .12) / .3, .05, 1);
          const gs = (.07 + .93 * Math.min(1, light * 1.6)) * fwA;
          const la = PL.leafArea(PL.stateAt(sim, day));
          const EA = 15 * (la / 500) * gs * vpd * wf;
          const EB = .35 * gs * vpd * wf * clamp((wb / CAP - .12) / .3, .05, 1);
          wa = Math.max(0, wa - EA); wb = Math.max(0, wb - EB);
          ca += EA; cb += EB;
          out.t.push(day); out.EA.push([day, EA]); out.EB.push([day, EB]); out.WA.push([day, wa / CAP * 100]); out.WB.push([day, wb / CAP * 100]); out.gs.push(gs); out.cumA.push(ca); out.cumB.push(cb);
        }
        rec = out;
        PL.setupTime(Object.assign({}, ctx.def.time, { start: PL.time.t, autoplay: PL.time.playing, marks: ctx.def.time.marks.concat(st.water === 'stop' ? [[st.stopAt, '停止浇水', true]] : []) }));
      }
      recalc();
      const at = (arr, t) => { const i = clamp(Math.round((t - 21) * 24), 0, arr.length - 1); return arr[i]; };

      ui.stats([['ea', '有叶 · 蒸腾', 'g/h'], ['eb', '去叶 · 蒸腾', 'g/h'], ['ca', '有叶 · 累计', 'g'], ['cb', '去叶 · 累计', 'g'], ['wa', '有叶 · 土壤水', '%'], ['st', '有叶植株', '']]);
      const ss = ui.sec('叶表皮上的气孔（示意）');
      const stomaCv = ui.chart(ss, 'cells');
      const sc = ui.sec('蒸腾速率', 'g/h');
      const chart = ui.chart(sc);
      ui.legend(sc, [['有叶', '#7fb6e8'], ['去叶', '#e9d36a', true]]);
      const sw = ui.sec('土壤含水量', '%');
      const chart2 = ui.chart(sw);
      const note = ui.note(ui.sec(''), '');
      ui.condTitle('条件');
      ui.slider({ label: '白天最高气温', min: 15, max: 38, value: 28, unit: '°C', onInput: (v) => { st.T = v; recalc(); } });
      ui.slider({ label: '空气湿度', min: 30, max: 90, step: 5, value: 55, unit: '%', onInput: (v) => { st.RH = v; recalc(); } });
      ui.seg({ label: '风', options: [[0, '无风'], [1, '微风'], [2, '大风']], value: 0, onChange: (k) => { st.wind = k; fan.visible = k > 0; recalc(); } });
      ui.seg({ label: '遮阳网', options: [[0, '不遮'], [1, '遮阳']], value: 0, onChange: (k) => { st.shade = k; net.visible = !!k; recalc(); } });
      ui.seg({ label: '浇水', options: [['daily', '每天 8:00 浇水'], ['stop', '第 22 天起停止']], value: 'daily', onChange: (k) => { st.water = k; recalc(); } });
      ctx.label('水珠', () => bags[0].bag.localToWorld(new V3(.6, .35, .7)));
      ctx.label('塑料袋', () => bags[1].bag.localToWorld(new V3(-.7, .5, .6)), { side: 'left' });
      ctx.label('叶片', () => A.anchor('trifoliate'));
      ctx.label('茎（导管运水）', () => B.anchor('stem'));
      const sun = PL.lights.sun, hemi = PL.lights.hemi;
      const sun0 = sun.intensity, hemi0 = hemi.intensity;
      return {
        update(t, dt) {
          const wA = at(rec.WA, t)[1] / 100;
          const wilt = clamp((.3 - wA) / .2);
          A.update(t, false, () => ({ wilt }));
          B.update(t, false, () => ({ wilt: 0 }));
          [A, B].forEach((pb, i) => {
            const h = Math.max(8, PL.heightOf(pb.s) + 3);
            const b = bags[i];
            b.bag.scale.set(i ? 5 : 10, h / 2, i ? 4 : 7);
            b.bag.position.set(0, h / 2 - .2, 0);
            b.tie.position.y = .2;
            const cum = at(i ? rec.cumB : rec.cumA, t);
            b.drops.geometry.setDrawRange(0, Math.min(i ? 36 : b.N, Math.floor(cum * (i ? .7 : 1.2))));
          });
          const hour = (t % 1) * 24;
          const dayF = Math.max(0, Math.sin((hour - 6) / 12 * Math.PI));
          sun.intensity = sun0 * (.08 + .92 * Math.min(1, dayF * 1.6)) * (st.shade ? .55 : 1);
          hemi.intensity = hemi0 * (.25 + .75 * dayF);
          blades.rotation.x += dt * (st.wind === 2 ? 22 : 9);
          const EA = at(rec.EA, t)[1], EB = at(rec.EB, t)[1];
          ui.set('ea', EA.toFixed(1)); ui.set('eb', EB.toFixed(2));
          ui.set('ca', Math.round(at(rec.cumA, t))); ui.set('cb', Math.round(at(rec.cumB, t)));
          ui.set('wa', Math.round(wA * 100), wA < .3 ? 'warn' : '');
          ui.set('st', wilt > .15 ? '萎蔫' : '正常', wilt > .15 ? 'warn' : 'good');
          drawStoma(stomaCv, at(rec.gs, t));
          const maxE = Math.max(4, ...rec.EA.map((p) => p[1])) * 1.1;
          PL.drawChart(chart, { xr: [21, 27], yr: [0, maxE], series: [{ color: '#7fb6e8', data: rec.EA, fill: 'rgba(127,182,232,.12)' }, { color: '#e9d36a', data: rec.EB, dash: true }], cursor: t, xlabels: [[21, '21'], [24, '24'], [27, '27 天']] });
          PL.drawChart(chart2, { xr: [21, 27], yr: [0, 100], series: [{ color: '#7fb6e8', data: rec.WA }, { color: '#e9d36a', data: rec.WB, dash: true }], cursor: t, vmarks: [{ x: 21, label: '' }], xlabels: [[21, '21'], [24, '24'], [27, '27 天']] });
          let msg, warn = false;
          if (wilt > .15) { msg = '土壤里的水快被用完了，根吸收的水赶不上蒸腾散失的水，叶片萎蔫下垂；气孔也随之关闭，蒸腾减弱。'; warn = true; }
          else if (dayF < .05) msg = '夜晚：气孔大多关闭，蒸腾作用很弱。';
          else if (st.wind === 2 || st.RH < 40 || st.T > 33) msg = '高温、干燥或有风，叶片表面的水蒸气很快被带走，蒸腾作用明显加快。';
          else msg = '白天：气孔张开，有叶的植株不断散失水分，袋内壁的水珠越来越多；去叶的植株几乎没有水珠。';
          note.set(msg, warn);
        },
        clock: (t) => ({ sub: PL.fmtDay(t), main: PL.fmtHour((t % 1) * 24), note: ((t % 1) * 24) > 6 && ((t % 1) * 24) < 18 ? '白天' : '夜晚' }),
        dispose() { sun.intensity = sun0; hemi.intensity = hemi0; },
      };
    },
  });

  /* ==================== 07 向光性 ==================== */
  const COLEO = [
    ['完整', '胚芽鞘完整'],
    ['切去尖端', '切去尖端'],
    ['尖端戴锡箔帽', '用不透光的锡箔小帽罩住尖端'],
    ['下部套锡箔', '尖端露出，尖端下面一段套上锡箔'],
    ['切尖 + 琼脂块', '切去尖端，在切面一侧放一块含生长素的琼脂块'],
  ];
  PL.chapter({
    short: '向光性', title: '植物的向光性', kicker: '拓展 · 胚芽鞘实验 · 生长素 · 单侧光',
    mood: 'dim',
    explain: `<p>把燕麦的<b>胚芽鞘</b>（包在幼芽外面的鞘状结构）放在单侧光下，它会向光弯曲生长。五组胚芽鞘分别做了不同处理，播放时间轴看哪几组弯曲了。（本章的生长素属于高中拓展内容。）</p>
      <p>只有尖端能照到光的胚芽鞘才会向光弯曲；切去尖端的既不生长也不弯曲；尖端被罩住的只直立生长。说明<b>感受光刺激的部位是尖端</b>，而弯曲发生在尖端下面的一段。</p>
      <p>原因是尖端产生的<span class="key">生长素</span>在单侧光照射下更多地分布到<b>背光一侧</b>，背光侧细胞伸长得快，于是胚芽鞘弯向光源。第 5 组切去了尖端，不能感受光的刺激；把含生长素的琼脂块放在哪一侧，生长素就在哪一侧多，胚芽鞘弯向另一侧。打开「生长素分布」可以看到浓度的差异（示意）。</p>`,
    view: CAM(8, 16, 0, 118, 0, 1.36),
    time: { max: 8, unit: 'h', start: 0, speeds: [['20 分钟/秒', 1 / 3], ['1 小时/秒', 1], ['2 小时/秒', 2]], speedIndex: 1, marks: [[0, '0 h'], [2, '2'], [4, '4'], [6, '6'], [8, '8 h']] },
    build(ctx) {
      const { group, ui } = ctx;
      const st = { light: -1, auxin: true, mode: 'coleo', agarSide: 1 };
      const table = PL.makeTable(200, 90);
      table.position.y = .3;
      group.add(table);
      const exp = new THREE.Group();
      group.add(exp);
      const xs = [-32, -16, 0, 16, 32];
      const foil = new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: .25, metalness: .9 });
      const agarMat = new THREE.MeshStandardMaterial({ color: 0xe9d9a0, roughness: .3, transparent: true, opacity: .85 });
      const colMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 });
      const S = 4.2;
      const items = xs.map((x, i) => {
        const g = new THREE.Group();
        g.position.set(x, .3, 0);
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.5, 5, 24), PL.mat.pot());
        pot.position.y = 2.5; pot.castShadow = true;
        const soil = new THREE.Mesh(new THREE.CircleGeometry(3, 24), PL.mat.soil());
        soil.rotation.x = -Math.PI / 2; soil.position.y = 4.9;
        const card = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), new THREE.MeshStandardMaterial({ map: PL.tex.card(String(i + 1)), roughness: .8 }));
        card.position.set(0, 2.5, 3.05);
        g.add(pot, soil, card);
        const stem = new THREE.Group();
        stem.position.y = 4.9;
        g.add(stem);
        exp.add(g);
        return { g, stem, mesh: null, extra: [], last: -1 };
      });
      const lamp = new THREE.Group();
      const head = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 5, 28, 1, true), PL.mat.darkMetal());
      const glowM = new THREE.MeshBasicMaterial({ color: 0xfff2c8 });
      const glow = new THREE.Mesh(new THREE.CircleGeometry(4.8, 28), glowM);
      glow.position.y = -2.4; glow.rotation.x = Math.PI / 2;
      lamp.add(head, glow);
      group.add(lamp);
      const lampL = new THREE.PointLight(0xfff0d0, 2.2, 220, 1.4);
      group.add(lampL);
      function placeLamp() {
        if (st.light === 0) { lamp.position.set(0, 58, 0); lamp.rotation.set(0, 0, 0); }
        else { lamp.position.set(st.light * 66, 18, 0); lamp.rotation.set(0, 0, st.light * -Math.PI / 2); }
        lampL.position.copy(lamp.position).add(new V3(-st.light * 4, st.light ? 0 : -4, 0));
      }
      placeLamp();

      const response = (i) => {
        if (i === 1) return { grow: .1, bend: 0, asym: 0 };
        if (i === 2) return { grow: 1, bend: 0, asym: 0 };
        if (i === 4) return { grow: .8, bend: -st.agarSide, asym: st.agarSide };
        return { grow: 1, bend: -st.light, asym: -st.light };
      };
      const base = new THREE.Color(0xd6e09a), hot = new THREE.Color(0xff5414), tipC = new THREE.Color(0xc8dc84);
      function buildColeo(it, i, t) {
        const r = response(i);
        const k = smooth(.6, 6, t);
        const L0 = 3.2 * S / 4.2 * (i === 1 || i === 4 ? .82 : 1);
        const L = L0 + 1.6 * r.grow * smooth(0, 8, t);
        const bendTotal = r.bend * 1.05 * k;
        const pts = [];
        const n = 22;
        let p = new V3(0, 0, 0), ang = 0;
        for (let j = 0; j <= n; j++) {
          const u = j / n;
          pts.push(p.clone());
          const zoneW = Math.exp(-Math.pow((u - .62) / .2, 2));
          ang += bendTotal * zoneW / (n * .2 * Math.sqrt(Math.PI)) * 1.0;
          p = p.clone().add(new V3(-Math.sin(ang) * L / n, Math.cos(ang) * L / n, 0));
        }
        const rad = (u) => (.42 - u * .06) * (u > .9 && !(i === 1 || i === 4) ? Math.sqrt(Math.max(.05, (1 - u) / .1)) : 1);
        const geo = PL.tube(pts, rad, 10, false);
        const pos = geo.attributes.position, nor = geo.attributes.normal;
        const cols = new Float32Array(pos.count * 3);
        const c = new THREE.Color();
        for (let v = 0; v < pos.count; v++) {
          const row = Math.floor(v / 11), u = row / n;
          const nx = nor.getX(v);
          let a = 0;
          if (st.auxin && r.grow > .3) a = clamp(.35 + .25 * (1 - u) + .45 * r.asym * nx * Math.min(1, k * 1.5) * (r.asym ? 1 : 0), 0, 1);
          c.copy(base).lerp(tipC, smooth(.75, 1, u) * .6);
          if (st.auxin) c.lerp(hot, a);
          cols[v * 3] = c.r; cols[v * 3 + 1] = c.g; cols[v * 3 + 2] = c.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        if (it.mesh) { it.stem.remove(it.mesh); it.mesh.geometry.dispose(); }
        it.extra.forEach((e) => { it.stem.remove(e); e.geometry.dispose(); });
        it.extra = [];
        it.mesh = new THREE.Mesh(geo, colMat);
        it.mesh.castShadow = true;
        it.stem.add(it.mesh);
        const top = pts[n], topAng = ang;
        if (i === 2) {
          const cap = new THREE.Mesh(new THREE.ConeGeometry(.62, 1.8, 16, 1, true), foil);
          cap.position.copy(top).add(new V3(Math.sin(topAng) * .3, -.3, 0)); cap.rotation.z = topAng;
          it.extra.push(cap);
        }
        if (i === 3) {
          const sl = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, L * .55, 16, 1, true), foil);
          const mid = pts[Math.round(n * .45)];
          sl.position.copy(mid);
          sl.rotation.z = ang * .35;
          it.extra.push(sl);
        }
        if (i === 4) {
          const ag = new THREE.Mesh(new THREE.BoxGeometry(.55, .5, .9), agarMat);
          ag.position.copy(top).add(new V3(st.agarSide * .2 * Math.cos(topAng), .25, 0)); ag.rotation.z = topAng;
          it.extra.push(ag);
        }
        it.extra.forEach((e) => { e.castShadow = true; it.stem.add(e); });
        it.top = top;
        it.stem.scale.setScalar(2.5);
        it.last = t;
      }
      const rebuildAll = (t) => items.forEach((it, i) => buildColeo(it, i, t));

      /* 暗箱开窗 */
      const alt = new THREE.Group();
      alt.visible = false;
      group.add(alt);
      const pb = PL.PlantBox(alt, { seed: 31, w: 30, label: '暗箱开窗', sub: '右侧开一个小窗' });
      const box2 = new THREE.Group();
      const dm = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .85 });
      const dmT = new THREE.MeshStandardMaterial({ color: 0x060606, roughness: .3, transparent: true, opacity: .4, depthWrite: false });
      box2.add(PL.box(1, 80, 16, dm, -19, 40, 0), PL.box(1, 50, 16, dm, 19, 25, 0), PL.box(1, 14, 16, dm, 19, 77, 0), PL.box(39, 1, 16, dm, 0, 80, 0), PL.box(38, 80, 1, dm, 0, 40, -8));
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(38, 80), dmT);
      fr.position.set(0, 40, 8.1); fr.renderOrder = 6;
      box2.add(fr);
      alt.add(box2);
      const sunWin = new THREE.SpotLight(0xfff0d0, 3, 200, .35, .6, 1);
      sunWin.position.set(80, 64, 0); sunWin.target.position.set(0, 50, 0);
      alt.add(sunWin, sunWin.target);
      let simAlt = PL.simulate({ days: 20, side: 1 });
      pb.setSim(simAlt);

      ui.stats([['t', '时间', 'h'], ['b1', '第 1 组弯曲', '°'], ['b4', '第 4 组弯曲', '°'], ['b5', '第 5 组弯曲', '°']]);
      const sl = ui.sec('五组处理');
      const setList = ui.list(sl, COLEO.map(([n, d], i) => [i, `${i + 1}. ${n}`, '']), (k) => { setList(k); info.set(`<b>第 ${k + 1} 组</b>：${COLEO[k][1]}。` + explainOne(k)); });
      const info = ui.note(sl, '点一组，看它的处理方法和结果。');
      const note = ui.note(ui.sec(''), '');
      ui.condTitle('条件');
      ui.seg({ label: '看什么', options: [['coleo', '胚芽鞘实验'], ['box', '菜豆幼苗 · 暗箱开窗']], value: 'coleo', onChange: (k) => setMode(k) });
      const sLight = ui.seg({ label: '光从哪边来', options: [[-1, '左侧'], [0, '上方'], [1, '右侧']], value: -1, onChange: (k) => { st.light = k; placeLamp(); rebuildAll(PL.time.t); } });
      const sAg = ui.seg({ label: '琼脂块放在（第 5 组）', options: [[-1, '左侧'], [1, '右侧']], value: 1, onChange: (k) => { st.agarSide = k; rebuildAll(PL.time.t); } });
      const sAux = ui.seg({ label: '生长素分布（示意）', options: [[true, '显示'], [false, '隐藏']], value: true, onChange: (k) => { st.auxin = k; rebuildAll(PL.time.t); } });
      function explainOne(k) {
        const lightDir = st.light < 0 ? '左' : st.light > 0 ? '右' : '';
        return [
          lightDir ? `尖端感受到单侧光，向${lightDir}弯曲生长。` : '光从正上方照下，生长素分布均匀，直立生长。',
          '没有尖端，就没有生长素来源，既不生长也不弯曲。',
          '尖端照不到光，生长素分布均匀，直立生长。',
          lightDir ? `尖端照得到光，仍然向${lightDir}弯曲——套住的是下部，不影响感光。` : '光从上方来，直立生长。',
          `生长素从琼脂块进入${st.agarSide > 0 ? '右' : '左'}侧，这一侧长得快，向${st.agarSide > 0 ? '左' : '右'}弯曲。与光无关。`,
        ][k];
      }
      ctx.label('光源', () => lamp.localToWorld(new V3(0, 3, 0)));
      ctx.label('尖端', () => items[0].top ? items[0].stem.localToWorld(items[0].top.clone()) : null);
      ctx.label('锡箔帽', () => items[2].top ? items[2].stem.localToWorld(items[2].top.clone()) : null, { side: 'left' });
      ctx.label('琼脂块', () => items[4].top ? items[4].stem.localToWorld(items[4].top.clone().add(new V3(0, .4, 0))) : null);
      const altLab = ctx.label('茎弯向窗口', () => (alt.visible ? pb.anchor('bud') : null));
      function setMode(k) {
        st.mode = k;
        exp.visible = k === 'coleo'; lamp.visible = k === 'coleo'; lampL.visible = k === 'coleo';
        alt.visible = k === 'box';
        [sLight, sAg, sAux].forEach((s) => { s.btn(s === sAg ? 1 : s === sAux ? true : -1).parentElement.parentElement.style.display = k === 'coleo' ? '' : 'none'; });
        if (k === 'box') {
          PL.setupTime({ max: 16, unit: 'd', start: 0, speeds: [['半天/秒', .5], ['1 天/秒', 1], ['2 天/秒', 2]], speedIndex: 1, marks: [[0, '第 0 天'], [8, '8'], [16, '16 天']] });
          PL.flyTo({ target: new V3(0, 46, 0), r: 140, theta: .3, phi: 1.36 });
        } else {
          PL.setupTime(ctx.def.time);
          PL.flyTo({ target: new V3(8, 16, 0), r: 118, theta: 0, phi: 1.36 });
          rebuildAll(0);
        }
      }
      rebuildAll(0);
      return {
        update(t) {
          if (st.mode === 'box') {
            pb.update(t);
            ui.set('t', `${fmt1(t * 24)}`);
            note.set(pb.s && pb.s.emerged ? '只有右侧小窗透进光，幼苗的茎逐渐弯向窗口生长。茎的向光生长使叶片能接受更多光照。' : '种子正在萌发，幼苗还没出土。');
            return;
          }
          if (Math.abs(t - items[0].last) > .04) rebuildAll(t);
          ui.set('t', fmt1(t));
          const deg = (i) => Math.round(Math.abs(response(i).bend) * 1.05 * smooth(.6, 6, t) * 57.3);
          ui.set('b1', deg(0)); ui.set('b4', deg(3)); ui.set('b5', deg(4));
          note.set(t < 1 ? '刚开始，胚芽鞘还没有明显变化。' : st.light === 0 ? '光从正上方照下，各组都不向侧面弯曲（第 5 组除外——它的弯曲与光无关）。' : `单侧光从${st.light < 0 ? '左' : '右'}边照来：第 1、4 组向光弯曲，第 2 组不生长，第 3 组直立生长，第 5 组弯向放琼脂块的对侧。`);
        },
        clock: (t) => st.mode === 'box' ? ({ sub: '播种后', main: PL.fmtDay(t), note: '' }) : ({ sub: '单侧光照射', main: `${fmt1(t)} 小时`, note: '' }),
      };
    },
  });

  /* ==================== 08 开花结果 ==================== */
  PL.chapter({
    short: '开花结果', title: '开花和结果', kicker: '花的结构 · 传粉受精 · 果实和种子',
    explain: `<p>菜豆从第 30 多天起，在叶腋长出花序，陆续开花。菜豆的花像一只蝴蝶：上面一片大的<b>旗瓣</b>，两侧两片<b>翼瓣</b>，下面两片合生的<b>龙骨瓣</b>包着雄蕊和雌蕊。菜豆通常在花瓣张开前就已完成<b>自花传粉</b>。</p>
      <p>花中最重要的结构是<span class="key">雄蕊</span>和<span class="key">雌蕊</span>。花粉落到雌蕊的柱头上（传粉），花粉管伸到胚珠完成受精。之后花瓣凋落，<b>子房</b>发育成果实（豆荚），<b>胚珠</b>发育成种子，子房壁发育成果皮。</p>
      <p>受精后，花的各部分各有去向：<b>子房→果实，子房壁→果皮，胚珠→种子，珠被→种皮，受精卵→胚</b>。一个豆荚里有好几粒豆子，说明一个子房里有多枚胚珠。花萼常常宿存在豆荚基部，豆荚顶端的“喙”是花柱留下的。</p>
      <p>菜豆的雄蕊十枚，九枚花丝连在一起、一枚分离（<b>二体雄蕊</b>）；花柱和雄蕊一起被包在螺旋卷曲的龙骨瓣里，所以花粉几乎只能落到本朵花的柱头上。玉米等异花传粉的植物如果传粉不足，就要进行<b>人工辅助授粉</b>。</p>
      <p>拖动右侧滑块把花拆开、把豆荚剥开。再把白天气温调到 30 °C 以上：花粉活力下降，很多花没有受精就凋落了，结出的豆荚明显变少。</p>`,
    view: CAM(14, 52, 0, 140, .3, 1.38),
    time: { min: 30, max: 80, start: 30, unit: 'd', speeds: [['1 天/秒', 1], ['3 天/秒', 3], ['6 天/秒', 6]], speedIndex: 1, marks: [[30, '第 30 天'], [40, '40'], [50, '50'], [60, '60'], [70, '70'], [80, '80 天']] },
    build(ctx) {
      const { group, ui } = ctx;
      const st = { T: 26, dis: 0, pod: 0, cam: 'all' };
      const pb = PL.PlantBox(group, { seed: 41, x: -14 });
      let sim;
      const recalc = () => { sim = PL.simulate({ days: 82, T: st.T }); pb.setSim(sim); };
      recalc();
      const standT = PL.makeTable(44, 30);
      standT.position.set(42, 30, 6);
      const leg = PL.box(3, 30, 3, PL.mat.darkMetal(), 42, 15, 6);
      group.add(standT, leg);
      const spec = new THREE.Group();
      spec.position.set(42, 30, 6);
      group.add(spec);
      let flower = null, pod = null;
      const buildSpec = () => {
        if (flower) { spec.remove(flower); PL.disposeTree(flower); }
        if (pod) { spec.remove(pod); PL.disposeTree(pod); }
        flower = PL.flower({ size: 13, open: 1, explode: st.dis, detail: true });
        flower.position.set(-10, 14, -4); flower.rotation.set(0, .35, 0);
        pod = PL.pod({ len: 16, fill: 1, ripe: .15, seeds: 5, open: st.pod, curve: .15 });
        pod.scale.setScalar(1.25);
        pod.position.set(10, 5.5, -9); pod.rotation.set(0, .15, 0);
        spec.add(flower, pod);
      };
      buildSpec();
      const fa = (k) => () => (flower && flower.userData.anchors[k] ? flower.localToWorld(flower.userData.anchors[k].clone()) : null);
      const L = [
        ctx.label('旗瓣', fa('standard')), ctx.label('翼瓣', fa('wing')), ctx.label('龙骨瓣', fa('keel'), { side: 'left' }),
        ctx.label('雄蕊', fa('stamen')), ctx.label('雌蕊', fa('pistil'), { side: 'left' }), ctx.label('子房', fa('ovary'), { side: 'left' }),
        ctx.label('果皮', () => pod.localToWorld(new V3(0, 0, 4))), ctx.label('种子', () => (st.pod > .1 && pod.userData.anchors.seed ? pod.localToWorld(pod.userData.anchors.seed.clone()) : null)),
        ctx.label('植株上的花', () => pb.anchor('flower')), ctx.label('豆荚', () => pb.anchor('pod')),
      ];
      const via = (T) => (T <= 30 ? .93 : clamp(.93 - (T - 30) * .2, .05, .93));
      ui.stats([['fl', '开放的花', ''], ['dr', '落花', ''], ['pod', '豆荚', ''], ['sd', '种子', ''], ['len', '最长豆荚', 'cm'], ['via', '花粉活力', '%']]);
      const sc = ui.sec('花与豆荚数量');
      const chart = ui.chart(sc);
      ui.legend(sc, [['开放的花', '#f2efe9'], ['豆荚', '#b7d86b'], ['落花（累计）', '#e48b6a', true]]);
      const setFlow = ui.steps(ui.sec('从花到种子'), ['开花', '传粉', '受精', '子房膨大', '种子成熟']);
      const ms = ui.sec('受精后各部分的发育');
      const MAP = [['子房', '果实（豆荚）'], ['子房壁', '果皮（荚壳）'], ['胚珠', '种子（豆粒）'], ['珠被', '种皮'], ['受精卵', '胚']];
      ms.insertAdjacentHTML('beforeend', `<div class="map">${MAP.map(([a, b]) => `<b>${a}</b><i>→</i><span>${b}</span>`).join('')}</div>`);
      const mapEls = [...ms.querySelectorAll('.map > *')];
      const note = ui.note(ui.sec(''), '');
      ui.condTitle('条件');
      const sCam = ui.seg({ label: '镜头', options: [['all', '全株'], ['flower', '看花'], ['pod', '看豆荚']], value: 'all', onChange: (k) => cam(k) });
      ui.slider({ label: '把花拆开', min: 0, max: 100, value: 0, unit: '%', onInput: (v) => { st.dis = v / 100; buildSpec(); if (st.cam !== 'flower') { sCam.set('flower'); cam('flower'); } } });
      ui.slider({ label: '把豆荚剥开', min: 0, max: 100, value: 0, unit: '%', onInput: (v) => { st.pod = v / 100; buildSpec(); if (st.cam !== 'pod') { sCam.set('pod'); cam('pod'); } } });
      ui.slider({ label: '白天气温', min: 18, max: 38, value: 26, unit: '°C', onInput: (v) => { st.T = v; recalc(); series = null; } });
      function cam(k) {
        st.cam = k;
        if (k === 'all') PL.flyTo({ target: new V3(14, 52, 0), r: 140, theta: .3, phi: 1.38 });
        if (k === 'flower') PL.flyTo({ target: spec.localToWorld(new V3(-9, 14, 0)), r: 52, theta: .35, phi: 1.3 });
        if (k === 'pod') PL.flyTo({ target: spec.localToWorld(new V3(10, 4, 0)), r: 50, theta: .25, phi: 1.05 });
      }
      let series = null;
      function mkSeries() {
        const a = [], b = [], c = [];
        for (let d = 30; d <= 80; d += 1) { const s = PL.stateAt(sim, d); a.push([d, s.open]); b.push([d, s.pods]); c.push([d, s.dropped]); }
        series = [{ color: '#f2efe9', data: a }, { color: '#b7d86b', data: b }, { color: '#e48b6a', data: c, dash: true }];
      }
      return {
        update(t) {
          pb.update(t);
          if (!series) mkSeries();
          const s = pb.s;
          let maxLen = 0;
          s.racemes.forEach((r) => r.fl.forEach((f) => { if (f.kind === 'pod') maxLen = Math.max(maxLen, f.len); }));
          ui.set('fl', s.open); ui.set('dr', s.dropped, s.dropped > s.pods && s.dropped > 2 ? 'warn' : '');
          ui.set('pod', s.pods); ui.set('sd', s.seeds); ui.set('len', fmt1(maxLen));
          ui.set('via', Math.round(via(st.T) * 100), st.T > 30 ? 'warn' : 'good');
          const filled = s.racemes.some((r) => r.fl.some((f) => f.kind === 'pod' && f.fill > .4));
          setFlow(!s.flowering ? -1 : s.mature ? 5 : filled ? 4 : s.pods ? 3 : 1);
          mapEls.forEach((e, i) => e.classList.toggle('on', s.pods > 0 && (i % 3 !== 1)));
          const ymax = Math.max(6, ...series.flatMap((x) => x.data.map((p) => p[1]))) + 1;
          PL.drawChart(chart, { xr: [30, 80], yr: [0, ymax], series, cursor: t, xlabels: [[30, '30'], [55, '55'], [80, '80 天']] });
          let msg, warn = false;
          if (!s.flowering) msg = '植株还在长叶，叶腋里正在形成花芽。';
          else if (st.T > 32 && s.dropped > s.pods) { msg = `白天 ${st.T} °C，花粉活力只有 ${Math.round(via(st.T) * 100)}%：大量花没有完成受精就凋落了，豆荚很少。`; warn = true; }
          else if (s.mature) msg = '豆荚成熟变黄，里面的种子已经长成。种子里的胚又是一株新植物的开始——菜豆完成了它的一生。';
          else if (s.pods > 0) msg = '受精后，花瓣凋落，子房逐渐膨大成豆荚，胚珠发育成种子。';
          else msg = '花开了。菜豆是自花传粉植物，花瓣张开前，花粉就已落到同一朵花的柱头上。';
          note.set(msg, warn);
        },
        clock: (t) => ({ sub: '播种后', main: PL.fmtDay(t), note: pb.s && pb.s.mature ? '成熟期' : pb.s && pb.s.pods ? '结荚期' : pb.s && pb.s.flowering ? '开花期' : '营养生长' }),
      };
    },
  });

  /* ==================== 09 自由培养 ==================== */
  PL.chapter({
    short: '自由培养', title: '自由培养', kicker: '光 · 温度 · 水 · CO₂ · 无机盐',
    explain: `<p>把前面学到的放在一起：自己设定光照、温度、浇水、CO₂ 和氮肥，从播种一直养到结荚，看看这株菜豆会长成什么样。</p>
      <p>植物生长需要<b>光</b>（光合作用的能量来源）、<b>适宜的温度</b>（影响酶的活性）、<b>水</b>（光合作用的原料，也维持细胞挺立）、<b>CO₂</b>（光合作用的原料）和<b>无机盐</b>（如含氮的无机盐促进枝叶繁茂）。任何一个条件不合适，都可能成为限制生长的因素。</p>
      <p>植物需要量最多的无机盐是含<b>氮、磷、钾</b>的无机盐：氮使枝叶繁茂，缺氮时植株矮小、老叶先发黄；磷促进幼苗发育和开花结果，缺磷时叶片暗绿带紫；钾使茎秆健壮、促进淀粉的形成和运输，缺钾时茎秆软弱、叶缘发黄焦枯。施肥过多又会使土壤溶液浓度过高，根反而失水“烧苗”（本模拟中的“充足”仍在安全范围内，不出现烧苗）。菜豆根上有根瘤，根瘤里的根瘤菌能把空气中的氮气转变成含氮物质供植物利用，所以菜豆对氮肥的需求比一般作物少一些。</p>
      <p>右侧的「诊断」会根据当前状态给出提示。曲线中的虚线是标准条件下的参考值。</p>`,
    view: CAM(0, 50, 0, 132, .3, 1.36),
    time: { max: 80, unit: 'd', start: 0, speeds: [['1 天/秒', 1], ['3 天/秒', 3], ['6 天/秒', 6]], speedIndex: 1, marks: [[0, '第 0 天'], [20, '20'], [40, '40'], [60, '60'], [80, '80 天']] },
    build(ctx) {
      const { group, ui } = ctx;
      const c = { light: 'natural', shade: 0, T: 26, waterEvery: 1, co2: 420, N: 'ok', side: 0 };
      const pb = PL.PlantBox(group, { seed: 51 });
      const lampBar = new THREE.Group();
      const lb = PL.box(40, 2, 6, PL.mat.darkMetal(), 0, 0, 0);
      const lbGlow = new THREE.Mesh(new THREE.PlaneGeometry(38, 4), new THREE.MeshBasicMaterial({ color: 0xffd9f0 }));
      lbGlow.rotation.x = Math.PI / 2; lbGlow.position.y = -1.05;
      lampBar.add(lb, lbGlow);
      lampBar.position.set(0, 100, 0);
      group.add(lampBar);
      const lampLight = new THREE.SpotLight(0xffe6f4, 1.6, 200, .8, .7, 1);
      lampLight.position.set(0, 98, 0); lampLight.target.position.set(0, 40, 0);
      group.add(lampLight, lampLight.target);
      const side = new THREE.Group();
      side.add(PL.box(2, 30, 30, PL.mat.darkMetal(), 0, 0, 0));
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ color: 0xfff1cf }));
      sg.rotation.y = -Math.PI / 2; sg.position.x = -1.05;
      side.add(sg);
      side.position.set(60, 62, 0);
      group.add(side);
      const sideLight = new THREE.SpotLight(0xfff1cf, 2.4, 220, .6, .6, 1);
      sideLight.position.set(58, 62, 0); sideLight.target.position.set(0, 50, 0);
      group.add(sideLight, sideLight.target);
      const net = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), new THREE.MeshStandardMaterial({ color: 0x15201a, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false }));
      net.rotation.x = -Math.PI / 2; net.position.y = 108;
      group.add(net);
      const sun = PL.lights.sun, hemi = PL.lights.hemi;
      const sun0 = sun.intensity, hemi0 = hemi.intensity;
      let sim, series, ref;
      const curves = (sm) => {
        const h = [], la = [], w = [];
        for (let d = 0; d <= 80; d++) { const s = PL.stateAt(sm, d); h.push([d, PL.heightOf(s)]); la.push([d, PL.leafArea(s) / 10]); w.push([d, s.W]); }
        return { h, la, w };
      };
      ref = curves(PL.simulate({ days: 82 }));
      function recalc() {
        sim = PL.simulate(Object.assign({ days: 82 }, c));
        pb.setSim(sim);
        series = curves(sim);
        lampBar.visible = c.light === 'boost' || c.light === 'lamp';
        lampLight.intensity = lampBar.visible ? 1.6 : 0;
        side.visible = !!c.side; sideLight.intensity = c.side ? 2.4 : 0;
        net.visible = c.shade > 0; net.material.opacity = .2 + c.shade * .6;
        const dark = c.light === 'dark' || c.light === 'lamp' || c.side;
        sun.intensity = c.light === 'dark' ? sun0 * .04 : dark ? sun0 * .15 : sun0 * (1 - c.shade * .6);
        hemi.intensity = c.light === 'dark' ? hemi0 * .2 : dark ? hemi0 * .4 : hemi0 * (1 - c.shade * .4);
        pb.lastDay = -1;
      }
      const rs = PL.throttle(recalc, 120);
      recalc();
      ui.stats([['h', '株高', 'cm'], ['la', '叶面积', 'cm²'], ['w', '干重', 'g'], ['rl', '根总长', 'm'], ['pod', '豆荚', ''], ['sd', '种子', '']]);
      const s1 = ui.sec('株高', 'cm');
      const ch1 = ui.chart(s1);
      const s2 = ui.sec('叶面积 ×10 cm² · 干重 g');
      const ch2 = ui.chart(s2);
      ui.legend(s2, [['叶面积', '#b7d86b'], ['干重', '#e9d36a'], ['标准条件', 'rgba(255,255,255,.4)', true]]);
      const diag = ui.note(ui.sec('诊断'), '');
      ui.condTitle('条件');
      ui.seg({ label: '光照', options: [['natural', '自然光'], ['boost', '自然光 + 补光'], ['lamp', '只用补光灯'], ['dark', '全黑']], value: 'natural', onChange: (k) => { c.light = k; rs(); } });
      ui.slider({ label: '遮阳网', min: 0, max: 70, step: 5, value: 0, unit: '%', onInput: (v) => { c.shade = v / 100; rs(); } });
      ui.slider({ label: '气温', min: 10, max: 40, value: 26, unit: '°C', onInput: (v) => { c.T = v; rs(); } });
      ui.slider({ label: '浇水间隔', min: 1, max: 7, value: 1, unit: '天', onInput: (v) => { c.waterEvery = v; rs(); } });
      ui.slider({ label: 'CO₂ 浓度', min: 200, max: 1200, step: 20, value: 420, unit: 'ppm', onInput: (v) => { c.co2 = v; rs(); } });
      ui.seg({ label: '氮肥', options: [['low', '缺氮'], ['ok', '适量'], ['high', '充足']], value: 'ok', onChange: (k) => { c.N = k; rs(); } });
      ui.seg({ label: '单侧光', options: [[0, '关'], [1, '右侧开灯']], value: 0, onChange: (k) => { c.side = k; rs(); } });
      ctx.label('补光灯', () => (lampBar.visible ? lampBar.localToWorld(new V3(18, 0, 0)) : null));
      ctx.label('单侧光源', () => (side.visible ? side.localToWorld(new V3(0, 16, 0)) : null));
      ctx.label('遮阳网', () => (net.visible ? net.localToWorld(new V3(-36, 20, 0)) : null), { side: 'left' });
      return {
        update(t) {
          const s0 = PL.stateAt(sim, t);
          pb.update(t, false, () => ({ wilt: s0.wilt }));
          const s = pb.s;
          ui.set('h', fmt1(PL.heightOf(s)));
          ui.set('la', Math.round(PL.leafArea(s)));
          ui.set('w', s.W.toFixed(1));
          ui.set('rl', (pb.rootLen(t) * 7.5 / 100).toFixed(1));
          ui.set('pod', s.pods); ui.set('sd', s.seeds);
          const yh = Math.max(40, ...series.h.map((p) => p[1]), ...ref.h.map((p) => p[1])) * 1.05;
          PL.drawChart(ch1, { xr: [0, 80], yr: [0, yh], series: [{ color: 'rgba(255,255,255,.4)', data: ref.h, dash: true }, { color: '#b7d86b', data: series.h, fill: 'rgba(183,216,107,.1)' }], cursor: t, xlabels: [[0, '0'], [40, '40'], [80, '80 天']] });
          const y2 = Math.max(30, ...series.la.map((p) => p[1]), ...series.w.map((p) => p[1]), ...ref.la.map((p) => p[1])) * 1.05;
          PL.drawChart(ch2, { xr: [0, 80], yr: [0, y2], series: [{ color: 'rgba(255,255,255,.3)', data: ref.la, dash: true }, { color: '#b7d86b', data: series.la }, { color: '#e9d36a', data: series.w }], cursor: t, xlabels: [[0, '0'], [40, '40'], [80, '80 天']] });
          const tips = [];
          let warn = false;
          if (s.failed) { tips.push('幼苗没能出土。'); warn = true; }
          else if (!s.germ) tips.push(c.T < 12 ? `气温 ${c.T} °C 太低，种子迟迟不萌发。` : '种子正在吸水萌发。');
          else {
            if (c.light === 'dark') { tips.push('完全没有光：幼苗黄化，子叶里的营养耗尽后倒伏死亡。'); warn = true; }
            else if (c.light === 'lamp') tips.push('只靠补光灯，光照比阳光弱，生长偏慢。');
            else if (c.light === 'boost') tips.push('白天补光增强了光照，长得比标准条件快。');
            if (c.shade >= .5) { tips.push('遮光过多，茎细长、叶片偏小，制造的有机物少。'); warn = true; }
            if (c.T >= 34) { tips.push(`气温 ${c.T} °C 偏高，呼吸作用消耗多，花粉活力下降，落花增多。`); warn = true; }
            else if (c.T <= 16) { tips.push(`气温 ${c.T} °C 偏低，酶的活性弱，生长缓慢。`); warn = true; }
            if (s.wilt > .15) { tips.push(`${c.waterEvery} 天才浇一次水，两次浇水之间土壤缺水，叶片萎蔫。`); warn = true; }
            if (c.N === 'low') { tips.push('缺氮：老叶先发黄，植株矮小，叶片少。'); warn = true; }
            if (c.co2 >= 700) tips.push('提高 CO₂ 浓度，光合作用原料更充足，干重增加更快。');
            if (c.co2 <= 260) { tips.push('CO₂ 浓度偏低，光合作用原料不足。'); warn = true; }
            if (c.side) tips.push('单侧光：茎弯向光源生长。');
            if (!tips.length) tips.push('各项条件都比较适宜，植株生长良好。');
          }
          diag.set(tips.join('<br>'), warn);
        },
        clock: (t) => ({ sub: '播种后', main: PL.fmtDay(t), note: pb.s && pb.s.mature ? '成熟期' : pb.s && pb.s.pods ? '结荚期' : pb.s && pb.s.flowering ? '开花期' : pb.s && pb.s.emerged ? '营养生长' : '萌发' }),
        dispose() { sun.intensity = sun0; hemi.intensity = hemi0; },
      };
    },
  });

  PL.start();
})();
