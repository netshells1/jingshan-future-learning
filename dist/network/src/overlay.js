// ---------------------------------------------------------------------------
// The HTML overlay that floats on top of the 3D scene.
//
// Layer captions ("784 个输入", "神经元", "a = f(z)") and digit badges are
// positioned by projecting world coordinates to screen space each frame.
// ---------------------------------------------------------------------------

import { THREE } from "./stage.js";

export class LabelOverlay {
  constructor(container) {
    this.container = container;
    this.items = [];
    this._v = new THREE.Vector3();
    this._out = { x: 0, y: 0, visible: false };
  }

  /**
   * @param {string} text       the label text
   * @param {THREE.Vector3} pos world position to anchor to
   * @param {object} opts       { cls, dy, dx, html }
   */
  add(text, pos, opts = {}) {
    const span = document.createElement("span");
    span.className = opts.cls || "";
    if (opts.html !== undefined) span.innerHTML = opts.html;
    else span.textContent = text;
    this.container.appendChild(span);
    const item = {
      span,
      pos: pos.clone(),
      dy: opts.dy ?? 0,
      dx: opts.dx ?? 0,
      visible: true,
    };
    this.items.push(item);
    return item;
  }

  remove(item) {
    const i = this.items.indexOf(item);
    if (i >= 0) {
      this.items.splice(i, 1);
      item.span.remove();
    }
  }

  clear() {
    for (const it of this.items) it.span.remove();
    this.items = [];
  }

  /** Reposition every label. Call once per frame. */
  update(stage) {
    if (!this.items.length) return;
    for (const it of this.items) {
      if (!it.visible) {
        it.span.style.opacity = "0";
        continue;
      }
      stage.project(it.pos, this._out);
      if (!this._out.visible) {
        it.span.style.opacity = "0";
        continue;
      }
      it.span.style.opacity = "";
      it.span.style.transform =
        `translate(${this._out.x + it.dx}px, ${this._out.y + it.dy}px) translate(-50%, -100%)`;
    }
  }
}
