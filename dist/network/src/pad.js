// ---------------------------------------------------------------------------
// The writing pad.
//
// Captures strokes on a canvas, then normalises them the way MNIST does:
//   1. find the bounding box of the ink
//   2. scale it into a 20x20 box, preserving aspect ratio
//   3. shift it so its centre of mass sits at the middle of a 28x28 grid
//   4. anti-alias down to 28x28
// ---------------------------------------------------------------------------

export class WritingPad {
  constructor(canvas, overlay) {
    this.canvas = canvas;
    this.overlay = overlay;
    this.ctx = canvas.getContext("2d", { willReadFrequently: true });
    this.octx = overlay ? overlay.getContext("2d") : null;
    // Keep the drawing surface stable when classroom mode or a resize changes its CSS size.
    this.size = 280;
    canvas.width = canvas.height = this.size;
    if (overlay) overlay.width = overlay.height = this.size;
    this.onChange = null;
    this.pointerId = null;
    this.sample = false;
    this.ink = false;
    this._bind();
  }

  clear() {
    this.ctx.clearRect(0, 0, this.size, this.size);
    this.octx?.clearRect(0, 0, this.size, this.size);
    this.overlay?.classList.remove("on");
    this.sample = false;
    this.ink = false;
    document.body.classList.remove("inked");
  }

  showSample(pixels) {
    this.clear();
    this.drawGrid(this.ctx, pixels);
    this.sample = this.ink = true;
    document.body.classList.add("inked");
  }

  setPreview(pixels) {
    this.overlay.classList.toggle("on", Boolean(pixels));
    this.octx.clearRect(0, 0, this.size, this.size);
    if (!pixels) return;
    this.octx.fillStyle = "#090b0e";
    this.octx.fillRect(0, 0, this.size, this.size);
    this.drawGrid(this.octx, pixels);
  }

  drawGrid(destination, pixels) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 28;
    const ctx = tile.getContext("2d");
    const image = ctx.createImageData(28, 28);
    for (let i = 0; i < pixels.length; i++) {
      image.data.set([255, 255, 255, Math.round(pixels[i] * 255)], i * 4);
    }
    ctx.putImageData(image, 0, 0);
    destination.drawImage(tile, 0, 0, this.size, this.size);
  }

  _pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * this.size / r.width,
      y: (e.clientY - r.top) * this.size / r.height,
    };
  }

  _bind() {
    const c = this.canvas;
    const ctx = this.ctx;
    const width = this.size * 0.075;
    c.addEventListener("pointerdown", (e) => {
      if (this.pointerId !== null || e.button !== 0) return;
      e.preventDefault();
      this.overlay?.classList.remove("on");
      if (this.sample) this.clear();
      this.pointerId = e.pointerId;
      if (e.isTrusted) c.setPointerCapture(e.pointerId);
      const p = this._pos(e);
      this.last = p;
      this.ink = true;
      document.body.classList.add("inked");
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, width / 2, 0, 2 * Math.PI);
      ctx.fill();
      this.onChange?.(false);
    });
    c.addEventListener("pointermove", (e) => {
      if (e.pointerId !== this.pointerId) return;
      const p = this._pos(e);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(this.last.x, this.last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      this.last = p;
      this.onChange?.(false);
    });
    const end = (e) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerId = null;
      this.onChange?.(true);
    };
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener("lostpointercapture", end);
  }

  /**
   * Normalise the drawing into a 28x28 grid of values in [0,1].
   * Returns null when there is nothing to normalise.
   */
  toMNIST() {
    if (!this.ink) return null;
    const img = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const raw = new Float32Array(this.size * this.size);
    for (let i = 0; i < raw.length; i++) raw[i] = img.data[4 * i + 3] / 255;
    return normalizeMNIST(raw, this.size);
  }
}

/**
 * The MNIST-style normalisation, as a pure function.
 *
 *   1. find the bounding box of the ink
 *   2. scale it so the longest side is 20 pixels, keeping the aspect ratio
 *   3. place it in a 28x28 grid so that its centre of mass sits at (14, 14)
 *   4. sample back with bilinear interpolation, which also anti-aliases
 *
 * @param {Float32Array} raw  a w*w grid of ink intensities in [0,1]
 * @param {number} w          the width/height of that grid
 * @returns {Float32Array|null} 784 values in [0,1], or null if there is no ink
 */
export function normalizeMNIST(raw, w) {
  let minX = w, minY = w, maxX = -1, maxY = -1;
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      if (raw[y * w + x] > 0.05) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;

  // --- step 1: crop to the bounding box
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;

  // --- step 2: scale so the longest side becomes 20, preserving the aspect
  const sScale = 20 / Math.max(bw, bh);
  const nw = Math.max(1, Math.round(bw * sScale));
  const nh = Math.max(1, Math.round(bh * sScale));

  // --- step 3: the centre of mass of the ink inside the crop
  let cx = 0, cy = 0, mass = 0;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const v = raw[y * w + x];
      if (v > 0.02) { cx += x * v; cy += y * v; mass += v; }
    }
  }
  // position of the centre of mass inside the scaled 20-long block
  cx = mass > 0 ? (cx / mass - minX) * sScale : nw / 2;
  cy = mass > 0 ? (cy / mass - minY) * sScale : nh / 2;

  // place the block so the centre of mass lands on the middle of the grid
  const offX = Math.round(14 - cx);
  const offY = Math.round(14 - cy);

  // --- step 4: resample into the 28x28 grid
  //
  // The block occupies nw x nh output pixels and is the crop scaled by
  // sScale, so output pixel x is centred on the source at
  // minX + x / sScale.
  const out = new Float32Array(784);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      const sx = minX + x / sScale;
      const sy = minY + y / sScale;
      const v = sampleBilinear(raw, w, sx, sy);
      const dx = x + offX;
      const dy = y + offY;
      if (dx >= 0 && dx < 28 && dy >= 0 && dy < 28) {
        const o = dy * 28 + dx;
        if (v > out[o]) out[o] = v;
      }
    }
  }
  return out;
}

function sampleBilinear(img, w, x, y) {
  if (x < 0) x = 0;
  if (y < 0) y = 0;
  if (x > w - 1) x = w - 1;
  if (y > w - 1) y = w - 1;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(w - 1, y0 + 1);
  const fx = x - x0, fy = y - y0;
  const a = img[y0 * w + x0], b = img[y0 * w + x1];
  const c = img[y1 * w + x0], d = img[y1 * w + x1];
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
}

/**
 * Draw a 28x28 grid into a canvas as bars (height = brightness).
 * Used for the "pixels are numbers" chapter.
 */
export function drawPixelBars(ctx, grid, size, width, height) {
  const cell = width / 28;
  const barW = cell * 0.78;
  ctx.clearRect(0, 0, width, height);
  for (let r = 0; r < 28; r++) {
    for (let c = 0; c < 28; c++) {
      const v = grid[r * 28 + c];
      if (v < 0.02) continue;
      const h = v * height;
      ctx.fillStyle = `rgba(220,232,248,${0.25 + v * 0.75})`;
      ctx.fillRect(c * cell + (cell - barW) / 2, height - h, barW, h);
    }
  }
}

/** Draw a 28x28 grid as flat squares (for the preprocessing demo). */
export function drawPixelGrid(ctx, grid, size) {
  const cell = size / 28;
  ctx.clearRect(0, 0, size, size);
  for (let r = 0; r < 28; r++) {
    for (let c = 0; c < 28; c++) {
      const v = grid[r * 28 + c];
      ctx.fillStyle = `rgba(220,232,248,${v})`;
      ctx.fillRect(c * cell, r * cell, cell + 0.5, cell + 0.5);
    }
  }
}
