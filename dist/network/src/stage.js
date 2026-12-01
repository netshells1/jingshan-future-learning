// ---------------------------------------------------------------------------
// The 3D stage.
//
// One Three.js scene holds a small "laboratory table". Each chapter mounts a
// different exhibit onto it:
//
//   01 pixels   a 28x28 field of vertical bars (one bar per pixel)
//   02 single   the same field, but each bar is a weight -> a single neuron
//   03 mlp      three layers of neurons wired together
//   04 train    an mlp whose weights visibly change while it learns
//   05 cnn      a 5x5 kernel sliding over the input, feature maps beside it
//   06 limits   the input plus an mlp/cnn switcher
//
// Everything is instanced where possible so 784 bars stay cheap.
// ---------------------------------------------------------------------------

import * as THREE from "../vendor/three.module.js";

const BLUE = new THREE.Color("#6fb2e6");
const WARM = new THREE.Color("#e0874a");
const INK = new THREE.Color("#f2f4f7");
const BG = 0x000000;

// --------------------------------------------------------------- materials
function lineMaterial(color, opacity) {
  return new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });
}

/**
 * A batch of lines rendered as a single LineSegments object.
 * `positions` is a Float32Array of 6 floats per segment.
 */
class LineBatch {
  constructor(maxSegments, color, opacity) {
    this.max = maxSegments;
    this.pos = new Float32Array(maxSegments * 6);
    this.col = new Float32Array(maxSegments * 6);
    this.count = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    geo.setDrawRange(0, 0);
    this.geo = geo;
    this.mesh = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.mesh.frustumCulled = false;
  }

  begin() {
    this.count = 0;
  }

  add(x1, y1, z1, x2, y2, z2, r, g, b) {
    if (this.count >= this.max) return;
    const o = this.count * 6;
    const p = this.pos;
    p[o] = x1; p[o + 1] = y1; p[o + 2] = z1;
    p[o + 3] = x2; p[o + 4] = y2; p[o + 5] = z2;
    const c = this.col;
    c[o] = r; c[o + 1] = g; c[o + 2] = b;
    c[o + 3] = r; c[o + 4] = g; c[o + 5] = b;
    this.count++;
  }

  end() {
    this.geo.setDrawRange(0, this.count * 2);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ stage
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BG);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.camera.position.set(0, 18, 34);
    this.camera.lookAt(0, 3, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    // Cap the device pixel ratio. On a 3x phone an uncapped ratio means 9x
    // the fragments of a 1x display, which is the single biggest cost in the
    // whole app. 2 is already crisp; beyond that the gain is invisible.
    this.maxPixelRatio = 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio));
    this.renderer.setClearColor(BG, 1);

    // ---- lighting
    this.scene.add(new THREE.AmbientLight(0x334455, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(8, 20, 14);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x6fb2e6, 0.8);
    rim.position.set(-12, 8, -10);
    this.scene.add(rim);

    // ---- root group for chapter exhibits
    this.root = new THREE.Group();
    this.scene.add(this.root);

    // ---- camera control (gentle orbit)
    this.orbit = { azimuth: 0, polar: 0.72, radius: 44, target: new THREE.Vector3(0, 3, 0) };
    this.orbitGoal = { ...this.orbit, target: this.orbit.target.clone() };
    this.dragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.autoRotate = true;

    this.clock = new THREE.Clock();
    this.needsRender = true;
    this.onPointer = null; // set by the chapter controller
    this.onHover = null;

    this.exhibits = {}; // name -> { group, update(t), dispose() }
    this.active = null;

    this._bindEvents();
    this.resize();
  }

  _bindEvents() {
    const c = this.canvas;
    const touches = new Map();
    let pinching = false;
    let lastDistance = 0;
    const pinchDistance = () => {
      const [a, b] = touches.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    c.addEventListener("pointerdown", (e) => {
      if (e.isTrusted) c.setPointerCapture(e.pointerId);
      this.autoRotate = false;
      if (e.pointerType === "touch") {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (touches.size >= 2) {
          lastDistance = pinchDistance();
          pinching = true;
          this.dragging = false;
          this.onPointer?.("up", e);
          return;
        }
      }
      if (!e.isPrimary) return;
      if (this.onPointer && this.onPointer("down", e)) return;
      this.dragging = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });
    c.addEventListener("pointermove", (e) => {
      if (touches.has(e.pointerId)) {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinching) {
          if (touches.size >= 2) {
            const distance = pinchDistance();
            if (distance > 0 && lastDistance > 0) {
              this.orbitGoal.radius = THREE.MathUtils.clamp(this.orbitGoal.radius * lastDistance / distance, 10, 65);
            }
            lastDistance = distance;
          }
          return;
        }
      }
      if (!e.isPrimary) return;
      if (!this.dragging && this.onPointer?.("move", e)) return;
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.orbitGoal.azimuth -= dx * 0.005;
      this.orbitGoal.polar = Math.max(0.18, Math.min(1.35, this.orbitGoal.polar + dy * 0.004));
      this.needsRender = true;
    });
    const up = (e) => {
      touches.delete(e.pointerId);
      if (!touches.size) pinching = false;
      if (!e.isPrimary) return;
      if (this.onPointer) this.onPointer("up", e);
      this.dragging = false;
    };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("lostpointercapture", up);
    c.addEventListener("pointerleave", (e) => {
      if (this.onPointer) this.onPointer("leave", e);
    });
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.orbitGoal.radius = Math.max(12, Math.min(52, this.orbitGoal.radius + e.deltaY * 0.02));
      this.autoRotate = false;
      this.needsRender = true;
    }, { passive: false });

    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    if (this.active === "single" || this.active === "pixels") {
      const desktop = w > 760 && !(w <= 960 && h > w);
      const offset = desktop
        ? h * (this.active === "single" ? .187 : .167)
        : w * (this.active === "single" ? -.12 : 0);
      this.camera.setViewOffset(w, h, offset, 0, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio));
    this.renderer.setSize(w, h, false);
    this.needsRender = true;
  }

  /**
   * Drop the render quality when the frame rate collapses.
   *
   * A weak GPU (or a laptop on battery) may not keep up with the full
   * resolution. Rather than let the whole page feel sticky, step the pixel
   * ratio down and turn off antialiasing. The scene stays readable, it just
   * gets a little softer.
   */
  checkPerformance(dt) {
    if (this._degraded >= 2) return;
    this._fpsAccum = (this._fpsAccum || 0) + dt;
    this._fpsFrames = (this._fpsFrames || 0) + 1;
    if (this._fpsAccum < 2) return;

    const fps = this._fpsFrames / this._fpsAccum;
    this._fpsAccum = 0;
    this._fpsFrames = 0;

    if (fps < 24) {
      this._degraded = (this._degraded || 0) + 1;
      if (this._degraded === 1) {
        // first step: render at one device pixel per CSS pixel
        this.maxPixelRatio = 1;
      } else {
        // second step: also drop antialiasing
        this.maxPixelRatio = 0.75;
      }
      this.resize();
    }
  }

  /** Swap the visible exhibit. */
  show(name) {
    if (this.active && this.exhibits[this.active]) {
      this.root.remove(this.exhibits[this.active].group);
      const old = this.exhibits[this.active];
      old.leave?.();
    }
    this.active = name;
    this.resize();
    const ex = this.exhibits[name];
    if (ex) {
      this.root.add(ex.group);
      ex.group.visible = true;
      if (ex.enter) ex.enter();
    }
    this.needsRender = true;
  }

  register(name, exhibit) {
    this.exhibits[name] = exhibit;
    exhibit.group.visible = false;
  }

  render() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    this.checkPerformance(dt);

    if (this.autoRotate && !this.dragging) {
      this.orbitGoal.azimuth += dt * 0.045;
    }
    const o = this.orbit;
    const g = this.orbitGoal;
    o.azimuth += (g.azimuth - o.azimuth) * Math.min(1, dt * 4);
    o.polar += (g.polar - o.polar) * Math.min(1, dt * 4);
    o.radius += (g.radius - o.radius) * Math.min(1, dt * 4);
    o.target.lerp(g.target, Math.min(1, dt * 4));

    const lessonField = this.active === "pixels" || this.active === "single";
    const r = o.radius * Math.max(1, (lessonField ? 1.4 : 1.45) / this.camera.aspect);
    this.camera.position.set(
      Math.sin(o.polar) * Math.sin(o.azimuth) * r,
      Math.cos(o.polar) * r + 2,
      Math.sin(o.polar) * Math.cos(o.azimuth) * r
    );
    if (lessonField) {
      this.camera.position.add(o.target);
      this.camera.position.y -= 2;
    }
    this.camera.lookAt(o.target);

    if (this.active && this.exhibits[this.active]?.update) {
      this.exhibits[this.active].update(t, dt);
    }
    this.renderer.render(this.scene, this.camera);
    this.needsRender = false;
  }

  /** Project a world point to CSS pixels within the canvas. */
  project(v3, out) {
    const p = v3.clone().project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    out.x = ((p.x + 1) / 2) * rect.width;
    out.y = ((1 - p.y) / 2) * rect.height;
    out.visible = p.z < 1;
    return out;
  }
}

// ------------------------------------------------------------- pixel field
/**
 * A 28x28 grid of instanced bars.
 *
 * `mode` selects what the bar encodes:
 *   "pixel"  height = brightness, colour = neutral
 *   "weight" height = pixel brightness, colour = weight sign/magnitude
 */
export class PixelField {
  constructor({ spacing = 0.42, size = 0.26, columns = 28, rows = 28, height = 3.4, tiles = false } = {}) {
    this.group = new THREE.Group();
    this.n = columns * rows;
    this.columns = columns;
    this.rows = rows;
    this.spacing = spacing;
    this.size = size;
    this.height = height;
    this.tiles = tiles;

    const geo = new THREE.BoxGeometry(size, 1, size);
    geo.translate(0, 0.5, 0); // pivot at the base

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: false,
      roughness: 0.55,
      metalness: 0.15,
      transparent: false,
    });

    if (tiles) {
      // Outline the top face and shade the sides of every instanced tile
      // in the same draw call. Keep the edges thin as the camera zooms.
      this.material.onBeforeCompile = shader => {
        const varying = "varying vec2 vTileUv; varying float vTopFace;\n";
        shader.vertexShader = varying + shader.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\n vTileUv = uv; vTopFace = max(normal.y, 0.0);");
        shader.fragmentShader = varying + shader.fragmentShader.replace("#include <color_fragment>", `
          #include <color_fragment>
          vec2 edge = min(vTileUv, 1.0 - vTileUv) / max(fwidth(vTileUv), vec2(0.001));
          float rim = vTopFace * (1.0 - smoothstep(0.0, 0.85, min(edge.x, edge.y)));
          diffuseColor.rgb *= mix(0.42 + 0.58 * vTileUv.y, 1.0, vTopFace);
          diffuseColor.rgb += rim * vec3(0.039, 0.047, 0.061);
        `);
      };
    }
    this.mesh = new THREE.InstancedMesh(geo, this.material, this.n);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.mesh);

    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this.width = (columns - 1) * spacing + size;
    this.depth = (rows - 1) * spacing + size;
  }

  cellAt(ndc, camera) {
    this.pickRay ??= new THREE.Raycaster();
    this.pickRay.setFromCamera(ndc, camera);
    const hit = this.pickRay.intersectObject(this.mesh, false)[0];
    if (hit) return hit.instanceId;
    const origin = this.mesh.getWorldPosition(this._p);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(origin.y + .12));
    const pos = this.pickRay.ray.intersectPlane(plane, this._p);
    if (!pos) return -1;
    this.mesh.worldToLocal(pos);
    const col = Math.round(pos.x / this.spacing + (this.columns - 1) / 2);
    const row = Math.round(pos.z / this.spacing + (this.rows - 1) / 2);
    return col >= 0 && col < this.columns && row >= 0 && row < this.rows
      ? row * this.columns + col : -1;
  }

  /** World position of pixel (col,row). */
  positionOf(col, row, out) {
    const x = (col - (this.columns - 1) / 2) * this.spacing;
    const z = (row - (this.rows - 1) / 2) * this.spacing;
    return (out || new THREE.Vector3()).set(x, 0, z);
  }

  /**
   * values: Float32Array(784) in [0,1] — the pixel brightness
   * weights: optional Float32Array(784) in [-1,1] — the weight per pixel
   */
  update(values, weights, weightScale = 1, entry = 1) {
    const { _m: m, _q: q, _p: p, _s: s, _c: c } = this;
    for (let i = 0; i < this.n; i++) {
      const v = values[i];
      const col = i % this.columns;
      const row = (i / this.columns) | 0;
      this.positionOf(col, row, p);
      if (entry < 1) {
        const phase = (i * 149 % 821) / 821;
        const offset = Math.max(0, 1 - entry * 1.6 + phase * .6);
        p.y += offset ** 3 * (3 + 7 * phase);
      }

      const h = 0.12 + v * this.height;
      s.set(1, h, 1);
      m.compose(p, q, s);
      this.mesh.setMatrixAt(i, m);

      if (this.tiles) {
        // Neutral tiles stay legible at zero input. A stroke brightens the
        // tile independently of the sign of its hand-painted weight.
        const weight = weights?.[i] || 0;
        c.setHex(weights ? 0x202d3d : 0x04080f);
        if (weight) c.lerp(weight > 0 ? BLUE : WARM, Math.min(1, Math.abs(weight)) * 0.9);
        if (weights) c.lerp(INK, v * Math.abs(weight) * .9);
        else if (v > 0) {
          c.setHex(0x15385b).lerp(BLUE, v * v).lerp(INK, v ** 3).multiplyScalar(.7 + 1.7 * v);
        }
      } else if (weights) {
        const w = weights[i] * weightScale;
        const mag = Math.min(1, Math.abs(w));
        if (w >= 0) c.copy(BLUE).lerp(INK, mag * 0.55);
        else c.copy(WARM).lerp(INK, mag * 0.35);
        c.multiplyScalar(0.25 + mag * 0.95);
      } else {
        const b = 0.12 + v * 1.5;
        c.setRGB(b * 0.72, b * 0.82, b);
      }
      this.mesh.setColorAt(i, c);
    }
    this.mesh.boundingSphere = null;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

// ------------------------------------------------------------------ neuron
export function makeNeuron(radius = 0.62, color = 0xdfe8f5) {
  const geo = new THREE.SphereGeometry(radius, 32, 24);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.34,
    metalness: 0.18,
    emissive: new THREE.Color(color).multiplyScalar(0.12),
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.baseColor = new THREE.Color(color);
  return mesh;
}

export { THREE, BLUE, WARM, INK, LineBatch, lineMaterial };
