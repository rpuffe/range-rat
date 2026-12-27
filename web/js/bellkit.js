// The Members' Bell (views/landmarks.js): a striped frame and a round brass bell on a rope. Two draws, as before: the
// frame stands still and the bell swings about its own top. Budgets are pinned in test/yardkit.test.mjs.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { TOY } from './signkit.js';

export const BELL_ART = Object.freeze({ HALF: 0.46, H: 2.2, HANG: 2.1, ROPE: 1.15 });   // m: the posts' x, the beam's middle, the bell's pivot, the rope's end (all up from the grass)

export function bellFrame(low = false) {
  const A = BELL_ART, P = [], n = low ? 6 : 10, top = A.H - 0.08, band = top / 5;
  for (const s of [-1, 1]) {
    const x = s * A.HALF;
    for (let i = 0; i < 5; i++) P.push({ g: new THREE.CylinderGeometry(0.07, 0.07, band, n, 1, true), color: i % 2 ? TOY.cream : TOY.red, x, y: (i + 0.5) * band });
    P.push({ g: new THREE.CylinderGeometry(0.13, 0.17, 0.14, n), color: TOY.deep, x, y: 0.07 });
    P.push({ g: new THREE.SphereGeometry(0.1, n, low ? 4 : 6), color: TOY.gold, x: s * (A.HALF + 0.12), y: A.H + 0.12 });
  }
  P.push({ w: 2 * A.HALF + 0.4, h: 0.17, d: 0.2, color: TOY.teal, y: A.H }, { w: 2 * A.HALF + 0.5, h: 0.05, d: 0.26, color: TOY.cream, y: A.H + 0.11 });
  return mergeParts(P);
}
// The bell, its clapper and the rope, hanging from (0, 0, 0).
export function bellCup(low = false) {
  const n = low ? 10 : 18, brass = 0xe0a92e, lip = 0xffd05a;
  const shell = [[0.045, -0.06], [0.13, -0.09], [0.19, -0.17], [0.215, -0.3], [0.25, -0.42], [0.32, -0.5]].reverse().map(p => new THREE.Vector2(...p));
  const rope = BELL_ART.HANG - BELL_ART.ROPE;
  return mergeParts([
    { g: new THREE.LatheGeometry(shell, n), color: brass },
    { g: new THREE.TorusGeometry(0.315, 0.035, low ? 4 : 6, n), color: lip, y: -0.5, rx: Math.PI / 2 },
    { g: new THREE.CircleGeometry(0.31, n), color: 0x5e4210, y: -0.49, rx: Math.PI / 2 },   // the dark of its mouth
    { g: new THREE.CylinderGeometry(0.05, 0.05, 0.14, 6), color: TOY.deep, y: -0.03 },
    { g: new THREE.SphereGeometry(0.075, 6, 4), color: lip, y: -0.55 },
    { g: new THREE.CylinderGeometry(0.018, 0.018, rope - 0.55, 5, 1, true), color: TOY.cream, y: -(rope + 0.55) / 2 },
    { g: new THREE.SphereGeometry(0.06, 6, 4), color: TOY.red, y: -rope },
  ]);
}
