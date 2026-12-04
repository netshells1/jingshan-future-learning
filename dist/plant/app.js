(() => {
  'use strict';
  const PL = window.PL;
  const $ = (id) => document.getElementById(id);
  const clamp = PL.clamp;
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  PL.h = h;

  /* ---------- 渲染 ---------- */
  const canvas = $('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.physicallyCorrectLights = false;
  PL.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

  const scene = new THREE.Scene();
  const DAY_BG = new THREE.Color(0x3a332b), NIGHT_BG = new THREE.Color(0x050607);
  scene.background = DAY_BG.clone();
  scene.fog = new THREE.Fog(0x3a332b, 520, 1300);
  const camera = new THREE.PerspectiveCamera(36, 1, 1, 3000);
  const lights = PL.buildLights(scene, renderer);
  const house = PL.buildGreenhouse(scene);

  function setMood(mood) {
    const night = mood === 'night';
    const dim = mood === 'dim';
    lights.sun.intensity = night ? 0 : dim ? .5 : 2.1;
    lights.hemi.intensity = night ? .05 : dim ? .22 : .62;
    lights.fill.intensity = night ? .03 : dim ? .12 : .35;
    scene.environment = night ? lights.envNight : lights.envDay;
    scene.background.copy(night ? NIGHT_BG : DAY_BG);
    scene.fog.color.copy(night ? NIGHT_BG : DAY_BG);
    renderer.toneMappingExposure = night ? 1.25 : 1.05;
  }
  PL.setMood = setMood;
  PL.lights = lights;

  function resize() {
    const w = innerWidth, hh = innerHeight;
    renderer.setSize(w, hh, false);
    camera.aspect = w / hh;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  /* ---------- 视角 ---------- */
  const view = { target: new THREE.Vector3(0, 40, 0), r: 140, theta: 0, phi: 1.35, minR: 10, maxR: 420, minPhi: .35, maxPhi: 1.62, shift: 0 };
  let fly = null;
  function applyView() {
    const { target, theta, phi } = view;
    const r = view.r * Math.max(1, Math.min(1.5, 1.75 / camera.aspect));
    camera.position.set(target.x + r * Math.sin(phi) * Math.sin(theta), target.y + r * Math.cos(phi), target.z + r * Math.sin(phi) * Math.cos(theta));
    camera.lookAt(target);
    if (view.shift) {
      camera.updateMatrixWorld();
      camera.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), view.shift * r);
      camera.lookAt(target.clone().addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), view.shift * r));
    }
  }
  function flyTo(v, dur = 1.1) {
    fly = { from: { target: view.target.clone(), r: view.r, theta: view.theta, phi: view.phi }, to: v, t: 0, dur };
  }
  PL.flyTo = flyTo;
  PL.setView = (v) => {
    fly = null;
    if (v.target) view.target.copy(v.target);
    ['r', 'theta', 'phi', 'minR', 'maxR', 'minPhi', 'maxPhi'].forEach((k) => { if (v[k] != null) view[k] = v[k]; });
    applyView();
  };
  PL.view = view;
  PL.camera = camera;

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, theta: view.theta, phi: view.phi, target: view.target.clone(), pan: e.button === 2 || e.shiftKey, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
    fly = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
    if (drag.pan) {
      camera.updateMatrixWorld();
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      const k = view.r / innerHeight * 1.1;
      view.target.copy(drag.target).addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    } else {
      view.theta = drag.theta - dx * .005;
      view.phi = clamp(drag.phi - dy * .004, view.minPhi, view.maxPhi);
    }
  });
  const endDrag = (e) => {
    if (!drag) return;
    const clickLike = drag.moved < 5;
    drag = null;
    canvas.classList.remove('dragging');
    if (clickLike && cur && cur.inst.onClick) cur.inst.onClick(e);
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('dragging'); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    fly = null;
    view.r = clamp(view.r * Math.exp(e.deltaY * .0011), view.minR, view.maxR);
  }, { passive: false });

  /* ---------- 标注 ---------- */
  const labelsEl = $('labels');
  let labels = [];
  const tmpV = new THREE.Vector3();
  function addLabel(text, get, { side = 'right', hi = false } = {}) {
    const el = h('div', 'lab' + (side === 'left' ? ' left' : '') + (hi ? ' hi' : ''));
    el.innerHTML = `<i></i><span>${text}</span>`;
    labelsEl.appendChild(el);
    const L = { el, get, text, set(t) { el.querySelector('span').textContent = t; }, hi(on) { el.classList.toggle('hi', on); } };
    labels.push(L);
    return L;
  }
  function clearLabels() { labels.forEach((l) => l.el.remove()); labels = []; }
  function updateLabels() {
    const w = innerWidth, hh = innerHeight;
    for (const L of labels) {
      const p = L.get();
      if (!p) { L.el.classList.add('hidden'); continue; }
      tmpV.copy(p).project(camera);
      if (tmpV.z > 1 || tmpV.z < -1) { L.el.classList.add('hidden'); continue; }
      L.el.classList.remove('hidden');
      const x = (tmpV.x * .5 + .5) * w, y = (-tmpV.y * .5 + .5) * hh;
      L.el.style.transform = `translate(${x - 2.5}px, ${y - 8}px)` + (L.el.classList.contains('left') ? ' translateX(calc(-100% + 5px))' : '');
    }
  }
  $('labelToggle').addEventListener('click', (e) => {
    const on = document.body.classList.toggle('no-labels');
    e.currentTarget.classList.toggle('on', !on);
    e.currentTarget.setAttribute('aria-pressed', String(!on));
  });

  /* ---------- 面板组件 ---------- */
  const statsEl = $('stats'), bodyEl = $('panelBody'), condsEl = $('conds'), quickEl = $('quick');
  const ui = {
    stats(list) {
      statsEl.innerHTML = '';
      const map = {};
      list.forEach(([key, label, unit = '']) => {
        const d = h('div', 'stat', `<span>${label}</span><b>–<small>${unit}</small></b>`);
        statsEl.appendChild(d);
        map[key] = { el: d, b: d.querySelector('b'), unit };
      });
      ui._stats = map;
    },
    set(key, val, cls) {
      const s = ui._stats && ui._stats[key];
      if (!s) return;
      const html = `${val}<small>${s.unit}</small>`;
      if (s.last !== html) { s.b.innerHTML = html; s.last = html; }
      s.el.classList.toggle('warn', cls === 'warn');
      s.el.classList.toggle('good', cls === 'good');
    },
    sec(title, right = '') {
      const s = h('div', 'sec');
      s.innerHTML = title ? `<h3><span>${title}</span><em>${right}</em></h3>` : '';
      bodyEl.appendChild(s);
      s.title = (t, r) => { const hh = s.querySelector('h3'); if (hh) hh.innerHTML = `<span>${t}</span><em>${r ?? ''}</em>`; };
      return s;
    },
    chart(sec, cls = '') {
      const c = h('canvas', 'chart ' + cls);
      sec.appendChild(c);
      return c;
    },
    micro(sec, draw, cap = '') {
      const w = h('div', 'micro');
      const c = h('canvas');
      const f = h('em', '', cap);
      w.append(c, f);
      sec.appendChild(w);
      let last = '';
      return (key, ...args) => {
        const dpr = Math.min(2, devicePixelRatio);
        const W = c.clientWidth, H = c.clientHeight;
        if (!W) return;
        const k = `${key}|${W}`;
        if (k === last) return;
        last = k;
        if (c.width !== W * dpr) { c.width = W * dpr; c.height = H * dpr; }
        const g = c.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, W, H);
        const t = draw(g, W, H, ...args);
        if (typeof t === 'string') f.innerHTML = t;
      };
    },
    steps(sec, items) {
      const s = h('div', 'flow', items.map((t, i) => `<span><b>${i + 1}</b>${t}</span>`).join(''));
      sec.appendChild(s);
      const els = [...s.children];
      return (k) => els.forEach((e, i) => { e.classList.toggle('done', i < k); e.classList.toggle('on', i === k); });
    },
    note(sec, text, warn) {
      const n = h('div', 'note' + (warn ? ' warn' : ''), text);
      sec.appendChild(n);
      n.set = (t, w) => { if (n._t !== t) { n.innerHTML = t; n._t = t; } n.classList.toggle('warn', !!w); };
      return n;
    },
    bars(sec, rows) {
      const b = h('div', 'bars');
      const items = rows.map(([label, color]) => {
        const r = h('div', 'bar', `<span>${label}</span><div><i style="width:0;background:${color || ''}"></i></div><em>0</em>`);
        b.appendChild(r);
        return { i: r.querySelector('i'), em: r.querySelector('em') };
      });
      sec.appendChild(b);
      return (vals) => vals.forEach(([f, txt], k) => { items[k].i.style.width = `${clamp(f) * 100}%`; items[k].em.textContent = txt; });
    },
    legend(sec, items) {
      const l = h('div', 'legend', items.map(([t, c, dash]) => `<span><i style="background:${dash ? `repeating-linear-gradient(90deg,${c} 0 4px,transparent 4px 7px)` : c}"></i>${t}</span>`).join(''));
      sec.appendChild(l);
      return l;
    },
    list(sec, items, onPick) {
      const l = h('div', 'list');
      const btns = items.map(([key, label, sub]) => {
        const b = h('button', '', `<span>${label}</span><em>${sub || ''}</em>`);
        b.type = 'button';
        b.onclick = () => onPick(key);
        l.appendChild(b);
        return [key, b];
      });
      sec.appendChild(l);
      return (key) => btns.forEach(([k, b]) => b.classList.toggle('on', k === key));
    },
    condTitle(t) { condsEl.appendChild(h('h3', '', t)); },
    slider({ label, min, max, step = 1, value, unit = '', fmt, onInput }) {
      const c = h('div', 'ctl');
      const lab = h('label', '', `<span>${label}</span><em></em>`);
      const inp = h('input');
      Object.assign(inp, { type: 'range', min, max, step, value });
      const em = lab.querySelector('em');
      const show = () => {
        const v = +inp.value;
        em.textContent = (fmt ? fmt(v) : v) + (unit ? ` ${unit}` : '');
        inp.style.setProperty('--p', `${(v - min) / (max - min) * 100}%`);
      };
      inp.addEventListener('input', () => { show(); onInput && onInput(+inp.value); });
      show();
      c.append(lab, inp);
      condsEl.appendChild(c);
      return { el: inp, set(v) { inp.value = v; show(); }, get: () => +inp.value, disable(d) { inp.disabled = d; c.style.opacity = d ? .4 : 1; } };
    },
    seg({ label, options, value, onChange, target }) {
      const c = h('div', 'ctl');
      if (label) c.appendChild(h('label', '', `<span>${label}</span>`));
      const s = h('div', 'seg');
      const btns = options.map(([key, text]) => {
        const b = h('button', '', text);
        b.type = 'button';
        b.onclick = () => { set(key); onChange && onChange(key); };
        s.appendChild(b);
        return [key, b];
      });
      const set = (k) => btns.forEach(([kk, b]) => b.classList.toggle('on', kk === k));
      set(value);
      c.appendChild(s);
      (target || condsEl).appendChild(c);
      return { set, btn: (k) => btns.find(([kk]) => kk === k)[1] };
    },
    quick(items) {
      quickEl.innerHTML = '';
      const btns = items.map(([key, text, fn]) => {
        const b = h('button', '', text);
        b.type = 'button';
        b.onclick = () => fn(key);
        quickEl.appendChild(b);
        return [key, b];
      });
      return { set: (k) => btns.forEach(([kk, b]) => b.classList.toggle('on', kk === k)), btn: (k) => (btns.find(([kk]) => kk === k) || [])[1], all: btns };
    },
  };
  PL.ui = ui;

  /* ---------- 曲线 ---------- */
  PL.drawChart = function (cv, o) {
    const dpr = Math.min(2, devicePixelRatio);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W) return;
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const pad = { l: 6, r: 8, t: 14, b: 16 };
    const [x0, x1] = o.xr, [y0, y1] = o.yr;
    const X = (x) => pad.l + (x - x0) / (x1 - x0) * (W - pad.l - pad.r);
    const Y = (y) => H - pad.b - (y - y0) / (y1 - y0) * (H - pad.t - pad.b);
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const y = pad.t + i / 4 * (H - pad.t - pad.b); g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke(); }
    if (y0 < 0 && y1 > 0) { g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(pad.l, Y(0)); g.lineTo(W - pad.r, Y(0)); g.stroke(); }
    g.font = '9.5px Menlo, monospace'; g.fillStyle = 'rgba(255,255,255,.38)';
    if (o.ylabel) g.fillText(o.ylabel, pad.l, 10);
    if (o.xlabels) o.xlabels.forEach(([x, t]) => g.fillText(t, Math.min(W - 30, Math.max(0, X(x) - 8)), H - 4));
    (o.vmarks || []).forEach(({ x, label, color }) => {
      g.strokeStyle = color || 'rgba(255,255,255,.25)'; g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(X(x), pad.t); g.lineTo(X(x), H - pad.b); g.stroke(); g.setLineDash([]);
      if (label) { g.fillStyle = color || 'rgba(255,255,255,.5)'; g.fillText(label, X(x) + 3, pad.t + 9); }
    });
    (o.series || []).forEach((s) => {
      if (!s.data.length) return;
      g.strokeStyle = s.color; g.lineWidth = s.width || 1.5;
      g.setLineDash(s.dash ? [4, 3] : []);
      g.beginPath();
      s.data.forEach(([x, y], i) => { const px = X(x), py = Y(clamp(y, y0, y1)); i ? g.lineTo(px, py) : g.moveTo(px, py); });
      g.stroke();
      g.setLineDash([]);
      if (s.fill) {
        g.lineTo(X(s.data[s.data.length - 1][0]), Y(Math.max(y0, 0))); g.lineTo(X(s.data[0][0]), Y(Math.max(y0, 0))); g.closePath();
        g.fillStyle = s.fill; g.fill();
      }
    });
    if (o.cursor != null) { g.strokeStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(X(o.cursor), pad.t); g.lineTo(X(o.cursor), H - pad.b); g.stroke(); }
    (o.points || []).forEach(({ x, y, color }) => {
      g.fillStyle = color || '#fff';
      g.beginPath(); g.arc(X(x), Y(clamp(y, y0, y1)), 3.5, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke();
    });
    if (o.yticks) o.yticks.forEach((v) => { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillText(String(v), W - pad.r - 22, Y(v) - 2); });
  };

  /* ---------- 时间轴 ---------- */
  const timebar = $('timebar'), range = $('timeRange'), marksEl = $('marks'), speedsEl = $('speeds'), playBtn = $('play');
  const time = { t: 0, max: 1, playing: false, speed: 1, unit: 'd', loop: false };
  PL.time = time;
  function setupTime(cfg) {
    marksEl.innerHTML = ''; speedsEl.innerHTML = '';
    if (!cfg) { timebar.classList.add('off'); time.playing = false; return; }
    timebar.classList.remove('off');
    Object.assign(time, { t: cfg.start || 0, min: cfg.min || 0, max: cfg.max, unit: cfg.unit || 'd', playing: cfg.autoplay !== false, loop: !!cfg.loop });
    (cfg.marks || []).forEach(([t, label, ev]) => {
      const s = h('span', ev ? 'ev' : '', label);
      s.style.left = `${(t - time.min) / (time.max - time.min) * 100}%`;
      marksEl.appendChild(s);
    });
    const sp = cfg.speeds || [['1 天/秒', 1]];
    const idx = cfg.speedIndex ?? 0;
    sp.forEach(([label, v], i) => {
      const b = h('button', i === idx ? 'on' : '', label);
      b.type = 'button';
      b.onclick = () => { time.speed = v; speedsEl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
      speedsEl.appendChild(b);
    });
    time.speed = sp[idx][1];
    syncTime();
  }
  function syncTime() {
    const f = (time.t - time.min) / (time.max - time.min);
    range.value = Math.round(f * 1000);
    range.style.setProperty('--p', `${f * 100}%`);
    playBtn.textContent = time.playing ? '❚❚' : '▶';
  }
  PL.setupTime = setupTime;
  PL.setTime = (t, play) => { time.t = clamp(t, time.min, time.max); if (play != null) time.playing = play; syncTime(); };
  range.addEventListener('input', () => { time.t = time.min + range.value / 1000 * (time.max - time.min); time.playing = false; syncTime(); });
  playBtn.addEventListener('click', () => {
    if (!time.playing && time.t >= time.max - 1e-6) time.t = time.min;
    time.playing = !time.playing; syncTime();
  });

  /* ---------- 章节 ---------- */
  const chapters = [];
  PL.chapter = (def) => chapters.push(def);
  let cur = null;
  const navEl = $('chapters');
  function toast(msg, ms = 3200) {
    const t = $('toast');
    t.innerHTML = msg; t.hidden = false;
    clearTimeout(toast._h);
    toast._h = setTimeout(() => { t.hidden = true; }, ms);
  }
  PL.toast = toast;

  function enter(i) {
    i = clamp(i, 0, chapters.length - 1);
    if (cur) {
      cur.inst.dispose && cur.inst.dispose();
      scene.remove(cur.group);
      PL.disposeTree(cur.group);
    }
    clearLabels();
    statsEl.innerHTML = ''; bodyEl.innerHTML = ''; condsEl.innerHTML = ''; quickEl.innerHTML = '';
    $('toast').hidden = true;
    const def = chapters[i];
    navEl.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
    $('chNo').textContent = String(i).padStart(2, '0');
    $('chKicker').textContent = def.kicker || '';
    $('chTitle').textContent = def.title;
    $('chExplain').innerHTML = def.explain;
    $('pageNo').textContent = `${String(i).padStart(2, '0')} / ${String(chapters.length - 1).padStart(2, '0')}`;
    $('prev').disabled = i === 0;
    $('next').disabled = i === chapters.length - 1;
    setMood(def.mood || 'day');
    house.visible = def.house !== false;
    const group = new THREE.Group();
    scene.add(group);
    setupTime(def.time);
    const ctx = { group, scene, ui, label: addLabel, clearLabels, toast, time, camera, renderer, def };
    const inst = def.build(ctx) || {};
    cur = { i, def, group, inst };
    if (def.view) PL.setView(def.view);
    if (location.hash !== `#${i}`) history.replaceState(null, '', `#${i}`);
    lights.sun.target.position.copy(view.target);
    tick.last = -1;
  }
  PL.enter = enter;
  PL.current = () => cur;

  function buildNav() {
    chapters.forEach((c, i) => {
      const b = h('button', '', `<i>${String(i).padStart(2, '0')}</i>${c.short || c.title}`);
      b.type = 'button';
      b.onclick = () => enter(i);
      navEl.appendChild(b);
    });
  }

  $('prev').onclick = () => cur && enter(cur.i - 1);
  $('next').onclick = () => cur && enter(cur.i + 1);
  $('reset').onclick = () => cur && enter(cur.i);
  $('explainToggle').onclick = (e) => {
    const closed = $('explain').classList.toggle('closed');
    e.currentTarget.setAttribute('aria-expanded', String(!closed));
  };
  $('panelFold').onclick = () => document.body.classList.toggle('panel-folded');
  $('fullscreen').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); };
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === ']') document.body.classList.toggle('panel-folded');
    else if (e.key === 'ArrowRight' && cur) enter(cur.i + 1);
    else if (e.key === 'ArrowLeft' && cur) enter(cur.i - 1);
    else if (e.key === ' ' && !timebar.classList.contains('off')) { e.preventDefault(); playBtn.click(); }
  });

  /* ---------- 循环 ---------- */
  const clock = new THREE.Clock();
  const clockMain = $('clockMain'), clockSub = $('clockSub'), clockNote = $('clockNote');
  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(.05, clock.getDelta());
    if (fly) {
      fly.t += dt / fly.dur;
      const k = ease(clamp(fly.t));
      const { from, to } = fly;
      if (to.target) view.target.lerpVectors(from.target, to.target, k);
      if (to.r != null) view.r = from.r + (to.r - from.r) * k;
      if (to.theta != null) view.theta = from.theta + (to.theta - from.theta) * k;
      if (to.phi != null) view.phi = from.phi + (to.phi - from.phi) * k;
      if (fly.t >= 1) fly = null;
    }
    applyView();
    if (cur) {
      if (time.playing && !timebar.classList.contains('off')) {
        time.t += dt * time.speed;
        if (time.t >= time.max) {
          if (time.loop) time.t = time.min;
          else { time.t = time.max; time.playing = false; }
        }
        syncTime();
      }
      if (cur.inst.update) cur.inst.update(time.t, dt);
      if (cur.inst.clock) {
        const c = cur.inst.clock(time.t);
        if (clockMain.textContent !== c.main) clockMain.textContent = c.main;
        clockSub.textContent = c.sub || ''; clockNote.textContent = c.note || '';
        $('clock').hidden = false;
      } else $('clock').hidden = true;
    }
    lights.sun.target.position.lerp(view.target, .05);
    lights.sun.position.set(view.target.x + 140, view.target.y + 230, view.target.z + 160);
    renderer.render(scene, camera);
    updateLabels();
  }

  PL.start = () => {
    buildNav();
    const i = parseInt(location.hash.slice(1), 10);
    enter(Number.isFinite(i) ? i : 0);
    tick();
  };
  addEventListener('hashchange', () => {
    const i = parseInt(location.hash.slice(1), 10);
    if (Number.isFinite(i) && cur && i !== cur.i) enter(i);
  });

  PL.fmtDay = (d) => `第 ${Math.max(0, Math.floor(d))} 天`;
  PL.fmtHour = (hrs) => {
    const H = Math.floor(hrs), m = Math.floor((hrs - H) * 60);
    return `${String(H % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };
  PL.throttle = (fn, gap) => {
    let last = -1e9, timer = 0, pend = null;
    const run = () => { timer = 0; last = performance.now(); const a = pend; pend = null; fn(...a); };
    return (...a) => {
      pend = a;
      if (timer) return;
      const wait = gap - (performance.now() - last);
      if (wait <= 0) run(); else timer = setTimeout(run, wait);
    };
  };
})();
