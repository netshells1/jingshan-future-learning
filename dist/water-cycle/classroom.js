'use strict';

const chapters = [
  {
    title: '地球上的水体',
    en: 'Water on Earth',
    body: [
      '地球上的水以<strong>海洋水</strong>为主，约占全球总水量的 96.5%。冰川、地下水、湖泊、河流、大气水汽和生物体内的水加在一起，大约只占 3.5%。',
      '<strong>淡水</strong>约 2.5%，其中近七成锁在两极与高山冰川里。河流、淡水湖和浅层地下水这些较易利用的部分，还不到淡水总量的 0.3%。',
      '点右侧水体列表，沙盘会标出对应位置。也请对比<strong>更新周期</strong>：大气水大约几天就换一轮，地下水往往要以百年、千年计。',
      '沙盘里的水一直在动：空中<strong>橙色亮点</strong>从海面飘向山地，云下<strong>雨丝</strong>落向海面和山坡，河面<strong>亮纹</strong>从山谷流回大海，前侧剖面的<strong>蓝色亮点</strong>是缓慢流动的地下水。'
    ],
    steps: ['对比海洋水与淡水的比例', '找到冰川、地下水、湖泊和河流', '比较各水体的更新周期'],
    flows: [],
    highlight: null
  },
  {
    title: '水的三态变化',
    en: 'Three states of water',
    body: [
      '水在<strong>固态（冰、雪）</strong>、<strong>液态</strong>和<strong>气态（水汽）</strong>之间转换。水循环正是靠这些相变推动的。',
      '海面、湖面吸收热量后<strong>汽化</strong>；水汽上升遇冷<strong>液化</strong>成云滴，高空更冷时可<strong>凝华</strong>成冰晶。冬半年山地积雪，暖季冰雪<strong>融化</strong>补给河流。',
      '用下方夏季 / 冬季切换，观察雪线升降；山顶积雪会随季节涨落。'
    ],
    steps: ['找到汽化（蒸发）发生的地方', '观察云的形成：液化与凝华', '切换到冬季，看降雪与积雪', '切回夏季，看冰雪融水'],
    flows: ['evap', 'precip', 'transpire'],
    highlight: 'glacier',
    extra: 'season'
  },
  {
    title: '海陆间循环',
    en: 'Sea–land cycle',
    body: [
      '海陆间循环连接海洋与陆地，是补给陆地淡水、让水资源能够再生的关键路径。',
      '大致顺序：① 蒸发 → ② 水汽输送 → ③ 降水 → ④ 地表径流 / ⑤ 下渗 → ⑥ 地下径流 → 回到海洋。',
      '点下方步骤逐个观察，或按<strong>分步演示</strong>自动播放。下渗和地下径流发生在地下：看沙盘<strong>前侧的剖面</strong>，雨水穿过土壤到达<strong>潜水面</strong>，再沿<strong>透水层</strong>缓慢流向海洋。',
      '空中的橙色流线表示<strong>看不见的水汽</strong>的输送方向；云本身由小水滴或冰晶组成，是水汽遇冷凝结的结果。'
    ],
    steps: ['顺着 ①–⑥ 走完海陆间循环', '在剖面里找到潜水面与含水层', '注意地下径流比地表径流慢得多'],
    flows: ['evap', 'transport', 'precip', 'runoff', 'infil', 'ground'],
    extra: 'sealand'
  },
  {
    title: '三类水循环',
    en: 'Three types of cycle',
    body: [
      '按空间范围，水循环常分成三类。点左上角的三种颜色图例，沙盘会单独高亮对应的循环路径。',
      '<strong class="k-sea">海上内循环</strong>（蓝）：海洋蒸发后，在海洋上空凝结并降回海面，参与水量最大。',
      '<strong class="k-sealand">海陆间循环</strong>（橙）：海洋与陆地之间的交换，使陆地水不断补充。沙盘上带编号的 ①–⑥ 都属于这一类。',
      '<strong class="k-land">陆地内循环</strong>（绿）：陆地上蒸发、植物蒸腾产生的水汽，仍降落回陆地，参与水量最小。山后内流区的河湖不入海，水只能靠蒸发离开。'
    ],
    steps: ['辨认三条色带各自经过哪些地方', '比较三类循环参与水量的大小', '找到内流河与内陆湖'],
    flows: ['evap', 'transport', 'precip', 'runoff', 'infil', 'ground', 'transpire']
  },
  {
    title: '下渗与地表径流',
    en: 'Infiltration vs runoff',
    body: [
      '雨水落到地面后，主要有三条去路：<strong>下渗</strong>进入土壤、沿坡形成<strong>地表径流</strong>，或被植被截留、在洼地积存（之后多半蒸发）。下渗多，径流就少，地下水补给也更充足。',
      '植被、土壤孔隙和缓坡有利于下渗；暴雨、陡坡和硬化地面则把更多水留在地表。',
      '对照实验：同一场 30 mm 雨，比较草地与硬化路面的去向。'
    ],
    steps: ['分别完成草地、硬化路面两次降雨', '记下径流 / 下渗 / 积存三组数字', '解释为什么硬化后更容易内涝'],
    flows: ['precip', 'runoff', 'infil'],
    extra: 'rain'
  },
  {
    title: '水循环的地理意义',
    en: 'Why the cycle matters',
    body: [
      '水循环把大气圈、水圈、岩石圈和生物圈串在一起。',
      '它维持全球水量的动态平衡：海洋蒸发出去的水，最终又以降水和径流回来。',
      '河流搬运泥沙与溶解物质；蒸发吸热、凝结放热，也参与高低纬之间的能量交换。流水还在上游侵蚀、在下游堆积，不断改写地表。淡水被使用后，也要靠循环才能更新。'
    ],
    steps: ['把“平衡、搬运、塑造、更新”对应到沙盘上的路径', '指出泥沙大致会在哪里堆积', '说明为什么淡水不是“用一点少一点”那么简单'],
    flows: ['evap', 'transport', 'precip', 'runoff', 'ground']
  },
  {
    title: '城市化与海绵城市',
    en: 'Urbanisation & sponge city',
    body: [
      '城市扩张把农田、绿地换成建筑和硬化路面：下渗减少、地表径流增加，雨水又经管网快速入河。',
      '结果常见是洪峰更高、来得更早，城市更容易内涝；地下水补给变少，枯水期流量下降，蒸发蒸腾减弱，局地也更干热。',
      '<strong>海绵城市</strong>用透水铺装、绿色屋顶、下沉绿地和雨水花园，让城区先吸、蓄、渗、净，需要时再缓慢释放。'
    ],
    steps: ['对照硬化路面实验里的径流增幅', '设想海绵设施会改变哪一条水量路径', '讨论：只加大排水管道够不够'],
    flows: ['precip', 'runoff', 'infil'],
    extra: 'rain'
  },
  {
    title: '人类活动的影响',
    en: 'Human impacts',
    body: [
      '人类对水循环干预最多的是地表径流，也能改变下渗、蒸发和降水。',
      '修水库可以削峰补枯，但库区水面扩大后蒸发增加；跨流域调水改写径流的空间分配；造林增加下渗与蒸腾；过量抽地下水会形成降落漏斗，沿海还可能海水入侵。',
      '沙盘里河谷出口处的水库，就是“拦蓄—释放”这一类调节。'
    ],
    steps: ['找到水库、河道与含水层', '说明过量抽取地下水可能带来什么后果', '想一想：跨流域调水改变的是哪个环节'],
    flows: ['runoff', 'infil', 'ground', 'evap'],
    highlight: null
  },
  {
    title: '水量平衡',
    en: 'Water balance',
    body: [
      '多年平均来看，全球水量收支是闭合的（单位：千 km³/年）：<strong>海洋</strong>蒸发 413 = 海上降水 373 + 径流入海 40；<strong>陆地</strong>降水 113 = 蒸发蒸腾 73 + 径流 40。',
      '海洋蒸发多于就地降水，多出的约 40 经水汽输送到陆地，数量上等于陆地汇入海洋的径流（地表 + 地下）。',
      '对一个流域：<strong>P = E + R + ΔS</strong>。P 降水，E 蒸散发，R 径流，ΔS 蓄水变化。多年平均 ΔS ≈ 0；内流区没有出流，P ≈ E。'
    ],
    steps: ['用右侧“各环节水量”核对：水汽输送 = 地表径流 + 地下径流', '用正文数字核对海洋与陆地两本账', '解释内流湖为什么会偏咸'],
    flows: ['evap', 'transport', 'precip', 'runoff', 'ground']
  },
  {
    title: '随堂检测',
    en: 'Check yourself',
    body: ['先读沙盘和右侧储量、水量，再作答。选错会给出简短说明。'],
    steps: [],
    flows: ['evap', 'transport', 'precip', 'runoff', 'infil', 'ground', 'transpire'],
    extra: 'quiz'
  },
  {
    title: '自由探索',
    en: 'Sandbox',
    body: [
      '这一节把视角、季节、云量和标注都交给你。',
      '可以试试：打开环节标注，看海陆间循环是否完整；再把速度调到 8×，看季节更替时雪线升降、河口流量变化。',
      '点右侧不同水体，检查自己是否还认得它们在沙盘上的位置。'
    ],
    steps: ['拖拽沙盘，把剖面和山顶都看一遍', '切换季节并观察雪线', '点选至少三种水体做高亮'],
    flows: ['evap', 'transport', 'precip', 'runoff', 'infil', 'ground', 'transpire']
  }
];

const stores = [
  { id: 'ocean', name: '海洋水', pct: 96.5, cycle: '2,500 年' },
  { id: 'glacier', name: '冰川与永久积雪', pct: 1.7, cycle: '9,700 年' },
  { id: 'ground', name: '地下水', pct: 1.7, cycle: '1,400 年' },
  { id: 'permafrost', name: '永冻土底冰', pct: 0.022, cycle: '10,000 年' },
  { id: 'lake', name: '湖泊水', pct: 0.013, cycle: '17 年' },
  { id: 'soil', name: '土壤水', pct: 0.0012, cycle: '1 年' },
  { id: 'atmos', name: '大气水', pct: 0.0009, cycle: '8 天' },
  { id: 'swamp', name: '沼泽水', pct: 0.0008, cycle: '5 年' },
  { id: 'river', name: '河流水', pct: 0.0002, cycle: '16 天' },
  { id: 'bio', name: '生物水', pct: 0.0001, cycle: '12 小时' }
];

const fluxes = [
  { id: 'evap', label: '海洋蒸发', value: 413, color: '#ffb347' },
  { id: 'transport', label: '水汽输送', value: 40, color: '#ffc56b' },
  { id: 'precip', label: '陆地降水', value: 113, color: '#7cc4ff' },
  { id: 'runoff', label: '地表径流', value: 37.6, color: '#4fb3d9' },
  { id: 'infil', label: '下渗补给', value: 13, color: '#86d0c0' },
  { id: 'ground', label: '地下径流', value: 2.4, color: '#5aa0e0' },
  { id: 'transpire', label: '植物蒸腾', value: 45, color: '#7ee07a' }
];

const surfaces = {
  grass: { name: '草地', values: [7, 18, 5], note: '草地截留和下渗都更多，沿坡流走的水较少。' },
  pavement: { name: '硬化路面', values: [23, 3, 4], note: '硬化路面几乎不透水，更多雨水变成地表径流。' }
};

const quiz = [
  {
    q: '全球水量占比最高的水体是？',
    options: ['冰川与永久积雪', '海洋水', '地下水'],
    answer: 1,
    why: '海洋水约占全球总水量的 96.5%。'
  },
  {
    q: '使陆地水不断得到补充的循环类型是？',
    options: ['海上内循环', '陆地内循环', '海陆间循环'],
    answer: 2,
    why: '海陆间循环把海洋水汽送到陆地，再以径流返回海洋。'
  },
  {
    q: '城市地面大面积硬化后，最常见的变化是？',
    options: ['下渗增加、径流减少', '地表径流增加、下渗减少', '地下径流显著增加'],
    answer: 1,
    why: '硬化阻隔下渗，雨水更快汇成地表径流，内涝风险上升。'
  },
  {
    q: '同一场 30 mm 雨，草地比硬化路面明显更多的是哪一项？',
    options: ['地表径流', '下渗', '水面蒸发总量'],
    answer: 1,
    why: '草地孔隙多，下渗约 18 mm；硬化路面几乎不透水，下渗只剩约 3 mm。'
  }
];

const $ = id => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const completed = new Set();

let sandbox = null;
let chapter = 0;
let playing = !reducedMotion.matches;
let speed = 1;
let day = 172;
let showLabels = true;
let showFlows = true;
let emphasis = null;
let cloudOpacity = 1;
const legendFlows = {
  sea: ['seaEvap', 'seaRain'],
  sealand: ['evap', 'transport', 'precip', 'runoff', 'infil', 'ground'],
  land: ['transpire', 'lakeEvap', 'inlandRain', 'inlandRiver']
};
let highlight = null;
let selected = 'grass';
let amount = 0;
let rainClock = null;
let seasonLock = null;
let folded = false;
let menuOpen = false;
let lang = 'zh';
let rpHidden = false;
let clock = 0;
let ambientClock = 0;
let seaLandStep = -1;
let stepPlaying = false;
let stepClock = 0;
const seaLandFlows = ['evap', 'transport', 'precip', 'runoff', 'infil', 'ground'];
let last = null;
let raf = null;
let quizState = quiz.map(() => ({ picked: -1 }));

const hoverInfo = {
  glacier: {
    zh: ['冰川与积雪', '固态水，淡水的主要储存形式。夏季消融，融水补给河流。'],
    en: ['Glaciers & Snow', 'Solid freshwater reservoir on alpine peaks; summer meltwater feeds rivers.']
  },
  soil: {
    zh: ['土壤层', '细颗粒的表层土，孔隙多。雨水先在这里下渗，再继续向下到达潜水面。'],
    en: ['Topsoil', 'Fine-grained surface soil with many pores; rain soaks in here first, then seeps down to the water table.']
  },
  watertable: {
    zh: ['潜水面', '地下饱和带的上界。下渗的水到达这里后，转为沿含水层横向流动；它在低处与地面相交，就出露成泉。'],
    en: ['Water Table', 'Top of the saturated zone; seepage turns sideways here and surfaces as a spring where it meets the ground.']
  },
  seabed: {
    zh: ['海床沉积物', '海水之下的细粒泥沙，由河流带来的泥沙和海洋生物遗骸慢慢沉积而成，下面是饱含海水的沉积层与深部岩层。'],
    en: ['Seabed Sediment', 'Fine mud and sand settled under the sea from rivers and marine life; saturated sediments and deep rock lie below.']
  },
  aquifer: {
    zh: ['透水层（含水层）', '疏松的砂砾沉积，能储水也能导水。地下水在这里缓慢地从补给区流向河床、泉口和海洋。'],
    en: ['Permeable Layer (Aquifer)', 'Loose sediments that store and slowly carry groundwater towards rivers, springs and the sea.']
  },
  impermeable: {
    zh: ['隔水层', '致密的黏土或页岩，水很难透过，托住上方含水层中的地下水。'],
    en: ['Impermeable Layer', 'Dense clay or shale that holds the groundwater above it.']
  },
  bedrock: {
    zh: ['基岩', '最底部的坚硬岩层，构成整个地质剖面的基底；岩石裂隙中也能储存少量地下水。'],
    en: ['Bedrock', 'Hard rock at the base of the section; its fractures can hold a little groundwater.']
  },
  basin: {
    zh: ['内陆盆地', '分水岭背后四周高、中间低的内流区。河水汇入湖泊后不再入海，只能靠蒸发离开。'],
    en: ['Inland Basin', 'A closed basin behind the divide; water reaching the lake leaves only by evaporation.']
  },
  reservoir: {
    zh: ['河谷水库', '在谷口拦蓄河水：丰水期蓄、枯水期放，削峰补枯；水面扩大也会增加蒸发。'],
    en: ['Valley Reservoir', 'Stores floods and releases water in dry spells; its open surface also adds evaporation.']
  },
  ocean: {
    zh: ['海洋', '地球上最大的水体，占全球总水量约 96.5%。近岸浅、远海深，受热蒸发向大气输送水汽。'],
    en: ['Ocean', 'Largest water reservoir (~96.5% of Earth water); evaporation supplies atmospheric moisture.']
  },
  coast: {
    zh: ['海岸带与沙滩', '衔接海洋与陆地的浅米色沙质过渡带，承接潮汐波浪并缓冲海水冲刷。'],
    en: ['Coastal Beach', 'Pale beige sandy transition belt linking shallow coastal waters and plains.']
  },
  farmland: {
    zh: ['平原农田', '地势平坦的耕作区，土壤疏松利于雨水下渗，作物通过蒸腾把水汽送回大气。'],
    en: ['Plain Farmland', 'Flat fields whose loose soil lets rain soak in; crops return vapour to the air by transpiration.']
  },
  village: {
    zh: ['村镇聚落', '平原上的房屋与道路。屋顶和硬化路面不透水，会减少下渗、增加地表径流。'],
    en: ['Village & Roads', 'Houses and roads; roofs and paving block infiltration and increase surface runoff.']
  },
  forest: {
    zh: ['山地森林', '深绿针叶林与浅绿阔叶林共同涵养水源，减缓坡面径流，并通过蒸腾调节局地湿度。'],
    en: ['Mountain Forest', 'Conifer and broadleaf woods slowing runoff, boosting infiltration, and transpiring vapor.']
  },
  mountain: {
    zh: ['连绵山地', '来自海洋的湿润气流在迎风坡被迫抬升、冷却凝结，形成较多降水；背风一侧降水明显减少。'],
    en: ['Mountain Range', 'Moist ocean air is forced up the windward slope, cools and rains out; the lee side stays drier.']
  },
  river: {
    zh: ['河流', '高山冰雪融水和山间溪流汇入谷口水库，出库后在平原上蜿蜒，下游变宽，在河口汇入大海。河流水约 16 天就更新一次。'],
    en: ['River', 'Snowmelt and mountain streams fill the valley reservoir; below it the river meanders across the plain and enters the sea.']
  },
  lake: {
    zh: ['内陆湖', '盆地中央的咸水湖。它没有出海口，水只能靠蒸发离开，盐分留在湖中越积越多，湖岸常见白色盐壳。'],
    en: ['Inland Lake', 'A salt lake with no outlet: water leaves only by evaporation, so salts accumulate and crust the shore.']
  },
  cloud: {
    zh: ['云层与大气水', '云由小水滴或冰晶组成。橙色流线表示看不见的水汽从海上吹向山地，在迎风坡抬升、冷却并形成降水。'],
    en: ['Clouds & Atmosphere', 'Clouds are droplets or ice crystals; the orange streams show invisible vapour moving from sea to mountains.']
  }
};

function updateHoverTip(region, x, y) {
  const tip = $('hoverTip');
  if (!tip) return;
  if (!region || !hoverInfo[region]) {
    tip.hidden = true;
    return;
  }
  const [title, desc] = hoverInfo[region][lang] || hoverInfo[region].zh;
  $('htTitle').textContent = title;
  $('htDesc').textContent = desc;
  tip.hidden = false;
  const pad = 16;
  const w = tip.offsetWidth || 260;
  const h = tip.offsetHeight || 76;
  let tx = x + 18;
  let ty = y + 18;
  if (tx + w + pad > window.innerWidth) tx = Math.max(pad, x - w - 18);
  if (ty + h + pad > window.innerHeight) ty = Math.max(pad, y - h - 18);
  tip.style.transform = `translate3d(${Math.round(tx)}px, ${Math.round(ty)}px, 0)`;
}

const regionSelect = $('region-select');
for (const [key, item] of Object.entries(hoverInfo)) regionSelect.add(new Option(item.zh[0], key));
regionSelect.addEventListener('change', () => {
  const rect = regionSelect.getBoundingClientRect();
  updateHoverTip(regionSelect.value, rect.left, rect.top);
});
function applyLang() {
  for (const option of regionSelect.options) option.textContent = option.value ? hoverInfo[option.value][lang][0] : (lang === 'en' ? 'Select a feature' : '选择地物');
  const en = lang === 'en';
  if ($('bLang')) $('bLang').textContent = en ? 'English' : '简体中文';
  if ($('bBack')) $('bBack').textContent = en ? '← Back' : '← 返回课程';
  if ($('fullscreen')) $('fullscreen').textContent = document.fullscreenElement
    ? (en ? 'Exit' : '退出大屏')
    : (en ? 'Full' : '大屏');
  if ($('brandSub')) $('brandSub').textContent = en
    ? 'Water Cycle 3D Sandbox — From ocean to alpine glaciers, and back'
    : '水循环三维沙盘 — 从远海到高山冰川，再回到海洋';
  const legs = document.querySelectorAll('#brandLegend span');
  if (legs.length === 3) {
    legs[0].textContent = en ? 'Oceanic Cycle' : '海上内循环';
    legs[1].textContent = en ? 'Sea–Land Cycle' : '海陆间循环';
    legs[2].textContent = en ? 'Terrestrial Cycle' : '陆地内循环';
  }
  if ($('creditLine')) $('creditLine').textContent = en
    ? 'Jingshan Future Learning · Hover terrain or strata for details'
    : '景山未来学习场 · 悬停沙盘区域可查看地层与水体说明';
  if ($('lpTitle')) $('lpTitle').textContent = en ? 'GLOBAL WATER STORES' : '全球水体储量';
  if ($('fluxTitle')) $('fluxTitle').textContent = en ? 'WATER FLUXES' : '各环节水量';
  if ($('cloudLabel')) $('cloudLabel').textContent = en ? 'Cloud Opacity' : '云层透明度';
  if ($('bLabels')) $('bLabels').textContent = en ? 'Labels L' : '环节标注 L';
  if ($('bFlows')) $('bFlows').textContent = en ? 'Flows F' : '流向显示 F';
  if ($('bReset')) $('bReset').textContent = en ? 'Reset R' : '复位视角 R';
  queue();
}

function logWidth(pct) {
  const min = Math.log10(8e-5);
  const max = Math.log10(100);
  return ((Math.log10(Math.max(pct, 8e-5)) - min) / (max - min) * 100).toFixed(1) + '%';
}

function seasonOf(d) {
  const n = ((d - 1) % 365 + 365) % 365;
  if (seasonLock === 'winter') return { name: '冬季', key: 'winter', t: 0.08 };
  if (seasonLock === 'summer') return { name: '夏季', key: 'summer', t: 0.72 };
  if (n < 80) return { name: '冬季', key: 'winter', t: 0.05 + n / 800 };
  if (n < 172) return { name: '春季', key: 'spring', t: 0.35 + (n - 80) / 400 };
  if (n < 266) return { name: '夏季', key: 'summer', t: 0.72 };
  if (n < 355) return { name: '秋季', key: 'autumn', t: 0.48 };
  return { name: '冬季', key: 'winter', t: 0.1 };
}

function climate(season) {
  const t = season.t;
  const sea = Math.round(16 + 12 * t);
  const plain = Math.round(8 + 22 * t);
  const peak = Math.round(-14 + 18 * t);
  const snow = peak > 1 ? '高于山顶' : peak > -4 ? '近山顶' : '降至山腰';
  const flow = Math.round(320 + 880 * t);
  const gw = Math.round(980 + 80 * (1 - t) + (selected === 'grass' ? 20 : -30));
  return { sea, plain, peak, snow, flow, gw };
}

stores.forEach(item => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'st';
  btn.dataset.id = item.id;
  btn.innerHTML = `<span>${item.name}</span><i><b style="width:${logWidth(item.pct)}"></b><s>${item.pct}</s></i><em>${item.cycle}</em>`;
  btn.addEventListener('click', () => setHighlight(item.id));
  $('lp').append(btn);
});

fluxes.forEach((item, index) => {
  const row = document.createElement('div');
  row.className = 'fb';
  row.dataset.id = item.id;
  const w = Math.max(1.5, item.value / 413 * 100).toFixed(1) + '%';
  row.innerHTML = `<em>${['①', '②', '③', '④', '⑤', '⑥', '⑦'][index]}</em><span>${item.label}</span><i><b style="width:${w};background:${item.color}"></b></i><s>${Number.isInteger(item.value) ? item.value : item.value.toFixed(1)}</s>`;
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.title = '点击强调这一过程，再点一次恢复';
  row.addEventListener('click', () => setEmphasis('flow:' + item.id, [item.id]));
  row.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      row.click();
    }
  });
  $('flux').append(row);
});

let emphasisKey = null;
function setEmphasis(key, ids) {
  if (emphasisKey === key) {
    emphasisKey = null;
    emphasis = null;
  } else {
    emphasisKey = key;
    emphasis = ids;
    if (!showFlows) toggleFlows(true);
  }
  for (const row of $('flux').children) {
    const on = emphasisKey === 'flow:' + row.dataset.id || Boolean(emphasis && emphasisKey && emphasisKey.startsWith('legend:') && emphasis.includes(row.dataset.id));
    row.classList.toggle('emph', on);
    row.classList.toggle('dim', Boolean(emphasisKey) && !on);
  }
  for (const span of document.querySelectorAll('#brandLegend span')) {
    const on = emphasisKey === 'legend:' + span.className.split(' ')[0];
    span.classList.toggle('on', on);
    span.classList.toggle('dim', Boolean(emphasisKey) && !on);
  }
  queue();
}
for (const span of document.querySelectorAll('#brandLegend span')) {
  const kind = span.className.split(' ')[0];
  span.tabIndex = 0;
  span.setAttribute('role', 'button');
  span.addEventListener('click', () => setEmphasis('legend:' + kind, legendFlows[kind]));
  span.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      span.click();
    }
  });
}
function toggleFlows(force) {
  showFlows = typeof force === 'boolean' ? force : !showFlows;
  $('bFlows')?.classList.toggle('on', showFlows);
  $('bFlows')?.setAttribute('aria-pressed', String(showFlows));
  queue();
}

function setHighlight(id) {
  highlight = highlight === id ? null : id;
  for (const btn of $('lp').querySelectorAll('.st')) {
    btn.classList.toggle('on', btn.dataset.id === highlight);
  }
  queue();
}

function renderLesson() {
  const ch = chapters[chapter];
  $('lNum').textContent = String(chapter + 1).padStart(2, '0');
  $('lTitle').textContent = ch.title;
  $('lSub').textContent = ch.en;
  $('bPrev').disabled = chapter === 0;
  $('bNext').disabled = chapter === chapters.length - 1;
  for (const btn of document.querySelectorAll('#lMenu [data-ch]')) {
    btn.classList.toggle('on', Number(btn.dataset.ch) === chapter);
  }
  $('lesson').innerHTML = `<div class="body">${ch.body.map(p => `<p>${p}</p>`).join('')}</div>`;
  $('steps').innerHTML = ch.steps.length
    ? `<ol class="steps">${ch.steps.map(s => `<li>${s}</li>`).join('')}</ol>`
    : '';
  $('quizBox').hidden = ch.extra !== 'quiz';
  $('acts').hidden = !ch.extra || ch.extra === 'quiz';
  if (ch.extra === 'season') renderSeason();
  if (ch.extra === 'rain') renderRain();
  if (ch.extra === 'sealand') renderSealand();
  if (ch.extra === 'quiz') renderQuiz();
  renderDiagram();
  $('lpSec').hidden = chapter !== 0 && chapter !== 10;
  for (const row of $('flux').children) {
    const on = !ch.flows.length || ch.flows.includes(row.dataset.id);
    row.classList.toggle('active', on);
    row.style.opacity = on ? '1' : '.42';
  }
}

function renderSeason() {
  $('acts').hidden = false;
  $('acts').innerHTML = `
    <div class="season-row">
      <button type="button" data-season="summer">夏季</button>
      <button type="button" data-season="winter">冬季</button>
    </div>
    <p class="note">冬季雪线下降、山顶积雪扩大；夏季雪线上升，冰雪融水补给河流。</p>`;
  for (const btn of $('acts').querySelectorAll('[data-season]')) {
    const key = seasonOf(day).key === 'winter' ? 'winter' : 'summer';
    btn.classList.toggle('on', btn.dataset.season === (seasonLock || (key === 'winter' ? 'winter' : 'summer')));
    btn.addEventListener('click', () => {
      seasonLock = btn.dataset.season;
      if (seasonLock === 'winter') day = 20;
      else day = 200;
      queue();
      renderSeason();
    });
  }
}

function renderRain() {
  const grassDone = completed.has('grass');
  const paveDone = completed.has('pavement');
  const cell = (id, i) => completed.has(id) ? surfaces[id].values[i] : '—';
  $('acts').hidden = false;
  $('acts').innerHTML = `
    <div class="segmented" role="group" aria-label="选择地表">
      <button type="button" data-surface="grass" aria-pressed="${selected === 'grass'}">草地</button>
      <button type="button" data-surface="pavement" aria-pressed="${selected === 'pavement'}">硬化路面</button>
    </div>
    <div class="rain-depth"><span>每次模拟降雨</span><strong>30 <small>mm</small></strong></div>
    <div class="actions">
      <button class="primary" id="startRain" type="button">开始降雨</button>
      <button id="replayRain" type="button" ${amount ? '' : 'disabled'}>重播</button>
    </div>
    <table class="cmp">
      <thead><tr><th>去向</th><th>草地</th><th>硬化路面</th></tr></thead>
      <tbody>
        <tr><th>地表径流</th><td>${cell('grass', 0)}</td><td>${cell('pavement', 0)}</td></tr>
        <tr><th>下渗</th><td>${cell('grass', 1)}</td><td>${cell('pavement', 1)}</td></tr>
        <tr><th>截留与积存</th><td>${cell('grass', 2)}</td><td>${cell('pavement', 2)}</td></tr>
        <tr><th>合计</th><td>${grassDone ? 30 : '—'}</td><td>${paveDone ? 30 : '—'}</td></tr>
      </tbody>
    </table>
    <p class="note">${completed.size === 2
      ? '草地 18 mm 下渗中，有一部分会继续补给地下水；硬化路面径流 23 mm，向下补给很少。'
      : surfaces[selected].note}</p>`;
  for (const btn of $('acts').querySelectorAll('[data-surface]')) {
    btn.addEventListener('click', () => {
      selected = btn.dataset.surface;
      amount = completed.has(selected) ? 1 : 0;
      rainClock = null;
      renderRain();
      queue();
    });
  }
  $('startRain').addEventListener('click', runRain);
  $('replayRain').addEventListener('click', runRain);
  renderDiagram();
}

function renderSealand() {
  $('acts').hidden = false;
  const names = ['蒸发', '水汽输送', '降水', '地表径流', '下渗', '地下径流'];
  const btns = names.map((name, i) =>
    `<button type="button" data-step="${i}" class="${seaLandStep === i ? 'on' : ''}" title="${name}">${i + 1}</button>`
  ).join('');
  $('acts').innerHTML = `
    <div class="step-row">
      <span>分步观察</span>
      ${btns}
      <button type="button" id="bStepPlay" class="primary sm">${stepPlaying ? '停止' : '▶ 分步演示'}</button>
    </div>
    <p class="note">${seaLandStep < 0
      ? '点 1–6 只看一个环节，或按分步演示自动走完海陆间循环。'
      : `当前：${['①', '②', '③', '④', '⑤', '⑥'][seaLandStep]} ${names[seaLandStep]}`}</p>`;
  for (const btn of $('acts').querySelectorAll('[data-step]')) {
    btn.addEventListener('click', () => {
      stepPlaying = false;
      seaLandStep = Number(btn.dataset.step);
      renderSealand();
      queue();
    });
  }
  $('bStepPlay').addEventListener('click', () => {
    stepPlaying = !stepPlaying;
    if (stepPlaying && seaLandStep < 0) seaLandStep = 0;
    stepClock = 0;
    renderSealand();
    queue();
  });
  syncSealandDiagram();
}

const DG = { o: '#e08a3c', b: '#4a8fd6', g: '#4f9f4a' };

function dgDefs() {
  const marker = (id, c) => `<marker id="${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${c}"/></marker>`;
  return `<defs>
    <linearGradient id="dgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4e6f6"/><stop offset="1" stop-color="#f4f1f1"/></linearGradient>
    <linearGradient id="dgSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fcbe6"/><stop offset="1" stop-color="#4a7ec2"/></linearGradient>
    ${marker('dgAo', DG.o)}${marker('dgAb', DG.b)}${marker('dgAg', DG.g)}
  </defs>`;
}

function dgCloud(x, y, fill = '#fff', stroke = '#b9bfd0', s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}" stroke="${stroke}" stroke-width="1">
    <ellipse cx="-11" cy="3" rx="10" ry="7"/><ellipse cx="11" cy="3" rx="10" ry="7"/><ellipse cx="0" cy="-3" rx="10" ry="9"/>
    <path d="M-17 8 H17" stroke="${fill}" stroke-width="4"/></g>`;
}

function dgScene() {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = i * Math.PI / 4;
    return `<line x1="${(30 + Math.cos(a) * 15).toFixed(1)}" y1="${(30 + Math.sin(a) * 15).toFixed(1)}" x2="${(30 + Math.cos(a) * 20).toFixed(1)}" y2="${(30 + Math.sin(a) * 20).toFixed(1)}" stroke="#f2c55c" stroke-width="1.6" stroke-linecap="round"/>`;
  }).join('');
  const tree = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-1" y="0" width="2" height="5" fill="#7a5a44"/><path d="M0 -13 L6 1 H-6 Z" fill="#5f9a52"/></g>`;
  return `${dgDefs()}
    <rect width="320" height="210" fill="url(#dgSky)"/>
    <circle cx="30" cy="30" r="11" fill="#f7d57a"/>${rays}
    <rect x="0" y="148" width="150" height="62" fill="url(#dgSea)"/>
    <path d="M0 149 q9 -4 18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t6 0" fill="none" stroke="#fff" stroke-width="1.4" opacity=".85"/>
    <path d="M150 210 V150 L170 146 L195 128 L222 92 L238 66 L250 74 L262 92 L282 124 L320 119 V210 Z" fill="#b8c07d"/>
    <path d="M150 176 C210 172 262 166 320 161 V171 C262 176 210 182 150 186 Z" fill="#a8cf73"/>
    <path d="M150 186 C210 182 262 176 320 171 V210 H150 Z" fill="#a6a87e"/>
    <path d="M229 78 L238 66 L250 74 L245 80 L238 75 L233 81 Z" fill="#ece5d6"/>
    <path d="M150 165 C200 158 252 150 320 146" fill="none" stroke="#5b7fc6" stroke-width="1.3" stroke-dasharray="4 3"/>
    <ellipse cx="299" cy="121" rx="17" ry="3.6" fill="#86c4df"/>
    ${tree(199, 122)}${tree(207, 117)}${tree(215, 109)}${tree(190, 130)}
    <text class="lb-sea" x="64" y="196" text-anchor="middle" font-size="12">海洋</text>
    <text class="lb-land" x="292" y="200" text-anchor="middle" font-size="12">陆地</text>`;
}

const dgArrow = (d, c, cls = '') => `<path class="${cls}" d="${d}" fill="none" stroke="${DG[c]}" stroke-width="2.2" stroke-dasharray="5 4" stroke-linecap="round" marker-end="url(#dgA${c})"/>`;

const SEALAND_PATHS = [
  { d: 'M72 146 L72 100', t: [26, 124], n: '① 蒸发' },
  { d: 'M94 80 Q150 52 202 52', t: [112, 56], n: '② 水汽输送' },
  { d: 'M213 62 L222 104', t: [228, 84], n: '③ 降水' },
  { d: 'M215 112 Q198 140 161 150', t: [108, 132], n: '④ 地表径流' },
  { d: 'M197 140 L197 164', t: [203, 160], n: '⑤ 下渗' },
  { d: 'M234 177 Q190 182 138 177', t: [164, 199], n: '⑥ 地下径流' }
];

function sealandSvg() {
  const steps = SEALAND_PATHS.map((p, i) =>
    `<g class="stp" data-s="${i}">${dgArrow(p.d, 'o')}<text x="${p.t[0]}" y="${p.t[1]}">${p.n}</text></g>`
  ).join('');
  return `<svg class="schematic" id="slSvg" viewBox="0 0 320 210" role="img" aria-label="海陆间循环示意">
    ${dgScene()}${dgCloud(78, 84)}${dgCloud(212, 50, '#c9ccd8', '#a7acbd')}${steps}</svg>`;
}

function syncSealandDiagram() {
  const svg = $('slSvg');
  if (!svg) return;
  svg.classList.toggle('stepping', seaLandStep >= 0);
  for (const g of svg.querySelectorAll('.stp')) g.classList.toggle('on', Number(g.dataset.s) === seaLandStep);
}

function cyclesSvg() {
  const t = (x, y, s, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
  return `<svg class="schematic" viewBox="0 0 320 210" role="img" aria-label="三类水循环比较">
    ${dgScene()}
    ${dgCloud(31, 94, '#fff', '#b9bfd0', 0.8)}${dgCloud(92, 84)}${dgCloud(214, 50)}${dgCloud(298, 90, '#fff', '#b9bfd0', 0.8)}
    ${dgArrow('M22 146 L22 106', 'b')}${dgArrow('M40 106 L40 144', 'b')}${t(46, 132, '海面蒸发')}
    ${dgArrow('M92 146 L92 102', 'o')}${t(98, 118, '蒸发')}
    ${dgArrow('M110 78 Q160 54 202 52', 'o')}${t(124, 58, '水汽输送')}
    ${dgArrow('M215 62 L223 104', 'o')}${t(229, 86, '降水')}
    ${dgArrow('M215 113 Q198 140 161 150', 'o')}${t(150, 166, '地表径流', 'middle')}
    ${dgArrow('M197 140 L197 163', 'o')}${t(203, 159, '下渗')}
    ${dgArrow('M234 177 Q190 182 138 177', 'o')}${t(164, 199, '地下径流')}
    ${dgArrow('M207 106 L207 78', 'g')}${t(202, 80, '植物蒸腾', 'end')}
    ${dgArrow('M290 118 L290 101', 'g')}${dgArrow('M306 100 L306 116', 'g')}
    ${t(298, 76, '湖面蒸发', 'middle')}${t(298, 136, '内陆湖', 'middle')}
  </svg>`;
}

function meaningSvg() {
  const mark = (x, y, n) => `<g><circle cx="${x}" cy="${y}" r="8" fill="#2d3440"/><text x="${x}" y="${y + 3.6}" text-anchor="middle" style="fill:#fff;font-size:10px">${n}</text></g>`;
  return `<svg class="schematic" viewBox="0 0 320 210" role="img" aria-label="水循环的地理意义">
    ${dgScene()}${dgCloud(78, 84)}${dgCloud(212, 50, '#c9ccd8', '#a7acbd')}
    ${SEALAND_PATHS.map(p => dgArrow(p.d, 'o')).join('')}
    ${dgArrow('M207 106 L207 80', 'g')}
    <text x="80" y="128" style="fill:${DG.b}">蒸发吸热</text>
    <text x="232" y="36" style="fill:${DG.o}">凝结放热</text>
    <path d="M244 88 L250 100 L256 88" fill="none" stroke="#6f6a55" stroke-width="1.6"/>
    ${mark(150, 76, '①')}${mark(40, 140, '②')}${mark(266, 100, '③')}${mark(300, 106, '④')}
  </svg>`;
}

function phaseSvg() {
  const winter = seasonOf(day).key === 'winter';
  const active = winter ? ['vap', 'dep', 'frz'] : ['melt', 'vap', 'cond'];
  const P = { gas: [150, 40], sol: [48, 200], liq: [252, 200] };
  const R = 31;
  const pairs = [
    ['sol', 'liq', 'melt', '熔化', 'frz', '凝固'],
    ['liq', 'gas', 'vap', '汽化', 'cond', '液化'],
    ['sol', 'gas', 'sub', '升华', 'dep', '凝华']
  ];
  const heat = { melt: 1, vap: 1, sub: 1, frz: 0, cond: 0, dep: 0 };
  const arrows = pairs.map(([a, b, f, fn, r, rn]) => {
    const [ax, ay] = P[a];
    const [bx, by] = P[b];
    const len = Math.hypot(bx - ax, by - ay);
    const dx = (bx - ax) / len;
    const dy = (by - ay) / len;
    const nx = -dy;
    const ny = dx;
    const seg = (id, name, sign, from, to) => {
      const on = active.includes(id);
      const c = on ? (heat[id] ? '#7cc4ff' : '#ffb347') : 'rgba(190,200,212,.42)';
      const o = sign * 7;
      const x1 = from[0] + (to[0] - from[0]) / len * (R + 4) + nx * o;
      const y1 = from[1] + (to[1] - from[1]) / len * (R + 4) + ny * o;
      const x2 = to[0] - (to[0] - from[0]) / len * (R + 8) + nx * o;
      const y2 = to[1] - (to[1] - from[1]) / len * (R + 8) + ny * o;
      const mx = (ax + bx) / 2 + nx * sign * 27;
      const my = (ay + by) / 2 + ny * sign * 27;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="${on ? 2.4 : 1.6}" marker-end="url(#ph${on ? (heat[id] ? 'b' : 'o') : 'g'})"/>
        <text x="${mx.toFixed(1)}" y="${(my - 2).toFixed(1)}" text-anchor="middle" font-size="11" fill="${on ? '#eef3f7' : '#8796a3'}" font-weight="${on ? 600 : 400}">${name}</text>
        <text x="${mx.toFixed(1)}" y="${(my + 11).toFixed(1)}" text-anchor="middle" font-size="10" fill="${on ? c : '#8796a3'}">${heat[id] ? '吸热' : '放热'}</text>`;
    };
    return seg(f, fn, -1, P[a], P[b]) + seg(r, rn, 1, P[b], P[a]);
  }).join('');
  const mk = (id, c) => `<marker id="${id}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${c}"/></marker>`;
  const node = (k, label, stroke, dash = '') => `<circle cx="${P[k][0]}" cy="${P[k][1]}" r="${R}" fill="rgba(255,255,255,.04)" stroke="${stroke}" stroke-width="1.4" ${dash}/>
    <text x="${P[k][0]}" y="${P[k][1] + 4}" text-anchor="middle" font-size="11" fill="#e8eef2">${label}</text>`;
  return `<svg class="phase" viewBox="0 0 300 240" role="img" aria-label="水的三态变化">
    <defs>${mk('phb', '#7cc4ff')}${mk('pho', '#ffb347')}${mk('phg', 'rgba(190,200,212,.6)')}</defs>
    ${arrows}
    ${node('gas', '气态 水汽', '#cfd8e2', 'stroke-dasharray="4 3"')}${node('sol', '固态 冰·雪', '#e8eef2')}${node('liq', '液态 水', '#6fb6dd')}
  </svg>`;
}

function hydroCurve(R, tp, a = 3) {
  const f = t => Math.pow(t / tp, a) * Math.exp(a * (1 - t / tp));
  let area = 0;
  for (let t = 0; t <= 48; t += 0.05) area += f(t) * 0.05;
  const peak = R / area;
  return { peak, tp, q: t => peak * f(t) };
}

function hydroSvg(series, rain = 30) {
  const X = t => 34 + t / 16 * 276;
  const ymax = Math.max(...series.map(s => s.c.peak)) * 1.18;
  const Y = q => 128 - q / ymax * 96;
  const paths = series.map(s => {
    const pts = [];
    for (let t = 0; t <= 16; t += 0.2) pts.push(`${X(t).toFixed(1)},${Y(s.c.q(t)).toFixed(1)}`);
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${s.color}" stroke-width="${s.on ? 2.4 : 1.5}" ${s.dash ? 'stroke-dasharray="4 3"' : ''} opacity="${s.on ? 1 : 0.65}"/>`;
  }).join('');
  const ticks = [0, 4, 8, 12, 16].map(h => `<text x="${X(h)}" y="142" text-anchor="middle">${h}h</text>`).join('');
  return `<svg class="hydro" viewBox="0 0 320 148" role="img" aria-label="流量过程线">
    <rect x="${X(0)}" y="10" width="${X(1) - X(0)}" height="16" fill="rgba(111,182,221,.55)"/>
    <text x="${X(1) + 4}" y="22">雨 ${rain} mm / 1 h</text>
    <line x1="34" y1="128" x2="312" y2="128" stroke="rgba(232,238,242,.18)"/>
    <line x1="34" y1="30" x2="34" y2="128" stroke="rgba(232,238,242,.18)"/>
    <text x="30" y="36" text-anchor="end">流量</text>
    ${paths}${ticks}
  </svg>
  <div class="hg-l">${series.map(s => `<div class="${s.on ? 'on' : ''}"><b style="background:${s.color}"></b>${s.name} · 洪峰 ${s.c.peak.toFixed(1)} mm/h · 峰现 ${s.c.tp.toFixed(1)} h</div>`).join('')}</div>`;
}

const SPLIT_COLORS = { store: '#9ad07a', infil: '#8fd0bd', runoff: '#5aa6d6' };

function splitHtml() {
  return `<div class="split-bar" id="splitBar"><i data-k="store" style="background:${SPLIT_COLORS.store}"></i><i data-k="infil" style="background:${SPLIT_COLORS.infil}"></i><i data-k="runoff" style="background:${SPLIT_COLORS.runoff}"></i></div>
    <div class="split-l" id="splitL"></div>`;
}

function updateSplit() {
  const bar = $('splitBar');
  if (!bar) return;
  const [runoff, infil, store] = surfaces[selected].values;
  const k = completed.has(selected) ? 1 : amount;
  const w = { store: store / 30 * 100 * k, infil: infil / 30 * 100 * k, runoff: runoff / 30 * 100 * k };
  for (const i of bar.children) i.style.width = w[i.dataset.k].toFixed(1) + '%';
  $('splitL').innerHTML = k > 0
    ? `<span><b style="background:${SPLIT_COLORS.store}"></b>截留与积存 ${Math.round(w.store)}%</span><span><b style="background:${SPLIT_COLORS.infil}"></b>下渗 ${Math.round(w.infil)}%</span><span><b style="background:${SPLIT_COLORS.runoff}"></b>地表径流 ${Math.round(w.runoff)}%</span>`
    : `<span style="color:var(--dim)">${surfaces[selected].name}：点左下角“开始降雨”后显示 30 mm 雨水的去向。</span>`;
}

function balanceSvg() {
  const arrow = (d, c, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2" ${dash} marker-end="url(#bl${c === '#ffb347' ? 'o' : 'b'})"/>`;
  const mk = (id, c) => `<marker id="${id}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${c}"/></marker>`;
  return `<svg class="balance" viewBox="0 0 320 190" role="img" aria-label="全球水量平衡">
    <defs>${mk('blo', '#ffb347')}${mk('blb', '#7cc4ff')}</defs>
    <rect x="10" y="140" width="170" height="40" rx="4" fill="#3b638f"/>
    <path d="M180 180 V140 L222 122 L262 98 L310 116 V180 Z" fill="#59683f"/>
    <text x="95" y="165" text-anchor="middle" fill="#e8eef2" font-size="11">海洋</text>
    <text x="262" y="165" text-anchor="middle" fill="#e8eef2" font-size="11">陆地</text>
    ${arrow('M40 138 L40 46', '#ffb347')}<text x="46" y="92" fill="#e8eef2">蒸发 413</text>
    ${arrow('M132 46 L132 136', '#7cc4ff')}<text x="138" y="92" fill="#e8eef2">降水 373</text>
    ${arrow('M76 28 L236 28', '#ffb347', 'stroke-dasharray="5 4"')}<text x="156" y="22" text-anchor="middle" fill="#e8eef2">水汽输送 40</text>
    ${arrow('M248 40 L248 108', '#7cc4ff')}<text x="242" y="72" text-anchor="end" fill="#e8eef2">降水 113</text>
    ${arrow('M292 106 L292 40', '#ffb347')}<text x="286" y="92" text-anchor="end" fill="#e8eef2">蒸发 73</text>
    ${arrow('M226 128 Q206 136 186 140', '#7cc4ff')}<text x="206" y="124" text-anchor="middle" fill="#e8eef2">径流 40</text>
  </svg>`;
}

const calc = { P: 900, E: 520, R: 330 };
function updateCalc() {
  const ds = calc.P - calc.E - calc.R;
  $('calcDs').innerHTML = `ΔS = P − E − R = ${calc.P} − ${calc.E} − ${calc.R} = <b class="${ds < 0 ? 'neg' : ''}">${ds}</b>`;
  $('calcT').textContent = Math.abs(ds) <= 20
    ? '收支基本平衡（多年平均的常态）'
    : ds > 0 ? '流域蓄水增加（湖泊、地下水上升）' : '流域蓄水减少（湖泊萎缩、地下水下降）';
}

const MEANINGS = [
  ['维持全球水量动态平衡', '海洋多蒸发的水，经水汽输送到陆地，再由径流回到海洋。'],
  ['物质迁移与能量交换', '河流搬运泥沙和溶解物质；蒸发吸热、凝结放热，在高低纬之间输送热量。'],
  ['塑造地表形态', '流水在上游侵蚀成谷，在下游堆积成平原和三角洲。'],
  ['更新淡水资源', '淡水被使用后，经水循环不断得到补充。']
];

function renderDiagram() {
  const box = $('diagram');
  const sec = title => `<div class="sec-h"><span>${title}</span></div>`;
  let html = '';
  if (chapter === 1) {
    html = sec('水的三态变化') + phaseSvg() + '<p class="dg-note">高亮的箭头是沙盘上此刻正在发生的状态变化：蓝色吸热，橙色放热。</p>';
  } else if (chapter === 2) {
    html = sec('海陆间循环') + `<div class="dg-card">${sealandSvg()}</div>`
      + '<p class="dg-note">左下角点 1–6 或“分步演示”，图中对应环节会同步高亮。</p>';
  } else if (chapter === 3) {
    html = sec('三类水循环比较') + `<div class="dg-card">${cyclesSvg()}</div>
      <table class="cyc-t">
        <thead><tr><th></th><th>发生领域</th><th>主要环节</th><th>特点</th></tr></thead>
        <tbody>
          <tr><th class="k-sea">海上内循环</th><td>海洋与海洋上空</td><td>蒸发、降水</td><td>水量最大</td></tr>
          <tr><th class="k-sealand">海陆间循环</th><td>海洋与陆地之间</td><td>蒸发、水汽输送、降水、地表径流、下渗、地下径流</td><td>补充陆地水，最重要</td></tr>
          <tr><th class="k-land">陆地内循环</th><td>陆地与陆地上空</td><td>蒸发、植物蒸腾、降水</td><td>水量小，补给内流区</td></tr>
        </tbody>
      </table>`;
  } else if (chapter === 4) {
    html = sec('降雨的分配') + splitHtml()
      + `<div class="dg-sub">流量过程线</div>` + hydroSvg([
        { name: '草地', c: hydroCurve(surfaces.grass.values[0], 3.0), color: '#7ee07a', on: selected === 'grass' },
        { name: '硬化路面', c: hydroCurve(surfaces.pavement.values[0], 1.4), color: '#5aa6d6', on: selected === 'pavement' }
      ]) + '<p class="dg-note">同一场雨，硬化路面的径流更快汇集，洪峰更高、出现更早。</p>';
  } else if (chapter === 5) {
    html = sec('地理意义') + `<div class="dg-card">${meaningSvg()}</div>
      <ol class="mean-l">${MEANINGS.map(([t, d], i) => `<li><em>${'①②③④'[i]}</em><div><b>${t}</b><span>${d}</span></div></li>`).join('')}</ol>`;
  } else if (chapter === 6) {
    const before = hydroCurve(10, 2.8);
    const after = hydroCurve(21, 1.6);
    const sponge = hydroCurve(13, 2.5);
    html = sec('流量过程线') + hydroSvg([
      { name: '城市化以前', c: before, color: '#7ee07a', on: selected === 'grass' },
      { name: '大面积硬化', c: after, color: '#ffb347', on: selected === 'pavement' },
      { name: '建设海绵城市', c: sponge, color: '#7cc4ff', dash: true }
    ]) + `<p class="dg-note">硬化后洪峰约为原来的 <b>${(after.peak / before.peak).toFixed(1)} 倍</b>，峰现提前 ${(before.tp - after.tp).toFixed(1)} h；海绵设施先吸、蓄、渗，把洪峰削低、推后。</p>`;
  } else if (chapter === 7) {
    const raw = hydroCurve(16, 2.0);
    const dam = hydroCurve(16, 4.5, 1.6);
    html = sec('人类活动的影响') + hydroSvg([
      { name: '无水库', c: raw, color: '#ffb347', on: true },
      { name: '水库调蓄', c: dam, color: '#7cc4ff', on: true }
    ], 30) + `<p class="dg-note">水库削减洪峰约 <b>${Math.round((1 - dam.peak / raw.peak) * 100)}%</b>，把洪水分摊到更长时间里慢慢下泄。</p>
      <ol class="mean-l">
        <li><em>⇄</em><div><b>跨流域调水</b><span>改变地表径流的空间分配，缓解调入区缺水。</span></div></li>
        <li><em>↓</em><div><b>过量开采地下水</b><span>形成地下水降落漏斗，引起地面沉降；沿海地区还会海水入侵。</span></div></li>
        <li><em>♣</em><div><b>植树造林</b><span>增加下渗与蒸腾，减少水土流失。</span></div></li>
      </ol>`;
  } else if (chapter === 8) {
    const slider = (k, label, max) => `<label>${label}<output id="calc${k}V">${calc[k]}</output><input type="range" min="0" max="${max}" step="10" value="${calc[k]}" data-k="${k}" aria-label="${label}"></label>`;
    html = sec('全球水量平衡') + balanceSvg()
      + '<p class="dg-note">单位：千 km³/年。海洋 373 + 40 = 413；陆地 113 = 73 + 40。</p>'
      + `<div class="dg-sub">流域水量平衡计算器（mm/年）</div>
      <div class="calc">${slider('P', '降水 P', 2000)}${slider('E', '蒸发 E', 1500)}${slider('R', '径流 R', 1200)}
        <div class="ds" id="calcDs"></div><div class="ds-t" id="calcT"></div></div>`;
  } else if (chapter === 9) {
    const right = quizState.filter((s, i) => s.picked === quiz[i].answer).length;
    const done = quizState.filter(s => s.picked >= 0).length;
    html = sec('答题进度') + `<div class="qprog">已答对 <b>${right}</b> / ${quiz.length} 题</div>
      <p class="dg-note">已作答 ${done} 题。答错的题会显示简短说明，可以回到相应课题再看沙盘。</p>`;
  } else if (chapter === 10) {
    html = sec('沙盘流域') + '<p class="dg-note">拖动视角、切换季节和云量，观察各环节的变化；点上方水体列表可在沙盘上定位。</p>';
  }
  box.hidden = !html;
  box.innerHTML = html;
  if (chapter === 2) syncSealandDiagram();
  if (chapter === 4) updateSplit();
  if (chapter === 8) {
    for (const input of box.querySelectorAll('.calc input')) {
      input.addEventListener('input', () => {
        calc[input.dataset.k] = Number(input.value);
        $(`calc${input.dataset.k}V`).textContent = input.value;
        updateCalc();
      });
    }
    updateCalc();
  }
}

function renderQuiz() {
  $('quizBox').innerHTML = `<div class="quiz">${quiz.map((item, qi) => {
    const st = quizState[qi];
    const buttons = item.options.map((opt, oi) => {
      let cls = '';
      if (st.picked >= 0) {
        if (oi === item.answer) cls = 'ok';
        else if (oi === st.picked) cls = 'bad';
      }
      return `<button type="button" data-q="${qi}" data-o="${oi}" class="${cls}">${opt}</button>`;
    }).join('');
    const explain = st.picked >= 0 ? `<p class="explain">${item.why}</p>` : '';
    return `<div class="q"><p>${qi + 1}. ${item.q}</p>${buttons}${explain}</div>`;
  }).join('')}</div>`;
  for (const btn of $('quizBox').querySelectorAll('button')) {
    btn.addEventListener('click', () => {
      const qi = Number(btn.dataset.q);
      quizState[qi].picked = Number(btn.dataset.o);
      renderQuiz();
      renderDiagram();
    });
  }
}

function runRain() {
  amount = 0;
  rainClock = 0;
  renderRain();
  queue();
}

function endRain() {
  rainClock = null;
  amount = 1;
  completed.add(selected);
  renderRain();
}

function selectChapter(id) {
  chapter = Math.max(0, Math.min(chapters.length - 1, id));
  menuOpen = false;
  $('lMenu').hidden = true;
  if (chapter !== 1) seasonLock = null;
  if (chapter !== 2) {
    seaLandStep = -1;
    stepPlaying = false;
  }
  if (chapter !== 4 && chapter !== 6) {
    rainClock = null;
  }
  if (emphasisKey) setEmphasis(emphasisKey, null);
  highlight = chapters[chapter].highlight || null;
  for (const btn of $('lp').querySelectorAll('.st')) {
    btn.classList.toggle('on', btn.dataset.id === highlight);
  }
  renderLesson();
  sandbox?.focus(chapter, chapter === 0 || chapter === 10, reducedMotion.matches);
  queue();
}

function togglePlay() {
  playing = !playing;
  $('bPlay').setAttribute('aria-pressed', String(playing));
  if (playing) queue();
}

let paintedSeason = null;
function climatePaint() {
  const season = seasonOf(day);
  const c = climate(season);
  const phaseKey = season.key === 'winter';
  if (chapter === 1 && paintedSeason !== phaseKey) renderDiagram();
  paintedSeason = phaseKey;
  if (chapter === 4 && rainClock !== null) updateSplit();
  $('day').textContent = `第 ${Math.floor(day)} 天`;
  $('season').textContent = season.name;
  $('tSea').textContent = `${c.sea} °C`;
  $('tPlain').textContent = `${c.plain} °C`;
  $('tPeak').textContent = `${c.peak} °C`;
  $('tSnow').textContent = c.snow;
  $('tFlow').textContent = `${c.flow} m³/s`;
  $('tGw').textContent = `${c.gw} mm`;
}

function state() {
  const season = seasonOf(day);
  const ch = chapters[chapter];
  let flows = ch.flows;
  let visibleFlows = ch.flows;
  if (chapter === 2 && seaLandStep >= 0) {
    flows = [seaLandFlows[seaLandStep]];
    visibleFlows = seaLandFlows.slice(0, seaLandStep + 1);
  }
  return {
    chapter,
    clock,
    ambientClock,
    day,
    lang,
    season: season.key,
    seasonT: season.t,
    playing,
    moving: playing || rainClock !== null || stepPlaying,
    speed,
    showLabels,
    showFlows,
    emphasis,
    cloudOpacity,
    highlight,
    selected,
    amount,
    flows,
    visibleFlows,
    exposed: true
  };
}

function draw() {
  climatePaint();
  sandbox?.render(state());
}

function tick(time) {
  raf = null;
  const dt = last === null ? 16 : Math.min(time - last, 48);
  last = time;
  if (playing || rainClock !== null || stepPlaying) ambientClock += dt * speed;
  if (playing || rainClock !== null || stepPlaying) {
    clock += dt * speed;
  }
  if (playing) {
    day += dt * speed * 0.012;
    if (day > 365) day -= 365;
  }
  if (rainClock !== null) {
    rainClock += dt * speed;
    amount = Math.min(1, rainClock / 4200);
    if (amount === 1) endRain();
  }
  if (stepPlaying) {
    stepClock += dt * speed;
    if (stepClock > 2400) {
      seaLandStep = (Math.max(seaLandStep, 0) + 1) % 6;
      stepClock = 0;
      renderSealand();
    }
  }
  draw();
  if (playing || rainClock !== null || stepPlaying || sandbox?.settling()) queue();
  else last = null;
}

function queue() {
  if (raf === null) raf = requestAnimationFrame(tick);
}

$('lPick').addEventListener('click', () => {
  menuOpen = !menuOpen;
  $('lMenu').hidden = !menuOpen;
});
$('bFold').addEventListener('click', () => {
  folded = !folded;
  $('lcard').classList.toggle('folded', folded);
  $('bFold').textContent = folded ? '⌄' : '⌃';
});
$('bPrev').addEventListener('click', () => selectChapter(chapter - 1));
$('bNext').addEventListener('click', () => selectChapter(chapter + 1));
for (const btn of document.querySelectorAll('#lMenu [data-ch]')) {
  btn.addEventListener('click', () => selectChapter(Number(btn.dataset.ch)));
}
$('bPlay').addEventListener('click', togglePlay);
for (const btn of $('speed').querySelectorAll('[data-v]')) {
  btn.addEventListener('click', () => {
    speed = Number(btn.dataset.v);
    for (const item of $('speed').children) item.classList.toggle('on', item === btn);
    if (playing || rainClock !== null) queue();
  });
}
$('bLabels').addEventListener('click', () => {
  showLabels = !showLabels;
  $('bLabels').classList.toggle('on', showLabels);
  $('bLabels').setAttribute('aria-pressed', String(showLabels));
  queue();
});
$('bFlows')?.addEventListener('click', () => toggleFlows());
$('bReset').addEventListener('click', () => {
  sandbox?.focus(chapter, true, reducedMotion.matches);
  queue();
});
$('cloudOp').addEventListener('input', () => {
  cloudOpacity = 1 - Number($('cloudOp').value) / 100;
  $('cloudOpV').textContent = $('cloudOp').value + '%';
  queue();
});
$('bLang')?.addEventListener('click', () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  applyLang();
});
$('rpToggle')?.addEventListener('click', () => {
  rpHidden = !rpHidden;
  document.body.classList.toggle('rp-min', rpHidden);
  $('rpToggle').textContent = rpHidden ? '‹' : '›';
  $('rpToggle').setAttribute('aria-expanded', String(!rpHidden));
});
$('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    document.body.classList.toggle('classroom');
  }
});
document.addEventListener('fullscreenchange', () => {
  document.body.classList.toggle('classroom', Boolean(document.fullscreenElement));
  applyLang();
  sandbox?.resize?.();
});

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
  if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (event.key === 'ArrowLeft' || event.key === ',') selectChapter(chapter - 1);
  else if (event.key === 'ArrowRight' || event.key === '.') selectChapter(chapter + 1);
  else if (event.code === 'Space' && !event.target.closest('button, a')) {
    event.preventDefault();
    togglePlay();
  } else if (event.key === 'l' || event.key === 'L') {
    showLabels = !showLabels;
    $('bLabels').classList.toggle('on', showLabels);
    $('bLabels').setAttribute('aria-pressed', String(showLabels));
    queue();
  } else if (event.key === 'r' || event.key === 'R') {
    sandbox?.focus(chapter, true, reducedMotion.matches);
    queue();
  } else if (event.key === 'f' || event.key === 'F') {
    toggleFlows();
  } else if (event.key === ']') {
    $('rpToggle')?.click();
  } else return;
  event.preventDefault();
});

document.querySelector('.back').addEventListener('click', event => {
  if (!document.referrer || history.length < 2) return;
  try {
    const previous = new URL(document.referrer);
    if (previous.origin === location.origin && previous.pathname === new URL('../', location.href).pathname) {
      event.preventDefault();
      history.back();
    }
  } catch {
    /* keep default */
  }
});

document.addEventListener('click', event => {
  if (menuOpen && !event.target.closest('#lMenu, #lPick')) {
    menuOpen = false;
    $('lMenu').hidden = true;
  }
});

try {
  sandbox = window.createWaterSandbox?.({
    host: $('sandbox'),
    labels: $('labels'),
    tags: $('tags'),
    reducedMotion,
    redraw: queue,
    onHover: updateHoverTip
  }) || null;
} catch (err) {
  console.error(err);
  sandbox = null;
}

$('bPlay').setAttribute('aria-pressed', String(playing));
applyLang();
selectChapter(0);
draw();
queue();
