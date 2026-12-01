// ---------------------------------------------------------------------------
// Chapter exhibits — the 3D furniture for each chapter.
//
// Every exhibit exposes:
//   group    THREE.Group added to the stage
//   enter()  called when the chapter becomes active
//   update(t, dt)  called each frame
//   dispose()  cleanup
// ---------------------------------------------------------------------------

import {
  THREE, BLUE, WARM, INK, LineBatch,
  PixelField, makeNeuron,
} from "./stage.js";
// --------------------------------------------------------------- helpers
function label(text, cls = "") {
  const el = document.createElement("span");
  el.className = cls;
  el.textContent = text;
  return el;
}

/** A soft glowing disc used as the "neuron" body. */
function glowSprite(color, size) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    color,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const s = new THREE.Sprite(mat);
  s.scale.set(size, size, 1);
  return s;
}

// =========================================================== 01  pixels
function setTableView(state, radius, polar, target) {
  const stage = state.stage;
  stage.orbitGoal.radius = radius;
  stage.orbitGoal.polar = polar;
  stage.orbitGoal.azimuth = 0;
  stage.orbitGoal.target.copy(target);
  stage.autoRotate = false;
}

function fieldEntrance() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? -Infinity : performance.now();
}

function caption(state, title, sub, pos) {
  return state.overlay.add(title, pos, { cls: "lay", html: `${title}<em>${sub}</em>` });
}

export function createPixelsExhibit(state) {
  const group = new THREE.Group();
  const field = new PixelField({ size: 0.385, height: 2.4, tiles: true });
  const values = new Float32Array(784);
  group.add(field.group);
  let cap, enteredAt, renderedRevision;
  return {
    group,
    cellAt: (ndc, camera) => field.cellAt(ndc, camera),
    valueAt: i => state.resolution === 28 ? state.currentPixels[i] : values[i],
    enter() {
      enteredAt = fieldEntrance();
      renderedRevision = -1;
      setTableView(state, 22.84, .63, new THREE.Vector3(0, -3.56, 0));
      cap = caption(state, "28 × 28 = 784 个像素", "pixels", new THREE.Vector3(0, 0.5, -6.1));
    },
    update() {
      const entry = Math.min(1, (performance.now() - enteredAt) / 750);
      if (entry === 1 && renderedRevision === state.fieldRevision) return;
      if (entry === 1) renderedRevision = state.fieldRevision;
      const pixels = state.currentPixels;
      const block = 28 / state.resolution;
      if (block === 1) {
        field.update(pixels, null, 1, entry);
        return;
      }
      for (let row = 0; row < 28; row += block) {
        for (let col = 0; col < 28; col += block) {
          let sum = 0;
          for (let y = 0; y < block; y++) {
            const start = (row + y) * 28 + col;
            for (let x = 0; x < block; x++) sum += pixels[start + x];
          }
          for (let y = 0; y < block; y++) {
            const start = (row + y) * 28 + col;
            values.fill(sum / (block * block), start, start + block);
          }
        }
      }
      field.update(values, null, 1, entry);
    },
    leave() {
      state.overlay.remove(cap);
      document.getElementById("tip").style.display = "none";
      document.getElementById("padOv")?.classList.remove("on");
    },
  };
}

function lineMat(color, opacity) {
  return new THREE.LineBasicMaterial({ color, transparent: true, opacity });
}

// ========================================================== 02  single
export function createSingleExhibit(state) {
  const group = new THREE.Group();
  const field = new PixelField({ size: 0.385, height: 2.05, tiles: true });
  field.group.position.x = -9;
  group.add(field.group);
  const neuron = makeNeuron(1.12, 0xc4e2f3);
  neuron.position.set(2.82, 1.55, 0);
  neuron.material.roughness = 1;
  neuron.material.metalness = 0;
  group.add(neuron);

  const path = Array.from({ length: 129 }, (_, i) => {
    const angle = i * Math.PI / 64;
    return new THREE.Vector3(Math.cos(angle) * 1.52, 0, Math.sin(angle) * 1.52);
  });
  const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path), lineMat(0xecf5ff, 0.72));
  ring.position.copy(neuron.position);
  ring.rotation.z = -0.19;
  group.add(ring);

  // The dim sphere below the tabletop is its reflected image. A soft disc
  // feathers the edge at grazing angles.
  const reflection = makeNeuron(1.1, 0x5487ac);
  reflection.position.copy(neuron.position);
  reflection.position.y *= -1;
  reflection.material.transparent = true;
  reflection.material.roughness = 1;
  reflection.material.metalness = 0;
  reflection.material.opacity = 0.4;
  group.add(reflection);
  const glow = glowSprite(0x325c7e, 3.6);
  glow.position.copy(reflection.position);
  group.add(glow);

  const segments = 7;
  const links = new LineBatch(784 * segments, 0xffffff, 0.72);
  group.add(links.mesh);
  const reflectedLinks = new THREE.LineSegments(links.geo, links.mesh.material.clone());
  reflectedLinks.material.opacity = 0.105;
  reflectedLinks.scale.y = -1;
  reflectedLinks.frustumCulled = false;
  group.add(reflectedLinks);
  const base = new THREE.Vector3();
  const captions = [];
  let enteredAt, renderedRevision;
  return {
    group,
    cellAt: (ndc, camera) => field.cellAt(ndc, camera),
    enter() {
      enteredAt = fieldEntrance();
      renderedRevision = -1;
      setTableView(state, 26.45, .918, new THREE.Vector3(-3.02, -.15, 0));
      captions.push(caption(state, "784 个输入", "inputs", new THREE.Vector3(-9, 0.35, -6.2)));
      captions.push(caption(state, "神经元", "a = f(z)", new THREE.Vector3(2.83, 3.92, 0)));
      document.body.classList.toggle("brush", Boolean(state.brush));
    },
    update(t) {
      if (Number.isFinite(enteredAt)) ring.rotation.x = .13 * Math.sin(t * .42);
      const entry = Math.min(1, (performance.now() - enteredAt) / 750);
      if (entry === 1 && renderedRevision === state.fieldRevision) return;
      if (entry === 1) renderedRevision = state.fieldRevision;
      const px = state.currentPixels;
      const weights = state.weights;
      field.update(px, weights, 1, entry);
      const strength = Math.min(1, Math.max(0, state.output));
      neuron.material.emissive.setRGB(.08 + strength * .39, .13 + strength * .43, .2 + strength * .45);
      neuron.material.color.copy(BLUE).lerp(INK, strength * .8);
      glow.material.opacity = .14 + .18 * strength;
      reflection.material.opacity = .21 + strength * .24;
      links.begin();
      for (let i = 0; i < 784; i++) {
        const contribution = weights[i] * px[i];
        if (Math.abs(contribution) < 0.025) continue;
        field.positionOf(i % 28, Math.floor(i / 28), base);
        const x0 = base.x + field.group.position.x, z0 = base.z;
        const y0 = .12 + px[i] * field.height;
        const color = contribution > 0 ? BLUE : WARM;
        const intensity = Math.min(1, Math.abs(contribution)) * .9;
        let prevX = x0, prevY = y0, prevZ = z0;
        for (let j = 1; j <= segments; j++) {
          const f = j / segments;
          const x = x0 + (neuron.position.x - x0) * f;
          const y = y0 + (neuron.position.y - y0) * f + Math.sin(Math.PI * f) * 1.15;
          const z = z0 * (1 - f);
          links.add(prevX, prevY, prevZ, x, y, z, color.r * intensity, color.g * intensity, color.b * intensity);
          prevX = x; prevY = y; prevZ = z;
        }
      }
      links.end();
    },
    leave() {
      for (const cap of captions.splice(0)) state.overlay.remove(cap);
      document.body.classList.remove("brush");
      document.getElementById("tip").style.display = "none";
    },
  };
}

// ============================================================= 03–06
/** Meshes use the same row-major ordering as the weight tensors. */
function layerColumns(group, x, count, across, size) {
  const geo = new THREE.BoxGeometry(size, 1, size);
  return Array.from({ length: count }, (_, i) => {
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: BLUE, roughness: 0.46 }));
    mesh.position.set(x + ((i % across) - (across - 1) / 2) * (size + 0.18), 0,
      (Math.floor(i / across) - (Math.ceil(count / across) - 1) / 2) * (across === 1 ? 1.05 : size + 0.18));
    mesh.userData.index = i;
    group.add(mesh);
    const reflection = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: BLUE, transparent: true, opacity: 0.08, depthWrite: false,
    }));
    group.add(reflection);
    mesh.userData.reflection = reflection;
    return mesh;
  });
}

function lightColumns(nodes, values, output) {
  let max = Math.max(0.001, ...values);
  const best = values.indexOf(max);
  nodes.forEach((node, i) => {
    const v = values[i] / max;
    node.scale.y = 0.12 + (output ? 5.2 : 3.6) * v;
    node.position.y = node.scale.y / 2;
    node.material.color.setHex(0x082b4c).lerp(BLUE, Math.min(1, v * 3)).lerp(INK, v * v);
    if (output && i === best) node.material.color.copy(INK);
    node.material.emissive.copy(node.material.color).multiplyScalar(0.22);
    const reflection = node.userData.reflection;
    reflection.scale.set(1, node.scale.y * 0.58, 1);
    reflection.position.set(node.position.x, -reflection.scale.y / 2, node.position.z);
    reflection.material.color.copy(node.material.color);
  });
}

const CURVE_STEPS = 10;
function addArc(batch, a, b, color, brightness) {
  const arch = Math.min(4.8, 1.1 + Math.abs(b.x - a.x) * 0.28);
  let x = a.x, y = a.y, z = a.z;
  const r = color.r * brightness, g = color.g * brightness, blue = color.b * brightness;
  for (let k = 1; k <= CURVE_STEPS; k++) {
    const t = k / CURVE_STEPS;
    const nx = a.x + (b.x - a.x) * t;
    const ny = a.y + (b.y - a.y) * t + 4 * arch * t * (1 - t);
    const nz = a.z + (b.z - a.z) * t;
    batch.add(x, y, z, nx, ny, nz, r, g, blue);
    x = nx; y = ny; z = nz;
  }
}

function mapTexture(size) {
  const bytes = new Uint8Array(size * size * 4);
  const tex = new THREE.DataTexture(bytes, size, size);
  tex.magFilter = THREE.NearestFilter;
  tex.flipY = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintWeights(texture, weights, stride, offset) {
  const bytes = texture.image.data;
  let peak = 0.001;
  for (let i = 0; i < bytes.length / 4; i++) peak = Math.max(peak, Math.abs(weights[i * stride + offset]));
  for (let i = 0; i < bytes.length / 4; i++) {
    const value = weights[i * stride + offset] / peak;
    const m = Math.min(1, Math.abs(value) * 1.7);
    bytes[i * 4] = 12 + m * (value < 0 ? 220 : 100);
    bytes[i * 4 + 1] = 17 + m * (value < 0 ? 110 : 168);
    bytes[i * 4 + 2] = 24 + m * (value < 0 ? 45 : 210);
    bytes[i * 4 + 3] = 255;
  }
  texture.needsUpdate = true;
}

function pickMesh(event, stage, meshes) {
  const rect = stage.canvas.getBoundingClientRect();
  const point = new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1,
    1 - (event.clientY - rect.top) / rect.height * 2);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(point, stage.camera);
  return ray.intersectObjects(meshes, false)[0]?.object;
}

function layerLabels(state) {
  const items = [];
  return {
    add(name, count, x, z) {
      items.push(state.overlay.add('', new THREE.Vector3(x, 0.5, z), {
        cls: 'lay', html: name + '<em>' + count + '</em>', dy: -9,
      }));
    },
    digits(nodes) {
      const labels = nodes.map((n, i) => {
        const label = state.overlay.add(String(i), n.position, { cls: 'dig', dx: 14, dy: 8 });
        items.push(label);
        return label;
      });
      return probs => {
        const best = probs.indexOf(Math.max(...probs));
        labels.forEach((item, i) => {
          item.pos.set(nodes[i].position.x + 0.5, 0, nodes[i].position.z);
          item.span.classList.toggle('top', i === best);
          item.span.innerHTML = i === best ? i + '<small>' + (100 * probs[i]).toFixed(probs[i] > 0.995 ? 0 : 1) + '%</small>' : String(i);
        });
      };
    },
    clear() { for (const item of items.splice(0)) state.overlay.remove(item); },
  };
}

function denseExhibit(state, training = false) {
  const group = new THREE.Group();
  const field = new PixelField({ spacing: 0.26, size: 0.22 });
  field.group.position.x = -14;
  group.add(field.group);
  const grid = Array.from({ length: 784 }, (_, i) => {
    const p = field.positionOf(i % 28, Math.floor(i / 28), new THREE.Vector3());
    return p.add(field.group.position);
  });
  const layers = [
    layerColumns(group, -4.5, 32, 4, 0.65),
    layerColumns(group, 3, 16, 4, 0.78),
    layerColumns(group, 11.5, 10, 1, 0.65),
  ];
  const batches = [3000, 512, 160].map(max => {
    const lines = new LineBatch(max * CURVE_STEPS, 0xffffff, 0.35);
    // Each arc consists of the same number of line segments. Interpolate
    // its position along the arc so a replay travels from source to target.
    const along = new Float32Array(max * CURVE_STEPS * 2);
    for (let j = 0; j < along.length; j += 2) {
      const step = (j / 2) % CURVE_STEPS;
      along[j] = step / CURVE_STEPS;
      along[j + 1] = (step + 1) / CURVE_STEPS;
    }
    lines.geo.setAttribute('arcPosition', new THREE.BufferAttribute(along, 1));
    lines.progress = { value: 1 };
    lines.mesh.material.onBeforeCompile = shader => {
      shader.uniforms.progress = lines.progress;
      shader.vertexShader = 'attribute float arcPosition; varying float vArcPosition;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvArcPosition = arcPosition;');
      shader.fragmentShader = 'uniform float progress; varying float vArcPosition;\n' +
        shader.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif (vArcPosition > progress) discard;');
    };
    group.add(lines.mesh);
    return lines;
  });
  const maps = (training ? layers[0] : [layers[0][0]]).map(() => {
    const material = new THREE.SpriteMaterial({ map: mapTexture(28), transparent: true, opacity: 0.93 });
    const sprite = new THREE.Sprite(material);
    sprite.scale.setScalar(training ? 0.94 : 2.9);
    group.add(sprite);
    return sprite;
  });
  const captions = layerLabels(state);
  const last = new Float32Array(784).fill(-1);
  let digits, selected = -1, oldLimit, dirty = true, flow = 3, previousModel;
  const top = new THREE.Vector3(), end = new THREE.Vector3();

  function drawConnections(batch, weights, input, source, dest, limit) {
    const edges = [];
    for (let i = 0; i < input.length; i++) {
      if (!input[i]) continue;
      for (let j = 0; j < dest.length; j++) {
        const index = i * dest.length + j;
        const contribution = weights[index] * input[i];
        if (Math.abs(contribution) > 0.012) edges.push(index);
      }
    }
    const score = i => Math.abs(weights[i] * input[Math.floor(i / dest.length)]);
    edges.sort((a, b) => score(b) - score(a));
    batch.begin();
    for (let k = 0; k < Math.min(limit, edges.length); k++) {
      const index = edges[k], i = Math.floor(index / dest.length), j = index % dest.length;
      if (source) {
        top.copy(source[i].position);
        top.y *= 2;
      } else {
        top.copy(grid[i]);
        top.y = 0.12 + input[i] * 3.4;
      }
      end.copy(dest[j].position);
      end.y *= 2;
      const magnitude = Math.min(1, score(index));
      addArc(batch, top, end, weights[index] > 0 ? BLUE : WARM, 0.24 + 0.65 * magnitude);
    }
    batch.end();
  }

  function refresh(model) {
    const pixels = state.currentPixels;
    const { a1, a2, probs } = model.forward(pixels);
    const weights = selected >= 0 && !training ? model.weightRow(1, selected) : null;
    field.update(pixels, weights, 4);
    const values = [a1, a2, probs];
    layers.forEach((nodes, i) => lightColumns(nodes, values[i], i === 2));
    digits(probs);
    const limit = state.linkCount ?? 1100;
    const budgets = [Math.ceil(limit * 0.72), Math.floor(limit * 0.21), Math.floor(limit * 0.07)];
    drawConnections(batches[0], model.w1, pixels, null, layers[0], budgets[0]);
    drawConnections(batches[1], model.w2, a1, layers[0], layers[1], budgets[1]);
    drawConnections(batches[2], model.w3, a2, layers[1], layers[2], budgets[2]);
    maps.forEach((map, index) => {
      const i = training ? index : selected;
      map.visible = i >= 0;
      if (map.visible) {
        paintWeights(map.material.map, model.w1, 32, i);
        map.position.copy(layers[0][i].position);
        map.position.y = training ? 6.0 + Math.floor(i / 4) * 0.32 : layers[0][i].scale.y + 2;
      }
    });
    last.set(pixels);
    oldLimit = limit;
    dirty = false;
    if (training) state.trainerTick = false;
  }

  return {
    group,
    enter() {
      Object.assign(state.stage.orbitGoal, { radius: 37, polar: 1.05, azimuth: -0.18 });
      state.stage.orbitGoal.target.set(3.1, 1.6, 0);
      state.stage.autoRotate = false;
      [['输入层',784,-14], ['隐藏层 1',32,-4.5], ['隐藏层 2',16,3], ['输出层',10,11.5]]
        .forEach(([title, n, x]) => captions.add(title, n, x, -5.4));
      digits = captions.digits(layers[2]);
      dirty = true;
    },
    leave() { captions.clear(); },
    pick(event) { return pickMesh(event, state.stage, layers[0])?.userData.index; },
    select(index) { selected = index; dirty = true; },
    replay() { flow = 0; },
    update(t, dt) {
      const model = training ? state.trainer : state.mlp;
      if (!model) return;
      if (dirty || model !== previousModel || (training && state.trainerTick) ||
          oldLimit !== (state.linkCount ?? 1100) || !last.every((v, i) => v === state.currentPixels[i])) {
        refresh(model);
        previousModel = model;
      }
      flow = Math.min(3, flow + dt * 2.3);
      batches.forEach((batch, i) => {
        const stage = Math.max(0, Math.min(1, flow - i));
        batch.progress.value = stage;
        batch.mesh.visible = stage > 0;
        layers[i].forEach(n => { n.visible = n.userData.reflection.visible = stage > 0.5; });
      });
    },
  };
}

export function createMlpExhibit(state) { return denseExhibit(state); }
export function createTrainExhibit(state) { return denseExhibit(state, true); }
export function createCnnExhibit(state) {
  const group = new THREE.Group();
  const field = new PixelField({ spacing: 0.20, size: 0.18, height: 1.4, tiles: true });
  field.group.position.x = -15;
  group.add(field.group);
  const maps = [];
  const picks = [];
  const specs = [
    { key: 'p1', count: 6, size: 24, x: -8.7, name: '卷积', layer: 1 },
    { key: 'q1', count: 6, size: 12, x: -3.5, name: '池化', layer: 1 },
    { key: 'p2', count: 12, size: 8, x: 2, name: '卷积', layer: 2 },
    { key: 'q2', count: 12, size: 4, x: 8.2, name: '池化', layer: 2 },
  ];
  for (const spec of specs) {
    const across = spec.count === 6 ? 2 : 3;
    for (let i = 0; i < spec.count; i++) {
      const spacing = 1.55 / spec.size;
      const tile = new PixelField({ columns: spec.size, rows: spec.size, spacing, size: spacing * 0.9, height: 1.15, tiles: true });
      tile.group.position.set(spec.x + (i % across - (across - 1) / 2) * 1.85, 0,
        (Math.floor(i / across) - (spec.count / across - 1) / 2) * 2.1);
      group.add(tile.group);
      const pick = new THREE.Mesh(new THREE.BoxGeometry(1.71, 1.1, 1.71),
        new THREE.MeshBasicMaterial({ visible: false }));
      pick.position.copy(tile.group.position);
      pick.position.y = 0.55;
      pick.userData.selection = { layer: spec.layer, index: i };
      group.add(pick);
      picks.push(pick);
      maps.push({ tile, spec, index: i, scaled: new Float32Array(spec.size ** 2) });
    }
  }
  const output = layerColumns(group, 14.5, 10, 1, 0.62);
  const edges = new LineBatch(960 * CURVE_STEPS, 0xffffff, 0.36);
  group.add(edges.mesh);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 0.08, 1)),
    new THREE.LineBasicMaterial({ color: 0xffca7e }));
  const resultCell = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.10),
    new THREE.MeshBasicMaterial({ color: 0xffca7e }));
  const scanLink = new LineBatch(CURVE_STEPS, 0xffffff, 0.78);
  const featureOutline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.68, 0.04, 1.68)),
    new THREE.LineBasicMaterial({ color: 0x95cef5 }));
  featureOutline.visible = false;
  group.add(frame, featureOutline, resultCell, scanLink.mesh);
  const captions = layerLabels(state);
  const last = new Float32Array(784).fill(-1);
  let digits, scan = 0, scanChannel = 0;
  function refresh() {
    const cnn = state.cnn.forward(state.currentPixels);
    field.update(state.currentPixels);
    const prevMaps = {};
    edges.begin();
    for (const { tile, spec, index, scaled } of maps) {
      const values = cnn[spec.key].subarray(index * scaled.length, (index + 1) * scaled.length);
      const max = Math.max(0.001, ...values);
      for (let k = 0; k < scaled.length; k++) scaled[k] = values[k] / max;
      tile.update(scaled);
      const p = tile.group.position;
      (prevMaps[spec.key] ??= []).push(p);
      if (spec.key === 'p1') {
        addArc(edges, field.group.position, p, BLUE, 0.46);
      } else if (spec.key === 'p2') {
        for (const from of prevMaps.q1) addArc(edges, from, p, BLUE, 0.25);
      } else {
        const from = prevMaps[spec.key === 'q1' ? 'p1' : 'p2'][index];
        addArc(edges, from, p, BLUE, 0.50);
      }
    }
    lightColumns(output, cnn.probs, true);
    digits(cnn.probs);
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 10; j++) {
        let contribution = 0;
        for (let k = 0; k < 16; k++) {
          const idx = i * 16 + k;
          contribution += cnn.q2[idx] * cnn.w4[idx * 10 + j];
        }
        addArc(edges, prevMaps.q2[i], output[j].position,
          contribution < 0 ? WARM : BLUE, Math.min(1, 0.16 + Math.abs(contribution) * 0.3));
      }
    }
    edges.end();
    last.set(state.currentPixels);
  }
  return {
    group,
    enter() {
      Object.assign(state.stage.orbitGoal, { radius: 40, polar: 0.77, azimuth: -0.52 });
      state.stage.orbitGoal.target.set(4.5, -2.1, 0);
      state.stage.autoRotate = false;
      captions.add('输入', '28 × 28', -15, -4.3);
      for (const spec of specs) captions.add(spec.name, spec.count + ' × ' + spec.size + ' × ' + spec.size, spec.x, -5.5);
      captions.add('输出层', 10, 14.5, -6);
      digits = captions.digits(output);
      last.fill(-1);
    },
    leave() { captions.clear(); },
    pick(event) { return pickMesh(event, state.stage, picks)?.userData.selection; },
    select({ layer, index }) {
      if (layer === 1) scanChannel = index;
      const key = layer === 1 ? 'p1' : 'p2';
      const selected = maps.find(map => map.spec.key === key && map.index === index);
      featureOutline.position.copy(selected.tile.group.position);
      featureOutline.position.y = 0.16;
      featureOutline.visible = true;
    },
    restartScan() { scan = 0; },
    update(t, dt) {
      if (!last.every((v, i) => v === state.currentPixels[i])) refresh();
      frame.visible = resultCell.visible = scanLink.mesh.visible = state.scanning && state.chapter === 'cnn';
      if (frame.visible) {
        scan = (scan + dt * state.scanSpeed * 96) % 576;
        const i = Math.floor(scan), x = i % 24, y = Math.floor(i / 24);
        let peak = 0;
        for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++)
          peak = Math.max(peak, state.currentPixels[(y + r) * 28 + x + c]);
        frame.position.set(-15 + (x - 11.5) * 0.2, 0.19 + peak * 1.4, (y - 11.5) * 0.2);
        const map = maps[scanChannel];
        map.tile.positionOf(x, y, resultCell.position).add(map.tile.group.position);
        resultCell.position.y = 0.2 + map.scaled[i] * map.tile.height;
        scanLink.begin();
        addArc(scanLink, frame.position, resultCell.position, WARM, 1);
        scanLink.end();
      }
    },
  };
}

export function createLimitsExhibit(state) {
  const group = new THREE.Group();
  const networks = {};
  let active;
  function select() {
    if (active) {
      active.leave();
      group.remove(active.group);
    }
    const id = state.limitsNetwork;
    networks[id] ??= id === 'cnn' ? createCnnExhibit(state) : denseExhibit(state);
    active = networks[id];
    group.add(active.group);
    active.enter();
  }
  return {
    group, enter: select, select,
    leave() { if (active) { active.leave(); group.remove(active.group); active = null; } },
    update(t, dt) { active?.update(t, dt); },
  };
}

export { label, glowSprite, lineMat };
