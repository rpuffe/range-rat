// The Living World's drawing kit: every animal, prop and little person out there is a small vertex-coloured toy on ONE
// shared material, drawn as rigid instances (a hop, a rock, a two-pose flipbook: no bones, no skinning).
//
//   const s = sculpt(low); s.ell(...); s.box(...); const geo = s.geo();     one merged geometry (boxmerge.js)
//   const pool = makePool(geo, 6);                                          one InstancedMesh: one draw call, or none
//   pool.put(0, x, y, z, yaw, size); pool.off(1); pool.done();              every frame it is on
//
// A pool with nothing on it is not drawn (mesh.visible false), so an idle system costs no draw calls.
// yaw 0 faces +z. Range frame, metres.
import * as THREE from 'three';
import { mergeParts } from '../boxmerge.js';

// The Pocket Muni palette (design/concepts/muni/b-pocket-muni.png).
export const PAL = { cream: 0xfbf1dc, red: 0xe04e37, teal: 0x1d7f6b, gold: 0xf3b63a, stone: 0xdccfb6, ink: 0x2a1d1b, white: 0xf7f5ee, grass: 0x6b9a3f };

let _mat = null;
export const toyMat = () => (_mat ??= new THREE.MeshLambertMaterial({ vertexColors: true }));

// A list of parts and the helpers that add to it. Segment counts drop on Low.
export function sculpt(low = false) {
  const P = [], w = low ? 6 : 9, h = low ? 4 : 6;
  const api = {
    P,
    ell: (r, sx, sy, sz, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { P.push({ g: new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz), color, x, y, z, rx, ry, rz }); return api; },
    cyl: (r0, r1, len, color, x = 0, y = 0, z = 0, rx = 0, rz = 0, n = low ? 5 : 8) => { P.push({ g: new THREE.CylinderGeometry(r0, r1, len, n), color, x, y, z, rx, rz }); return api; },
    cone: (r, len, color, x = 0, y = 0, z = 0, rx = 0, rz = 0, n = low ? 5 : 8) => { P.push({ g: new THREE.ConeGeometry(r, len, n), color, x, y, z, rx, rz }); return api; },
    box: (bw, bh, bd, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { P.push({ w: bw, h: bh, d: bd, color, x, y, z, rx, ry, rz }); return api; },
    geo: () => mergeParts(P),
  };
  return api;
}

const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3();

// n rigid copies of one geometry. opts.tint: per-instance colour (multiplies the baked colours). opts.mat: its own
// material (default: the shared toy material). opts.shadow: cast one (never on Low).
export function makePool(geo, n, { tint = false, mat = toyMat(), shadow = false, name = '' } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.visible = false;
  const on = new Uint8Array(n), C = new THREE.Color();
  for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, NONE); if (tint) mesh.setColorAt(i, C.set(0xffffff)); }
  let live = 0, dirty = false;
  return {
    mesh, n,
    // Copy i at (x, y, z), facing yaw, at size s (sy: its height scale, default s), tipped by pitch and roll.
    put(i, x, y, z, yaw = 0, s = 1, pitch = 0, roll = 0, sy = s) {
      if (!on[i]) { on[i] = 1; live++; }
      mesh.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S.set(s, sy, s)));
      dirty = true;
    },
    off(i) { if (on[i]) { on[i] = 0; live--; mesh.setMatrixAt(i, NONE); dirty = true; } },
    offAll() { for (let i = 0; i < n; i++) this.off(i); },
    tint(i, hex) { mesh.setColorAt(i, C.set(hex)); if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; },
    // Once a frame, after the puts: upload what changed, and skip the draw call when nothing is on.
    done() { if (dirty) { mesh.instanceMatrix.needsUpdate = true; dirty = false; } mesh.visible = live > 0; },
    get live() { return live; },
  };
}

// Triangles in a geometry (the budget tests count them).
export const trisOf = geo => (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
