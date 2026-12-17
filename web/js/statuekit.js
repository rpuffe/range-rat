// The Owner's statue (Pocket Muni): a bronze Range Rat in a hard hat on a stone plinth, holding Ball No. 1 up.
// ONE vertex-coloured indexed mesh, so the statue is one draw call (plus its name plate, views/owner.js).
// It faces +z; the plinth's front face is at z PLINTH.FACE, where the name plate hangs. Low is the Xbox Auto build.
// Budgets are pinned in test/statuekit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';

export const PLINTH = Object.freeze({ W: 1.3, FACE: 0.65, TOP: 1.3, PLATE_Y: 0.74 });
const BRONZE = 0xa86a2c, LIGHT = 0xd29a48, DARK_B = 0x74471f, STONE = 0xdccfb6, STONE_D = 0xc4b698, TEAL = 0x1d7f6b, GOLD = 0xf3b63a, BALL = 0xfff8ec;

export function statueGeometry(low = false) {
  const P = [], T = PLINTH.TOP, W = low ? 8 : 12, H = low ? 5 : 8;
  const box = (w, h, d, color, y) => P.push({ w, h, d, color, x: 0, y, z: 0 });
  const ball = (r, color, x, y, z, sx = 1, sy = 1, sz = 1, w = W, h = H) => P.push({ g: new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz), color, x, y, z });
  const cyl = (r0, r1, len, color, x, y, z, rx = 0, rz = 0, n = low ? 8 : 12) => P.push({ g: new THREE.CylinderGeometry(r0, r1, len, n), color, x, y, z, rx, rz });
  const limb = (r, len, color, x, y, z, rx, rz) => P.push({ g: new THREE.CapsuleGeometry(r, len, low ? 2 : 3, low ? 6 : 8), color, x, y, z, rx, rz });

  // The plinth: a wide step, a teal band, the block the plate hangs on, a gold line and a cap.
  box(1.7, 0.22, 1.7, STONE_D, 0.11); box(1.5, 0.16, 1.5, TEAL, 0.3);
  box(PLINTH.W, 0.72, PLINTH.W, STONE, 0.74); box(1.38, 0.07, 1.38, GOLD, 1.135); box(1.5, 0.13, 1.5, STONE, 1.235);

  // The Rat: a pear of a body, a big head, round ears, a hard hat, one arm up.
  for (const s of [-1, 1]) ball(0.14, DARK_B, s * 0.2, T + 0.07, 0.14, 1, 0.5, 1.7, low ? 6 : 8, low ? 4 : 5);      // feet
  ball(0.42, BRONZE, 0, T + 0.52, 0, 1, 1.15, 0.95);
  if (!low) ball(0.3, LIGHT, 0, T + 0.48, 0.24, 1, 1.1, 0.5, 8, 6);                                      // the belly
  cyl(0.405, 0.43, 0.1, DARK_B, 0, T + 0.3, 0);                                                                    // a tool belt
  ball(0.34, BRONZE, 0, T + 1.18, 0.08, 1, 0.96, 1.08);
  // A long snout, a nose, two teeth and whiskers: a rat, not a bear.
  P.push({ g: new THREE.ConeGeometry(0.16, 0.52, low ? 6 : 10), color: LIGHT, x: 0, y: T + 1.1, z: 0.58, rx: Math.PI / 2 });
  ball(0.065, DARK_B, 0, T + 1.1, 0.84, 1, 1, 1, 6, 4);
  P.push({ w: 0.1, h: 0.09, d: 0.03, color: BALL, x: 0, y: T + 0.97, z: 0.6 });
  for (const s of [-1, 1]) {
    ball(0.05, DARK_B, s * 0.15, T + 1.27, 0.4, 1, 1.2, 0.6, 6, 4);                                                // an eye
    cyl(0.25, 0.25, 0.06, BRONZE, s * 0.4, T + 1.56, -0.04, Math.PI / 2, s * -0.25, low ? 8 : 10);                 // an ear, standing up
    cyl(0.17, 0.17, 0.03, LIGHT, s * 0.4, T + 1.56, -0.005, Math.PI / 2, s * -0.25, low ? 8 : 10);
    if (!low) for (const k of [-1, 1]) P.push({ w: 0.36, h: 0.02, d: 0.02, color: DARK_B, x: s * 0.24, y: T + 1.1 + k * 0.04, z: 0.66, ry: s * 0.35, rz: s * k * 0.18 });
  }
  P.push({ g: new THREE.SphereGeometry(0.25, W, low ? 3 : 4, 0, Math.PI * 2, 0, Math.PI / 2), color: LIGHT, x: 0, y: T + 1.42, z: 0.1 });   // the hard hat
  cyl(0.3, 0.3, 0.04, LIGHT, 0, T + 1.43, 0.16);
  P.push({ w: 0.07, h: 0.05, d: 0.46, color: BRONZE, x: 0, y: T + 1.67, z: 0.1 });                                  // its ridge
  limb(0.09, 0.5, BRONZE, 0.46, T + 1.12, 0.05, 0, -0.35);                                                         // the arm, up
  ball(0.1, LIGHT, 0.57, T + 1.5, 0.05, 1, 1, 1, 6, 4);
  ball(0.2, BALL, 0.6, T + 1.76, 0.05);                                                                            // Ball No. 1
  limb(0.085, 0.36, BRONZE, -0.44, T + 0.58, 0.12, 0.3, 0.45);                                                     // a paw on the hip
  P.push({ g: new THREE.TorusGeometry(0.36, 0.05, low ? 4 : 5, low ? 8 : 12, Math.PI * 1.25), color: DARK_B, x: 0.1, y: T + 0.32, z: -0.36, ry: Math.PI / 2 });   // the tail
  const g = mergeParts(P);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
