// Range Rat²: a fixed-size InstancedMesh used as a pool (peas, cheese, stars, drops, contact shadows). One draw call,
// no allocation after it is made: put() writes a matrix, hide() writes a zero scale, flush() uploads once a frame if dirty.
import * as THREE from 'three';

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export function createPool(geo, mat, n, { tinted = false } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false;   // instances move all over the set; the set is always on screen
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, ZERO);
  if (tinted) for (let i = 0; i < n; i++) mesh.setColorAt(i, C.set(0xffffff));
  let dirty = true, dirtyC = tinted;
  return {
    mesh, n,
    put(i, x, y, z, s = 1, ry = 0, rx = 0, rz = 0) { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(s, s, s)); mesh.setMatrixAt(i, M); dirty = true; },
    putS(i, x, y, z, sx, sy, sz, ry = 0) { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(sx, sy, sz)); mesh.setMatrixAt(i, M); dirty = true; },
    putM(i, m) { mesh.setMatrixAt(i, m); dirty = true; },
    hide(i) { mesh.setMatrixAt(i, ZERO); dirty = true; },
    hideAll() { for (let i = 0; i < n; i++) mesh.setMatrixAt(i, ZERO); dirty = true; },
    tint(i, hex) { if (!tinted) return; mesh.setColorAt(i, C.set(hex)); dirtyC = true; },
    flush() { if (dirty) { mesh.instanceMatrix.needsUpdate = true; dirty = false; } if (dirtyC && mesh.instanceColor) { mesh.instanceColor.needsUpdate = true; dirtyC = false; } },
    dispose() { mesh.geometry.dispose(); },
  };
}
