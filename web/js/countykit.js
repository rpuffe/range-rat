// The County's back yards (Pocket Muni): four mown lawns, the kerb, picket fences, mailboxes, the Gnome, the paddling pool,
// the yard signs and the drones. Pure geometry: views/county.js builds the yards as a lawn mesh and one standing mesh
// (the houses join it, views/countyhouses.js). Nothing here is an obstacle. Budgets are pinned in test/countykit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { poly, flat, TOY } from './toyparts.js';
import { sculpt } from './living/toykit.js';
import { HOUSE_LOOKS } from './county.js';

const { CREAM, RED, GOLD, STONE, DARK } = TOY;
const WHITE = 0xf7f5ee, BLUE = 0x2f6fc4, SKIN = 0xf0b78c, BOOT = 0x6b4426, WOOD = 0x8b6b45, SIGN_GREEN = 0x2d7a3a;

// A box with only the faces named: L -x, R +x, T +y, D -y, F +z, B -z. Centred.
export function crate(w, h, d, faces, color, o = {}) {
  const x = w / 2, y = h / 2, z = d / 2;
  const Q = {
    L: [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]], R: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]],
    T: [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], D: [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]],
    F: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], B: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]],
  };
  return { ...join([...faces].map(f => poly(color, ...Q[f]))), color, ...o };
}
// Several poly() parts as one geometry (each is unindexed: position and normal).
function join(parts) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) { g.setAttribute(k, new THREE.Float32BufferAttribute(parts.flatMap(p => [...p.g.attributes[k].array]), 3)); }
  return { g };
}

// ---- the lawns ---------------------------------------------------------------------------------------------------
// Side by side and never overlapping, so they cannot flicker: a pale uncut edge round each yard, and inside it mown
// stripes that turn a quarter from one yard to the next. [light, dark] a yard.
export const LAWN = Object.freeze({ Y: 0.02, EDGE: 0.9, STRIPE: 2.1 });
const CUTS = [[0x93cc58, 0x78b545], [0xa0cb4c, 0x84b638], [0x8ac863, 0x6fb04f], [0x9acd50, 0x7db440]], UNCUT = 0xb7d765;
export function lawnGeometry(Y, low = false) {
  const pos = [], col = [], c = new THREE.Color();
  const quad = (x0, x1, z0, z1, hex, tint = 1) => {   // x0 < x1, z0 < z1
    c.set(hex).multiplyScalar(tint);
    for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) { pos.push(x, LAWN.Y, z); col.push(c.r, c.g, c.b); }
  };
  const edges = [Y.zMax, ...Y.FENCES, Y.zMin], e = LAWN.EDGE, X0 = Y.xMin, X1 = Y.xMax, split = low ? 1 : 3;
  for (let i = 0; i < 4; i++) {
    const Z0 = edges[i + 1], Z1 = edges[i], x0 = X0 + e, x1 = X1 - e, z0 = Z0 + e, z1 = Z1 - e;
    quad(X0, X1, z1, Z1, UNCUT); quad(X0, X1, Z0, z0, UNCUT); quad(X0, x0, z0, z1, UNCUT); quad(x1, X1, z0, z1, UNCUT);
    const along = i % 2 === 0, a0 = along ? z0 : x0, a1 = along ? z1 : x1, b0 = along ? x0 : z0, b1 = along ? x1 : z1;
    const n = Math.round((a1 - a0) / LAWN.STRIPE), w = (a1 - a0) / n, l = (b1 - b0) / split;
    for (let k = 0; k < n; k++) for (let j = 0; j < split; j++) {
      const s = a0 + k * w, t = b0 + j * l, tint = 1 + 0.045 * Math.sin(k * 0.7 + j * 1.9 + i);
      if (along) quad(t, t + l, s, s + w, CUTS[i][k % 2], tint); else quad(s, s + w, t, t + l, CUTS[i][k % 2], tint);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.computeBoundingSphere();
  return g;
}

// ---- what stands on them ---------------------------------------------------------------------------------------
// The kerb: a rounded top, in pale and sandy lengths ("County Ordinance 1971: no vehicles on residential lawns").
function kerb(P, Y, low) {
  const n = low ? 12 : 20, l = (Y.zMax - Y.zMin) / n, W = 0.5, H = 0.245, side = [[0, 0], [0, 0.16], [0.09, H], [W - 0.09, H], [W, 0.16], [W, 0]];
  for (let i = 0; i < n; i++) {
    const z0 = Y.zMin + i * l, z1 = z0 + l;
    for (let k = 0; k < side.length - 1; k++) { const [x, y] = side[k], [x2, y2] = side[k + 1]; P.push(poly(i % 2 ? CREAM : STONE, [x + Y.xMin, y, z0], [x + Y.xMin, y, z1], [x2 + Y.xMin, y2, z1], [x2 + Y.xMin, y2, z0])); }
  }
}
// Pickets across x at z, with an open gate in the middle (a 4 m gap) between two red-capped posts.
export const GATE = 4;
function fence(P, Y, z, low) {
  const mid = (Y.xMin + Y.xMax) / 2, w = 0.13, t = 0.035, h = 0.86, tip = 1.02, step = low ? 1.02 : 0.86;
  for (const [a, b] of [[Y.xMin + 0.5, mid - GATE / 2], [mid + GATE / 2, Y.xMax]]) {
    const n = Math.floor((b - a - 0.5) / step), gap = (b - a) / (n + 1);
    for (let i = 1; i <= n; i++) {
      const x = a + i * gap;
      P.push(poly(WHITE, [-w + x, 0, z + t], [w + x, 0, z + t], [w + x, h, z + t], [x, tip, z + t], [x - w, h, z + t]));
      P.push(poly(WHITE, [w + x, 0, z - t], [x - w, 0, z - t], [x - w, h, z - t], [x, tip, z - t], [x + w, h, z - t]));
      if (!low) for (const s of [-1, 1]) P.push(crate(0, h, 2 * t, s < 0 ? 'L' : 'R', CREAM, { x: x + s * w, y: h / 2, z }));
    }
    for (const y of [0.34, 0.7]) P.push(crate(b - a, 0.1, 0.13, 'TFB', CREAM, { x: (a + b) / 2, y, z }));
    for (const x of [a, b]) P.push(crate(0.22, 1.12, 0.22, 'LRFB', WHITE, { x, y: 0.56, z }), { g: new THREE.ConeGeometry(0.21, 0.2, 4), color: RED, x, y: 1.21, z, ry: Math.PI / 4 });
  }
}

const place = (P, x, z, ry = 0) => ({ g: mergeParts(P), x, z, ry });

// A rounded mailbox whose door faces +z, in the colour of its house's front door.
function mailbox(color, low) {
  const r = 0.21, arch = (k, d) => {
    const s = new THREE.Shape(); s.moveTo(-r * k, 0); s.lineTo(r * k, 0); s.lineTo(r * k, r); s.absarc(0, r, r * k, 0, Math.PI, false); s.lineTo(-r * k, 0);
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: low ? 5 : 9 });
  };
  return [
    crate(0.15, 1.06, 0.15, 'LRFB', WOOD, { y: 0.53 }), crate(0.36, 0.07, 0.6, 'LRFBD', WOOD, { y: 1.05 }),
    { g: arch(1, 0.62), color, y: 1.08, z: -0.31 }, { g: arch(1.12, 0.07), color: CREAM, y: 1.075, z: 0.31 },
    crate(0.12, 0.05, 0.05, 'TDF', GOLD, { y: 1.36, z: 0.4 }),
    crate(0.04, 0.34, 0.05, 'RFB', WHITE, { x: 0.25, y: 1.4, z: 0.05 }), { w: 0.05, h: 0.15, d: 0.24, color: RED, x: 0.25, y: 1.56, z: 0.13 },
  ];
}

function gnome(low) {
  const s = sculpt(low);
  for (const k of [-1, 1]) s.ell(0.14, 1, 0.75, 1.35, BOOT, k * 0.14, 0.1, 0.07);
  s.ell(0.32, 1, 1.02, 0.95, BLUE, 0, 0.43, 0);
  s.cyl(0.325, 0.325, 0.08, DARK, 0, 0.38, 0, 0, 0, low ? 8 : 12).box(0.13, 0.11, 0.04, GOLD, 0, 0.38, 0.31);
  for (const k of [-1, 1]) s.ell(0.1, 0.9, 1.9, 0.9, BLUE, k * 0.33, 0.5, 0.06, -0.5, 0, k * 0.35).ell(0.08, 1, 1, 1, CREAM, k * 0.33, 0.33, 0.18);
  s.ell(0.19, 1, 0.95, 0.95, SKIN, 0, 0.83, 0.02);
  s.ell(0.2, 1, 1.25, 0.6, WHITE, 0, 0.68, 0.13);
  s.ell(0.055, 1, 1, 1, 0xe08a6a, 0, 0.84, 0.23);
  for (const k of [-1, 1]) s.box(0.035, 0.05, 0.02, DARK, k * 0.08, 0.89, 0.205);
  s.cyl(0.23, 0.25, 0.07, 0xb93d2a, 0, 0.96, 0, -0.08, 0, low ? 7 : 10).cyl(0.1, 0.22, 0.28, RED, 0, 1.11, -0.02, -0.12, 0, low ? 7 : 10).cone(0.1, 0.26, RED, 0.05, 1.34, -0.05, -0.2, -0.4, low ? 7 : 10);
  return s.P;
}

// The paddling pool, r out to its rim: a fat striped tube, water painted in rings side by side, and a duck.
export const POOL_ART = Object.freeze({ TUBE: 0.21, WATER: 0.25 });
function pool(r, low) {
  const P = [], T = POOL_ART.TUBE, n = 12, R = r - T, seg = low ? 16 : 24;
  for (let i = 0; i < n; i++) P.push({ g: new THREE.TorusGeometry(R, T, low ? 5 : 8, 2, Math.PI * 2 / n).rotateX(Math.PI / 2), color: i % 2 ? CREAM : RED, y: T, ry: i / n * Math.PI * 2 });
  const rings = [[0, 0.75, 0x7fdcec], [0.75, 0.83, 0xe6fbff], [0.83, 1.4, 0x58c6e2], [1.4, 1.48, 0xe6fbff], [1.48, R, 0x36a9d2]];
  for (const [a, b, color] of rings) P.push({ g: (a ? new THREE.RingGeometry(a, b, seg) : new THREE.CircleGeometry(b, seg)).rotateX(-Math.PI / 2), color, y: POOL_ART.WATER });
  const d = sculpt(low); d.ell(0.2, 1, 0.75, 1.3, GOLD, 0, 0.3, 0).ell(0.125, 1, 1, 1, GOLD, 0, 0.5, 0.15).cone(0.06, 0.13, 0xe8772e, 0, 0.49, 0.31, Math.PI / 2, 0, 4);
  P.push(place(d.P, -0.7, 0.55, -0.9));
  return P;
}

// Everything that stands in the yards, in the range's frame. The words on the signs are yardnums.js.
export function yardParts(Y, low = false) {
  const P = [], edges = [Y.zMax, ...Y.FENCES, Y.zMin];
  kerb(P, Y, low);
  for (const z of Y.FENCES) fence(P, Y, z, low);
  Y.MAILBOXES.forEach((m, i) => P.push(place(mailbox(HOUSE_LOOKS[i].door, low), m.x, m.z, -Math.PI / 2)));
  P.push(place(gnome(low), Y.GNOME.x, Y.GNOME.z, -0.6), place(pool(Y.POOL.r, low), Y.POOL.x, Y.POOL.z));
  for (let i = 0; i < 4; i++) {
    const x = Y.xMin + 1.2, z = (edges[i] + edges[i + 1]) / 2 + 8;
    P.push({ w: 1.1, h: 0.5, d: 0.06, color: SIGN_GREEN, x, y: 1.65, z }, { w: 1.24, h: 0.64, d: 0.036, color: CREAM, x, y: 1.65, z });
    P.push(crate(0.14, 1.34, 0.14, 'LRFB', WOOD, { x, y: 0.67, z }), { g: new THREE.OctahedronGeometry(0.1), color: GOLD, x, y: 2.04, z });
  }
  return P;
}

// ---- the drones ------------------------------------------------------------------------------------------------
// Front at +z. The body is one mesh, its four rotors another (one instance each at ROTORS), the basket scales as it fills.
export const DRONE = Object.freeze({ ROTORS: [[0.6, 0.6], [0.6, -0.6], [-0.6, 0.6], [-0.6, -0.6]], ROTOR_Y: 0.2, ROTOR_R: 0.36, BASKET_Y: -0.55 });
export function droneGeometry(low = false) {
  const s = sculpt(low), w = low ? 10 : 16, ORANGE = 0xf28a2e, half = [0, Math.PI * 2], glow = new THREE.Color(0.5, 2.2, 2.4);
  s.P.push({ g: new THREE.SphereGeometry(1, w, low ? 3 : 5, ...half, 0, Math.PI / 2).scale(0.42, 0.3, 0.46), color: CREAM });
  s.P.push({ g: new THREE.SphereGeometry(1, w, low ? 2 : 4, ...half, Math.PI / 2, Math.PI / 2).scale(0.42, 0.2, 0.46), color: ORANGE });
  s.ell(0.2, 1.3, 0.72, 0.5, DARK, 0, 0.07, 0.39);                                        // the visor, with a face lit on it
  for (const k of [-1, 1]) s.P.push(flat(0.07, 0.1, glow, { x: k * 0.1, y: 0.1, z: 0.515 }));
  s.P.push(flat(0.13, 0.028, glow, { y: 0.005, z: 0.515 }));
  s.cyl(0.015, 0.015, 0.16, DARK, 0, 0.35, -0.1, 0, 0, 4).ell(0.05, 1, 1, 1, new THREE.Color(1.8, 0.16, 0.12), 0, 0.45, -0.1);
  for (const [x, z] of DRONE.ROTORS) {
    s.P.push({ w: 0.56, h: 0.08, d: 0.11, color: ORANGE, x: x * 0.68, y: 0.04, z: z * 0.68, ry: -Math.atan2(z, x) });
    s.cyl(0.075, 0.1, 0.2, CREAM, x, 0.08, z, 0, 0, low ? 6 : 9);
  }
  for (const k of [-1, 1]) s.box(0.03, 0.4, 0.03, DARK, k * 0.24, -0.3, 0);
  return s.geo();
}
// One rotor about its own hub: two blades. The blur between them is the disc.
export function rotorGeometry(low = false) {
  const R = DRONE.ROTOR_R, P = [{ g: new THREE.CircleGeometry(R, low ? 10 : 16).rotateX(-Math.PI / 2), color: 0xdde6ea }];
  for (const k of [0, Math.PI]) P.push({ w: R, h: 0.012, d: 0.07, color: DARK, x: Math.cos(k) * R / 2, y: 0.014 });
  return mergeParts(P);
}
export function basketGeometry(low = false) {
  const n = low ? 8 : 12, r = y => 0.2 + (y + 0.15) / 0.3 * 0.08, P = [];
  for (const [y0, y1, color] of [[-0.15, -0.05, 0xd9a552], [-0.05, 0.05, 0xb98438], [0.05, 0.15, 0xd9a552]]) P.push({ g: new THREE.CylinderGeometry(r(y1), r(y0), y1 - y0, n, 1, true), color, y: (y0 + y1) / 2 });
  P.push({ g: new THREE.CylinderGeometry(0.3, 0.3, 0.04, n, 1, true), color: RED, y: 0.15 }, { g: new THREE.CircleGeometry(0.2, n).rotateX(Math.PI / 2), color: 0xb98438, y: -0.15 });
  return mergeParts(P);
}
