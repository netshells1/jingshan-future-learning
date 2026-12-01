// ---------------------------------------------------------------------------
// Data loading: MNIST samples (4-bit packed) + pretrained MLP / CNN weights.
// ---------------------------------------------------------------------------

const MAGIC_MNIST = 0x314e4d4e; // "NMN1"
const MAGIC_MLP = 0x504c4d4e; // "NMLP"
const MAGIC_CNN = 0x4e4e434e; // "NCNN"

export const MLP_PARAMS =
  784 * 32 + 32 + 32 * 16 + 16 + 16 * 10 + 10; // 25,818 — matches the reference
export const CNN_PARAMS = 6 * 25 + 6 + 12 * 150 + 12 + 192 * 10 + 10; // 3,898

/** A tiny cursor over an ArrayBuffer for reading packed tensors. */
class Reader {
  constructor(buffer) {
    this.buffer = buffer;
    this.view = new DataView(buffer);
    this.pos = 0;
  }

  u32() {
    const v = this.view.getUint32(this.pos, true);
    this.pos += 4;
    return v;
  }

  u8(n) {
    const v = new Uint8Array(this.buffer, this.pos, n);
    this.pos += n;
    return v;
  }

  /** A float32 tensor: [ndim, dim0..dimN-1, payload]. */
  tensor() {
    const ndim = this.u32();
    const dims = [];
    for (let i = 0; i < ndim; i++) dims.push(this.u32());
    const count = dims.reduce((a, b) => a * b, 1);
    // float32 needs 4-byte alignment
    const aligned = (this.pos + 3) & ~3;
    this.pos = aligned;
    const data = new Float32Array(this.buffer, this.pos, count);
    this.pos += count * 4;
    return { dims, data };
  }
}

export async function loadData(base = "./data") {
  const [mnistBuf, mlpBuf, cnnBuf] = await Promise.all([
    fetch(`${base}/mnist.bin`).then((r) => {
      if (!r.ok) throw new Error(`mnist.bin ${r.status}`);
      return r.arrayBuffer();
    }),
    fetch(`${base}/mlp.bin`).then((r) => {
      if (!r.ok) throw new Error(`mlp.bin ${r.status}`);
      return r.arrayBuffer();
    }),
    fetch(`${base}/cnn.bin`).then((r) => {
      if (!r.ok) throw new Error(`cnn.bin ${r.status}`);
      return r.arrayBuffer();
    }),
  ]);

  // ---- mnist ----
  const mr = new Reader(mnistBuf);
  if (mr.u32() !== MAGIC_MNIST) throw new Error("bad mnist.bin magic");
  const nTrain = mr.u32();
  const nTest = mr.u32();
  const trainPacked = mr.u8(nTrain * 392);
  const trainY = mr.u8(nTrain);
  const testPacked = mr.u8(nTest * 392);
  const testY = mr.u8(nTest);

  // ---- mlp ----
  const lr = new Reader(mlpBuf);
  if (lr.u32() !== MAGIC_MLP) throw new Error("bad mlp.bin magic");
  lr.u32(); // layer count
  const w1 = lr.tensor();
  const b1 = lr.tensor();
  const w2 = lr.tensor();
  const b2 = lr.tensor();
  const w3 = lr.tensor();
  const b3 = lr.tensor();

  // ---- cnn ----
  const cr = new Reader(cnnBuf);
  if (cr.u32() !== MAGIC_CNN) throw new Error("bad cnn.bin magic");
  cr.u32(); // layer count
  const k1 = cr.tensor();
  const kb1 = cr.tensor();
  const k2 = cr.tensor();
  const kb2 = cr.tensor();
  const w4 = cr.tensor();
  const b4 = cr.tensor();

  return {
    nTrain,
    nTest,
    train: { packed: trainPacked, labels: trainY },
    test: { packed: testPacked, labels: testY },
    mlp: { w1, b1, w2, b2, w3, b3 },
    cnn: { k1, b1: kb1, k2, b2: kb2, w4, b4 },
  };
}

/** Decode one 4-bit packed sample into 784 floats in [0,1]. */
export function unpackSample(packed, index, out) {
  const base = index * 392;
  const dst = out || new Float32Array(784);
  for (let i = 0; i < 392; i++) {
    const byte = packed[base + i];
    dst[i * 2] = (byte & 0x0f) / 15;
    dst[i * 2 + 1] = (byte >> 4) / 15;
  }
  return dst;
}

/** Unpack a sample into a 28x28 grid of 0..15 integers (for pixel rendering). */
export function unpackGrid(packed, index) {
  const base = index * 392;
  const g = new Uint8Array(784);
  for (let i = 0; i < 392; i++) {
    const byte = packed[base + i];
    g[i * 2] = byte & 0x0f;
    g[i * 2 + 1] = byte >> 4;
  }
  return g;
}
