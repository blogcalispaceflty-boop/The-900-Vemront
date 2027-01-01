// ---------------------------------------------------------------------------
// THE 900 — the building, modelled from the drone film and the leasing floor plates
// North (James M Wood Blvd) is -z, west (S Vermont Ave) is -x. 1 unit ≈ 1.6 m.
// Every available home is its own piece, so floors can light up and lift away.
// ---------------------------------------------------------------------------
import * as THREE from './vendor/three.module.js';
import { LAYOUTS, FLOORS, PLANS } from './data.js';
import { Geo, col, rng, canvasTex, stuccoMap, glassMap, roofMap, concreteMap, fanGrille } from './kit.js';
import { buildContext, makeSky, SUN } from './context.js';

const S = 0.1;                    // world units per screenshot pixel
export const GROUND_H = 2.7;      // retail / lobby podium
export const FLOOR_H = 2.0;
export const floorBaseY = (n) => GROUND_H + (n - 2) * FLOOR_H;
const wx = (px) => (px - 327) * S, wz = (py) => (py - 130) * S;

export const COLORS = {
  now: new THREE.Color('#3f9b88'),
  soon: new THREE.Color('#d9705f'),
  leased: new THREE.Color('#d6d2ca'),
  corridor: new THREE.Color('#9d968a'),
  roof: new THREE.Color('#e8e6e1'),
};
const C = { white: '#ffffff', grey: '#565f62', orange: '#d28122', trim: '#c6cac6', dark: '#1d2021', slab: '#dddbd6', balGrey: '#6b706d', rail: '#17191a', podium: '#b9b6b0', tile: '#56585b' };

// ---------- floor plates ----------
// rectangles relative to the plate origin; floors 5-6 are snapped to 2-4 so walls stack cleanly
function plate(key) {
  const rel = (k) => { const L = LAYOUTS[k], [ox, oy] = L.origin; return Object.fromEntries(Object.entries(L.units).map(([s, r]) => [s, [r[0] - ox, r[1] - oy, r[2] - ox, r[3] - oy]])); };
  const units = rel(key);
  if (key === 'B') {
    const A = Object.values(rel('A')), xs = A.flatMap((r) => [r[0], r[2]]), ys = A.flatMap((r) => [r[1], r[3]]);
    const snap = (v, set) => { const b = set.reduce((m, q) => (Math.abs(q - v) < Math.abs(m - v) ? q : m)); return Math.abs(b - v) <= 2 ? b : v; };
    Object.values(units).forEach((r) => { r[0] = snap(r[0], xs); r[2] = snap(r[2], xs); r[1] = snap(r[1], ys); r[3] = snap(r[3], ys); });
  }
  const L = LAYOUTS[key], W = 790, H = 330, ox = 60, oy = 30, mask = new Uint8Array(W * H), own = new Uint8Array(W * H);
  const fill = (r, m) => { for (let y = r[1] + oy; y < r[3] + oy; y++) for (let x = r[0] + ox; x < r[2] + ox; x++) m[y * W + x] = 1; };
  Object.values(units).forEach((r) => { fill(r, mask); fill(r, own); });
  L.corridors.forEach((r) => fill([r[0] - L.origin[0], r[1] - L.origin[1], r[2] - L.origin[0], r[3] - L.origin[1]], mask));
  // close the small gaps left by the tracing (shafts, stairs), then fill enclosed holes
  const morph = (src, val, rad) => { let a = src; for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = a.slice(); for (let y = rad; y < H - rad; y++) for (let x = rad; x < W - rad; x++) { if (a[y * W + x] !== val) for (let k = -rad; k <= rad; k++) if (a[(y + k * dy) * W + x + k * dx] === val) { b[y * W + x] = val; break; } } a = b; } return a; };
  const m = morph(morph(mask, 1, 7), 0, 7);
  for (let i = 0; i < m.length; i++) if (mask[i]) m[i] = 1;
  const out = new Uint8Array(W * H), st = [0]; out[0] = 1;
  while (st.length) { const k = st.pop(), x = k % W; for (const q of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < m.length && !m[q] && !out[q]) { out[q] = 1; st.push(q); } }
  const solid = (x, y) => !out[(y + oy) * W + x + ox];
  const greedy = (test) => {
    const used = new Uint8Array(W * H), res = [], ok = (x, y) => test(y * W + x) && !used[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!ok(x, y)) continue;
      let x2 = x, y2 = y; while (x2 + 1 < W && ok(x2 + 1, y)) x2++;
      for (let go = true; go && y2 + 1 < H;) { for (let q = x; q <= x2; q++) if (!ok(q, y2 + 1)) { go = false; break; } if (go) y2++; }
      for (let b = y; b <= y2; b++) used.fill(1, b * W + x, b * W + x2 + 1);
      res.push([x - ox, y - oy, x2 + 1 - ox, y2 + 1 - oy]);
    }
    return res;
  };
  return { units, service: greedy((i) => !out[i] && !own[i]), solids: greedy((i) => !out[i]), solid };
}

// exposed stretches of each side of a rectangle → { n, px1, px2, line } in plate pixels
function sides(P, r) {
  const res = [];
  for (const n of ['N', 'S', 'W', 'E']) {
    const ns = n === 'N' || n === 'S', a = ns ? r[0] : r[1], b = ns ? r[2] : r[3], line = n === 'N' ? r[1] : n === 'S' ? r[3] : n === 'W' ? r[0] : r[2];
    const free = (q) => !P.solid(ns ? q : n === 'W' ? line - 1 : line, ns ? (n === 'N' ? line - 1 : line) : q);
    let s = a, f = free(a);
    for (let q = a + 1; q <= b; q++) { const g = q < b ? free(q) : !f; if (g !== f) { res.push({ n, a: s, b: q, line, open: f }); s = q; f = g; } }
  }
  return res;
}
const NORMAL = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
const AX = (n) => (n === 'N' || n === 'S' ? wx : wz), LN = (n) => (n === 'N' || n === 'S' ? wz : wx);

// wall frame: s runs left→right as seen from outside, d is outward
function frame(run) {
  const [nx, nz] = NORMAL[run.n], ux = nz, uz = -nx, ns = run.n === 'N' || run.n === 'S';
  const A = AX(run.n)(run.a), B = AX(run.n)(run.b), L = LN(run.n)(run.line), fwd = (ns ? ux : uz) > 0, o = fwd ? A : B;
  const at = (s, y, d) => (ns ? [o + ux * s, y, L + nz * d] : [L + nx * d, y, o + uz * s]);
  const toS = (px) => (AX(run.n)(px) - o) * (fwd ? 1 : -1);
  return { at, toS, w: B - A, o, sg: fwd ? 1 : -1, n: [nx, 0, nz] };
}

// box in wall space
function wbox(g, F, s1, s2, y1, y2, d1, d2, color) {
  const a = F.at;
  g.quad(a(s1, y1, d2), a(s2, y1, d2), a(s2, y2, d2), a(s1, y2, d2), [s1, y1, s2, y1, s2, y2, s1, y2], color);
  g.quad(a(s1, y2, d2), a(s2, y2, d2), a(s2, y2, d1), a(s1, y2, d1), [s1, 0, s2, 0, s2, d2, s1, d2], color);
  g.quad(a(s1, y1, d1), a(s2, y1, d1), a(s2, y1, d2), a(s1, y1, d2), [s1, 0, s2, 0, s2, d2, s1, d2], color);
  g.quad(a(s1, y1, d1), a(s1, y1, d2), a(s1, y2, d2), a(s1, y2, d1), [0, y1, d2, y1, d2, y2, 0, y2], color);
  g.quad(a(s2, y1, d2), a(s2, y1, d1), a(s2, y2, d1), a(s2, y2, d2), [0, y1, d2, y1, d2, y2, 0, y2], color);
}

// a storey of wall with recessed openings. items: {k:'win'|'door'|'panel'|'void'|'store', s, w, y, h, lites}
function facade(G, F, y0, H, items, tint, rnd, zones = []) {
  const eps = 1e-4, cut = (v, lo, hi) => [...new Set([lo, hi, ...v.filter((q) => q > lo + eps && q < hi - eps)].map((q) => +q.toFixed(4)))].sort((a, b) => a - b);
  const sx = cut([...items, ...zones].flatMap((i) => [i.s, i.s + i.w]), 0, F.w), sy = cut([...items, ...zones].flatMap((i) => [i.y, i.y + i.h]), 0, H);
  const inside = (i, s, y) => s > i.s && s < i.s + i.w && y > i.y && y < i.y + i.h;
  const wu = (s) => (F.o + F.sg * s) * F.sg / 8;
  for (let j = 0; j < sy.length - 1; j++) for (let i = 0; i < sx.length - 1; i++) {
    const a = sx[i], b = sx[i + 1], c = sy[j], d = sy[j + 1], ms = (a + b) / 2, my = (c + d) / 2;
    if (items.some((q) => inside(q, ms, my))) continue;
    const z = zones.find((q) => inside(q, ms, my)), t = z ? z.color : tint;
    G.wall.quad(F.at(a, y0 + c, 0), F.at(b, y0 + c, 0), F.at(b, y0 + d, 0), F.at(a, y0 + d, 0), [wu(a), c / H, wu(b), c / H, wu(b), d / H, wu(a), d / H], t);
  }
  const trim = col(C.trim), dark = col(C.dark);
  for (const q of items) {
    const s1 = q.s, s2 = q.s + q.w, y1 = y0 + q.y, y2 = y1 + q.h, D = q.k === 'void' ? -2.2 : q.k === 'panel' ? -0.035 : -0.11, a = F.at;
    const z = zones.find((v) => inside(v, (s1 + s2) / 2, q.y + q.h / 2)), rc = z ? z.color : tint, r = (u, v) => [u, 0.5, v, 0.5, v, 0.6, u, 0.6];
    G.wall.quad(a(s1, y1, 0), a(s2, y1, 0), a(s2, y1, D), a(s1, y1, D), r(0.2, 0.25), rc);
    G.wall.quad(a(s1, y2, D), a(s2, y2, D), a(s2, y2, 0), a(s1, y2, 0), r(0.2, 0.25), rc);
    G.wall.quad(a(s1, y1, 0), a(s1, y1, D), a(s1, y2, D), a(s1, y2, 0), r(0.2, 0.25), rc);
    G.wall.quad(a(s2, y1, D), a(s2, y1, 0), a(s2, y2, 0), a(s2, y2, D), r(0.2, 0.25), rc);
    if (q.k === 'panel') { G.wall.quad(a(s1, y1, D), a(s2, y1, D), a(s2, y2, D), a(s1, y2, D), [0.3, 0.3, 0.3 + q.w / 8, 0.3, 0.3 + q.w / 8, 0.7, 0.3, 0.7], col(C.grey)); continue; }
    if (q.k === 'void') { G.trim.quad(a(s1, y1, D), a(s2, y1, D), a(s2, y2, D), a(s1, y2, D), null, col('#0c0d0e')); continue; }
    // frame, glass lites with slightly different tilt so reflections break up like real glazing
    const door = q.k !== 'win', fc = door || q.dark ? dark : trim, t = door ? 0.055 : 0.038, n = q.lites || 1, lw = q.w / n, fd = D + 0.05;
    wbox(G.trim, F, s1, s2, y1, y1 + t, D, fd, fc); wbox(G.trim, F, s1, s2, y2 - t, y2, D, fd, fc);
    for (let i = 0; i <= n; i++) { const c = Math.min(Math.max(s1 + i * lw, s1 + t / 2), s2 - t / 2); wbox(G.trim, F, c - t / 2, c + t / 2, y1 + t, y2 - t, D, fd, fc); }
    if (!door && q.h > 0.9) wbox(G.trim, F, s1, s2, y1 + q.h * 0.3, y1 + q.h * 0.3 + 0.03, D, fd, fc);
    if (q.k === 'win') wbox(G.trim, F, s1 - 0.03, s2 + 0.03, y1 - 0.035, y1, -0.05, 0.035, col(C.slab));
    const style = rnd() < 0.42 ? 0 : 1 + Math.floor(rnd() * 7);
    for (let i = 0; i < n; i++) {
      const k = q.k === 'store' ? [0, 7][i % 2] : door ? [0, 7, 3, 5][Math.floor(rnd() * 4)] : style, u = (k % 4) / 4, v = k < 4 ? 0.5 : 0, e = 0.004;
      const nx = F.n[0] + (rnd() - 0.5) * 0.05, ny = (rnd() - 0.5) * 0.04, nz = F.n[2] + (rnd() - 0.5) * 0.05, l = Math.hypot(nx, ny, nz);
      G.glass.quad(a(s1 + i * lw, y1, D + 0.012), a(s1 + (i + 1) * lw, y1, D + 0.012), a(s1 + (i + 1) * lw, y2, D + 0.012), a(s1 + i * lw, y2, D + 0.012),
        [u + e, v + e, u + 0.25 - e, v + e, u + 0.25 - e, v + 0.5 - e, u + e, v + 0.5 - e], col('#ffffff'), [nx / l, ny / l, nz / l]);
    }
  }
}

function balcony(G, F, s, w, y0, kind, depth = 0.95) {
  const s2 = s + w, body = kind === 'grey' ? col(C.balGrey) : col('#f1f0ec'), rail = col(C.rail);
  wbox(G.trim, F, s, s2, y0 - 0.12, y0 + 0.03, 0, depth, kind === 'glass' ? col('#c9c8c3') : body);
  wbox(G.trim, F, s + 0.05, s2 - 0.05, y0 + 0.03, y0 + 0.034, 0, depth - 0.06, col('#7f8584'));       // deck coating
  const top = y0 + 0.68;
  if (kind === 'glass') {
    const a = F.at, q = (s1, d1, sb, db) => { G.rail.quad(a(s1, y0 + 0.07, d1), a(sb, y0 + 0.07, db), a(sb, top - 0.03, db), a(s1, top - 0.03, d1), null, col('#ffffff')); wbox(G.trim, F, Math.min(s1, sb) - 0.015, Math.max(s1, sb) + 0.015, top - 0.03, top, Math.min(d1, db) - 0.015, Math.max(d1, db) + 0.015, col('#8d9391')); };
    q(s + 0.03, depth - 0.03, s2 - 0.03, depth - 0.03); q(s + 0.03, 0, s + 0.03, depth - 0.03); q(s2 - 0.03, depth - 0.03, s2 - 0.03, 0);
    return;
  }
  wbox(G.trim, F, s, s2, y0 - 0.12, top - 0.02, depth - 0.07, depth, body);                            // solid front panel
  for (const e of [s + 0.03, s2 - 0.03]) {                                                             // barred sides, as in the film
    wbox(G.trim, F, e - 0.015, e + 0.015, top - 0.03, top, 0, depth - 0.07, rail);
    wbox(G.trim, F, e - 0.012, e + 0.012, y0 + 0.08, y0 + 0.1, 0, depth - 0.07, rail);
    for (let d = 0.06; d < depth - 0.08; d += 0.085) wbox(G.trim, F, e - 0.008, e + 0.008, y0 + 0.1, top - 0.03, d - 0.008, d + 0.008, rail);
  }
}

const hash = (...v) => { let h = 7; v.forEach((q) => (h = (h * 31 + Math.round(q) * 2654435) % 2147483647)); return Math.abs(Math.sin(h)) % 1; };

// where the windows, colour panels and balconies go, by facade
function design(run, F, floor) {
  const items = [], zones = [], bal = [], w = F.w, mid = (run.a + run.b) / 2, n = run.n;
  const win = (s, ww, l = ww > 0.8 ? 2 : 1, y = 0.42, h = 1.16) => { if (s > 0.1 && s + ww < w - 0.1) items.push({ k: 'win', s, w: ww, y, h, lites: l }); };
  const door = (s, ww = 1.25) => { if (s > 0.04 && s + ww < w - 0.04) { items.push({ k: 'door', s, w: ww, y: 0.06, h: 1.52, lites: 2 }); return true; } };
  const generic = () => { const c = Math.max(1, Math.floor(w / 2.0)), p = w / c; for (let i = 0; i < c; i++) { const ww = hash(run.line, mid, i) < 0.5 ? 1.15 : 0.56; win((i + 0.5) * p - ww / 2, ww); } };
  if (w < 1) return { items, zones, bal };
  // courtyard back wall: banner in the middle, grey balconies to the east, white to the west
  if (n === 'N' && run.line > 125 && run.line < 142 && mid > 320 && mid < 552) {
    [[382, 'white'], [408, 'white'], [471, 'grey'], [502, 'grey']].forEach(([px, k]) => { const s = F.toS(px); if (s > 1 && s < w - 1 && door(s - 0.62)) bal.push([s - 0.98, 1.96, k]); });
    [342, 358, 424.5, 455.5, 519, 529].forEach((px) => win(F.toS(px) - 0.28, 0.56));
    return { items, zones, bal };
  }
  // east wing, boulevard end: the orange field
  if (n === 'N' && run.line < 20 && mid > 548) {
    const z1 = F.toS(Math.min(run.b, 634)), z2 = F.toS(run.a);
    if (floor >= 3 && floor <= 6) zones.push({ s: Math.max(0, z1), w: z2 - Math.max(0, z1), y: 0.13, h: 1.76, color: col(C.orange) });
    [[648, 0.56], [625, 0.56], [610, 1.15], [589, 1.15], [573, 0.56], [560, 0.56]].forEach(([px, ww]) => win(F.toS(px) - ww / 2, ww));
    return { items, zones, bal };
  }
  // --- the Vermont corner, from the street photo ---
  const dwin = (s, ww, l, y = 0.3, h = 1.36) => items.push({ k: 'win', s, w: ww, y, h, lites: l, dark: true });
  const zone = (s, ww, color, y = 0.14, h = 1.72) => zones.push({ s, w: ww, y, h, color: col(color) });
  if (n === 'W' && run.line > -6 && run.line < 6 && mid < 40) {                     // orange bay: glass balconies facing Vermont
    zone(0.02, w - 0.04, C.orange); if (door(w * 0.5 - 0.62)) bal.push([0.02, w - 0.04, 'glass', 2.0]); return { items, zones, bal };
  }
  if (n === 'N' && run.b < 4 && run.line > 20 && run.line < 36) {                   // return wall beside the bay
    dwin(w - 1.5, 1.4, 2); zone(w - 2.75, 1.2, C.orange); if (floor % 2 === 0) zone(w - 1.53, 1.5, C.grey); return { items, zones, bal };
  }
  if (n === 'W' && run.line < -30 && mid < 98) {                                    // wrapped corner windows, alternating charcoal / orange
    dwin(0.18, 2.75, 4); dwin(w * 0.68, 1.15, 2);
    if (floor % 2 === 0) zone(0, w * 0.68 + 1.3, C.grey, 0.16, 1.66); else zone(3.0, w * 0.68 - 3.06, C.orange); return { items, zones, bal };
  }
  if (n === 'W' && run.line < -30) {                                                // staggered boxes toward the south end
    if (floor % 2) { zone(w * 0.08, w * 0.34, C.grey, 0.2, 1.56); dwin(w * 0.26, w * 0.15, 1); zone(w * 0.5, w * 0.36, C.grey, 0.2, 1.56); dwin(w * 0.52, w * 0.32, 3); }
    else { win(w * 0.16, 0.95, 2, 0.3, 1.36); zone(w * 0.16 + 1.05, 0.4, C.orange); win(w * 0.16 + 1.55, 0.95, 2, 0.3, 1.36); } return { items, zones, bal };
  }
  // long boulevard wing: charcoal panels alternating with windows, staggered floor to floor
  if (n === 'N' && mid < 376 && run.line < 30) {
    // [kind, start, width] as fractions of the home's frontage
    const sets = [[['p', 0.04, 0.37], ['w', 0.415, 0.25, 3], ['w', 0.76, 0.15, 2]], [['w', 0.05, 0.13, 1], ['p', 0.185, 0.31], ['w', 0.5, 0.2, 2], ['p', 0.76, 0.19]],
      [['w', 0.05, 0.25, 3], ['p', 0.305, 0.2], ['w', 0.6, 0.13, 1], ['p', 0.735, 0.22]], [['p', 0.05, 0.16], ['w', 0.215, 0.2, 2], ['p', 0.5, 0.34], ['w', 0.845, 0.12, 1]]];
    if (run.a < 4) {                                                                // corner bay seen from the boulevard
      zone(w - 2.3, 2.28, C.orange); dwin(w - 1.35, 1.1, 2); win(0.3, 1.1, 2, 0.38, 1.22); items.push({ k: 'panel', s: 1.44, w: 0.8, y: 0.38, h: 1.22 }); return { items, zones, bal };
    }
    const k = Math.round(mid / 47) + floor * 3, set = w > 2.6 ? sets[((k % 4) + 4) % 4] : [['w', 0.08, 0.34, 2], ['p', 0.43, 0.42]];
    set.forEach(([t, a, b, l]) => (t === 'p' ? items.push({ k: 'panel', s: a * w, w: b * w, y: 0.38, h: 1.22 }) : win(a * w, b * w, l, 0.38, 1.22)));
    return { items, zones, bal };
  }
  // stacked corner balconies on the wing ends (marked on the leasing plates)
  const corner = (n === 'W' && run.line > 540 && run.line < 560) || (n === 'E' && run.line > 365 && run.line < 380);
  if (corner) {
    [[9, n === 'W' ? 'glass' : 'glass'], [n === 'W' ? 84 : 93, 'white']].forEach(([py, k]) => { const s = F.toS(py); if (s > 0.75 && s < w - 0.75 && door(s - 0.62)) bal.push([Math.max(0, s - 0.95), Math.min(1.9, w), k]); });
    [26, 38, 52, 66, 100].forEach((py) => { const s = F.toS(py) - 0.28; if (!items.some((q) => s < q.s + q.w + 0.3 && s + 0.56 > q.s - 0.3)) win(s, 0.56); });
    return { items, zones, bal };
  }
  if (n === 'S' && w > 3.4 && hash(run.line, Math.round(mid / 6), 3) < 0.62) {
    const s = w * 0.3; if (door(s - 0.62)) bal.push([s - 0.98, 1.96, hash(mid / 6, 9) < 0.5 ? 'grey' : 'white']);
    win(w * 0.72 - 0.57, 1.15); return { items, zones, bal };
  }
  generic(); return { items, zones, bal };
}

function podiumDesign(run, F) {
  const items = [], w = F.w, n = run.n, mid = (run.a + run.b) / 2; if (w < 1.1) return items;
  const c = Math.max(1, Math.round(w / 2.4)), p = w / c, retail = n === 'W' && run.line < 20 || (n === 'N' && run.line < 30 && mid < 200);
  const court = run.line > 100 && n === 'N' && mid > 320 && mid < 560;
  for (let i = 0; i < c; i++) {
    if (retail) items.push({ k: 'store', s: i * p + 0.14, w: p - 0.28, y: 0.12, h: 1.95, lites: 2 });
    else if (court || (n === 'N' && run.line < 30 && mid > 300 && mid < 376)) items.push({ k: 'void', s: i * p + 0.2, w: p - 0.4, y: 0, h: 2.05 });
    else if (hash(run.line, mid, i) < 0.5) items.push({ k: 'win', s: i * p + p / 2 - 0.6, w: 1.2, y: 0.75, h: 1.15, lites: 2 });
  }
  return items;
}

export class Building {
  constructor(renderer) {
    this.scene = new THREE.Scene();
    this.floors = new Map(); this.unitMeshes = [];
    this.hoveredFloor = null; this.focused = null; this.hovered = null;
    this.plates = { A: plate('A'), B: plate('B') };
    this.tex = { stucco: stuccoMap(), glass: glassMap(), glow: glassMap(true), roof: roofMap(), pave: concreteMap(4) };
    this.build(renderer);
  }

  build(renderer) {
    const s = this.scene;
    makeSky(s, renderer);                                      // sky, haze and image-based light
    const sun = new THREE.DirectionalLight('#ffdcb0', 4.3);
    sun.position.copy(SUN).multiplyScalar(150); sun.target.position.set(0, 0, 2);
    sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
    Object.assign(sun.shadow.camera, { left: -78, right: 78, top: 50, bottom: -50, near: 10, far: 320 });
    sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.035; sun.shadow.radius = 1.6;
    s.add(sun, sun.target); this.sun = sun;
    this.buildPodium();
    FLOORS.forEach((f) => this.buildFloor(f));
    this.buildRoof(); this.buildDecor();
    buildContext(s);
  }

  mats() {
    const t = this.tex, M = THREE.MeshStandardMaterial;
    return {
      wall: new M({ map: t.stucco, vertexColors: true, roughness: 0.88, emissive: '#ffb35c', emissiveIntensity: 0, side: THREE.DoubleSide }),
      trim: new M({ vertexColors: true, roughness: 0.55, metalness: 0.1 }),
      glass: new M({ map: t.glass, emissiveMap: t.glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.03, metalness: 0.2, envMapIntensity: 2.1 }),
      rail: new M({ color: '#a9c4bd', roughness: 0.04, metalness: 0.2, envMapIntensity: 1.5, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
      cap: new M({ color: COLORS.roof.clone(), roughness: 0.9 }),
      corrTop: new M({ color: COLORS.roof.clone(), roughness: 0.9 }),
    };
  }
  newGeos() { return { wall: new Geo(), trim: new Geo(), glass: new Geo(), rail: new Geo() }; }
  addGeos(G, mats, parent, off) {
    Object.entries(G).forEach(([k, g]) => { if (g.empty) return; const m = g.mesh(mats[k], { cast: k !== 'rail' }); if (off) m.geometry.translate(-off.x, -off.y, -off.z); parent.add(m); });
  }

  buildPodium() {
    const P = this.plates.A, G = this.newGeos(), mats = this.mats(), g = new THREE.Group(), r = rng(77);
    [...Object.values(P.units), ...P.service].forEach((q) => sides(P, q).filter((e) => e.open).forEach((e) => {
      const F = frame(e), street = (e.n === 'W' && e.line < 20) || (e.n === 'N' && e.line < 40 && e.a < 376);
      facade(G, F, 0, GROUND_H, podiumDesign(e, F), col(street ? C.tile : C.podium), r);
    }));
    this.addGeos(G, mats, g); this.podium = g; this.scene.add(g);
  }

  buildFloor(f) {
    const P = this.plates[f.layout], g = new THREE.Group(), mats = this.mats(), base = floorBaseY(f.n), all = Object.values(mats);
    const shared = this.newGeos(), caps = new Geo(), corr = new Geo(), white = col('#f4f2ee'), one = col('#ffffff'), r = rng(900 + f.n * 13);
    g.userData = { n: f.n, baseY: base, mats, allMats: all, units: [] };
    const cap = (geo, q) => {                                  // tray: wall tops in white, home colour set slightly down
      const x1 = wx(q[0]) + 0.07, x2 = wx(q[2]) - 0.07, z1 = wz(q[1]) + 0.07, z2 = wz(q[3]) - 0.07, y = base + FLOOR_H - 0.09;
      if (x2 > x1 && z2 > z1) geo.quad([x1, y, z2], [x2, y, z2], [x2, y, z1], [x1, y, z1], null, one);
    };
    const rim = (G, q) => {
      const X = [wx(q[0]), wx(q[2])], Z = [wz(q[1]), wz(q[3])], y = base + FLOOR_H - 0.004, t = 0.07;
      if (X[1] - X[0] < 0.2 || Z[1] - Z[0] < 0.2) return;
      const bar = (a, b, c, d) => G.trim.box(a, y - 0.09, b, c, y, d, white);
      bar(X[0], Z[0], X[1], Z[0] + t); bar(X[0], Z[1] - t, X[1], Z[1]); bar(X[0], Z[0] + t, X[0] + t, Z[1] - t); bar(X[1] - t, Z[0] + t, X[1], Z[1] - t);
    };
    const skin = (G, q, all4) => sides(P, q).forEach((e) => {
      const F = frame(e);
      if (!e.open) { if (all4) facade(G, F, base, FLOOR_H, [], white, r); return; }
      const d = design(e, F, f.n); facade(G, F, base, FLOOR_H, d.items, col(C.white), r, d.zones);
      d.bal.forEach(([s, w, k, dp]) => balcony(G, F, s, w, base, k, dp));
    });
    const pickMat = new THREE.MeshBasicMaterial({ visible: false });
    Object.entries(P.units).forEach(([suffix, q]) => {
      const b = { x1: wx(q[0]), x2: wx(q[2]), z1: wz(q[1]), z2: wz(q[3]) };
      Object.assign(b, { cx: (b.x1 + b.x2) / 2, cz: (b.z1 + b.z2) / 2, w: b.x2 - b.x1, d: b.z2 - b.z1 });
      const info = f.units[suffix] || null, u = new THREE.Mesh(new THREE.BoxGeometry(b.w, FLOOR_H, b.d), pickMat);   // invisible pick volume
      u.position.set(b.cx, base + FLOOR_H / 2, b.cz);
      let topMat = mats.cap;
      if (info) {
        topMat = mats.cap.clone(); all.push(topMat);
        const G = this.newGeos(), c = new Geo(); skin(G, q, true); rim(G, q); cap(c, q);
        this.addGeos(G, mats, u, u.position); const m = c.mesh(topMat, { cast: false }); m.geometry.translate(-u.position.x, -u.position.y, -u.position.z); u.add(m);
      } else { skin(shared, q); rim(shared, q); cap(caps, q); }
      u.userData = { floor: f.n, suffix, number: `${f.n}${suffix}`, info, topMat, box: b, baseY: u.position.y,
        plan: info ? PLANS[info[0]] : null, planKey: info ? info[0] : null, status: info ? info[1] : 'leased' };
      g.add(u); this.unitMeshes.push(u); g.userData.units.push(u);
    });
    P.service.forEach((q) => { skin(shared, q); const y = base + FLOOR_H - 0.2; corr.quad([wx(q[0]), y, wz(q[3])], [wx(q[2]), y, wz(q[3])], [wx(q[2]), y, wz(q[1])], [wx(q[0]), y, wz(q[1])], null, one); });
    this.addGeos(shared, mats, g); g.add(caps.mesh(mats.cap, { cast: false }), corr.mesh(mats.corrTop, { cast: false }));
    this.floors.set(f.n, g); this.scene.add(g);
  }

  buildRoof() {
    const P = this.plates.B, g = new THREE.Group(), y = floorBaseY(6) + FLOOR_H, M = THREE.MeshStandardMaterial, r = rng(31);
    const mats = { roof: new M({ map: this.tex.roof, vertexColors: true, roughness: 0.92 }), wall: this.mats().wall, metal: new M({ vertexColors: true, roughness: 0.5, metalness: 0.25 }),
      pave: new M({ map: this.tex.pave, color: '#8c8e90', roughness: 0.9 }), plant: new M({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), unit: new M({ vertexColors: true, roughness: 0.6, metalness: 0.3 }), fan: new M({ map: fanGrille(), roughness: 0.6 }) };
    const roof = new Geo(), wall = new Geo(), metal = new Geo(), pave = new Geo(), plant = new Geo(), unit = new Geo(), fan = new Geo(), W = col('#ffffff'), PH = 0.62;
    P.solids.forEach((q) => roof.box(wx(q[0]), y - 0.02, wz(q[1]), wx(q[2]), y + 0.04, wz(q[3]), W, 0.12, 'xXzZYy'));
    // parapet all round, with metal coping
    P.solids.forEach((q) => sides(P, q).filter((e) => e.open).forEach((e) => {
      const F = frame(e), at = F.at, u = (s) => (F.o + F.sg * s) * F.sg / 8;
      wall.quad(at(0, y, 0), at(F.w, y, 0), at(F.w, y + PH, 0), at(0, y + PH, 0), [u(0), 0.01, u(F.w), 0.01, u(F.w), 0.3, u(0), 0.3], W);
      wall.quad(at(F.w, y, -0.16), at(0, y, -0.16), at(0, y + PH, -0.16), at(F.w, y + PH, -0.16), [0, 0.4, F.w / 8, 0.4, F.w / 8, 0.7, 0, 0.7], W);
      wbox(metal, F, -0.02, F.w + 0.02, y + PH, y + PH + 0.035, -0.19, 0.03, col('#e9e8e4'));
    }));
    const wbx = (x1, z1, x2, z2, h, c = W) => { wall.box(wx(x1), y, wz(z1), wx(x2), y + h, wz(z2), c, 0.125, 'xXzZ'); roof.box(wx(x1) - 0.04, y + h, wz(z1) - 0.04, wx(x2) + 0.04, y + h + 0.06, wz(z2) + 0.04, W, 0.12); };
    // stair and elevator bulkheads
    wbx(284, 72, 322, 100, 1.9); wbx(292, 78, 312, 94, 2.5); wbx(596, 92, 622, 128, 1.6); wbx(604, 22, 622, 42, 1.3); wbx(418, 196, 446, 222, 1.9); wbx(330, 92, 342, 104, 2.5, col(C.orange));
    wbx(60, 84, 84, 102, 1.6);
    // condensing units in rows, like the film
    const ac = (px, pz) => { const x = wx(px), z = wz(pz), w = 0.27, v = 0.78 + r() * 0.3, c = new THREE.Color(0.24 * v, 0.245 * v, 0.24 * v);
      unit.box(x - w, y + 0.12, z - w, x + w, y + 0.72, z + w, c); for (let k = 0; k < 6; k++) unit.box(x - w - 0.008, y + 0.19 + k * 0.08, z - w - 0.008, x + w + 0.008, y + 0.215 + k * 0.08, z + w + 0.008, col('#8a8c88'), 1, 'xXzZ');
      metal.box(x - 0.3, y + 0.04, z - 0.3, x + 0.3, y + 0.12, z - 0.2, col('#8c8a84')); metal.box(x - 0.3, y + 0.04, z + 0.2, x + 0.3, y + 0.12, z + 0.3, col('#8c8a84'));
      fan.quad([x - w, y + 0.725, z + w], [x + w, y + 0.725, z + w], [x + w, y + 0.725, z - w], [x - w, y + 0.725, z - w], [0, 0, 1, 0, 1, 1, 0, 1], W); };
    const rows = (x1, x2, z1, z2, dx, dz) => { for (let z = z1; z <= z2; z += dz) for (let x = x1; x <= x2; x += dx) if (r() > 0.06) ac(x + (r() - 0.5) * 0.7, z + (r() - 0.5) * 0.7); };
    rows(574, 582, 28, 84, 8, 7.4); rows(634, 642, 28, 180, 8, 7.4); rows(566, 574, 140, 196, 8, 7.4);
    rows(206, 274, 24, 32, 7.4, 8); rows(96, 176, 36, 44, 7.4, 8); rows(8, 60, 40, 48, 7.4, 8); rows(-30, -22, 50, 130, 8, 8); rows(130, 190, 110, 118, 7.4, 8);
    // ducts, vents, conduit
    for (let i = 0; i < 70; i++) { const px = 6 + r() * 360, pz = 10 + r() * 55, h = 0.25 + r() * 0.4; metal.cyl(wx(px), y, wz(pz), y + h, 0.05, 0.05, col('#a9aaa7'), 7); metal.cyl(wx(px), y + h, wz(pz), y + h + 0.06, 0.09, 0.06, col('#8f918d'), 7); }
    for (let i = 0; i < 26; i++) { const px = 560 + r() * 90, pz = 15 + r() * 170, h = 0.2 + r() * 0.35; metal.cyl(wx(px), y, wz(pz), y + h, 0.05, 0.05, col('#a9aaa7'), 7); }
    metal.box(wx(206), y + 0.3, wz(14), wx(278), y + 0.62, wz(17), col('#b9bab7')); metal.box(wx(240), y + 0.2, wz(14), wx(244), y + 1.0, wz(18), col('#adaeab'));
    metal.box(wx(330), y + 0.2, wz(60), wx(352), y + 0.9, wz(72), col('#c0c1bd')); metal.box(wx(334), y + 0.9, wz(63), wx(340), y + 1.3, wz(69), col('#8f918e'));
    metal.box(wx(100), y + 0.05, wz(50), wx(280), y + 0.1, wz(50.7), col('#8f918e')); metal.box(wx(628), y + 0.05, wz(24), wx(628.7), y + 0.1, wz(184), col('#8f918e'));
    // landscaped roof deck above the courtyard wall
    const px = (x1, z1, x2, z2, h, c) => wall.box(wx(x1), y, wz(z1), wx(x2), y + h, wz(z2), c, 0.125, 'xXzZY');
    for (const q of [[336, 139, 534, 184], [342, 204, 414, 240], [450, 204, 560, 240]]) pave.box(wx(q[0]), y + 0.04, wz(q[1]), wx(q[2]), y + 0.07, wz(q[3]), W, 0.35, 'Y');
    for (const x of [336, 384, 436, 484, 533]) px(x - 0.9, 148, x + 0.9, 184, 0.95, W);
    px(336, 183, 372, 185, 0.95, W); px(396, 183, 424, 185, 0.95, W); px(446, 183, 476, 185, 0.95, W); px(496, 183, 534, 185, 0.95, W);
    const greens = ['#56692f', '#6b7b3a', '#3f5527', '#7f8644', '#8a5a2a', '#4d6436'].map(col);
    const shrub = (x, z, s, c) => { const k = 26; for (let i = 0; i < k; i++) { const a = r() * 6.28, t = 0.25 + r() * 0.75, l = s * (0.7 + r() * 0.5), dx = Math.cos(a), dz = Math.sin(a), bw = s * 0.08, v = 0.7 + r() * 0.5, cc = new THREE.Color(c.r * v, c.g * v, c.b * v), yb = y + 0.42;
      plant.quad([x - dz * bw, yb, z + dx * bw], [x + dz * bw, yb, z - dx * bw], [x + dx * l * t + dz * bw * 0.2, yb + l * (1.1 - t * 0.7), z + dz * l * t - dx * bw * 0.2], [x + dx * l * t - dz * bw * 0.2, yb + l * (1.1 - t * 0.7), z + dz * l * t + dx * bw * 0.2], null, cc, [dx * 0.4, 0.85, dz * 0.4]); } };
    const planter = (x1, z1, x2, z2) => { px(x1, z1, x2, z2, 0.42, W); wall.box(wx(x1) + 0.05, y + 0.42, wz(z1) + 0.05, wx(x2) - 0.05, y + 0.425, wz(z2) - 0.05, col('#3a2d22'), 1, 'Y');
      const L = wx(x2) - wx(x1), D = wz(z2) - wz(z1), m = Math.max(1, Math.round(L / 0.42)), k = Math.max(1, Math.round(D / 0.42)); for (let j = 0; j < k; j++) for (let i = 0; i < m; i++) shrub(wx(x1) + (i + 0.5) * L / m, wz(z1) + (j + 0.5) * D / k, 0.26 + r() * 0.22, greens[Math.floor(r() * greens.length)]); };
    for (let x = 338; x < 530; x += 12) if (r() > 0.14) planter(x, 139.5, x + 11, 145);
    for (const [a, b] of [[338, 352], [374, 382], [386, 400], [424, 434], [438, 452], [472, 482], [486, 500], [522, 531]]) planter(a, 176, b, 182);
    planter(344, 206, 410, 211); planter(452, 206, 556, 211); planter(344, 233, 372, 238); planter(470, 233, 540, 238);
    const sofa = (x, z, ro) => { const a = ro ? [0.28, 0.75] : [0.75, 0.28]; metal.box(x - a[0], y + 0.12, z - a[1], x + a[0], y + 0.3, z + a[1], col('#3c3f41')); metal.box(x - a[0], y + 0.3, z - a[1], x + (ro ? -a[0] + 0.14 : a[0]), y + 0.52, z + (ro ? a[1] : -a[1] + 0.14), col('#4b4f51')); metal.box(x - 0.2 + (ro ? 0.75 : 0), y + 0.1, z - 0.2 + (ro ? 0 : 0.75), x + 0.2 + (ro ? 0.75 : 0), y + 0.26, z + 0.2 + (ro ? 0 : 0.75), col('#8d765a')); };
    [[350, 158, 0], [368, 163, 1], [402, 158, 0], [420, 164, 1], [452, 158, 0], [470, 164, 1], [502, 158, 0], [518, 164, 1], [370, 220, 0], [480, 220, 0], [520, 220, 1]].forEach(([x, z, k]) => sofa(wx(x), wz(z), k));
    Object.entries({ roof, wall, metal, pave, plant, unit, fan }).forEach(([k, q]) => g.add(q.mesh(mats[k])));
    g.userData = { allMats: Object.values(mats) }; this.roof = g; this.scene.add(g);
  }

  buildDecor() {
    // the leasing banner on the courtyard wall, drawn after the one in the film
    const t = canvasTex(512, 3072, (g, w, h) => {
      g.fillStyle = '#c9c8d2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#245a66'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, 470); g.quadraticCurveTo(w / 2, 545, 0, 540); g.fill();
      g.strokeStyle = '#c59aa0'; g.lineWidth = 16; g.beginPath(); g.moveTo(w, 476); g.quadraticCurveTo(w / 2, 553, 0, 548); g.stroke();
      g.textAlign = 'center'; g.fillStyle = '#eef3f3'; g.font = '300 92px "Century Gothic", Futura, sans-serif'; g.fillText('THE', w / 2, 170);
      g.strokeStyle = '#eef3f3';
      const ring = (x) => { g.lineWidth = 15; g.beginPath(); g.ellipse(x, 282, 66, 82, 0, 0, 7); g.stroke(); };
      ring(262); ring(382); g.lineWidth = 15; g.beginPath(); g.ellipse(142, 252, 66, 54, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(208, 258); g.quadraticCurveTo(204, 336, 104, 366); g.stroke();
      const block = (lines, y, size, lh) => { g.fillStyle = '#35343c'; g.font = `700 ${size}px "Century Gothic", "Segoe UI", sans-serif`; lines.forEach((l, i) => g.fillText(l, w / 2, y + i * lh)); };
      block(['LUXURY', 'STUDIO,', '1 BEDROOM', '&', '2 BEDROOM'], 790, 62, 86);
      g.fillStyle = '#c59aa0'; g.beginPath(); g.moveTo(0, 1400); g.lineTo(w, 1290); g.lineTo(w, 1308); g.lineTo(0, 1418); g.fill();
      block(['SCHEDULE', 'YOUR TOUR', 'TODAY!'], 1620, 66, 92);
      g.fillStyle = '#c59aa0'; g.beginPath(); g.moveTo(0, 2200); g.lineTo(w, 2090); g.lineTo(w, 2108); g.lineTo(0, 2218); g.fill();
      g.fillStyle = '#245a66'; g.beginPath(); g.moveTo(0, 2480); g.lineTo(w, 2370); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      g.fillStyle = '#eef3f3'; g.font = '400 60px "Century Gothic", sans-serif'; g.fillText('THE 900', w / 2, 2760);
      for (let i = 0; i < 26; i++) { const y = Math.random() * h, gr = g.createLinearGradient(0, y, 0, y + 130); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, `rgba(${i % 2 ? '0,0,0' : '255,255,255'},0.07)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, y, w, 130); }
    });
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }), geo = new THREE.PlaneGeometry(1.56, 9.3, 6, 40), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 2.3 + p.getX(i)) * 0.012 + Math.cos(p.getX(i) * 3) * 0.02);
    geo.computeVertexNormals();
    const banner = new THREE.Mesh(geo, mat); banner.castShadow = banner.receiveShadow = true;
    banner.position.set(wx(440), floorBaseY(2) + 5.1, wz(133) - 0.07); banner.rotation.y = Math.PI;
    this.decor = new THREE.Group(); this.decor.add(banner); this.decor.userData = { allMats: [mat] }; this.scene.add(this.decor);
  }

  // ---------- interaction API ----------
  pick(raycaster, onlyFloor = null) {
    const targets = onlyFloor ? this.floors.get(onlyFloor).userData.units : this.unitMeshes.filter((m) => m.parent.visible);
    const hit = raycaster.intersectObjects(targets, false)[0];
    return hit ? hit.object : null;
  }

  highlightFloor(n, gsap) {
    if (this.hoveredFloor === n) return;
    this.hoveredFloor = n;
    this.floors.forEach((g, k) => {
      const on = k === n, { wall, glass } = g.userData.mats;
      gsap.to(wall, { emissiveIntensity: on ? 0.3 : 0, duration: 0.35 });
      gsap.to(glass, { emissiveIntensity: on ? 1.5 : 0, duration: 0.35 });
    });
  }

  floorCounts(n) {
    const units = this.floors.get(n).userData.units.filter((u) => u.userData.info);
    const prices = units.map((u) => u.userData.plan.price);
    return { now: units.filter((u) => u.userData.status === 'now').length, total: units.length,
      from: prices.length ? Math.min(...prices) : null };
  }

  fadeGroup(g, show, gsap, dy = 26) {
    const mats = g.userData.allMats || [];
    if (show) g.visible = true;
    mats.forEach((m) => { if (m.userData.op == null) m.userData.op = m.opacity; m.transparent = true; m.needsUpdate = true; });
    const base = g.userData.restY ?? (g.userData.restY = g.position.y);
    return new Promise((res) => {
      gsap.to(g.position, { y: show ? base : base + dy, duration: 1.1, ease: 'power3.inOut' });
      gsap.to(mats, { opacity: (i, m) => (show ? m.userData.op : 0), duration: show ? 0.9 : 0.7, delay: show ? 0.1 : 0.15,
        onComplete: () => {
          if (!show) g.visible = false;
          else mats.forEach((m) => { m.transparent = m.userData.op < 1; m.needsUpdate = true; });
          res();
        } });
    });
  }

  focusFloor(n, gsap) {
    this.focused = n;
    this.highlightFloor(null, gsap);
    const tasks = [], { mats, units } = this.floors.get(n).userData;
    this.floors.forEach((g, k) => { if (k > n) tasks.push(this.fadeGroup(g, false, gsap, 18 + (k - n) * 6)); });
    tasks.push(this.fadeGroup(this.roof, false, gsap, 30), this.fadeGroup(this.decor, false, gsap, 0));
    // colour the homes on the chosen floor by availability
    const tint = (m, c, delay) => gsap.to(m.color, { r: c.r, g: c.g, b: c.b, duration: 0.6, delay });
    tint(mats.cap, COLORS.leased, 0.5); tint(mats.corrTop, COLORS.corridor, 0.5);
    units.filter((u) => u.userData.info).forEach((u, i) => {
      tint(u.userData.topMat, COLORS[u.userData.status], 0.5 + i * 0.05);
      gsap.to(u.position, { y: u.userData.baseY + 0.25, duration: 0.6, delay: 0.6 + i * 0.05 });
    });
    return Promise.all(tasks);
  }

  unfocus(gsap) {
    const n = this.focused; if (n == null) return Promise.resolve();
    this.focused = null;
    const { mats, units } = this.floors.get(n).userData, c = COLORS.roof;
    [mats.cap, mats.corrTop, ...units.filter((u) => u.userData.info).map((u) => u.userData.topMat)].forEach((m) => gsap.to(m.color, { r: c.r, g: c.g, b: c.b, duration: 0.5 }));
    units.filter((u) => u.userData.info).forEach((u) => gsap.to(u.position, { y: u.userData.baseY, duration: 0.5 }));
    const tasks = [];
    this.floors.forEach((g, k) => { if (k > n) tasks.push(this.fadeGroup(g, true, gsap)); });
    tasks.push(this.fadeGroup(this.roof, true, gsap), this.fadeGroup(this.decor, true, gsap));
    return Promise.all(tasks);
  }

  hoverUnit(mesh, gsap) {
    if (this.hovered === mesh) return;
    const prev = this.hovered; this.hovered = mesh;
    if (prev) gsap.to(prev.position, { y: prev.userData.baseY + (prev.userData.status !== 'leased' ? 0.25 : 0), duration: 0.3 });
    if (mesh && mesh.userData.status !== 'leased') gsap.to(mesh.position, { y: mesh.userData.baseY + 0.9, duration: 0.3, ease: 'back.out(2)' });
  }

  floorCenter(n) { return new THREE.Vector3(1.2, floorBaseY(n) + FLOOR_H, -0.5); }
}
