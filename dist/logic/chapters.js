(() => {
  'use strict';
  const LG = window.LG;
  const b01 = (v) => (v ? 1 : 0);

  /* ==================== 00 一次决定 ==================== */
  LG.chapter({
    short: '一次决定', title: '瓦力的一次决定', kicker: '感知 · 判断 · 执行',
    board: '总览电路', boardSub: '传感器 → 比较 → 逻辑门 → 电机',
    view: { tx: 0, ty: 10, tz: -30, dist: 340, yaw: 1.2, pitch: .42 },
    explain: `<p>瓦力正朝一个纸箱开过去。它并不能像人一样“看见”箱子，只有车头的<b>测距传感器</b>在不停报告：离前面的东西还有多少厘米。</p>
      <p>这个数字先被变成一个最简单的回答：<span class="key">太近了吗？</span>是，记作 <span class="one">1</span>；不是，记作 <span class="one">0</span>。接着电路做判断：<b>启动开关是 1，而且“太近”是 0</b>，电机才通电。</p>
      <p>感知 → 判断 → 执行，就是机器人每一次“做决定”的全过程。后面几章把中间的“判断”拆开，从一个开关一直讲到 CPU。</p>
      <p>试试：拖动右侧的刹车距离，把箱子挪开，或者点电路板上的启动开关。</p>`,
    build(ctx) {
      const { board: B, arena: A, ui } = ctx;
      const st = { run: true, thr: 30, box: true, phase: 'drive', wait: 0 };
      B.zone('zs', 16, 34, 300, 380, '感知');
      B.zone('zj', 334, 34, 330, 380, '判断');
      B.zone('za', 682, 34, 300, 380, '执行');
      const sense = B.blk('raw', 40, 150, 124, 64, '测距传感器', '— cm');
      const cmp = B.blk('near', 196, 150, 104, 64, '比较器', '< 30 cm ?');
      B.wire('raw', [[164, 182], [196, 182]]);
      B.wire('near', [[300, 182], [391, 182]]);
      B.wire('near', [[312, 182], [312, 84], [740, 84]], { dots: [[312, 182]] });
      const n = B.gate('not', 424, 182, { sig: 'nnear' });
      const sw = B.sw('run', 352, 300, '启动开关', () => { st.run = !st.run; if (st.run && st.phase === 'stopped') st.wait = 0; });
      const g = B.gate('and', 566, 250, { sig: 'go' });
      B.wire('nnear', B.route(n.out, g.in[0], 500));
      B.wire('run', B.route(sw.out, g.in[1], 516));
      B.wire('go', [g.out, [640, 250], [640, 200], [740, 200]], { dots: [[640, 250]] });
      B.wire('go', [[640, 250], [640, 316], [740, 316]]);
      B.out('near', 740, 84, '刹车灯', 'warn', { sub: '太近 = 1 时亮' });
      B.out('go', 740, 200, '左电机', 'motor');
      B.out('go', 740, 316, '右电机', 'motor');
      B.text(566, 312, '启动 且 不太近 → 走', 't-mute', 'middle');
      B.text(424, 230, '把“太近”反过来', 't-mute', 'middle');

      let box = A.box(0, 90, 40, 40, 36);
      A.place(0, -150, 0);
      A.drive(0, 0);
      const hud = ctx.hud([['d', '前方距离'], ['near', '太近'], ['go', '电机']]);
      const s1 = ui.sec('此刻的信号');
      const bits = ui.bits(s1, [['run', '启动'], ['near', '太近'], ['go', '电机通电']]);
      const say = ui.note(ui.sec('瓦力在想'), '');
      ui.condTitle('试一试');
      ui.slider({ label: '刹车距离（比较器的设定值）', min: 15, max: 80, value: 30, fmt: (v) => `${v} cm`, onInput: (v) => { st.thr = v; cmp._s.textContent = `< ${v} cm ?`; } });
      ui.btns([['挪开 / 放回箱子', () => {
        if (st.box) { A.removeBox(box); box = null; } else { box = A.box(0, 90, 40, 40, 36); }
        st.box = !st.box;
      }], ['让瓦力回到起点', () => back()]]);
      const back = () => {
        st.phase = 'return';
        A.moveTo(0, -150, 0, 1.8).then(() => { st.phase = 'drive'; A.drive(0, 0); });
      };
      let lastKey = '';
      return {
        update(dt) {
          const d = A.sense('F');
          const near = d < st.thr;
          const go = st.run && !near && st.phase !== 'return';
          if (st.phase !== 'return') {
            A.drive(go ? 1 : 0, go ? 1 : 0);
            if (!go && near && st.run) { st.wait += dt; if (st.wait > 2.6) { st.wait = 0; back(); } } else st.wait = 0;
            if (A.state.z > 190) back();
          }
          A.ray('F', { len: Math.min(d, 260), on: near });
          A.bumper(near);
          A.face(st.phase === 'return' ? 'think' : near ? 'stop' : go ? 'go' : 'idle');
          A.leds(go ? 4 : near ? 1 : 0);
          B.set({ raw: 1, near, nnear: !near, run: st.run, go, zs: 1, zj: 1, za: go || near });
          sense._s.textContent = Number.isFinite(d) ? `${Math.round(d)} cm` : '没有回波';
          hud.set('d', Number.isFinite(d) ? `${Math.round(d)} cm` : '—');
          hud.set('near', b01(near), near);
          hud.set('go', b01(go), go);
          bits.set('run', st.run); bits.set('near', near); bits.set('go', go);
          ctx.flow('sense', 'judge', ...(go || near ? ['act'] : []));
          const key = `${st.run}|${near}|${st.phase}`;
          if (key !== lastKey) {
            lastKey = key;
            if (st.phase === 'return') { say.set('回到起点，准备再试一次。'); ctx.cap('返回起点'); }
            else if (!st.run) { say.set('启动开关是 <b>0</b>。不管前面有没有箱子，与门的输出都是 0，电机不转。', ''); ctx.cap('待命'); }
            else if (near) { say.set(`前方不到 ${st.thr} cm，比较器输出 <b>太近 = 1</b>，非门把它变成 0，与门关闭，电机断电，刹车灯亮。`, 'one'); ctx.cap('太近，停车', 'stop'); }
            else { say.set('前方距离够远，“太近”是 0，经过非门变成 1；启动也是 1，与门输出 1，两个电机转动。', ''); ctx.cap('前进', 'go'); }
          }
        },
      };
    },
  });

  /* ==================== 01 开关与信号 ==================== */
  LG.chapter({
    short: '开关与信号', title: '把世界变成 0 和 1', kicker: '开关 · 传感器 · 比较器',
    board: '开关电路与三种传感器', boardSub: '左：最简单的电路　右：传感器如何输出 0 / 1',
    view: { tx: 0, ty: 14, tz: 40, dist: 270, yaw: .85, pitch: .42 },
    explain: `<p>左边是一个最简单的电路：电池、开关、小灯。开关闭合，电流流过，灯亮，记作 <span class="one">1</span>；开关断开，灯灭，记作 <span class="one">0</span>。点一下开关试试。</p>
      <p>瓦力身上的传感器，最后都要变成这样的 0 和 1。<b>碰撞开关</b>本身就是开关，被撞到就闭合。<b>测距传感器</b>读到的是一个数，比如 87 cm，要经过<span class="key">比较器</span>和设定值比一比，才变成“是不是太近”。<b>语音识别</b>听懂“出发”时输出 1。</p>
      <p>传感器回答的是“多少”，判断电路要的是“是不是”。把“多少”变成“是不是”，是感知这一步最关键的事。</p>`,
    build(ctx) {
      const { board: B, arena: A, ui } = ctx;
      const st = { lamp: false, bump: false, voice: false, dist: 90, thr: 30 };
      B.zone(null, 16, 34, 400, 390, '开关就是 0 和 1');
      B.wire('lamp', [[80, 210], [80, 120], [180, 120]]);
      B.wire('lamp', [[244, 120], [350, 120], [350, 196]]);
      B.wire('lamp', [[350, 260], [350, 360], [80, 360], [80, 250]]);
      B.raw('line', { x1: 60, y1: 216, x2: 100, y2: 216, stroke: '#c3ccd1', 'stroke-width': 3 });
      B.raw('line', { x1: 68, y1: 230, x2: 92, y2: 230, stroke: '#c3ccd1', 'stroke-width': 6 });
      B.raw('line', { x1: 60, y1: 244, x2: 100, y2: 244, stroke: '#c3ccd1', 'stroke-width': 3 });
      B.text(110, 236, '电池', 't-small');
      B.lever('lamp', 180, 120, 64, () => { st.lamp = !st.lamp; });
      B.text(212, 90, '开关（点我）', 't-small', 'middle');
      B.out('lamp', 334, 228, '', 'led');
      B.text(372, 233, '小灯', 't-small');
      const lampTxt = B.text(216, 400, '开关断开 → 没有电流 → 0', 't-small', 'middle');

      B.zone(null, 432, 34, 552, 390, '瓦力的传感器');
      const s1 = B.sw('bump', 460, 92, '碰撞开关（点一下＝撞上）', () => { st.bump = !st.bump; });
      B.wire('bump', [s1.out, [840, s1.out[1]]]);
      B.out('bump', 840, s1.out[1], '撞到');
      const ds = B.blk('dist', 460, 192, 120, 54, '测距传感器', '90 cm');
      const cmp = B.blk('near', 636, 192, 120, 54, '比较器', '< 30 cm ?');
      B.wire('dist', [[580, 219], [636, 219]]);
      B.text(608, 210, '一个数', 't-mute', 'middle');
      B.wire('near', [[756, 219], [840, 219]]);
      B.text(798, 210, '0 或 1', 't-mute', 'middle');
      B.out('near', 840, 219, '太近');
      const s3 = B.sw('voice', 460, 322, '语音识别：听到“出发”', () => { st.voice = !st.voice; });
      B.wire('voice', [s3.out, [840, s3.out[1]]]);
      B.out('voice', 840, s3.out[1], '出发');

      const box = A.box(0, 110, 40, 40, 36);
      A.place(0, 0, 0);
      const hud = ctx.hud([['d', '测距读数'], ['code', '三个信号']]);
      const sec = ui.sec('传感器输出');
      const bits = ui.bits(sec, [['bump', '撞到'], ['near', '太近'], ['voice', '出发'], ['code', '合起来']]);
      const say = ui.note(ui.sec('说明'), '');
      ui.condTitle('试一试');
      ui.slider({ label: '箱子离车头的距离（测距读数）', min: 8, max: 160, value: 90, fmt: (v) => `${v} cm`, onInput: (v) => { st.dist = v; } });
      ui.slider({ label: '比较器的设定值', min: 15, max: 80, value: 30, fmt: (v) => `${v} cm`, onInput: (v) => { st.thr = v; cmp._s.textContent = `< ${v} cm ?`; } });
      return {
        update() {
          box.position.z = 15.6 + st.dist + 20;
          const d = A.sense('F');
          const near = d < st.thr;
          A.ray('F', { len: Math.min(d, 260), on: near });
          A.bumper(st.bump);
          A.face(st.bump ? 'alert' : st.voice ? 'happy' : near ? 'stop' : 'idle');
          A.leds([st.bump, near, st.voice, 0]);
          B.set({ lamp: st.lamp, bump: st.bump, near, voice: st.voice, dist: 1 });
          ds._s.textContent = `${Math.round(d)} cm`;
          lampTxt.textContent = st.lamp ? '开关闭合 → 有电流 → 1' : '开关断开 → 没有电流 → 0';
          const code = `${b01(st.bump)}${b01(near)}${b01(st.voice)}`;
          hud.set('d', `${Math.round(d)} cm`);
          hud.set('code', code, code !== '000');
          bits.set('bump', st.bump); bits.set('near', near); bits.set('voice', st.voice); bits.set('code', code);
          say.set(`测距读数是 <b>${Math.round(d)} cm</b>，比较器问“小于 ${st.thr} cm 吗？”，回答 <b>${near ? '是 → 1' : '不是 → 0'}</b>。三个传感器合起来，瓦力此刻“感觉”到的世界就是三个数字 <b>${code}</b>。`, near ? 'one' : '');
          ctx.flow('sense');
          ctx.cap(st.bump ? '被撞到了' : st.voice ? '听到“出发”' : near ? '前方太近' : '正在感知', st.bump ? 'err' : near ? 'stop' : 'go');
        },
      };
    },
  });

  /* ==================== 02 逻辑门 ==================== */
  const GATES = {
    and: { name: '与门', f: (a, b) => a && b, A: '按下启动', B: '前方安全', Y: '电机转动', act: (y) => (y ? '走' : '不走'),
      tip: (a, b, y) => (y ? '两个条件<b>都满足</b>，输出 1，瓦力出发。' : `还差条件：${!a ? '没按启动' : ''}${!a && !b ? '，' : ''}${!b ? '前方不安全' : ''}。与门只要有一个 0，输出就是 0。`) },
    or: { name: '或门', f: (a, b) => a || b, A: '碰撞开关', B: '测距太近', Y: '刹车', act: (y) => (y ? '刹车' : '不刹'),
      tip: (a, b, y) => (y ? `${a && b ? '两个都触发了' : a ? '被撞到了' : '测距太近'}，<b>只要有一个</b>是 1，或门就输出 1，立刻刹车。` : '两个都是 0，没有危险，不刹车。') },
    not: { name: '非门', f: (a) => !a, A: '收到停止', Y: '允许运行', act: (y) => (y ? '可运行' : '禁止'),
      tip: (a, b, y) => (y ? '没有收到停止（0），非门反过来输出 1：允许运行。' : '收到停止（1），非门输出 0：禁止运行。') },
  };
  LG.chapter({
    short: '逻辑门', title: '与、或、非', kicker: 'AND · OR · NOT',
    board: '逻辑门', boardSub: '上：门电路符号　下：用普通开关搭出的等效电路',
    view: { tx: 0, ty: 14, tz: 10, dist: 250, yaw: .7, pitch: .45 },
    explain: `<p>有了 0 和 1，就可以用<b>逻辑门</b>把几个条件组合起来。逻辑门是用电子开关做成的小电路，最基本的有三种。</p>
      <p><span class="key">与门</span>：两个输入<b>都是 1</b>，输出才是 1，就像两个开关<b>串联</b>。瓦力用它判断“按了启动，而且前方安全，才走”。</p>
      <p><span class="key">或门</span>：<b>只要有一个</b>输入是 1，输出就是 1，就像两个开关<b>并联</b>。瓦力用它判断“撞到了，或者测距太近，就刹车”。</p>
      <p><span class="key">非门</span>：把输入反过来，1 变 0，0 变 1。瓦力用它表示“<b>没有</b>收到停止，才允许运行”。</p>
      <p>在右侧切换门的种类，拨动电路板上的开关，或者点真值表的某一行。</p>`,
    build(ctx) {
      const { board: B, arena: A, ui } = ctx;
      const st = { type: 'and', a: false, b: false };
      let table = null, say = null, bits = null;
      const sTT = ui.sec('真值表', '');
      const sBits = ui.sec('此刻');
      const sSay = ui.sec('瓦力的用法');
      const hud = ctx.hud([['a', '输入 A'], ['b', '输入 B'], ['y', '输出']]);
      ui.condTitle('选择逻辑门');
      ui.seg({ options: [['and', '与门 AND'], ['or', '或门 OR'], ['not', '非门 NOT']], value: 'and', onChange: (k) => { st.type = k; st.a = st.b = false; draw(); } });
      function draw() {
        B.clear();
        const G = GATES[st.type], one = st.type === 'not';
        const sa = B.sw('a', 70, one ? 150 : 96, `A · ${G.A}`, () => { st.a = !st.a; });
        const sb = one ? null : B.sw('b', 70, 236, `B · ${G.B}`, () => { st.b = !st.b; });
        const g = B.gate(st.type, 440, 170, { sig: 'y', w: 112, h: 86 });
        g.g.classList.add('focus');
        B.wire('a', B.route(sa.out, g.in[0], 300));
        if (sb) B.wire('b', B.route(sb.out, g.in[1], 330));
        B.wire('y', [g.out, [700, 170]]);
        B.out('y', 700, 170, G.Y, st.type === 'or' ? 'warn' : 'led', { sub: `输出 Y` });
        B.zone(null, 40, 300, 900, 150, st.type === 'and' ? '等效电路：两个开关串联' : st.type === 'or' ? '等效电路：两个开关并联' : '等效电路：继电器常闭触点');
        const P = 'pw';
        if (st.type === 'and') {
          B.wire(P, [[130, 390], [130, 360], [240, 360]]);
          B.lever('a', 240, 360, 60, () => { st.a = !st.a; });
          B.wire('sa', [[300, 360], [420, 360]]);
          B.lever('b', 420, 360, 60, () => { st.b = !st.b; });
          B.wire('y', [[480, 360], [620, 360], [620, 376]]);
          B.out('y', 604, 390, '', 'led');
          B.wire('y', [[620, 404], [620, 430], [130, 430], [130, 410]]);
          B.text(270, 345, 'A', 't-small', 'middle'); B.text(450, 345, 'B', 't-small', 'middle');
        } else if (st.type === 'or') {
          B.wire(P, [[130, 390], [130, 350], [240, 350]]);
          B.wire(P, [[200, 350], [200, 410], [240, 410]], { dots: [[200, 350]] });
          B.lever('a', 240, 350, 60, () => { st.a = !st.a; });
          B.lever('b', 240, 410, 60, () => { st.b = !st.b; });
          B.wire('a', [[300, 350], [400, 350]]);
          B.wire('b', [[300, 410], [400, 410], [400, 350]]);
          B.wire('y', [[400, 350], [620, 350], [620, 366]], { dots: [[400, 350]] });
          B.out('y', 604, 380, '', 'warn');
          B.wire('y', [[620, 394], [620, 436], [130, 436], [130, 410]]);
          B.text(270, 335, 'A', 't-small', 'middle'); B.text(270, 395, 'B', 't-small', 'middle');
        } else {
          B.blk('a', 150, 340, 120, 50, '线圈', 'A = 1 时吸合');
          B.wire(P, [[330, 395], [330, 360], [400, 360]]);
          B.lever('a', 400, 360, 64, null, { invert: true });
          B.raw('line', { x1: 270, y1: 365, x2: 420, y2: 365, stroke: '#56616a', 'stroke-dasharray': '3 4' });
          B.wire('y', [[464, 360], [620, 360], [620, 376]]);
          B.out('y', 604, 390, '', 'led');
          B.wire('y', [[620, 404], [620, 430], [330, 430], [330, 415]]);
          B.text(500, 345, '常闭触点：线圈不通电时闭合', 't-mute');
        }
        B.text(700, 395, st.type === 'and' ? 'A、B 都闭合，灯才亮' : st.type === 'or' ? 'A、B 任意一个闭合，灯就亮' : 'A 通电把触点吸开，灯反而灭', 't-small');
        sTT.innerHTML = '<h3><span>真值表</span><em>点一行试试</em></h3>';
        const rows = one ? [[0, 1], [1, 0]] : [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1]].map(([a, b]) => [a, b, b01(G.f(a, b))]);
        table = ui.tt(sTT, { cols: one ? ['A'] : ['A', 'B'], outs: ['Y'], rows, act: (r) => G.act(r[r.length - 1]), onPick: (r) => { st.a = !!r[0]; st.b = one ? false : !!r[1]; } });
        sBits.innerHTML = '<h3><span>此刻</span></h3>';
        bits = ui.bits(sBits, one ? [['a', `A ${G.A}`], ['y', `Y ${G.Y}`]] : [['a', `A ${G.A}`], ['b', `B ${G.B}`], ['y', `Y ${G.Y}`]]);
        sSay.innerHTML = `<h3><span>瓦力的${G.name}</span></h3>`;
        say = ui.note(sSay, '');
        A.clear();
        A.bounds = (S) => { S.x = 0; S.z = 0; S.yaw = 0; };
      }
      draw();
      return {
        update() {
          const G = GATES[st.type], one = st.type === 'not';
          const y = !!G.f(st.a, st.b);
          B.set({ a: st.a, b: st.b, y, pw: 1, sa: st.a });
          table.cur(one ? b01(st.a) : b01(st.a) * 2 + b01(st.b));
          bits.set('a', st.a); bits.set('b', st.b); bits.set('y', y);
          say.set(G.tip(st.a, st.b, y), y ? 'one' : '');
          hud.set('a', b01(st.a), st.a); hud.set('b', one ? '—' : b01(st.b), st.b); hud.set('y', b01(y), y);
          if (st.type === 'or') { A.drive(y ? 0 : .6, y ? 0 : .6); A.bumper(y); A.face(y ? 'stop' : 'go'); ctx.cap(y ? '刹车' : '行驶中', y ? 'stop' : 'go'); }
          else { A.drive(y ? 1 : 0, y ? 1 : 0); A.bumper(false); A.face(y ? 'go' : st.type === 'not' && st.a ? 'stop' : 'idle'); ctx.cap(y ? (st.type === 'not' ? '允许运行' : '电机转动') : '电机停止', y ? 'go' : 'stop'); }
          A.leds(y ? 4 : 0);
          ctx.flow('judge');
        },
      };
    },
  });

  /* ==================== 03 组合电路 ==================== */
  const DECIDE = (F, L, R) => {
    const ml = !F || (L && !R), mr = !F || !L, al = F && L && R;
    return { ml, mr, al, act: !F ? '直走' : !L ? '左转' : !R ? '右转' : '停车报警' };
  };
  LG.chapter({
    short: '组合电路', title: '避障决策电路', kicker: '三个传感器 · 两个电机',
    board: '避障决策电路', boardSub: '左电机 = 非F 或（L 与 非R）　右电机 = 非F 或 非L　报警 = F 与 L 与 R',
    view: { tx: 0, ty: 10, tz: 30, dist: 300, yaw: .45, pitch: .72 },
    explain: `<p>瓦力的前方、左前、右前各有一个测距传感器，分别输出 <b>F</b>、<b>L</b>、<b>R</b>，1 表示那边有障碍。左右两条履带各由一个电机带动。</p>
      <p>先定规则：<b>前方没障碍就直走</b>；前方有障碍，<b>左边空就左转</b>；左边也堵了，<b>右边空就右转</b>；三面都堵，<b>停车并报警</b>。</p>
      <p>把规则翻译成逻辑门，就是电路板上这几个门。只停一侧履带，瓦力就会朝那一侧转弯。</p>
      <p>三个输入一共只有 8 种情况，全部列在右侧的<span class="key">真值表</span>里。点任意一行，场地里会摆出对应的纸箱，瓦力用传感器自己去测，然后点“让瓦力试一下”。</p>`,
    build(ctx) {
      const { board: B, arena: A, ui } = ctx;
      const st = { F: 0, L: 0, R: 0, trial: 0, bits: { F: false, L: false, R: false } };
      const sF = B.sw('F', 30, 90, 'F · 前方', null, { lock: true });
      const sL = B.sw('L', 30, 220, 'L · 左前', null, { lock: true });
      const sR = B.sw('R', 30, 350, 'R · 右前', null, { lock: true });
      const nF = B.gate('not', 232, 107, { sig: 'nF' });
      const nL = B.gate('not', 232, 237, { sig: 'nL' });
      const nR = B.gate('not', 232, 367, { sig: 'nR' });
      const a1 = B.gate('and', 420, 300, { sig: 'a1' });
      const o1 = B.gate('or', 610, 140, { sig: 'ml' });
      const o2 = B.gate('or', 610, 260, { sig: 'mr' });
      const a3 = B.gate('and', 610, 396, { sig: 'al', n: 3, h: 60 });
      B.wire('F', [sF.out, nF.in[0]]);
      B.wire('L', [sL.out, nL.in[0]]);
      B.wire('R', [sR.out, nR.in[0]]);
      B.wire('F', [[150, 107], [150, a3.in[0][1]], a3.in[0]], { dots: [[150, 107]] });
      B.wire('L', [[166, 237], [166, a1.in[0][1]], a1.in[0]], { dots: [[166, 237]] });
      B.wire('L', [[166, a1.in[0][1]], [166, a3.in[1][1]], a3.in[1]], { dots: [[166, a1.in[0][1]]] });
      B.wire('R', [[182, 367], [182, a3.in[2][1]], a3.in[2]], { dots: [[182, 367]] });
      B.wire('nF', [nF.out, [500, 107], [500, o2.in[0][1]], o2.in[0]]);
      B.wire('nF', [[500, o1.in[0][1]], o1.in[0]], { dots: [[500, o1.in[0][1]]] });
      B.wire('nL', [nL.out, [520, 237], [520, o2.in[1][1]], o2.in[1]]);
      B.wire('nR', B.route(nR.out, a1.in[1], 330));
      B.wire('a1', [a1.out, [544, 300], [544, o1.in[1][1]], o1.in[1]]);
      B.wire('ml', [o1.out, [760, 140]]);
      B.wire('mr', [o2.out, [760, 260]]);
      B.wire('al', [a3.out, [760, 396]]);
      B.out('ml', 760, 140, '左电机', 'motor', { sub: '左履带' });
      B.out('mr', 760, 260, '右电机', 'motor', { sub: '右履带' });
      B.out('al', 760, 396, '报警灯', 'warn');
      B.text(420, 345, 'L 与 非R', 't-mute', 'middle');

      const boxes = {};
      const POS = { F: [0, 72], L: [56, 56], R: [-56, 56] };
      const layout = (F, L, R) => {
        Object.assign(st, { F, L, R });
        ['F', 'L', 'R'].forEach((k) => {
          if (boxes[k]) { A.removeBox(boxes[k]); boxes[k] = null; }
          if ({ F, L, R }[k]) boxes[k] = A.box(POS[k][0], POS[k][1], 34, 34, 32);
        });
        A.place(0, 0, 0);
        A.bounds = (S) => { S.x = 0; S.z = 0; S.yaw = 0; };
        st.trial = 0;
      };
      const hud = ctx.hud([['in', 'F L R'], ['act', '决定']]);
      const sTT = ui.sec('真值表', '点一行摆出障碍');
      const rows = [];
      for (let i = 0; i < 8; i++) {
        const F = (i >> 2) & 1, L = (i >> 1) & 1, R = i & 1;
        const d = DECIDE(F, L, R);
        rows.push([F, L, R, b01(d.ml), b01(d.mr), b01(d.al)]);
      }
      const tt = ui.tt(sTT, { cols: ['F', 'L', 'R'], outs: ['左', '右', '警'], rows, act: (r) => DECIDE(r[0], r[1], r[2]).act, onPick: (r) => layout(r[0], r[1], r[2]) });
      const bits = ui.bits(ui.sec('传感器自己测到的'), [['F', 'F 前方'], ['L', 'L 左前'], ['R', 'R 右前']]);
      const say = ui.note(ui.sec('为什么这样转'), '');
      ui.condTitle('试一试');
      ui.btns([['让瓦力试一下', () => {
        if (st.trial) return;
        const d = DECIDE(st.bits.F, st.bits.L, st.bits.R);
        if (d.al) { A.face('alert'); return; }
        st.trial = 1;
        A.bounds = null;
        ctx.after(d.act === '直走' ? 1500 : 1200, () => {
          A.stop();
          A.moveTo(0, 0, 0, 1.2).then(() => { A.bounds = (S) => { S.x = 0; S.z = 0; S.yaw = 0; }; st.trial = 0; A.drive(0, 0); });
        });
      }], ['随机摆一种', () => { const i = Math.floor(Math.random() * 8); layout((i >> 2) & 1, (i >> 1) & 1, i & 1); }]]);
      layout(1, 0, 0);
      return {
        update() {
          if (!st.trial) {
            ['F', 'L', 'R'].forEach((k) => {
              const d = A.sense(k);
              st.bits[k] = d < 60;
              A.ray(k, { len: Math.min(d, 90), on: st.bits[k] });
            });
          }
          const { F, L, R } = st.bits;
          const d = DECIDE(F, L, R);
          if (st.trial !== 2 && A.state.mode !== 'tween') A.drive(d.ml ? 1 : 0, d.mr ? 1 : 0);
          B.set({ F, L, R, nF: !F, nL: !L, nR: !R, a1: L && !R, ml: d.ml, mr: d.mr, al: d.al });
          tt.cur(b01(F) * 4 + b01(L) * 2 + b01(R));
          bits.set('F', F); bits.set('L', L); bits.set('R', R);
          hud.set('in', `${b01(F)} ${b01(L)} ${b01(R)}`); hud.set('act', d.act, d.al);
          A.face(d.al ? 'alert' : F ? 'think' : 'go');
          A.leds([F, L, R, d.al]);
          ctx.cap(d.act, d.al ? 'err' : 'go');
          say.set(!F ? '前方没有障碍：非F = 1，两个或门都输出 1，左右履带一起转，直走。'
            : !L ? '前方堵了，左边空：右电机 = 非L = 1 继续转，左电机的两个输入都是 0 停下。左电机停、右电机转，车头向左转。'
            : !R ? '前方和左边都堵了，右边空：L 与 非R = 1，左电机转；非L = 0，右电机停。左电机转、右电机停，车头向右转。'
            : '三面都有障碍：两个电机都停，三输入与门输出 1，报警灯亮，等待人来帮忙。', d.al ? 'warn' : '');
          ctx.flow('sense', 'judge', 'act');
        },
      };
    },
  });

  /* ==================== 04 记忆 ==================== */
  LG.chapter({
    short: '记忆', title: '按一下就记住', kicker: '锁存器 · 停止响应',
    board: '启停电路', boardSub: '两个或非门交叉相连 = 锁存器；与门保证停止优先',
    view: { tx: 0, ty: 0, tz: 0, dist: 420, yaw: .5, pitch: .85 },
    explain: `<p>到现在为止，电路的输出只取决于<b>此刻</b>的输入：松开启动键，电机就停。可真正的瓦力只要按一下启动，就会一直工作，直到收到停止命令。</p>
      <p>办法是把输出<b>接回</b>输入。两个或非门交叉相连，组成一个<span class="key">锁存器</span>：按一下启动，运行信号 Q 变成 1，并通过反馈线把自己“撑住”；按一下停止，Q 变回 0，也会一直保持。</p>
      <p>只用两个或非门时，有一种输入是不允许的：启动和停止同时为 1，Q 和 Q̄ 都会变成 0，不再一个是 1、一个是 0；两个键再同时松开，谁先翻转说不准，结果不确定。所以在启动键后面加了一个与门，送进锁存器的是“启动 与 非停止”：只要停止键按着，启动信号就进不去。这样两个键同时按下时，电路一定输出停止，<b>停止优先</b>。和安全有关的命令总是优先，这是机器人设计的一条规矩。</p>
      <p>按住右侧的按钮试试，再切换到“没有记忆”比一比。</p>`,
    build(ctx) {
      const { board: B, arena: A, ui } = ctx;
      const st = { mode: 'mem', S: false, R: false, Q: false };
      const log = { add() {} };
      function draw() {
        B.clear();
        const sR = B.sw('R', 60, 116, '停止键 R', null, { lock: true });
        const sS = B.sw('S', 60, 310, '启动键 S', null, { lock: true });
        if (st.mode === 'mem') {
          const g1 = B.gate('nor', 480, 150, { sig: 'Q' });
          const g2 = B.gate('nor', 480, 310, { sig: 'Qn' });
          const nr = B.gate('not', 230, 220, { sig: 'nR' });
          const ga = B.gate('and', 320, 340, { sig: 'Sg' });
          B.wire('R', B.route(sR.out, g1.in[0], 420));
          B.wire('R', [[175, sR.out[1]], [175, 220], nr.in[0]], { dots: [[175, sR.out[1]]] });
          B.wire('nR', [nr.out, [275, 220], [275, ga.in[0][1]], ga.in[0]]);
          B.wire('S', [sS.out, [200, sS.out[1]], [200, ga.in[1][1]], ga.in[1]]);
          B.wire('Sg', B.route(ga.out, g2.in[1], 425));
          B.text(320, 392, '启动 与 非停止', 't-mute', 'middle');
          B.wire('Q', [g1.out, [740, 150]]);
          B.wire('Q', [[570, 150], [570, 215], [400, 215], [400, g2.in[0][1]], g2.in[0]], { dots: [[570, 150]] });
          B.wire('Qn', [g2.out, [740, 310]]);
          B.wire('Qn', [[590, 310], [590, 245], [380, 245], [380, g1.in[1][1]], g1.in[1]], { dots: [[590, 310]] });
          B.text(486, 236, '反馈线：输出接回输入', 't-mute', 'middle');
          B.out('Q', 740, 150, '运行 Q', 'motor', { sub: '电机' });
          B.out('Qn', 740, 310, '待机灯 Q̄', 'led');
        } else {
          const n = B.gate('not', 300, 133, { sig: 'nR' });
          const g = B.gate('and', 520, 230, { sig: 'Q' });
          B.wire('R', [sR.out, n.in[0]]);
          B.wire('nR', B.route(n.out, g.in[0], 420));
          B.wire('S', B.route(sS.out, g.in[1], 440));
          B.wire('Q', [g.out, [740, 230]]);
          B.out('Q', 740, 230, '运行', 'motor', { sub: '电机' });
          B.text(520, 300, '没有反馈：松手就停', 't-mute', 'middle');
        }
      }
      draw();
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; A.box(Math.cos(a) * 40, Math.sin(a) * 40, 18, 18, 14); }
      A.flag(0, 0, 0xffc95c);
      A.place(-105, 0, 0);
      const hud = ctx.hud([['S', '启动 S'], ['R', '停止 R'], ['Q', '运行 Q']]);
      const bits = ui.bits(ui.sec('此刻的信号'), [['S', '启动键 S'], ['R', '停止键 R'], ['Q', '运行 Q'], ['Qn', '待机 Q̄']]);
      const say = ui.note(ui.sec('发生了什么'), '');
      const lg = ui.log(ui.sec('操作记录'));
      log.add = lg.add;
      ui.condTitle('按住按钮（松开看看会怎样）');
      ui.btns([['启动 S', (d) => { st.S = d; lg.add(d ? '按下启动' : '松开启动'); }, 'hold'], ['停止 R', (d) => { st.R = d; lg.add(d ? '按下停止' : '松开停止'); }, 'hold red']]);
      ui.seg({ label: '电路', options: [['mem', '有记忆（锁存器）'], ['none', '没有记忆']], value: 'mem', onChange: (k) => { st.mode = k; st.Q = false; draw(); lg.add(k === 'mem' ? '换成锁存器' : '换成没有记忆的电路'); } });
      let lastQ = false;
      return {
        update() {
          const Sg = st.S && !st.R;
          if (st.mode === 'mem') { if (st.R) st.Q = false; else if (Sg) st.Q = true; }
          else st.Q = Sg;
          const Qn = !(Sg || st.Q);
          if (st.Q !== lastQ) { lg.add(`Q → ${b01(st.Q)}`, st.Q ? 'ok' : ''); lastQ = st.Q; }
          B.set({ S: st.S, R: st.R, Q: st.Q, Qn, nR: !st.R, Sg });
          bits.set('S', st.S); bits.set('R', st.R); bits.set('Q', st.Q); bits.set('Qn', Qn);
          hud.set('S', b01(st.S), st.S); hud.set('R', b01(st.R), st.R); hud.set('Q', b01(st.Q), st.Q);
          A.drive(st.Q ? .75 : 0, st.Q ? 1 : 0);
          A.face(st.Q ? 'go' : st.R ? 'stop' : 'idle');
          A.leds(st.Q ? 4 : 0);
          ctx.cap(st.Q ? '巡逻中' : '停止', st.Q ? 'go' : 'stop');
          let t;
          if (st.mode === 'mem') {
            if (st.S && st.R) t = '两个键同时按下：非停止 = 0，与门把启动信号挡住，锁存器只收到停止，Q = 0、Q̄ = 1。这就是<b>停止优先</b>。';
            else if (st.R) t = '按着停止：上面的或非门输入有 1，Q 被拉成 0。';
            else if (st.S) t = '按着启动：与门输出 1 送进下面的或非门，它输出 Q̄ = 0，经反馈让上面的门输出 Q = 1。';
            else t = st.Q ? '已经松开启动，但 Q 仍是 1：反馈线把 1 送回电路，自己撑住了。这就是<b>记忆</b>。' : '两个键都没按，Q 保持 0，瓦力待机。';
          } else t = st.Q ? '按着启动，电机转。试试松手。' : st.S ? '停止键按着，与门关闭。' : '没有记忆的电路：一松手，电机就停。';
          say.set(t, st.Q ? 'one' : '');
          ctx.flow('judge', ...(st.Q ? ['act'] : []));
        },
      };
    },
  });

  /* ==================== 05 时钟与计数 ==================== */
  LG.chapter({
    short: '时钟与计数', title: '重复运行 N 次', kicker: '时钟 · 计数器 · 比较器',
    board: '计步电路', boardSub: '时钟脉冲 → 与门 → 电机走一格，同时计数器加 1',
    view: { tx: 0, ty: 0, tz: 0, dist: 470, yaw: 1.25, pitch: .55 },
    explain: `<p>让瓦力“往前走 5 格”，电路要知道两件事：<b>什么时候走下一步</b>，以及<b>已经走了几步</b>。</p>
      <p><span class="key">时钟</span>每隔一段时间发出一个脉冲，像节拍器。每来一个脉冲，与门打开一下，瓦力走一格。</p>
      <p><span class="key">计数器</span>由三个触发器串起来，每走一格加 1，用二进制记数：001、010、011……三位最多数到 7。触发器和上一章的锁存器不同：它只在时钟信号由 0 跳到 1 的那一瞬间改变状态，所以每个脉冲只加 1。电路图里低位在左，写数时高位在左。<span class="key">比较器</span>一旦发现计数等于目标 N，就输出“完成”，经过非门把与门关上。时钟还在跳，瓦力却停下了。</p>
      <p>这就是“重复运行”：同一个动作反复执行，直到满足停止条件。</p>`,
    build(ctx) {
      const { board: B, arena: A, ui } = ctx;
      const st = { hz: 1, N: 5, run: true, count: 0, ph: 0, clk: false, step: false };
      const clkB = B.blk('clk', 30, 80, 120, 56, '时钟', '1 拍 / 秒');
      const sw = B.sw('run', 30, 200, '运行开关', () => { st.run = !st.run; });
      const g = B.gate('and', 300, 160, { sig: 'step', n: 3, h: 70 });
      const nd = B.gate('not', 192, 300, { sig: 'nd' });
      B.wire('clk', [[150, 108], [200, 108], [200, g.in[0][1]], g.in[0]]);
      B.wire('run', [sw.out, [220, sw.out[1]], [220, g.in[1][1]], g.in[1]]);
      B.wire('nd', [nd.out, [245, 300], [245, g.in[2][1]], g.in[2]]);
      const ff = [0, 1, 2].map((i) => B.blk(`q${i}`, 380 + i * 160, 130, 100, 60, 'T 触发器', `2${'⁰¹²'[i]} 位`));
      [0, 1, 2].forEach((i) => B.text(430 + i * 160, 118, ['第 1 位（1）', '第 2 位（2）', '第 3 位（4）'][i], 't-mute', 'middle'));
      B.wire('step', [g.out, [380, 160]]);
      B.wire('q0', [[480, 160], [540, 160]]);
      B.wire('q1', [[640, 160], [700, 160]]);
      B.wire('q2', [[800, 160], [830, 160], [830, 320]]);
      B.wire('q0', [[505, 160], [505, 320]], { dots: [[505, 160]] });
      B.wire('q1', [[665, 160], [665, 320]], { dots: [[665, 160]] });
      const cmp = B.blk('done', 480, 320, 380, 56, '比较器：计数 = N ?', '计数 000 = 0　目标 5');
      B.wire('done', [[480, 348], [140, 348], [140, 300], [nd.in[0][0], 300]]);
      B.wire('done', [[860, 348], [890, 348]]);
      B.out('done', 890, 348, '完成', 'led');
      B.wire('step', [[350, 160], [350, 420], [400, 420]], { dots: [[350, 160]] });
      B.out('step', 400, 420, '电机：走一格', 'motor');
      const wave = B.raw('polyline', { fill: 'none', stroke: '#ffc95c', 'stroke-width': 2, points: '' }, 't');

      const Z0 = -200, TILE = 50;
      for (let i = 0; i <= 7; i++) {
        A.tile(0, Z0 + i * TILE, 0x6fd6c2, .07);
        A.label(-48, Z0 + i * TILE, String(i), { color: '#93a0a8', size: 26, w: 30 });
      }
      let flag = null, goal = null;
      const setGoal = () => {
        if (flag) flag.parent.remove(flag);
        if (goal) goal.parent.remove(goal);
        flag = A.flag(22, Z0 + st.N * TILE, 0xffc95c);
        goal = A.tile(0, Z0 + st.N * TILE, 0xffc95c, .22);
      };
      setGoal();
      A.place(0, Z0, 0);
      const hud = ctx.hud([['c', '计数'], ['bin', '二进制'], ['n', '目标 N']]);
      const bits = ui.bits(ui.sec('此刻的信号'), [['clk', '时钟'], ['step', '走一格'], ['done', '完成'], ['q2', '第 3 位（4）'], ['q1', '第 2 位（2）'], ['q0', '第 1 位（1）']]);
      const say = ui.note(ui.sec('说明'), '');
      const lg = ui.log(ui.sec('计数记录'));
      ui.condTitle('试一试');
      ui.slider({ label: '目标 N（要走几格）', min: 1, max: 7, value: 5, fmt: (v) => `${v} 格`, onInput: (v) => { st.N = v; setGoal(); if (st.count > v) { st.count = 0; lg.clear(); lg.add(`目标改成 ${v}，已经超过：计数清零，回到起点`); A.moveTo(0, Z0, 0, 1.2); } } });
      ui.slider({ label: '时钟快慢', min: .5, max: 2, step: .25, value: 1, fmt: (v) => `${v} 拍 / 秒`, onInput: (v) => { st.hz = v; clkB._s.textContent = `${v} 拍 / 秒`; } });
      ui.btns([['计数清零，回到起点', () => { st.count = 0; lg.clear(); A.moveTo(0, Z0, 0, 1.2); }]]);
      const hist = [];
      return {
        update(dt) {
          st.ph += dt * st.hz;
          const clk = (st.ph % 1) < .5;
          const done = st.count >= st.N;
          if (clk && !st.clk && st.run && !done && A.state.mode !== 'tween') {
            st.count = Math.min(7, st.count + 1);
            lg.add(`第 ${st.count} 拍 → 计数 ${st.count.toString(2).padStart(3, '0')}`, st.count >= st.N ? 'ok' : '');
            A.moveTo(0, Z0 + st.count * TILE, 0, Math.min(.8, .7 / st.hz));
          }
          st.clk = clk;
          const step = clk && st.run && !done;
          const c = st.count;
          const q = [c & 1, (c >> 1) & 1, (c >> 2) & 1].map(Boolean);
          B.set({ clk, run: st.run, step, nd: !done, done, q0: q[0], q1: q[1], q2: q[2] });
          const bin = c.toString(2).padStart(3, '0');
          cmp._s.textContent = `计数 ${bin} = ${c}　目标 ${st.N}`;
          hist.push(clk ? 1 : 0); if (hist.length > 60) hist.shift();
          wave.setAttribute('points', hist.map((v, i) => `${36 + i * 1.8},${160 - v * 12}`).join(' '));
          bits.set('clk', clk); bits.set('step', step); bits.set('done', done); q.forEach((v, i) => bits.set(`q${i}`, v));
          hud.set('c', c, done); hud.set('bin', bin); hud.set('n', st.N);
          A.face(done ? 'happy' : st.run ? 'go' : 'idle');
          A.leds([q[0], q[1], q[2], done]);
          ctx.cap(done ? `走完 ${st.N} 格` : st.run ? `第 ${c} 格` : '暂停', done ? 'stop' : 'go');
          say.set(done ? `计数等于 N = ${st.N}，比较器输出“完成 = 1”，非门把它变成 0 送进与门。<b>时钟还在跳，但与门一直输出 0</b>，瓦力停在第 ${st.N} 格。` : `每个时钟脉冲都让与门打开一次：瓦力走一格，计数器加 1。现在计数是 <b>${bin}</b>（二进制），也就是 ${c}。`, done ? 'one' : '');
          ctx.flow('judge', ...(step ? ['act'] : []));
        },
      };
    },
  });

  /* ==================== 06 CPU ==================== */
  const PROGS = {
    safe: [
      ['LOAD', '读前方距离'], ['JERR 08', '读数无效 → 异常处理'], ['JGOAL 09', '到终点 → 结束'], ['JNEAR 06', '太近 → 转向'],
      ['MOVE', '前进一格'], ['JMP 00', '回到开头'], ['TURN L', '左转'], ['JMP 00', '回到开头'], ['STOP ERR', '停车，报告失联'], ['STOP OK', '任务完成'],
    ],
    unsafe: [
      ['LOAD', '读前方距离'], ['NOP', '（没有检查读数）'], ['JGOAL 09', '到终点 → 结束'], ['JNEAR 06', '太近 → 转向'],
      ['MOVE', '前进一格'], ['JMP 00', '回到开头'], ['TURN L', '左转'], ['JMP 00', '回到开头'], ['NOP', '—'], ['STOP OK', '任务完成'],
    ],
  };
  const PHASE = ['取指', '译码', '执行'];
  LG.chapter({
    short: 'CPU', title: '取指、译码、执行', kicker: '程序 · 异常处理',
    board: 'CPU 结构', boardSub: '程序存储器 · 程序计数器 · 指令寄存器 · 译码器 · 条件判断',
    view: { tx: 0, ty: 0, tz: 10, dist: 460, yaw: .35, pitch: 1 },
    explain: `<p>如果每换一种任务都要重新连电路，就太麻烦了。<b>CPU</b> 的办法是：电路固定不变，把要做的事写成一条条<span class="key">指令</span>，存进程序存储器。</p>
      <p>CPU 不停重复三步：<b>取指</b>，按程序计数器 PC 里的地址取出一条指令；<b>译码</b>，弄清这条指令要做什么；<b>执行</b>，读传感器、驱动电机，或者根据条件改写 PC，跳到别的地方。一条指令执行完，PC 自动加 1，指向下一条；跳转指令则把 PC 改写成目标地址。JERR、JNEAR 判断的是测距读数，JGOAL 判断的是地面终点标记的信号。前面学过的门电路、锁存器和计数器，都在 CPU 里面。</p>
      <p>右侧可以把测距传感器设成<span class="key">失联</span>。带异常处理的程序会先检查读数是否有效，失联就停车并报告；不检查的程序会把“没有读数”当成“前方没有障碍”，结果撞了上去。</p>
      <p>这是网页里的模拟场地。真实课程中，瓦力的动作要在老师设定的规则和范围内执行。</p>`,
    build(ctx) {
      const { board: B, arena: A, ui } = ctx;
      const st = { prog: 'safe', lost: false, pc: 0, phase: 0, running: false, speed: 1, t: 0, busy: false, halted: null, c: 0, r: 0, dir: 0, dist: null, flag: null };
      const T = 50, cell = (c, r) => [(c - 2.5) * T, (r - 2.5) * T];
      const BLOCK = new Set(['0,4', '4,3', '1,1', '5,0', '5,4', '2,5']);
      const GOAL = [3, 1];
      for (let c = 0; c < 6; c++) for (let r = 0; r < 6; r++) A.tile(...cell(c, r), 0x6fd6c2, .05);
      BLOCK.forEach((k) => { const [c, r] = k.split(',').map(Number); A.box(...cell(c, r), 38, 38, 34); });
      A.tile(...cell(...GOAL), 0xffc95c, .25);
      A.flag(...cell(...GOAL), 0xffc95c);
      A.label(...cell(0, 0).map((v, i) => v + (i ? -34 : 0)), '起点', { size: 18, w: 40 });
      const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
      const blocked = (c, r) => c < 0 || r < 0 || c > 5 || r > 5 || BLOCK.has(`${c},${r}`);

      let rowsG = [];
      const pcB = () => B.blk('pcb', 370, 40, 150, 56, '程序计数器 PC', '00');
      let blk = {};
      function draw() {
        B.clear();
        B.zone('mem', 16, 24, 312, 430, '程序存储器');
        rowsG = PROGS[st.prog].map(([op, ds], i) => {
          const g = B.raw('g', { class: 'prog' });
          const y = 46 + i * 39.5;
          const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          Object.entries({ class: 'row', x: 26, y, width: 292, height: 34, rx: 4 }).forEach(([k, v]) => r.setAttribute(k, v));
          g.appendChild(r);
          [[38, String(i).padStart(2, '0'), 't-mute'], [72, op, ''], [168, ds, 't-small']].forEach(([x, s, c]) => {
            const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            t.setAttribute('x', x); t.setAttribute('y', y + 22); if (c) t.setAttribute('class', c);
            t.textContent = s;
            g.appendChild(t);
          });
          return g;
        });
        blk = {
          pc: pcB(),
          ir: B.blk('ir', 370, 150, 150, 56, '指令寄存器 IR', '—'),
          dec: B.blk('dec', 590, 150, 150, 56, '译码器', '—'),
          cond: B.blk('cond', 590, 270, 150, 56, '条件判断', '—'),
          sens: B.blk('sens', 370, 380, 150, 56, '传感器端口', '—'),
          mot: B.blk('mot', 810, 150, 150, 56, '电机端口', '停'),
        };
        B.wire('fetch', [[370, 68], [328, 68]]);
        B.wire('fetch', [[328, 178], [370, 178]]);
        B.wire('decode', [[520, 178], [590, 178]]);
        B.wire('exm', [[740, 178], [810, 178]]);
        B.wire('exc', [[665, 206], [665, 270]]);
        B.wire('sense', [[520, 408], [665, 408], [665, 326]]);
        B.wire('jump', [[740, 298], [790, 298], [790, 20], [445, 20], [445, 40]]);
        B.text(800, 120, '执行：转动履带', 't-mute');
        B.text(676, 250, '执行：判断', 't-mute');
        B.text(570, 400, '读数', 't-mute');
        B.text(612, 16, '跳转：改写 PC', 't-mute', 'middle');
      }
      draw();
      const place = () => { const [x, z] = cell(st.c, st.r); A.place(x, z, st.dir * Math.PI / 2); };
      const resetRun = () => { Object.assign(st, { pc: 0, next: null, phase: 0, t: 0, busy: false, halted: null, c: 0, r: 0, dir: 0, dist: null, flag: null }); place(); lg.clear(); };

      const hud = ctx.hud([['pc', 'PC'], ['ph', '阶段'], ['pos', '位置']]);
      const sReg = ui.sec('寄存器与状态');
      const reg = ui.bits(sReg, [['pc', 'PC 地址'], ['ir', 'IR 指令'], ['ph', '阶段'], ['dist', '前方读数'], ['flag', '条件'], ['state', '状态']]);
      const say = ui.note(ui.sec('CPU 正在'), '');
      const lg = ui.log(ui.sec('执行记录'));
      ui.condTitle('控制');
      const [runBtn] = ui.btns([['▶ 运行', () => { if (st.halted) resetRun(); st.running = !st.running; runBtn.textContent = st.running ? '❚❚ 暂停' : '▶ 运行'; }], ['单步', () => { st.running = false; runBtn.textContent = '▶ 运行'; if (st.halted) resetRun(); else tick(); }], ['重置', () => { st.running = false; runBtn.textContent = '▶ 运行'; resetRun(); }]]);
      ui.seg({ label: '测距传感器', options: [['ok', '正常'], ['lost', '失联']], value: 'ok', onChange: (k) => { st.lost = k === 'lost'; lg.add(st.lost ? '⚠ 测距传感器失联' : '测距传感器恢复', st.lost ? 'err' : 'ok'); } });
      ui.seg({ label: '程序版本', options: [['safe', '带异常处理'], ['unsafe', '不检查读数']], value: 'safe', onChange: (k) => { st.prog = k; draw(); resetRun(); } });
      ui.seg({ label: '速度', options: [[1, '慢'], [2, '中'], [4, '快']].map(([v, n]) => [String(v), n]), value: '1', onChange: (k) => { st.speed = +k; } });

      function exec(op) {
        const [name, arg] = op.split(' ');
        const jmp = (to) => { st.next = +to; return true; };
        const [dc, dr] = DIRS[st.dir];
        if (name === 'LOAD') {
          if (st.lost) { st.dist = null; lg.add('LOAD → 没有读数', 'err'); }
          else {
            let n = 0;
            while (!blocked(st.c + dc * (n + 1), st.r + dr * (n + 1)) && n < 6) n++;
            st.dist = n * T + 14;
            lg.add(`LOAD → ${st.dist} cm`);
          }
          return false;
        }
        if (name === 'JERR') { st.flag = st.dist == null; return st.flag && jmp(arg); }
        if (name === 'JGOAL') { st.flag = st.c === GOAL[0] && st.r === GOAL[1]; return st.flag && jmp(arg); }
        if (name === 'JNEAR') { st.flag = st.dist != null && st.dist < T; return st.flag && jmp(arg); }
        if (name === 'JMP') return jmp(arg);
        if (name === 'MOVE') {
          const nc = st.c + dc, nr = st.r + dr;
          const [x0, z0] = cell(st.c, st.r), [x1, z1] = cell(nc, nr);
          st.busy = true;
          const at = st.pc;
          if (blocked(nc, nr)) {
            A.moveTo(x0 + (x1 - x0) * .3, z0 + (z1 - z0) * .3, undefined, .45 / st.speed).then(() => {
              A.bumper(true);
              return A.moveTo(x0, z0, undefined, .5 / st.speed);
            }).then(() => { st.busy = false; st.halted = 'crash'; st.pc = at; st.running = false; runBtn.textContent = '▶ 重新运行'; lg.add('💥 撞上障碍物', 'err'); });
          } else {
            st.c = nc; st.r = nr;
            A.moveTo(x1, z1, undefined, .7 / st.speed).then(() => { st.busy = false; });
          }
          return false;
        }
        if (name === 'TURN') {
          st.dir = (st.dir + 1) % 4;
          st.busy = true;
          A.moveTo(A.state.x, A.state.z, A.state.yaw + Math.PI / 2, .6 / st.speed).then(() => { st.busy = false; });
          return false;
        }
        if (name === 'STOP') { st.halted = arg === 'ERR' ? 'err' : 'ok'; st.running = false; runBtn.textContent = '▶ 重新运行'; lg.add(arg === 'ERR' ? '停车：测距失联，已报告老师' : '✓ 到达终点', arg === 'ERR' ? 'err' : 'ok'); return true; }
        return false;
      }
      function tick() {
        if (st.busy || st.halted) return;
        const op = PROGS[st.prog][st.pc][0];
        if (st.phase === 0) { st.phase = 1; return; }
        if (st.phase === 1) {
          st.phase = 2;
          st.next = null;
          if (!/^J(ERR|GOAL|NEAR)/.test(op)) st.flag = null;
          exec(op);
          if (op === 'NOP') lg.add('NOP');
          return;
        }
        st.pc = st.next != null ? st.next : (st.pc + 1) % PROGS[st.prog].length;
        st.phase = 0;
      }
      resetRun();
      let unwind = 0;
      return {
        update(dt) {
          if (st.running && !st.busy) {
            st.t += dt * st.speed;
            if (st.t > .45) { st.t = 0; tick(); }
          }
          const op = PROGS[st.prog][st.pc];
          const ph = st.halted ? -1 : st.phase;
          rowsG.forEach((g, i) => { g.classList.toggle('cur', i === st.pc && st.halted !== 'err' && st.halted !== 'crash'); g.classList.toggle('err', i === st.pc && (st.halted === 'err' || st.halted === 'crash')); });
          const name = op[0].split(' ')[0];
          const isMove = name === 'MOVE' || name === 'TURN';
          const isCond = name.startsWith('J') && name !== 'JMP';
          B.set({ mem: ph === 0, fetch: ph === 0, pcb: ph === 0, ir: ph >= 0, decode: ph === 1, dec: ph === 1, exm: (ph === 2 && isMove) || st.busy, mot: st.busy, exc: ph === 2 && isCond, cond: ph === 2 && isCond, sense: ph === 2 && (name === 'LOAD' || name === 'JERR' || name === 'JNEAR'), sens: ph === 2 && name === 'LOAD', jump: ph === 2 && (name === 'JMP' || (isCond && !!st.flag)) });
          blk.pc._s.textContent = String(st.pc).padStart(2, '0');
          blk.ir._s.textContent = ph === 0 ? '…' : op[0];
          blk.dec._s.textContent = ph >= 1 || ph === -1 ? op[1] : '—';
          blk.cond._s.textContent = st.flag == null ? '—' : st.flag ? '条件成立 → 跳转' : '不成立 → 下一条';
          blk.sens._s.textContent = st.lost ? '失联（无读数）' : st.dist == null ? '—' : `${st.dist} cm`;
          blk.mot._s.textContent = st.busy ? (name === 'TURN' ? '左转' : '前进') : '停';
          B.cls('sens', 'dim', false);
          reg.set('pc', String(st.pc).padStart(2, '0'));
          reg.set('ir', ph === 0 ? '…' : op[0]);
          reg.set('ph', st.halted ? '停机' : PHASE[st.phase]);
          reg.set('dist', st.lost ? '失联' : st.dist == null ? '—' : `${st.dist} cm`);
          reg.set('flag', st.flag == null ? '—' : st.flag ? '成立' : '不成立');
          reg.set('state', st.halted === 'ok' ? '完成' : st.halted === 'err' ? '异常停车' : st.halted === 'crash' ? '撞车' : st.running ? '运行' : '暂停');
          hud.set('pc', String(st.pc).padStart(2, '0')); hud.set('ph', st.halted ? '停机' : PHASE[st.phase], !st.halted); hud.set('pos', `${st.c},${st.r}`);
          const d = A.sense('F');
          A.ray('F', { len: st.lost ? 30 : Math.min(d, 300), on: !st.lost && d < T, bad: st.lost });
          A.face(st.halted === 'ok' ? 'happy' : st.halted ? 'alert' : st.busy ? 'go' : st.running ? 'think' : 'idle');
          if (!st.halted) A.bumper(false);
          A.leds([ph === 0, ph === 1, ph === 2, !!st.halted]);
          ctx.cap(st.halted === 'ok' ? '任务完成' : st.halted === 'err' ? '传感器失联，安全停车' : st.halted === 'crash' ? '撞上障碍物' : st.running ? `${PHASE[st.phase]}：${op[0]}` : '暂停', st.halted === 'ok' ? 'go' : st.halted ? 'err' : 'go');
          say.set(st.halted === 'crash' ? '这个程序没有检查读数是否有效。传感器失联后，“没有读数”被当成“前方没有障碍”，JNEAR 不跳转，MOVE 直接撞了上去。切回“带异常处理”再试一次。'
            : st.halted === 'err' ? 'JERR 发现读数无效，跳到 08：停车并报告。<b>不知道前面有什么时，最安全的做法是停下</b>，而不是继续走。'
            : st.halted === 'ok' ? 'JGOAL 条件成立，跳到 09，程序结束。整条路线没有一条“往哪走”的现成指令，全靠“读传感器 → 判断 → 跳转”的循环自己找出来。'
            : ['<b>取指</b>：按 PC 的地址，从程序存储器取出这条指令，放进指令寄存器。', '<b>译码</b>：译码器看懂指令，决定接下来要用哪个部件。', '<b>执行</b>：读传感器、驱动电机，或者判断条件后改写 PC。'][st.phase], st.halted === 'crash' || st.halted === 'err' ? 'warn' : st.halted === 'ok' ? 'one' : '');
          ctx.flow(...(ph === 2 && name === 'LOAD' ? ['sense'] : []), ...(ph >= 0 && ph < 2 || isCond ? ['judge'] : []), ...(st.busy ? ['act'] : []));
          unwind += dt;
        },
      };
    },
  });

  LG.boot();
})();
