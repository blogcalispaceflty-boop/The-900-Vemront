// ---------------------------------------------------------------------------
// THE 900 — 3D floor-plan model (the "dollhouse" view from the reference)
// The real 3D floor-plan render is laid on a slab and its walls are extruded
// from a wall-mask generated from the same image, so walls physically rise.
// ---------------------------------------------------------------------------
import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { PLANS } from './data.js';

const loadImage = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const pixels = (img) => {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, img.width, img.height).data;
};

// greedy rectangle merge of a binary grid -> few boxes
function greedyRects(mask, w, h) {
  const used = new Uint8Array(w * h), rects = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x; if (!mask[k] || used[k]) continue;
    let x2 = x; while (x2 + 1 < w && mask[y * w + x2 + 1] && !used[y * w + x2 + 1]) x2++;
    let y2 = y;
    outer: while (y2 + 1 < h) {
      for (let xx = x; xx <= x2; xx++) { const kk = (y2 + 1) * w + xx; if (!mask[kk] || used[kk]) break outer; }
      y2++;
    }
    for (let yy = y; yy <= y2; yy++) for (let xx = x; xx <= x2; xx++) used[yy * w + xx] = 1;
    rects.push([x, y, x2 + 1, y2 + 1]);
  }
  return rects;
}

function gridMask(data, iw, ih, cell, test) {
  const w = Math.ceil(iw / cell), h = Math.ceil(ih / cell), m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let on = 0, n = 0;
    for (let yy = y * cell; yy < Math.min(ih, (y + 1) * cell); yy++)
      for (let xx = x * cell; xx < Math.min(iw, (x + 1) * cell); xx++) { n++; if (test(data, (yy * iw + xx) * 4)) on++; }
    m[y * w + x] = on * 2 >= n ? 1 : 0;
  }
  return { m, w, h };
}

// Turn the traced wall mask into clean, straight walls (pixel rects).
// Loose specks (counters, window glare, appliances) are dropped, ragged edges squared off.
function straightWalls(src, W, H) {
  const comps = (m) => {
    const seen = new Uint8Array(W * H), res = [];
    for (let i = 0; i < m.length; i++) {
      if (!m[i] || seen[i]) continue;
      const st = [i], px = []; seen[i] = 1; let x1 = W, y1 = H, x2 = 0, y2 = 0;
      while (st.length) {
        const k = st.pop(), x = k % W, y = (k - x) / W; px.push(k);
        x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, v = y + dy, q = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && m[q] && !seen[q]) { seen[q] = 1; st.push(q); } }
      }
      res.push({ px, x1, y1, x2: x2 + 1, y2: y2 + 1 });
    }
    return res;
  };
  const main = new Uint8Array(W * H);
  comps(src).filter((c) => c.x2 - c.x1 > W * 0.4 || c.y2 - c.y1 > H * 0.4).forEach((c) => c.px.forEach((k) => (main[k] = 1)));
  const runs = (horiz) => {                                  // keep only long runs, bridging tiny gaps
    const o = new Uint8Array(W * H), A = horiz ? H : W, B = horiz ? W : H, at = (a, b) => (horiz ? a * W + b : b * W + a);
    for (let a = 0; a < A; a++) for (let b = 0; b < B;) {
      if (!main[at(a, b)]) { b++; continue; }
      let e = b, gap = 0; for (let q = b; q < B && gap <= 3; q++) { if (main[at(a, q)]) { e = q; gap = 0; } else gap++; }
      if (e - b >= 22) for (let q = b; q <= e; q++) o[at(a, q)] = 1;
      b = e + 1;
    }
    return comps(o).map((c) => {
      const t1 = horiz ? c.y1 : c.x1, n = (horiz ? c.y2 - c.y1 : c.x2 - c.x1), len = horiz ? c.x2 - c.x1 : c.y2 - c.y1, cnt = new Array(n).fill(0);
      c.px.forEach((k) => cnt[(horiz ? Math.floor(k / W) : k % W) - t1]++);
      const max = Math.max(...cnt), on = cnt.map((v, i) => (v > max * 0.45 ? i : -1)).filter((i) => i >= 0), a = t1 + on[0], b = t1 + on[on.length - 1] + 1;
      return b - a > 16 || len < 22 ? null : horiz ? [c.x1, a, c.x2, b] : [a, c.y1, b, c.y2];
    }).filter(Boolean);
  };
  const h = runs(true), v = runs(false), N = 9;
  // run each wall through to the far face of the wall it meets, so corners close
  h.forEach((w) => v.forEach((q) => { if (w[3] < q[1] - N || w[1] > q[3] + N) return; if (Math.abs(w[0] - q[2]) <= N || (w[0] > q[0] && w[0] < q[2])) w[0] = Math.min(w[0], q[0]); if (Math.abs(w[2] - q[0]) <= N || (w[2] > q[0] && w[2] < q[2])) w[2] = Math.max(w[2], q[2]); }));
  v.forEach((w) => h.forEach((q) => { if (w[2] < q[0] - N || w[0] > q[2] + N) return; if (Math.abs(w[1] - q[3]) <= N || (w[1] > q[1] && w[1] < q[3])) w[1] = Math.min(w[1], q[1]); if (Math.abs(w[3] - q[1]) <= N || (w[3] > q[1] && w[3] < q[3])) w[3] = Math.max(w[3], q[3]); }));
  // angled returns and short stubs that the straight pass missed
  const left = main.slice();
  [...h, ...v].forEach(([x1, y1, x2, y2]) => { for (let y = Math.max(0, y1 - 4); y < Math.min(H, y2 + 4); y++) for (let x = Math.max(0, x1 - 4); x < Math.min(W, x2 + 4); x++) left[y * W + x] = 0; });
  const rest = new Uint8Array(W * H); comps(left).filter((c) => c.px.length > 50).forEach((c) => c.px.forEach((k) => (rest[k] = 1)));
  return [...h, ...v, ...greedyRects(rest, W, H)];
}

export const WALL_H = 0.62;

export class UnitModel {
  constructor(renderer, aspect = 1, base = '/Home/3d/plans/') {
    this.base = base;
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 200);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 5, maxDistance: 26,
      maxPolarAngle: Math.PI * 0.42, rotateSpeed: 0.6, autoRotateSpeed: 0.35 });
    this.controls.enabled = false;

    const s = this.scene;
    s.add(new THREE.HemisphereLight('#ffffff', '#9a9084', 1.5));
    const key = new THREE.DirectionalLight('#fff3e2', 2.0);
    key.position.set(-6, 12, 5); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    s.add(key);
    const rim = new THREE.DirectionalLight('#ffffff', 0.35); rim.position.set(8, 6, -8); s.add(rim);

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.35 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.42; shadow.receiveShadow = true; s.add(shadow);

    this.group = new THREE.Group(); s.add(this.group);
    this.cache = new Map();
  }

  async load(planKey) {
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); });
    this.group.clear();
    this.planKey = planKey;
    const [img, himg] = await Promise.all([loadImage(`${this.base}${planKey}_cut.webp`), loadImage(`${this.base}${planKey}_h.png`)]);
    const iw = img.width, ih = img.height;
    const P = 10 / Math.max(iw, ih);           // model ~10 units across
    this.W = iw * P; this.H = ih * P;
    const toX = (px) => (px / iw - 0.5) * this.W, toZ = (py) => (py / ih - 0.5) * this.H;

    // floor = the actual 3D render
    const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H),
      new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.group.add(floor);

    // slab following the exact outline of the home
    const alpha = pixels(img);
    const sm = gridMask(alpha, iw, ih, 3, (d, i) => d[i + 3] > 128);
    const slabRects = greedyRects(sm.m, sm.w, sm.h);
    const slabMat = new THREE.MeshStandardMaterial({ color: '#ece8e1', roughness: 0.8 });
    const slab = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), slabMat, slabRects.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    slabRects.forEach(([x1, y1, x2, y2], i) => {
      const px1 = x1 * 3, py1 = y1 * 3, px2 = Math.min(iw, x2 * 3), py2 = Math.min(ih, y2 * 3);
      v.set((toX(px1) + toX(px2)) / 2, -0.23, (toZ(py1) + toZ(py2)) / 2);
      sc.set(toX(px2) - toX(px1), 0.4, toZ(py2) - toZ(py1));
      slab.setMatrixAt(i, M.compose(v, q, sc));
    });
    slab.castShadow = true; slab.receiveShadow = true;
    this.group.add(slab);

    // walls extruded from the wall mask
    const hd = pixels(himg);
    const wm = new Uint8Array(iw * ih); for (let i = 0; i < wm.length; i++) wm[i] = hd[i * 4] > 128 ? 1 : 0;
    const wallRects = straightWalls(wm, iw, ih);
    const wallGeo = new THREE.BoxGeometry(1, 1, 1); wallGeo.translate(0, 0.5, 0);
    const wallMat = new THREE.MeshStandardMaterial({ color: '#f7f5f1', roughness: 0.75 });
    const walls = new THREE.InstancedMesh(wallGeo, wallMat, wallRects.length);
    wallRects.forEach(([x1, y1, x2, y2], i) => {
      const px1 = x1, py1 = y1, px2 = x2, py2 = y2, lift = (i % 7) * 0.0006;   // tiny lift avoids flicker where walls cross
      v.set((toX(px1) + toX(px2)) / 2, 0, (toZ(py1) + toZ(py2)) / 2);
      sc.set(toX(px2) - toX(px1) + 0.004, WALL_H + lift, toZ(py2) - toZ(py1) + 0.004);
      walls.setMatrixAt(i, M.compose(v, q, sc));
    });
    walls.castShadow = true; walls.receiveShadow = true;
    this.wallGroup = new THREE.Group(); this.wallGroup.add(walls);
    this.wallGroup.scale.y = 0.001;
    this.group.add(this.wallGroup);

    this.hotspots = PLANS[planKey].hotspots.map((h) => ({ ...h, pos: new THREE.Vector3((h.u - 0.5) * this.W, WALL_H * 0.4, (h.v - 0.5) * this.H) }));
    this.fitDist = (Math.max(this.W, this.H) * 0.5) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 1.15;
  }

  // camera helpers ------------------------------------------------------
  setTopDown() {
    this.controls.target.set(0, 0, 0);
    this.camera.position.set(0, this.fitDist * 1.05, 0.001);
    this.camera.lookAt(0, 0, 0);
  }

  isoPosition(dist = this.fitDist * 0.98) {
    const sph = new THREE.Spherical(dist, THREE.MathUtils.degToRad(48), THREE.MathUtils.degToRad(-28));
    return new THREE.Vector3().setFromSpherical(sph).add(new THREE.Vector3(0, 0, 0.6));
  }

  intro(gsap) {
    this.setTopDown();
    this.group.rotation.y = 0;
    const to = this.isoPosition();
    const tl = gsap.timeline();
    tl.to(this.wallGroup.scale, { y: 1, duration: 1.4, ease: 'power3.out' }, 0.25);
    tl.to(this.camera.position, { x: to.x, y: to.y, z: to.z, duration: 2.0, ease: 'power3.inOut',
      onUpdate: () => this.camera.lookAt(this.controls.target) }, 0.1);
    tl.add(() => { this.controls.enabled = true; this.controls.autoRotate = true; });
    return tl;
  }

  set2D(on, gsap) {
    this.controls.autoRotate = !on;
    gsap.to(this.wallGroup.scale, { y: on ? 0.001 : 1, duration: 0.9, ease: 'power3.inOut' });
    const to = on ? new THREE.Vector3(0, this.fitDist * 1.05, 0.001) : this.isoPosition();
    gsap.to(this.controls.target, { x: 0, y: 0, z: 0, duration: 1.1 });
    gsap.to(this.camera.position, { x: to.x, y: to.y, z: to.z, duration: 1.2, ease: 'power3.inOut' });
  }

  flyTo(h, gsap) {
    this.controls.autoRotate = false; this.controls.enabled = false;
    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target).setY(0).normalize();
    const to = h.pos.clone().add(dir.multiplyScalar(1.3)).setY(1.15);
    return new Promise((res) => {
      gsap.to(this.controls.target, { x: h.pos.x, y: 0.2, z: h.pos.z, duration: 1.3, ease: 'power3.inOut' });
      gsap.to(this.camera.position, { x: to.x, y: to.y, z: to.z, duration: 1.3, ease: 'power3.inOut',
        onUpdate: () => this.camera.lookAt(this.controls.target), onComplete: res });
    });
  }

  back(gsap) {
    const to = this.isoPosition();
    gsap.to(this.controls.target, { x: 0, y: 0, z: 0, duration: 1.2, ease: 'power3.inOut' });
    gsap.to(this.camera.position, { x: to.x, y: to.y, z: to.z, duration: 1.2, ease: 'power3.inOut',
      onComplete: () => { this.controls.enabled = true; this.controls.autoRotate = true; } });
  }

  update() { if (this.controls.enabled) this.controls.update(); }
}

