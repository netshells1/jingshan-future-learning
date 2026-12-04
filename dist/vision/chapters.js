(() => {
  'use strict';
  const VS = window.VS;
  const h = VS.h;
  const LT = { top: { mode: 'top' }, ring: { mode: 'ring', elev: 20 } };
  const BOTH = [LT.top, LT.ring];
  const N0 = 128;
  const no = (k) => '#' + String(k + 1).padStart(2, '0');
  const f1 = (v) => v.toFixed(1);
  const union = (res) => { const m = new Uint8Array(res[0].mask.length); res.forEach((r) => r.mask.forEach((v, k) => { if (v) m[k] = 1; })); return m; };
  const judge = (p, { lights = BOTH, gray = 35, minLen = 1.5 } = {}) => { const c = VS.check(p, { lights, gray, N: N0 }); return { ...c, ng: c.score >= minLen }; };
  const boxesOf = (res, minLen) => res.flatMap((r) => r.comps.filter((c) => c.len >= minLen).map((c) => ({ box: c.box, col: '#ffc95c', label: `${f1(c.len)} mm` })));
  const marksOf = (p) => {
    const out = [];
    p.scratches.forEach((s) => out.push({ x: s.x, y: s.y, r: s.len / 2 + .4, text: `划痕 ${f1(s.len)} mm`, col: s.len >= VS.STD.scratch ? '#ff7a70' : '#9fe0b4' }));
    p.stains.forEach((s) => out.push({ x: s.x, y: s.y, r: s.r + .4, text: `油污 Ø${f1(s.r * 2)} mm`, col: s.r * 2 >= VS.STD.stain ? '#ff7a70' : '#9fe0b4' }));
    if (p.notch) { const R = VS.GEO.R - p.notch.depth / 2; out.push({ x: Math.cos(p.notch.ang) * R, y: Math.sin(p.notch.ang) * R, r: p.notch.w / 2 + .5, text: `缺口 宽 ${f1(p.notch.w)} mm`, col: '#ff7a70' }); }
    return out;
  };
  const thumbGrid = (parent, cols, title) => {
    const g = h('div', 'thumbs');
    g.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    if (title) g.appendChild(h('h4', '', title));
    parent.appendChild(g);
    return g;
  };
  /* 按底部区域的宽高选列数，让所有缩略图尽量大又不超出 */
  const fitThumbs = (box, grids) => {
    const W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    const gap = 6, head = grids.some(([el]) => el.querySelector('h4')) ? 20 : 0;
    let cols = 2;
    for (; cols < 16; cols++) {
      const s = (W - (cols - 1) * gap) / cols;
      const rows = grids.reduce((a, [, n]) => a + Math.ceil(n / cols), 0);
      if (rows * s + (rows - grids.length) * gap + grids.length * head + (grids.length - 1) * 8 <= H) break;
    }
    grids.forEach(([el]) => { el.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`; });
  };
  const thumb = (grid, label, onClick) => {
    const b = h('button', 'thumb', `<canvas></canvas><b>${label}</b><span></span>`);
    b.type = 'button';
    if (onClick) b.onclick = onClick;
    grid.appendChild(b);
    return { el: b, cv: b.querySelector('canvas'), tag: b.querySelector('span') };
  };

  /* ==================== 00 质检工位 ==================== */
  VS.chapter({
    short: '质检工位', title: '机器怎样“看”零件', kicker: '采集 · 处理 · 判断 · 执行',
    view: 'all',
    explain: `<p>传送带上不断送来金属<b>垫圈</b>，每分钟几十个。人工逐个检查，看久了容易疲劳、漏看；<span class="key">机器视觉质检</span>让相机代替眼睛，按同一个标准不停地检查。</p>
      <p>一套视觉质检系统分四步：<b>采集</b>：零件到达镜头下方时，光源打亮、相机拍照；<b>处理</b>：把图像变成数字，找出和合格品不一样的区域；<b>判断</b>：按缺陷标准给出合格或不合格；<b>执行</b>：剔除气缸把不合格品推进红色料箱，合格品继续流向下一道工序。</p>
      <p>这个工位每个零件拍两张：一张用<b>正上方的光</b>，一张用<b>低角度环形光</b>。下方是相机实时画面，<span class="s-alarm">红色</span>是机器认为可疑的像素。为什么要拍两张？第 03 章揭晓。</p>
      <p>视觉质检检查的是<b>看得见的外观缺陷</b>：划痕、油污、缺口。零件的尺寸是否合格，要用卡尺、塞规等量具测量。</p>
      <p>本课件的零件、图像和缺陷都是<b>教学模拟</b>，缺陷标准是课堂示例。</p>`,
    build(ctx) {
      const { ui, S, img } = ctx;
      const list = VS.makeSet(5, 14);
      let n = 0, nOk = 0, nNg = 0, last = null;
      img.title('相机画面', '零件到达镜头下方时，两种光各拍一张');
      img.legend([['可疑像素', 'rgba(255,70,60,.85)'], ['可疑区域', '#ffc95c']]);
      const c1 = img.cell('正上方光'), c2 = img.cell('低角度环形光');
      c1.cap('等待第一个零件到达镜头下方…');
      const draw = () => {
        if (!last) return;
        const { p, j } = last;
        [c1, c2].forEach((c, k) => {
          const r = j.res[k];
          VS.drawImg(c.cv, VS.render(p, BOTH[k], N0), { mask: r.mask, boxes: boxesOf([r], 1.5), label: r.score ? `最大可疑区域 ${f1(r.score)} mm` : '没有可疑区域', labelCol: r.score >= 1.5 ? '#ff7a70' : '#9fe0b4' });
          c.cap(`<b>${k ? '低角度环形光' : '正上方光'}</b> · ${no(list.indexOf(p))}`);
        });
      };
      const st = ui.sec('本班统计');
      const score = h('div', 'score');
      st.appendChild(score);
      const paintScore = () => { score.innerHTML = `<div><span>已检</span><b>${n}</b></div><div class="pass"><span>合格放行</span><b>${nOk}</b></div><div class="fail"><span>剔除</span><b>${nNg}</b></div>`; };
      paintScore();
      const sl = ui.sec('最近一个零件');
      const kv = ui.kv(sl, [['no', '编号', 1], ['score', '最大可疑区域', 1], ['res', '机器判定'], ['truth', '按标准应判']]);
      const lg = ui.sec('检测记录');
      const log = ui.log(lg);
      const qs = ui.sec('想一想');
      VS.Quiz(qs, [
        { q: '视觉质检的四个环节，正确的顺序是？', one: 1, opts: [['a', '采集 → 处理 → 判断 → 执行'], ['b', '处理 → 采集 → 执行 → 判断'], ['c', '判断 → 采集 → 处理 → 执行'], ['d', '采集 → 判断 → 处理 → 执行']], a: 'a', fb: '先拍到图像，再从图像里找出可疑区域，然后按标准判断，最后由气缸执行分拣。' },
        { q: '剔除气缸把零件推进红色料箱，属于哪个环节？', opts: [['a', '采集'], ['b', '处理'], ['c', '判断'], ['d', '执行']], a: 'd', fb: '判断只给出结论，真正把零件分开的是执行机构。' },
        { q: '这套视觉系统<b>主要</b>检查垫圈的什么？', one: 1, opts: [['a', '表面看得见的缺陷：划痕、油污、缺口'], ['b', '金属的硬度'], ['c', '零件的重量'], ['d', '零件内部的裂纹']], a: 'a', fb: '相机只能拍到表面。硬度、重量和内部缺陷要靠硬度计、秤或超声波探伤等其他手段。' },
      ], { done: (n2) => (n2 === 3 ? '四个环节都清楚了。下一章看看相机拍到的图像到底是什么。' : '再看一遍左侧的四步说明。') });
      S.feed(list, {
        speed: 2.5,
        route: (p) => {
          const j = judge(p);
          n++;
          const t = VS.truth(p);
          last = { p, j };
          if (j.ng) nNg++; else nOk++;
          paintScore();
          kv.set('no', no(list.indexOf(p)));
          kv.set('score', `${f1(j.score)} mm`);
          kv.set('res', j.ng ? '<span style="color:var(--alarm)">不合格 · 剔除</span>' : '<span style="color:var(--ok)">合格 · 放行</span>');
          kv.set('truth', t.ng ? `不合格（${t.bad[0].txt}）` : t.found.length ? `合格（${t.found[0].txt}，未达标准）` : '合格（无缺陷）');
          log.add(no(list.indexOf(p)), j.ng ? `剔除 · 可疑区域 ${f1(j.score)} mm` : '放行', j.ng ? 'ng' : 'ok');
          ctx.counter('已检零件', n, j.ng ? `不合格 · ${f1(j.score)} mm ≥ 1.5 mm` : '合格 · 放行', j.ng ? 'ng' : 'ok');
          draw();
          return j.ng ? 'reject' : 'pass';
        },
      });
      ui.slider({ label: '传送带速度', min: 1, max: 5, step: .5, value: 2.5, fmt: (v) => `${v} 格/秒`, onInput: (v) => S.setSpeed(v) });
      let paused = false;
      const [pb] = ui.btns([['⏸ 暂停传送带', () => { paused = !paused; S.pause(paused); pb.textContent = paused ? '▶ 继续' : '⏸ 暂停传送带'; }]]);
      return { redraw: draw };
    },
  });

  /* ==================== 01 像素与分辨率 ==================== */
  VS.chapter({
    short: '图像是数字', title: '一张图，就是一张数字表', kicker: '像素 · 灰度 · 分辨率',
    view: 'part',
    explain: `<p>相机的感光芯片上排着成千上万个小格子，每个格子记录照到它的光有多强。一个格子就是一个<span class="key">像素</span>。工业质检常用黑白相机，每个像素存一个<b>灰度值</b>：0 是纯黑，255 是纯白，中间是不同深浅的灰。</p>
      <p>所以对计算机来说，一张图像就是一张<b>数字表</b>。点击下方图像的任意位置，右边会放大显示那里 8 × 8 个像素的数值。划痕的地方数字明显更大，因为低角度光照下划痕会发亮。</p>
      <p>这台相机的视野是 32 mm × 32 mm。<b>分辨率</b>是一行、一列各有多少个像素，每个像素代表的宽度 = 视野 ÷ 像素数。拖动右下角的滑块降低分辨率：像素变大后，一个像素里既有划痕又有周围的表面，亮度被平均，细划痕就“淡”得看不出来了。</p>
      <p>要看清多小的缺陷，就要选足够高的分辨率。分辨率越高，图像越大，处理也越慢，所以要按缺陷大小来选。</p>`,
    build(ctx) {
      const { ui, S, img } = ctx;
      const p = VS.SCRATCH_ONLY, s = p.scratches[0];
      S.single(p);
      S.setLight(LT.ring);
      ctx.cap('低角度环形光 · 零件静止');
      const RES = [16, 24, 32, 48, 64, 96, 128, 192, 256];
      let N = 128, cen = null, im = null, view = null;
      img.title('相机画面', '点击图像，查看那里的像素数值');
      const big = img.cell(''), zoom = img.cell('放大 8 × 8 个像素');
      const g0 = () => VS.mmPx(im, s.x, s.y).map(Math.floor);
      const pick = () => { im = VS.render(p, LT.ring, N); if (!cen) cen = [s.x, s.y]; };
      const drawZoom = () => {
        const cv = zoom.cv, dpr = Math.min(2, devicePixelRatio), W = cv.clientWidth, H = cv.clientHeight;
        if (!W) return;
        cv.width = W * dpr; cv.height = H * dpr;
        const g = cv.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const S0 = Math.min(W, H), ox = (W - S0) / 2, oy = (H - S0) / 2, n = 8, k = S0 / n;
        const [ci, cj] = VS.mmPx(im, cen[0], cen[1]).map(Math.floor);
        const i0 = Math.max(0, Math.min(N - n, ci - 4)), j0 = Math.max(0, Math.min(N - n, cj - 4));
        g.font = `${Math.max(9, Math.min(14, k * .34))}px SF Mono, Menlo, monospace`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const v = Math.round(im.px[(j0 + j) * N + i0 + i]);
          g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(ox + i * k, oy + j * k, k, k);
          g.fillStyle = v > 120 ? '#000' : '#fff'; g.fillText(v, ox + i * k + k / 2, oy + j * k + k / 2);
        }
        g.strokeStyle = 'rgba(111,200,224,.5)'; g.lineWidth = 1; g.strokeRect(ox + .5, oy + .5, S0 - 1, S0 - 1);
        return [i0, j0];
      };
      const draw = () => {
        const sel = drawZoom();
        if (!sel) return;
        view = VS.drawImg(big.cv, im, { sel: [sel[0], sel[1], 8], grid: N <= 48 });
        big.cap(`<b>${N} × ${N}</b> 像素 · 每个像素 ${(32 / N).toFixed(2)} mm`);
      };
      big.cv.style.cursor = 'crosshair';
      big.cv.onclick = (e) => {
        const hit = view && view.hit(e);
        if (!hit) return;
        cen = [-16 + (hit[0] + .5) * im.mm, 16 - (hit[1] + .5) * im.mm];
        draw();
      };
      const si = ui.sec('图像参数');
      const kv = ui.kv(si, [['res', '分辨率', 1], ['tot', '像素总数', 1], ['mm', '每个像素代表', 1], ['w', '划痕宽度', 1], ['c', '划痕 / 周围亮度', 1]]);
      const nt = ui.note(si, '');
      const stat = () => {
        let hi = 0, sum = 0, cnt = 0;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const x = -16 + (i + .5) * im.mm, y = 16 - (j + .5) * im.mm, d = VS.segDist(x, y, s);
          const v = im.px[j * N + i];
          if (d <= s.w / 2 + im.mm / 2) hi = Math.max(hi, v);
          else if (d > 1 && d < 2 && VS.inPart(p, x, y)) { sum += v; cnt++; }
        }
        const bg = sum / Math.max(1, cnt);
        kv.set('res', `${N} × ${N}`); kv.set('tot', `${(N * N).toLocaleString()} 个`); kv.set('mm', `${(32 / N).toFixed(2)} mm`); kv.set('w', `${s.w.toFixed(2)} mm`);
        kv.set('c', `${Math.round(hi)} / ${Math.round(bg)}`);
        const ratio = s.w / (32 / N);
        if (hi - bg < 35) nt.set(`一个像素有 ${(32 / N).toFixed(2)} mm 宽，是划痕宽度的 ${(1 / ratio).toFixed(0)} 倍。划痕的亮光被平均进整个像素，只比周围亮 ${Math.round(hi - bg)}，<b>几乎分辨不出来</b>。`, 'warn');
        else if (hi - bg < 70) nt.set(`划痕比周围亮 ${Math.round(hi - bg)}，能看出来，但已经变淡。像素再大一些就会被“平均”掉。`, 'pend');
        else nt.set(`划痕比周围亮 ${Math.round(hi - bg)}，清晰可见。像素宽 ${(32 / N).toFixed(2)} mm，与划痕宽度相差不多。`, 'good');
      };
      const set = (n2) => { N = n2; pick(); stat(); draw(); sl.set(RES.indexOf(N)); };
      const qs = ui.sec('想一想');
      VS.Quiz(qs, [
        { q: '黑白图像里，灰度值 <b>0</b> 和 <b>255</b> 分别表示？', opts: [['a', '0 纯黑，255 纯白'], ['b', '0 纯白，255 纯黑'], ['c', '0 红色，255 蓝色'], ['d', '0 没拍到，255 拍到了']], a: 'a', fb: '数值越大越亮。所以低角度光下发亮的划痕，数值比周围大得多。' },
        { q: '视野 32 mm，图像 128 × 128 像素，每个像素代表多宽？', opts: [['a', '0.25 mm'], ['b', '4 mm'], ['c', '1.28 mm'], ['d', '0.032 mm']], a: 'a', fb: '32 ÷ 128 = 0.25 mm。分辨率越高，每个像素代表的宽度越小，能看清的细节越小。' },
        { q: '垫圈内径要求 10.00 ± 0.05 mm。用这台相机（每个像素 0.25 mm）判断内径合不合格，可行吗？', one: 1, opts: [['a', '不可行，一个像素比整个公差带还宽，应当用塞规或卡尺测量'], ['b', '可行，图像里能看到内孔'], ['c', '可行，把图像放大就能看清']], a: 'a', fb: '公差带只有 0.1 mm 宽，而一个像素就有 0.25 mm。图像放大只会把像素放大，不会多出细节。所以外观用视觉检查，尺寸用量具测量。' },
      ], { done: (n2) => (n2 === 3 ? '像素、灰度和分辨率都清楚了。下一章先定一个标准：到底什么算缺陷？' : '拖动分辨率滑块，再观察一次划痕的数值变化。') });
      ui.quick([['16 × 16', () => set(16)], ['64 × 64', () => set(64)], ['128 × 128', () => set(128)], ['256 × 256', () => set(256)]]);
      const sl = ui.slider({ label: '分辨率', min: 0, max: RES.length - 1, value: RES.indexOf(N), fmt: (k) => `${RES[k]} × ${RES[k]}`, onInput: (k) => set(RES[k]) });
      pick(); stat();
      return { redraw: draw };
    },
  });

  /* ==================== 02 标注标准 ==================== */
  const LABEL_SET = [
    VS.part({ id: 'L1', seed: 31, ph: .7, scratches: [{ x: -6.2, y: 5.4, ang: -.8, len: 3.2, w: .14 }] }),
    VS.part({ id: 'L2', seed: 32, ph: 2.1, scratches: [{ x: 7.6, y: -3.4, ang: 1.1, len: 1.4, w: .12 }] }),
    VS.part({ id: 'L3', seed: 33, ph: 3.3, stains: [{ x: -4.8, y: -7.4, r: 1.2 }] }),
    VS.part({ id: 'L4', seed: 34, ph: 4.4, stains: [{ x: 6.1, y: 6.0, r: .5 }] }),
    VS.part({ id: 'L5', seed: 35, ph: 5.0, notch: { ang: 2.5, w: 1.2, depth: .6 } }),
    VS.part({ id: 'L6', seed: 36, ph: .2 }),
    VS.part({ id: 'L7', seed: 37, ph: 1.6, scratches: [{ x: 1.2, y: -8.6, ang: .15, len: 2.2, w: .12 }] }),
    VS.part({ id: 'L8', seed: 38, ph: 2.8, stains: [{ x: -8.3, y: 2.2, r: .65 }] }),
  ];
  const MATE_A = [1, 1, 1, 1, 1, 0, 1, 1];
  const MATE_B = [1, 0, 1, 0, 0, 0, 0, 0];
  VS.chapter({
    short: '标注标准', title: '先说清楚，什么算缺陷', kicker: '缺陷类型 · 判定标准 · 标注一致',
    view: 'part',
    explain: `<p>机器要学会判断，先得有人告诉它“什么是对的”。给每个样本写上正确结论的过程叫<span class="key">标注</span>。标注错了或者前后不一致，机器学到的也会是错的。</p>
      <p>下方是放大镜下的 8 个垫圈。<b>第一步</b>：先凭感觉给每一个标上“合格”或“不合格”。</p>
      <p><b>第二步</b>：和两位同学的标注对比。同样的零件，有人看到一点痕迹就判不合格，有人只挑最明显的。只说“有明显缺陷就不合格”是不够的，因为“明显”因人而异。</p>
      <p><b>第三步</b>：查看<span class="key">判定标准</span>。好的标准写的是<b>能测量的条件</b>，比如“划痕长度 ≥ 2.0 mm 判不合格”，再配上刚好合格和刚好不合格的样品图片。工厂里把这种用来对照的边界样品叫做<b>限度样品</b>。</p>
      <p>打开“显示测量”，按标准重新标注一遍，再核对答案。</p>`,
    build(ctx) {
      const { ui, S, img } = ctx;
      ctx.flow('label');
      const L = { mode: 'eye' };
      let sel = 0, phase = 1, measure = false;
      const lab1 = Array(8).fill(null), lab2 = Array(8).fill(null);
      const labs = () => (phase === 3 ? lab2 : lab1);
      S.single(LABEL_SET[0]); S.setLight(L);
      ctx.cap('放大镜下观察');
      img.title('放大镜下的 8 个垫圈', '点击缩略图切换零件');
      const big = img.cell('', 'sq narrow');
      const right = h('div', 'cell grow'); img.body.appendChild(right);
      const grid = thumbGrid(right, 4);
      const th = LABEL_SET.map((p, k) => thumb(grid, no(k), () => choose(k)));
      const draw = () => {
        fitThumbs(right, [[grid, 8]]);
        const p = LABEL_SET[sel];
        VS.drawImg(big.cv, VS.render(p, L, 192), { marks: measure ? marksOf(p) : [] });
        big.cap(`<b>${no(sel)}</b> · 放大镜下观察`);
        th.forEach((t, k) => {
          const p2 = LABEL_SET[k];
          VS.drawImg(t.cv, VS.render(p2, L, 96), { bar: false, marks: measure ? marksOf(p2).map((m) => ({ ...m, text: '' })) : [] });
          const v = labs()[k];
          t.el.className = 'thumb' + (k === sel ? ' sel' : '') + (v === 1 ? ' ng' : v === 0 ? ' ok' : '');
          t.tag.textContent = v === 1 ? '不合格' : v === 0 ? '合格' : '';
        });
      };
      const choose = (k) => { sel = k; S.single(LABEL_SET[k]); draw(); paint(); };
      const sa = ui.sec('标注', '');
      const cur = h('div', 'note', '');
      sa.appendChild(cur);
      const [bOk, bNg] = ui.btns([['合格', () => mark(0), 'green'], ['不合格', () => mark(1), 'red']], sa);
      const sb = ui.sec('');
      const mark = (v) => {
        labs()[sel] = v;
        const nx = labs().findIndex((x, k) => x == null && k > sel);
        const nx2 = nx >= 0 ? nx : labs().findIndex((x) => x == null);
        if (nx2 >= 0) choose(nx2); else { draw(); paint(); }
      };
      const stdCard = () => `<div class="std"><div><b>划痕</b><span>长度 ≥ ${VS.STD.scratch.toFixed(1)} mm 判不合格</span></div><div><b>油污</b><span>直径 ≥ ${VS.STD.stain.toFixed(1)} mm 判不合格</span></div><div><b>缺口</b><span>边缘出现缺口（深度 ≥ ${VS.STD.notch} mm）一律判不合格</span></div><div><b>其他</b><span>小于以上尺寸的痕迹判合格</span></div></div>`;
      const paint = () => {
        const L1 = labs(), done = L1.filter((x) => x != null).length;
        sa.right(`${done} / 8`);
        cur.innerHTML = phase === 1 ? `第一步：凭感觉判断 <b>${no(sel)}</b>。` : phase === 3 ? `第三步：按标准判断 <b>${no(sel)}</b>。可以打开“显示测量”。` : '已完成第一步。';
        bOk.disabled = bNg.disabled = phase === 2;
        bOk.classList.toggle('on', L1[sel] === 0); bNg.classList.toggle('on', L1[sel] === 1);
        sb.innerHTML = '';
        if (phase === 1) {
          sb.appendChild(h('h3', '', '<span>下一步</span>'));
          const [b] = ui.btns([['和两位同学的标注对比', () => { phase = 2; draw(); paint(); }]], sb);
          b.disabled = done < 8;
        } else {
          const rows = LABEL_SET.map((p, k) => {
            const t = VS.truth(p).ng ? 1 : 0, v = [lab1[k], MATE_A[k], MATE_B[k]];
            const same = v.every((x) => x === v[0]);
            const cell = (x) => `<td class="${x ? 'ng' : 'ok'}">${x ? '不合格' : '合格'}</td>`;
            return `<tr><td class="m">${no(k)}</td>${v.map(cell).join('')}${phase === 3 ? (lab2[k] == null ? '<td>—</td>' : `<td class="${lab2[k] === t ? 'ok' : 'ng'}">${lab2[k] ? '不合格' : '合格'} ${lab2[k] === t ? '✓' : '✗'}</td>`) : `<td class="${same ? '' : 'diff'}">${same ? '一致' : '不一致'}</td>`}</tr>`;
          }).join('');
          const agree = LABEL_SET.filter((_, k) => lab1[k] === MATE_A[k] && lab1[k] === MATE_B[k]).length;
          sb.appendChild(h('h3', '', `<span>三人标注对比</span><em>一致 ${agree} / 8</em>`));
          sb.appendChild(h('table', 'rec', `<tr><th>零件</th><th>你</th><th>同学甲</th><th>同学乙</th><th>${phase === 3 ? '按标准' : '结果'}</th></tr>${rows}`));
          if (phase === 2) {
            ui.note(sb, `只有 ${agree} 个零件三人意见一致。同学甲看到任何痕迹都判不合格，同学乙只挑最明显的。<b>没有写清楚的标准，标注就会因人而异。</b>`, 'pend');
            ui.btns([['查看判定标准，重新标注', () => { phase = 3; measure = true; mt.set(true); choose(0); }]], sb);
          } else {
            sb.appendChild(h('h3', '', '<span>判定标准（课堂示例）</span>'));
            sb.appendChild(h('div', '', stdCard()));
            const done2 = lab2.filter((x) => x != null).length;
            if (done2 === 8) {
              const right2 = LABEL_SET.filter((p, k) => lab2[k] === (VS.truth(p).ng ? 1 : 0)).length;
              const t = VS.truth(LABEL_SET[sel]);
              ui.note(sb, `按标准标注，答对 <b>${right2} / 8</b>。${right2 === 8 ? '有了可测量的标准，不同的人也能得到同样的结论。这份标准就是后面机器判断的依据。' : '对照测量数值和标准再看一下标错的零件。'}`, right2 === 8 ? 'good' : 'pend');
              ui.note(sb, `${no(sel)}：${t.found.length ? t.found.map((f) => f.txt).join('；') : '没有缺陷'} → <b>${t.ng ? '不合格' : '合格'}</b>`);
            }
          }
        }
      };
      ui.condTitle('观察');
      const mt = (() => {
        const [b] = ui.btns([['显示测量', () => { measure = !measure; b.classList.toggle('on', measure); b.textContent = measure ? '隐藏测量' : '显示测量'; draw(); }]]);
        return { set(v) { measure = v; b.classList.toggle('on', v); b.textContent = v ? '隐藏测量' : '显示测量'; } };
      })();
      paint();
      return { redraw: draw };
    },
  });

  /* ==================== 03 光照与角度 ==================== */
  VS.chapter({
    short: '光照与角度', title: '换一种光，缺陷就换了样子', kicker: '打光 · 对比度 · 光照角度',
    view: 'station',
    explain: `<p>这个垫圈上同时有<b>划痕、油污和缺口</b>。机器能不能发现它们，很大程度上取决于<span class="key">怎么打光</span>。缺陷和周围的亮度差叫<b>对比度</b>，对比度越大，越容易被发现。</p>
      <p><b>正上方光</b>：平整的金属面把光直接反射进镜头，整片发亮；油污吸光，显得发黑，很容易看到；浅划痕和周围一样亮，几乎看不出。</p>
      <p><b>低角度光</b>：光贴着表面斜照，平整的地方把光反射到别处，在相机里是暗的；划痕的边缘把光散射进镜头，变成一道亮线。光的方向和划痕<b>垂直</b>时最亮，<b>平行</b>时几乎看不见。<b>环形光</b>从一圈各个方向同时照，划痕朝哪边都能看到。</p>
      <p><b>背光</b>：光从零件下面往上照，零件只剩黑色剪影，外形和缺口一目了然，表面的划痕和油污却完全看不到。</p>
      <p>没有一种光能把所有缺陷都看清，所以第 00 章的工位要用两种光各拍一张。同一个零件，光照或角度一变，机器的判断也可能跟着变。</p>`,
    build(ctx) {
      const { ui, S, img } = ctx;
      const p = VS.DEMO, s = p.scratches[0], stn = p.stains[0];
      const L = { mode: 'top', elev: 20, az: 60 };
      S.single(p);
      const N = 160;
      img.title('相机画面', '和合格的标准件逐像素相减，差别越大越亮');
      img.legend([['差值超过 35 的像素', 'rgba(255,70,60,.85)']]);
      const c1 = img.cell(''), c2 = img.cell('与标准件相减（差值 × 2）');
      let im, gd, df;
      const NAME = { top: '正上方光', low: '低角度条形光', ring: '低角度环形光', back: '背光' };
      const contrast = () => {
        let sc = 0, ssum = 0, sn = 0, nsum = 0, nn = 0;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const x = -16 + (i + .5) * im.mm, y = 16 - (j + .5) * im.mm, k = j * N + i, d = Math.abs(im.px[k] - gd.px[k]);
          if (VS.segDist(x, y, s) <= s.w / 2 + im.mm / 2) sc = Math.max(sc, d);
          if (Math.hypot(x - stn.x, y - stn.y) < stn.r * .6) { ssum += d; sn++; }
          const rr = Math.hypot(x, y);
          if (rr <= VS.GEO.R && rr >= VS.GEO.RI && !VS.inPart(p, x, y)) { nsum += d; nn++; }
        }
        return [['划痕', sc], ['油污', ssum / Math.max(1, sn)], ['缺口', nsum / Math.max(1, nn)]];
      };
      const sc = ui.sec('三种缺陷的对比度', '白线 = 阈值 35');
      const barBox = h('div', 'bars'); sc.appendChild(barBox);
      const nt = ui.note(sc, '');
      const draw = () => {
        im = VS.render(p, L, N); gd = VS.render(VS.GOLDEN, L, N); df = VS.diffImg(im, gd);
        const r = VS.inspect(im, gd, { gray: 35 });
        VS.drawImg(c1.cv, im, {});
        VS.drawImg(c2.cv, df, { mask: r.mask });
        c1.cap(`<b>${NAME[L.mode]}</b>${L.mode === 'low' ? ` · 高度角 ${L.elev}° · 方位角 ${L.az}°` : L.mode === 'ring' ? ` · 高度角 ${L.elev}°` : ''}`);
        const cs = contrast();
        const html = cs.map(([nm, v]) => { const cls = v >= 35 ? 'good' : v >= 20 ? 'mid' : 'bad'; return `<div class="bar ${cls}"><span>${nm}</span><div class="track"><i style="width:${Math.min(100, v / 200 * 100)}%"></i><u style="left:${35 / 200 * 100}%"></u></div><em>${Math.round(v)} · ${v >= 35 ? '看得清' : v >= 20 ? '勉强' : '看不清'}</em></div>`; }).join('');
        barBox.innerHTML = html;
        const good = cs.filter((c) => c[1] >= 35).map((c) => c[0]);
        let tip = '';
        if (L.mode === 'low') {
          const a = Math.abs(Math.sin(s.ang - L.az * Math.PI / 180));
          tip = a > .8 ? '光的方向和划痕接近<b>垂直</b>，划痕边缘把光散射进镜头，最亮。' : a < .35 ? '光的方向和划痕接近<b>平行</b>，划痕几乎不散射光，看不见了。' : '光和划痕斜交，划痕亮度居中。';
          if (L.elev > 50) tip += ' 光源抬得太高，越来越像正上方光，划痕变淡。';
        }
        nt.set(`${good.length ? `能看清：<b>${good.join('、')}</b>。` : '三种缺陷都看不清。'}${tip}`, good.length === 3 ? 'good' : '');
        S.setLight(L);
      };
      const mode = ui.seg({ label: '光源', options: [['top', '正上方'], ['low', '条形侧光'], ['ring', '环形光'], ['back', '背光']], value: L.mode, onChange: (m) => { L.mode = m; sync(); draw(); } });
      const el = ui.slider({ label: '光源高度角', min: 5, max: 80, step: 5, value: L.elev, fmt: (v) => `${v}°`, onInput: (v) => { L.elev = v; draw(); } });
      const az = ui.slider({ label: '光源方位角', min: 0, max: 355, step: 5, value: L.az, fmt: (v) => `${v}°`, onInput: (v) => { L.az = v; draw(); } });
      const sync = () => { el.el.classList.toggle('off', !(L.mode === 'low' || L.mode === 'ring')); az.el.classList.toggle('off', L.mode !== 'low'); };
      const preset = (o) => { Object.assign(L, o); mode.set(L.mode); el.set(L.elev); az.set(L.az); sync(); draw(); };
      ui.quick([['正上方光', () => preset({ mode: 'top' })], ['侧光 · 垂直于划痕', () => preset({ mode: 'low', elev: 15, az: 60 })], ['侧光 · 平行于划痕', () => preset({ mode: 'low', elev: 15, az: 330 })], ['背光', () => preset({ mode: 'back' })]]);
      const qs = ui.sec('想一想');
      VS.Quiz(qs, [
        { q: '想看清金属表面的<b>浅划痕</b>，最好用哪种光？', opts: [['a', '低角度光'], ['b', '正上方光'], ['c', '背光'], ['d', '关灯拍']], a: 'a', fb: '低角度光下平整表面是暗的，只有划痕边缘把光散射进镜头，划痕变成亮线，对比度最大。' },
        { q: '条形侧光的照射方向和划痕<b>平行</b>时，会怎样？', opts: [['a', '划痕几乎看不见'], ['b', '划痕最亮'], ['c', '只能看到油污'], ['d', '没有变化']], a: 'a', fb: '所以真实工位常用环形光，或者从几个方向各拍一张，避免划痕的方向刚好“躲开”光。' },
        { q: '<b>背光</b>最适合检查哪种缺陷？', opts: [['a', '外形缺口'], ['b', '表面油污'], ['c', '浅划痕'], ['d', '颜色差异']], a: 'a', fb: '背光下零件只剩剪影，轮廓上少了一块马上就能看出来；表面的缺陷全被挡在剪影里。' },
      ], { done: (n) => (n === 3 ? '打光选对了，缺陷才“看得见”。下一章让机器自己判断，并用一批新零件检验它。' : '试试四个快捷按钮，比较三种缺陷的对比度。') });
      sync();
      return { redraw: draw };
    },
  });

  /* ==================== 04 识别与独立测试 ==================== */
  VS.chapter({
    short: '独立测试', title: '调好的规则，要换一批零件检验', kicker: '训练样本 · 测试样本 · 误报与漏检',
    view: 'station',
    explain: `<p>机器的判断规则分五步：① 拍一个合格的<b>标准件</b>；② 把每个零件的图像和它逐像素相减；③ 差值超过<span class="key">灰度阈值</span>的像素记为可疑；④ 相连的可疑像素合成一个区域，量出最长尺寸；⑤ 最大区域 ≥ <span class="key">尺寸阈值</span>就判不合格。</p>
      <p>用已经标注好的 <b>24 个训练样本</b>调参数：选打光方式，拖动两个阈值，让机器的结论尽量和标注一致。机器判错有两种：<span class="s-pend">误报</span>是把合格品当成不合格，白白浪费；<span class="s-alarm">漏检</span>是把不合格品放走，会流到客户手里，更危险。</p>
      <p>调好以后，点击“用测试样本检验”。<b>16 个测试样本</b>在调参数时一直没有用过，它们的结果才说明规则对新零件好不好用。训练样本上全对，不等于换一批零件也全对。</p>
      <p>测试样本只能用来检验，不能拿来反复调参数。看过结果再调，测试就不再“独立”了，需要换一批新的样本重新测。</p>`,
    build(ctx) {
      const { ui, S, img } = ctx;
      ctx.flow('test');
      const train = VS.makeSet(11, 24), test = VS.makeSet(23, 16);
      const P = { light: 'top', gray: 35, minLen: 2.0 };
      let shown = false, changedAfter = false, sel = { set: 'train', k: 0 };
      const lights = () => (P.light === 'both' ? BOTH : [LT[P.light]]);
      S.setLight(P.light === 'top' ? LT.top : LT.ring);
      img.title('样本图像', '黄框是可疑区域；边框颜色表示机器判得对不对');
      img.legend([['判对', 'rgba(111,214,143,.6)'], ['误报', '#ffc95c'], ['漏检', '#ff5f57']]);
      const big = img.cell('', 'sq narrow');
      const mid = h('div', 'cell grow'); img.body.appendChild(mid);
      const gTr = thumbGrid(mid, 8, '<span>训练样本 · 调参数用</span><em>24 个</em>');
      const gTe = thumbGrid(mid, 8, '<span>测试样本 · 只用来检验</span><em>16 个</em>');
      const tTr = train.map((p, k) => thumb(gTr, no(k), () => { sel = { set: 'train', k }; draw(); }));
      const tTe = test.map((p, k) => thumb(gTe, no(k), () => { if (shown) { sel = { set: 'test', k }; draw(); } }));
      let R = { train: [], test: [] };
      const evalAll = () => {
        ['train', 'test'].forEach((nm) => {
          R[nm] = (nm === 'train' ? train : test).map((p) => {
            const j = judge(p, { lights: lights(), gray: P.gray, minLen: P.minLen });
            const t = VS.truth(p).ng;
            return { p, j, t, cls: j.ng === t ? 'good' : j.ng ? 'fp' : 'fn' };
          });
        });
      };
      const cm = (rows) => {
        const c = (t, ng) => rows.filter((r) => r.t === t && r.j.ng === ng).length;
        return { tn: c(false, false), fp: c(false, true), fn: c(true, false), tp: c(true, true) };
      };
      const cmHtml = (m, dim) => `<table class="cm${dim ? ' dim' : ''}"><tr><th></th><th>机器判合格</th><th>机器判不合格</th></tr><tr><th>实际合格</th><td class="good"><b>${dim ? '?' : m.tn}</b><small>正确放行</small></td><td class="fp"><b>${dim ? '?' : m.fp}</b><small>误报</small></td></tr><tr><th>实际不合格</th><td class="fn"><b>${dim ? '?' : m.fn}</b><small>漏检</small></td><td class="good"><b>${dim ? '?' : m.tp}</b><small>正确剔除</small></td></tr></table>`;
      const s1 = ui.sec('训练样本', ''), s2 = ui.sec('测试样本', '');
      const cm1 = h('div'), cm2 = h('div'); s1.appendChild(cm1); s2.appendChild(cm2);
      const n1 = ui.note(s1, ''), n2 = ui.note(s2, '');
      const s3 = ui.sec('选中的零件');
      const kv = ui.kv(s3, [['no', '编号', 1], ['score', '最大可疑区域', 1], ['res', '机器判定'], ['truth', '标注结论']]);
      const draw = () => {
        fitThumbs(mid, [[gTr, 24], [gTe, 16]]);
        const thumbL = P.light === 'top' ? LT.top : LT.ring;
        const paintT = (list, rs, hide) => list.forEach((t, k) => {
          const r = rs[k];
          if (hide) { t.el.className = 'thumb hidden'; t.cv.style.visibility = 'hidden'; t.tag.textContent = ''; return; }
          t.cv.style.visibility = '';
          VS.drawImg(t.cv, VS.render(r.p, thumbL, N0), { bar: false, mask: union(r.j.res) });
          const isSel = (rs === R.train ? 'train' : 'test') === sel.set && k === sel.k;
          t.el.className = `thumb ${r.cls}${isSel ? ' sel' : ''}`;
          t.tag.textContent = r.cls === 'fp' ? '误报' : r.cls === 'fn' ? '漏检' : r.j.ng ? '剔除' : '';
        });
        paintT(tTr, R.train, false);
        paintT(tTe, R.test, !shown);
        const r = R[sel.set][sel.k];
        VS.drawImg(big.cv, VS.render(r.p, thumbL, N0), { mask: union(r.j.res), boxes: boxesOf(r.j.res, P.minLen) });
        big.cap(`<b>${sel.set === 'train' ? '训练' : '测试'} ${no(sel.k)}</b> · ${P.light === 'both' ? '两次拍照（显示环形光画面）' : P.light === 'top' ? '正上方光' : '环形光'}`);
        const t = VS.truth(r.p);
        kv.set('no', `${sel.set === 'train' ? '训练' : '测试'} ${no(sel.k)}`);
        kv.set('score', `${f1(r.j.score)} mm`);
        kv.set('res', r.j.ng ? '不合格' : '合格');
        kv.set('truth', `${t.ng ? '不合格' : '合格'}${t.found.length ? `（${t.found[0].txt}）` : '（无缺陷）'}${r.cls === 'fp' ? ' · <span style="color:var(--pend)">误报</span>' : r.cls === 'fn' ? ' · <span style="color:var(--alarm)">漏检</span>' : ''}`);
      };
      const refresh = () => {
        evalAll();
        const a = cm(R.train), b = cm(R.test);
        cm1.innerHTML = cmHtml(a); s1.right(`误报 ${a.fp} · 漏检 ${a.fn}`);
        cm2.innerHTML = cmHtml(b, !shown); s2.right(shown ? `误报 ${b.fp} · 漏检 ${b.fn}` : '尚未检验');
        n1.set(a.fp + a.fn === 0 ? '训练样本全部判对。点击“用测试样本检验”，看看换一批零件还行不行。' : `还有 ${a.fp + a.fn} 个判错。${a.fn ? '漏检的零件在哪种光下才看得清？' : ''}${a.fp ? '误报的零件只有很小的痕迹，阈值是不是太严了？' : ''}`, a.fp + a.fn === 0 ? 'good' : '');
        if (!shown) n2.set('测试样本在调参数时不使用，先把训练样本调好。');
        else if (changedAfter) n2.set('看过测试结果后又改了参数，这 16 个样本已经被用来调参数，<b>不再是独立测试</b>。真实项目里要换一批新样本重新检验。', 'warn');
        else n2.set(b.fp + b.fn === 0 ? '测试样本也全部判对，规则对新零件同样有效。' : `训练样本上的表现${a.fp + a.fn === 0 ? '是全对' : '还不错'}，换一批零件却出现了 ${b.fn ? `${b.fn} 个漏检` : ''}${b.fn && b.fp ? '、' : ''}${b.fp ? `${b.fp} 个误报` : ''}。点开边框发红或发黄的测试样本看看原因。这些分数靠近阈值的零件，下一章交给人来复核。`, b.fp + b.fn === 0 ? 'good' : 'pend');
        draw();
      };
      let raf = 0;
      const later = () => { if (shown) changedAfter = true; cancelAnimationFrame(raf); raf = requestAnimationFrame(refresh); };
      const cL = ui.seg({ label: '打光方式', options: [['top', '正上方光'], ['ring', '环形光'], ['both', '两次拍照合并']], value: P.light, onChange: (v) => { P.light = v; S.setLight(v === 'top' ? LT.top : LT.ring); later(); } });
      const cG = ui.slider({ label: '灰度阈值（差多少算可疑）', min: 10, max: 80, step: 5, value: P.gray, onInput: (v) => { P.gray = v; later(); } });
      const cM = ui.slider({ label: '尺寸阈值（多大判不合格）', min: .4, max: 3, step: .1, value: P.minLen, fmt: (v) => `${v.toFixed(1)} mm`, onInput: (v) => { P.minLen = v; later(); } });
      const [tb] = ui.btns([['用测试样本检验', () => { shown = true; changedAfter = false; tb.disabled = true; tb.textContent = '已检验测试样本'; sel = { set: 'test', k: R.test.findIndex((r) => r.cls !== 'good') >= 0 ? R.test.findIndex((r) => r.cls !== 'good') : 0 }; refresh(); }]]);
      const qs = ui.sec('想一想');
      VS.Quiz(qs, [
        { q: '<b>误报</b>和<b>漏检</b>，哪一种会让有缺陷的零件流到客户手里？', opts: [['a', '漏检'], ['b', '误报'], ['c', '都会'], ['d', '都不会']], a: 'a', fb: '漏检是把不合格品当成合格品放走；误报是把合格品错剔，浪费但不会流出。' },
        { q: '训练样本上已经 0 误报、0 漏检，为什么还要用测试样本检验？', one: 1, opts: [['a', '参数是照着这 24 个样本调的，可能只适合它们，换一批零件不一定好用'], ['b', '为了让检测更快'], ['c', '测试样本的图像更清楚']], a: 'a', fb: '只在调参数用过的样本上评价，会高估规则的效果。独立的测试样本才能说明它对新零件的表现。' },
        { q: '测试样本里出现了漏检，接下来该怎么做？', one: 1, opts: [['a', '分析漏检原因，改进后换一批新的样本再测'], ['b', '照着测试样本反复调参数，直到全对'], ['c', '把漏检的样本删掉']], a: 'a', fb: '照着测试样本调参数，测试就不再独立；删掉样本更是掩盖问题。' },
      ], { done: (n) => (n === 3 ? '训练、测试分开，才知道规则真正的水平。下一章看看机器拿不准的零件怎么办。' : '回顾左侧说明的后两段。') });
      const preset = (light, gray, minLen) => { Object.assign(P, { light, gray, minLen }); cL.set(light); cG.set(gray); cM.set(minLen); S.setLight(light === 'top' ? LT.top : LT.ring); later(); };
      ui.quick([['从正上方光开始', () => preset('top', 35, 2.0)], ['两次拍照 · 1.5 mm', () => preset('both', 35, 1.5)]]);
      refresh();
      return { redraw: draw };
    },
  });

  /* ==================== 05 人工复核 ==================== */
  VS.chapter({
    short: '人工复核', title: '机器拿不准的，交给人', kicker: '复核区间 · 漏检与误报 · 工作量',
    view: 'sort',
    explain: `<p>第 04 章里，判错的零件分数大多<b>靠近阈值</b>：测试样本中一个宽 1.1 mm 的缺口（不合格）和一条长 1.4 mm 的划痕（合格），机器量出来都是 1.3 mm 左右。只用一个阈值，总有一些零件会被判错。</p>
      <p>办法是设一个<span class="key">复核区间</span>：分数低于下限的直接放行，高于上限的直接剔除，夹在中间的由黄色气缸推到<span class="s-pend">人工复核</span>工位，由质检员拿放大镜对照标准判断。</p>
      <p>下方的数轴上，每个点是这一批 60 个零件中的一个：<span class="s-ok">绿点</span>按标准合格，<span class="s-alarm">红点</span>不合格，黄色带子就是复核区间。拖动两个阈值，观察漏检、误报和复核工作量怎样变化。区间越宽，判错越少，人也越累，要在两者之间权衡。</p>
      <p>每一次复核都记进右侧的<b>识别记录</b>：机器量到多大、人工结论是什么、为什么。积累下来，就是改进规则的误判分析。小景可以帮忙解释机器为什么把一个零件判为可疑，但<b>最终结论由人按标准确认</b>；尺寸是否合格，仍然要用量具抽检。</p>`,
    build(ctx) {
      const { ui, S, img } = ctx;
      ctx.flow('review');
      S.showReview(true);
      S.setLight(LT.ring);
      const batch = VS.makeSet(62, 60);
      const data = batch.map((p) => ({ p, s: judge(p).score, t: VS.truth(p) }));
      const P = { a: 1.0, b: 1.8 };
      const route = (s) => (s < P.a ? 'pass' : s >= P.b ? 'reject' : 'review');
      let last = null, n = 0;
      const recs = [];
      img.title('复核区间', '每个点是一个零件，横轴是机器量到的最大可疑区域');
      img.legend([['按标准合格', '#6fd68f'], ['按标准不合格', '#ff5f57'], ['复核区间', 'rgba(255,201,92,.35)']]);
      const cur = img.cell('', 'sq narrow');
      const axis = h('div', 'cell grow'); const acv = h('canvas'); axis.appendChild(acv); img.body.appendChild(axis);
      const drawAxis = () => {
        const dpr = Math.min(2, devicePixelRatio), W = acv.clientWidth, H = acv.clientHeight;
        if (!W) return;
        acv.width = W * dpr; acv.height = H * dpr;
        const g = acv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const MAX = 5, pad = 22, X = (v) => pad + Math.min(MAX, v) / MAX * (W - pad * 2), y0 = H - 34;
        g.fillStyle = 'rgba(255,201,92,.16)'; g.fillRect(X(P.a), 26, Math.max(2, X(P.b) - X(P.a)), y0 - 26);
        g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(pad, y0); g.lineTo(W - pad, y0); g.stroke();
        g.font = '10.5px SF Mono, Menlo, monospace'; g.fillStyle = 'rgba(255,255,255,.45)'; g.textAlign = 'center';
        for (let v = 0; v <= MAX; v++) { g.fillText(v === MAX ? `≥${v}` : `${v}`, X(v), y0 + 14); g.fillRect(X(v), y0, 1, 4); }
        g.fillText('最大可疑区域 / mm', W / 2, y0 + 28);
        const step = Math.max(.1, 7.6 / ((W - pad * 2) / MAX)), stack = {};
        data.slice().sort((a, b) => a.s - b.s).forEach((d) => {
          const bx = Math.round(Math.min(MAX, d.s) / step);
          const lvl = stack[bx] = (stack[bx] || 0) + 1;
          const x = X(bx * step), y = y0 - 7 - (lvl - 1) * 8.5;
          const wrong = route(d.s) === 'pass' ? d.t.ng : route(d.s) === 'reject' ? !d.t.ng : false;
          g.beginPath(); g.arc(x, y, 3.6, 0, Math.PI * 2);
          g.fillStyle = d.t.ng ? '#ff5f57' : '#6fd68f'; g.fill();
          if (wrong) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
          if (last && last.p === d.p) { g.strokeStyle = '#6fc8e0'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6.5, 0, Math.PI * 2); g.stroke(); }
        });
        g.font = '11px -apple-system, "PingFang SC", sans-serif';
        g.fillStyle = '#ffc95c'; g.textAlign = 'right'; g.fillText(`← 放行 < ${P.a.toFixed(1)}`, X(P.a) - 4, 20);
        g.textAlign = 'left'; g.fillText(`≥ ${P.b.toFixed(1)} 剔除 →`, X(P.b) + 4, 20);
        g.fillStyle = 'rgba(255,255,255,.5)'; g.textAlign = 'right'; g.fillText('带白圈 = 判错且未复核', W - 4, 36);
      };
      const draw = () => {
        drawAxis();
        if (!last) { cur.cap('等待零件到达镜头下方…'); return; }
        const j = judge(last.p);
        VS.drawImg(cur.cv, VS.render(last.p, LT.ring, N0), { mask: union(j.res), boxes: boxesOf(j.res, .01).slice(0, 3) });
        const r = route(last.s);
        cur.cap(`<b>${no(batch.indexOf(last.p))}</b> · ${f1(last.s)} mm → <span style="color:${r === 'pass' ? 'var(--ok)' : r === 'reject' ? 'var(--alarm)' : 'var(--pend)'}">${r === 'pass' ? '放行' : r === 'reject' ? '剔除' : '人工复核'}</span>`);
      };
      const ss = ui.sec('这一批 60 个零件');
      const score = h('div', 'score'); ss.appendChild(score);
      const kv = ui.kv(ss, [['fn', '漏检（流出的不合格品）', 1], ['fp', '误报（错剔的合格品）', 1], ['rv', '人工复核工作量', 1]]);
      const nt = ui.note(ss, '');
      const stats = () => {
        let pa = 0, re = 0, rv = 0, fn = 0, fp = 0;
        data.forEach((d) => { const r = route(d.s); if (r === 'pass') { pa++; if (d.t.ng) fn++; } else if (r === 'reject') { re++; if (!d.t.ng) fp++; } else rv++; });
        score.innerHTML = `<div class="pass"><span>自动放行</span><b>${pa}</b></div><div class="amber"><span>人工复核</span><b>${rv}</b></div><div class="fail"><span>自动剔除</span><b>${re}</b></div>`;
        kv.set('fn', `<span style="color:${fn ? 'var(--alarm)' : 'var(--ok)'}">${fn} 个</span>`);
        kv.set('fp', `<span style="color:${fp ? 'var(--pend)' : 'var(--ok)'}">${fp} 个</span>`);
        kv.set('rv', `${Math.round(rv / data.length * 100)}%（${rv} 个）`);
        nt.set(rv === 0 ? `没有复核区间，全靠一个阈值：漏检 ${fn} 个、误报 ${fp} 个。` : fn + fp === 0 && rv / data.length <= .3 ? `判错的零件都落进了复核区间，只有 ${Math.round(rv / data.length * 100)}% 的零件需要人看。这是一个比较好的平衡。` : fn + fp === 0 ? `没有判错，但 ${Math.round(rv / data.length * 100)}% 的零件都要人看，工作量太大。试着把区间收窄。` : `还有 ${fn + fp} 个零件判错且没进复核区间。看看数轴上带白圈的点在哪里。`, fn ? 'warn' : fn + fp === 0 && rv / data.length <= .3 ? 'good' : 'pend');
      };
      const sr = ui.sec('识别记录（人工复核）', '0 条');
      const tb = h('table', 'rec'); sr.appendChild(tb);
      const paintRec = () => {
        sr.right(`${recs.length} 条`);
        tb.innerHTML = `<tr><th>零件</th><th>机器量到</th><th>人工结论</th><th>依据</th></tr>${recs.slice(-7).map((r) => `<tr><td class="m">${r.no}</td><td class="m">${f1(r.s)} mm</td><td class="${r.ng ? 'ng' : 'ok'}">${r.ng ? '不合格' : '合格'}</td><td>${r.why}</td></tr>`).join('')}`;
      };
      paintRec();
      S.feed(batch, {
        speed: 3,
        route: (p) => {
          const d = data.find((x) => x.p === p);
          last = d; n++;
          const r = route(d.s);
          ctx.counter('已检零件', n, r === 'pass' ? '放行' : r === 'reject' ? '剔除' : '送人工复核', r === 'pass' ? 'ok' : r === 'reject' ? 'ng' : 'rev');
          if (r === 'review') {
            const t = d.t, f = t.bad[0] || t.found[0];
            recs.push({ no: no(batch.indexOf(p)), s: d.s, ng: t.ng, why: f ? `${f.txt}，${f.ng ? '达到' : '未达'}标准` : '无缺陷，可疑区域是表面纹理' });
            paintRec();
          }
          draw();
          return r;
        },
      });
      const sa = ui.slider({ label: '放行上限（低于它直接放行）', min: .4, max: 3, step: .1, value: P.a, fmt: (v) => `${v.toFixed(1)} mm`, onInput: (v) => { P.a = v; if (P.b < v) { P.b = v; sb.set(v); } stats(); drawAxis(); } });
      const sb = ui.slider({ label: '剔除下限（达到它直接剔除）', min: .4, max: 3.5, step: .1, value: P.b, fmt: (v) => `${v.toFixed(1)} mm`, onInput: (v) => { P.b = v; if (P.a > v) { P.a = v; sa.set(v); } stats(); drawAxis(); } });
      const preset = (a, b) => { P.a = a; P.b = b; sa.set(a); sb.set(b); stats(); drawAxis(); };
      ui.quick([['只用一个阈值', () => preset(1.5, 1.5)], ['推荐区间', () => preset(1.0, 1.8)], ['很宽的区间', () => preset(.5, 3.0)]]);
      const qs = ui.sec('想一想');
      VS.Quiz(qs, [
        { q: '为什么把复核区间放在阈值<b>附近</b>？', one: 1, opts: [['a', '分数接近阈值的零件，机器最容易判错'], ['b', '这样传送带跑得更快'], ['c', '离阈值越远的零件越需要人看']], a: 'a', fb: '分数远低于阈值的几乎都合格，远高于阈值的几乎都不合格；拿不准的集中在中间。' },
        { q: '复核区间是不是越宽越好？', one: 1, opts: [['a', '不是，判错少了，但人工工作量变大，要权衡'], ['b', '是，越宽越安全，没有坏处'], ['c', '是，最好所有零件都人工复核']], a: 'a', fb: '如果所有零件都要人看，就失去了自动检测的意义。复核区间要按漏检的代价和人力来定。' },
        { q: '在复核环节，小景可以做什么？', one: 1, opts: [['a', '解释机器为什么判它可疑（哪个区域、量到多大），供质检员参考'], ['b', '代替质检员直接给出最终结论'], ['c', '顺便测量内径尺寸']], a: 'a', fb: '小景帮助解释识别依据和误判原因，外观结论由质检员对照标准确认，尺寸仍然用量具测量。' },
      ], { done: (n2) => (n2 === 3 ? '完成全部六章：从拍照、打光、标注、测试到人工复核，这就是一套完整的视觉质检流程。' : '拖动两个阈值，再观察数轴上的白圈。') });
      stats();
      return { redraw: draw };
    },
  });

  VS.boot();
})();
