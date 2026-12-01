// ---------------------------------------------------------------------------
// A tiny neural-network engine: forward passes for the MLP and the CNN, plus
// an online trainer used by the "live training" chapter.
//
// Everything is plain typed arrays so it can run inside a Web Worker.
// ---------------------------------------------------------------------------

export function matmul(a, aRows, aCols, b, bCols, out) {
  const res = out || new Float32Array(aRows * bCols);
  for (let i = 0; i < aRows; i++) {
    const ao = i * aCols;
    const ro = i * bCols;
    for (let k = 0; k < aCols; k++) {
      const av = a[ao + k];
      if (av === 0) continue;
      const bo = k * bCols;
      for (let j = 0; j < bCols; j++) res[ro + j] += av * b[bo + j];
    }
  }
  return res;
}

export function softmax(z, out) {
  const res = out || new Float32Array(z.length);
  let max = -Infinity;
  for (let i = 0; i < z.length; i++) if (z[i] > max) max = z[i];
  let sum = 0;
  for (let i = 0; i < z.length; i++) {
    const e = Math.exp(z[i] - max);
    res[i] = e;
    sum += e;
  }
  for (let i = 0; i < z.length; i++) res[i] /= sum;
  return res;
}

// --------------------------------------------------------------------- MLP
export class MLP {
  constructor(weights) {
    this.w1 = weights.w1.data;
    this.b1 = weights.b1.data;
    this.w2 = weights.w2.data;
    this.b2 = weights.b2.data;
    this.w3 = weights.w3.data;
    this.b3 = weights.b3.data;
    this.reset();
  }

  reset() {
    this.a1 = new Float32Array(32);
    this.a2 = new Float32Array(16);
    this.z1 = new Float32Array(32);
    this.z2 = new Float32Array(16);
    this.z3 = new Float32Array(10);
    this.probs = new Float32Array(10);
  }

  /**
   * Runs one forward pass for a 784-length input. Returns `this`.
   *
   * The weight tensors are stored row-major in the (inputs, outputs) layout
   * used by the training script, i.e. w1 is (784, 32): the weight of input
   * j onto hidden unit i lives at w1[j * 32 + i].
   */
  forward(x, activation = "relu") {
    const z1 = this.z1;
    for (let i = 0; i < 32; i++) {
      let s = this.b1[i];
      for (let j = 0; j < 784; j++) s += this.w1[j * 32 + i] * x[j];
      z1[i] = s;
    }
    const a1 = this.a1;
    for (let i = 0; i < 32; i++) {
      const v = z1[i];
      a1[i] =
        activation === "sigmoid" ? 1 / (1 + Math.exp(-v))
        : activation === "step" ? (v > 0 ? 1 : 0)
        : v > 0 ? v : 0;
    }
    const z2 = this.z2;
    for (let i = 0; i < 16; i++) {
      let s = this.b2[i];
      for (let j = 0; j < 32; j++) s += this.w2[j * 16 + i] * a1[j];
      z2[i] = s;
    }
    const a2 = this.a2;
    for (let i = 0; i < 16; i++) {
      const v = z2[i];
      a2[i] =
        activation === "sigmoid" ? 1 / (1 + Math.exp(-v))
        : activation === "step" ? (v > 0 ? 1 : 0)
        : v > 0 ? v : 0;
    }
    const z3 = this.z3;
    for (let i = 0; i < 10; i++) {
      let s = this.b3[i];
      for (let j = 0; j < 16; j++) s += this.w3[j * 10 + i] * a2[j];
      z3[i] = s;
    }
    softmax(z3, this.probs);
    return this;
  }

  /** The 784 weights of one hidden neuron (gathered into a fresh array). */
  weightRow(layer, index) {
    if (layer === 1) {
      const out = new Float32Array(784);
      for (let j = 0; j < 784; j++) out[j] = this.w1[j * 32 + index];
      return out;
    }
    if (layer === 2) {
      const out = new Float32Array(32);
      for (let j = 0; j < 32; j++) out[j] = this.w2[j * 16 + index];
      return out;
    }
    const out = new Float32Array(16);
    for (let j = 0; j < 16; j++) out[j] = this.w3[j * 10 + index];
    return out;
  }
}

// --------------------------------------------------------------------- CNN
export const CNN_LAYERS = {
  conv1: { out: 24, in: 28, ch: 6, k: 5 },
  pool1: { out: 12, in: 24, ch: 6 },
  conv2: { out: 8, in: 12, ch: 12, k: 5 },
  pool2: { out: 4, in: 8, ch: 12 },
};

/**
 * A compact LeNet-style CNN.
 *   28x28x1 -> conv 6 (5x5) -> relu -> pool 12x12x6
 *            -> conv 12 (5x5) -> relu -> pool 4x4x12 -> fc 10
 */
export class CNN {
  constructor(weights) {
    this.k1 = weights.k1.data; // (6,1,5,5)
    this.b1 = weights.b1.data; // (6)
    this.k2 = weights.k2.data; // (12,6,5,5)
    this.b2 = weights.b2.data; // (12)
    this.w4 = weights.w4.data; // (192,10)
    this.b4 = weights.b4.data; // (10)
    this.reset();
  }

  reset() {
    this.p1 = new Float32Array(6 * 24 * 24);
    this.q1 = new Float32Array(6 * 12 * 12);
    this.p2 = new Float32Array(12 * 8 * 8);
    this.q2 = new Float32Array(12 * 4 * 4);
    this.probs = new Float32Array(10);
    this.z = new Float32Array(10);
  }

  /** x: 784 floats (28x28). Fills p1/q1/p2/q2/probs. */
  forward(x) {
    const { k1, b1, k2, b2, w4, b4, p1, q1, p2, q2, probs, z } = this;

    // conv1: 6 x 24 x 24
    for (let o = 0; o < 6; o++) {
      const ko = o * 25;
      const bo = b1[o];
      for (let y = 0; y < 24; y++) {
        for (let x2 = 0; x2 < 24; x2++) {
          let s = bo;
          const rowBase = y * 28 + x2;
          for (let ky = 0; ky < 5; ky++) {
            const io = (rowBase + ky * 28) * 1;
            for (let kx = 0; kx < 5; kx++) s += k1[ko + ky * 5 + kx] * x[io + kx];
          }
          const v = s > 0 ? s : 0;
          p1[(o * 24 + y) * 24 + x2] = v;
        }
      }
    }

    // pool1: 2x2 max -> 6 x 12 x 12
    for (let o = 0; o < 6; o++) {
      for (let y = 0; y < 12; y++) {
        for (let x2 = 0; x2 < 12; x2++) {
          const a = p1[(o * 24 + y * 2) * 24 + x2 * 2];
          const b = p1[(o * 24 + y * 2) * 24 + x2 * 2 + 1];
          const c = p1[(o * 24 + y * 2 + 1) * 24 + x2 * 2];
          const d = p1[(o * 24 + y * 2 + 1) * 24 + x2 * 2 + 1];
          q1[(o * 12 + y) * 12 + x2] = Math.max(a, b, c, d);
        }
      }
    }

    // conv2: 12 x 8 x 8
    for (let o = 0; o < 12; o++) {
      const ko = o * 150;
      const bo = b2[o];
      for (let y = 0; y < 8; y++) {
        for (let x2 = 0; x2 < 8; x2++) {
          let s = bo;
          for (let ic = 0; ic < 6; ic++) {
            const qBase = (ic * 12 + y) * 12 + x2;
            for (let ky = 0; ky < 5; ky++) {
              for (let kx = 0; kx < 5; kx++) {
                s += k2[ko + ic * 25 + ky * 5 + kx] * q1[qBase + ky * 12 + kx];
              }
            }
          }
          const v = s > 0 ? s : 0;
          p2[(o * 8 + y) * 8 + x2] = v;
        }
      }
    }

    // pool2: 2x2 max -> 12 x 4 x 4
    for (let o = 0; o < 12; o++) {
      for (let y = 0; y < 4; y++) {
        for (let x2 = 0; x2 < 4; x2++) {
          const a = p2[(o * 8 + y * 2) * 8 + x2 * 2];
          const b = p2[(o * 8 + y * 2) * 8 + x2 * 2 + 1];
          const c = p2[(o * 8 + y * 2 + 1) * 8 + x2 * 2];
          const d = p2[(o * 8 + y * 2 + 1) * 8 + x2 * 2 + 1];
          q2[(o * 4 + y) * 4 + x2] = Math.max(a, b, c, d);
        }
      }
    }

    // fc: 192 -> 10  (w4 is stored as (192, 10))
    for (let o = 0; o < 10; o++) {
      let s = b4[o];
      for (let i = 0; i < 192; i++) s += w4[i * 10 + o] * q2[i];
      z[o] = s;
    }
    softmax(z, probs);
    return this;
  }

  /** A 5x5 first-layer kernel flattened for display. */
  kernel(mapIndex) {
    return this.k1.subarray(mapIndex * 25, mapIndex * 25 + 25);
  }
}

// --------------------------------------------------------------- activations
export const ACTIVATIONS = {
  step: { id: "step", label: "阶跃", fn: (v) => (v > 0 ? 1 : 0) },
  sigmoid: { id: "sigmoid", label: "Sigmoid", fn: (v) => 1 / (1 + Math.exp(-v / 6)) },
  relu: { id: "relu", label: "ReLU", fn: (v) => Math.min(1, Math.max(0, v / 40)) },
};

// ------------------------------------------------------------------ trainer
/**
 * Online SGD trainer for the MLP used by the "live training" chapter.
 * Dependency-free and deterministic given a seed.
 *
 * Weight layout matches the pretrained files: a tensor of shape (inputs,
 * outputs) stored row-major, so the weight of input j onto unit i is at
 * w[j * outputs + i].
 */
export class MLPTrainer {
  constructor({ hidden1 = 32, hidden2 = 16, outputs = 10, inputs = 784, seed = 1 } = {}) {
    this.shape = { hidden1, hidden2, outputs, inputs };
    const rnd = mulberry32(seed);
    const he = (n, fan) => {
      const a = new Float32Array(n);
      const s = Math.sqrt(2 / fan);
      for (let i = 0; i < n; i++) a[i] = (rnd() * 2 - 1) * s;
      return a;
    };
    this.w1 = he(hidden1 * inputs, inputs);
    this.b1 = new Float32Array(hidden1);
    this.w2 = he(hidden2 * hidden1, hidden1);
    this.b2 = new Float32Array(hidden2);
    this.w3 = he(outputs * hidden2, hidden2);
    this.b3 = new Float32Array(outputs);
  }

  /** One SGD step on a single sample. Returns { loss, predicted }. */
  step(x, target, lr) {
    const { hidden1, hidden2, outputs, inputs } = this.shape;
    const { w1, b1, w2, b2, w3, b3 } = this;
    const a1 = new Float32Array(hidden1);
    const a2 = new Float32Array(hidden2);
    const probs = new Float32Array(outputs);

    for (let i = 0; i < hidden1; i++) {
      let s = b1[i];
      for (let j = 0; j < inputs; j++) s += w1[j * hidden1 + i] * x[j];
      a1[i] = s > 0 ? s : 0;
    }
    for (let i = 0; i < hidden2; i++) {
      let s = b2[i];
      for (let j = 0; j < hidden1; j++) s += w2[j * hidden2 + i] * a1[j];
      a2[i] = s > 0 ? s : 0;
    }
    const z = new Float32Array(outputs);
    for (let i = 0; i < outputs; i++) {
      let s = b3[i];
      for (let j = 0; j < hidden2; j++) s += w3[j * outputs + i] * a2[j];
      z[i] = s;
    }
    softmax(z, probs);

    // g3 = dL/dz3 (softmax + cross-entropy)
    const g3 = new Float32Array(outputs);
    for (let i = 0; i < outputs; i++) g3[i] = probs[i] - (target === i ? 1 : 0);

    // g2 = dL/dz2 = (W3^T . g3) masked by ReLU(z2)
    //   w3 has shape (hidden2, outputs), so W3^T . g3 sums over the output axis
    const g2 = new Float32Array(hidden2);
    for (let i = 0; i < hidden2; i++) {
      let s = 0;
      for (let o = 0; o < outputs; o++) s += w3[i * outputs + o] * g3[o];
      g2[i] = s * (a2[i] > 0 ? 1 : 0);
    }

    // g1 = dL/dz1 = (W2^T . g2) masked by ReLU(z1)
    //   w2 has shape (hidden1, hidden2)
    const g1 = new Float32Array(hidden1);
    for (let i = 0; i < hidden1; i++) {
      let s = 0;
      for (let j = 0; j < hidden2; j++) s += w2[i * hidden2 + j] * g2[j];
      g1[i] = s * (a1[i] > 0 ? 1 : 0);
    }

    // gradient descent, respecting the (inputs, outputs) row-major layout
    for (let o = 0; o < outputs; o++) {
      for (let j = 0; j < hidden2; j++) w3[j * outputs + o] -= lr * g3[o] * a2[j];
      b3[o] -= lr * g3[o];
    }
    for (let j = 0; j < hidden2; j++) {
      for (let i = 0; i < hidden1; i++) w2[i * hidden2 + j] -= lr * g2[j] * a1[i];
      b2[j] -= lr * g2[j];
    }
    for (let i = 0; i < hidden1; i++) {
      for (let j = 0; j < inputs; j++) w1[j * hidden1 + i] -= lr * g1[i] * x[j];
      b1[i] -= lr * g1[i];
    }

    const loss = -Math.log(Math.max(1e-9, probs[target]));
    let best = 0;
    for (let i = 1; i < outputs; i++) if (probs[i] > probs[best]) best = i;
    return { loss, predicted: best, probs };
  }

  /** Inference only. */
  forward(x) {
    const { hidden1, hidden2, outputs, inputs } = this.shape;
    const { w1, b1, w2, b2, w3, b3 } = this;
    const a1 = new Float32Array(hidden1);
    const a2 = new Float32Array(hidden2);
    for (let i = 0; i < hidden1; i++) {
      let s = b1[i];
      for (let j = 0; j < inputs; j++) s += w1[j * hidden1 + i] * x[j];
      a1[i] = s > 0 ? s : 0;
    }
    for (let i = 0; i < hidden2; i++) {
      let s = b2[i];
      for (let j = 0; j < hidden1; j++) s += w2[j * hidden2 + i] * a1[j];
      a2[i] = s > 0 ? s : 0;
    }
    const z = new Float32Array(outputs);
    for (let i = 0; i < outputs; i++) {
      let s = b3[i];
      for (let j = 0; j < hidden2; j++) s += w3[j * outputs + i] * a2[j];
      z[i] = s;
    }
    const probs = softmax(z);
    return { probs, a1, a2 };
  }
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
