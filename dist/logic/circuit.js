(() => {
  'use strict';
  const LG = (window.LG = window.LG || {});
  const NS = 'http://www.w3.org/2000/svg';

  LG.Board = function (svg) {
    const el = (tag, attrs = {}, parent) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    };
    let lw, lp, lt;
    const sigs = new Map();
    const reg = (sig, node) => {
      if (!sig) return;
      if (!sigs.has(sig)) sigs.set(sig, []);
      sigs.get(sig).push(node);
    };
    const B = {};
    B.clear = () => {
      svg.innerHTML = '';
      sigs.clear();
      lw = el('g', {}, svg); lp = el('g', {}, svg); lt = el('g', {}, svg);
    };
    B.clear();

    const pathD = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
    /* 正交走线：a → (mx, a.y) → (mx, b.y) → b */
    B.route = (a, b, mx = (a[0] + b[0]) / 2) => (a[1] === b[1] ? [a, b] : [a, [mx, a[1]], [mx, b[1]], b]);
    B.wire = (sig, pts, { dots = [] } = {}) => {
      const g = el('g', { class: 'w' }, lw);
      const d = pathD(pts);
      el('path', { class: 'base', d }, g);
      el('path', { class: 'flow', d }, g);
      dots.forEach(([x, y]) => el('circle', { class: 'dot', cx: x, cy: y, r: 4.5 }, g));
      reg(sig, g);
      return g;
    };
    B.text = (x, y, str, cls = '', anchor = 'start') => {
      const t = el('text', { x, y, class: cls, 'text-anchor': anchor }, lt);
      t.textContent = str;
      return t;
    };

    const GATE_NAME = { and: ['与', 'AND'], or: ['或', 'OR'], not: ['非', 'NOT'], nor: ['或非', 'NOR'], nand: ['与非', 'NAND'] };
    B.gate = (type, x, y, { sig, n = 2, w = 66, h = 50, label } = {}) => {
      const g = el('g', { class: 'g' }, lp);
      const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2;
      const bubble = type === 'not' || type === 'nor' || type === 'nand';
      const xe = bubble ? x1 - 11 : x1;
      let d, inX = x0;
      if (type === 'and' || type === 'nand') {
        const xs = xe - h / 2;
        d = `M${x0} ${y0} H${xs} A${h / 2} ${h / 2} 0 0 1 ${xs} ${y1} H${x0} Z`;
      } else if (type === 'or' || type === 'nor') {
        d = `M${x0} ${y0} Q${x0 + w * .22} ${y} ${x0} ${y1} Q${x0 + w * .55} ${y1} ${xe} ${y} Q${x0 + w * .55} ${y0} ${x0} ${y0} Z`;
        inX = x0 + 8;
      } else {
        d = `M${x0 + 4} ${y0 + 3} L${xe} ${y} L${x0 + 4} ${y1 - 3} Z`;
        n = 1;
        inX = x0 + 4;
      }
      el('path', { class: 'body', d }, g);
      if (bubble) el('circle', { class: 'bub', cx: x1 - 5.5, cy: y, r: 5.5 }, g);
      const [cn, en] = GATE_NAME[type];
      const tx = type === 'not' ? x0 + (xe - x0) * .38 : (x0 + xe) / 2 - (type.startsWith('o') || type === 'nor' ? -3 : 4);
      const t = el('text', { class: 'gname', x: tx, y }, g); t.textContent = label || cn;
      const s = el('text', { class: 'gsub', x: (x0 + x1) / 2, y: y0 - 7 }, g); s.textContent = en;
      reg(sig, g);
      const ins = [];
      for (let i = 0; i < n; i++) ins.push([inX, n === 1 ? y : y0 + h * (i + 1) / (n + 1)]);
      return { in: ins, out: [x1, y], g };
    };

    /* 拨动开关：x,y 为左上角 */
    B.sw = (sig, x, y, label, onClick, { lock = false, sub } = {}) => {
      const g = el('g', { class: 'sw' + (lock ? ' lock' : ''), transform: `translate(${x} ${y})`, role: 'button', tabindex: lock ? -1 : 0, 'aria-label': label }, lp);
      el('rect', { class: 'plate', x: 0, y: 0, width: 86, height: 34, rx: 6 }, g);
      el('rect', { class: 'track', x: 10, y: 9, width: 34, height: 16, rx: 8 }, g);
      el('circle', { class: 'knob', cx: 18, cy: 17, r: 6 }, g);
      const b = el('text', { class: 'bit', x: 66, y: 22 }, g); b.textContent = '0';
      const t = el('text', { x: 0, y: -8, class: 't-small' }, g); t.textContent = label;
      if (sub) { const s = el('text', { x: 0, y: 50, class: 't-mute' }, g); s.textContent = sub; }
      if (onClick && !lock) {
        g.addEventListener('click', onClick);
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } });
      }
      g._bit = b;
      reg(sig, g);
      return { out: [x + 86, y + 17], g };
    };

    /* 输出：灯 / 电机 / 警报，x,y 为输入端 */
    B.out = (sig, x, y, label, kind = 'led', { sub } = {}) => {
      const g = el('g', { class: 'out' + (kind === 'warn' ? ' warn' : ''), transform: `translate(${x} ${y})` }, lp);
      if (kind === 'motor') {
        el('circle', { class: 'lamp', cx: 22, cy: 0, r: 18 }, g);
        const r = el('g', { class: 'rotor' }, g);
        el('path', { d: 'M22 -12 L22 12 M10 0 L34 0', stroke: '#0d1316', 'stroke-width': 3, 'stroke-linecap': 'round' }, r);
        el('circle', { cx: 22, cy: 0, r: 4, fill: '#0d1316' }, r);
        const t = el('text', { x: 48, y: -2, class: 't-big' }, g); t.textContent = label;
        if (sub) { const s = el('text', { x: 48, y: 15, class: 't-mute' }, g); s.textContent = sub; }
      } else {
        el('circle', { class: 'lamp', cx: 16, cy: 0, r: 13 }, g);
        const b = el('text', { class: 'lbit', x: 16, y: 4.5 }, g); b.textContent = '0';
        g._bit = b;
        const t = el('text', { x: 38, y: -2, class: 't-big' }, g); t.textContent = label;
        if (sub) { const s = el('text', { x: 38, y: 15, class: 't-mute' }, g); s.textContent = sub; }
      }
      reg(sig, g);
      return g;
    };

    B.blk = (sig, x, y, w, h, title, sub) => {
      const g = el('g', { class: 'blk' }, lp);
      el('rect', { x, y, width: w, height: h, rx: 7 }, g);
      const t = el('text', { class: 'bt', x: x + w / 2, y: y + h / 2 + (sub ? -3 : 5) }, g); t.textContent = title;
      if (sub) { const s = el('text', { class: 'bs', x: x + w / 2, y: y + h / 2 + 15 }, g); s.textContent = sub; }
      reg(sig, g);
      g._t = t; g._s = sub ? g.lastChild : null;
      return g;
    };
    B.zone = (sig, x, y, w, h, label) => {
      const g = el('g', { class: 'zone' }, lw);
      el('rect', { x, y, width: w, height: h, rx: 10 }, g);
      const t = el('text', { x: x + 12, y: y + 18 }, g); t.textContent = label;
      reg(sig, g);
      return g;
    };
    /* 闸刀式开关符号：闭合为 1 */
    B.lever = (sig, x, y, len, onClick, { invert = false } = {}) => {
      const g = el('g', {}, lp);
      el('circle', { class: 'pivot', cx: x, cy: y, r: 3.6 }, g);
      el('circle', { class: 'pivot', cx: x + len, cy: y, r: 3.6 }, g);
      const ln = el('line', { class: 'lever', x1: x, y1: y, x2: x + len, y2: y, transform: `rotate(-28 ${x} ${y})` }, g);
      ln._lever = (v) => { const closed = invert ? !v : v; ln.setAttribute('transform', `rotate(${closed ? 0 : -28} ${x} ${y})`); ln.classList.toggle('on', closed); };
      if (onClick) {
        const hb = el('rect', { class: 'hitbox', x: x - 8, y: y - 34, width: len + 16, height: 46 }, g);
        hb.addEventListener('click', onClick);
      }
      reg(sig, ln);
      return { a: [x, y], b: [x + len, y] };
    };
    B.raw = (tag, attrs, layer = 'p') => el(tag, attrs, layer === 'w' ? lw : layer === 't' ? lt : lp);

    B.set = (vals) => {
      sigs.forEach((nodes, sig) => {
        const v = vals[sig];
        if (v === undefined) return;
        nodes.forEach((n) => {
          if (n._lever) { n._lever(v); return; }
          n.classList.toggle('on', !!v);
          if (n._bit) n._bit.textContent = v ? '1' : '0';
        });
      });
    };
    B.cls = (sig, cls, on) => (sigs.get(sig) || []).forEach((n) => n.classList.toggle(cls, !!on));
    return B;
  };
})();
