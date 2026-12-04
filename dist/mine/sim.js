(() => {
  'use strict';
  const MN = (window.MN = window.MN || {});
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  MN.clamp = clamp; MN.smooth = smooth;
  const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  MN.hash = hash;

  /* 阈值参考《煤矿安全规程》中的常用数值，页面里只作教学示例 */
  MN.SENSORS = [
    { id: 'CH4-01', q: '甲烷', loc: '采煤工作面', unit: '%', dp: 2, base: .34, noise: .035, th: 1.0, rec: .8, dir: 1, lo: 0, hi: 2, note: '甲烷浓度 ≥ 1.0% 报警（示例值）' },
    { id: 'CH4-02', q: '甲烷', loc: '回风巷', unit: '%', dp: 2, base: .46, noise: .03, th: 1.0, rec: .8, dir: 1, lo: 0, hi: 2, note: '回风巷甲烷 ≥ 1.0% 报警（示例值）' },
    { id: 'CO-01', q: '一氧化碳', loc: '回风巷', unit: 'ppm', dp: 0, base: 6, noise: 1.3, th: 24, rec: 18, dir: 1, lo: 0, hi: 60, note: '一氧化碳 ≥ 24 ppm 报警（示例值）' },
    { id: 'T-01', q: '温度', loc: '采煤工作面', unit: '°C', dp: 1, base: 23.6, noise: .22, th: 26, rec: 25.4, dir: 1, lo: 18, hi: 32, note: '工作面温度超过 26 °C 报警（示例值）' },
    { id: 'V-01', q: '风速', loc: '采煤工作面', unit: 'm/s', dp: 2, base: 1.25, noise: .06, th: .25, rec: .4, dir: -1, lo: 0, hi: 2.5, note: '工作面风速低于 0.25 m/s 报警（示例值）' },
  ];
  MN.byId = (id) => MN.SENSORS.find((s) => s.id === id);
  MN.fmt = (s, v) => (v == null ? '--' : v.toFixed(s.dp));

  /* ---------- 模拟矿井：确定性的基线噪声 + 可叠加的事件 ---------- */
  MN.Mine = function (seed = 1) {
    const self = { events: [], seed };
    const noise = (s, k, t) => {
      const a = hash(k + seed, 1) * 6, b = hash(k + seed, 2) * 6;
      const slow = Math.sin(t * .045 + a) * .55 + Math.sin(t * .13 + b) * .3;
      const fast = (hash(Math.floor(t), k * 13 + seed) - .5) * .9;
      return (slow + fast) * s.noise;
    };
    const shape = (e, t) => {
      const x = t - e.t0;
      if (x < 0) return 0;
      if (e.type === 'spike') return x < e.dur ? Math.sin(Math.min(1, x / e.dur) * Math.PI) ** .35 : 0;
      const rise = e.rise ?? 8, hold = e.hold ?? 30, fall = e.fall ?? 10;
      if (x < rise) return smooth(0, rise, x);
      if (x < rise + hold) return 1;
      return 1 - smooth(rise + hold, rise + hold + fall, x);
    };
    self.add = (e) => { self.events.push(e); return e; };
    self.clear = () => { self.events.length = 0; };
    self.lostAt = (id, t) => self.events.some((e) => e.type === 'lost' && e.id === id && t >= e.t0 && t < e.t0 + e.dur);
    self.fanAt = (t) => self.events.reduce((a, e) => (e.type === 'fan' ? Math.max(a, shape({ t0: e.t0, rise: 6, hold: e.dur, fall: 10 }, t)) : a), 0);
    self.value = (id, t) => {
      const k = MN.SENSORS.findIndex((s) => s.id === id);
      const s = MN.SENSORS[k];
      let v = s.base + noise(s, k, t);
      for (const e of self.events) {
        if (e.type === 'fan') {
          const lag = { 'V-01': 0, 'CH4-01': 8, 'CH4-02': 20, 'T-01': 12, 'CO-01': 99999 }[id];
          const f = shape({ t0: e.t0 + lag, rise: id === 'V-01' ? 6 : 55, hold: e.dur, fall: id === 'V-01' ? 10 : 40 }, t);
          v += f * { 'V-01': -1.15, 'CH4-01': .95, 'CH4-02': .7, 'T-01': 1.3, 'CO-01': 0 }[id];
        } else if (e.id === id && e.type !== 'lost') {
          let f = shape(e, t) * e.amp;
          if (e.wobble && f) f += Math.sin((t - e.t0) * e.wobble) * e.wobbleAmp * Math.min(1, f / e.amp);
          v += f;
        }
      }
      return clamp(v, s.lo, s.hi);
    };
    /* 每整秒一次采样；失联时没有数据 */
    self.sample = (id, sec) => (self.lostAt(id, sec) ? null : self.value(id, sec));
    return self;
  };

  /* ---------- 规则：越限 → 待确认 → 报警 → 恢复；超时无数据 → 失联 ---------- */
  MN.defaultRule = (s) => ({ th: s.th, confirm: 10, rec: s.rec, recSec: 5, lostSec: 8 });
  MN.naiveRule = (s) => ({ th: s.th, confirm: 0, rec: s.th, recSec: 0, lostSec: 0 });

  MN.Monitor = function (s, rule, emit = () => {}) {
    const m = { s, rule, state: 'ok', ex: 0, rc: 0, lastT: -1e9, lastV: null, overSince: null, prev: 'ok' };
    const over = (v) => (s.dir > 0 ? v >= m.rule.th : v < m.rule.th);
    const under = (v) => (s.dir > 0 ? v < m.rule.rec : v > m.rule.rec);
    m.step = (t, v) => {
      const R = m.rule;
      if (v != null) {
        if (m.state === 'lost') { emit('back', t, v); m.state = m.prev === 'alarm' ? 'alarm' : 'ok'; m.ex = 0; m.rc = 0; }
        m.lastT = t; m.lastV = v;
      }
      if (R.lostSec > 0 && t - m.lastT >= R.lostSec) {
        if (m.state !== 'lost') { m.prev = m.state; m.state = 'lost'; emit('lost', t, null); }
        return m.state;
      }
      if (v == null) return m.state;
      if (m.state === 'alarm') {
        if (under(v)) { m.rc++; if (m.rc >= Math.max(1, R.recSec)) { m.state = 'ok'; m.ex = 0; m.rc = 0; emit('recover', t, v); } }
        else m.rc = 0;
        return m.state;
      }
      if (over(v)) {
        m.ex++;
        if (m.ex === 1) { m.overSince = t; if (R.confirm > 1) { m.state = 'pend'; emit('pend', t, v); } }
        if (m.ex >= Math.max(1, R.confirm)) { m.state = 'alarm'; m.rc = 0; emit('alarm', t, v); }
      } else {
        if (m.state === 'pend') emit('pendEnd', t, v);
        m.state = 'ok'; m.ex = 0;
      }
      return m.state;
    };
    m.shown = () => (m.state === 'lost' ? null : m.lastV);
    m.age = (t) => t - m.lastT;
    return m;
  };
  MN.STATE_NAME = { ok: '正常', pend: '越限待确认', alarm: '持续异常 · 报警', lost: '数据失联' };

  /* ---------- 规则评测：用一段固定的测试信号回放 ---------- */
  MN.TEST = { id: 'CH4-01', len: 320, spikes: [[34, 3, .86], [66, 2, .9], [98, 4, .82]], ev: [128, 6, 46, 30], lost: [272, 26] };
  MN.testMine = () => {
    const M = MN.Mine(7);
    const T = MN.TEST;
    T.spikes.forEach(([t0, dur, amp]) => M.add({ type: 'spike', id: T.id, t0, dur, amp }));
    const [t0, rise, hold, wob] = T.ev;
    M.add({ type: 'rise', id: T.id, t0, rise, hold: hold + wob, fall: 10, amp: .92 });
    M.add({ type: 'rise', id: T.id, t0: t0 + rise + hold - 4, rise: 4, hold: wob, fall: 10, amp: -.26, wobble: .85, wobbleAmp: .11 });
    M.add({ type: 'lost', id: T.id, t0: T.lost[0], dur: T.lost[1] });
    return M;
  };
  MN.evaluate = (rule) => {
    const s = MN.byId(MN.TEST.id), T = MN.TEST;
    const M = MN.testMine();
    const log = [];
    const mon = MN.Monitor(s, rule, (type, t) => log.push({ type, t }));
    const states = [], vals = [];
    for (let t = 0; t <= T.len; t++) { const v = M.sample(s.id, t); vals.push(v); states.push(mon.step(t, v)); }
    const evStart = T.ev[0], evEnd = T.ev[0] + T.ev[1] + T.ev[2] + T.ev[3] + 14;
    const firstOver = vals.findIndex((v, t) => t >= evStart && v != null && v >= rule.th);
    const alarms = log.filter((e) => e.type === 'alarm');
    const falseAlarms = alarms.filter((e) => e.t < evStart).length;
    const evAlarms = alarms.filter((e) => e.t >= evStart && e.t <= evEnd);
    const delay = evAlarms.length && firstOver >= 0 ? evAlarms[0].t - firstOver : null;
    const wobEnd = T.ev[0] + T.ev[1] + T.ev[2] + T.ev[3];
    const early = log.filter((e) => e.type === 'recover' && e.t >= evStart && e.t < wobEnd).length;
    const flaps = Math.max(0, evAlarms.length - 1) + early;
    const lostEv = log.find((e) => e.type === 'lost' && e.t >= T.lost[0]);
    const lostDelay = lostEv ? lostEv.t - T.lost[0] + 1 : null;
    const stuck = states[T.lost[0] - 2] === 'alarm';
    return {
      states, vals, log,
      falseAlarms, delay, flaps, lostDelay, stuck,
      pass: { fa: falseAlarms === 0, delay: delay != null && delay <= 15, flap: flaps === 0, lost: lostDelay != null && lostDelay <= 10, rec: !stuck },
    };
  };
})();
