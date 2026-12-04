// fb2-washables: the weird things' models, authored in code (no downloads), and the boots' shape.
// Each model is a list of primitives merged into ONE geometry with vertex colours; every item shares one material.
// Dirt is a per-vertex mask: setDirt(d) re-colours the vertices (CPU, only when the dirt changes while it is sprayed), so
// there is no shader, no per-frame cost and no extra material. Top faces get dirty first (the pigeons). Pure of the DOM.
import * as THREE from 'three';
import { WEIRD_BY_ID } from './washrules.js';

const B = (x, y, z, sx, sy, sz, c) => ['b', x, y, z, sx, sy, sz, c];            // a box
const C = (x, y, z, rt, rb, h, c) => ['c', x, y, z, rt, rb, h, c];              // a cylinder / cone, axis up
const S = (x, y, z, rx, ry, rz, c) => ['s', x, y, z, rx, ry, rz, c];            // an ellipsoid

const gnome = (x, z, hat) => [C(x, 0.28, z, 0.07, 0.2, 0.56, 0x3a6ab4), S(x, 0.66, z, 0.13, 0.13, 0.13, 0xf0c8a0), S(x, 0.55, z + 0.08, 0.1, 0.12, 0.06, 0xf4f4f4), C(x, 0.9, z, 0.0, 0.14, 0.34, hat)];
const keg = (x, y, z) => [C(x, y, z, 0.38, 0.38, 0.8, 0x9a6a3a), C(x, y + 0.22, z, 0.4, 0.4, 0.05, 0x555555), C(x, y - 0.22, z, 0.4, 0.4, 0.05, 0x555555)];
const wheel = (x, z, r = 0.28) => S(x, r, z, 0.12, r, r, 0x222222);

export const MODELS = {
  gary: [B(0, 0.35, 0, 1.2, 0.7, 1.2, 0xbdb7a8), C(0, 1.2, 0, 0.26, 0.34, 1.0, 0x8896a8), S(0, 1.9, 0, 0.24, 0.26, 0.24, 0x9aa6b4),
    C(0, 2.12, 0, 0.45, 0.45, 0.05, 0x1d4d2f), C(0, 2.25, 0, 0.25, 0.3, 0.22, 0x1d4d2f), B(0.38, 1.35, 0.22, 0.42, 0.5, 0.06, 0xe8e0c8)],
  gnomes: [...gnome(-1.0, 0, 0xd33a3a), ...gnome(-0.5, 0.25, 0x2f8a3a), ...gnome(0, 0, 0xd33a3a), ...gnome(0.5, 0.25, 0xe8a020), ...gnome(1.0, 0, 0xd33a3a)],
  dispenser: [B(0, 0.9, 0, 0.9, 1.8, 0.7, 0x2e6db4), B(0, 1.25, 0.36, 0.6, 0.5, 0.05, 0xe9e9e9), B(0, 0.45, 0.36, 0.5, 0.3, 0.05, 0x222222),
    S(0, 1.85, 0, 0.45, 0.12, 0.35, 0xd0d0d0), B(0.55, 0.9, 0, 0.2, 0.2, 0.2, 0xe8b04a)],
  mosscart: [B(0, 0.55, 0, 1.1, 0.3, 2.2, 0xe9e4d0), B(0, 1.55, -0.2, 1.0, 0.1, 1.3, 0xe9e4d0), B(0, 0.85, 0.55, 0.8, 0.22, 0.35, 0x3a5a8a),
    C(-0.5, 1.05, -0.7, 0.04, 0.04, 1.0, 0x888888), C(0.5, 1.05, -0.7, 0.04, 0.04, 1.0, 0x888888), C(-0.5, 1.05, 0.4, 0.04, 0.04, 1.0, 0x888888), C(0.5, 1.05, 0.4, 0.04, 0.04, 1.0, 0x888888),
    wheel(-0.62, 0.7), wheel(0.62, 0.7), wheel(-0.62, -0.7), wheel(0.62, -0.7), B(0, 0.85, -0.85, 0.7, 0.4, 0.4, 0xbbbbbb)],
  vending: [B(0, 1, 0, 1.1, 2, 0.8, 0xc43a3a), B(-0.1, 1.35, 0.41, 0.75, 1.1, 0.04, 0xcfe8f0), B(0.42, 1.2, 0.41, 0.16, 0.7, 0.04, 0x444444), B(0, 0.25, 0.41, 0.7, 0.2, 0.04, 0x111111), B(0, 2.05, 0.2, 0.9, 0.12, 0.3, 0xf2c230)],
  crest: [C(-1.0, 1.0, 0, 0.07, 0.07, 2.0, 0x6b5a3a), C(1.0, 1.0, 0, 0.07, 0.07, 2.0, 0x6b5a3a), B(0, 1.7, 0, 2.3, 1.2, 0.12, 0x1d4d2f),
    B(0, 1.65, 0.07, 0.7, 0.85, 0.05, 0xe8b04a), S(0, 2.1, 0.07, 0.28, 0.14, 0.04, 0xf1c40f)],
  bigball: [C(0, 0.3, 0, 0.9, 1.0, 0.6, 0xaaaaaa), S(0, 1.85, 0, 1.25, 1.25, 1.25, 0xf5f5f0), S(0.4, 2.3, 0.95, 0.18, 0.18, 0.06, 0xd8d8d0),
    S(-0.5, 1.9, 1.0, 0.18, 0.18, 0.06, 0xd8d8d0), S(0.1, 1.4, 1.15, 0.18, 0.18, 0.06, 0xd8d8d0), S(0.7, 1.7, 0.85, 0.18, 0.18, 0.06, 0xd8d8d0)],
  kegs: [...keg(-0.85, 0.4, 0), ...keg(0, 0.4, 0), ...keg(0.85, 0.4, 0), ...keg(-0.42, 1.2, 0), ...keg(0.42, 1.2, 0), ...keg(0, 2.0, 0)],
  scoreboard: [C(-1.3, 1.2, 0, 0.08, 0.08, 2.4, 0x666666), C(1.3, 1.2, 0, 0.08, 0.08, 2.4, 0x666666), B(0, 2.7, 0, 3.4, 1.5, 0.2, 0x15151c),
    B(0, 2.7, 0.11, 3.0, 1.1, 0.03, 0x2a8a3a), B(-0.8, 2.7, 0.13, 0.55, 0.6, 0.02, 0xffd23f), B(0.8, 2.7, 0.13, 0.55, 0.6, 0.02, 0xffd23f), B(0, 2.7, 0.13, 0.15, 0.1, 0.02, 0xffffff)],
  finger: [C(0, 0.45, 0, 0.5, 0.6, 0.9, 0xff8a00), C(0, 1.9, 0, 0.12, 0.2, 1.7, 0xff8a00), S(-0.28, 1.0, 0.12, 0.12, 0.18, 0.12, 0xff8a00), S(0.28, 1.0, 0.12, 0.12, 0.18, 0.12, 0xff8a00),
    S(0, 0.55, 0.38, 0.28, 0.2, 0.08, 0xffffff)],
  trophy: [B(0, 0.2, 0, 1.0, 0.4, 1.0, 0x5a3a1a), C(0, 0.85, 0, 0.1, 0.18, 0.9, 0xd4af37), C(0, 1.75, 0, 0.55, 0.22, 0.8, 0xd4af37), S(-0.62, 1.8, 0, 0.14, 0.26, 0.05, 0xd4af37), S(0.62, 1.8, 0, 0.14, 0.26, 0.05, 0xd4af37)],
  scarecrow: [C(0, 1.0, 0, 0.06, 0.06, 2.0, 0x7a5a3a), B(0, 1.55, 0, 1.7, 0.1, 0.1, 0x7a5a3a), B(0, 1.3, 0, 0.5, 0.75, 0.3, 0x4a6aa0), S(0, 2.0, 0, 0.25, 0.28, 0.25, 0xe8c07a),
    C(0, 2.34, 0, 0.18, 0.18, 0.28, 0x333333), C(0, 2.2, 0, 0.42, 0.42, 0.04, 0x333333), B(0, 1.45, 0.16, 0.1, 0.42, 0.03, 0xc43a3a)],
  hydrant: [C(0, 0.5, 0, 0.25, 0.3, 1.0, 0xe4b422), S(0, 1.05, 0, 0.3, 0.2, 0.3, 0xe4b422), S(-0.32, 0.72, 0, 0.12, 0.1, 0.1, 0xe4b422), S(0.32, 0.72, 0, 0.12, 0.1, 0.1, 0xe4b422), S(0, 0.7, 0.3, 0.12, 0.1, 0.12, 0xe4b422)],
  seal: [C(-0.9, 0.8, 0, 0.07, 0.07, 1.6, 0x6b5a3a), C(0.9, 0.8, 0, 0.07, 0.07, 1.6, 0x6b5a3a), S(0, 1.6, 0, 1.0, 1.0, 0.08, 0x3a5a8a), S(0, 1.6, 0.06, 0.72, 0.72, 0.04, 0xe8d08a), B(0, 1.6, 0.1, 0.5, 0.12, 0.03, 0x3a5a8a)],
  dish: [C(0, 0.9, 0, 0.1, 0.14, 1.8, 0x9aa0a8), S(0, 2.3, 0.2, 1.4, 1.4, 0.3, 0xe0e4ea), C(0, 2.3, 0.9, 0.03, 0.03, 1.0, 0x888888), S(0, 2.3, 1.4, 0.1, 0.1, 0.1, 0xd33a3a)],
  rover: [B(0, 0.7, 0, 1.6, 0.4, 1.0, 0xd8d8d0), wheel(-0.85, 0.5, 0.3), wheel(0.85, 0.5, 0.3), wheel(-0.85, -0.5, 0.3), wheel(0.85, -0.5, 0.3),
    C(0.5, 1.4, 0, 0.04, 0.04, 1.0, 0x888888), B(-0.2, 1.0, 0, 1.2, 0.05, 0.8, 0x203a7a), S(0.5, 1.95, 0, 0.1, 0.1, 0.1, 0xff4040)],
  rock: [S(0, 0.9, 0, 1.3, 0.9, 1.1, 0x57e0c0), S(0.75, 0.5, 0.4, 0.6, 0.5, 0.5, 0x4ac8a8), S(-0.65, 0.4, 0.5, 0.5, 0.4, 0.4, 0x4ac8a8)],
  owner: [B(0, 0.4, 0, 1.2, 0.8, 1.2, 0x6a5a3a), C(0, 1.35, 0, 0.3, 0.38, 1.1, 0xd4af37), S(0, 2.05, 0, 0.26, 0.28, 0.26, 0xd4af37),
    C(0, 2.4, 0, 0.22, 0.22, 0.4, 0xd4af37), C(0, 2.2, 0, 0.42, 0.42, 0.04, 0xd4af37), B(0.4, 1.4, 0.2, 0.3, 0.2, 0.2, 0x2a7a3a)],
  billboard: [C(-1.5, 1.5, 0, 0.1, 0.1, 3.0, 0x666666), C(1.5, 1.5, 0, 0.1, 0.1, 3.0, 0x666666), B(0, 3.2, 0, 4.2, 1.8, 0.2, 0xf4f4f0), B(0, 3.2, 0.11, 3.8, 1.2, 0.03, 0xc43a3a), B(0, 3.2, 0.13, 1.6, 0.3, 0.02, 0xffffff)],
  piggy: [S(0, 1.0, 0, 1.1, 0.8, 0.7, 0xf4a6c0), S(0, 1.0, 0.7, 0.28, 0.22, 0.25, 0xf08aa8), S(-0.4, 1.7, 0.2, 0.12, 0.18, 0.08, 0xf08aa8), S(0.4, 1.7, 0.2, 0.12, 0.18, 0.08, 0xf08aa8),
    C(-0.55, 0.28, -0.3, 0.14, 0.16, 0.56, 0xf4a6c0), C(0.55, 0.28, -0.3, 0.14, 0.16, 0.56, 0xf4a6c0), C(-0.55, 0.28, 0.3, 0.14, 0.16, 0.56, 0xf4a6c0), C(0.55, 0.28, 0.3, 0.14, 0.16, 0.56, 0xf4a6c0), B(0, 1.8, 0, 0.45, 0.04, 0.08, 0x333333)],
};

const _col = new THREE.Color();
// The primitive's geometry, segmented enough that vertex colours can make patches (fewer on Low).
function primGeo(p, low) {
  const seg = n => Math.max(1, Math.min(low ? 2 : 4, Math.ceil(n / 0.5)));
  if (p[0] === 'b') return new THREE.BoxGeometry(p[4], p[5], p[6], seg(p[4]), seg(p[5]), seg(p[6]));
  if (p[0] === 'c') return new THREE.CylinderGeometry(p[4], p[5], p[6], low ? 8 : 12, seg(p[6]));
  return new THREE.SphereGeometry(1, low ? 8 : 12, low ? 6 : 9).scale(p[4], p[5], p[6]);
}
// Merge primitives into one non-indexed geometry with a 'color' attribute (the live colours), and keep the clean colour.
function mergeParts(parts, low) {
  const pos = [], nor = [], col = [];
  for (const p of parts) {
    let g = primGeo(p, low); g = g.index ? g.toNonIndexed() : g;
    g.translate(p[1], p[2], p[3]);
    _col.set(p[7]);
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(_col.r, _col.g, _col.b);
    }
    g.dispose();
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col) };
}
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// The dirt mask of a vertex, 0..1: it washes off from the high mask to the low (the dirt line moves down the thing).
// Smooth blobs plus a grain; up-facing surfaces are dirtier (low mask = last to wash).
export function maskAt(x, y, z, ny) {
  const blob = 0.5 + 0.5 * Math.sin(x * 4.1 + y * 2.3) * Math.cos(z * 3.7 - y * 1.9);
  const grain = hash(Math.round(x * 6), Math.round(y * 6), Math.round(z * 6));
  return Math.max(0, Math.min(1, 0.55 * blob + 0.45 * grain + 0.25 * (1 - Math.max(0, ny)) - 0.1));
}
// How much of a vertex shows dirt at the item's dirt level (0..1): 1 = fully grimed. The shader-free mirror of the mask.
export const grimeWeight = (mask, dirt) => (dirt <= 0 ? 0 : smooth(0, 1, (dirt * 1.3 - mask) * 4));

// An item's model: { geo, height, setDirt(d) }. `geo` is non-indexed with the live 'color' attribute.
export function buildItem(id, { low = false } = {}) {
  const item = WEIRD_BY_ID[id], parts = MODELS[id];
  if (!item || !parts) return null;
  const { pos, nor, col } = mergeParts(parts, low);
  const n = pos.length / 3, clean = col.slice(), grime = new Float32Array(n * 3), mask = new Float32Array(n);
  const g = _col.set(item.grime);
  let top = 0;
  for (let i = 0; i < n; i++) {
    const m = maskAt(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 3 + 1]);
    mask[i] = m; top = Math.max(top, pos[i * 3 + 1]);
    const v = 0.78 + 0.4 * hash(i % 97, pos[i * 3 + 1] * 3, 5);   // the grime's own variation
    grime[i * 3] = Math.min(1, g.r * v); grime[i * 3 + 1] = Math.min(1, g.g * v); grime[i * 3 + 2] = Math.min(1, g.b * v);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const live = new THREE.BufferAttribute(new Float32Array(n * 3), 3); geo.setAttribute('color', live);
  geo.computeBoundingSphere();
  let shown = -1;
  const setDirt = d => {
    d = Math.max(0, Math.min(1, d));
    if (Math.abs(d - shown) < 0.005 && shown !== -1) return;
    shown = d;
    const a = live.array;
    for (let i = 0; i < n; i++) {
      const w = grimeWeight(mask[i], d), k = i * 3;
      a[k] = clean[k] + (grime[k] - clean[k]) * w; a[k + 1] = clean[k + 1] + (grime[k + 1] - clean[k + 1]) * w; a[k + 2] = clean[k + 2] + (grime[k + 2] - clean[k + 2]) * w;
    }
    live.needsUpdate = true;
  };
  setDirt(1);
  return { geo, height: top, setDirt, verts: n };
}

// ---- the boots -----------------------------------------------------------------------------------------------------
// One boot, sole at y 0, toes toward +z, in metres: a wellington (a foot and a shaft), vertex-coloured white (the uppers,
// tinted by the material's colour) and dark (the sole). One shared geometry for every Rat and the first-person boots.
let _boot = null;
export function bootGeo() {
  if (_boot) return _boot;
  const parts = [['s', 0, 0.06, 0.04, 0.062, 0.062, 0.15, 0xffffff], ['c', 0, 0.2, -0.03, 0.058, 0.064, 0.22, 0xffffff], ['b', 0, 0.012, 0.045, 0.12, 0.024, 0.3, 0x222222]];
  const { pos, nor, col } = mergeParts(parts, true);
  _boot = new THREE.BufferGeometry();
  _boot.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  _boot.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  _boot.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return _boot;
}
