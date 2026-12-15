// Range Rat²: the way in, as seen from the range. A mouse hole in the Rat Cabin's floor slab, dressed like a tiny Pocket
// Muni shopfront, and the clues that lead to it: footprints from the hat stand, crumbs, a thimble, the mice's own
// ball-on-a-pole landmark. One merged vertex-coloured mesh and one small additive glow mesh; no texture, no per-frame work
// unless a Rat is close (views/ratsq.js flickers the glow then). Range frame, metres.
import * as THREE from 'three';
import { mergeParts } from '../boxmerge.js';
import { HOLE, PAL } from './layout.js';
import { TOYS, CABIN } from '../cabin.js';

const PAVE = 0.041;   // the plaza's top (views/cabin.js: a 0.04 slab)

export function buildEntrance(low = false) {
  const g = new THREE.Group(); g.name = 'ratsq-entrance';
  const X = HOLE.x, Z = HOLE.z, W = HOLE.W, H = HOLE.H, parts = [];
  const box = (w, h, d, color, x, y, z, rx = 0, ry = 0, rz = 0) => parts.push({ w, h, d, color, x, y, z, rx, ry, rz });
  const cyl = (r0, r1, h, color, x, y, z, rx = 0, rz = 0, n = 8) => parts.push({ g: new THREE.CylinderGeometry(r0, r1, h, n), color, x, y, z, rx, rz });

  // The hole: a dark arch on the slab's face, framed in lolly sticks.
  const yb = PAVE, straight = H - W / 2;
  box(W, straight, 0.008, 0x0f0a07, X, yb + straight / 2, Z + 0.004);
  parts.push({ g: new THREE.CylinderGeometry(W / 2, W / 2, 0.008, low ? 10 : 16, 1, false, -Math.PI / 2, Math.PI), color: 0x0f0a07, x: X, y: yb + straight, z: Z + 0.004, rx: Math.PI / 2 });
  for (const s of [-1, 1]) box(0.014, straight + 0.01, 0.014, PAL.wood, X + s * (W / 2 + 0.007), yb + straight / 2, Z + 0.008);
  const seg = low ? 5 : 7;
  for (let i = 0; i < seg; i++) { const a = Math.PI * (i + 0.5) / seg, r = W / 2 + 0.007; box(Math.PI * r / seg + 0.004, 0.014, 0.014, i % 2 ? PAL.wood : PAL.woodDark, X + Math.cos(a) * r, yb + straight + Math.sin(a) * r, Z + 0.008, 0, 0, a + Math.PI / 2); }
  // A red and white awning over it, like the clubhouse's.
  const aw = W + 0.1, n = 6;
  for (let i = 0; i < n; i++) box(aw / n, 0.006, 0.075, i % 2 ? PAL.white : PAL.red, X - aw / 2 + (i + 0.5) * aw / n, yb + H + 0.055, Z + 0.036, 0.5);
  for (let i = 0; i < n; i++) box(aw / n, 0.018, 0.004, i % 2 ? PAL.white : PAL.red, X - aw / 2 + (i + 0.5) * aw / n, yb + H + 0.03, Z + 0.07);
  // A postage-stamp doormat.
  box(0.13, 0.003, 0.085, PAL.cream, X, yb + 0.0015, Z + 0.075); box(0.11, 0.0035, 0.065, PAL.redDark, X, yb + 0.002, Z + 0.075);
  // Their landmark: a real golf ball on a striped straw.
  const px = X + 0.2, pz = Z + 0.1, ph = 0.2;
  for (let i = 0; i < 8; i++) cyl(0.0075, 0.0075, ph / 8, i % 2 ? PAL.white : PAL.red, px, yb + (i + 0.5) * ph / 8, pz);
  cyl(0.02, 0.026, 0.012, PAL.red, px, yb + 0.006, pz, 0, 0, 10);
  parts.push({ g: new THREE.SphereGeometry(0.0213, low ? 10 : 14, low ? 8 : 10), color: PAL.white, x: px, y: yb + ph + 0.017, z: pz });
  // A thimble bucket with two peas in it, and a toothpick flag.
  const tx = X - 0.17, tz = Z + 0.09;
  cyl(0.011, 0.014, 0.024, PAL.tin, tx, yb + 0.012, tz, 0, 0, 10);
  for (const [dx, dz] of [[-0.003, 0.002], [0.004, -0.002]]) parts.push({ g: new THREE.SphereGeometry(0.006, 6, 4), color: PAL.pea, x: tx + dx, y: yb + 0.026, z: tz + dz });
  cyl(0.0016, 0.0016, 0.085, PAL.wood, X - 0.27, yb + 0.042, Z + 0.16, 0.06, 0.05, 5);
  parts.push({ g: new THREE.ConeGeometry(0.014, 0.036, 3), color: PAL.yellow, x: X - 0.255, y: yb + 0.073, z: Z + 0.16, rz: -Math.PI / 2 });
  // Footprints: two by two, from the porch's north end (the hat stand) to the mat. Crumbs where someone stopped to eat.
  const from = { x: TOYS[CABIN.HATS].x + 0.75, z: Z + 0.42 }, steps = low ? 14 : 26;
  for (let i = 0; i < steps; i++) {
    const k = i / (steps - 1), x = from.x + (X - 0.02 - from.x) * k, z = from.z + (Z + 0.14 - from.z) * k * k + 0.05 * Math.sin(k * 9);
    for (const s of [-1, 1]) box(0.012, 0.0015, 0.02, 0x5a4a3a, x + (s > 0 ? 0.03 : 0), yb + 0.001, z + s * 0.017, 0, Math.PI / 2 + 0.25 * s);
  }
  for (const [k, dz] of [[0.3, 0.07], [0.33, 0.1], [0.62, -0.05], [0.9, 0.09], [0.96, 0.03]]) box(0.012, 0.009, 0.01, PAL.cheese, from.x + (X - from.x) * k, yb + 0.004, Z + 0.3 + dz, 0.4, k * 7, 0.3);

  const mesh = new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'ratsq-door'; g.add(mesh);
  // The light inside: a warm quad in the arch and its spill across the paving (one additive mesh, vertex colours, no
  // texture). From standing height the spill is what you notice first.
  const pos = [], col = [], idx = [], gw = W * 0.31, gy0 = yb + 0.01, gy1 = yb + H * 0.62, gz = Z + 0.0095;
  const v = (x, y, z, k) => { pos.push(x, y, z); col.push(1.0 * k, 0.66 * k, 0.26 * k); return pos.length / 3 - 1; };
  { const a0 = v(X - gw, gy0, gz, 1), a1 = v(X + gw, gy0, gz, 1), a2 = v(X + gw, gy1, gz, 0.55), a3 = v(X - gw, gy1, gz, 0.55); idx.push(a0, a1, a2, a0, a2, a3); }
  const fan = low ? 8 : 12, c0 = v(X, yb + 0.004, Z + 0.02, 0.26), R = 0.34;
  let prev = -1;
  for (let i = 0; i <= fan; i++) { const a = Math.PI * (0.12 + 0.76 * i / fan), k = v(X + Math.cos(a) * R * 0.8, yb + 0.004, Z + 0.02 + Math.sin(a) * R, 0); if (prev >= 0) idx.push(c0, k, prev); prev = k; }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gg.setIndex(idx);
  const glow = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.name = 'ratsq-glow'; glow.renderOrder = 2; g.add(glow);
  return { group: g, glow };
}
