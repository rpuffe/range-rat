// The Living World, wildlife: the animals' toy geometries (one merged vertex-coloured mesh each, on the shared toy
// material) and the butterfly material. Built once, small: the triangle counts are pinned in test/living-wildlife.test.mjs.
// Small things (squirrel, ball, bird, frog, turtle) are always the coarse build: they are never seen up close.
// Origin at the feet (the waterline for the swimmers), +z the way it faces, y up. Metres. Segments drop on Low.
import * as THREE from 'three';
import { sculpt, PAL } from './toykit.js';
import { mergeParts } from '../boxmerge.js';

const C = { brown: 0x8a5a33, dbrown: 0x5d3b22, tan: 0xc99a62, orange: 0xe8892e, grey: 0x9aa0a6, dgrey: 0x5b6168, green: 0x2e7d5b, ink: PAL.ink, white: PAL.white, bill: 0xf0a030, red: 0xc9402e };
const make = (low, fn) => { const s = sculpt(low); fn(s); return s.geo(); };

// A duck (tint it: drake, hen, duckling). Tail cocks up when pitched.
export const duck = low => make(low, s => s
  .ell(0.15, 1, 0.78, 1.5, PAL.stone, 0, 0.14, -0.02).ell(0.075, 1, 1, 1, C.green, 0, 0.3, 0.17)
  .box(0.06, 0.025, 0.08, C.bill, 0, 0.285, 0.27).box(0.07, 0.07, 0.1, PAL.stone, 0, 0.2, -0.27, 0.5)
  .box(0.04, 0.1, 0.18, C.tan, 0.14, 0.17, -0.02).box(0.04, 0.1, 0.18, C.tan, -0.14, 0.17, -0.02));

// A goose grazing: neck down to the grass. And alert: neck up, wings half out, bill open (the hiss).
const gooseBody = (s, wing) => s
  .ell(0.2, 1, 0.85, 1.6, C.grey, 0, 0.32, 0).box(0.12, 0.09, 0.2, PAL.white, 0, 0.3, -0.36, 0.4)
  .box(0.05, 0.14, 0.22, C.orange, 0.06, 0.07, 0.02).box(0.05, 0.14, 0.22, C.orange, -0.06, 0.07, 0.02)
  .box(0.03, 0.2 * wing, 0.42, C.dgrey, 0.22 + 0.08 * wing, 0.34, -0.04, 0, 0, 0.5 * wing).box(0.03, 0.2 * wing, 0.42, C.dgrey, -0.22 - 0.08 * wing, 0.34, -0.04, 0, 0, -0.5 * wing);
export const gooseGraze = low => make(low, s => { gooseBody(s, 0.5).cyl(0.045, 0.06, 0.4, PAL.white, 0, 0.3, 0.42, 1.15)
  .ell(0.07, 1, 1, 1.3, C.ink, 0, 0.1, 0.62).box(0.05, 0.03, 0.09, C.orange, 0, 0.07, 0.72); });
export const gooseAlert = low => make(low, s => { gooseBody(s, 1.4).cyl(0.04, 0.06, 0.62, PAL.white, 0, 0.7, 0.28, 0.12)
  .ell(0.075, 1, 1, 1.3, C.ink, 0, 1.03, 0.32).box(0.05, 0.02, 0.1, C.orange, 0, 1.03, 0.43).box(0.05, 0.02, 0.1, C.orange, 0, 1.0, 0.43, 0.15); });

// A squirrel (grey-brown, big curled tail), nose along +z, belly down. And its ball: a toy ball of its own.
export const squirrel = () => make(true, s => s
  .ell(0.1, 0.9, 0.9, 1.5, C.dgrey, 0, 0.14, 0).ell(0.07, 1, 1, 1, C.grey, 0, 0.2, 0.17).box(0.025, 0.05, 0.02, C.dgrey, 0.04, 0.29, 0.15).box(0.025, 0.05, 0.02, C.dgrey, -0.04, 0.29, 0.15)
  .ell(0.1, 0.7, 1.7, 0.8, C.dgrey, 0, 0.3, -0.19, -0.5).ell(0.045, 1, 0.8, 1, PAL.white, 0, 0.12, 0.15).ell(0.02, 1, 1, 1, C.ink, 0, 0.22, 0.24));
export const ball = () => make(true, s => s.ell(0.06, 1, 1, 1, PAL.white));

// A small bird, perched: tint for robin / bluebird / sparrow. Wings tucked; the tail is a little flat paddle.
export const bird = () => make(true, s => s
  .ell(0.085, 0.9, 1, 1.25, C.tan, 0, 0.1, 0).ell(0.055, 1, 1, 1, C.tan, 0, 0.19, 0.08).box(0.025, 0.02, 0.04, C.bill, 0, 0.19, 0.14)
  .box(0.07, 0.015, 0.1, C.dbrown, 0, 0.1, -0.12, 0.3).ell(0.05, 0.4, 0.8, 1.3, C.dbrown, 0.065, 0.11, -0.01).ell(0.05, 0.4, 0.8, 1.3, C.dbrown, -0.065, 0.11, -0.01)
  .ell(0.03, 1, 1, 1, PAL.red, 0, 0.12, 0.07));

// A frog, sitting.
export const frog = () => make(true, s => s
  .ell(0.1, 1, 0.7, 1.15, C.green, 0, 0.07, 0).ell(0.03, 1, 1, 1, PAL.white, 0.05, 0.15, 0.08).ell(0.03, 1, 1, 1, PAL.white, -0.05, 0.15, 0.08)
  .ell(0.012, 1, 1, 1, C.ink, 0.05, 0.16, 0.1).ell(0.012, 1, 1, 1, C.ink, -0.05, 0.16, 0.1)
  .ell(0.05, 0.6, 0.6, 1.4, 0x3f9a63, 0.1, 0.05, -0.05).ell(0.05, 0.6, 0.6, 1.4, 0x3f9a63, -0.1, 0.05, -0.05));

// The rare visitors: one is on at a time, so wildlife.js swaps this pool's geometry by id.
export const rare = {
  deer: low => make(low, s => { s.ell(0.32, 0.8, 0.8, 1.6, C.tan, 0, 0.95, 0).cyl(0.07, 0.11, 0.55, C.tan, 0, 1.3, 0.5, 0.5).ell(0.1, 1, 1, 1.4, C.tan, 0, 1.6, 0.68)
    .box(0.05, 0.14, 0.03, C.tan, 0.07, 1.72, 0.62, 0, 0, 0.4).box(0.05, 0.14, 0.03, C.tan, -0.07, 1.72, 0.62, 0, 0, -0.4).ell(0.03, 1, 1, 1, C.ink, 0, 1.58, 0.82)
    .ell(0.07, 0.8, 0.8, 0.8, PAL.white, 0, 0.98, -0.5);
    for (const [x, z] of [[0.14, 0.38], [-0.14, 0.38], [0.14, -0.38], [-0.14, -0.38]]) s.cyl(0.035, 0.05, 0.75, C.dbrown, x, 0.4, z); }),
  heron: low => make(low, s => { s.ell(0.14, 0.7, 1, 1.5, C.grey, 0, 0.85, 0).cyl(0.02, 0.025, 0.7, C.dgrey, 0.04, 0.4, 0).cyl(0.02, 0.025, 0.7, C.dgrey, -0.04, 0.4, 0)
    .cyl(0.025, 0.04, 0.55, PAL.white, 0, 1.2, 0.18, 0.25).ell(0.05, 1, 1, 1.3, PAL.white, 0, 1.5, 0.28).box(0.025, 0.025, 0.28, C.bill, 0, 1.49, 0.5).box(0.02, 0.04, 0.25, C.ink, 0, 1.55, 0.18, -0.2); }),
  fox: low => make(low, s => { s.ell(0.15, 0.9, 0.9, 1.9, C.orange, 0, 0.36, 0).ell(0.1, 1, 0.9, 1.2, C.orange, 0, 0.45, 0.36).cone(0.04, 0.12, C.orange, 0, 0.44, 0.52, Math.PI / 2)
    .cone(0.035, 0.1, C.ink, 0.06, 0.58, 0.32).cone(0.035, 0.1, C.ink, -0.06, 0.58, 0.32).ell(0.09, 0.8, 0.8, 2.2, C.orange, 0, 0.36, -0.5, -0.25).ell(0.05, 1, 1, 1, PAL.white, 0, 0.35, -0.72);
    for (const [x, z] of [[0.07, 0.2], [-0.07, 0.2], [0.07, -0.2], [-0.07, -0.2]]) s.cyl(0.02, 0.03, 0.28, C.ink, x, 0.14, z); }),
  turtle: () => make(true, s => s.ell(0.2, 1, 0.6, 1.2, C.green, 0, 0.12, 0).ell(0.2, 1.02, 0.3, 1.22, C.dbrown, 0, 0.1, 0).ell(0.05, 1, 1, 1.2, 0x7da45a, 0, 0.1, 0.3)
    .ell(0.045, 1.4, 0.7, 1.4, 0x7da45a, 0.17, 0.04, 0.15).ell(0.045, 1.4, 0.7, 1.4, 0x7da45a, -0.17, 0.04, 0.15).ell(0.045, 1.4, 0.7, 1.4, 0x7da45a, 0.17, 0.04, -0.15).ell(0.045, 1.4, 0.7, 1.4, 0x7da45a, -0.17, 0.04, -0.15)),
  owl: low => make(low, s => s.ell(0.2, 0.9, 1.25, 0.9, C.brown, 0, 0.28, 0).ell(0.15, 1.1, 0.9, 0.9, C.tan, 0, 0.58, 0.04).ell(0.05, 1, 1, 0.5, PAL.white, 0.065, 0.6, 0.15).ell(0.05, 1, 1, 0.5, PAL.white, -0.065, 0.6, 0.15)
    .ell(0.02, 1, 1, 1, PAL.gold, 0.065, 0.6, 0.18).ell(0.02, 1, 1, 1, PAL.gold, -0.065, 0.6, 0.18).cone(0.025, 0.07, C.bill, 0, 0.54, 0.19, Math.PI / 2).cone(0.03, 0.1, C.brown, 0.1, 0.74, 0.02).cone(0.03, 0.1, C.brown, -0.1, 0.74, 0.02)
    .box(0.05, 0.25, 0.15, C.dbrown, 0.19, 0.28, -0.04).box(0.05, 0.25, 0.15, C.dbrown, -0.19, 0.28, -0.04)),
};

// Butterflies and bees: ONE small geometry (a body and two wing flaps) and a material that moves it in the vertex
// shader from a time uniform, so a frame writes no matrices (the pattern of stands.js). aWing is 1 on the flaps.
// A scale below 0.8 on an instance makes it a bee (quicker, tighter, smaller circles). uCalm: glide, no flapping.
export function bugGeometry() {
  const g = mergeParts([{ w: 0.014, h: 0.014, d: 0.06, color: C.ink, x: 0, y: 0, z: 0 },
    { w: 0.07, h: 0.004, d: 0.07, color: PAL.white, x: 0.04, y: 0, z: 0.01 }, { w: 0.07, h: 0.004, d: 0.07, color: PAL.white, x: -0.04, y: 0, z: 0.01 }]);
  const p = g.attributes.position, w = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) w[i] = Math.abs(p.getX(i)) > 0.012 ? 1 : 0;
  g.setAttribute('aWing', new THREE.BufferAttribute(w, 1));
  return g;
}
export function bugMaterial() {
  const uT = { value: 0 }, uCalm = { value: 0 };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = uT; sh.uniforms.uCalm = uCalm;
    sh.vertexShader = 'uniform float uT; uniform float uCalm; attribute float aWing;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      float bee = 1.0 - step(0.8, length(instanceMatrix[0].xyz));
      float ph = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
      float a = uT * mix(0.75, 0.2, uCalm) * mix(1.0, 1.7, bee) + ph;
      transformed.x += (cos(a * 0.9) * 1.5 + sin(a * 2.3) * 0.3) * 1.0;
      transformed.z += sin(a * 1.3) * 1.1;
      transformed.y += 0.5 + 0.3 * sin(a * 1.7 + ph) + bee * 0.2;
      float fl = (1.0 - uCalm) * sin(uT * mix(16.0, 42.0, bee) + ph);
      transformed.y += abs(position.x) * aWing * fl * 1.6;
      transformed.x *= 1.0 - aWing * 0.2 * abs(fl);`);
  };
  m.userData = { uT, uCalm };
  return m;
}
