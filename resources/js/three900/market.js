// ---------------------------------------------------------------------------
// El Super market, across James M Wood Blvd (from street-level + aerial photos):
// glass and steel market with open parking decks on the Vermont corner,
// white roof to the west, roof-top parking to the east.
// ---------------------------------------------------------------------------
import * as THREE from './vendor/three.module.js';
import { Geo, col, rng, stuccoMap, roofMap, asphaltMap, canvasTex } from './kit.js';

export const MARKET = { x1: -37, x2: 15.5, z1: -54, z2: -27, h: 13.2 };
const M = THREE.MeshStandardMaterial;

function sign(text, color, font, bg) {
  const t = canvasTex(1024, 256, (g, w, h) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 8, w - 50);
  });
  return new M({ map: t, transparent: !bg, alphaTest: bg ? 0 : 0.35, roughness: 0.5 });
}

export function buildMarket() {
  const G = new THREE.Group(), r = rng(77), cars = []; G.name = 'market';
  const wall = new Geo(), steel = new Geo(), glass = new Geo(), roof = new Geo(), deck = new Geo(), paint = new Geo();
  const { x1, x2, z1, z2 } = MARKET, xm = -12.5, C = { conc: col('#b9b9b7'), light: col('#d9d9d6'), steel: col('#363d45'), rail: col('#a3a9ad'), fin: col('#d5d8d9'), slab: col('#77787a'), dark: col('#33363a'), blue: col('#2b4fae'), mural: col('#c4c2bd') };
  // a street face: u runs along the wall, d is depth out from it
  const S = (g, u1, y1, u2, y2, d1, d2, c) => g.box(u1, y1, z2 + d1, u2, y2, z2 + d2, c, 0.125);
  const W = (g, u1, y1, u2, y2, d1, d2, c) => g.box(x1 - d2, y1, u1, x1 - d1, y2, u2, c, 0.125);
  const curtain = (f, a, b, y1, y2) => {                     // aluminium curtain wall: panes with slight tone shifts
    const n = Math.round((b - a) / 0.95), w = (b - a) / n;
    for (let i = 0; i < n; i++) for (const [p, q] of [[y1, y1 + (y2 - y1) * 0.68], [y1 + (y2 - y1) * 0.68, y2]]) f(glass, a + i * w, p, a + (i + 1) * w, q, -0.1, 0, new THREE.Color().setHSL(0.49, 0.2, 0.4 + r() * 0.16));
    for (let i = 0; i <= n; i++) f(steel, a + i * w - 0.025, y1, a + i * w + 0.025, y2, 0, 0.07, C.fin);
    for (const y of [y1, y1 + (y2 - y1) * 0.68, y2]) f(steel, a, y - 0.03, b, y + 0.03, 0, 0.07, C.fin);
  };
  const rail = (f, a, b, y) => { for (const k of [0.16, 0.34, 0.52, 0.7]) f(steel, a, y + k, b, y + k + 0.06, -0.06, 0, C.rail); for (let u = a; u <= b; u += 1.5) f(steel, u - 0.03, y, u + 0.03, y + 0.78, -0.08, 0.02, C.rail); };
  const Y = [0, 3.9, 6.3, 8.2, 10.1, 12.3, 13.2];            // market, offices, two parking decks, glass crown, parapet

  // ---- corner building ----
  wall.box(x1 + 5, 0, z1 + 4, xm, Y[5], z2 - 5, C.dark, 0.125);                                           // dim interior core
  for (const y of [Y[2], Y[3], Y[4]]) deck.box(x1 + 0.1, y - 0.22, z1, xm, y, z2 - 0.1, C.slab, 1 / 7);
  const bays = (f, a, b, entry) => {
    f(wall, a, 0, b, 2.9, -0.4, 0, C.mural); f(steel, a, 2.9, b, 3.05, -0.1, 0.12, C.steel);
    f(wall, a, 3.05, b, 3.8, -0.3, 0.02, entry ? C.blue : C.conc); f(steel, a, 3.8, b, 4.02, -0.2, 0.14, C.steel);
    curtain(f, a, b, 4.02, Y[2] - 0.22); f(steel, a, Y[2] - 0.24, b, Y[2], -0.2, 0.14, C.steel);
    for (const y of [Y[2], Y[3]]) { rail(f, a, b, y); f(steel, a, y + 1.64, b, y + 1.9, -0.2, 0.14, C.steel); }
    for (let u = a + 1.1; u < b - 0.4; u += 1.75) f(steel, u - 0.05, Y[2], u + 0.05, Y[4], 0.1, 0.22, C.fin);      // white fins
    curtain(f, a, b, Y[4], Y[5]); f(wall, a, Y[5], b, Y[6], -0.35, 0.03, C.conc);
  };
  const cols = (f, list) => list.forEach((u) => f(steel, u - 0.17, 0, u + 0.17, Y[5], -0.25, 0.2, C.steel));
  bays(S, x1, -17.5, true); cols(S, [x1 + 0.17, -27.2, -17.5]); bays(W, -46, z2, true); cols(W, [z2 - 0.17, -33.5, -40, -46]);
  S(wall, -17.3, 0, xm, Y[6], -0.5, 0.1, C.conc); W(wall, z1, 0, -46.2, Y[6], -0.5, 0.1, C.conc);          // concrete shear walls
  S(glass, -35.5, 0.15, -30, 2.5, 0, 0.05, col('#4d6a6c')); W(glass, -32.6, 0.15, -28, 2.6, 0, 0.05, col('#4d6a6c'));
  for (let u = -35.5; u <= -30; u += 1.1) S(steel, u - 0.03, 0.1, u + 0.03, 2.55, 0.03, 0.09, C.fin); for (let u = -32.6; u <= -28; u += 1.15) W(steel, u - 0.03, 0.1, u + 0.03, 2.65, 0.03, 0.09, C.fin);
  wall.box(x1, 0, z1, xm, Y[6], z1 + 0.4, C.conc, 0.125); wall.box(xm - 0.3, 8.8, z1, xm, Y[6], z2, C.conc, 0.125);
  roof.box(x1, Y[5] + 0.2, z1, xm, Y[5] + 0.3, z2, col('#f3f2ee'), 0.1, 'Y');
  for (let i = 0; i < 13; i++) { const x = x1 + 3 + r() * 18, z = z1 + 3 + r() * 20, s = 0.35 + r() * 0.4; steel.box(x - s, Y[5] + 0.3, z - s * 0.8, x + s, Y[5] + 0.9 + r() * 0.5, z + s * 0.8, col('#a9aba9')); }

  // ---- parking structure to the east ----
  const top = 8.9, E = (g, u1, y1, u2, y2, d1, d2, c) => g.box(x2 + d1, y1, u1, x2 + d2, y2, u2, c, 0.125);
  wall.box(xm, 0, z1 + 5, x2 - 5, top - 0.3, z2 - 6, C.dark, 0.125);
  S(wall, xm, 0, x2, 2.4, -0.4, 0, C.conc); E(wall, z1, 0, z2, 2.4, -0.4, 0, C.conc); wall.box(xm, 0, z1, x2, top, z1 + 0.35, C.conc, 0.125);
  for (const y of [3.1, 5.0, 6.9]) { deck.box(xm, y - 0.24, z1, x2, y, z2, C.slab, 1 / 7); rail(S, xm, x2, y); rail(E, z1, z2, y); }
  for (let u = xm + 0.3; u <= x2; u += 5.5) S(steel, u - 0.16, 0, u + 0.16, top, -0.3, 0.05, C.steel); for (let u = z1 + 0.3; u <= z2; u += 5.3) E(steel, u - 0.16, 0, u + 0.16, top, -0.3, 0.05, C.steel);
  deck.box(xm, top - 0.3, z1, x2, top, z2, col('#8f959c'), 1 / 7);
  S(wall, xm, top - 0.3, x2, top + 0.6, -0.22, 0.04, C.light); E(wall, z1, top - 0.3, z2, top + 0.6, -0.22, 0.04, C.light); wall.box(xm, top, z1, x2, top + 0.6, z1 + 0.22, C.light, 0.125);
  wall.box(4.6, 0, z2 - 6.5, 7.4, top + 2.4, z2 + 0.1, C.light, 0.125); wall.box(2.6, 0, z2 - 2, 4.6, top + 1.6, z2 + 0.08, C.light, 0.125);      // stair and lift tower
  // roof-top stalls, laid out from the aerial photo
  const stall = (x, z, alongZ, p) => {
    const a = alongZ; for (const s of [-0.8, 0.8]) a ? paint.box(x + s - 0.03, top, z - 1.5, x + s + 0.03, top + 0.02, z + 1.5, col('#e6e6e1'), 1, 'Y') : paint.box(x - 1.5, top, z + s - 0.03, x + 1.5, top + 0.02, z + s + 0.03, col('#e6e6e1'), 1, 'Y');
    if (r() < p) cars.push([x, z, (a ? Math.PI / 2 : 0) + (r() < 0.5 ? Math.PI : 0), top]);
  };
  for (let x = -8.6; x < 14.6; x += 1.65) { stall(x, -51.8, true, 0.9); if (x > -6.5 && x < 11.5) { stall(x, -43.6, true, 0.85); stall(x, -40.1, true, 0.75); } if (x < 1.8 || x > 8.6) stall(x, -29.3, true, 0.8); }
  for (let z = -47.5; z < -35; z += 1.65) stall(-10.6, z, false, 0.85);
  for (const [x, z] of [[2, -47.7], [9, -36.3], [-4, -35]]) cars.push([x, z, 0, top]);
  for (const y of [3.1, 5.0, 6.9]) for (let x = xm + 1.6; x < x2 - 1; x += 1.9) if (r() < 0.6 && !(x > 2 && x < 8)) cars.push([x, z2 - 2.1, Math.PI / 2, y]);
  for (const y of [Y[2], Y[3]]) { for (let x = x1 + 2; x < -18; x += 1.9) if (r() < 0.5) cars.push([x, z2 - 2.1, Math.PI / 2, y]); for (let z = -44; z < z2 - 4; z += 1.9) if (r() < 0.5) cars.push([x1 + 2.1, z, 0, y]); }

  const add = (g, m, o) => G.add(g.mesh(m, o));
  add(wall, new M({ map: stuccoMap(), vertexColors: true, roughness: 0.92 })); add(steel, new M({ vertexColors: true, roughness: 0.5, metalness: 0.35 }));
  add(glass, new M({ vertexColors: true, roughness: 0.07, metalness: 0.45, envMapIntensity: 1.25 }), { cast: false });
  add(roof, new M({ map: roofMap(), vertexColors: true, roughness: 0.95 })); add(deck, new M({ map: asphaltMap(), vertexColors: true, color: new THREE.Color(2.1, 2.15, 2.25), roughness: 0.95 })); add(paint, new M({ vertexColors: true, roughness: 0.8 }), { cast: false });
  // signs on both street faces
  const red = '#e2492c', F = 'italic 900 190px Montserrat, Arial, sans-serif', put = (mat, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; G.add(m); };
  const big = sign('El Super', red, F), small = sign('TORTILLERIA', red, '900 130px Montserrat, Arial, sans-serif'), W_ = -Math.PI / 2;
  put(big, 7.6, 1.9, -31.5, 13.3, z2 + 0.12, 0); put(big, 7.6, 1.9, x1 - 0.12, 13.3, -32, W_); put(big, 3.4, 0.85, -32.6, 3.42, z2 + 0.1, 0); put(big, 3.4, 0.85, x1 - 0.1, 3.42, -30.3, W_); put(small, 4.6, 1.1, x1 - 0.1, 3.42, -37, W_);
  return { group: G, cars };
}
