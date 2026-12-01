// ---------------------------------------------------------------------------
// A self-test that runs inside the page and reports through document.title.
//
//   http://localhost:8123/?selftest=1
//
// The title becomes "TEST ok" or "TEST FAIL <reason>", so it can be read
// without a devtools console.
// ---------------------------------------------------------------------------

import { loadData, unpackSample } from "./data.js";
import { MLP, CNN, MLPTrainer } from "./nn.js";

export async function runSelfTest() {
  const results = [];
  const check = (name, cond, detail = "") => {
    results.push(`${cond ? "PASS" : "FAIL"} ${name}${detail ? " :: " + detail : ""}`);
    return cond;
  };

  try {
    const data = await loadData();

    check("mnist counts", data.nTrain === 3000 && data.nTest === 2000,
      `${data.nTrain}/${data.nTest}`);
    check("mlp shapes",
      data.mlp.w1.data.length === 784 * 32 &&
      data.mlp.w3.data.length === 16 * 10);
    check("cnn shapes",
      data.cnn.k1.data.length === 150 && data.cnn.w4.data.length === 1920);

    // --- sample decoding
    const x = new Float32Array(784);
    unpackSample(data.test.packed, 0, x);
    let sum = 0, maxv = 0;
    for (let i = 0; i < 784; i++) { sum += x[i]; if (x[i] > maxv) maxv = x[i]; }
    check("sample decodes", sum > 0 && maxv <= 1 && maxv > 0.5,
      `sum=${sum.toFixed(1)} max=${maxv.toFixed(2)}`);

    // --- MLP accuracy
    const mlp = new MLP(data.mlp);
    let ok = 0;
    const N = 400;
    for (let i = 0; i < N; i++) {
      unpackSample(data.test.packed, i, x);
      mlp.forward(x);
      let best = 0;
      for (let k = 1; k < 10; k++) if (mlp.probs[k] > mlp.probs[best]) best = k;
      if (best === data.test.labels[i]) ok++;
    }
    const mlpAcc = ok / N;
    check("mlp accuracy > 85%", mlpAcc > 0.85, `${(mlpAcc * 100).toFixed(1)}%`);

    // --- CNN accuracy
    const cnn = new CNN(data.cnn);
    ok = 0;
    for (let i = 0; i < N; i++) {
      unpackSample(data.test.packed, i, x);
      cnn.forward(x);
      let best = 0;
      for (let k = 1; k < 10; k++) if (cnn.probs[k] > cnn.probs[best]) best = k;
      if (best === data.test.labels[i]) ok++;
    }
    const cnnAcc = ok / N;
    check("cnn accuracy > 90%", cnnAcc > 0.9, `${(cnnAcc * 100).toFixed(1)}%`);

    // --- CNN intermediate shapes
    cnn.forward(x);
    check("cnn feature map sizes",
      cnn.p1.length === 6 * 24 * 24 &&
      cnn.q1.length === 6 * 12 * 12 &&
      cnn.p2.length === 12 * 8 * 8 &&
      cnn.q2.length === 12 * 4 * 4,
      `${cnn.p1.length}/${cnn.q1.length}/${cnn.p2.length}/${cnn.q2.length}`);

    // --- the trainer actually learns
    const tr = new MLPTrainer({ seed: 42 });
    let loss0 = null, loss1 = null;
    for (let i = 0; i < 600; i++) {
      unpackSample(data.train.packed, i % data.nTrain, x);
      const r = tr.step(x, data.train.labels[i % data.nTrain], 0.02);
      if (i === 0) loss0 = r.loss;
      loss1 = r.loss;
    }
    check("trainer reduces loss", loss1 < loss0 * 0.75,
      `${loss0.toFixed(3)} -> ${loss1.toFixed(3)}`);

    // --- writing-pad normalisation round trip
    const norm = await testPadNormalisation();
    check("pad normalisation", norm.ok, norm.detail);

    // --- the pad's digit is recognised
    const rec = await testPadRecognition();
    check("pad digit recognised", rec.ok, rec.detail);

    const failed = results.filter((r) => r.startsWith("FAIL"));
    const title = failed.length
      ? "TEST FAIL " + failed.length + " :: " + failed.join(" | ").slice(0, 300)
      : "TEST ok " + results.length + " checks";
    document.title = title;
    const pre = document.createElement("pre");
    pre.id = "selftest";
    pre.style.cssText =
      "position:fixed;inset:20px;z-index:999;background:#06080b;color:#dce4f0;" +
      "font:12px/1.7 monospace;padding:24px;overflow:auto;border:1px solid #26303f";
    pre.textContent = results.join("\n");
    document.body.appendChild(pre);
    return results;
  } catch (err) {
    document.title = "TEST FAIL exception :: " + (err && err.message);
    return [document.title];
  }
}

/** Feed a synthetic "1" into the pad and check it normalises to 28x28. */
async function testPadNormalisation() {
  const pad = window.__neuro && window.__neuro.pad;
  if (!pad) return { ok: false, detail: "no pad" };
  const canvas = document.getElementById("pad");
  const r = canvas.getBoundingClientRect();
  const ev = (type, x, y) =>
    canvas.dispatchEvent(new PointerEvent(type, {
      clientX: x, clientY: y, bubbles: true,
      pointerId: 1, isPrimary: true, pointerType: "mouse",
    }));

  ev("pointerdown", r.left + r.width * 0.5, r.top + r.height * 0.25);
  for (let y = 0.25; y <= 0.8; y += 0.02) {
    ev("pointermove", r.left + r.width * 0.5, r.top + r.height * y);
  }
  ev("pointerup", r.left + r.width * 0.5, r.top + r.height * 0.8);

  const out = pad.toMNIST();
  if (!out) return { ok: false, detail: "toMNIST returned null" };
  let lit = 0, maxv = 0;
  for (let i = 0; i < 784; i++) {
    if (out[i] > 0.15) lit++;
    if (out[i] > maxv) maxv = out[i];
  }
  // a vertical stroke should light up a narrow column, roughly 40-260 pixels
  return {
    ok: lit > 25 && lit < 400 && maxv > 0.5,
    detail: `lit=${lit} max=${maxv.toFixed(2)}`,
  };
}

/** Draw a "1" and check the MLP calls it a 1. */
async function testPadRecognition() {
  const app = window.__neuro;
  if (!app) return { ok: false, detail: "no app" };
  const canvas = document.getElementById("pad");
  const r = canvas.getBoundingClientRect();
  const ev = (type, x, y) =>
    canvas.dispatchEvent(new PointerEvent(type, {
      clientX: x, clientY: y, bubbles: true,
      pointerId: 1, isPrimary: true, pointerType: "mouse",
    }));

  app.pad.clear();
  // a "1": a short flag then a long vertical stem
  const pts = [[0.40, 0.30], [0.47, 0.22]];
  for (let y = 0.22; y <= 0.80; y += 0.02) pts.push([0.50, y]);
  ev("pointerdown", r.left + r.width * pts[0][0], r.top + r.height * pts[0][1]);
  for (const [px, py] of pts.slice(1)) {
    ev("pointermove", r.left + r.width * px, r.top + r.height * py);
  }
  const last = pts[pts.length - 1];
  ev("pointerup", r.left + r.width * last[0], r.top + r.height * last[1]);

  const px = app.pad.toMNIST();
  if (!px) return { ok: false, detail: "toMNIST null" };
  const { MLP } = await import("./nn.js");
  const data = await loadData();
  const mlp = new MLP(data.mlp);
  mlp.forward(px);
  let best = 0;
  for (let k = 1; k < 10; k++) if (mlp.probs[k] > mlp.probs[best]) best = k;
  const cnn = new CNN(data.cnn);
  cnn.forward(px);
  let cbest = 0;
  for (let k = 1; k < 10; k++) if (cnn.probs[k] > cnn.probs[cbest]) cbest = k;

  return {
    ok: best === 1 || cbest === 1,
    detail: `mlp=${best} cnn=${cbest}`,
  };
}
