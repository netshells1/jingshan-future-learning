(() => {
  'use strict';
  const MN = window.MN;
  const $ = (id) => document.getElementById(id);
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  MN.h = h;
  const S = MN.Scene($('scene'), $('tags'));
  const chapters = [];
  MN.chapter = (def) => chapters.push(def);
  const bodyEl = $('panelBody'), condsEl = $('conds'), quickEl = $('quick');
  const mmss = (t) => { t = Math.max(0, Math.floor(t)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  MN.mmss = mmss;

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
      add(t, text, cls = '') { const d = h('div', cls, `<em>${mmss(t)}</em><span>${text}</span>`); l.appendChild(d); while (l.children.length > 60) l.firstChild.remove(); l.scrollTop = l.scrollHeight; },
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
    return { set };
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
    return { set(v) { r.value = v; paint(); }, get: () => +r.value };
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

  /* ---------- 传感器卡片 ---------- */
  ui.cards = (parent, { onPick, hideState = () => false, raw = () => false } = {}) => {
    const wrap = h('div', 'cards');
    const items = MN.SENSORS.map((s) => {
      const c = h('div', 'card ok', `<div class="nm"><i>${s.id}</i>${s.q} · ${s.loc}</div><div class="vl">--<small>${s.unit}</small></div><div class="st"><span class="chip">正常</span><span class="age"></span></div>`);
      c.onclick = () => onPick && onPick(s.id);
      wrap.appendChild(c);
      return { s, c, vl: c.querySelector('.vl'), chip: c.querySelector('.chip'), age: c.querySelector('.age') };
    });
    parent.appendChild(wrap);
    return {
      update(live, sel) {
        items.forEach((it) => {
          const m = live.mon[it.s.id];
          const hide = hideState(it.s.id);
          const st = m.state;
          const v = live.naive || raw(it.s.id) ? m.lastV : m.shown();
          const html = `${MN.fmt(it.s, v)}<small>${it.s.unit}</small>`;
          if (it._h !== html) { it.vl.innerHTML = html; it._h = html; }
          const recovering = st === 'alarm' && m.rc > 0;
          it.c.className = `card ${st}${recovering ? ' recover' : ''}${hide ? ' hide-state' : ''}${it.s.id === sel ? ' sel' : ''}${live.naive && live.lostNow(it.s.id) ? ' naive-wrong' : ''}`;
          it.chip.textContent = recovering ? `恢复中 ${m.rc}/${m.rule.recSec} s` : st === 'pend' ? `越限 ${m.ex}/${m.rule.confirm} s` : MN.STATE_NAME[st];
          const age = m.age(live.sec);
          it.age.textContent = age > 1.5 ? `最后更新 ${Math.round(age)} s 前` : '刚刚更新';
        });
      },
    };
  };

  /* ---------- 实时引擎 ---------- */
  MN.Live = function ({ seed = 1, rule = MN.defaultRule, naive = false, onEvent } = {}) {
    const L = { mine: MN.Mine(seed), t: 0, sec: -1, speed: 1, paused: false, naive, hist: {}, mon: {}, onEvent };
    const mkMon = (s) => MN.Monitor(s, naive ? MN.naiveRule(s) : rule(s), (type, t, v) => L.onEvent && L.onEvent(s, type, t, v));
    MN.SENSORS.forEach((s) => { L.mon[s.id] = mkMon(s); L.hist[s.id] = []; });
    L.lostNow = (id) => L.mine.lostAt(id, L.sec);
    L.setNaive = (n) => { L.naive = n; MN.SENSORS.forEach((s) => { const m = L.mon[s.id]; m.rule = n ? MN.naiveRule(s) : rule(s); }); };
    L.setRule = (id, r) => { Object.assign(L.mon[id].rule, r); };
    L.stepSec = () => {
      L.sec++;
      MN.SENSORS.forEach((s) => {
        const v = L.mine.sample(s.id, L.sec);
        const st = L.mon[s.id].step(L.sec, v);
        const hh = L.hist[s.id];
        hh.push({ t: L.sec, v, st });
        if (hh.length > 400) hh.shift();
      });
    };
    L.update = (dt) => {
      if (!L.paused) L.t += dt * L.speed;
      while (L.sec < Math.floor(L.t)) L.stepSec();
    };
    L.runTo = (t) => { L.t = t; while (L.sec < Math.floor(L.t)) L.stepSec(); };
    L.syncScene = (hideState) => {
      MN.SENSORS.forEach((s) => {
        const m = L.mon[s.id];
        const st = L.naive ? (m.lastV != null && (s.dir > 0 ? m.lastV >= s.th : m.lastV <= s.th) ? 'alarm' : 'ok') : m.state;
        S.setSensor(s.id, hideState && hideState(s.id) ? 'hide' : st, L.lostNow(s.id));
      });
      const v = L.mine.value('V-01', L.t);
      S.env.wind = MN.clamp(v / 1.25, .03, 1.3);
      S.env.fan = 1 - L.mine.fanAt(L.t);
      S.env.gas = MN.clamp((L.mine.value('CH4-01', L.t) - .45) / .8);
      S.env.gasRet = MN.clamp((L.mine.value('CH4-02', L.t) - .55) / .8);
    };
    return L;
  };

  /* ---------- 趋势图 ---------- */
  const trendCv = $('trend');
  const STC = { ok: 'rgba(111,214,143,.0)', pend: 'rgba(255,201,92,.16)', alarm: 'rgba(255,95,87,.2)', lost: 'rgba(154,163,199,.16)' };
  MN.drawTrend = function ({ s, hist, t0, t1, rule, cursor, marks = [], hideState = false, title, sub }) {
    if (title != null) { $('trendTitle').textContent = title; $('trendSub').textContent = sub || ''; }
    const dpr = Math.min(2, devicePixelRatio);
    const W = trendCv.clientWidth, H = trendCv.clientHeight;
    if (!W || !H) return;
    if (trendCv.width !== Math.floor(W * dpr) || trendCv.height !== Math.floor(H * dpr)) { trendCv.width = W * dpr; trendCv.height = H * dpr; }
    const g = trendCv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const pad = { l: 44, r: 10, t: 8, b: 18 };
    const lo = s.lo;
    let hi = s.dir > 0 ? Math.max(s.th * 1.45, s.base * 2) : s.hi * .7;
    hist.forEach((p) => { if (p.t >= t0 - 1 && p.v != null && p.v > hi * .95) hi = p.v / .95; });
    const X = (t) => pad.l + (t - t0) / (t1 - t0) * (W - pad.l - pad.r);
    const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
    g.font = '10px SF Mono, Menlo, monospace';
    g.fillStyle = 'rgba(255,255,255,.35)'; g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; const y = Y(v); g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke(); if (i < 4) g.fillText(v.toFixed(s.dp > 1 ? 1 : s.dp), 4, y + 3); }
    g.fillText(s.unit, 4, pad.t + 2);
    const step = (t1 - t0) > 200 ? 60 : (t1 - t0) > 90 ? 30 : 10;
    for (let t = Math.ceil(t0 / step) * step; t <= t1; t += step) g.fillText(mmss(t), X(t) - 14, H - 4);
    if (!hideState) {
      let a = null, cur = null;
      const flush = (tEnd) => { if (cur && cur !== 'ok') { g.fillStyle = STC[cur]; g.fillRect(X(a), pad.t, X(tEnd) - X(a), H - pad.t - pad.b); } };
      hist.forEach((p) => { if (p.t < t0 - 1) return; if (p.st !== cur) { flush(p.t); cur = p.st; a = p.t; } });
      if (hist.length) flush(hist[hist.length - 1].t + 1);
    }
    const hl = (v, col, dash, label) => { if (v == null) return; const y = Y(v); g.strokeStyle = col; g.setLineDash(dash); g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke(); g.setLineDash([]); g.fillStyle = col; g.fillText(label, W - pad.r - g.measureText(label).width - 2, y - 3); };
    hl(rule.th, 'rgba(255,95,87,.8)', [5, 4], `报警 ${rule.th}`);
    if (rule.rec != null && rule.rec !== rule.th) hl(rule.rec, 'rgba(111,200,224,.75)', [2, 4], `恢复 ${rule.rec}`);
    g.strokeStyle = '#e8eef1'; g.lineWidth = 1.6; g.beginPath();
    let pen = false;
    hist.forEach((p) => {
      if (p.t < t0 || p.t > t1) return;
      if (p.v == null) { pen = false; return; }
      const x = X(p.t), y = Y(Math.max(lo, Math.min(hi, p.v)));
      if (pen) g.lineTo(x, y); else { g.moveTo(x, y); pen = true; }
    });
    g.stroke();
    g.fillStyle = 'rgba(154,163,199,.9)';
    hist.forEach((p) => { if (p.v == null && p.t >= t0 && p.t <= t1) g.fillRect(X(p.t) - 1, H - pad.b - 4, 2, 4); });
    marks.forEach(([t, label, col]) => { g.strokeStyle = col || 'rgba(111,200,224,.8)'; g.beginPath(); g.moveTo(X(t), pad.t); g.lineTo(X(t), H - pad.b); g.stroke(); g.fillStyle = col || 'rgba(111,200,224,.9)'; g.fillText(label, X(t) + 3, pad.t + 10); });
    if (cursor != null) { g.strokeStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(X(cursor), pad.t); g.lineTo(X(cursor), H - pad.b); g.stroke(); }
  };
  MN.legend = (items) => { $('trendLegend').innerHTML = items.map(([t, c]) => `<span><i style="background:${c}"></i>${t}</span>`).join(''); };

  /* ---------- 章节外壳 ---------- */
  const ctx = { S, ui, h };
  ctx.cap = (t) => { $('sceneCap').textContent = t; };
  ctx.clock = (t, sub, paused) => { $('clock').querySelector('b').textContent = mmss(t); const e = $('clockSub'); e.textContent = sub; e.className = paused ? 'paused' : ''; };
  ctx.flow = (...ks) => document.querySelectorAll('.flow-steps b').forEach((b) => b.classList.toggle('on', ks.includes(b.dataset.k)));
  const timers = [];
  ctx.after = (ms, fn) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const viewsEl = $('views');
  [['all', '全景'], ['intake', '进风巷'], ['face', '工作面'], ['ret', '回风巷']].forEach(([k, n]) => {
    const b = h('button', '', n); b.type = 'button';
    b.onclick = () => { S.fly(S.views[k]); viewsEl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
    viewsEl.appendChild(b);
  });
  S.onPick = (id) => cur && cur.pick && cur.pick(id);

  const navEl = $('chapters');
  let cur = null, curIdx = -1, sensorTags = [];
  function open(i) {
    i = Math.max(0, Math.min(chapters.length - 1, i));
    if (cur && cur.dispose) cur.dispose();
    timers.splice(0).forEach(clearTimeout);
    sensorTags.forEach((t) => t.remove()); sensorTags = [];
    bodyEl.innerHTML = ''; condsEl.innerHTML = ''; quickEl.innerHTML = '';
    MN.legend([]);
    ctx.flow(); ctx.cap('剖切视图');
    MN.SENSORS.forEach((s) => S.setSensor(s.id, 'ok', false));
    Object.assign(S.env, { wind: 1, gas: 0, gasRet: 0, fan: 1 });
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
    S.fly(def.view ? S.views[def.view] : S.views.all, .9);
    cur = def.build(ctx) || {};
    if (location.hash !== '#' + i) history.replaceState(null, '', '#' + i);
  }
  /* 传感器的三维标签：编号 · 读数 · 单位 */
  ctx.sensorTags = (live, { hideState = () => false, sel = () => null, raw = () => false } = {}) => {
    sensorTags = MN.SENSORS.map((s) => {
      const t = S.tag(S.sensors[s.id].pos.clone().add(new THREE.Vector3(0, .45, 0)), '', 'ok', () => cur && cur.pick && cur.pick(s.id));
      t.s = s;
      return t;
    });
    return () => sensorTags.forEach((t) => {
      const m = live.mon[t.s.id];
      const v = live.naive || raw(t.s.id) ? m.lastV : m.shown();
      const st = live.naive ? (v != null && (t.s.dir > 0 ? v >= t.s.th : v <= t.s.th) ? 'alarm' : 'ok') : m.state;
      t.set(`<i>${t.s.id}</i><b>${MN.fmt(t.s, v)}</b><small>${t.s.unit}</small>`, `${st}${hideState(t.s.id) ? ' hide-state' : ''}${sel() === t.s.id ? ' sel' : ''}`);
    });
  };
  MN.boot = () => {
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
    MN.open = open;
    MN.step = (dt) => { if (cur && cur.update) cur.update(dt); S.tick(dt); };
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
