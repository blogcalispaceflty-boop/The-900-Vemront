// ---------------------------------------------------------------------------
// THE 900 — shared modelling kit: geometry builder + procedural PBR textures
// ---------------------------------------------------------------------------
import * as THREE from './vendor/three.module.js';

export function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
const colCache = new Map();
export const col = (hex) => { if (!colCache.has(hex)) colCache.set(hex, new THREE.Color(hex)); return colCache.get(hex); };

// Collects many quads into one mesh, so a whole floor is only a few draw calls.
export class Geo {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; }
  get empty() { return !this.i.length; }
  // a,b,c,d counter-clockwise seen from the front
  quad(a, b, c, d, uv, color, normal) {
    const k = this.p.length / 3;
    let n = normal;
    if (!n) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    }
    const q = [a, b, c, d];
    for (let j = 0; j < 4; j++) {
      this.p.push(q[j][0], q[j][1], q[j][2]); this.n.push(n[0], n[1], n[2]);
      this.t.push(uv ? uv[j * 2] : 0, uv ? uv[j * 2 + 1] : 0); this.c.push(color.r, color.g, color.b);
    }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // axis-aligned box, UVs in world units × us. faces: string of x X y Y z Z to keep
  box(x1, y1, z1, x2, y2, z2, color, us = 1, faces = 'xXYzZy', topColor = color) {
    const f = (ch) => faces.includes(ch);
    const X1 = x1 * us, X2 = x2 * us, Y1 = y1 * us, Y2 = y2 * us, Z1 = z1 * us, Z2 = z2 * us;
    if (f('X')) this.quad([x2, y1, z2], [x2, y1, z1], [x2, y2, z1], [x2, y2, z2], [-Z2, Y1, -Z1, Y1, -Z1, Y2, -Z2, Y2], color);
    if (f('x')) this.quad([x1, y1, z1], [x1, y1, z2], [x1, y2, z2], [x1, y2, z1], [Z1, Y1, Z2, Y1, Z2, Y2, Z1, Y2], color);
    if (f('Z')) this.quad([x1, y1, z2], [x2, y1, z2], [x2, y2, z2], [x1, y2, z2], [X1, Y1, X2, Y1, X2, Y2, X1, Y2], color);
    if (f('z')) this.quad([x2, y1, z1], [x1, y1, z1], [x1, y2, z1], [x2, y2, z1], [-X2, Y1, -X1, Y1, -X1, Y2, -X2, Y2], color);
    if (f('Y')) this.quad([x1, y2, z2], [x2, y2, z2], [x2, y2, z1], [x1, y2, z1], [X1, Z2, X2, Z2, X2, Z1, X1, Z1], topColor);
    if (f('y')) this.quad([x1, y1, z1], [x2, y1, z1], [x2, y1, z2], [x1, y1, z2], [X1, Z1, X2, Z1, X2, Z2, X1, Z2], color);
  }
  cyl(x, y1, z, y2, r1, r2, color, seg = 8) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
      this.quad([x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1], [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1],
        [x + Math.cos(a) * r2, y2, z + Math.sin(a) * r2], [x + Math.cos(b) * r2, y2, z + Math.sin(b) * r2],
        [(i + 1) / seg * 2, y1, i / seg * 2, y1, i / seg * 2, y2, (i + 1) / seg * 2, y2], color);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
  mesh(mat, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; return m;
  }
}

// ---------- canvas textures ----------
const R = rng(4242);
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// soft, tileable cloud noise painted over whatever is there
function clouds(g, w, h, cells, alpha, dark = [60, 56, 50], light = [255, 255, 255]) {
  const c = document.createElement('canvas'); c.width = c.height = cells + 2;
  const x = c.getContext('2d'), d = x.createImageData(cells + 2, cells + 2);
  const v = Array.from({ length: cells * cells }, () => R());
  for (let j = 0; j < cells + 2; j++) for (let i = 0; i < cells + 2; i++) {
    const r = v[((j + cells - 1) % cells) * cells + ((i + cells - 1) % cells)], k = (j * (cells + 2) + i) * 4, s = r < 0.5 ? dark : light;
    d.data[k] = s[0]; d.data[k + 1] = s[1]; d.data[k + 2] = s[2]; d.data[k + 3] = Math.abs(r - 0.5) * 2 * 255;
  }
  x.putImageData(d, 0, 0);
  g.globalAlpha = alpha; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(c, 1, 1, cells, cells, 0, 0, w, h); g.globalAlpha = 1;
}
function speckle(g, w, h, amt) {
  const d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) { const n = (R() - 0.5) * amt; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  g.putImageData(d, 0, 0);
}

// white stucco: one repeat = 8 units wide × one storey high, with control joints and rain streaks
export const stuccoMap = () => canvasTex(2048, 512, (g, w, h) => {
  g.fillStyle = '#efeeeb'; g.fillRect(0, 0, w, h);
  clouds(g, w, h, 7, 0.05); clouds(g, w, h, 24, 0.045); clouds(g, w, h, 90, 0.04);
  for (let i = 0; i < 90; i++) {                                     // streaks run down from the slab joint
    const x = R() * w, l = h * (0.1 + R() * 0.5), ww = 3 + R() * 16;
    const gr = g.createLinearGradient(0, 0, 0, l);
    gr.addColorStop(0, `rgba(74,70,62,${0.03 + R() * 0.06})`); gr.addColorStop(1, 'rgba(74,70,62,0)');
    g.fillStyle = gr; g.fillRect(x, 0, ww, l);
  }
  g.fillStyle = 'rgba(70,68,64,0.5)'; g.fillRect(0, 0, w, 3);
  g.fillStyle = 'rgba(70,68,64,0.36)'; [0.11, 0.48, 0.83].forEach((u) => g.fillRect(u * w, 0, 3, h));
  speckle(g, w, h, 9);
});
export const asphaltMap = () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#68686a'; g.fillRect(0, 0, w, h);
  clouds(g, w, h, 5, 0.16); clouds(g, w, h, 22, 0.12); clouds(g, w, h, 120, 0.12);
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(40,40,42,${0.1 + R() * 0.16})`; g.fillRect(R() * w, R() * h, 40 + R() * 190, 30 + R() * 120); }
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {                                     // tar-sealed cracks
    g.strokeStyle = `rgba(28,28,30,${0.3 + R() * 0.3})`; g.lineWidth = 1 + R() * 2.5; g.beginPath();
    let x = R() * w, y = R() * h; g.moveTo(x, y); const a = R() * 6.28;
    for (let k = 0; k < 12; k++) { x += Math.cos(a) * 24 + (R() - 0.5) * 26; y += Math.sin(a) * 24 + (R() - 0.5) * 26; g.lineTo(x, y); }
    g.stroke();
  }
  speckle(g, w, h, 42);
});
export const concreteMap = (joints = 4) => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#b9b5ac'; g.fillRect(0, 0, w, h);
  clouds(g, w, h, 6, 0.14); clouds(g, w, h, 30, 0.1);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(50,46,42,${R() * 0.25})`; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 4, 0, 7); g.fill(); }
  const s = w / joints;
  for (let j = 0; j < joints; j++) for (let i = 0; i < joints; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,38,34' : '255,255,250'},${R() * 0.07})`; g.fillRect(i * s, j * s, s, s); }
  g.fillStyle = 'rgba(60,56,50,0.55)';
  for (let i = 0; i < joints; i++) { g.fillRect(i * s, 0, 2, h); g.fillRect(0, i * s, w, 2); }
  speckle(g, w, h, 18);
});
export const roofMap = () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#e3e1dc'; g.fillRect(0, 0, w, h);
  clouds(g, w, h, 5, 0.2, [96, 88, 76]); clouds(g, w, h, 16, 0.12, [90, 84, 74]); clouds(g, w, h, 70, 0.07);
  for (let i = 0; i < 12; i++) {                                     // dried puddle rings
    const x = R() * w, y = R() * h, r = 20 + R() * 70, gr = g.createRadialGradient(x, y, r * 0.5, x, y, r);
    gr.addColorStop(0, 'rgba(92,82,66,0.07)'); gr.addColorStop(0.9, 'rgba(92,82,66,0.16)'); gr.addColorStop(1, 'rgba(92,82,66,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * (0.5 + R() * 0.4), R() * 3, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(90,86,80,0.35)'; for (let i = 0; i < 6; i++) g.fillRect(0, i * h / 6, w, 2);
  speckle(g, w, h, 12);
});
export const groundMap = () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#8b877d'; g.fillRect(0, 0, w, h);
  clouds(g, w, h, 9, 0.3, [72, 80, 52], [176, 166, 148]); clouds(g, w, h, 40, 0.2, [60, 66, 46]); clouds(g, w, h, 130, 0.14); speckle(g, w, h, 26);
});

// what you see through the glass: 8 rooms (dark, blinds, curtains, green tint)
function room(g, x, y, w, h, k, glow) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  if (glow) { gr.addColorStop(0, '#ffe0ae'); gr.addColorStop(1, '#b67c40'); } else { const f = [0, 2, 5, 6].includes(k); gr.addColorStop(0, f ? '#33443f' : '#222a2b'); gr.addColorStop(0.5, f ? '#1d2725' : '#14191b'); gr.addColorStop(1, f ? '#52685d' : '#2b2f2d'); }
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  if (!glow) {
    g.fillStyle = 'rgba(160,150,130,0.10)'; g.fillRect(x + w * 0.12, y + h * 0.58, w * 0.5, h * 0.22);
    g.fillStyle = 'rgba(210,200,180,0.10)'; g.fillRect(x + w * 0.6, y + h * 0.2, w * 0.24, h * 0.28);
  }
  const a = glow ? 0.65 : 1;
  const blind = (to) => { for (let yy = y; yy < y + h * to; yy += 7) { g.fillStyle = `rgba(${glow ? '255,226,180' : '176,182,174'},${a})`; g.fillRect(x, yy, w, 5); g.fillStyle = `rgba(70,76,72,${a})`; g.fillRect(x, yy + 5, w, 2); } };
  const curtain = (x0, ww, rgb) => { for (let i = 0; i < ww; i += 2) { const s = 0.78 + 0.22 * Math.sin(i * 0.32 + k); g.fillStyle = `rgba(${rgb.map((v) => Math.round(v * s)).join()},${a})`; g.fillRect(x0 + i, y, 2, h); } };
  if (k === 1) blind(0.45); if (k === 2) blind(1); if (k === 4) blind(0.7);
  if (k === 3) curtain(x, w * 0.36, [190, 190, 180]);
  if (k === 5) { curtain(x, w * 0.24, [150, 158, 150]); curtain(x + w * 0.76, w * 0.24, [150, 158, 150]); }
  if (k === 6) curtain(x, w, [134, 156, 144]);
}
export const glassMap = (glow = false) => canvasTex(1024, 512, (g, w, h) => {
  for (let k = 0; k < 8; k++) room(g, (k % 4) * 256, Math.floor(k / 4) * 256, 256, 256, k, glow);
});

// neighbouring buildings: one repeat = 4 bays × 4 storeys, tinted by vertex colour
export const cityMap = (kind) => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w, h);
  clouds(g, w, h, 6, 0.1); clouds(g, w, h, 40, 0.07);
  const s = w / 4;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * s, y = j * s;
    g.fillStyle = 'rgba(70,66,60,0.25)'; g.fillRect(x, y, s, 3);
    if (kind === 'shop') {
      g.fillStyle = '#4c4f50'; g.fillRect(x + 14, y + 62, s - 28, s - 66);
      const gr = g.createLinearGradient(0, y + 60, 0, y + s); gr.addColorStop(0, '#7f8d94'); gr.addColorStop(1, '#2a3033');
      g.fillStyle = gr; g.fillRect(x + 20, y + 68, s / 2 - 26, s - 78); g.fillRect(x + s / 2 + 6, y + 68, s / 2 - 26, s - 78);
      continue;
    }
    const ww = [110, 76, 128, 92][(i + j * 3) % 4], wh = [112, 104, 120, 74][(i * 3 + j) % 4], wx = x + (s - ww) / 2 + (R() - 0.5) * 30, wy = y + 58;
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(wx - 3, wy - 7, ww + 8, 8);
    g.fillStyle = '#d9d8d4'; g.fillRect(wx - 5, wy - 2, ww + 10, wh + 8);
    const gr = g.createLinearGradient(0, wy, 0, wy + wh); const t = R();
    gr.addColorStop(0, t < 0.5 ? '#56666f' : '#33393c'); gr.addColorStop(1, t < 0.3 ? '#8d9188' : '#1d2224');
    g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    if (R() < 0.45) { g.fillStyle = 'rgba(214,210,198,0.75)'; g.fillRect(wx, wy, ww, wh * (0.3 + R() * 0.6)); }
    g.fillStyle = '#cfcfcb'; g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
    if (R() < 0.25) { g.fillStyle = '#b8b6b0'; g.fillRect(wx + 6, wy + wh - 34, 44, 34); g.fillStyle = '#77776f'; for (let q = 0; q < 6; q++) g.fillRect(wx + 9, wy + wh - 30 + q * 5, 38, 2); }
    g.fillStyle = 'rgba(70,64,56,0.10)'; g.fillRect(wx - 2, wy + wh + 6, ww + 4, 50);
  }
  speckle(g, w, h, 10);
});
export const tileMap = () => canvasTex(256, 256, (g, w, h) => {
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const l = 150 + R() * 90; g.fillStyle = `rgb(${l},${l * 0.97},${l * 0.94})`; g.fillRect(i * 16, j * 16, 16, 16);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(i * 16, j * 16 + 13, 16, 3); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(i * 16, j * 16, 3, 16);
  }
});

// foliage cut-outs
export const leafMap = () => { const t = canvasTex(512, 512, (g, w, h) => {
  for (let i = 0; i < 900; i++) {
    const a = R() * 6.283, r = Math.pow(R(), 0.6) * w * 0.46, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r, l = 112 + R() * 110;
    g.save(); g.translate(x, y); g.rotate(R() * 6.283); g.fillStyle = `rgb(${l * 0.78},${l},${l * 0.42})`;
    g.beginPath(); g.ellipse(0, 0, 7 + R() * 8, 3 + R() * 3.5, 0, 0, 7); g.fill(); g.restore();
  }
}); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
export const fanMap = () => { const t = canvasTex(256, 256, (g, w, h) => {
  g.strokeStyle = '#7f8050'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, h * 0.5); g.stroke();
  for (let i = 0; i < 34; i++) {                                     // palmate fan leaf
    const a = -Math.PI / 2 + (i / 33 - 0.5) * 4.3, l = w * (0.42 + R() * 0.07), v = 118 + R() * 84;
    g.save(); g.translate(w / 2, h * 0.5); g.rotate(a); g.fillStyle = `rgb(${v * 0.8},${v},${v * 0.48})`;
    g.beginPath(); g.moveTo(0, -3); g.lineTo(l * 0.7, -5); g.lineTo(l, 0); g.lineTo(l * 0.7, 5); g.lineTo(0, 3); g.fill(); g.restore();
  }
}); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
export const fanGrille = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#a3a49f'; g.fillRect(0, 0, w, h); g.fillStyle = '#191b1c'; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.fill();
  g.fillStyle = '#3b3f40'; for (let i = 0; i < 5; i++) { g.save(); g.translate(128, 128); g.rotate(i * 1.257); g.beginPath(); g.ellipse(54, 0, 46, 18, 0.35, 0, 7); g.fill(); g.restore(); }
  g.strokeStyle = '#8b8d89'; g.lineWidth = 2; for (let r = 14; r < 106; r += 11) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
});
