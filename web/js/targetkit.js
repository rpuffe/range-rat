// The downrange targets (Pocket Muni): a bold bullseye painted on each target green, a dashed ring round it, a
// striped flagpole, and the 100/150/200 yardage boards on the left net. Paint only: nothing here is an obstacle,
// and the flags stay where map.js MAP.FLAGS puts them.
//   - the three bullseyes are ONE vertex-coloured mesh. Its rings sit side by side at one height and never overlap,
//     so they cannot flicker against each other; the mesh sits just above the mown greens (scenery.js);
//   - the three dashed rings are ONE opaque mesh (they were two see-through ones);
//   - the yardage boards' posts and frames are ONE mesh; each board face is a plane with a small canvas.
// Budgets are pinned in test/targetkit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { MAP } from './map.js';

export const TARGET = Object.freeze({
  R: [6, 7, 7],                       // each green's radius, in MAP.FLAGS order (scenery.js mows the same circles)
  FRINGE: 1.22,                       // the mown fringe ends at R x this; the white collar starts there
  COLLAR: 0.55,                       // the collar's width, metres
  BANDS: [0.3, 0.66, 1],              // centre | white | colour, as fractions of R
  DASH_R: 1.9, DASH_W: 0.45, DASHES: 20,
  Y: 0.03, DASH_Y: 0.024,             // above the greens (0.02) and the fairway
  POLE_H: 6, POLE_R: 0.09, STRIPES: 8,
  COL: { red: 0xe04e37, yellow: 0xf3b63a, blue: 0x3d7fd6 },
  WHITE: 0xfbf1dc,
});

const flat = g => g.rotateX(-Math.PI / 2);
const paint = extra => new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2319, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, ...extra });

// The bullseyes, in world x and z at y 0. low: fewer segments (Xbox Auto).
export function bullseyeGeometry(low = false, flags = MAP.FLAGS) {
  const P = [], T = TARGET, seg = low ? 24 : 40;
  flags.forEach((f, i) => {
    const r = T.R[i] ?? 6, c = T.COL[f.id] ?? T.COL.red, [a, b, d] = T.BANDS;
    const ring = (r0, r1, color) => P.push({ g: flat(r0 > 0 ? new THREE.RingGeometry(r0, r1, seg) : new THREE.CircleGeometry(r1, seg)), color, x: f.x, y: 0, z: f.z });
    ring(0, r * a, c); ring(r * a, r * b, T.WHITE); ring(r * b, r * d, c);
    ring(r * T.FRINGE, r * T.FRINGE + T.COLLAR, T.WHITE);
  });
  const g = mergeParts(P); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
export function buildBullseyes(low = false) {
  const m = new THREE.Mesh(bullseyeGeometry(low), paint()); m.position.y = TARGET.Y; m.name = 'target-bullseyes';
  return m;
}

// The dashed rings round the greens.
export function dashGeometry(flags = MAP.FLAGS) {
  const P = [], T = TARGET, step = Math.PI * 2 / T.DASHES;
  flags.forEach((f, i) => {
    const r = (T.R[i] ?? 6) * T.DASH_R;
    for (let k = 0; k < T.DASHES; k++) P.push({ g: flat(new THREE.RingGeometry(r, r + T.DASH_W, 3, 1, k * step, step * 0.55)), color: T.WHITE, x: f.x, y: 0, z: f.z });
  });
  const g = mergeParts(P); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
export function buildDashes() {
  const m = new THREE.Mesh(dashGeometry(), paint()); m.position.y = TARGET.DASH_Y; m.name = 'target-dashes';
  return m;
}

// A flagpole's parts for a merged mesh: stripes in the flag's colour and white, a collar at the grass, a gold ball.
// -> [{ g, color, x, y, z }], world frame.
export function poleParts(f, low = false) {
  const T = TARGET, c = T.COL[f.id] ?? T.COL.red, h = T.POLE_H / T.STRIPES, n = low ? 5 : 7, P = [];
  for (let i = 0; i < T.STRIPES; i++) P.push({ g: new THREE.CylinderGeometry(T.POLE_R, T.POLE_R, h, n, 1, true), color: i % 2 ? T.WHITE : c, x: f.x, y: (i + 0.5) * h, z: f.z });
  P.push({ g: new THREE.CylinderGeometry(0.2, 0.26, 0.16, n), color: T.WHITE, x: f.x, y: 0.08, z: f.z });
  P.push({ g: new THREE.SphereGeometry(0.17, n, 4), color: 0xf3b63a, x: f.x, y: T.POLE_H + 0.12, z: f.z });
  return P;
}
// The pennant: a triangle from the pole's top, in the pole's own frame (terrain.js swings it about y).
export function pennantGeometry() {
  const T = TARGET, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, T.POLE_H - 0.05, 0, 0, T.POLE_H - 1.55, 0, 2.7, T.POLE_H - 0.8, 0], 3));
  g.computeVertexNormals();
  return g;
}

// ---- the yardage boards -------------------------------------------------------------------------------------------
export const YARD_BOARD = Object.freeze({ W: 6, H: 3, POST: 4.1 });

// The posts and frame of one board, about its centre: x along the board, z out of its face.
export function boardFrameParts() {
  const B = YARD_BOARD, P = [], box = (w, h, d, color, x, y, z = 0) => P.push({ w, h, d, color, x, y, z });
  for (const s of [-1, 1]) {
    const x = s * (B.W / 2 - 0.5), y0 = -2.3;                                         // the grass is 2.3 below the centre (signs.js)
    for (let i = 0; i < 4; i++) box(0.22, B.POST / 4, 0.22, i % 2 ? 0xfbf1dc : 0xe04e37, x, y0 + (i + 0.5) * B.POST / 4, -0.16);
    box(0.34, 0.2, 0.3, 0x16604f, x, y0 + 0.1, -0.16); box(0.3, 0.3, 0.3, 0xf3b63a, x, y0 + B.POST + 0.15, -0.16);
  }
  box(B.W + 0.3, B.H + 0.3, 0.1, 0x16604f, 0, 0, -0.06);                              // the backing: a teal edge all round
  box(B.W + 0.5, 0.2, 0.3, 0xfbf1dc, 0, B.H / 2 + 0.25, -0.16);                       // a cap
  return P;
}
// Paint one board's face on a 2D context: the number, big, and YARDS under it.
export function paintBoard(g, w, h, yd) {
  g.fillStyle = '#fbf1dc'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e04e37'; g.fillRect(0, h * 0.78, w, h * 0.22);
  g.fillStyle = '#16604f'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${Math.round(h * 0.78)}px "Arial Black", Impact, sans-serif`;
  g.fillText(String(yd), w / 2, h * 0.41);
  g.fillStyle = '#fbf1dc'; g.font = `900 ${Math.round(h * 0.17)}px "Arial Black", Impact, sans-serif`;
  g.fillText('YARDS', w / 2, h * 0.9);
}
