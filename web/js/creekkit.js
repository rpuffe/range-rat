// Dimple Creek's dressing (Pocket Muni): rounded stones along both banks, a few clumps of reeds with cattails, a dirt
// bank with stones round the pond, and boards and kerbs on the foot plank. ONE vertex-coloured mesh, built once, nothing per frame. It is scenery only:
// nothing here is in the rules, and the stones sit on the banks, outside the water, so a drifting ball stays in view.
// The seed is fixed, so every client sees the same creek. Budgets are pinned in test/creekkit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { poly } from './toyparts.js';
import { MAP, creekPoint, creekLength, creekProject, inPondArea } from './map.js';

export const DRESS = Object.freeze({
  STONE_EVERY: 3.0, STONE_EVERY_LOW: 5.5,     // metres of bank per stone
  REED_EVERY: 9, REED_EVERY_LOW: 18,          // metres of creek per clump
  BANK_IN: 0.25, BANK_OUT: 0.95,              // how far outside the water's edge a stone sits
  CLEAR: 1.2,                                 // metres kept clear either side of a bridge's deck
  STONE_H: 0.2,                               // no stone is taller than this
  RIM: [[-0.16, 0.0], [0.06, 0.07], [0.5, 0.06], [1.0, 0.0]],   // the pond's bank: [metres outside the water's edge, height]
});

const STONES = [0xdccfb6, 0xc4b698, 0xa9a08c, 0xe6dcc6, 0x8f8a7c];
const REED = [0x4f9a3a, 0x6ab04a, 0x3f8a3a], HEAD = 0x7a4a2a, DIRT = [0x7c5c38, 0xa57f4e, 0xb8945c], DECK_HI = 0xb88a55, DECK_LO = 0x96703f, KERB = 0xfbf1dc, RED = 0xe04e37;

function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; }; }

// Is (x, z) on or beside a bridge? Stones and reeds keep off the decks and their ramps.
export function nearBridge(x, z, pad = DRESS.CLEAR) {
  for (const b of MAP.BRIDGES) {
    const dx = x - b.x, dz = z - b.z, c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0);
    const along = dx * c - dz * s, across = dx * s + dz * c;          // the bridge's own frame: x along the span
    if (Math.abs(along) < b.len / 2 + (b.cart ? 2.2 : 0.6) + pad && Math.abs(across) < b.w / 2 + pad) return true;
  }
  return false;
}

// The pond's bank stops where the creek runs in and out, and its stones keep off the bridges, the jetty and the east side,
// where divers come and go by the grotto.
const pondAt = (a, out) => ({ x: MAP.POND.x + Math.cos(a) * (MAP.POND.r + out), z: MAP.POND.z + Math.sin(a) * (MAP.POND.r + out) });
const mouth = (a, pad) => { const p = pondAt(a, 0); return creekProject(p.x, p.z).d < MAP.CREEK.HW + pad; };
export function shoreSpots(low = false) {
  const out = [], r = rng(907), n = low ? 9 : 16;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.2 + r() * 0.6) / n * Math.PI * 2, d = 0.55 + r() * 0.35, rad = 0.2 + r() * 0.2, yaw = r() * 6.28, { x, z } = pondAt(a, d);
    if (!mouth(a, 1.4) && !nearBridge(x, z) && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.5 && !(z > MAP.POND.z && Math.abs(x - MAP.POND.x) < 2)) out.push({ kind: 'shore', x, z, r: rad, yaw });
  }
  return out;
}
export function pondBank(low) {
  const n = low ? 32 : 48, P = [], R = DRESS.RIM, step = Math.PI * 2 / n, runs = [];
  for (let i = 0; i < n; i++) {   // a length that meets the creek is cut in quarters, so the bank ends at the water
    const parts = mouth(i * step, 0.1) || mouth((i + 1) * step, 0.1) ? 4 : 1, d = step / parts;
    for (let j = 0; j < parts; j++) if (!mouth(i * step + (j + 0.5) * d, 0.1)) runs.push([i * step + j * d, i * step + (j + 1) * d]);
  }
  for (const [a, b] of runs) {
    for (let k = 0; k < R.length - 1; k++) {
      const [[o0, y0], [o1, y1]] = [R[k], R[k + 1]], at = (t, o, y) => { const p = pondAt(t, o); return [p.x, y, p.z]; };
      P.push(poly(DIRT[k], at(a, o0, y0), at(b, o0, y0), at(b, o1, y1), at(a, o1, y1)));
    }
  }
  return P;
}

// Every stone and clump: [{ kind: 'stone' | 'reed', x, z, r, yaw }]. Pure, so the tests can read it.
export function dressingSpots(low = false) {
  const out = [], r = rng(5519), HW = MAP.CREEK.HW;
  const ok = (x, z) => !inPondArea(x, z, 1.6) && !nearBridge(x, z) && Math.abs(x) < 61 && Math.hypot(x - MAP.GRATE.x, z - MAP.GRATE.z) > MAP.GRATE.r + 2;
  for (const branch of ['in', 'out']) {
    const len = creekLength(branch), se = low ? DRESS.STONE_EVERY_LOW : DRESS.STONE_EVERY, re = low ? DRESS.REED_EVERY_LOW : DRESS.REED_EVERY;
    for (const side of [-1, 1]) {
      for (let s = 1 + r() * se; s < len - 1; s += se * (0.7 + r() * 0.6)) {
        const p = creekPoint(branch, s), off = side * (HW + DRESS.BANK_IN + r() * (DRESS.BANK_OUT - DRESS.BANK_IN));
        const x = p.x - p.dz * off, z = p.z + p.dx * off, rad = 0.16 + r() * 0.2, yaw = r() * 6.28;
        if (ok(x, z)) out.push({ kind: 'stone', x, z, r: rad, yaw });
      }
    }
    let side = 1;
    for (let s = 4 + r() * re; s < len - 3; s += re * (0.7 + r() * 0.6)) {
      const p = creekPoint(branch, s), off = (side = -side) * (HW + 0.55 + r() * 0.3);
      const x = p.x - p.dz * off, z = p.z + p.dx * off, yaw = r() * 6.28;
      if (ok(x, z)) out.push({ kind: 'reed', x, z, r: 0.9 + r() * 0.4, yaw });
    }
  }
  return out;
}

// The parts for one merged mesh, world frame.
export function dressingParts(low = false) {
  const P = pondBank(low), r = rng(811);
  for (const d of [...dressingSpots(low), ...shoreSpots(low)]) {
    if (d.kind !== 'reed') {
      const h = Math.min(DRESS.STONE_H / 2, d.r * 0.5);
      P.push({ g: new THREE.IcosahedronGeometry(1, 0).scale(d.r, h, d.r * (0.75 + r() * 0.4)), color: STONES[(r() * STONES.length) | 0], x: d.x, y: h * 0.7, z: d.z, ry: d.yaw });
    } else {
      const n = low ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const a = d.yaw + i * 2.1, o = 0.08 + r() * 0.14, h = d.r * (0.75 + r() * 0.45), lean = 0.08 + r() * 0.14;
        P.push({ g: new THREE.ConeGeometry(0.05, h, 3, 1, true), color: REED[i % REED.length], x: d.x + Math.sin(a) * o, y: h / 2, z: d.z + Math.cos(a) * o, rx: Math.cos(a) * lean, rz: -Math.sin(a) * lean });
      }
      P.push({ g: new THREE.CylinderGeometry(0.014, 0.014, d.r * 1.25, 3, 1, true), color: REED[2], x: d.x, y: d.r * 0.62, z: d.z });   // a cattail's stalk
      P.push({ g: new THREE.CylinderGeometry(0.05, 0.05, 0.24, 5), color: HEAD, x: d.x, y: d.r * 1.25, z: d.z });                    // and its head
    }
  }
  // The foot plank: boards across the walk and a cream kerb with red ends down each side.
  for (const b of MAP.BRIDGES) {
    if (b.id !== 'plank') continue;
    const c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0), n = 8, bl = b.len * 0.96 / n;
    const at = (lx, lz) => ({ x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c, ry: b.yaw ?? 0 });
    for (let i = 0; i < n; i++) P.push({ w: bl - 0.04, h: 0.03, d: b.w * 0.82, color: i % 2 ? DECK_LO : DECK_HI, y: 0.245, ...at(-b.len * 0.48 + bl * (i + 0.5), 0) });
    for (const sz of [-1, 1]) {
      P.push({ w: b.len * 0.9, h: 0.1, d: 0.1, color: KERB, y: 0.28, ...at(0, sz * (b.w / 2 - 0.05)) });
      for (const sx of [-1, 1]) P.push({ w: 0.3, h: 0.12, d: 0.12, color: RED, y: 0.28, ...at(sx * (b.len * 0.45 - 0.15), sz * (b.w / 2 - 0.05)) });
    }
  }
  return P;
}

export function buildCreekDressing(low = false) {
  const g = mergeParts(dressingParts(low)); g.computeBoundingBox(); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x241e14 }));
  m.name = 'creek-dressing';
  return m;
}
