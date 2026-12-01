// ---------------------------------------------------------------------------
// NeuroLab — main application.
//
// Builds the DOM, owns the shared state, drives the 3D stage and the HUD.
// ---------------------------------------------------------------------------

import { loadData, unpackSample, MLP_PARAMS } from "./data.js";
import { MLP, CNN, ACTIVATIONS, MLPTrainer, softmax } from "./nn.js";
import { Stage, THREE } from "./stage.js";
import {
  createPixelsExhibit, createSingleExhibit, createMlpExhibit,
  createTrainExhibit, createCnnExhibit, createLimitsExhibit,
} from "./exhibits.js";
import { WritingPad, drawPixelBars, drawPixelGrid } from "./pad.js";
import { LabelOverlay } from "./overlay.js";
import { CHAPTERS, CHAPTER_IDS, TOUR } from "./chapters.js";
import { bindFeedback } from "./feedback.js";
import { languages, language, applyLanguage, translate } from "./i18n.js";

// ------------------------------------------------------------------- state
const state = {
  chapter: "pixels",
  stage: null,
  mlp: null,
  cnn: null,
  trainer: null,
  trainerTick: false,
  currentPixels: new Float32Array(784),
  weights: new Float32Array(784),
  fieldRevision: 0,
  bias: 0,
  activation: "sigmoid",
  activationFn: ACTIVATIONS.sigmoid.fn,
  sum: 0,
  output: 0,
  brush: null,
  scanSpeed: 1,
  scanning: false,
  limitsNetwork: "mlp",
  limitsResult: null,
  resolution: 28,
  overlay: null,
};

const $ = (sel) => document.querySelector(sel);
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};

// ------------------------------------------------------------------ layout
function buildDOM() {
  const app = $("#app");

  const canvas = el("canvas");
  canvas.id = "c3";
  canvas.setAttribute("aria-label", "三维神经网络实验场景");
  app.appendChild(canvas);

  const labels = el("div");
  labels.id = "labels";
  app.appendChild(labels);

  const tip = el("div");
  tip.id = "tip";
  tip.style.display = "none";
  app.appendChild(tip);

  const subtitle = el("div");
  subtitle.id = "subtitle";
  app.appendChild(subtitle);

  // --- top bar
  const topl = el("div", "topl");
  const back = el("a", "back", "返回课程");
  back.href = "../#/course/network";
  back.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) {
      event.preventDefault();
      history.back();
    }
  });
  topl.appendChild(back);

  const guide = el("button", "", "引导");
  guide.id = "bGuide";
  topl.appendChild(guide);

  const classroom = el("button", "", "课堂模式");
  classroom.id = "bClassroom";
  topl.appendChild(classroom);

  const lang = el("div", "lang");
  const langBtn = el("button", "", "简体中文");
  lang.appendChild(langBtn);
  const langMenu = el("div", "lang-menu");
  langMenu.hidden = true;
  function showLanguages(open) {
    langMenu.hidden = !open;
    langBtn.setAttribute("aria-expanded", String(open));
  }
  function selectLanguage(id) {
    applyLanguage(id);
    langBtn.textContent = languages[id];
    langBtn.lang = id;
    for (const button of langMenu.children) {
      button.classList.toggle("on", button.dataset.lang === id);
      button.setAttribute("aria-pressed", String(button.dataset.lang === id));
    }
  }
  for (const [id, label] of Object.entries(languages)) {
    const b = el("button", "", label);
    b.lang = id;
    b.dataset.lang = id;
    b.addEventListener("click", () => {
      const url = new URL(location.href);
      url.searchParams.set("lang", id);
      history.replaceState(null, "", url);
      localStorage.setItem("neuro:language", id);
      selectLanguage(id);
      if (window.__neuro?.data) window.__neuro.renderChapter();
      showLanguages(false);
      langBtn.focus();
    });
    langMenu.appendChild(b);
  }
  langBtn.setAttribute("aria-label", "语言");
  langBtn.setAttribute("aria-controls", "languages");
  langMenu.id = "languages";
  showLanguages(false);
  langBtn.addEventListener("click", () => showLanguages(langMenu.hidden));
  document.addEventListener("click", (e) => {
    if (!lang.contains(e.target)) showLanguages(false);
  });
  lang.addEventListener("keydown", e => {
    if (e.key === "Escape") { showLanguages(false); langBtn.focus(); }
  });
  lang.appendChild(langMenu);
  topl.insertBefore(lang, guide);
  app.appendChild(topl);

  // --- chapter nav
  const nav = el("nav");
  nav.id = "chapters";
  nav.setAttribute("aria-label", "实验章节");
  CHAPTERS.forEach((c) => {
    const b = el("button", "", `<em>${c.num}</em>${c.title}`);
    b.dataset.l = c.id;
    b.addEventListener("click", () => gotoChapter(c.id));
    nav.appendChild(b);
  });
  app.appendChild(nav);

  // --- chapter panel
  const chapter = el("section");
  chapter.id = "chapter";
  chapter.innerHTML = `
    <div class="kicker"><span id="cNum"></span><i></i><span id="cEn"></span></div>
    <h1 id="cTitle"></h1>
    <div class="cite" id="cCite"></div>
    <div id="cMore">
      <div id="lesson"></div>
      <ol id="tasks"></ol>
    </div>
    <div id="acts"></div>
    <div class="cnav">
      <button id="bPrev" title="上一章">‹</button>
      <button id="lPick"><b id="lIdx"></b></button>
      <button id="bNext" title="下一章">›</button>
      <button class="txt" id="bFold">讲解</button>
    </div>
    <div id="lMenu" hidden></div>
  `;
  app.appendChild(chapter);

  // --- hud
  const hud = el("aside");
  hud.id = "hud";
  hud.innerHTML = `
    <div class="stats" id="stats"></div>
    <div id="probs"></div>
    <div id="padBox">
      <div class="pad">
        <canvas id="pad" aria-label="手写数字输入板"></canvas>
        <canvas id="padOv"></canvas>
        <span id="padHint">在这里写一个数字</span>
      </div>
      <div class="padbar">
        <button id="bClear">清空</button>
        <button id="bSample">随机样本</button>
      </div>
    </div>
    <div id="ctrl"></div>
    <div id="info"></div>
    <div class="credit">手写数据：MNIST（LeCun、Cortes、Burges），CC BY-SA 3.0</div>
  `;
  app.appendChild(hud);

  const narrowLayout = window.matchMedia("(max-width: 760px), (max-width: 960px) and (orientation: portrait)");
  const hudToggle = el("button", "", "实验面板");
  hudToggle.id = "bHud";
  hudToggle.setAttribute("aria-controls", "probs padBox ctrl info");
  hud.prepend(hudToggle);
  const lessonToggle = chapter.querySelector("#bFold");
  lessonToggle.setAttribute("aria-controls", "cMore");

  function setLessonExpanded(expanded) {
    chapter.classList.toggle("fold", !expanded);
    lessonToggle.setAttribute("aria-expanded", String(expanded));
    lessonToggle.textContent = expanded ? "讲解" : "展开";
    if (expanded && narrowLayout.matches && !hud.classList.contains("fold")) setHudExpanded(false);
  }
  function setHudExpanded(expanded) {
    hud.classList.toggle("fold", !expanded);
    hudToggle.setAttribute("aria-expanded", String(expanded));
    hud.scrollTop = 0;
    if (expanded && narrowLayout.matches && !chapter.classList.contains("fold")) setLessonExpanded(false);
  }
  function adaptPanels() {
    setHudExpanded(!narrowLayout.matches);
    setLessonExpanded(!narrowLayout.matches);
  }
  hudToggle.addEventListener("click", () => setHudExpanded(hud.classList.contains("fold")));
  lessonToggle.addEventListener("click", () => setLessonExpanded(chapter.classList.contains("fold")));
  narrowLayout.addEventListener("change", adaptPanels);
  adaptPanels();

  const author = el("span", "reference-author", "参考实验作者：WY");
  const feedback = el("button", "reference-feedback", "问题反馈");
  feedback.setAttribute("aria-haspopup", "dialog");
  bindFeedback(feedback);
  app.append(author, feedback);

  // --- tour
  const tour = el("div");
  tour.id = "tour";
  tour.hidden = true;
  tour.innerHTML = `
    <div class="spot"></div>
    <div class="tcard" role="dialog" aria-modal="true" aria-labelledby="tourTitle">
      <small></small><h4 id="tourTitle"></h4><p></p>
      <div class="tbar"><button class="skip">跳过引导</button><span></span><button class="prev">上一步</button><button class="next">下一步</button></div>
    </div>
  `;
  app.appendChild(tour);

  selectLanguage(language);
  return { canvas, labels, tip, subtitle, chapter, hud, tour, nav, setHudExpanded, setLessonExpanded };
}

// ------------------------------------------------------------------ helpers
function fmt(n, digits = 2) {
  if (!isFinite(n)) return "—";
  return n.toFixed(digits);
}

function fmtPct(n, digits = 1) {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  return (n * 100).toFixed(digits) + "%";
}

// ============================================================== application
class NeuroLab {
  constructor() {
    this.dom = buildDOM();
    this.pad = null;
    this.data = null;
    this.probBars = [];
    this.taskState = {};
    this.mlpTestAcc = null;
    this.cnnTestAcc = null;
    this.trainState = {
      running: false,
      lr: 0.02,
      seen: 0,
      epoch: 1,
      loss: [],
      acc: [],
      accAt: [],
      samplesPerSec: 300,
      cursor: 0,
    };
    this.failures = [];
    this.failureIndex = 0;
    this.selectedNeuron = -1;
    this.selectedKernel = null;
    this.failureCache = new Map();
    this.rot = 0;
    this.offset = { x: 0, y: 0 };
    this.noise = 0;
  }

  async init() {
    const { canvas } = this.dom;

    try {
      this.stage = new Stage(canvas);
    } catch (error) {
      this.showStartupError("无法启动三维场景", "请在浏览器设置中启用图形加速，再重新加载实验。", error);
      return;
    }
    state.stage = this.stage;
    state.overlay = new LabelOverlay(this.dom.labels);

    // ---- data
    try {
      this.data = await loadData();
    } catch (err) {
      this.showStartupError("数据加载失败", "请检查 data 目录中的 mnist.bin、mlp.bin 和 cnn.bin 文件，再重新加载实验。", err);
      return;
    }

    state.mlp = new MLP(this.data.mlp);
    state.cnn = new CNN(this.data.cnn);

    // ---- exhibits
    this.stage.register("pixels", createPixelsExhibit(state));
    this.stage.register("single", createSingleExhibit(state));
    this.stage.register("mlp", createMlpExhibit(state));
    this.stage.register("train", createTrainExhibit(state));
    this.stage.register("cnn", createCnnExhibit(state));
    this.stage.register("limits", createLimitsExhibit(state));

    // ---- pad
    this.pad = new WritingPad(this.dom.$pad || document.getElementById("pad"),
      document.getElementById("padOv"));
    this.pad.onChange = (final) => this.onPadChange(final);

    this.bindUI();
    this.buildProbBars();

    // ---- initial chapter
    const hash = location.hash.replace("#", "");
    const startChapter = CHAPTER_IDS.includes(hash) ? hash : "single";
    gotoChapter(startChapter, true);

    // ---- render loop
    const loop = () => {
      this.stage.render();
      state.overlay.update(this.stage);
      requestAnimationFrame(loop);
    };
    loop();

    document.body.classList.add("ready");
    measureAccuracy(this.data);

    // optional self test:  /?selftest=1
    if (new URLSearchParams(location.search).get("selftest") === "1") {
      const { runSelfTest } = await import("./selftest.js");
      runSelfTest();
    }
  }

  // ------------------------------------------------------------------- ui
  showStartupError(title, detail, error) {
    console.error(error);
    const box = el("main", "boot-error");
    const retry = el("button", "act", "重新加载");
    retry.addEventListener("click", () => location.reload());
    box.append(document.querySelector(".topl .back"), el("h1", "", title), el("p", "", detail), retry);
    document.getElementById("app").replaceChildren(box);
    document.body.classList.add("ready");
  }

  bindUI() {
    const d = this.dom;

    document.getElementById("bPrev").addEventListener("click", () => this.stepChapter(-1));
    document.getElementById("bNext").addEventListener("click", () => this.stepChapter(1));

    // chapter picker menu
    const lPick = document.getElementById("lPick");
    const lMenu = document.getElementById("lMenu");
    const showChapters = (open) => {
      lMenu.hidden = !open;
      lPick.setAttribute("aria-expanded", String(open));
    };
    lPick.setAttribute("aria-controls", "lMenu");
    lPick.setAttribute("aria-label", "选择章节");
    showChapters(false);
    lPick.addEventListener("click", () => showChapters(lMenu.hidden));
    document.addEventListener("click", (event) => {
      if (!lMenu.contains(event.target) && !lPick.contains(event.target)) showChapters(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !lMenu.hidden) {
        showChapters(false);
        lPick.focus();
      }
    });
    CHAPTERS.forEach((c) => {
      const b = el("button", "", `<em>${c.num}</em><b>${c.title}</b>`);
      b.dataset.id = c.id;
      b.addEventListener("click", () => {
        showChapters(false);
        gotoChapter(c.id);
      });
      lMenu.appendChild(b);
    });

    document.getElementById("bClear").addEventListener("click", () => {
      this.pad.clear();
      this.onPadChange(false);
    });

    document.getElementById("bSample").addEventListener("click", () => {
      this.failures = [];
      this.loadSample(Math.floor(Math.random() * this.data.nTest));
    });

    // classroom mode
    const bClassroom = document.getElementById("bClassroom");
    const setClassroom = (on) => {
      document.body.classList.toggle("classroom", on);
      bClassroom.classList.toggle("on", on);
      bClassroom.setAttribute("aria-pressed", String(on));
      try { localStorage.setItem("wedulab:classroom", on ? "1" : "0"); } catch { /* ignore */ }
    };
    setClassroom(localStorage.getItem("wedulab:classroom") === "1");
    bClassroom.addEventListener("click", () => {
      setClassroom(!document.body.classList.contains("classroom"));
    });

    // guide / tour
    document.getElementById("bGuide").addEventListener("click", () => this.startTour());

    // tour interaction
    const tour = d.tour;
    tour.addEventListener("click", (e) => {
      if (e.target.closest(".skip")) this.endTour();
      else if (e.target.closest(".prev")) this.tourStep(-1);
      else if (e.target.closest(".next")) this.tourStep(1);
    });
    window.addEventListener("keydown", (e) => {
      if (!this.tourActive || document.querySelector(".feedback-dialog[open]")) return;
      if (e.key === "Escape") this.endTour();
      else if (e.key === "ArrowRight") this.tourStep(1);
      else if (e.key === "Tab") {
        const buttons = [...tour.querySelectorAll("button")].filter(b => !b.hidden);
        if (e.shiftKey && document.activeElement === buttons[0]) buttons.at(-1).focus();
        else if (!e.shiftKey && document.activeElement === buttons.at(-1)) buttons[0].focus();
        else return;
      }
      else if (e.key === "ArrowLeft") this.tourStep(-1);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);

    window.addEventListener("resize", () => { if (this.tourActive) this.tourStep(0); });

    // hash routing
    window.addEventListener("hashchange", () => {
      const h = location.hash.replace("#", "");
      const id = CHAPTER_IDS.includes(h) ? h : "single";
      if (id !== state.chapter) gotoChapter(id, true);
    });

    // brush mode for the "single neuron" chapter
    this.stage.onPointer = (kind, e) => this.onStagePointer(kind, e);
    const canvas = this.stage.canvas;
    let down;
    canvas.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY, e.pointerId]; });
    canvas.addEventListener("pointercancel", () => { down = null; });
    canvas.addEventListener("pointerup", e => {
      if (!down || down[2] !== e.pointerId) return;
      const distance = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
      down = null;
      if (distance > 6) return;
      const selection = this.stage.exhibits[state.chapter]?.pick?.(e);
      if (selection === undefined) return;
      if (state.chapter === "mlp") this.inspectNeuron(selection);
      if (state.chapter === "cnn") this.inspectKernel(selection);
    });
  }

  stepChapter(dir) {
    const i = CHAPTER_IDS.indexOf(state.chapter);
    const n = (i + dir + CHAPTER_IDS.length) % CHAPTER_IDS.length;
    gotoChapter(CHAPTER_IDS[n]);
  }

  // --------------------------------------------------------------- chapter
  renderChapter() {
    const c = CHAPTERS.find((x) => x.id === state.chapter);
    document.getElementById("cNum").textContent = c.num;
    document.getElementById("cEn").textContent = c.en;
    const t = document.getElementById("cTitle");
    t.textContent = c.title;
    t.classList.toggle("long", c.title.length > 6);
    document.getElementById("cCite").textContent = c.cite;

    const lesson = document.getElementById("lesson");
    lesson.innerHTML = "";
    for (const paragraph of c.lesson) {
      const p = el("p");
      const parts = translate(paragraph).split(/(神经元|激活函数|权重|偏置|高度是像素|颜色是权重|梯度下降|学习率|卷积核|特征图|權重|學習率|神經元|卷積核|特徵圖)/g);
      parts.forEach((part, i) => p.append(i % 2 ? el("strong", "", part) : document.createTextNode(part)));
      lesson.appendChild(p);
    }

    const tasks = document.getElementById("tasks");
    tasks.innerHTML = "";
    c.tasks.forEach((txt, i) => {
      const li = el("li", "", txt);
      li.dataset.task = `${c.id}:${i}`;
      if (this.taskState[li.dataset.task]) li.classList.add("ok");
      tasks.appendChild(li);
    });

    const acts = document.getElementById("acts");
    acts.innerHTML = "";
    c.acts.forEach((a) => {
      const b = el("button", "act", a.label);
      b.dataset.act = a.id;
      b.addEventListener("click", () => this.runAction(a.id));
      acts.appendChild(b);
    });

    document.getElementById("lIdx").textContent = `${c.num} / 06`;

    // nav highlight
    this.dom.nav.querySelectorAll("button").forEach((b) => {
      const active = b.dataset.l === c.id;
      b.classList.toggle("on", active);
      if (active) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
    this.dom.chapter.querySelectorAll("#lMenu button").forEach((b) => {
      b.classList.toggle("on", b.dataset.id === c.id);
    });

    this.buildControls();
    this.updateStats();
    this.updateSubtitle();
  }

  // -------------------------------------------------------------- controls
  buildControls() {
    const ctrl = document.getElementById("ctrl");
    ctrl.innerHTML = "";
    const c = state.chapter;

    if (c === "pixels") {
      ctrl.appendChild(this.row("分辨率", [28, 14, 7].map(size => ({
        label: `${size} × ${size}`,
        on: state.resolution === size,
        act: () => {
          state.resolution = size;
          if (size === 7) this.markTask("pixels:2");
          this.buildControls();
          this.updateStats();
        },
      }))));
    }

    if (c === "single") {
      const brushRow = el("div", "row");
      brushRow.appendChild(el("span", "", "画笔"));
      const brushes = [
        { id: "pos", label: "正权重", cls: "pos" },
        { id: "neg", label: "负权重", cls: "neg" },
        { id: "erase", label: "擦除", cls: "" },
      ];
      for (const b of brushes) {
        const btn = el("button", `${b.cls} ${state.brush === b.id ? "on" : ""}`.trim(), b.label);
        btn.addEventListener("click", () => {
          state.brush = state.brush === b.id ? null : b.id;
          document.body.classList.toggle("brush", Boolean(state.brush));
          this.buildControls();
        });
        brushRow.appendChild(btn);
      }
      ctrl.appendChild(brushRow);
      ctrl.appendChild(el("p", "note", state.brush
        ? "拖动画权重。再点一次画笔，可旋转视角。"
        : "选一支画笔，然后在地上的方块上拖动。"));

      // bias slider
      const bias = el("div", "slider");
      bias.innerHTML = `<span><span>偏置 b</span><b>${state.bias}</b></span>`;
      const inp = el("input");
      inp.type = "range";
      inp.min = "-40"; inp.max = "40"; inp.step = "1";
      inp.setAttribute("aria-label", "偏置 b");
      inp.value = String(state.bias);
      inp.addEventListener("input", () => {
        state.bias = parseFloat(inp.value);
        bias.querySelector("b").textContent = String(state.bias);
        this.updateStats();
      });
      bias.appendChild(inp);
      ctrl.appendChild(bias);

      // activation picker
      const act = el("div", "row");
      act.appendChild(el("span", "", "激活函数"));
      for (const a of Object.values(ACTIVATIONS)) {
        const btn = el("button", state.activation === a.id ? "on" : "", a.label);
        btn.addEventListener("click", () => {
          state.activation = a.id;
          state.activationFn = a.fn;
          this.buildControls();
          this.updateStats();
          this.markTask("single:3");
        });
        act.appendChild(btn);
      }
      ctrl.appendChild(act);

      // activation chart
      ctrl.appendChild(this.activationChart());
    }

    if (c === "mlp") {
      ctrl.append(this.rangeControl("连线数量", 100, 3000, 50, state.linkCount ?? 1100,
        String, v => { state.linkCount = v; }));
    }

    if (c === "train") {
      const tr = this.trainState;
      ctrl.append(this.row("", [
        { label: tr.running ? "暂停训练" : "开始训练", on: tr.running, act: () => this.runAction("toggle") },
        { label: "重置权重", act: () => this.runAction("reset") },
      ]), this.trainingChart(),
      el("p", "note", `训练数据：${this.data.nTrain} 张带答案的手写数字；第 ${tr.epoch} 轮`));
      const toRate = value => 0.005 * Math.pow(500, value / 100);
      const ratePosition = 100 * Math.log(tr.lr / 0.005) / Math.log(500);
      ctrl.append(this.rangeControl("学习率", 0, 100, 1, ratePosition,
        v => toRate(v).toFixed(3).replace(/0$/, ""), v => {
          tr.lr = toRate(v);
          if (tr.lr >= 0.2) this.markTask("train:2");
        }));
      ctrl.append(this.rangeControl("训练速度", 50, 4000, 50, tr.samplesPerSec,
        v => v + " 个样本/秒", v => { tr.samplesPerSec = v; }));
    }

    if (c === "cnn") {
      ctrl.append(this.rangeControl("扫描速度", 0.25, 4, 0.25, state.scanSpeed,
        v => "×" + v, v => { state.scanSpeed = v; }));
    }

    if (c === "limits") {
      ctrl.append(this.row("网络", ["mlp", "cnn"].map(id => ({
        label: id.toUpperCase(), on: state.limitsNetwork === id, act: () => {
          if (state.limitsNetwork === id) return;
          state.limitsNetwork = id;
          this.failures = [];
          this.failureRequest = null;
          this.stage.exhibits.limits.select();
          this.buildControls();
          this.updateStats();
          if (Math.abs(this.offset.x) >= 5) this.markTask("limits:1");
        },
      }))));
      ctrl.append(this.rangeControl("旋转", -180, 180, 1, this.rot, v => v + "°", v => {
        this.rot = v;
        this.applyTransforms();
      }), this.rangeControl("平移", -9, 9, 1, this.offset.x, v => v + " 像素", v => {
        this.offset = { x: v, y: v };
        this.applyTransforms();
      }), this.rangeControl("噪点", 0, 1, 0.05, this.noise, v => Math.round(v * 100) + "%", v => {
        this.noise = v;
        this.applyTransforms();
      }));
    }
  }

  rangeControl(label, min, max, step, value, format, change) {
    const wrap = el("label", "slider");
    const caption = el("span");
    const readout = el("b");
    caption.append(el("span", "", label), readout);
    const input = el("input");
    Object.assign(input, { type: "range", min, max, step, value });
    input.setAttribute("aria-label", label);
    const render = () => { readout.textContent = format(input.valueAsNumber); };
    input.addEventListener("input", () => { render(); change(input.valueAsNumber); });
    render();
    wrap.append(caption, input);
    return wrap;
  }

  row(label, buttons) {
    const r = el("div", "row");
    r.appendChild(el("span", "", label));
    for (const b of buttons) {
      const btn = el("button", b.on ? "on" : "", b.label);
      btn.addEventListener("click", b.act);
      r.appendChild(btn);
    }
    return r;
  }

  // ---------------------------------------------------------------- charts
  activationChart() {
    const c = el("canvas", "chart");
    c.id = "activationChart";
    c.setAttribute("aria-label", "激活函数曲线与当前输出");
    this.drawActivationChart(c);
    return c;
  }

  drawActivationChart(c) {
    if (!c) return;
    const w = 300, h = 92, top = 8, bottom = h - 14;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = w * dpr; c.height = h * dpr;
    const ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);
    const mapY = a => bottom - Math.min(1, a) * (bottom - top);
    ctx.strokeStyle = "rgba(220,228,240,.22)";
    ctx.beginPath();
    ctx.moveTo(0, bottom); ctx.lineTo(w, bottom);
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, bottom);
    ctx.stroke();
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(w, top); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(220,228,240,.5)";
    ctx.font = "8px monospace";
    ctx.fillText("−60", 2, h - 3);
    ctx.fillText("z = 0", w / 2 - 12, h - 3);
    ctx.fillText("60", w - 15, h - 3);

    ctx.strokeStyle = "#b5c4d1";
    ctx.beginPath();
    for (let x = 0; x <= w; x++) {
      const y = mapY(state.activationFn(x / w * 120 - 60));
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    const markerX = Math.max(2, Math.min(w - 2, (state.sum + state.bias + 60) / 120 * w));
    ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.moveTo(markerX, bottom); ctx.lineTo(markerX, mapY(state.output)); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(markerX, mapY(state.output), 3, 0, 2 * Math.PI); ctx.fill();
  }

  trainingChart(c = el("canvas", "chart")) {
    const w = 300, h = 110;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== w * dpr || c.height !== h * dpr) {
      c.width = w * dpr; c.height = h * dpr;
    }
    c.style.height = h + "px";
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const tr = this.trainState;
    const pad = { l: 26, r: 26, t: 12, b: 20 };
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;

    ctx.strokeStyle = "rgba(220,228,240,.16)";
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH);
    ctx.stroke();

    ctx.fillStyle = "rgba(220,228,240,.3)";
    ctx.font = "8.5px monospace";
    ctx.fillText(translate("损失"), 2, pad.t + 8);
    ctx.textAlign = "right";
    ctx.fillText(translate("准确率"), w - 2, pad.t + 8);
    ctx.textAlign = "left";

    const n = tr.loss.length;
    if (n > 1) {
      // loss (left axis, inverted)
      const maxL = Math.max(...tr.loss, 0.1);
      ctx.strokeStyle = "rgba(220,228,240,.6)";
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = pad.l + (i / (n - 1)) * plotW;
        const y = pad.t + plotH - (tr.loss[i] / maxL) * plotH;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // accuracy (right axis)
      //
      // The accuracy is sampled less often than the loss, so each point
      // carries the sample index it was measured at. Placing it by that
      // index keeps the two curves on the same time axis.
      ctx.strokeStyle = "#6fb2e6";
      ctx.beginPath();
      const denom = Math.max(1, tr.loss.length - 1);
      for (let i = 0; i < tr.acc.length; i++) {
        const at = tr.accAt ? tr.accAt[i] : i;
        const x = pad.l + (at / denom) * plotW;
        const y = pad.t + plotH - tr.acc[i] * plotH;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(220,228,240,.3)";
    ctx.fillText(translate(`${tr.seen} 样本`), pad.l, h - 6);
    return c;
  }

  /**
   * Redraw just the loss/accuracy chart in place.
   *
   * The training loop calls this on every tick; rebuilding the whole HUD
   * each time would re-create the DOM subtree 25 times a second.
   */
  updateTrainingChart() {
    const c = this.dom.hud ? this.dom.hud.querySelector("canvas.chart") : null;
    if (!c) return;
    this.trainingChart(c);
  }

  kernelCanvas(layer, index) {
    const channels = layer === 1 ? 1 : 6;
    const weights = layer === 1 ? state.cnn.kernel(index) : state.cnn.k2.subarray(index * 150, (index + 1) * 150);
    const canvas = el("canvas", "chart kern");
    canvas.width = channels === 1 ? 75 : 237;
    canvas.height = channels === 1 ? 75 : 156;
    canvas.style.width = canvas.width + "px";
    canvas.style.height = canvas.height + "px";
    canvas.setAttribute("aria-label", `第 ${index + 1} 个卷积核的 ${channels} 个 5 × 5 权重切片`);
    const ctx = canvas.getContext("2d");
    const peak = Math.max(0.001, ...weights.map(Math.abs));
    weights.forEach((w, i) => {
      const ch = Math.floor(i / 25), k = i % 25;
      ctx.fillStyle = w >= 0 ? "#6fb2e6" : "#e0874a";
      ctx.globalAlpha = 0.13 + 0.87 * Math.abs(w) / peak;
      ctx.fillRect((ch % 3) * 81 + (k % 5) * 15, Math.floor(ch / 3) * 81 + Math.floor(k / 5) * 15, 14, 14);
    });
    return canvas;
  }

  inspectNeuron(index) {
    this.selectedNeuron = index;
    this.stage.exhibits.mlp.select(index);
    this.markTask("mlp:1");
    this.renderInfo();
  }

  inspectKernel(selection) {
    this.selectedKernel = selection;
    this.stage.exhibits.cnn.select(selection);
    this.markTask("cnn:1");
    this.renderInfo();
  }

  // ------------------------------------------------------------ prob bars
  buildProbBars() {
    const wrap = document.getElementById("probs");
    wrap.innerHTML = "";
    this.probBars = [];
    for (let i = 0; i < 10; i++) {
      const b = el("div", "pb");
      const bar = el("i");
      const lab = el("b", "", String(i));
      b.appendChild(bar);
      b.appendChild(lab);
      wrap.appendChild(b);
      this.probBars.push({ wrap: b, bar, lab });
    }
  }

  // --------------------------------------------------------------- samples
  loadSample(index) {
    const px = unpackSample(this.data.test.packed, index);
    this.currentLabel = this.data.test.labels[index];
    this.isSample = true;
    this.pad.showSample(px);
    this.replaceInput(px);
  }

  replaceInput(px) {
    if (state.chapter === "limits") {
      this.rot = 0;
      this.offset = { x: 0, y: 0 };
      this.noise = 0;
      this.basePixels = px.slice();
      this.buildControls();
    }
    this.setPixels(px);
  }

  setPixels(px) {
    state.currentPixels.set(px);
    this.updateStats();
    if (state.chapter === "mlp") this.stage.exhibits.mlp.replay?.();
  }

  onPadChange(final) {
    const px = this.pad.toMNIST();
    this.currentLabel = -1;
    this.isSample = false;
    this.failures = [];
    this.replaceInput(px ?? new Float32Array(784));
    if (!final || !px) return;
    if (state.chapter === "pixels") this.markTask("pixels:0");
    if (state.chapter === "mlp") {
      this.markTask("mlp:0");
      const digit = state.mlp.probs.indexOf(Math.max(...state.mlp.probs));
      if (this.lastWrittenDigit !== undefined && digit !== this.lastWrittenDigit) this.markTask("mlp:2");
      this.lastWrittenDigit = digit;
    }
    if (state.chapter === "cnn") this.markTask("cnn:2");
    if (state.chapter === "train" && this.trainState.seen > 0 && !this.trainState.running) this.markTask("train:3");
  }

  /** Apply rotation / offset / noise for the "limits" chapter. */
  applyTransforms() {
    if (state.chapter !== "limits") return;
    const base = this.basePixels;
    if (!base) return;
    const out = new Float32Array(784);
    const rad = (this.rot * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const cx = 13.5, cy = 13.5;
    const ox = this.offset.x, oy = this.offset.y;
    for (let r = 0; r < 28; r++) {
      for (let c = 0; c < 28; c++) {
        // inverse transform: where does this output pixel come from?
        const sx = (c - cx - ox) * cos + (r - cy - oy) * sin + cx;
        const sy = -(c - cx - ox) * sin + (r - cy - oy) * cos + cy;
        const v = bilinear(base, sx, sy);
        out[r * 28 + c] = v;
      }
    }
    if (this.noise > 0) {
      for (let i = 0; i < 784; i++) {
        const n = (Math.random() - 0.5) * this.noise * 1.6;
        out[i] = Math.max(0, Math.min(1, out[i] + n));
      }
    }
    this.failures = [];
    this.failureRequest = null;
    state.currentPixels.set(out);
    this.pad.setPreview(this.rot || this.offset.x || this.noise ? out : null);
    this.updateStats();
    if (this.rot && this.currentLabel >= 0 && state.limitsResult.index !== this.currentLabel) this.markTask("limits:0");
  }

  // ----------------------------------------------------------------- stats
  updateStats() {
    const stats = document.getElementById("stats");
    const c = state.chapter;
    const rows = [];
    if (c === "pixels" || c === "single") state.fieldRevision++;

    if (c === "pixels") {
      const lit = countLit(state.currentPixels);
      rows.push(
        { k: "输入", v: "784", big: true },
        { k: "分辨率", v: `${state.resolution}×${state.resolution}`, big: false },
        { k: "有笔迹的像素", v: String(lit), big: false }
      );
    } else if (c === "single") {
      let sum = 0;
      for (let i = 0; i < state.weights.length; i++) sum += state.weights[i] * state.currentPixels[i];
      state.sum = sum;
      const z = sum + state.bias;
      state.output = state.activationFn(z);
      if (this.isSample && this.currentLabel === 1 && state.output > 0.7) this.markTask("single:1");
      if (this.isSample && this.currentLabel === 0 && state.output < 0.3) this.markTask("single:2");
      this.drawActivationChart(document.getElementById("activationChart"));
      rows.push(
        { k: "输出 a", v: fmt(state.output), big: true },
        { k: "加权和 Σwx", v: fmt(sum, 1), big: false },
        { k: "z = Σwx + b", v: fmt(z, 1), big: false }
      );
    } else if (c === "mlp") {
      const probs = state.mlp.forward(state.currentPixels).probs;
      let best = 0;
      for (let i = 1; i < 10; i++) if (probs[i] > probs[best]) best = i;
      rows.push(
        { k: "识别结果", v: String(best), big: true },
        { k: "置信度", v: fmtPct(probs[best], probs[best] >= 0.9995 ? 0 : 1), big: false },
        { k: "参数", v: MLP_PARAMS.toLocaleString(), big: false }
      );
      this.setProbs(probs, this.currentLabel);
    } else if (c === "train") {
      const tr = this.trainState;
      const probs = state.trainer ? state.trainer.forward(state.currentPixels).probs : null;
      let best = 0;
      if (probs) for (let i = 1; i < 10; i++) if (probs[i] > probs[best]) best = i;
      rows.push(
        { k: "识别结果", v: probs ? String(best) : "—", big: true },
        { k: "已看样本", v: String(tr.seen), big: false },
        { k: "训练准确率", v: tr.acc.length ? fmtPct(tr.acc[tr.acc.length - 1], 1) : "—", big: false }
      );
      if (probs) this.setProbs(probs, this.currentLabel);
    } else if (c === "cnn") {
      const probs = state.cnn.forward(state.currentPixels).probs;
      let best = 0;
      for (let i = 1; i < 10; i++) if (probs[i] > probs[best]) best = i;
      rows.push(
        { k: "识别结果", v: String(best), big: true },
        { k: "置信度", v: fmtPct(probs[best], probs[best] >= 0.9995 ? 0 : 1), big: false },
        { k: "测试准确率", v: fmtPct(this.cnnTestAcc, 1), detail: "MLP " + fmtPct(this.mlpTestAcc, 1), big: false }
      );
      this.setProbs(probs, this.currentLabel);
    } else if (c === "limits") {
      const net = state.limitsNetwork === "cnn" ? state.cnn : state.mlp;
      const probs = net.forward(state.currentPixels).probs;
      const confidence = Math.max(...probs);
      const r = state.limitsResult = { index: probs.indexOf(confidence), confidence };
      rows.push(
        { k: "识别结果", v: r ? String(r.index) : "—", big: true },
        { k: "置信度", v: r ? fmtPct(r.confidence, 1) : "—", big: false },
        { k: "网络", v: state.limitsNetwork.toUpperCase(), big: false }
      );
      this.setProbs(probs, this.currentLabel);
    }

    // rebuild the stat grid
    const big = rows.find((r) => r.big);
    const small = rows.filter((r) => !r.big);
    stats.innerHTML = "";
    if (big) {
      const s = el("div", "stat");
      s.appendChild(el("small", "", big.k));
      s.appendChild(el("b", "", big.v));
      stats.appendChild(s);
    }
    for (const r of small) {
      const s = el("div", "stat");
      s.appendChild(el("small", "", r.k));
      const value = el("b", "", r.v);
      if (r.detail) value.appendChild(el("em", "", r.detail));
      s.appendChild(value);
      stats.appendChild(s);
    }

    document.body.classList.toggle("noprobs",
      !(c === "mlp" || c === "train" || c === "cnn" || c === "limits"));

    this.renderInfo();
  }

  setProbs(probs, truth) {
    if (!probs) return;
    let best = 0;
    for (let i = 1; i < 10; i++) if (probs[i] > probs[best]) best = i;
    this.probBars.forEach((b, i) => {
      const h = Math.max(2, probs[i] * 56);
      b.bar.style.height = h + "px";
      b.wrap.classList.toggle("top", i === best);
      b.wrap.classList.toggle("truth", i === truth);
    });
  }

  renderInfo() {
    const info = document.getElementById("info");
    const c = state.chapter;
    info.innerHTML = "";
    if (c === "mlp" && this.selectedNeuron >= 0) {
      info.append(el("h4", "", `隐藏层 1 · 第 ${this.selectedNeuron + 1} 个神经元`),
        el("p", "", "上方的 28 × 28 权重图显示它在寻找的笔画。输入层的蓝色位置支持激活，橙色位置抑制激活。"));
    } else if (c === "cnn" && this.selectedKernel) {
      const { layer, index } = this.selectedKernel;
      info.append(el("h4", "", `第 ${layer} 层 · 第 ${index + 1} 个卷积核`), this.kernelCanvas(layer, index),
        el("p", "", layer === 1 ? "蓝色权重增强对应笔画的响应，橙色权重减弱响应。" : "每个 5 × 5 切片作用于一个输入通道，六个通道的结果相加。"));
    } else if (c === "limits" && this.failures.length) {
      const f = this.failures[this.failureIndex];
      info.append(el("h4", "", `它认成了 ${f.predicted}`),
        el("p", "", `真值是 ${f.truth}，置信度 ${fmtPct(f.confidence, 1)}。错例 ${this.failureIndex + 1} / ${this.failures.length}`),
        this.row("", [
          { label: "上一个", act: () => this.loadFailure(this.failureIndex - 1) },
          { label: "下一个", act: () => this.loadFailure(this.failureIndex + 1) },
        ]));
    }
  }

  updateSubtitle() {
    const map = {
      pixels: "一张 28×28 的图，在计算机里就是 784 个数",
      single: "每个像素乘上一个权重，加起来再加偏置，超过 0 就“点亮”",
      mlp: "784 → 32 → 16 → 10：一层层组合，从笔画到数字",
      train: "从随机的权重开始，看一个例子、改一点点",
      cnn: "一个 5×5 的小窗口扫过整张图，到处寻找同一种笔画",
      limits: "换个角度、挪个位置，置信度就崩了",
    };
    const s = this.dom.subtitle;
    s.textContent = map[state.chapter] || "";
    s.classList.add("on");
  }

  // --------------------------------------------------------------- actions
  runAction(id) {
    const c = state.chapter;
    if (c === "pixels") {
      if (id === "preprocess") {
        this.runPreprocess();
      } else if (id === "sample") {
        this.loadSample(Math.floor(Math.random() * this.data.nTest));
      }
    } else if (c === "single") {
      if (id === "preset") {
        this.applyPreset();
        this.markTask("single:0");
      } else if (id === "try1") {
        this.loadSample(this.findSample(1));
      } else if (id === "try0") {
        this.loadSample(this.findSample(0));
      } else if (id === "clear") {
        state.weights.fill(0);
        this.updateStats();
      }
    } else if (c === "mlp") {
      if (id === "sample") {
        this.loadSample(Math.floor(Math.random() * this.data.nTest));
      } else if (id === "top") {
        const values = state.mlp.forward(state.currentPixels).a1;
        this.inspectNeuron(values.indexOf(Math.max(...values)));
      } else if (id === "replay") {
        this.stage.exhibits.mlp.replay();
      }
    } else if (c === "train") {
      const tr = this.trainState;
      if (id === "toggle") {
        tr.running = !tr.running;
        this.markTask("train:0");
      } else if (id === "bigrate") {
        tr.lr = 1;
        this.markTask("train:2");
      } else if (id === "reset") {
        state.trainer = new MLPTrainer({ seed: 42 });
        Object.assign(tr, { running: false, cursor: 0, seen: 0, epoch: 1, loss: [], acc: [], accAt: [] });
        trainTick.lastEvalSeen = 0;
        trainTick.lastEpoch = 1;
        state.trainerTick = true;
      }
      this.buildControls();
      this.updateStats();
    } else if (c === "cnn") {
      if (id === "scan") {
        state.scanning = !state.scanning;
        if (state.scanning) this.stage.exhibits.cnn.restartScan();
        this.markTask("cnn:0");
      } else if (id === "sample") {
        this.loadSample(Math.floor(Math.random() * this.data.nTest));
      } else if (id === "kernel") {
        this.inspectKernel({ layer: 1, index: 0 });
      }
    } else if (c === "limits") {
      if (id === "rotate") this.rot = ((this.rot + 270) % 360) - 180;
      if (id === "corner") this.offset = { x: 9, y: 9 };
      if (id === "restore") {
        this.rot = this.noise = 0;
        this.offset = { x: 0, y: 0 };
      }
      if (id === "failures") {
        this.showFailures();
      } else {
        this.applyTransforms();
        this.buildControls();
      }
    }
  }

  runPreprocess() {
    const { canvas, ctx, overlay, octx } = this.pad;
    clearTimeout(this.preprocessTimer);
    const size = canvas.width;
    const image = ctx.getImageData(0, 0, size, size).data;
    let left = size, top = size, right = -1, bottom = -1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (image[4 * (y * size + x) + 3] <= 13) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right < left) return;
    this.markTask("pixels:1");
    overlay.classList.add("on");
    octx.clearRect(0, 0, size, size);
    octx.strokeStyle = "#e5ebef";
    octx.setLineDash([4, 5]);
    octx.strokeRect(left + .5, top + .5, right - left, bottom - top);
    octx.setLineDash([]);

    this.preprocessTimer = setTimeout(() => {
      if (state.chapter !== "pixels" || !overlay.classList.contains("on")) return;
      const cell = size / 28;
      let mass = 0, cx = 0, cy = 0;
      octx.fillStyle = "#090b0e";
      octx.fillRect(0, 0, size, size);
      for (let i = 0; i < 784; i++) {
        const x = i % 28, y = Math.floor(i / 28);
        const value = state.currentPixels[i];
        const level = Math.round(255 * value);
        octx.fillStyle = `rgb(${level},${level},${level})`;
        octx.fillRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
        mass += value;
        cx += (x + .5) * cell * value; cy += (y + .5) * cell * value;
      }
      octx.strokeStyle = "#6fb2e6";
      octx.strokeRect(4 * cell, 4 * cell, 20 * cell, 20 * cell);
      if (mass) {
        cx /= mass; cy /= mass;
        octx.strokeStyle = "#e0874a";
        octx.beginPath();
        octx.moveTo(cx - cell, cy); octx.lineTo(cx + cell, cy);
        octx.moveTo(cx, cy - cell); octx.lineTo(cx, cy + cell);
        octx.stroke();
      }
    }, 850);
  }

  applyPreset() {
    for (let row = 0; row < 28; row++) {
      for (let col = 0; col < 28; col++) {
        const offset = Math.abs(col - 13.5);
        let weight = 0;
        if (row >= 3 && row <= 24) {
          if (offset <= 2.5) weight = 1;
          else if (offset >= 5.5 && offset <= 9.5) weight = -1;
        }
        state.weights[row * 28 + col] = weight;
      }
    }
    this.updateStats();
  }

  findSample(digit) {
    // Choose clear teaching examples: a narrow upright one and a wide loop.
    // This also works with regenerated datasets whose indices have changed.
    const pixels = new Float32Array(784);
    let fallback = 0;
    const start = Math.floor(Math.random() * this.data.nTest);
    for (let k = 0; k < this.data.nTest; k++) {
      const i = (start + k) % this.data.nTest;
      if (this.data.test.labels[i] !== digit) continue;
      if (digit !== 0 && digit !== 1) return i;
      fallback = i;
      unpackSample(this.data.test.packed, i, pixels);
      let left = 28, right = -1;
      for (let n = 0; n < pixels.length; n++) {
        if (pixels[n] > .18) {
          left = Math.min(left, n % 28);
          right = Math.max(right, n % 28);
        }
      }
      const width = right - left + 1;
      if (digit === 1 ? width <= 5 : width >= 18) return i;
    }
    return fallback;
  }

  async showFailures() {
    const id = state.limitsNetwork;
    const token = this.failureRequest = {};
    const base = this.basePixels;
    if (!this.failureCache.has(id)) {
      const model = id === "cnn" ? new CNN(this.data.cnn) : new MLP(this.data.mlp);
      const wrong = [];
      const input = new Float32Array(784);
      document.getElementById("info").textContent = "正在查看测试集…";
      for (let i = 0; i < this.data.nTest; i++) {
        if (i % 40 === 0) {
          await new Promise(resolve => setTimeout(resolve, 0));
          if (state.chapter !== "limits" || this.failureRequest !== token || base !== this.basePixels) return;
        }
        const probs = model.forward(unpackSample(this.data.test.packed, i, input)).probs;
        const confidence = Math.max(...probs);
        const predicted = probs.indexOf(confidence);
        const truth = this.data.test.labels[i];
        if (predicted !== truth) wrong.push({ index: i, truth, predicted, confidence });
      }
      this.failureCache.set(id, wrong);
    }
    this.failures = this.failureCache.get(id);
    if (this.failures.length) {
      this.markTask("limits:2");
      this.loadFailure(0);
    }
  }

  loadFailure(i) {
    const count = this.failures.length;
    if (!count) return;
    this.failureIndex = (i + count) % count;
    this.loadSample(this.failures[this.failureIndex].index);
  }

  // ------------------------------------------------------------------ tasks
  markTask(key) {
    if (this.taskState[key]) return;
    this.taskState[key] = true;
    const li = this.dom.nav.ownerDocument.querySelector(`li[data-task="${key}"]`);
    if (li) li.classList.add("ok");
  }

  // ------------------------------------------------------------ stage input
  onStagePointer(kind, e) {
    if (kind === "up" || kind === "leave") {
      this.brushing = false;
      this.lastBrushCell = null;
      this.dom.tip.style.display = "none";
      return false;
    }
    const isPixels = state.chapter === "pixels";
    if (!isPixels && state.chapter !== "single") return false;
    const board = this.stage.exhibits[state.chapter];
    const rect = this.stage.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2
    );
    const cell = board.cellAt(ndc, this.stage.camera);
    if (cell < 0) {
      this.lastBrushCell = null;
      this.dom.tip.style.display = "none";
      return this.brushing;
    }
    const col = cell % 28, row = Math.floor(cell / 28);
    if (isPixels) {
      if (e.pointerType !== "touch") this.showPixelTip(e, col, row, `x = ${fmt(board.valueAt(cell))}`);
      return false;
    }
    if (kind === "down") this.brushing = Boolean(state.brush) && e.button === 0;
    if (this.brushing) {
      const prev = this.lastBrushCell || { col, row };
      const steps = Math.max(1, Math.abs(col - prev.col), Math.abs(row - prev.row));
      const value = state.brush === "pos" ? 1 : state.brush === "neg" ? -1 : 0;
      for (let k = 1; k <= steps; k++) {
        const x = Math.round(prev.col + (col - prev.col) * k / steps);
        const y = Math.round(prev.row + (row - prev.row) * k / steps);
        for (let r = Math.max(0, y - 1); r <= Math.min(27, y + 1); r++) {
          for (let c = Math.max(0, x - 1); c <= Math.min(27, x + 1); c++) {
            state.weights[r * 28 + c] = value;
          }
        }
      }
      this.lastBrushCell = { col, row };
      this.markTask("single:0");
      this.updateStats();
    }
    if (e.pointerType !== "touch") {
      const w = state.weights[cell], x = state.currentPixels[cell];
      this.showPixelTip(e, col, row, `x = ${fmt(x)}　w = ${fmt(w)}　wx = ${fmt(x*w)}`);
    }
    return this.brushing;
  }

  showPixelTip(e, col, row, detail) {
    const tip = this.dom.tip;
    tip.innerHTML = `<b>像素 (${col}, ${row})</b><small>${detail}</small>`;
    tip.style.left = Math.max(0, Math.min(innerWidth - 245, e.clientX + 12)) + "px";
    tip.style.top = Math.max(62, e.clientY - 4) + "px";
    tip.style.display = "flex";
  }

  // ------------------------------------------------------------------ tour
  startTour() {
    if (this.tourActive) return;
    this.tourPanels = { lesson: !this.dom.chapter.classList.contains("fold"), hud: !this.dom.hud.classList.contains("fold") };
    this.tourActive = true;
    this.tourIndex = -1;
    this.dom.tour.hidden = false;
    this.tourStep(1);
    this.dom.tour.querySelector(".next").focus();
  }

  endTour() {
    this.tourActive = false;
    this.dom.tour.hidden = true;
    this.dom.setHudExpanded(this.tourPanels.hud);
    this.dom.setLessonExpanded(this.tourPanels.lesson);
    document.getElementById("bGuide").focus();
    try { localStorage.setItem("wedulab:neuro:tour", "1"); } catch { /* ignore */ }
  }

  tourStep(dir) {
    let i = this.tourIndex + dir;
    if (i < 0) i = 0;
    if (i >= TOUR.length) { this.endTour(); return; }
    this.tourIndex = i;
    const t = TOUR[i];
    const card = this.dom.tour.querySelector(".tcard");
    const spot = this.dom.tour.querySelector(".spot");
    this.dom.tour.querySelector("small").textContent =
      `${String(i + 1).padStart(2, "0")} / ${String(TOUR.length).padStart(2, "0")}`;
    this.dom.tour.querySelector("h4").textContent = t.title;
    this.dom.tour.querySelector("p").textContent = t.text;
    this.dom.tour.querySelector(".skip").textContent = "跳过引导";
    this.dom.tour.querySelector(".prev").hidden = i === 0;
    this.dom.tour.querySelector(".next").textContent =
      i === TOUR.length - 1 ? "开始吧" : "下一步";

    const target = document.querySelector(t.target);
    if (!target) return;
    if (this.dom.hud.contains(target)) this.dom.setHudExpanded(true);
    if (target === this.dom.chapter) this.dom.setLessonExpanded(true);
    if (target === this.dom.canvas && this.dom.hud.querySelector("#bHud").offsetWidth) {
      this.dom.setHudExpanded(false);
      this.dom.setLessonExpanded(false);
    }
    const r = target === this.dom.canvas
      ? { left: innerWidth * .26, top: innerHeight * .32, width: innerWidth * .45, height: innerHeight * .32,
          right: innerWidth * .71, bottom: innerHeight * .64 }
      : target.getBoundingClientRect();
    const pad = 8;
    spot.style.left = r.left - pad + "px";
    spot.style.top = r.top - pad + "px";
    spot.style.width = r.width + pad * 2 + "px";
    spot.style.height = r.height + pad * 2 + "px";

    const cardW = Math.min(320, window.innerWidth - 32);
    const cardH = card.offsetHeight || 160;
    let cx, cy;
    if (r.left > window.innerWidth * 0.55) {
      cx = r.left - pad - 18 - cardW; cy = r.top;
    } else if (r.top > window.innerHeight * 0.55) {
      cx = r.left; cy = r.top - pad - 18 - cardH;
    } else if (r.left + r.width < window.innerWidth * 0.45) {
      cx = r.left + r.width + pad + 18; cy = r.top;
    } else {
      cx = r.left + r.width / 2 - cardW / 2; cy = r.top + r.height + pad + 18;
    }
    card.style.width = cardW + "px";
    card.style.left = Math.max(16, Math.min(window.innerWidth - cardW - 16, cx)) + "px";
    card.style.top = Math.max(16, Math.min(window.innerHeight - cardH - 16, cy)) + "px";
  }
}

// ------------------------------------------------------------------ helpers
function countLit(px) {
  let n = 0;
  for (let i = 0; i < 784; i++) if (px[i] > 0.12) n++;
  return n;
}

function bilinear(img, x, y) {
  if (x < 0 || y < 0 || x > 27 || y > 27) return 0;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(27, x0 + 1), y1 = Math.min(27, y0 + 1);
  const fx = x - x0, fy = y - y0;
  const a = img[y0 * 28 + x0], b = img[y0 * 28 + x1];
  const c = img[y1 * 28 + x0], d = img[y1 * 28 + x1];
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
}

// --------------------------------------------------------------- chapter go
function gotoChapter(id, silent) {
  if (!CHAPTER_IDS.includes(id)) return;
  const app = window.__neuro;
  if (!app?.data) return;
  if (app.stage.active === id) return;
  clearTimeout(app.preprocessTimer);
  app.pad.setPreview(null);
  if (state.chapter === "limits" && app.basePixels) {
    state.currentPixels.set(app.basePixels);
    app.failures = [];
  }
  state.chapter = id;
  // Keep the course directly behind the lab when switching chapters.
  if (!silent && location.hash !== "#" + id) history.replaceState(history.state, "", "#" + id);
  app.trainState.running = false;
  state.scanning = false;
  if (id === "train" && !state.trainer) state.trainer = new MLPTrainer({ seed: 42 });
  if (id === "limits") {
    app.basePixels = state.currentPixels.slice();
    app.rot = app.noise = 0;
    app.offset = { x: 0, y: 0 };
  }
  const demoDigits = { single: 1, mlp: 3, cnn: 5 };
  if (Object.hasOwn(demoDigits, id)) app.loadSample(app.findSample(demoDigits[id]));
  else if (!app.stage.active || id === "limits") app.loadSample(Math.floor(Math.random() * app.data.nTest));
  app.stage.show(id);
  app.renderChapter();
  document.getElementById("lMenu").hidden = true;
  document.getElementById("lPick").setAttribute("aria-expanded", "false");
  app.dom.hud.scrollTop = 0;
}

// -------------------------------------------------------------------- boot
// Surface any uncaught error through the document title, so a failure is
// visible without opening devtools.
window.addEventListener("error", (e) => {
  document.title = "JSERR " + (e.message || "") + " @" + (e.filename || "") + ":" + (e.lineno || "");
});
window.addEventListener("unhandledrejection", (e) => {
  const r = e.reason;
  document.title = "JSREJ " + (r && r.message ? r.message : String(r));
});

const app = new NeuroLab();
window.__neuro = app;
app.init();

// the trainer ticks from a timer so it does not block rendering.
//
// The tick does the cheap work (SGD steps plus a loss sample). The accuracy
// evaluation is much heavier -- 200 forward passes -- so it runs on a slower
// cadence, and the HUD is only redrawn when something visible changed.
const trainTick = {
  x: new Float32Array(784),
  lastEvalSeen: -1,
  lastEpoch: -1,
};

setInterval(() => {
  const tr = app.trainState;
  if (!tr.running || !state.trainer || state.chapter !== "train") return;
  const budget = Math.max(1, Math.round(tr.samplesPerSec * 0.04));
  const x = trainTick.x;
  for (let k = 0; k < budget; k++) {
    const i = tr.cursor % app.data.nTrain;
    tr.cursor++;
    tr.seen++;
    unpackSample(app.data.train.packed, i, x);
    const label = app.data.train.labels[i];
    const res = state.trainer.step(x, label, tr.lr);
    if (tr.seen % 10 === 0) tr.loss.push(res.loss);
    if (tr.seen % app.data.nTrain === 0) tr.epoch++;
  }

  // Evaluate the accuracy every 200 samples rather than every 10. It costs
  // roughly 12 ms, so doing it every 10 samples would eat most of the
  // frame budget on a slower machine.
  if (tr.seen - trainTick.lastEvalSeen >= 200) {
    trainTick.lastEvalSeen = tr.seen;
    const accuracy = evaluateTrainer(state.trainer, app.data, 120);
    tr.acc.push(accuracy);
    if (accuracy > 0.90) app.markTask("train:1");
    // remember where on the time axis this point belongs, so the chart can
    // place the (less frequent) accuracy samples correctly
    if (!tr.accAt) tr.accAt = [];
    tr.accAt.push(tr.loss.length - 1);
  }
  // Bound the live chart's drawing cost during long classroom sessions.
  if (tr.loss.length > 1200) {
    tr.loss.splice(0, 200);
    const expired = tr.accAt.filter(index => index < 200).length;
    tr.acc.splice(0, expired);
    tr.accAt = tr.accAt.slice(expired).map(index => index - 200);
  }

  state.trainerTick = true;
  app.updateStats();

  // Rebuilding the controls re-creates the whole HUD subtree, so only do it
  // when a value the user can see has actually changed.
  if (tr.epoch !== trainTick.lastEpoch) {
    trainTick.lastEpoch = tr.epoch;
    app.buildControls();
  } else {
    app.updateTrainingChart();
  }
}, 40);

function evaluateTrainer(tr, data, count) {
  let correct = 0;
  const x = new Float32Array(784);
  const n = Math.min(count, data.nTrain);
  for (let i = 0; i < n; i++) {
    unpackSample(data.train.packed, i, x);
    const { probs } = tr.forward(x);
    let best = 0;
    for (let k = 1; k < 10; k++) if (probs[k] > probs[best]) best = k;
    if (best === data.train.labels[i]) correct++;
  }
  return correct / n;
}

// Use independent inference buffers so evaluation never changes the visible prediction.
async function measureAccuracy(data) {
  const mlp = new MLP(data.mlp);
  const cnn = new CNN(data.cnn);
  const x = new Float32Array(784);
  let mOk = 0, cOk = 0;
  const n = data.nTest;
  for (let i = 0; i < n; i++) {
    if (i % 32 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    unpackSample(data.test.packed, i, x);
    mlp.forward(x);
    let b = 0;
    for (let k = 1; k < 10; k++) if (mlp.probs[k] > mlp.probs[b]) b = k;
    if (b === data.test.labels[i]) mOk++;
    cnn.forward(x);
    b = 0;
    for (let k = 1; k < 10; k++) if (cnn.probs[k] > cnn.probs[b]) b = k;
    if (b === data.test.labels[i]) cOk++;
  }
  app.mlpTestAcc = mOk / n;
  app.cnnTestAcc = cOk / n;
  app.updateStats();
}

export { state, softmax, drawPixelBars, drawPixelGrid };
