// The Stadium jumbotron's frame (Pocket Muni): feet, legs, the cabinet round the screen, a red header with a row of
// bulbs, a stepped crest with a gold diamond, pennants, speakers and floodlights, all ONE vertex-coloured mesh.
// venues.js adds the screen (a plane, which views/stadium.js draws on) and places the group at signs.js JUMBO.
// The frame's own frame: x across, y up, the screen faces -z (the field). Budgets are pinned in test/jumbokit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { JUMBO } from './signs.js';

export const JUMBO_ART = Object.freeze({
  LEG: JUMBO.LEG, D: JUMBO.D,           // the legs' x and the frame's depth: the repair shed is cleared by these (test/wayfinding)
  SCREEN_W: 10.4, SCREEN_H: 6, SCREEN_Y: 12.8, SCREEN_Z: -0.31,   // the screen plane (signs.js 'jumbo')
  TOP: 16,                              // the cabinet's top, where the header sits
  OPEN_Y: 9.2,                          // nothing but the two legs below this: the promotion reveal looks through here
});

const CREAM = 0xfbf1dc, RED = 0xe04e37, TEAL = 0x1d7f6b, TEAL_D = 0x16604f, GOLD = 0xf3b63a, STONE = 0xdccfb6, DARK = 0x2a2d33;

export function jumboGeometry() {
  const P = [], A = JUMBO_ART, D = A.D;
  const box = (w, h, d, color, x, y, z = 0, rx = 0, rz = 0) => P.push({ w, h, d, color, x, y, z, rx, rz });
  const y0 = A.SCREEN_Y - A.SCREEN_H / 2, y1 = A.SCREEN_Y + A.SCREEN_H / 2;   // 9.8 .. 15.8
  for (const s of [-1, 1]) {
    const x = s * A.LEG;
    box(0.9, 0.5, D, TEAL_D, x, 0.25); box(0.74, 0.14, D, STONE, x, 0.57);                 // the foot and its cap
    box(0.42, A.OPEN_Y - 0.64, 0.42, CREAM, x, (A.OPEN_Y + 0.64) / 2);                     // the leg
    for (const y of [2.6, 3.1, 6.4]) box(0.48, y === 3.1 ? 0.12 : 0.34, 0.48, y === 3.1 ? GOLD : RED, x, y);
    box(0.5, A.TOP - A.OPEN_Y, D, TEAL, x, (A.TOP + A.OPEN_Y) / 2);                        // the cabinet's side
    box(0.12, y1 - y0, 0.08, CREAM, s * (A.SCREEN_W / 2 + 0.03), A.SCREEN_Y, -D / 2 - 0.02);   // a cream edge to the screen
    // A bracket under the cabinet, and a speaker and a floodlight on the outside.
    box(0.14, 1.5, 0.3, TEAL_D, s * (A.LEG - 0.62), A.OPEN_Y - 0.42, 0, 0, s * 0.7);
    box(0.62, 0.9, 0.5, DARK, s * (A.LEG + 0.58), 13.6); box(0.5, 0.2, 0.56, CREAM, s * (A.LEG + 0.58), 14.15);
    box(0.36, 0.5, 0.06, GOLD, s * (A.LEG + 0.58), 13.6, -0.27);
    box(0.62, 0.7, 0.5, DARK, s * (A.LEG + 0.58), 11.5); box(0.36, 0.36, 0.06, GOLD, s * (A.LEG + 0.58), 11.5, -0.27);
    box(0.1, 0.9, 0.1, CREAM, s * (A.LEG + 0.2), A.TOP + 1.5);                             // the floodlight's stalk
    box(0.8, 0.44, 0.34, DARK, s * (A.LEG + 0.2), A.TOP + 2.0, -0.1, -0.5); box(0.66, 0.3, 0.05, 0xfff3c4, s * (A.LEG + 0.2), A.TOP + 1.92, -0.25, -0.5);
    // A pennant on the crest's shoulder.
    box(0.08, 1.5, 0.08, CREAM, s * 3.6, A.TOP + 2.0); box(0.9, 0.42, 0.05, s < 0 ? RED : GOLD, s * 3.6 + 0.48, A.TOP + 2.5);
  }
  // The cabinet: a cream sill, the back ribs (the screen is a plane in front of them), and the red header.
  box(2 * A.LEG + 0.7, 0.5, D, CREAM, 0, y0 - 0.34); box(2 * A.LEG + 0.2, 0.12, D + 0.1, GOLD, 0, y0 - 0.03);
  box(0.3, y1 - y0, 0.4, TEAL_D, 0, A.SCREEN_Y, 0.05);
  for (const y of [11.3, 14.3]) box(2 * A.LEG, 0.24, 0.3, TEAL_D, 0, y, 0.1);
  box(2 * A.LEG + 0.9, 1.0, D + 0.1, RED, 0, A.TOP + 0.4); box(2 * A.LEG + 1.1, 0.16, D + 0.2, CREAM, 0, A.TOP + 0.98);
  box(2 * A.LEG + 1.1, 0.12, D + 0.2, GOLD, 0, A.TOP - 0.1);
  for (let i = 0; i < 13; i++) box(0.24, 0.24, 0.1, i % 2 ? CREAM : GOLD, (i - 6) * 0.86, A.TOP + 0.4, -D / 2 - 0.08);   // the bulbs
  // The crest: two steps, a collar and a gold diamond.
  box(6.2, 0.5, D, CREAM, 0, A.TOP + 1.31); box(6.4, 0.1, D + 0.08, TEAL, 0, A.TOP + 1.6);
  box(3.4, 0.5, D, CREAM, 0, A.TOP + 1.9); for (const s of [-1, 1]) box(0.5, 0.5, D + 0.04, RED, s * 1.2, A.TOP + 1.9);
  P.push({ g: new THREE.CylinderGeometry(0.3, 0.42, 0.3, 8), color: GOLD, x: 0, y: A.TOP + 2.3, z: 0 });
  box(0.95, 0.95, 0.3, GOLD, 0, A.TOP + 3.1, 0, 0, Math.PI / 4); box(0.5, 0.5, 0.36, RED, 0, A.TOP + 3.1, 0, 0, Math.PI / 4);   // a gold diamond
  const g = mergeParts(P);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

// The frame and its screen, in a group at the origin. `screen` is the plane views/stadium.js looks for.
export function buildJumbo(mat) {
  const A = JUMBO_ART, group = new THREE.Group(); group.name = 'jumbotron';
  const frame = new THREE.Mesh(jumboGeometry(), mat); frame.name = 'jumbo_frame';
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(A.SCREEN_W, A.SCREEN_H), new THREE.MeshBasicMaterial({ color: 0x0a0c12 }));
  screen.position.set(0, A.SCREEN_Y, A.SCREEN_Z);
  group.add(frame, screen);
  return { group, frame, screen };
}
