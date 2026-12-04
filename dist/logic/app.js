(() => {
  'use strict';
  const LG = window.LG;
  const $ = (id) => document.getElementById(id);
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  LG.h = h;

  const board = LG.Board($('board'));
  const arena = LG.Arena($('arena'));
  const chapters = [];
  LG.chapter = (def) => chapters.push(def);

  const bodyEl = $('panelBody'), condsEl = $('conds'), quickEl = $('quick');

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
    return { el: n, set: (t, c = cls) => { n.innerHTML = t; n.className = 'note ' + c; } };
  };
  ui.bits = (parent, items) => {
    const wrap = h('div', 'bits');
    const cells = {};
    items.forEach(([k, label]) => {
      const c = h('div', 'bitc', `<span>${label}</span><b>0</b>`);
      wrap.appendChild(c);
      cells[k] = c;
    });
    parent.appendChild(wrap);
    return {
      set(k, v) {
        const c = cells[k];
        if (!c) return;
        if (typeof v === 'string') { c.classList.add('txt'); c.lastChild.textContent = v; c.classList.remove('on'); return; }
        c.classList.toggle('on', !!v);
        c.lastChild.textContent = v ? '1' : '0';
      },
    };
  };
  ui.tt = (parent, { cols, outs, rows, act, onPick }) => {
    const t = h('table', 'tt');
    t.innerHTML = `<thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}${outs.map((c, i) => `<th class="${i ? '' : 'o'}">${c}</th>`).join('')}${act ? '<th></th>' : ''}</tr></thead>`;
    const tb = h('tbody');
    const trs = rows.map((r, ri) => {
      const tr = h('tr');
      r.forEach((v, i) => {
        const td = h('td', (i === cols.length ? 'o ' : '') + (v === 1 ? 'v1' : ''), String(v));
        tr.appendChild(td);
      });
      if (act) tr.appendChild(h('td', 'act', act(r)));
      if (onPick) tr.addEventListener('click', () => onPick(r, ri));
      tb.appendChild(tr);
      return tr;
    });
    t.appendChild(tb);
    parent.appendChild(t);
    return { cur(i) { trs.forEach((tr, k) => tr.classList.toggle('cur', k === i)); } };
  };
  ui.log = (parent) => {
    const l = h('div', 'log');
    parent.appendChild(l);
    return {
      add(t, cls = '') { const d = h('div', cls, t); l.appendChild(d); while (l.children.length > 40) l.firstChild.remove(); l.scrollTop = l.scrollHeight; },
      clear() { l.innerHTML = ''; },
    };
  };
  ui.condTitle = (t) => condsEl.appendChild(h('h3', '', t));
  ui.seg = ({ label, options, value, onChange }) => {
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
    condsEl.appendChild(c);
    return { set, btn: (k) => (bs.find((x) => x[0] === k) || [])[1] };
  };
  ui.slider = ({ label, min, max, step = 1, value, fmt = (v) => v, onInput }) => {
    const c = h('div', 'ctl');
    const lab = h('label', '', `<span>${label}</span><em></em>`);
    const r = h('input');
    Object.assign(r, { type: 'range', min, max, step, value });
    const paint = () => { lab.lastChild.textContent = fmt(+r.value); r.style.setProperty('--p', `${(r.value - min) / (max - min) * 100}%`); };
    r.oninput = () => { paint(); onInput(+r.value); };
    paint();
    c.append(lab, r);
    condsEl.appendChild(c);
    return { set(v) { r.value = v; paint(); }, get: () => +r.value };
  };
  ui.btns = (list, parent = condsEl) => {
    const w = h('div', 'btns');
    const out = list.map(([label, fn, cls = '']) => {
      const b = h('button', 'btn ' + cls, label);
      b.type = 'button';
      if (cls.includes('hold')) {
        const down = (e) => { e.preventDefault(); b.classList.add('down'); fn(true); };
        const up = () => { if (!b.classList.contains('down')) return; b.classList.remove('down'); fn(false); };
        b.addEventListener('pointerdown', down);
        b.addEventListener('pointerup', up);
        b.addEventListener('pointerleave', up);
        b.addEventListener('pointercancel', up);
      } else b.onclick = fn;
      w.appendChild(b);
      return b;
    });
    parent.appendChild(w);
    return out;
  };
  ui.quick = (list) => list.map(([label, fn]) => {
    const b = h('button', '', label);
    b.type = 'button';
    b.onclick = () => { quickEl.querySelectorAll('button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); fn(); };
    quickEl.appendChild(b);
    return b;
  });

  const capEl = $('arenaCap'), hudEl = $('arenaHud');
  const ctx = { board, arena, ui, h };
  ctx.cap = (t, cls = '') => { capEl.textContent = t; capEl.className = cls; };
  ctx.hud = (items) => {
    hudEl.innerHTML = '';
    const cells = {};
    items.forEach(([k, label]) => { const d = h('div', '', `<span>${label}</span><b>—</b>`); hudEl.appendChild(d); cells[k] = d.lastChild; });
    return { set(k, v, one) { if (!cells[k]) return; cells[k].textContent = v; cells[k].classList.toggle('one', !!one); } };
  };
  ctx.flow = (...ks) => document.querySelectorAll('.flow-steps b').forEach((b) => b.classList.toggle('on', ks.includes(b.dataset.k)));
  ctx.boardTitle = (t, sub = '') => { $('boardTitle').textContent = t; $('boardSub').textContent = sub; };
  const timers = [];
  ctx.after = (ms, fn) => { const id = setTimeout(fn, ms); timers.push(id); return id; };

  /* ---------- 章节 ---------- */
  const navEl = $('chapters');
  let cur = null, curIdx = -1;
  function open(i) {
    i = Math.max(0, Math.min(chapters.length - 1, i));
    if (cur && cur.dispose) cur.dispose();
    timers.splice(0).forEach(clearTimeout);
    board.clear();
    arena.clear();
    arena.bounds = null;
    bodyEl.innerHTML = ''; condsEl.innerHTML = ''; quickEl.innerHTML = ''; hudEl.innerHTML = '';
    ctx.cap('等待指令'); ctx.flow();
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
    ctx.boardTitle(def.board || '电路板', def.boardSub || '');
    if (def.view) arena.view(def.view);
    cur = def.build(ctx) || {};
    if (location.hash !== '#' + i) history.replaceState(null, '', '#' + i);
  }
  LG.boot = () => {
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
    LG.open = open;
    LG.step = (dt) => { if (cur && cur.update) cur.update(dt, performance.now() / 1000); arena.tick(dt); };
    const start = parseInt(location.hash.slice(1), 10);
    open(Number.isFinite(start) ? start : 0);
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      if (cur && cur.update) cur.update(dt, now / 1000);
      arena.tick(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };
})();
