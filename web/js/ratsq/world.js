// Range Rat²: the set (PLACEHOLDER: the art pass replaces this file; the contract below stays).
//   buildWorld({ low }) -> { group, update(look), tick?(dt, t), setCheese(n), setIncident(days), peekEyes(k), setPower(k) }
//     update(look)     repaint what the crew's state changes (layout.js lookOf): signs, the mini cabin's tier, bunting
//     setCheese(n)     the scoreboard's cheese count (called a few times a minute at most)
//     setIncident(n)   DAYS SINCE LAST MOW-E INCIDENT
//     peekEyes(k)      0..1: the eyes in the even smaller mouse hole
//     setPower(k)      0..1: the string lights' brightness (they brown out while MOW-E is loose)
import * as THREE from 'three';
import { mergeParts } from '../boxmerge.js';
import { MINI, PAL } from './layout.js';

export function buildWorld({ low = false } = {}) {
  const group = new THREE.Group(); group.name = 'ratsq-world';
  const F = MINI.FELT, C = MINI.CLUB;
  const parts = [
    { w: 260, h: 1, d: 240, y: -0.5, color: PAL.dirt },
    { w: F.x1 - F.x0, h: 0.4, d: F.z1 - F.z0, x: (F.x0 + F.x1) / 2, y: 0.2, z: (F.z0 + F.z1) / 2, color: PAL.felt },
    { w: C.w, h: C.h, d: C.d, x: C.x, y: C.h / 2, z: C.z, color: PAL.cream },
    { w: 260, h: 90, d: 4, y: 45, z: -80, color: PAL.wall },
    ...MINI.BAYS.map(b => ({ w: 9, h: 0.6, d: 7, x: b.x, y: 0.5, z: b.z, color: PAL.green })),
    { g: new THREE.SphereGeometry(MINI.GOLF_R, 14, 10), x: MINI.RETURN.x, y: 22, z: MINI.RETURN.z, color: PAL.white },
    { g: new THREE.CylinderGeometry(0.6, 0.6, 20, 8), x: MINI.RETURN.x, y: 10, z: MINI.RETURN.z, color: PAL.red },
  ];
  group.add(new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
  return { group, update() {}, setCheese() {}, setIncident() {}, peekEyes() {}, setPower() {} };
}
