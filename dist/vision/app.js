(() => {
  'use strict';
  const VS = window.VS;
  const $ = (id) => document.getElementById(id);
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  VS.h = h;
  const S = VS.Scene($('scene'), $('tags'));
  const chapters = [];
  VS.chapter = (def) => chapters.push(def);
  const bodyEl = $('panelBody'), condsEl = $('conds'), quickEl = $('quick'), imgBody = $('imgBody');

  /* ---------- 面板组件 ---------- */
  const ui = {};
  ui.sec = (title, right) => {
    const s = h('div', 'sec');
    const h3 = h('h3', '', `<span>${title}</span>${right != null ? `<em>${right}</em>` : ''}`);
    if (title) s.appendChild(h3);
    bodyEl.appendChild(s);
    s.right = (t) => { let e = h3.querySelector('em'); if (!e) { e = h('em'); h3.appendChild(e); } e.textContent = t; };
    return s;
  };
  ui.note = (parent, html, cls = '') => {
    const n = h('div', 'note ' + cls, html);
    parent.appendChild(n);
    return { el: n, set: (t, c = cls) => { if (n._t !== t) { n.innerHTML = t; n._t = t; } n.className = 'note ' + c; } };
  };
  ui.kv = (parent, rows) => {
    const d = h('div', 'kv');
    const cells = {};
    rows.forEach(([k, label, mono]) => { d.appendChild(h('span', '', label)); const b = h('b', mono ? 'm' : '', '—'); d.appendChild(b); cells[k] = b; });
    parent.appendChild(d);
    return { set(k, v) { if (cells[k]) cells[k].innerHTML = v; } };
  };
  ui.log = (parent) => {
    const l = h('div', 'log');
    parent.appendChild(l);
    return {
      add(no, text, cls = '') { const d = h('div', cls, `<em>${no}</em><span>${text}</span>`); l.appendChild(d); while (l.children.length > 60) l.firstChild.remove(); l.scrollTop = l.scrollHeight; },
      clear() { l.innerHTML = ''; },
    };
  };
  ui.condTitle = (t) => condsEl.appendChild(h('h3', '', t));
  ui.seg = ({ label, options, value, onChange, parent = condsEl }) => {
    const c = h('div', 'ctl');
    if (label) c.appendChild(h('label', '', `<span>${label}</span>`));
    const seg = h('div', 'seg');
    const bs = options.map(([k, name]) => {
      const b = h('button', k === value ? 'on' : '', name);
      b.type = 'button';
      b.onclick = () => { set(k); onChange(k); };
      seg.appendChild(b);
      return [k, b];
    });
    const set = (k) => bs.forEach(([kk, b]) => b.classList.toggle('on', kk === k));
    c.appendChild(seg);
    parent.appendChild(c);
    return { set, el: c };
  };
  ui.slider = ({ label, min, max, step = 1, value, fmt = (v) => v, onInput, parent = condsEl }) => {
    const c = h('div', 'ctl');
    const lab = h('label', '', `<span>${label}</span><em></em>`);
    const r = h('input');
    Object.assign(r, { type: 'range', min, max, step, value });
    const paint = () => { lab.lastChild.textContent = fmt(+r.value); r.style.setProperty('--p', `${(r.value - min) / (max - min) * 100}%`); };
    r.oninput = () => { paint(); onInput(+r.value); };
    paint();
    c.append(lab, r);
    parent.appendChild(c);
    return { set(v) { r.value = v; paint(); }, get: () => +r.value, el: c };
  };
  ui.btns = (list, parent = condsEl) => {
    const w = h('div', 'btns');
    const out = list.map(([label, fn, cls = '']) => { const b = h('button', 'btn ' + cls, label); b.type = 'button'; b.onclick = fn; w.appendChild(b); return b; });
    parent.appendChild(w);
    return out;
  };
  ui.quick = (list) => list.map(([label, fn]) => {
    const b = h('button', '', label);
    b.type = 'button';
    b.onclick = () => fn(b);
    quickEl.appendChild(b);
    return b;
  });

  /* 答题组件 */
  VS.Quiz = function (parent, items, { done } = {}) {
    const box = h('div', 'qbox');
    parent.appendChild(box);
    const res = [];
    let cur = -1;
    const prog = () => `<div class="prog">${items.map((_, k) => `<i class="${res[k] === true ? 'right' : res[k] === false ? 'wrong' : k === cur ? 'cur' : ''}"></i>`).join('')}</div>`;
    const Q = {
      res,
      show(i) {
        cur = i;
        const it = items[i];
        box.innerHTML = `${prog()}<div class="q">${it.q}</div><div class="opts${it.one ? ' one' : ''}"></div><div class="fb"></div>`;
        const opts = box.querySelector('.opts'), fb = box.querySelector('.fb');
        const bs = it.opts.map(([k, label]) => {
          const b = h('button', '', label); b.type = 'button';
          b.onclick = () => {
            res[i] = k === it.a;
            bs.forEach(([kk, bb]) => { bb.disabled = true; if (kk === it.a) bb.classList.add('right'); else if (bb === b) bb.classList.add('wrong'); });
            box.querySelector('.prog').outerHTML = prog();
            fb.innerHTML = `${res[i] ? '✓ 正确。' : `✗ 正确答案是「${it.opts.find((o) => o[0] === it.a)[1]}」。`}${it.fb}`;
            const last = i === items.length - 1;
            const nb = h('button', 'btn', last ? '查看结果' : '下一题'); nb.type = 'button'; nb.style.marginTop = '8px'; nb.style.width = '100%';
            nb.onclick = () => (last ? Q.finish() : Q.show(i + 1));
            fb.appendChild(nb);
          };
          opts.appendChild(b);
          return [k, b];
        });
      },
      finish() {
        cur = items.length;
        const n = res.filter(Boolean).length;
        box.innerHTML = `${prog()}<div class="q">完成：答对 <b>${n} / ${items.length}</b> 题。</div><div class="fb">${done ? done(n) : ''}</div>`;
      },
    };
    Q.show(0);
    return Q;
  };

  /* ---------- 灰度图绘制 ---------- */
  const offFor = (img) => {
    if (img._off) return img._off;
    const N = img.N, c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d'), d = g.createImageData(N, N);
    for (let k = 0; k < N * N; k++) { const v = img.px[k]; d.data[k * 4] = d.data[k * 4 + 1] = d.data[k * 4 + 2] = v; d.data[k * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
    img._off = c;
    return c;
  };
  const maskOff = (mask, N, [r, gg, b]) => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d'), d = g.createImageData(N, N);
    for (let k = 0; k < N * N; k++) if (mask[k]) { d.data[k * 4] = r; d.data[k * 4 + 1] = gg; d.data[k * 4 + 2] = b; d.data[k * 4 + 3] = 200; }
    g.putImageData(d, 0, 0);
    return c;
  };
  /* 与标准件相减后的差值图：差别越大越亮 */
  VS.diffImg = (img, gold) => {
    const px = new Float32Array(img.N * img.N);
    for (let k = 0; k < px.length; k++) px[k] = Math.min(255, Math.abs(img.px[k] - gold.px[k]) * 2);
    return { N: img.N, mm: img.mm, px };
  };
  VS.mmPx = (img, x, y) => [(x + VS.GEO.FOV / 2) / img.mm, (VS.GEO.FOV / 2 - y) / img.mm];
  VS.drawImg = (cv, img, o = {}) => {
    const dpr = Math.min(2, devicePixelRatio), W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return null;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const s = Math.floor(Math.min(W, H)), ox = Math.floor((W - s) / 2), oy = Math.floor((H - s) / 2), k = s / img.N;
    g.imageSmoothingEnabled = false;
    g.drawImage(offFor(img), ox, oy, s, s);
    if (o.mask) g.drawImage(maskOff(o.mask, img.N, o.maskColor || [255, 70, 60]), ox, oy, s, s);
    if (o.grid && k >= 5) {
      g.strokeStyle = 'rgba(111,200,224,.22)'; g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i <= img.N; i++) { const p = Math.round(ox + i * k) + .5; g.moveTo(p, oy); g.lineTo(p, oy + s); const q = Math.round(oy + i * k) + .5; g.moveTo(ox, q); g.lineTo(ox + s, q); }
      g.stroke();
    }
    g.font = '10.5px -apple-system, "PingFang SC", sans-serif';
    (o.boxes || []).forEach((b) => {
      const x = ox + b.box[0] * k - 3, y = oy + b.box[1] * k - 3, w = (b.box[2] - b.box[0] + 1) * k + 6, hh = (b.box[3] - b.box[1] + 1) * k + 6;
      g.strokeStyle = b.col || '#ffc95c'; g.lineWidth = 1.5; g.strokeRect(x, y, w, hh);
      if (b.label) { g.fillStyle = 'rgba(0,0,0,.7)'; const tw = g.measureText(b.label).width; g.fillRect(x, y - 15, tw + 8, 14); g.fillStyle = b.col || '#ffc95c'; g.fillText(b.label, x + 4, y - 4); }
    });
    (o.marks || []).forEach((m) => {
      const [px, py] = VS.mmPx(img, m.x, m.y);
      const x = ox + px * k, y = oy + py * k;
      g.strokeStyle = m.col || '#6fc8e0'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(x, y, (m.r || 2) / img.mm * k, 0, Math.PI * 2); g.stroke();
      if (m.text) { const tw = g.measureText(m.text).width; const tx = Math.min(ox + s - tw - 8, x + 8); g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(tx - 3, y - 20, tw + 6, 14); g.fillStyle = m.col || '#6fc8e0'; g.fillText(m.text, tx, y - 9); }
    });
    if (o.sel) {
      const [i, j, n] = o.sel;
      g.strokeStyle = '#6fc8e0'; g.lineWidth = 1.5;
      g.strokeRect(ox + i * k, oy + j * k, n * k, n * k);
    }
    if (o.bar !== false) {
      const L = 5 / img.mm * k, x0 = ox + 8, y0 = oy + s - 9;
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + L, y0); g.moveTo(x0, y0 - 4); g.lineTo(x0, y0 + 2); g.moveTo(x0 + L, y0 - 4); g.lineTo(x0 + L, y0 + 2); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('5 mm', x0 + L + 5, y0 + 3);
    }
    if (o.label) { g.fillStyle = 'rgba(0,0,0,.6)'; const tw = g.measureText(o.label).width; g.fillRect(ox + 6, oy + 6, tw + 10, 17); g.fillStyle = o.labelCol || '#edf1f3'; g.fillText(o.label, ox + 11, oy + 18); }
    return {
      ox, oy, s, k,
      hit(ev) { const r = cv.getBoundingClientRect(); const x = ev.clientX - r.left - ox, y = ev.clientY - r.top - oy; if (x < 0 || y < 0 || x >= s || y >= s) return null; return [Math.floor(x / k), Math.floor(y / k)]; },
    };
  };

  /* ---------- 章节外壳 ---------- */
  const ctx = { S, ui, h };
  ctx.cap = (t) => { $('sceneCap').textContent = t; };
  ctx.counter = (label, n, sub = '', cls = '') => { $('clockLabel').textContent = label; $('clock').querySelector('b').textContent = n; const e = $('clockSub'); e.textContent = sub; e.className = cls; };
  ctx.flow = (...ks) => document.querySelectorAll('.flow-steps b').forEach((b) => b.classList.toggle('on', ks.includes(b.dataset.k)));
  ctx.img = {
    body: imgBody,
    title(t, sub = '') { $('imgTitle').textContent = t; $('imgSub').textContent = sub; },
    legend(items) { $('imgLegend').innerHTML = items.map(([t, c]) => `<span><i style="background:${c}"></i>${t}</span>`).join(''); },
    cell(cap = '', cls = 'sq', parent = imgBody) {
      const el = h('div', 'cell ' + cls);
      const cv = h('canvas');
      const c = h('div', 'cap', cap);
      el.append(cv, c);
      parent.appendChild(el);
      return { el, cv, cap: (t) => { c.innerHTML = t; } };
    },
  };
  const timers = [];
  ctx.after = (ms, fn) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const viewsEl = $('views');
  [['all', '全景'], ['station', '检测工位'], ['part', '零件特写'], ['sort', '分拣']].forEach(([k, n]) => {
    const b = h('button', '', n); b.type = 'button';
    b.onclick = () => { S.fly(S.views[k]); viewsEl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
    viewsEl.appendChild(b);
  });

  const navEl = $('chapters');
  let cur = null, curIdx = -1;
  new ResizeObserver(() => cur && cur.redraw && cur.redraw()).observe(imgBody);
  function open(i) {
    i = Math.max(0, Math.min(chapters.length - 1, i));
    if (cur && cur.dispose) cur.dispose();
    timers.splice(0).forEach(clearTimeout);
    bodyEl.innerHTML = ''; condsEl.innerHTML = ''; quickEl.innerHTML = ''; imgBody.innerHTML = '';
    ctx.img.legend([]); ctx.img.title('相机画面');
    ctx.flow(); ctx.cap('三维视图'); ctx.counter('', '', '');
    S.single(null); S.showReview(false); S.setLight({ mode: 'ring', elev: 20, az: 30 });
    viewsEl.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
    const def = chapters[i];
    curIdx = i;
    navEl.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
    $('chNo').textContent = String(i).padStart(2, '0');
    $('chKicker').textContent = def.kicker || '';
    $('chTitle').textContent = def.title;
    $('chExplain').innerHTML = def.explain;
    $('chExplain').scrollTop = 0;
    $('pageNo').textContent = `${String(i).padStart(2, '0')} / ${String(chapters.length - 1).padStart(2, '0')}`;
    $('prev').disabled = i === 0;
    $('next').disabled = i === chapters.length - 1;
    S.fly(S.views[def.view || 'all'], .9);
    cur = def.build(ctx) || {};
    requestAnimationFrame(() => cur && cur.redraw && cur.redraw());
    if (location.hash !== '#' + i) history.replaceState(null, '', '#' + i);
  }
  VS.boot = () => {
    chapters.forEach((c, i) => {
      const b = h('button', '', `<i>${String(i).padStart(2, '0')}</i>${c.short}`);
      b.type = 'button';
      b.onclick = () => open(i);
      navEl.appendChild(b);
    });
    $('prev').onclick = () => open(curIdx - 1);
    $('next').onclick = () => open(curIdx + 1);
    $('reset').onclick = () => open(curIdx);
    $('fullscreen').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
    addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input')) return;
      if (e.key === 'ArrowRight') open(curIdx + 1);
      else if (e.key === 'ArrowLeft') open(curIdx - 1);
    });
    VS.open = open;
    VS.step = (dt) => { if (cur && cur.update) cur.update(dt); S.tick(dt); };
    VS.cur = () => cur;
    const start = parseInt(location.hash.slice(1), 10);
    open(Number.isFinite(start) ? start : 0);
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      if (cur && cur.update) cur.update(dt);
      S.tick(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };
})();
