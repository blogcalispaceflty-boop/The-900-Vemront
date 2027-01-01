// ---------------------------------------------------------------------------
// THE 900 — home page hero: 3D building → floor → 3D floor plan → room photo
// Framework-free. HeroSection.jsx owns the UI and talks to this through
// methods + onChange(state). Everything sizes to the hero, not the window.
// ---------------------------------------------------------------------------
import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import gsap from 'gsap';
import { Building, floorBaseY, FLOOR_H } from './building.js';
import { UnitModel } from './unit.js';
import { Finish } from './post.js';
import { MARKET } from './market.js';
import { FLOORS, PLANS, ROOMS, bedLabel } from './data.js';

export { ROOMS };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The view 3D opens on: standing above Vermont + James M Wood, looking down James M Wood with the building on the right
function cornerView(w, h, strip) {
  const a = w / h;
  if (a < 0.95) return { pos: V(-100, 19, -43), target: V(-16, 9.5, -5), off: { x: 0, y: h * 0.1 } };      // phone: stand further back
  if (strip) return { pos: V(-78, 15, -33), target: V(-16, 5.6, -8), off: { x: -h * 0.1, y: h * 0.02 } };      // phone held sideways
  if (a < 1.55) { const k = 1.75 / a; return { pos: V(-16 - 46 * k, 12.4, -9 - 15 * k), target: V(-16, 5.2, -9), off: { x: -h * 0.16, y: -h * 0.02 } }; }
  const k = 1 + Math.max(0, 2.05 - a) * 0.35;                // less wide screens: a touch further back, so the whole front fits
  return { pos: V(-62.3, 10.3, -21.9).sub(V(-11.4, 3.2, -5.3)).multiplyScalar(k).add(V(-11.4, 3.2, -5.3)), target: V(-11.4, 3.2, -5.3), off: { x: -h * 0.13, y: -h * 0.064 } };
}

export class Experience {
  constructor({ canvas, labels, host, onChange }) {
    Object.assign(this, { canvas, labelLayer: labels, host, onChange });
    this.small = matchMedia('(pointer: coarse)').matches || host.clientWidth < 768;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' }));
    this.full = Math.min(devicePixelRatio || 1, 2); this.ratio = Math.min(this.full, 1);      // sharpness at rest / while moving
    r.setPixelRatio(this.full);
    r.debug.checkShaderErrors = !!import.meta.env?.DEV && /shaders/.test(location.hash);      // checking forces a long wait
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.97;

    this.state = { view: 'idle', floor: null, home: null, room: null, flat: false };
    this.busy = false; this.dead = false; this.active = true; this.shadowUntil = 0; this.labels = [];
    this.offset = { x: 0, y: 0, fw: 1, fh: 1 }; this.slow = 0; this.last = 0; this.t0 = performance.now();

    this.building = new Building(r, { shadow: this.small ? 2048 : 4096, lite: this.small });
    this.finish = new Finish(r); this.finish.rt.samples = 2; this.finish.scale = this.ratio / this.full; this.calm = true; this.softAt = 0;
    this.camera = new THREE.PerspectiveCamera(36, 1, 1, 1500);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.07, enablePan: false, enableZoom: true, zoomSpeed: 0.9, maxPolarAngle: 1.45, rotateSpeed: 0.5, autoRotateSpeed: 0.3, enabled: false });
    this.unit = new UnitModel(r, 1); this.unit.controls.zoomSpeed = 0.9;
    canvas.style.touchAction = 'pan-y';                       // sideways drag turns the model, up/down still scrolls the page
    this.scene = this.building.scene; this.cam = this.camera;
    this.market = this.scene.getObjectByName('market'); this.marketBox = new THREE.Box3(V(MARKET.x1, 0, MARKET.z1), V(MARKET.x2, MARKET.h, MARKET.z2)); this.folded = false;
    // once exploring, the wheel zooms the model instead of scrolling the page
    this.on(canvas, 'wheel', (e) => { if (this.state.view !== 'idle') e.preventDefault(); }, { passive: false });

    gsap.ticker.lagSmoothing(0);                              // moves keep their real length on slow devices
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    this.on(canvas, 'pointerdown', (e) => { this.down = [e.clientX, e.clientY]; });
    this.on(canvas, 'pointercancel', () => { this.down = null; });
    this.on(canvas, 'pointerup', (e) => this.click(e));
    this.on(canvas, 'pointermove', (e) => { if (!this.busy && !this.down && e.pointerType === 'mouse') this.hover(e); });
    this.on(canvas, 'pointerleave', () => this.unhover());
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.io = new IntersectionObserver(([e]) => { this.active = e.isIntersecting; this.last = 0; }, { threshold: 0.02 }); this.io.observe(host);
    this.resize(true);
    for (const ev of ['pointerdown', 'pointerup', 'wheel']) this.on(canvas, ev, () => this.wake(1000), { passive: true });
    this.on(canvas, 'pointermove', (e) => { if (e.buttons || e.pointerType !== 'mouse') this.wake(1000); }, { passive: true });
    this.wake(1000);
    this.loop = (t) => { if (this.dead) return; this.raf = requestAnimationFrame(this.loop); this.tick(t); };
  }

  // start every shader at once and let the driver build them in parallel: scene, shadows and finish.
  // (three.js only prepares the scene's own, and the first frame would stall on the rest)
  async compile() {
    const r = this.renderer, f = this.finish, jobs = [], go = (rt, scene, cam) => { r.setRenderTarget(rt); jobs.push(r.compileAsync(scene, cam)); };
    go(f.rt, this.scene, this.camera);
    const casters = new THREE.Scene(), sun = new THREE.DirectionalLight(), flip = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
    sun.castShadow = true; casters.add(sun); this.shadowMats = [];
    const seen = new Set();
    this.scene.traverse((m) => {
      if (!m.isMesh || !m.castShadow) return;
      for (const mat of [m.material].flat()) {
        const side = mat.shadowSide ?? flip[mat.side], own = m.customDepthMaterial, kind = [side, !!m.isInstancedMesh, !!m.instanceColor, own?.uuid, !!mat.map, mat.alphaTest].join();
        if (seen.has(kind)) continue; seen.add(kind);
        const d = own ? own.clone() : new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.side = side;
        if (!own) { d.map = mat.map; d.alphaTest = mat.alphaTest; }
        const c = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, d, 1) : new THREE.Mesh(m.geometry, d); if (m.instanceColor) c.instanceColor = m.instanceColor;
        casters.add(c); this.shadowMats.push(d);
      }
    });
    go(f.ao, casters, this.camera);
    for (const [mat, rt] of [[f.aoMat, f.ao], [f.outMat, null]]) { f.quad.material = mat; go(rt, f.scene, f.cam); }
    r.setRenderTarget(null); await Promise.all(jobs);
  }

  // compile shaders in the background, then time one frame to choose quality
  async ready() {
    const r = this.renderer, gl = r.getContext(), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    await this.compile(); if (this.dead) return;
    await new Promise((ok) => setTimeout(ok)); if (this.dead) return;
    r.shadowMap.needsUpdate = true; this.draw();
    this.wake(1000); this.raf = requestAnimationFrame(this.loop);
  }

  on(el, ev, fn, o) { (this.off ||= []).push([el, ev, fn]); el.addEventListener(ev, fn, o); }
  set(p) { this.wake(3500); Object.assign(this.state, p); if (!this.dead) this.onChange?.({ ...this.state }); }
  wake(ms) { this.liveUntil = Math.max(this.liveUntil || 0, performance.now() + ms); }
  settle() { this.liveUntil = Math.max(this.shadowUntil, performance.now() + 250); }      // nothing else is moving: start the still picture
  touch(ms) {
    this.wake(ms + 300); this.shadowUntil = Math.max(this.shadowUntil, performance.now() + ms); }
  get strip() { return this.h <= 560 && this.w > this.h; }     // phone held sideways
  get portrait() { return this.w / this.h < 0.95; }

  // ---------- framing ----------
  views(view, n) {
    const a = this.w / this.h, { w, h } = this;
    if (view === 'building') return cornerView(w, h, this.strip);
    if (view === 'idle') { const v = cornerView(w, h, this.strip); v.pos.sub(v.target).multiplyScalar(1.1).add(v.target); return v; }      // a step back; opening eases forward
    const y = floorBaseY(n) + FLOOR_H, usable = (this.w - (this.strip ? 40 : 400)) / this.h * (this.strip ? 0.62 : 1);
    if (this.portrait) {                                      // long side of the floor runs up the screen
      const p = THREE.MathUtils.degToRad(24), tan = Math.tan(THREE.MathUtils.degToRad(18)), target = V(-1, y, 1);
      const d = Math.max((41 * Math.cos(p)) / (tan * 0.5), 19 / (tan * a * 0.92)); return { pos: target.clone().add(V(-d * Math.sin(p), d * Math.cos(p), 0)), target };
    }
    const d = Math.min(260, Math.max(70, 43 / (Math.tan(THREE.MathUtils.degToRad(18)) * usable))), p = THREE.MathUtils.degToRad(34), target = V(1, y, 1);
    return { pos: target.clone().add(V(0, d * Math.cos(p), -d * Math.sin(p))), target };
  }
  shift(instant) {                                            // keep the subject clear of the copy and panels
    const v = this.state.view, wide = this.w >= 1024; let x = 0, y = 0; const fw = this.w, fh = this.h;
    if (v === 'idle' || v === 'building') ({ x, y } = this.views(v).off);
    else if (this.strip) y = -this.h * 0.04; else if (this.portrait) y = this.h * 0.075; else x = wide ? -185 : -150;
    if (instant) Object.assign(this.offset, { x, y, fw, fh }); else gsap.to(this.offset, { x, y, fw, fh, duration: 1.9, ease: 'power3.inOut' });
  }
  // if you orbit behind El Super, it lowers out of the way so The 900 is never hidden
  clearView() {
    const look = this.state.view === 'building' || this.state.view === 'floor', from = this.camera.position, dir = V(0, 0, 0), hit = V(0, 0, 0);
    const hide = look && [-30, -5, 30].some((x) => { dir.set(x, 3, -14).sub(from); const len = dir.length(); this.ray.ray.set(from, dir.normalize()); return this.ray.ray.intersectBox(this.marketBox, hit) && hit.distanceTo(from) < len; });
    if (hide === this.folded || (hide && this.busy)) return; this.folded = hide; this.touch(900);
    gsap.to(this.market.scale, { y: hide ? 0.03 : 1, duration: this.still ? 0.01 : 0.7, ease: 'power2.inOut', overwrite: true });
  }
  resize(first) {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    const turned = this.w && (this.w / this.h < 0.95) !== (w / h < 0.95), widthChanged = this.w !== w;
    this.w = w; this.h = h; this.wake(600); this.renderer.setSize(w, h, false); this.finish.size();
    for (const c of [this.camera, this.unit.camera]) { c.aspect = w / h; c.updateProjectionMatrix(); }
    this.shift(true);
    if (this.busy && !first) { this.stale = true; return; }      // reframe once the current move ends
    const v = this.state.view;
    if (first || ((turned || widthChanged) && v !== 'unit' && v !== 'room')) this.place(this.views(v, this.state.floor));
    if (!this.dead && !first && this.raf) this.draw();
  }
  place({ pos, target }) { this.camera.position.copy(pos); this.controls.target.copy(target); this.camera.lookAt(target); this.base = { pos: pos.clone(), target: target.clone() }; }
  fly({ pos, target }, duration = 1.8, ease = 'power3.inOut') {
    if (this.still) duration = 0.01;
    return new Promise((res) => {
      gsap.to(this.controls.target, { x: target.x, y: target.y, z: target.z, duration, ease });
      gsap.to(this.camera.position, { x: pos.x, y: pos.y, z: pos.z, duration, ease, onUpdate: () => this.camera.lookAt(this.controls.target), onComplete: res });
    });
  }
  async step(fn) {                                            // one move at a time; the latest request made meanwhile runs next
    if (this.dead) return; if (this.busy) { this.next = fn; return; }
    this.busy = true; this.unhover(); try { await fn(); } finally { this.busy = false; }
    if (this.stale) { this.stale = false; const v = this.state.view; if (v !== 'unit' && v !== 'room') { this.place(this.views(v, this.state.floor)); this.shift(true); this.wake(600); } }
    const n = this.next; this.next = null; if (n) await this.step(n);
  }

  // ---------- navigation ----------
  explore() { return this.step(async () => {
    if (this.state.view !== 'idle') return;
    this.place(this.views('idle')); this.shift(true); this.draw(); this.set({ view: 'building' }); this.shift(); await this.fly(this.views('building'), 1.3, 'power2.out'); this.orbit(true, false); this.settle();
  }); }
  exit() { return this.step(async () => {
    if (this.state.view === 'idle') return;
    await this.leaveUnit(); this.orbit(false); this.clear();
    const lift = this.state.floor; this.set({ view: 'idle', floor: null, home: null, room: null }); this.shift();
    if (lift) this.touch(2600);
    const v = this.views('idle'); await Promise.all([this.building.unfocus(gsap), this.fly(v, 2)]); this.touch(300); this.place(v);
  }); }
  floor(n) { return this.step(async () => {
    if (this.state.view === 'floor' && this.state.floor === n) return;
    await this.leaveUnit(); this.orbit(false); this.clear();
    if (this.state.floor) { this.touch(2600); await this.building.unfocus(gsap); }
    this.set({ view: 'floor', floor: n, home: null, room: null }); this.shift(); this.touch(2600);
    await Promise.all([this.building.focusFloor(n, gsap), this.fly(this.views('floor', n), 2)]); this.touch(300);
    if (this.dead) return; this.orbit(true, false); this.floorLabels(n);
  }); }
  home(number) { return this.step(async () => {
    const m = this.building.unitMeshes.find((u) => u.userData.number === number), d = m?.userData; if (!d?.info || this.state.view !== 'floor') return;
    const loading = this.unit.load(d.planKey); loading.catch(() => {});
    this.clear(); this.orbit(false); const c = V(d.box.cx, d.baseY + FLOOR_H / 2, d.box.cz);
    await this.fly({ pos: c.clone().add(V(0, 13, -0.01)), target: c }, 1.2, 'power3.in');
    await this.fade(0);
    try { await loading; } catch { await this.toFloor(); return; }
    if (this.dead) return;
    this.unit.fitDist *= Math.max(1, (this.portrait ? 1.0 : 1.28) / Math.min(this.w / this.h, 1.28)) * (this.portrait ? 1.06 : this.strip ? 1.1 : 1);
    this.unit.controls.minDistance = this.unit.fitDist * 0.3; this.unit.controls.maxDistance = this.unit.fitDist * 1.6;
    this.scene = this.unit.scene; this.cam = this.unit.camera; this.host.dataset.stage = 'plan';
    this.set({ view: 'unit', home: this.info(d), flat: false }); this.shift(true);
    this.unit.intro(gsap); if (this.still || this.calm) this.unit.controls.autoRotateSpeed = 0; this.hotspots(); await this.fade(1);
  }); }
  async toFloor() {
    this.clear(); this.unit.controls.enabled = false; this.unit.controls.autoRotate = false; gsap.killTweensOf(this.unit.camera.position);
    this.scene = this.building.scene; this.cam = this.camera; delete this.host.dataset.stage; this.touch(400);
    const n = this.state.floor; this.set({ view: 'floor', home: null, room: null }); this.shift(true); this.place(this.views('floor', n)); await this.fade(1);
  }
  async leaveUnit() { if (this.state.view !== 'unit' && this.state.view !== 'room') return; await this.fade(0); await this.toFloor(); }
  back() {
    const v = this.state.view;
    if (v === 'room') { this.set({ view: 'unit', room: null }); this.unit.back(gsap); return; }
    if (v === 'unit') return this.step(async () => { await this.leaveUnit(); this.orbit(true, false); this.floorLabels(this.state.floor); });
    if (v === 'floor') return this.step(async () => {
      this.clear(); this.orbit(false); this.set({ view: 'building', floor: null }); this.shift(); this.touch(2600);
      await Promise.all([this.building.unfocus(gsap), this.fly(this.views('building'), 1.9)]); this.touch(300); this.orbit(true, false); this.settle();
    });
    return this.exit();
  }
  room(key) { return this.step(async () => {
    if (this.state.view === 'room') return this.set({ room: key });
    if (this.state.view !== 'unit') return;
    const h = this.unit.hotspots.find((x) => x.room === key); if (h && !this.still) await this.unit.flyTo(h, gsap);
    this.set({ view: 'room', room: key });
  }); }
  flat(on) { if (this.state.view !== 'unit' || this.busy) return; this.set({ flat: on }); this.unit.set2D(on, gsap); }
  zoom(dir) {
    if (this.busy) return; this.wake(900); const u = this.state.view === 'unit', c = u ? this.unit.camera : this.camera, t = (u ? this.unit.controls : this.controls).target;
    const v = c.position.clone().sub(t), l = v.length() * (dir > 0 ? 0.8 : 1.25), [lo, hi] = [(u ? this.unit.controls : this.controls).minDistance, (u ? this.unit.controls : this.controls).maxDistance];
    v.setLength(Math.min(hi, Math.max(lo, l))).add(t); gsap.to(c.position, { x: v.x, y: v.y, z: v.z, duration: 0.5, ease: 'power2.out' });
  }
  light(n) { this.wake(900); if (this.state.view === 'building' && !this.busy) this.building.highlightFloor(n, gsap); }
  orbit(on, spin = true) {
    const far = this.camera.position.distanceTo(this.controls.target); this.controls.minDistance = far * 0.3; this.controls.maxDistance = Math.max(far * 1.25, 150);
    this.controls.enabled = on; this.controls.autoRotate = on && spin && !this.still && !this.calm; }
  fade(o) { return gsap.to(this.canvas, { opacity: o, duration: this.still ? 0.01 : 0.35 }); }
  info(d) { const p = d.plan; return { number: d.number, floor: d.floor, plan: d.planKey, label: p.label, beds: bedLabel(p), rooms: p.hotspots.map((h) => ({ key: h.room, name: ROOMS[h.room].name })) }; }
  static catalog() { return FLOORS.map((f) => ({ n: f.n, homes: Object.entries(f.units).map(([s, [k]]) => ({ number: `${f.n}${s}`, plan: k, beds: bedLabel(PLANS[k]) })).sort((a, b) => a.number - b.number) })); }

  // ---------- pointer ----------
  hit(e) {
    const b = this.canvas.getBoundingClientRect(), v = this.state.view; if (v !== 'building' && v !== 'floor') return null;
    this.ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); this.ray.setFromCamera(this.ndc, this.camera);
    return this.building.pick(this.ray, v === 'floor' ? this.state.floor : null);
  }
  hover(e) {
    const m = this.hit(e), v = this.state.view;
    if (v === 'building') { const n = m ? m.userData.floor : null; if (n !== this.building.hoveredFloor) this.wake(500); this.building.highlightFloor(n, gsap); }
    if (v === 'floor') { const ok = m?.userData.info ? m : null; if (ok !== this.building.hovered) this.touch(1000); this.building.hoverUnit(ok, gsap); this.canvas.style.cursor = ok ? 'pointer' : 'grab'; return; }
    this.canvas.style.cursor = m ? 'pointer' : 'grab';
  }
  unhover() { if (this.building.hoveredFloor != null) this.wake(500); this.building.highlightFloor(null, gsap); if (this.building.hovered) { this.touch(800); this.building.hoverUnit(null, gsap); } }
  click(e) {
    const d = this.down; this.down = null; if (!d || this.busy || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 8) return;
    if (this.state.view === 'idle') return void this.explore();
    const m = this.hit(e), v = this.state.view; if (!m) return;
    if (v === 'building') this.floor(m.userData.floor); else if (m.userData.info) this.home(m.userData.number);
  }

  // ---------- labels pinned to the model ----------
  clear() { this.labels.forEach((l) => l.el.remove()); this.labels = []; }
  label(cls, html, name, click, at, i) {
    const el = document.createElement('button'); el.type = 'button'; el.className = cls; el.innerHTML = html; el.setAttribute('aria-label', name); el.onclick = click; el.style.animationDelay = `${i * 0.06}s`;
    this.labelLayer.appendChild(el); this.labels.push({ el, at, v: V(0, 0, 0) });
  }
  floorLabels(n) {
    this.building.homes(n).forEach((u, i) => { const d = u.userData; this.label('t9-tag', d.number, `Open floor plan for residence ${d.number}`, () => this.home(d.number), () => V(d.box.cx, u.position.y + FLOOR_H / 2 + 0.3, d.box.cz), i); });
  }
  hotspots() { this.unit.hotspots.forEach((h, i) => this.label('t9-spot', `<i></i><span>${ROOMS[h.room].name}</span>`, `See a photo: ${ROOMS[h.room].name}`, () => this.room(h.room), () => h.pos.clone(), i)); }
  pin() { this.labels.forEach((l) => { l.v.copy(l.at()).project(this.cam); l.el.style.transform = `translate(-50%,-50%) translate(${((l.v.x + 1) / 2) * this.w}px,${((1 - l.v.y) / 2) * this.h}px)`; }); }

  // ---------- loop ----------
  draw() {
    const b = this.scene === this.building.scene;
    this.building.scene.fog.density = 0.0017 * Math.min(1, 120 / this.camera.position.distanceTo(this.controls.target));
    this.camera.clearViewOffset(); this.unit.camera.clearViewOffset(); const o = this.offset; this.cam.aspect = o.fw / o.fh; this.cam.setViewOffset(o.fw, o.fh, o.x, o.y, this.w, this.h); this.cam.updateProjectionMatrix();
    if (!b || this.staleShadow || performance.now() < this.shadowUntil) this.renderer.shadowMap.needsUpdate = true;
    this.staleShadow = false; const u = this.finish.outMat.uniforms.fine; this.step0 = 0;
    if (this.sharp) { this.sharp = false; this.finish.scale = this.ratio / this.full; this.finish.size(); }
    u.value = b ? Math.max(0, u.value - 0.2) : 0;             // moving again: let the still picture go
    this.finish.render(this.scene, this.cam, b ? { radius: 1.3, power: 1.7, vignette: 0.14 } : { radius: 0.5, power: 1.4, vignette: 0 });
  }
  // called each frame while nothing moves
  refine() {
    const f = this.finish, N = this.small ? 20 : 32, u = f.outMat.uniforms.fine, v = this.state.view;
    if (v === 'unit') { if (!this.sharp) { this.draw(); this.sharp = true; f.scale = 1; f.size(); const keep = this.sharp; this.sharp = false; this.draw(); this.sharp = keep; } return; }
    if (v !== 'building' && v !== 'floor') return;
    if (this.step0 < N) {
      if (!this.step0 && u.value > 0) { this.draw(); return; }      // finish letting go of the last one first
      const o = this.offset, i = this.step0, h = (k, b) => { let q = 1, x = 0; while (k > 0) { q /= b; x += q * (k % b); k = Math.floor(k / b); } return x - 0.5; };
      this.camera.clearViewOffset(); this.camera.setViewOffset(o.fw, o.fh, o.x + h(i + 1, 2) / this.full, o.y + h(i + 1, 3) / this.full, this.w, this.h); this.camera.updateProjectionMatrix();
      f.sample(this.scene, this.camera, this.building.sun, i, N); this.step0 = i + 1; this.staleShadow = true;
      if (i + 1 === N) { this.softAt = performance.now(); this.camera.setViewOffset(o.fw, o.fh, o.x, o.y, this.w, this.h); this.camera.updateProjectionMatrix(); }
    } else if (u.value < 1) { u.value = this.still ? 1 : Math.min(1, (performance.now() - this.softAt) / 450); f.present(); }
  }
  tick(t) {
    if (!this.active || document.hidden || this.state.view === 'room') { this.last = 0; return; }
    if (this.state.view === 'idle' && !this.busy) { this.last = 0; return; }      // the photo hero is showing
    if (this.calm && !this.busy && performance.now() > this.liveUntil) { this.last = 0; this.refine(); return; }
    const d = this.last ? t - this.last : 16; this.last = t;
    this.run = d < 1500 ? (this.run || 0) + 1 : 0;
    if (!this.busy && this.run > 10) {                                                // ease quality down on slower devices
      this.slow = this.slow * 0.94 + Math.min(300, d) * 0.06;
      if (this.slow > 30 && this.finish.rt.samples > 2) { this.finish.rt.samples = 2; this.finish.rt.dispose(); this.slow = 16; }
      else if (this.slow > 34 && this.ratio > 0.7) { this.ratio = Math.max(0.7, this.ratio * 0.85); this.slow = 18; this.finish.scale = this.ratio / this.full; this.finish.size(); }
    }
    if (this.controls.enabled) this.controls.update();
    this.clearView(); this.unit.update(); this.draw(); this.pin();
  }

  dispose() {
    gsap.ticker.lagSmoothing(500, 33); this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); this.clear();
    this.off.forEach(([el, ev, fn]) => el.removeEventListener(ev, fn)); this.controls.dispose(); this.unit.controls.dispose();
    gsap.killTweensOf([this.market.scale, this.camera.position, this.controls.target, this.offset, this.canvas, this.unit.camera.position, this.unit.controls.target, this.unit.wallGroup?.scale].filter(Boolean));
    for (const s of [this.building.scene, this.unit.scene]) s.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { Object.values(m).forEach((v) => v?.isTexture && v.dispose()); m.dispose(); }); });
    this.building.scene.environment?.dispose(); this.finish.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss();
  }
}
