// ---------------------------------------------------------------------------
// THE 900 — Koreatown around the building: sky, streets, neighbours, trees, cars
// ---------------------------------------------------------------------------
import * as THREE from './vendor/three.module.js';
import { buildMarket, MARKET } from './market.js';
import { Geo, col, rng, asphaltMap, concreteMap, groundMap, cityMap, roofMap, tileMap, leafMap, fanMap, stuccoMap } from './kit.js';

export const SUN = new THREE.Vector3(-0.72, 0.52, -0.56).normalize();      // late-afternoon summer sun, WNW
const HAZE = '#cad9e8', GLOW = 1.34;
const M = THREE.MeshStandardMaterial;

const SKY = `
  uniform vec3 sun; uniform float env; varying vec3 vD;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * ns(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
  void main(){
    vec3 d = normalize(vD); float y = max(d.y, 0.0), s = max(dot(d, sun), 0.0);
    vec3 c = mix(haze, mix(vec3(0.11, 0.33, 0.74), vec3(0.34, 0.42, 0.52), env), pow(smoothstep(0.0, mix(0.27, 0.62, env), y), 0.62));
    vec2 q = d.xz / (y + 0.16); float cl = smoothstep(0.5, 0.86, fbm(q * vec2(0.9, 2.3) + 3.0)) * smoothstep(0.02, 0.3, y);
    c = mix(c, vec3(0.95, 0.94, 0.93), cl * 0.5);
    c += vec3(1.0, 0.72, 0.42) * (pow(s, 6.0) * 0.28 + pow(s, 60.0) * 0.5) + vec3(1.0, 0.86, 0.66) * pow(s, 900.0) * mix(3.0, 0.0, env);
    if (env > 0.5) {                                       // what windows and glass reflect: ground + a skyline
      float a = atan(d.z, d.x) * 9.0, sky = 0.05 + 0.10 * h(vec2(floor(a * 1.7), 3.0)) * step(0.35, h(vec2(floor(a * 1.7), 9.0)));
      vec3 bld = mix(vec3(0.42, 0.40, 0.37), vec3(0.2, 0.2, 0.2), h(vec2(floor(a * 6.0), floor(d.y * 60.0))));
      c = mix(bld * (0.6 + 0.6 * s), c, smoothstep(sky - 0.006, sky + 0.006, d.y));
      if (d.y < 0.0) c = mix(vec3(0.40, 0.37, 0.33), vec3(0.30, 0.285, 0.265), smoothstep(0.0, 0.5, -d.y));
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

export function makeSky(scene, renderer) {
  const mk = (env) => new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
    uniforms: { sun: { value: SUN }, env: { value: env }, haze: { value: new THREE.Color(HAZE).multiplyScalar(env ? 1.05 : GLOW) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); }',
    fragmentShader: 'uniform vec3 haze;' + SKY }));
  const sky = mk(0); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  const es = new THREE.Scene(), e = mk(1); e.frustumCulled = false; es.add(e);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0, 0.1, 100).texture; pm.dispose();
  scene.fog = new THREE.FogExp2(HAZE, 0.0017); scene.fog.color.multiplyScalar(GLOW);
}

// ---------- foliage ----------
function treeGeo(seed, squash = 0.82, cards = 300, big = 1) {
  const g = new Geo(), r = rng(seed), blobs = Array.from({ length: 15 }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * 0.95; return [Math.cos(a) * d, (r() - 0.45) * 1.3 * (1.15 - d * 0.5), Math.sin(a) * d, 0.24 + r() * 0.3]; });
  for (let i = 0; i < cards; i++) {
    const b = blobs[i % 15], a = r() * 6.283, e = Math.acos(1 - 1.75 * r()), rr = b[3] * (0.45 + Math.sqrt(r()) * 0.95), d = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)];
    const c = [b[0] + d[0] * rr, (b[1] + d[1] * rr) * squash, b[2] + d[2] * rr], s = (0.15 + r() * 0.15) * big;
    const U = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), D = new THREE.Vector3(...d).multiplyScalar(0.8).add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5)).normalize(), V = U.clone().cross(D).normalize(), T = D.clone().cross(V);
    const P = (x, y) => [c[0] + V.x * x * s + T.x * y * s, c[1] + V.y * x * s + T.y * y * s, c[2] + V.z * x * s + T.z * y * s];
    const n = new THREE.Vector3(c[0], c[1] + 0.25, c[2]).normalize(), sh = 0.42 + 0.72 * Math.min(1, Math.hypot(...c) / 1.25) * (0.68 + 0.32 * (c[1] + 0.6)) ;
    g.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [0, 0, 1, 0, 1, 1, 0, 1], new THREE.Color(sh, sh, sh), [n.x, n.y, n.z]);
  }
  return g.geometry();
}
function palmCrown(n = 30, seg = 3) {
  const g = new Geo(), r = rng(99);
  const frond = (pitch, a, l, w, c) => {
    const dir = new THREE.Vector3(Math.cos(a) * Math.cos(pitch), Math.sin(pitch), Math.sin(a) * Math.cos(pitch)), side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), p = [];
    const pos = new THREE.Vector3(); p.push(pos.clone());
    for (let i = 0; i < seg; i++) { pos.addScaledVector(dir, l / seg); dir.y -= 0.72 / seg; dir.normalize(); p.push(pos.clone()); }
    for (let i = 0; i < seg; i++) { const A = p[i], B = p[i + 1], n = new THREE.Vector3(dir.x * 0.5, 0.8, dir.z * 0.5).normalize(), q = (v, s) => [v.x + side.x * w * s, v.y + side.y, v.z + side.z * w * s];
      g.quad(q(A, -1), q(A, 1), q(B, 1), q(B, -1), [0, i / seg, 1, i / seg, 1, (i + 1) / seg, 0, (i + 1) / seg], c, [n.x, n.y, n.z]); }
  };
  for (let i = 0; i < n; i++) { const t = i / n, v = 0.65 + r() * 0.5; frond(1.25 - t * 1.75, i * 2.4, 1.25 + r() * 0.3, 0.42, new THREE.Color(v, v, v * 0.9)); }
  for (let i = 0; i < n * 0.4; i++) frond(-0.9 - r() * 0.5, i * 2.4 + 1, 0.85, 0.34, new THREE.Color(0.9, 0.6, 0.38));     // dry skirt
  return g.geometry();
}
function trunkGeo() {
  const g = new THREE.CylinderGeometry(0.075, 0.15, 1, 7, 5), p = g.attributes.position; g.translate(0, 0.5, 0);
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getY(i) * 2.2) * 0.12);
  return g;
}

// ---------- cars: real proportions, lathed from a side profile ----------
function carGeo() {
  const body = new Geo(), glass = new Geo(), W = 0.56, white = col('#ffffff');
  const loft = (g, pts, color, caps) => {                    // pts: [x, y, halfWidth]
    for (let i = 0; i < pts.length - 1; i++) { const [x1, y1, w1] = pts[i], [x2, y2, w2] = pts[i + 1]; g.quad([x1, y1, w1], [x2, y2, w2], [x2, y2, -w2], [x1, y1, -w1], null, color); }
    if (caps) for (const s of [1, -1]) for (let i = 0; i < pts.length - 1; i++) { const [x1, y1, w1] = pts[i], [x2, y2, w2] = pts[i + 1], q = [[x1, caps, s * W], [x2, caps, s * W], [x2, y2, s * w2], [x1, y1, s * w1]]; if (Math.abs(x2 - x1) > 1e-4) g.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), null, color); }
  };
  loft(body, [[-1.42, 0.2, 0.5], [-1.44, 0.42, 0.52], [-1.36, 0.58, 0.52], [-0.95, 0.62, 0.54], [0.45, 0.58, 0.54], [1.1, 0.5, 0.53], [1.38, 0.4, 0.5], [1.44, 0.2, 0.47]], white, 0.2);
  loft(body, [[-0.72, 0.895, 0.4], [-0.35, 0.93, 0.41], [0.02, 0.9, 0.4]], white, 0);
  loft(glass, [[-1.12, 0.6, 0.51], [-0.72, 0.89, 0.4]], white, 0); loft(glass, [[0.02, 0.895, 0.4], [0.62, 0.57, 0.5]], white, 0);
  for (const s of [1, -1]) { const q = [[-1.12, 0.6, s * 0.53], [0.62, 0.57, s * 0.53], [0.02, 0.9, s * 0.405], [-0.72, 0.9, s * 0.405]]; glass.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), null, white); }
  const dark = new Geo(), k = col('#101112');
  for (const x of [-0.88, 0.9]) for (const s of [1, -1]) { const z0 = s * 0.44, z1 = s * 0.575; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832, b = (i + 1) / 9 * 6.2832, R = 0.21, p = (t, r, z) => [x + Math.cos(t) * r, 0.21 + Math.sin(t) * r, z];
    dark.quad(...(s > 0 ? [p(a, R, z0), p(b, R, z0), p(b, R, z1), p(a, R, z1)].reverse() : [p(a, R, z0), p(b, R, z0), p(b, R, z1), p(a, R, z1)]), null, k);
    const f = [p(a, 0.13, z1), p(a, R, z1), p(b, R, z1), p(b, 0.13, z1)], h = [p(a, 0, z1), p(a, 0.13, z1), p(b, 0.13, z1), p(b, 0, z1)]; dark.quad(...(s > 0 ? f : f.reverse()), null, k); dark.quad(...(s > 0 ? h : h.reverse()), null, col('#8b8d8f')); } }
  dark.box(-1.4, 0.13, -0.5, 1.4, 0.22, 0.5, k); for (const s of [1, -1]) { dark.box(1.36, 0.36, s * 0.4 - 0.1, 1.425, 0.43, s * 0.4 + 0.1, col('#e8ebee')); dark.box(-1.455, 0.44, s * 0.4 - 0.1, -1.4, 0.52, s * 0.4 + 0.1, col('#8e1512')); }
  return [body.geometry(), glass.geometry(), dark.geometry()];
}

export function buildContext(scene, lite = false) {
  const r = rng(2027), q0 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const rectIn = (x, z, a) => x > a[0] && x < a[1] && z > a[2] && z < a[3];

  // ---------- streets ----------
  const NS = [[-46, 12], [75, 6.5], [150, 6.5], [226, 6.5], [310, 7], [-124, 6.5], [-200, 6.5], [-280, 7], [-370, 7], [400, 7]];
  const EW = [[-19.6, 8], [32, 6], [104, 6.5], [176, 7.5], [260, 6.5], [350, 7], [-96, 6.5], [-170, 6.5], [-250, 8], [-340, 7]];
  const E = 470, flat = (g, x1, z1, x2, z2, y, us, c = '#ffffff') => g.box(x1, y, z1, x2, y, z2, col(c), us, 'Y');
  const ground = new Geo(), walk = new Geo(), road = new Geo(), paint = new Geo(), pave = new Geo();
  flat(ground, -1500, -1500, 1500, 1500, -0.12, 1 / 26);
  const dashes = (x1, z1, x2, z2, w, c, dash = 0, gap = 0) => { const L = Math.hypot(x2 - x1, z2 - z1), h = x2 !== x1, st = dash || L; for (let t = 0; t < L; t += st + gap) { const e = Math.min(L, t + st); h ? flat(paint, x1 + t, z1 - w / 2, x1 + e, z1 + w / 2, 0.012, 1, c) : flat(paint, x1 - w / 2, z1 + t, x1 + w / 2, z1 + e, 0.012, 1, c); } };
  // asphalt sheet per street; EW sits a hair lower so crossings don't flicker
  NS.forEach(([x, w]) => flat(road, x - w / 2, -E, x + w / 2, E, 0.004, 1 / 7)); EW.forEach(([z, w]) => flat(road, -E, z - w / 2, E, z + w / 2, 0, 1 / 7));
  const xs = [...NS].sort((a, b) => a[0] - b[0]), zs = [...EW].sort((a, b) => a[0] - b[0]);
  const near = (v) => Math.abs(v) < 180;
  xs.forEach(([x, w]) => zs.forEach(([z, d], j) => {
    const nz = zs[j + 1]; if (!nz || !near(x)) return; const a = z + d / 2 + 1.9, b = nz[0] - nz[1] / 2 - 1.9;
    for (const o of [-0.07, 0.07]) dashes(x + o, a, x + o, b, 0.06, '#b08a2c'); if (w > 10) for (const o of [-3, 3]) dashes(x + o, a, x + o, b, 0.07, '#c9c8c2', 1.6, 3.4);
    for (const e of [[z + d / 2 + 0.3, 1], [nz[0] - nz[1] / 2 - 0.3, -1]]) for (let t = -w / 2 + 0.4; t < w / 2 - 0.3; t += 0.75) flat(paint, x + t, Math.min(e[0], e[0] + e[1] * 1.3), x + t + 0.36, Math.max(e[0], e[0] + e[1] * 1.3), 0.014, 1, '#c6c5be');
  }));
  zs.forEach(([z, d]) => xs.forEach(([x, w], i) => {
    const nx = xs[i + 1]; if (!nx || !near(z)) return; const a = x + w / 2 + 1.9, b = nx[0] - nx[1] / 2 - 1.9;
    for (const o of [-0.07, 0.07]) dashes(a, z + o, b, z + o, 0.06, '#b08a2c'); if (d > 7.6) for (const o of [-2, 2]) dashes(a, z + o, b, z + o, 0.07, '#c9c8c2', 1.6, 3.4);
    for (const e of [[x + w / 2 + 0.3, 1], [nx[0] - nx[1] / 2 - 0.3, -1]]) for (let t = -d / 2 + 0.4; t < d / 2 - 0.3; t += 0.75) flat(paint, Math.min(e[0], e[0] + e[1] * 1.3), z + t, Math.max(e[0], e[0] + e[1] * 1.3), z + t + 0.36, 0.014, 1, '#c6c5be');
  }));

  // ---------- neighbours ----------
  const apt = new Geo(), shop = new Geo(), roof = new Geo(), tiles = new Geo(), stuff = new Geo(), plain = new Geo();
  const tints = ['#f1e6cf', '#e9e4da', '#f4f2ec', '#dccbb0', '#e8d9a8', '#cfc8bd', '#d8b79a', '#b9c0bf', '#efe9e0', '#c8b8a2', '#e6dfd0', '#a8a29a', '#c98f6e'];
  const pal = [], trees = [], cars = [], solid = [];
  const body = (g, x1, z1, x2, z2, h, c, bay, storey, y0 = 0) => {
    const uo = Math.floor(r() * 4) / 4, V = h / (storey * 4), cc = col(c), rn = (L) => Math.max(1, Math.round(L / bay)) / 4;
    const w = rn(x2 - x1), d = rn(z2 - z1);
    g.quad([x2, y0, z1], [x1, y0, z1], [x1, y0 + h, z1], [x2, y0 + h, z1], [uo, 1 - V, uo + w, 1 - V, uo + w, 1, uo, 1], cc); g.quad([x1, y0, z2], [x2, y0, z2], [x2, y0 + h, z2], [x1, y0 + h, z2], [uo, 1 - V, uo + w, 1 - V, uo + w, 1, uo, 1], cc);
    g.quad([x1, y0, z1], [x1, y0, z2], [x1, y0 + h, z2], [x1, y0 + h, z1], [uo, 1 - V, uo + d, 1 - V, uo + d, 1, uo, 1], cc); g.quad([x2, y0, z2], [x2, y0, z1], [x2, y0 + h, z1], [x2, y0 + h, z2], [uo, 1 - V, uo + d, 1 - V, uo + d, 1, uo, 1], cc);
  };
  const flatRoof = (x1, z1, x2, z2, h, c, busy = 1) => {
    const p = 0.35, rc = ['#f2f0ea', '#dcd9d0', '#b7b2a8', '#efece4', '#9a958c'][Math.floor(r() * 5)], cc = col(c);
    roof.box(x1, h - 0.02, z1, x2, h, z2, col(rc), 0.1, 'Y');
    for (const b of [[x1, z1, x2, z1 + 0.15], [x1, z2 - 0.15, x2, z2], [x1, z1 + 0.15, x1 + 0.15, z2 - 0.15], [x2 - 0.15, z1 + 0.15, x2, z2 - 0.15]]) plain.box(b[0], h - 0.02, b[1], b[2], h + p, b[3], cc, 0.125, 'xXzZY');
    for (let i = 0, k = Math.round((x2 - x1) * (z2 - z1) / 26 * busy); i < k; i++) { const s = 0.25 + r() * 0.45, x = x1 + 0.8 + r() * (x2 - x1 - 1.6), z = z1 + 0.8 + r() * (z2 - z1 - 1.6), t = r(); if (t < 0.3) stuff.cyl(x, h, z, h + 0.3 + r() * 0.4, 0.07, 0.07, col('#8d8d88'), 6); else stuff.box(x - s, h, z - s * 0.8, x + s, h + 0.3 + r() * 0.5, z + s * 0.8, col(['#9a9c98', '#c9c8c2', '#7c7e7b', '#b4aea2'][Math.floor(r() * 4)])); }
  };
  const hip = (x1, z1, x2, z2, h, rise, c) => {                // tiled hip roof with eaves
    const o = 0.4, a = x1 - o, b = x2 + o, e = z1 - o, f = z2 + o, al = (b - a) >= (f - e), m = Math.min(b - a, f - e) / 2, cx = (a + b) / 2, cz = (e + f) / 2, y = h + rise, k = col(c);
    const p = al ? [[a + m, y, cz], [b - m, y, cz]] : [[cx, y, e + m], [cx, y, f - m]], sl = Math.hypot(m, rise) * 0.5;
    const A = [a, h, e], B = [b, h, e], D = [b, h, f], F = [a, h, f], tri = (u, v, w, n) => tiles.quad(u, v, w, w, [0, 0, m, 0, m / 2, sl, m / 2, sl], k);
    if (al) { tiles.quad(F, D, p[1], p[0], [0, 0, (b - a) / 2, 0, (b - a) / 2, sl, 0, sl], k); tiles.quad(B, A, p[0], p[1], [0, 0, (b - a) / 2, 0, (b - a) / 2, sl, 0, sl], k); tri(A, F, p[0]); tri(D, B, p[1]); }
    else { tiles.quad(A, F, p[1], p[0], [0, 0, (f - e) / 2, 0, (f - e) / 2, sl, 0, sl], k); tiles.quad(D, B, p[0], p[1], [0, 0, (f - e) / 2, 0, (f - e) / 2, sl, 0, sl], k); tri(B, A, p[0]); tri(F, D, p[1]); }
    plain.box(a, h - 0.12, e, b, h, f, col('#cfc6b6'), 0.125, 'xXzZy');
  };
  const house = (x1, z1, x2, z2) => { const h = r() < 0.5 ? 2.1 : 3.9; body(apt, x1, z1, x2, z2, h, tints[Math.floor(r() * tints.length)], 1.9, 1.95); hip(x1, z1, x2, z2, h, 0.9 + r() * 0.5, ['#7d5138', '#6a5a4c', '#8c5a3d', '#5d5550', '#93593c'][Math.floor(r() * 5)]); };
  const block = (x1, z1, x2, z2, h, c, k = apt) => { body(k, x1, z1, x2, z2, h, c, k === shop ? 2.6 : 2.0, k === shop ? 3 : 1.95); flatRoof(x1, z1, x2, z2, h, c); solid.push([x1, x2, z1, z2]); };
  const lot = (x1, z1, x2, z2, fill = 0.6, alongX = true) => {  // parking lot with marked stalls
    flat(pave, x1, z1, x2, z2, 0.02, 1 / 7); const L = alongX ? x2 - x1 : z2 - z1, D = alongX ? z2 - z1 : x2 - x1;
    for (let d = 0; d + 3.2 <= D; d += 7.4) for (const s of [0, 1]) { const c = d + (s ? 5.5 : 1.7); if (c + 1.6 > D) continue; for (let t = 0.3; t + 1.5 < L; t += 1.62) { const x = alongX ? x1 + t : x1 + c, z = alongX ? z1 + c : z1 + t; alongX ? flat(paint, x - 0.03, z - 1.5, x + 0.03, z + 1.5, 0.03, 1, '#d6d5cf') : flat(paint, x - 1.5, z - 0.03, x + 1.5, z + 0.03, 0.03, 1, '#d6d5cf'); if (r() < fill) alongX ? cars.push([x + 0.81, z, (r() < 0.5 ? 1 : -1) * Math.PI / 2, 0.02]) : cars.push([x, z + 0.81, r() < 0.5 ? 0 : Math.PI, 0.02]); } }
  };
  const SITE = [-40, 75, -15.6, 29];
  // city blocks: two rows of parcels back to back, denser and more commercial along Vermont
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const bx1 = xs[i][0] + xs[i][1] / 2, bx2 = xs[i + 1][0] - xs[i + 1][1] / 2, bz1 = zs[j][0] + zs[j][1] / 2, bz2 = zs[j + 1][0] - zs[j + 1][1] / 2;
    walk.box(bx1, -0.1, bz1, bx2, 0.1, bz2, col('#ffffff'), 0.26, 'xXzZY');
    const x1 = bx1 + 2.3, x2 = bx2 - 2.3, z1 = bz1 + 2.3, z2 = bz2 - 2.3, far = Math.hypot((x1 + x2) / 2, (z1 + z2) / 2) > 230;
    flat(ground, x1, z1, x2, z2, 0.105, 1 / 26);
    for (let x = bx1 + 4; x < bx2 - 3; x += 7 + r() * 5) for (const z of [bz1 + 0.8, bz2 - 0.8]) if (r() < 0.55) (r() < 0.45 ? pal : trees).push([x, z, 1]);
    for (let z = bz1 + 4; z < bz2 - 3; z += 8 + r() * 6) for (const x of [bx1 + 0.8, bx2 - 0.8]) if (r() < 0.5) (r() < 0.45 ? pal : trees).push([x, z, 1]);
    if (x1 > -40 && x2 < 76 && z1 > -16 && z2 < 31) continue;              // THE 900's own block
    const rows = Math.max(1, Math.round((z2 - z1) / 26)), rd = (z2 - z1) / rows;
    for (let k = 0; k < rows; k++) {
      let x = x1; const za = z1 + k * rd, zb = za + rd - 1.4;
      while (x < x2 - 5) {
        const w = Math.min(x2 - x, 8 + r() * 11), onV = Math.abs(x + w / 2 + 46) < 22, t = r(), c = tints[Math.floor(r() * tints.length)], e = x + w - 1.1;
        const custom = z1 < -23 && z2 > -93 && x2 < 76 && x1 > -40 && za > -60;     // across James M Wood: laid out by hand
        if (!custom) {
          if (onV ? t < 0.62 : t < 0.1) { const h = 2.9 + r() * 2; block(x, za, e, za + rd * (0.45 + r() * 0.3), h, c, shop); if (w > 8) lot(x, za + rd * 0.78, e, zb, 0.5); }
          else if (!onV && t < 0.34) { house(x + 0.6, za + 1, e - 0.5, za + rd * 0.42); if (r() < 0.75) house(x + 0.8, za + rd * 0.54, e - 0.8, zb - 0.8); trees.push([x + r() * w, za + rd * 0.48, 1.1]); }
          else if (t < 0.93) { const h = 1.95 * (2 + Math.floor(r() * r() * 4)) + 0.3; if (rd > 17 && r() < 0.5) { block(x, za + 0.5, e, za + rd * 0.5 - 0.6, h, c); block(x, za + rd * 0.5 + 0.6, e, zb, h - (r() < 0.5 ? 1.95 : 0), tints[Math.floor(r() * tints.length)]); } else block(x, za + 0.5, e, zb, h, c); }
          else if (t < 0.945) { const h = 8 + r() * 7; block(x + 0.5, za + 1, e - 0.5, zb - 1, h, c); }
          else lot(x, za, e, zb, 0.6);
          if (r() < 0.4) (r() < 0.5 ? trees : pal).push([e + 0.5, za + r() * rd, 1.05]);
        }
        x += w;
      }
    }
  }
  // across James M Wood: El Super with its rooftop parking, then the small hotel next door
  const market = buildMarket(); scene.add(market.group); solid.push([MARKET.x1, MARKET.x2, MARKET.z1, MARKET.z2]);
  lot(18, -55, 36, -40.5, 0.5); block(20.5, -38.5, 36.5, -28, 6.1, '#f1efe9'); block(-37, -70, -4, -57, 3.4, '#d9d3c6', shop); block(-2, -70, 16, -57, 4.2, '#e6e3dc'); block(38, -44, 56, -27, 4.2, '#efe9da'); block(58, -50, 69, -27, 6.1, '#d8c8ac');
  // neighbours on THE 900's block: yellow walk-up + craftsman houses to the east, low shops to the south-west
  block(41, 2, 53, 26, 4.2, '#e9d79a'); house(40, -12, 47, -3); house(50, -12.5, 57, -2); house(60, -12, 68, -3); block(56, 2, 69, 13, 4.2, '#ece7dc'); house(58, 16, 68, 26);
  block(-36, 17.5, -20, 26.5, 3.2, '#dcd3c2', shop); lot(-18, 17.5, 6, 26, 0.6); block(8, 17, 36, 26.5, 4.2, '#eee6d6');
  // the tiled-roof church behind the building, and its big ficus
  for (const a of [[2, 37.5, 26, 44, 4.4, 1.7], [-6, 38.5, 2, 43, 3, 1.1], [10, 36.6, 15, 39, 5.3, 1.3]]) { body(apt, a[0], a[1], a[2], a[3], a[4], '#efe3c4', 2.1, 2.1); hip(a[0], a[1], a[2], a[3], a[4], a[5], '#8e3b28'); }
  trees.push([33, 40, 2.9], [37, 43, 2.4], [29, 46, 2.0], [41, 31.5, 1.7]);

  // paved frontage on both streets, and the asphalt lot behind the corner
  flat(walk, -41, -15.9, 36, 14.6, 0.108, 0.26); flat(pave, -41.5, 14.6, 38, 29, 0.112, 1 / 7);
  // courtyard, drive and planting of THE 900
  flat(pave, 5.2, -15.2, 22.3, 2, 0.115, 1 / 7, '#cfcdc8'); for (let i = 0; i < 9; i++) { flat(paint, 6 + i * 1.62, -2.9, 6.05 + i * 1.62, 0.2, 0.12, 1, '#dedcd5'); if (i < 8 && r() < 0.7) cars.push([6.83 + i * 1.62, -1.3, Math.PI / 2, 0.115]); }
  plain.box(16, 0.1, -12.5, 22, 0.75, -6, col('#e9e7e2'), 0.125, 'xXzZY'); flat(ground, 16.2, -12.3, 21.8, -6.2, 0.76, 1 / 26, '#6b6a48');
  for (let i = 0; i < 9; i++) trees.push([16.8 + r() * 4.6, -11.6 + r() * 5, 0.42, 0.5]);
  for (let x = -34; x < 36; x += 8.5) if (x < 4 || x > 23) trees.push([x, -14.6, 0.85]);
  for (let z = -6; z < 14; z += 7) pal.push([-39.3, z, 0.9]);

  // ---------- meshes ----------
  const cm = (kind) => new M({ map: cityMap(kind), vertexColors: true, roughness: 0.85 });
  const conc = concreteMap(4), asph = asphaltMap();
  // ground layers draw last and top-down, so hidden pixels are never shaded
  const add = (g, mat, o) => { if (g.empty) return; const m = g.mesh(mat, o), L = [paint, pave, road, walk, ground].indexOf(g); m.renderOrder = L < 0 ? 1 : 4 + L; scene.add(m); };
  add(ground, new M({ map: groundMap(), vertexColors: true, roughness: 1 }), { cast: false }); add(walk, new M({ map: conc, vertexColors: true, roughness: 0.92 }), { cast: false });
  add(road, new M({ map: asph, vertexColors: true, roughness: 0.93 }), { cast: false }); add(pave, new M({ map: asph, vertexColors: true, color: '#d9d9d9', roughness: 0.95 }), { cast: false });
  add(paint, new M({ vertexColors: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { cast: false });
  add(apt, cm('apt')); add(shop, cm('shop')); add(roof, new M({ map: roofMap(), vertexColors: true, roughness: 0.95 })); add(plain, new M({ map: stuccoMap(), vertexColors: true, roughness: 0.9 }));
  add(tiles, new M({ map: tileMap(), vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); add(stuff, new M({ vertexColors: true, roughness: 0.7, metalness: 0.15 }));

  // trees
  const near2 = (t) => Math.hypot(t[0], t[1]) < 88;
  // near copies are detailed and cast shadows; far ones are lighter
  const inst = (geo, mat, list, place, tint, depth, farGeo = geo) => { one(geo, mat, list.filter(near2), place, tint, depth, true); one(farGeo, mat, list.filter((t) => !near2(t)), place, tint, null, false); };
  const one = (geo, mat, list, place, tint, depth, cast) => { if (!geo || !list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((t, i) => { o.rotation.set(0, 0, 0); place(o, t, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint) m.setColorAt(i, tint(t, i)); }); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); m.renderOrder = 2; if (depth) m.customDepthMaterial = depth; scene.add(m); return m; };
  const clear = (t) => !rectIn(t[0], t[1], [-38.5, 34.5, -13.6, 14.5]) || t[2] < 0.6;
  const inRoad = (x, z) => NS.some(([a, w]) => Math.abs(x - a) < w / 2) || EW.some(([a, w]) => Math.abs(z - a) < w / 2);
  const ok = (t) => clear(t) && !inRoad(t[0], t[1]) && (t[2] > 1.5 || !solid.some((s) => rectIn(t[0], t[1], s)));
  // street trees, not palms, right beside The 900 (as in the street photo)
  const beside = (t) => rectIn(t[0], t[1], [-80, 50, -66, 30]), reach = lite ? 125 : 175, seen = (t) => Math.hypot(t[0], t[1]) < reach;
  pal.filter(beside).forEach((t) => trees.push([t[0], t[1], 0.72]));
  pal.splice(0, pal.length, ...pal.filter((t) => !beside(t) && seen(t))); trees.splice(0, trees.length, ...trees.filter((t) => seen(t) && !(t[0] < -36 && t[0] > -41 && Math.abs(t[1]) < 15.5))); trees.push([-39.3, 13.5, 0.62]);      // the Vermont front stays open, as it is
  const T = trees.filter(ok).map((t) => [...t.slice(0, 3), r(), r(), t[3]]), Pm = pal.filter(ok).map((t) => [...t, r(), r()]);
  const leaf = leafMap(), fan = fanMap(), lm = new M({ map: leaf, alphaTest: 0.4, alphaToCoverage: true, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), fm = new M({ map: fan, alphaTest: 0.35, alphaToCoverage: true, vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  const dm = (map) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.4, side: THREE.DoubleSide });
  const bark = new M({ color: '#6b5b4b', roughness: 1 });
  [[11, 0], [57, 1]].forEach(([seed, k]) => inst(treeGeo(seed, k ? 1 : 0.8, lite ? 300 : 420, 1.25), lm, T.filter((_, i) => i % 2 === k), (o, t) => { const s = t[2] * (1.1 + t[3] * 0.5); o.position.set(t[0], (t[5] ?? 1.9) * (t[5] ? 1 : s * 0.8) + s * (t[5] ? 0.3 : 0.65), t[1]); o.rotation.y = t[4] * 6.28; o.scale.setScalar(s * 1.15); },
    (t) => new THREE.Color().setHSL(0.15 + t[3] * 0.07, 0.1 + t[4] * 0.1, 0.36 + t[4] * 0.16), dm(leaf), treeGeo(seed, k ? 1 : 0.8, 46, 2.3)));
  inst(trunkGeo(), bark, T.filter((t) => !t[5]), (o, t) => { const s = t[2] * (1.1 + t[3] * 0.5); o.position.set(t[0], 0, t[1]); o.scale.set(s * 0.72, 2.1 * s, s * 0.72); });
  const ph = (t) => (8.5 + t[3] * 6) * t[2];
  inst(palmCrown(), fm, Pm, (o, t) => { o.position.set(t[0] + Math.sin(2.2) * 0.12, ph(t) - 0.05, t[1]); o.rotation.y = t[4] * 6.28; o.rotation.order = 'YXZ'; o.scale.setScalar(0.95 + t[4] * 0.35); o.userData = 0; }, (t) => new THREE.Color().setHSL(0.13 + t[4] * 0.05, 0.22, 0.56 + t[3] * 0.18), dm(fan), palmCrown(13, 1));
  inst(trunkGeo(), new M({ color: '#83725f', roughness: 1 }), Pm, (o, t) => { o.position.set(t[0], 0, t[1]); o.scale.set(1, ph(t), 1); });

  // traffic + kerbside parking
  xs.forEach(([x, w]) => { if (Math.abs(x) > 240) return; for (let z = -230; z < 230; z += 3.5) { if (EW.some(([a, d]) => Math.abs(z - a) < d / 2 + 2.6)) continue; for (const s of [-1, 1]) { if (r() < 0.55) cars.push([x + s * (w / 2 - 0.68), z, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0.005]); if (r() < (w > 10 ? 0.2 : 0.05)) cars.push([x + s * (w > 10 ? 1.5 : 1.1), z + r(), s > 0 ? Math.PI / 2 : -Math.PI / 2, 0.005]); } } });
  zs.forEach(([z, d]) => { if (Math.abs(z) > 240) return; for (let x = -230; x < 230; x += 3.5) { if (NS.some(([a, w]) => Math.abs(x - a) < w / 2 + 2.6)) continue; for (const s of [-1, 1]) { if (r() < 0.5 && !(z === -19.6 && s > 0 && x > 4 && x < 24)) cars.push([x, z + s * (d / 2 - 0.68), s > 0 ? 0 : Math.PI, 0.005]); if (r() < 0.08) cars.push([x + r(), z + s * 1.1, s > 0 ? 0 : Math.PI, 0.005]); } } });
  const paints = ['#f2f2f0', '#eceded', '#f5f5f3', '#b9bcbf', '#8d9194', '#1a1b1d', '#25282b', '#101113', '#5a5e62', '#6d1a18', '#1f3350', '#3c4a44', '#a99f8c'], [cb, cg, cd] = carGeo();
  const pc = (o, t) => { o.position.set(t[0], t[3], t[1]); o.rotation.y = t[2]; o.scale.setScalar(0.98); };
  cars.splice(0, cars.length, ...cars.filter((c) => Math.hypot(c[0], c[1]) < (lite ? 95 : 140)));
  cars.forEach((c) => c.push(paints[Math.floor(r() * paints.length)]));
  inst(cb, new M({ roughness: 0.28, metalness: 0.25, envMapIntensity: 1.1, side: THREE.DoubleSide }), cars, pc, (t) => col(t[4])); inst(cg, new M({ color: '#0e1214', roughness: 0.05, metalness: 0.3, envMapIntensity: 1.4, side: THREE.DoubleSide }), cars, pc); inst(cd, new M({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), cars.filter((c) => Math.hypot(c[0], c[1]) < 120), pc);

  const mc = market.cars; mc.forEach((c) => c.push(paints[Math.floor(r() * 9)]));
  [[cb, new M({ roughness: 0.28, metalness: 0.25, envMapIntensity: 1.1, side: THREE.DoubleSide }), (t) => col(t[4])], [cg, new M({ color: '#0e1214', roughness: 0.05, metalness: 0.3, envMapIntensity: 1.4, side: THREE.DoubleSide })], [cd, new M({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })]].forEach(([g, m, c], i) => market.group.add(one(g, m, mc, pc, c, null, i === 0)));

  // ---------- poles, wires, street lights ----------
  const wood = new Geo(), wires = [];
  const sag = (a, b, d = 0.5) => { let p = a; for (let i = 1; i <= 10; i++) { const t = i / 10, n = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - d * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; wires.push(...p, ...n); p = n; } };
  const line = (pts, alongX) => pts.forEach(([x, z], i) => {
    const H = 7.4; wood.cyl(x, 0, z, H, 0.13, 0.09, col('#6a5643'), 8);
    for (const [y, l] of [[H - 0.35, 1.0], [H - 1.0, 0.85]]) { alongX ? wood.box(x - 0.05, y, z - l, x + 0.05, y + 0.09, z + l, col('#77634e')) : wood.box(x - l, y, z - 0.05, x + l, y + 0.09, z + 0.05, col('#77634e')); for (const o of [-l + 0.1, -l * 0.4, l * 0.4, l - 0.1]) { const A = [x + (alongX ? 0 : o), y + 0.16, z + (alongX ? o : 0)]; wood.cyl(A[0], y + 0.09, A[2], y + 0.18, 0.035, 0.03, col('#8a8f92'), 6); if (pts[i + 1]) sag(A, [pts[i + 1][0] + (alongX ? 0 : o), y + 0.16, pts[i + 1][1] + (alongX ? o : 0)]); } }
    if (i % 2) wood.cyl(x + 0.25, H - 2.2, z, H - 1.4, 0.18, 0.18, col('#9a9d9c'), 10);
  });
  line([-112, -88, -64, -36, -12, 12, 36, 60, 86, 112].map((x) => [x, -24.4]), true); line([-16, 4, 24].map((z) => [38, z]), false);
  const lamp = (x, z, dx, dz) => { wood.cyl(x, 0, z, 5.2, 0.07, 0.045, col('#8b8f8e'), 7); const e = [x + dx * 1.3, z + dz * 1.3]; wood.box(Math.min(x, e[0]) - 0.025, 5.15, Math.min(z, e[1]) - 0.025, Math.max(x, e[0]) + 0.025, 5.2, Math.max(z, e[1]) + 0.025, col('#8b8f8e')); wood.box(e[0] - 0.2, 5.1, e[1] - 0.2, e[0] + 0.2, 5.2, e[1] + 0.2, col('#a7aaa8')); };
  for (let x = -30; x < 72; x += 22) lamp(x, -15.2, 0, -1); for (let z = -90; z < 100; z += 20) { if (!EW.some(([a, d]) => Math.abs(z - a) < d)) { lamp(-39.5, z, -1, 0); lamp(-52.5, z + 8, 1, 0); } }
  // traffic signals at Vermont + James M Wood
  const head = (x, y, z, dx, dz) => { const k = col('#15181a'); wood.box(x - 0.17, y - 0.5, z - 0.17, x + 0.17, y + 0.5, z + 0.17, k); ['#b3261a', '#6b4a12', '#1f5a34'].forEach((c, i) => { const q = y + 0.3 - i * 0.3; wood.box(x + dx * 0.175 - (dz ? 0.1 : 0.01), q - 0.1, z + dz * 0.175 - (dx ? 0.1 : 0.01), x + dx * 0.175 + (dz ? 0.1 : 0.01), q + 0.1, z + dz * 0.175 + (dx ? 0.1 : 0.01), col(c)); }); };
  const mast = (x, z, ax, az, fx, fz) => { const g = col('#8f9493'), L = 4.6; wood.cyl(x, 0.1, z, 4.5, 0.11, 0.08, g, 8); const ex = x + ax * L, ez = z + az * L; wood.box(Math.min(x, ex) - 0.04, 4.1, Math.min(z, ez) - 0.04, Math.max(x, ex) + 0.04, 4.18, Math.max(z, ez) + 0.04, g); head(ex, 4.1, ez, fx, fz); head(x + ax * 0.3, 2.4, z + az * 0.3, fx, fz); wood.box(x + ax * 2.2 - (ax ? 0.8 : 0.03), 3.6, z + az * 2.2 - (az ? 0.8 : 0.03), x + ax * 2.2 + (ax ? 0.8 : 0.03), 3.95, z + az * 2.2 + (az ? 0.8 : 0.03), col('#1f5fa8')); };
  mast(-39.4, -14.8, 0, -1, -1, 0); mast(-52.6, -24.4, 0, 1, 1, 0); mast(-39.4, -24.6, -1, 0, 0, -1);
  add(wood, new M({ vertexColors: true, roughness: 0.85 }));
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#2b2b2b', transparent: true, opacity: 0.55 })));

  // hazy towers: Downtown to the east, Wilshire Blvd to the north
  const tower = new Geo(); for (let i = 0; i < 34; i++) { const dt = i < 20, x = dt ? 760 + r() * 240 : -420 + r() * 900, z = dt ? -220 + r() * 380 : -620 - r() * 160, w = 14 + r() * 16, h = (dt ? 34 : 20) + r() * r() * (dt ? 96 : 40); body(tower, x, z, x + w, z + w, h, ['#6f8496', '#8b94a0', '#5d7488'][i % 3], 5, 4); tower.box(x, h, z, x + w, h, z + w, col('#999999'), 1, 'Y'); }
  add(tower, cm('apt'), { cast: false, receive: false });
}
