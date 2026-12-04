(() => {
  'use strict';
  const MN = window.MN;
  const h = MN.h;
  const OPTS = [['ok', '正常'], ['pend', '越限待确认'], ['alarm', '持续异常'], ['lost', '数据失联']];
  const AMP = { 'CH4-01': [.85, .9], 'CH4-02': [.8, .78], 'CO-01': [26, 24], 'T-01': [3.3, 3.1], 'V-01': [-1.15, -1.12] };
  const WHY = {
    'CH4-01': '整个工作面涌出的甲烷都随风流到达靠回风巷的这一端，浓度最高；甲烷又比空气轻，容易在顶板附近积聚。所以传感器装在这一端、靠近顶板。真实矿井还要在紧挨采空区的<b>回风隅角</b>另设甲烷传感器，本模型没有画出。',
    'CH4-02': '工作面的风流全部经回风巷排出，这里的读数反映整个工作面排出的甲烷有多少。',
    'CO-01': '一氧化碳可能来自煤的自燃、爆破后的炮烟、井下火灾或设备过热。回风巷汇集了工作面的全部风流，在这里监测能及早发现。',
    'T-01': '地温（围岩散热）、采煤机工作、煤层氧化放热都会让工作面升温。规程要求采掘工作面空气温度超过 26 °C 就要采取降温措施，超过 30 °C 必须停止作业。',
    'V-01': '风速太低，甲烷就排不出去；采煤工作面的风速要保持在 0.25～4 m/s 之间。风速监测是判断通风是否正常的直接证据。',
  };
  const trend = (live, id, span = 60, extra = {}) => {
    const s = MN.byId(id);
    MN.drawTrend(Object.assign({ s, hist: live.hist[id], t0: Math.max(0, live.sec - span), t1: Math.max(span, live.sec), rule: live.mon[id].rule, title: `${s.id} ${s.q} · ${s.loc}`, sub: `最近 ${span} 秒 · 每秒一次采样` }, extra));
  };

  /* 答题组件 */
  function Quiz(parent, items, { onShow, onNext, done } = {}) {
    const box = h('div', 'qbox');
    parent.appendChild(box);
    const res = [];
    let cur = -1;
    const prog = () => `<div class="prog">${items.map((_, k) => `<i class="${res[k] === true ? 'right' : res[k] === false ? 'wrong' : k === cur ? 'cur' : ''}"></i>`).join('')}</div>`;
    const Q = {
      res,
      wait(text) { box.innerHTML = `${prog()}<div class="q">${text}</div>`; },
      show(i) {
        cur = i;
        const it = items[i];
        box.innerHTML = `${prog()}<div class="q">${it.q}</div><div class="opts"></div><div class="fb"></div>`;
        const opts = box.querySelector('.opts'), fb = box.querySelector('.fb');
        const answer = typeof it.a === 'function' ? it.a() : it.a;
        const bs = it.opts.map(([k, label]) => {
          const b = h('button', '', label); b.type = 'button';
          b.onclick = () => {
            res[i] = k === answer;
            bs.forEach(([kk, bb]) => { bb.disabled = true; if (kk === answer) bb.classList.add('right'); else if (bb === b) bb.classList.add('wrong'); });
            box.querySelector('.prog').outerHTML = prog();
            fb.innerHTML = `${res[i] ? '✓ 正确。' : `✗ 正确答案是「${it.opts.find((o) => o[0] === answer)[1]}」。`}${typeof it.fb === 'function' ? it.fb() : it.fb}`;
            const last = i === items.length - 1;
            const nb = h('button', 'btn', last ? '查看结果' : '下一题'); nb.type = 'button'; nb.style.marginTop = '8px'; nb.style.width = '100%';
            nb.onclick = () => (last ? Q.finish() : onNext ? onNext(i + 1) : Q.show(i + 1));
            fb.appendChild(nb);
            if (it.after) it.after(res[i]);
          };
          opts.appendChild(b);
          return [k, b];
        });
        if (onShow) onShow(it, i);
      },
      finish() {
        cur = items.length;
        const n = res.filter(Boolean).length;
        box.innerHTML = `${prog()}<div class="q">完成：答对 <b>${n} / ${items.length}</b> 题。</div><div class="fb">${done ? done(n) : ''}</div>`;
      },
    };
    return Q;
  }

  /* ==================== 00 巷道与点位 ==================== */
  MN.chapter({
    short: '巷道与点位', title: '每个读数都有自己的位置', kicker: '监测点位 · 测量量 · 单位',
    view: 'all',
    explain: `<p>这是一个采煤工作面的通风系统模型。地面的主通风机装在回风井口，以抽出的方式工作：新鲜空气从<b>进风巷</b>流入，经过正在采煤的<b>采煤工作面</b>，再从<b>回风巷</b>排出。蓝色的小点就是风流。</p>
      <p>巷道墙上装着 5 个传感器，每一个都是一个<span class="key">监测点位</span>。读懂一个读数，要同时知道三件事：<b>它在哪里</b>（点位）、<b>测的是什么</b>（测量量）、<b>用什么单位</b>。同样是“1.0”，甲烷 1.0% 需要报警，风速 1.0 m/s 却很正常。</p>
      <p>编号把这三件事连起来：CH4-01 表示第 1 个甲烷传感器。传感器的信号经电缆送到<b>监控分站</b>，再传到地面的监控中心，汇成右侧的看板。</p>
      <p>点击三维场景里的传感器或右侧卡片，查看它的位置和报警条件，再完成下面的点位核对。</p>
      <p>本课件中的读数全部是<b>教学模拟数据</b>，报警数值参考《煤矿安全规程》的常用规定，只作课堂示例。真实的安全监控系统除了报警，还会在甲烷达到<b>断电浓度</b>时自动切断相关设备的电源，传感器断线时也会断电闭锁。</p>`,
    build(ctx) {
      const { ui, S } = ctx;
      ctx.flow('read');
      let sel = 'CH4-01';
      const live = MN.Live({ seed: 2 });
      live.runTo(40);
      const tags = ctx.sensorTags(live, { sel: () => sel });
      const sc = ui.sec('监测点位', '5 个');
      const cards = ui.cards(sc, { onPick: pick });
      const si = ui.sec('点位信息');
      const kv = ui.kv(si, [['id', '编号', 1], ['q', '测量量'], ['loc', '安装位置'], ['unit', '单位', 1], ['th', '报警条件'], ['why', '为什么装在这里']]);
      const qs = ui.sec('点位核对');
      const quiz = Quiz(qs, [
        { q: '回风巷里测<b>一氧化碳</b>的是哪个点位？', opts: [['CO-01', 'CO-01'], ['CH4-02', 'CH4-02'], ['T-01', 'T-01'], ['V-01', 'V-01']], a: 'CO-01', fb: '编号的字母部分就是测量量：CO 是一氧化碳，CH4 是甲烷，T 是温度，V 是风速。' },
        { q: '看板上 <b>CH4-01</b> 显示 0.35，它的单位是？', opts: [['%', '%（体积分数）'], ['ppm', 'ppm'], ['°C', '°C'], ['m/s', 'm/s']], a: '%', fb: '甲烷浓度用百分数表示，0.35% 表示每 100 份体积的空气中有 0.35 份是甲烷；一氧化碳含量很低，才用 ppm（百万分之一），24 ppm 就是 0.0024%。' },
        { q: '<b>V-01</b> 显示 1.25，下面哪个说法正确？', opts: [['a', '工作面风速 1.25 m/s'], ['b', '进风巷温度 1.25 °C'], ['c', '甲烷 1.25%，需要报警'], ['d', '一氧化碳 1.25 ppm']], a: 'a', fb: '同一个数字，换了点位和单位，意思完全不同。看读数时，点位、单位和状态必须对得上。' },
        { q: '为什么 <b>CH4-01</b> 装在采煤工作面靠近回风巷的一端？', opts: [['a', '工作面涌出的甲烷都随风流到这一端，甲烷又比空气轻，容易在顶板附近积聚'], ['b', '那里离监控分站最近'], ['c', '那里温度最高'], ['d', '方便工人抬头查看']], a: 'a', fb: '点位不是随便选的：要装在最可能先出现异常的地方。' },
      ], { done: (n) => (n === 4 ? '点位、测量量和单位都能对上了。下一章看这些读数怎样随时间变化。' : '可以点开对应的传感器卡片，再核对一遍编号、位置和单位。') });
      quiz.show(0);
      function pick(id) {
        sel = id;
        const s = MN.byId(id);
        S.focus(id);
        ctx.cap(`${s.id} · ${s.loc}`);
        kv.set('id', s.id); kv.set('q', s.q); kv.set('loc', s.loc + (id === 'CH4-01' ? '（靠回风巷一端）' : '')); kv.set('unit', s.unit);
        kv.set('th', `${s.dir > 0 ? '≥' : '<'} ${s.th} ${s.unit}（示例值）${{ 'CH4-01': '；≥ 1.5% 自动断电', 'CH4-02': '；同时自动断电' }[id] || ''}`); kv.set('why', WHY[id]);
      }
      pick('CH4-01');
      S.fly(S.views.all, .9);
      return {
        pick,
        update(dt) {
          live.update(dt); live.syncScene();
          cards.update(live, sel); tags();
          ctx.clock(live.t, '实时 · 模拟数据');
          trend(live, sel);
        },
      };
    },
  });

  /* ==================== 01 读数与趋势 ==================== */
  MN.chapter({
    short: '读数与趋势', title: '一个读数，还是一段趋势', kicker: '正常波动 · 尖峰 · 持续升高 · 关联变化',
    view: 'face',
    explain: `<p>传感器每秒送来一个读数。单看某一秒的读数，只能知道“此刻是多少”；把一段时间的读数连起来，才能看出<span class="key">趋势</span>：是在正常范围里上下波动，还是一直往上走。</p>
      <p>读数总会有小幅<b>正常波动</b>，来自风流的扰动和传感器本身的误差。<b>短时尖峰</b>可能来自传感器标校、电磁干扰，也可能是一次局部涌出，同样要记录并查明原因；<b>持续升高</b>则说明环境真的在变化。</p>
      <p>左侧按钮可以给选中的传感器制造一次事件。试试「风机停转」：风速先掉下去，过一会儿工作面甲烷和温度跟着上升，回风巷的甲烷也慢慢升高。<span class="key">几个点位互相印证</span>，比单个读数更能说明问题。真实矿井里主通风机一旦停转，受影响的地点必须立即停止作业、切断电源、撤出人员，不能只盯着读数。</p>
      <p>「线路断开」会让一个点位收不到数据。注意看卡片上的“最后更新”时间，以及三维场景里变红的电缆。</p>`,
    build(ctx) {
      const { ui, S } = ctx;
      ctx.flow('read', 'trend');
      let sel = 'CH4-01';
      const lg = { add() {} };
      const live = MN.Live({ seed: 4, onEvent: (s, type, t) => {
        const text = { pend: `${s.id} 越限，等待确认`, pendEnd: `${s.id} 回落，属于瞬时越限`, alarm: `${s.id} 越限持续 ${live.mon[s.id].rule.confirm} s，报警`, recover: `${s.id} 恢复正常`, lost: `${s.id} ${live.mon[s.id].rule.lostSec} s 无数据，判为失联`, back: `${s.id} 数据恢复` }[type];
        lg.add(t, text, { pend: 'pend', pendEnd: '', alarm: 'alarm', recover: 'ok', lost: 'lost', back: 'ok' }[type]);
      } });
      live.runTo(70);
      const tags = ctx.sensorTags(live, { sel: () => sel });
      const sc = ui.sec('看板');
      const cards = ui.cards(sc, { onPick: pick });
      const ls = ui.sec('事件记录');
      Object.assign(lg, ui.log(ls));
      const note = ui.note(ui.sec(''), '');
      ui.condTitle('播放');
      ui.seg({ label: '速度', options: [[1, '1×'], [3, '3×'], [6, '6×']], value: 1, onChange: (k) => { live.speed = k; } });
      ui.btns([['❚❚ 暂停 / ▶ 继续', () => { live.paused = !live.paused; }]]);
      MN.legend([['越限待确认', 'rgba(255,201,92,.5)'], ['报警', 'rgba(255,95,87,.55)'], ['失联', 'rgba(154,163,199,.5)']]);
      const inject = (type) => {
        const t0 = live.sec + 1;
        const s = MN.byId(sel);
        if (type === 'spike') { live.mine.add({ type: 'spike', id: sel, t0, dur: 3, amp: AMP[sel][0] }); lg.add(t0, `→ 模拟：${sel} 短时尖峰`, 'act'); }
        if (type === 'rise') { live.mine.add({ type: 'rise', id: sel, t0, rise: 8, hold: 40, fall: 12, amp: AMP[sel][1] }); lg.add(t0, `→ 模拟：${sel} 持续${s.dir > 0 ? '升高' : '降低'}`, 'act'); }
        if (type === 'fan') { live.mine.add({ type: 'fan', t0, dur: 70 }); lg.add(t0, '→ 模拟：主通风机停转 70 s', 'act'); }
        if (type === 'lost') { live.mine.add({ type: 'lost', id: sel, t0, dur: 25 }); lg.add(t0, `→ 模拟：${sel} 线路断开 25 s`, 'act'); }
      };
      ui.quick([['短时尖峰', () => inject('spike')], ['持续升高', () => inject('rise')], ['风机停转', () => { inject('fan'); sel = 'V-01'; S.fly(S.views.face); }], ['线路断开', () => inject('lost')]]);
      function pick(id) { sel = id; S.focus(id); ctx.cap(`选中 ${id}`); }
      return {
        pick,
        update(dt) {
          live.update(dt); live.syncScene();
          cards.update(live, sel); tags();
          ctx.clock(live.t, live.paused ? '已暂停' : `实时 × ${live.speed}`, live.paused);
          trend(live, sel, 90);
          const m = live.mon[sel], s = MN.byId(sel);
          const fan = live.mine.fanAt(live.t) > .1;
          let msg, cls = '';
          if (m.state === 'lost') { msg = `<b>${sel}</b> 已经 ${Math.round(m.age(live.sec))} 秒没有数据。看板不再显示旧读数，而是标为“数据失联”——没有数据，就不能说环境正常。`; cls = 'warn'; }
          else if (m.state === 'alarm') { msg = `<b>${sel}</b> 越限已经超过 ${m.rule.confirm} 秒，是<b>持续异常</b>。${fan ? '风速、甲烷、温度在同一时间段一起变化，几个点位互相印证。' : ''}`; cls = 'warn'; }
          else if (m.state === 'pend') { msg = `<b>${sel}</b> 刚刚越过报警值，已持续 ${m.ex} 秒。还要再看几秒：是瞬时尖峰，还是持续升高？`; cls = 'pend'; }
          else if (fan) msg = '主通风机停转：风速正在下降，留意工作面甲烷和温度接下来的变化。';
          else msg = `<b>${sel}</b> 读数在 ${MN.fmt(s, s.base)} ${s.unit} 附近小幅波动，属于正常波动。选一个事件按钮试试。`;
          note.set(msg, cls);
        },
      };
    },
  });

  /* ==================== 02 判断状态 ==================== */
  const SCN = [
    { t: 22, id: 'CH4-01', fb: '读数在 0.3% 左右小幅波动，离报警值 1.0% 还很远。' },
    { t: 41, id: 'CH4-01', fb: '读数刚越过 1.0%，只持续了 2 秒，还不能下结论。接着看：它很快回落，这是一次<b>瞬时尖峰</b>，不算持续异常。真实系统在越限的这一刻已经声光报警，值班员仍要记录并查明原因。' },
    { t: 80, id: 'CO-01', fb: '一氧化碳已经连续 20 多秒高于 24 ppm，而且没有回落的迹象，属于<b>持续异常</b>，应当报警并确认。' },
    { t: 106, id: 'V-01', fb: '卡片上的 1.2 m/s 看起来很正常，但它是 <b>15 秒前</b>的数据，之后再没有更新——这是<b>数据失联</b>。失联时不知道真实风速，绝不能当作正常。' },
    { t: 172, id: 'CH4-02', fb: '回风巷甲烷前一阵升高过，现在已回到 0.8% 以下并保持了好几秒，报警已经解除，恢复<b>正常</b>。' },
  ];
  MN.chapter({
    short: '判断状态', title: '正常、越限，还是失联', kicker: '情景判断 · 5 题',
    view: 'all',
    explain: `<p>值班员看看板时，要分清四种情况：</p>
      <p><span class="s-ok">正常</span>：读数在允许范围内波动。<br><span class="s-pend">越限待确认</span>：读数刚越过报警值，持续时间还很短，还不能判断是尖峰还是持续升高。<br><span class="s-alarm">持续异常</span>：越限持续超过了确认时长（这里是 10 秒），看板判为持续异常，值班员必须处置。<br><span class="s-lost">数据失联</span>：一段时间（这里是 8 秒）收不到新数据。</p>
      <p>这一章看板的<b>状态栏被遮住</b>了，你只能看读数、趋势曲线和“最后更新”时间。情景会自动播放，到了提问时刻会暂停，请判断被选中的点位此刻处于哪种状态。</p>
      <p>特别留意：失联时，卡片上可能还停着一个看起来很正常的旧数字。</p>`,
    build(ctx) {
      const { ui, S } = ctx;
      ctx.flow('trend');
      const live = MN.Live({ seed: 3 });
      live.mine.add({ type: 'spike', id: 'CH4-01', t0: 39, dur: 5, amp: .82 });
      live.mine.add({ type: 'rise', id: 'CO-01', t0: 52, rise: 6, hold: 70, fall: 12, amp: 25 });
      live.mine.add({ type: 'lost', id: 'V-01', t0: 92, dur: 40 });
      live.mine.add({ type: 'rise', id: 'CH4-02', t0: 125, rise: 8, hold: 22, fall: 8, amp: .74 });
      live.speed = 2;
      let sel = 'CH4-01', next = 0, asking = false;
      const reveal = new Set();
      const hide = (id) => !reveal.has(id);
      const tags = ctx.sensorTags(live, { sel: () => sel, hideState: hide, raw: hide });
      const qs = ui.sec('情景判断');
      const items = SCN.map((q) => ({
        q: `${MN.mmss(q.t)} · <b>${q.id}</b>（${MN.byId(q.id).q} · ${MN.byId(q.id).loc}）此刻处于哪种状态？`,
        opts: OPTS, a: () => live.mon[q.id].state, fb: q.fb,
        after: () => { reveal.add(q.id); },
      }));
      const quiz = Quiz(qs, items, {
        onShow: (it, i) => { sel = SCN[i].id; S.focus(sel); },
        onNext: (i) => { reveal.clear(); asking = false; next = i; live.paused = false; quiz.wait(`情景继续播放，第 ${i + 1} 题将在 ${MN.mmss(SCN[i].t)} 出现……`); },
        done: (n) => `${n >= 4 ? '判断很准确。' : '再看一遍讲解里的四种状态。'}关键是两条：越限要看<b>持续了多久</b>；失联要看<b>数据多久没更新</b>，旧数字不代表现在。下一章，你来设计确认和恢复规则。`,
      });
      quiz.wait(`情景播放中，第 1 题将在 ${MN.mmss(SCN[0].t)} 出现……`);
      const sc = ui.sec('看板', '状态栏已遮住');
      const cards = ui.cards(sc, { onPick: (id) => { sel = id; S.focus(id); }, hideState: hide, raw: hide });
      ui.condTitle('播放');
      ui.seg({ label: '速度', options: [[1, '1×'], [2, '2×'], [4, '4×']], value: 2, onChange: (k) => { live.speed = k; } });
      return {
        pick: (id) => { sel = id; S.focus(id); },
        update(dt) {
          if (!asking && next < SCN.length && live.t + dt * live.speed >= SCN[next].t) {
            live.runTo(SCN[next].t + .001); live.paused = true; asking = true; quiz.show(next);
          }
          live.update(dt); live.syncScene(hide);
          cards.update(live, sel); tags();
          ctx.clock(live.t, live.paused ? '已暂停 · 请判断' : `情景播放 × ${live.speed}`, live.paused);
          trend(live, sel, 60, { hideState: hide(sel), sub: hide(sel) ? '最近 60 秒 · 状态已遮住' : '最近 60 秒' });
          if (next >= SCN.length - 1 && quiz.res.length === SCN.length && live.t > 200) live.paused = true;
        },
      };
    },
  });

  /* ==================== 03 确认与恢复规则 ==================== */
  MN.chapter({
    short: '确认与恢复', title: '设计确认和恢复规则', kicker: '确认时长 · 回差 · 恢复延时 · 失联超时',
    view: 'face',
    explain: `<p>最简单的看板只做一件事：<b>读数超过报警值就报警，低于就解除</b>。右侧一开始用的就是这种规则。点「运行检验」，用一段 5 分钟的测试信号回放，看看它会出什么问题。</p>
      <p>测试信号里依次出现：三次只持续 1–3 秒的<b>尖峰</b>、一次真正的<b>持续升高</b>、升高后在 1.0% 上下<b>来回波动</b>的一段，最后是一次<b>断线</b>。</p>
      <p>你可以调整四条规则：<br><span class="key">确认时长</span>：越限持续多少秒才报警，用来过滤尖峰，但太长会报警太迟。<br><span class="key">恢复阈值</span>：读数降到多少以下才算回落。比报警值低一些，低出的这段差值叫<b>回差</b>，就不会因为读数在报警值附近波动而反复报警、解除。<br><span class="key">恢复保持</span>：低于恢复阈值要保持多少秒才解除报警。<br><span class="key">失联超时</span>：多少秒收不到数据就判为失联。</p>
      <p>目标是通过全部 5 项检验。通过后，你的规则会用到下一章的值班看板里。</p>
      <p><b>注意：</b>这里的“确认时长”只是看板上判断“持续异常”、要求值班员上报处置的分析规则。真实的煤矿安全监控系统中，甲烷一达到报警浓度就必须立即声光报警，达到断电浓度就必须自动断电，不允许设置延时。本章的恢复阈值 0.8% 也只是教学示例，不是规程里的复电浓度。</p>`,
    build(ctx) {
      const { ui, S } = ctx;
      ctx.flow('confirm');
      const s = MN.byId('CH4-01'), T = MN.TEST;
      const st = { confirm: 0, rec: 1.0, recSec: 0, lostSec: 0, t: 0, play: false };
      let res = null;
      const raw = MN.evaluate(MN.naiveRule(s));
      const rule = () => ({ th: s.th, confirm: st.confirm, rec: st.rec, recSec: st.recSec, lostSec: st.lostSec });
      const tag = S.tag(S.sensors['CH4-01'].pos.clone().add(new THREE.Vector3(0, .45, 0)), '', 'ok');
      MN.SENSORS.forEach((x) => S.setSensor(x.id, 'ok', false));
      const sr = ui.sec('检验结果', '未运行');
      const sc = h('div', 'score'); sr.appendChild(sc);
      const note = ui.note(sr, '先用初始规则运行一次检验。');
      const ls = ui.sec('回放记录');
      const lg = ui.log(ls);
      ui.condTitle(`规则 · ${s.id} 甲烷（报警值 ${s.th}%）`);
      const sl = {
        confirm: ui.slider({ label: '确认时长', min: 0, max: 30, value: 0, fmt: (v) => (v ? `${v} s` : '立即报警'), onInput: (v) => { st.confirm = v; run(); } }),
        rec: ui.slider({ label: '恢复阈值', min: .3, max: 1, step: .05, value: 1, fmt: (v) => `${v.toFixed(2)} %`, onInput: (v) => { st.rec = v; run(); } }),
        recSec: ui.slider({ label: '恢复保持', min: 0, max: 20, value: 0, fmt: (v) => (v ? `${v} s` : '立即解除'), onInput: (v) => { st.recSec = v; run(); } }),
        lostSec: ui.slider({ label: '失联超时', min: 0, max: 30, value: 0, fmt: (v) => (v ? `${v} s` : '不检测'), onInput: (v) => { st.lostSec = v; run(); } }),
      };
      const [playBtn] = ui.btns([['▶ 在巷道里回放', () => { if (st.t >= T.len) st.t = 0; st.play = !st.play; playBtn.textContent = st.play ? '❚❚ 暂停回放' : '▶ 在巷道里回放'; }]]);
      const preset = (o) => { Object.assign(st, o); Object.entries(o).forEach(([k, v]) => sl[k] && sl[k].set(v)); run(); };
      ui.quick([['只比较读数（初始）', () => preset({ confirm: 0, rec: 1, recSec: 0, lostSec: 0 })], ['运行检验', () => run(true)], ['参考规则', () => preset({ confirm: 10, rec: .8, recSec: 5, lostSec: 8 })]]);
      MN.legend([['越限待确认', 'rgba(255,201,92,.5)'], ['报警', 'rgba(255,95,87,.55)'], ['失联', 'rgba(154,163,199,.5)']]);
      const marks = [[T.spikes[0][0], '尖峰 ×3', 'rgba(255,201,92,.7)'], [T.ev[0], '持续升高', 'rgba(255,95,87,.7)'], [T.ev[0] + T.ev[1] + T.ev[2], '阈值附近波动', 'rgba(255,95,87,.5)'], [T.lost[0], '断线', 'rgba(154,163,199,.8)']];
      let ran = false;
      function run(force) {
        if (!ran && !force) return;
        ran = true;
        res = MN.evaluate(rule());
        const P = res.pass;
        const cell = (label, val, ok) => `<div class="${ok ? 'pass' : 'fail'}"><span>${label}</span><b>${val}</b></div>`;
        sc.innerHTML = cell('尖峰误报', `${res.falseAlarms} 次`, P.fa) + cell('报警延迟', res.delay == null ? '未报警' : `${res.delay} s`, P.delay)
          + cell('过早解除 / 反复报警', `${res.flaps} 次`, P.flap) + cell('失联识别', res.lostDelay == null ? '未识别' : `${res.lostDelay} s`, P.lost)
          + cell('报警能否解除', res.stuck ? '一直不解除' : '能解除', P.rec);
        const nPass = Object.values(P).filter(Boolean).length;
        sr.right(`${nPass} / 5 通过`);
        const tips = [];
        if (!P.fa) tips.push('<b>确认时长太短</b>：只持续 1–3 秒的尖峰也被当成了持续异常。');
        if (!P.delay) tips.push(res.delay == null ? '<b>没有报出持续升高</b>：确认时长太长了。' : `<b>报警太迟</b>：持续升高开始 ${res.delay} 秒后才报警，要求在 15 秒以内。`);
        if (!P.flap) tips.push('<b>恢复条件太松</b>：读数在 1.0% 上下波动时，报警被提前解除、又反复触发。把恢复阈值设得比报警值低一些（回差），或者要求低于恢复阈值保持几秒。');
        if (!P.lost) tips.push(res.lostDelay == null ? '<b>没有检测失联</b>：断线后看板一直停在最后一次读数，显示为“正常”——这是最危险的错误。' : `<b>失联发现太晚</b>：断线 ${res.lostDelay} 秒后才发现，要求在 10 秒以内。`);
        if (!P.rec) tips.push('<b>恢复阈值太低</b>：平时读数约 0.34%，恢复阈值比它还低，报警永远解除不了。');
        if (nPass === 5) { MN.userRule = rule(); note.set(`规则通过全部 5 项检验：越限 <b>${st.confirm} s</b> 确认报警，低于 <b>${st.rec.toFixed(2)}%</b> 保持 <b>${st.recSec} s</b> 解除，<b>${st.lostSec} s</b> 无数据判为失联。确认时长在“过滤尖峰”和“及时报警”之间取舍，回差和恢复保持让报警不来回跳。`, 'good'); }
        else note.set(tips.join('<br>'), 'warn');
        lg.clear();
        res.log.forEach((e) => {
          const text = { pend: '越限，等待确认', pendEnd: '回落（瞬时越限）', alarm: '报警', recover: '解除报警', lost: '判为失联', back: '数据恢复' }[e.type];
          lg.add(e.t, text, { pend: 'pend', alarm: 'alarm', recover: 'ok', lost: 'lost', back: 'ok' }[e.type] || '');
        });
      }
      return {
        update(dt) {
          if (st.play) { st.t = Math.min(T.len, st.t + dt * 12); if (st.t >= T.len) { st.play = false; playBtn.textContent = '▶ 重新回放'; } }
          const k = Math.floor(st.t);
          const vals = res ? res.vals : raw.vals;
          const states = res ? res.states : null;
          const v = vals[k];
          const state = states ? states[k] : 'ok';
          const lost = v == null;
          S.setSensor('CH4-01', state, lost);
          const shown = state === 'lost' ? null : (v != null ? v : vals.slice(0, k + 1).reverse().find((x) => x != null));
          tag.set(`<i>CH4-01</i><b>${MN.fmt(s, shown)}</b><small>%</small>`, state);
          S.env.gas = MN.clamp(((v ?? .34) - .45) / .8);
          ctx.clock(st.t, st.play ? '测试信号回放 × 12' : '测试信号');
          MN.drawTrend({ s, hist: vals.map((x, t) => ({ t, v: x, st: states ? states[t] : 'ok' })), t0: 0, t1: T.len, rule: rule(), cursor: st.t, marks, title: 'CH4-01 测试信号（5 分钟）', sub: res ? '色带 = 你的规则给出的状态' : '先运行检验' });
        },
        dispose() { tag.remove(); },
      };
    },
  });

  /* ==================== 04 值班看板 ==================== */
  MN.chapter({
    short: '值班看板', title: '值班：确认与恢复记录', kicker: '处置流程 · 异常确认与恢复记录',
    view: 'all',
    explain: `<p>现在由你来值班。系统会随机出现尖峰、持续异常、风机停转和线路断开，规则自动判断状态，但<b>每一次报警和失联都要值班员处理并留下记录</b>。</p>
      <p>处理流程：<br>① 报警出现 → 立即通知调度和现场，按规定停止作业、撤出人员；同时对照趋势曲线和相关点位分析原因，点<span class="key">确认报警</span>；<br>② 失联出现 → 相关区域按规定断电闭锁，通知调度，点<span class="key">派人检查线路</span>；<br>③ 读数回落到恢复条件、或数据恢复后，才能点<span class="key">登记恢复</span>。还没恢复时，这个按钮是灰的——不能为了让看板“好看”而提前复位。</p>
      <p>右下方的<b>异常确认、恢复记录</b>会记下每一次事件的点位、触发时间、确认时间、恢复时间和依据，可以复制出来交给老师。</p>
      <p>如果你在上一章通过了检验，甲烷点位会使用你设计的规则。</p>`,
    build(ctx) {
      const { ui, S } = ctx;
      ctx.flow('read', 'trend', 'confirm');
      let sel = 'CH4-01', ver = 0, nextEv = 14, evN = 0;
      const items = [];
      const ruleFor = (s) => (MN.userRule && s.id.startsWith('CH4') ? Object.assign({}, MN.userRule, { th: s.th }) : MN.defaultRule(s));
      const lg = { add() {} };
      const live = MN.Live({ seed: 5 + Math.floor(Math.random() * 50), rule: ruleFor, onEvent: (s, type, t) => {
        if (type === 'alarm') { items.push({ id: s.id, kind: 'alarm', t, cT: null, rT: null, ok: false }); lg.add(t, `${s.id} 报警`, 'alarm'); ver++; }
        if (type === 'lost') { items.push({ id: s.id, kind: 'lost', t, cT: null, rT: null, ok: false }); lg.add(t, `${s.id} 数据失联`, 'lost'); ver++; }
        if (type === 'recover' || type === 'back') { items.filter((x) => x.id === s.id && !x.rT && x.kind === (type === 'back' ? 'lost' : 'alarm')).forEach((x) => { x.ok = true; }); lg.add(t, `${s.id} ${type === 'back' ? '数据恢复' : '已满足恢复条件'}`, 'ok'); ver++; }
        if (type === 'pendEnd') lg.add(t, `${s.id} 瞬时越限，已回落`, '');
      } });
      live.runTo(6);
      const tags = ctx.sensorTags(live, { sel: () => sel });
      const sq = ui.sec('待处理', '0');
      const queue = h('div', 'queue'); sq.appendChild(queue);
      const sc = ui.sec('看板');
      const cards = ui.cards(sc, { onPick: pick });
      const ls = ui.sec('系统日志');
      Object.assign(lg, ui.log(ls));
      const sr = ui.sec('异常确认、恢复记录');
      const tbl = h('table', 'rec'); sr.appendChild(tbl);
      const stat = ui.kv(sr, [['n', '已闭环'], ['avg', '平均确认用时', 1]]);
      ui.btns([['复制记录', () => {
        const rows = [['点位', '类型', '触发', '确认', '恢复', '依据']].concat(items.map((x) => [x.id, x.kind === 'alarm' ? '持续异常' : '数据失联', MN.mmss(x.t), x.cT != null ? MN.mmss(x.cT) : '', x.rT != null ? MN.mmss(x.rT) : '', basis(x)]));
        const txt = rows.map((r) => r.join('\t')).join('\n');
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => lg.add(live.sec, '记录已复制', 'act'), () => lg.add(live.sec, '复制失败，请手动选中表格', ''));
      }]], sr);
      ui.condTitle('值班');
      ui.seg({ label: '速度', options: [[1, '1×'], [2, '2×'], [4, '4×']], value: 1, onChange: (k) => { live.speed = k; } });
      ui.btns([['❚❚ 暂停 / ▶ 继续', () => { live.paused = !live.paused; }]]);
      MN.legend([['越限待确认', 'rgba(255,201,92,.5)'], ['报警', 'rgba(255,95,87,.55)'], ['失联', 'rgba(154,163,199,.5)']]);
      function basis(x) {
        const r = live.mon[x.id].rule, s = MN.byId(x.id);
        return x.kind === 'alarm' ? `${s.dir > 0 ? '≥' : '<'}${r.th}${s.unit} 持续 ${r.confirm} s 报警；${s.dir > 0 ? '<' : '>'}${r.rec}${s.unit} 保持 ${r.recSec} s 恢复` : `${r.lostSec} s 无数据判为失联；数据恢复后解除`;
      }
      function act(x, what) {
        if (what === 'confirm') { x.cT = live.sec; lg.add(live.sec, `值班员确认：${x.id} ${x.kind === 'alarm' ? '报警属实' : '派人检查线路'}`, 'act'); if (x.kind === 'lost') { const e = live.mine.events.find((e) => e.type === 'lost' && e.id === x.id && live.sec >= e.t0 && live.sec < e.t0 + e.dur); if (e) e.dur = Math.min(e.dur, live.sec - e.t0 + 6); } }
        if (what === 'recover') { x.rT = live.sec; lg.add(live.sec, `值班员登记恢复：${x.id}`, 'ok'); }
        ver++;
      }
      let lastVer = -1, lastSec = -1;
      function render() {
        const open = items.filter((x) => x.rT == null);
        sq.right(String(open.length));
        queue.innerHTML = '';
        if (!open.length) queue.appendChild(h('div', 'empty', '暂无待处理事件。留意看板和趋势。'));
        open.forEach((x) => {
          const s = MN.byId(x.id);
          const d = h('div', 'qitem' + (x.kind === 'lost' ? ' lost' : ''), `<b>${x.id}</b> ${s.q} · ${s.loc} — ${x.kind === 'alarm' ? '持续异常' : '数据失联'}<br><span style="color:var(--mute)">${MN.mmss(x.t)} 触发 · 已 ${live.sec - x.t} s${x.cT != null ? ` · ${MN.mmss(x.cT)} 已确认` : ''}${x.ok ? ' · 已满足恢复条件' : ''}</span>`);
          const row = h('div', 'row');
          const b1 = h('button', '', x.kind === 'alarm' ? '确认报警' : '派人检查线路'); b1.type = 'button'; b1.disabled = x.cT != null; b1.onclick = () => act(x, 'confirm');
          const b2 = h('button', '', '登记恢复'); b2.type = 'button'; b2.disabled = !(x.ok && x.cT != null); b2.title = x.ok ? (x.cT == null ? '请先确认' : '') : '还没有满足恢复条件';
          b2.onclick = () => act(x, 'recover');
          const b3 = h('button', '', '查看'); b3.type = 'button'; b3.onclick = () => pick(x.id);
          row.append(b1, b2, b3); d.appendChild(row); queue.appendChild(d);
        });
        tbl.innerHTML = '<thead><tr><th>点位</th><th>类型</th><th>触发</th><th>确认</th><th>恢复</th></tr></thead><tbody>' + items.slice().reverse().map((x) => `<tr class="${x.rT == null ? 'open' : ''}" title="${basis(x)}"><td class="m">${x.id}</td><td>${x.kind === 'alarm' ? '持续异常' : '数据失联'}</td><td class="m">${MN.mmss(x.t)}</td><td class="m">${x.cT != null ? MN.mmss(x.cT) : '—'}</td><td class="m">${x.rT != null ? MN.mmss(x.rT) : '—'}</td></tr>`).join('') + '</tbody>';
        if (!items.length) tbl.innerHTML += '<tr><td colspan="5" class="m">还没有记录</td></tr>';
        const closed = items.filter((x) => x.rT != null);
        const conf = items.filter((x) => x.cT != null);
        stat.set('n', `${closed.length} / ${items.length}`);
        stat.set('avg', conf.length ? `${Math.round(conf.reduce((a, x) => a + x.cT - x.t, 0) / conf.length)} s` : '—');
      }
      function schedule() {
        const r = Math.random();
        const t0 = live.sec + 1;
        evN++;
        const pickS = (list) => list[Math.floor(Math.random() * list.length)];
        if (r < .28) { const id = pickS(['CH4-01', 'CH4-02', 'CO-01', 'T-01']); live.mine.add({ type: 'spike', id, t0, dur: 2 + Math.floor(Math.random() * 3), amp: AMP[id][0] }); }
        else if (r < .58) { const id = pickS(['CH4-01', 'CH4-02', 'CO-01', 'T-01']); live.mine.add({ type: 'rise', id, t0, rise: 8, hold: 30 + Math.random() * 30, fall: 12, amp: AMP[id][1] }); }
        else if (r < .8) { const id = pickS(MN.SENSORS.map((s) => s.id)); live.mine.add({ type: 'lost', id, t0, dur: 40 + Math.random() * 30 }); }
        else { live.mine.add({ type: 'fan', t0, dur: 50 + Math.random() * 20 }); lg.add(t0, '⚠ 主通风机停转（模拟）', 'alarm'); }
        nextEv = live.sec + 40 + Math.random() * 30;
      }
      function pick(id) { sel = id; S.focus(id); ctx.cap(`查看 ${id}`); }
      return {
        pick,
        update(dt) {
          live.update(dt);
          if (live.sec >= nextEv) schedule();
          live.syncScene();
          cards.update(live, sel); tags();
          if (ver !== lastVer || (live.sec !== lastSec && items.some((x) => x.rT == null))) { render(); lastVer = ver; lastSec = live.sec; }
          ctx.clock(live.t, live.paused ? '已暂停' : `值班中 × ${live.speed}`, live.paused);
          trend(live, sel, 90);
        },
      };
    },
  });

  MN.boot();
})();
